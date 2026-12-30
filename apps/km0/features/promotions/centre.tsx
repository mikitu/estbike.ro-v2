import { registerCounts } from "../../lib/register-counts";
import { FilterToolbar } from "../../components/filter-toolbar";
import Link from "next/link";
import { ArrowDownRight, ArrowLeft, CalendarClock, ChartNoAxesCombined, CheckCircle2, ClipboardList, FlaskConical,
  History, LayoutGrid, Pencil, Plus, Settings2, ShieldCheck, Tag, TicketPercent } from "lucide-react";
import type { ReactNode } from "react";
import { ActionLink, IconAction } from "../../components/actions";
import { DataTable, Feedback, PageHeader, Pagination, SummaryCard, ValueList } from "../../components/management";
import { hasAllPermissions, type Principal } from "../../lib/access";
import { dateTime, pageQuery, reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { CampaignEditor, CodeEditor, CodeToggle, PartnerEditor, PolicyEditor, StateAction } from "./editors";
import { discountLabel, partnerNames, promotionHref, promotionMoney, promotionPath, statusNames, targetNames,
  type Campaign, type CampaignState, type Query, type Report, type Target } from "./model";
import { PromotionSimulator } from "./simulator";
import "./promotions.css";

const tabs = [
  ["rezumat", "Prezentare generală", LayoutGrid, ["promotions.read"]],
  ["campanii", "Campanii", TicketPercent, ["promotions.read"]],
  ["coduri", "Coduri de reducere", Tag, ["promotions.codes"]],
  ["politici", "Politici comerciale", ShieldCheck, ["promotions.policies", "promotions.margin"]],
  ["simulator", "Simulator", FlaskConical, ["promotions.simulate"]],
  ["performanta", "Performanță", ChartNoAxesCombined, ["promotions.analytics"]],
  ["audit", "Istoric și audit", History, ["promotions.audit"]],
] as const;
type View = typeof tabs[number][0];
type State = Campaign["status"];
type Context = { api: Km0Api; principal: Principal; query: Query };
const noDate = (value?: string | null) => value ? dateTime(value) : "—";
const count = new Intl.NumberFormat("ro-RO");
const scopeLabels = { brand: "Marcă", product: "Produs", variant: "Variantă" };
const auditLabels: Record<string, string> = {
  "promotions.campaign.create": "Campanie creată", "promotions.campaign.update": "Campanie actualizată",
  "promotions.campaign.active": "Campanie activată", "promotions.campaign.scheduled": "Campanie programată",
  "promotions.campaign.paused": "Campanie suspendată", "promotions.campaign.archived": "Campanie arhivată",
  "promotions.code.create": "Cod creat", "promotions.code.enable": "Cod activat", "promotions.code.disable": "Cod dezactivat",
  "promotions.redemption.reserve": "Utilizare rezervată", "promotions.redemption.confirm": "Utilizare confirmată",
  "promotions.redemption.release": "Rezervare eliberată", "promotions.attribution.record": "Atribuire înregistrată",
};

export function PromotionHeading({ actions }: { actions?: ReactNode }) {
  return <>
    <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Operațiuni comerciale / Promoții și campanii</nav>
    <PageHeader title="Promoții și campanii" description="Gestionează campaniile, codurile și regulile comerciale aplicate coșului."
      icon={<TicketPercent size={25} aria-hidden="true" />} actions={actions} />
  </>;
}

function Panel({ title, detail, actions, children }: { title: string; detail?: string; actions?: ReactNode; children?: ReactNode }) {
  return <section className="table-card promo-panel"><header className="taxonomy-section-head">
    <div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>{actions}
  </header>{children}</section>;
}

function Status({ value }: { value: Campaign["effectiveStatus"] }) {
  return <span className="taxonomy-chip" data-positive={value === "active" || undefined}>{statusNames[value]}</span>;
}

function CampaignRows({ campaigns, view = "campanii", selected, query = {} }: {
  campaigns: Campaign[]; view?: View; selected?: string; query?: Query;
}) {
  return <DataTable label="Campanii" columns={["Campanie", "Stare", "Reducere", "Sfârșit"]}
    emptyTitle="Nicio campanie în această listă" emptyHint="Schimbă filtrul sau creează o ciornă."
    rows={campaigns.map(campaign => ({
      key: campaign.id, cells: [
        <Link key="identity" aria-current={campaign.id === selected ? "true" : undefined} className="promo-identity"
          href={promotionHref({ ...query, view, campaign: campaign.id, saved: undefined, tab: undefined, code: undefined, new: undefined })}>{campaign.name}</Link>,
        <Status key="status" value={campaign.effectiveStatus} />, discountLabel(campaign.configuration), noDate(campaign.configuration.endsAt),
      ],
    }))} />;
}

function allowedTargetKinds(principal: Principal): Target["kind"][] {
  return [...(hasAllPermissions(principal, ["products.read"]) ? ["brand", "category", "product", "variant"] as const : []),
    ...(hasAllPermissions(principal, ["customers.read"]) ? ["customer"] as const : [])];
}

async function labelsFor(api: Km0Api, principal: Principal, targets: readonly Pick<Target, "kind" | "id">[]) {
  const names: Record<string, string> = {};
  const needed = new Set(targets.map(target => target.kind + ":" + target.id));
  if (!needed.size) return names;
  if (hasAllPermissions(principal, ["products.read"])) {
    await Promise.all([
      targets.some(target => target.kind === "brand") ? api.get("/v1/staff/product-brands", { query: { limit: 100 } }).then(page => {
        for (const item of page.items) if (needed.has("brand:" + item.id)) names["brand:" + item.id] = item.name;
      }).catch(() => undefined) : undefined,
      targets.some(target => target.kind === "category") ? api.get("/v1/staff/categories", { query: { limit: 100 } }).then(page => {
        for (const item of page.items) if (needed.has("category:" + item.id)) names["category:" + item.id] = item.name;
      }).catch(() => undefined) : undefined,
      ...[...new Set(targets.filter(target => target.kind === "product").map(target => target.id))].slice(0, 8).map(id =>
        api.get("/v1/staff/products/{id}", { params: { id } }).then(item => { names["product:" + id] = item.name; }).catch(() => undefined)),
    ]);
  }
  return names;
}

async function Overview({ api, principal }: Context) {
  const states = ["draft", "active", "scheduled", "paused", "archived"] as const;
  const pages = await Promise.all(states.map(status => api.get("/v1/staff/promotions/campaigns", { query: { status, limit: 10 } })));
  const [drafts, active, scheduled] = pages;
  const configuredActive = [...active.items, ...scheduled.items].filter(item => item.effectiveStatus === "active");
  const upcoming = scheduled.items.filter(item => item.effectiveStatus === "scheduled");
  const waiting = drafts.items.filter(item => !item.configuration.commercialApprovalReference);
  const summaries = states.map((status, index) => ({
    label: { draft: "Ciorne", active: "Configurate ca active", scheduled: "Configurate ca programate", paused: "Suspendate", archived: "Arhivate" }[status],
    page: pages[index], status, Icon: [ClipboardList, CheckCircle2, CalendarClock, Tag, History][index],
  }));
  return <div className="promo-workspace">
    <div className="promo-metrics">{summaries.map(({ label, page, status, Icon }) => <SummaryCard key={status} label={label}
      icon={<Icon size={19} aria-hidden="true" />} value={<Link href={promotionHref({ view: "campanii", status })}>
        {page.hasMore ? count.format(page.items.length) + "+" : count.format(page.items.length)}
      </Link>} />)}</div>
    <p className="taxonomy-soft">Cardurile urmează starea configurată în API. Semnul + indică rezultate pe paginile următoare.</p>
    <div className="promo-support">
      <Panel title="Campanii active" detail="Starea efectivă raportată de API pentru campaniile din prima pagină.">
        <CampaignRows campaigns={configuredActive.slice(0, 5)} />
      </Panel>
      <Panel title="Campanii programate" detail="Următoarele campanii din pagina încărcată.">
        <CampaignRows campaigns={upcoming.slice(0, 5)} />
      </Panel>
      <Panel title="De verificat" detail="Ciorne din prima pagină fără o referință de aprobare.">
        <CampaignRows campaigns={waiting.slice(0, 5)} />
      </Panel>
      <Panel title="Utilizare și acțiuni rapide">
        <p className="taxonomy-soft">Utilizarea este disponibilă în rapoartele pe campanie sau pe partener.</p>
        <div className="promo-actions">
          {hasAllPermissions(principal, ["promotions.analytics"]) && <ActionLink href={promotionHref({ view: "performanta" })}>Vezi performanța</ActionLink>}
          {hasAllPermissions(principal, ["promotions.simulate"]) && <ActionLink href={promotionHref({ view: "simulator" })}>Simulează un coș</ActionLink>}
          {hasAllPermissions(principal, ["promotions.manage"]) && <ActionLink href={promotionPath + "/nou"}>Campanie nouă</ActionLink>}
        </div>
      </Panel>
    </div>
  </div>;
}

function configuredState(value?: string): State | undefined {
  return value && value !== "expired" && Object.hasOwn(statusNames, value) ? value as State : undefined;
}

async function CampaignDirectory({ api, query, view }: Context & { view: View }) {
  const status = configuredState(query.status);
  const page = await api.get("/v1/staff/promotions/campaigns", { query: { ...pageQuery(query.offset, query.limit), status } });
  return <Panel title={view === "campanii" ? "Registru de campanii" : "Alege campania"}>
    <FilterToolbar counts={registerCounts(page,"status")} automatic path={promotionPath} label="Filtre campanii" className="promo-filters"
      resetHref={promotionHref({view,limit:String(page.limit)})}>
      <input type="hidden" name="view" value={view} />
      {query.limit && <input type="hidden" name="limit" value={query.limit} />}
      <label>Stare configurată<select name="status" defaultValue={status ?? ""}>
        <option value="">Toate stările</option>
        {(Object.keys(statusNames) as Campaign["effectiveStatus"][]).filter(value => value !== "expired").map(value => <option key={value} value={value}>{statusNames[value]}</option>)}
      </select></label>
      </FilterToolbar>
    <CampaignRows view={view} campaigns={page.items} selected={query.campaign} query={{ status, limit: String(page.limit), offset: String(page.offset) }} />
    <Pagination base={promotionPath} state={{ view, status, campaign: query.campaign }} page={page} resize />
  </Panel>;
}

function targetRules(campaign: Campaign, names: Record<string, string>) {
  if (!campaign.configuration.targets.length) return <p className="taxonomy-soft">Nu sunt configurate reguli specifice. Politicile comerciale rămân aplicabile.</p>;
  return <DataTable label="Reguli de eligibilitate" columns={["Tip", "Entitate", "Regulă", "Subcategorii"]}
    rows={campaign.configuration.targets.map(item => ({
      key: [item.kind, item.id, item.mode].join(":"), cells: [
        targetNames[item.kind], names[item.kind + ":" + item.id] ?? "Entitate asociată",
        item.mode === "include" ? "Include" : "Exclude", item.kind === "category" ? item.descendants ? "Incluse" : "Directă" : "—",
      ],
    }))} />;
}

async function CampaignDetails({ api, principal, query, campaign }: Context & { campaign: Campaign }) {
  const context = { view: "campanii", campaign: campaign.id, limit: query.limit, offset: query.offset, status: query.status };
  const has = (grant: string) => hasAllPermissions(principal, [grant]);
  const editable = has("promotions.manage") && (campaign.status === "draft" || campaign.status === "paused");
  const tab = query.tab === "eligibilitate" ? "eligibilitate" : "fisa";
  const names = tab === "eligibilitate" ? await labelsFor(api, principal, campaign.configuration.targets) : {};
  const cfg = campaign.configuration;
  const actions: CampaignState["state"][] = [];
  if (campaign.status !== "archived") {
    if (has("promotions.approve") && cfg.commercialApprovalReference && campaign.effectiveStatus !== "expired") {
      if (campaign.status !== "active" && campaign.effectiveStatus !== "active") {
        actions.push("active");
        if (cfg.startsAt && campaign.status !== "scheduled") actions.push("scheduled");
      }
    }
    if (has("promotions.pause") && ["active", "scheduled"].includes(campaign.status)) actions.push("paused");
    if (has("promotions.archive")) actions.push("archived");
  }
  const money = (value?: string) => value === undefined ? "—" : promotionMoney(value, cfg.currency);
  return <div className="promo-workspace">
    <Panel title={campaign.name} detail={"Revizia " + campaign.version + " · " + dateTime(campaign.updatedAt)}
      actions={<div className="promo-actions"><Status value={campaign.effectiveStatus} />
        {editable && <IconAction href={promotionHref({ ...context, edit: "1" })} label={"Editează " + campaign.name}><Pencil size={17} /></IconAction>}
      </div>}>
      <nav className="taxonomy-subtabs" aria-label="Detaliile campaniei">
        <Link aria-current={tab === "fisa" ? "page" : undefined} href={promotionHref(context)}>Reguli comerciale</Link>
        <Link aria-current={tab === "eligibilitate" ? "page" : undefined} href={promotionHref({ ...context, tab: "eligibilitate" })}>Eligibilitate</Link>
        {has("promotions.codes") && <Link href={promotionHref({ view: "coduri", campaign: campaign.id })}>Coduri</Link>}
        {has("promotions.analytics") && <Link href={promotionHref({ view: "performanta", campaign: campaign.id })}>Utilizare</Link>}
        {has("promotions.audit") && <Link href={promotionHref({ view: "audit", campaign: campaign.id })}>Istoric</Link>}
      </nav>
      {tab === "eligibilitate" ? targetRules(campaign, names) : <ValueList fields={[
        ["Reducere", discountLabel(cfg)], ["Monedă", cfg.currency], ["Început", noDate(cfg.startsAt)], ["Sfârșit", noDate(cfg.endsAt)],
        ["Prag coș", money(cfg.minimumBasketMinor)], ["Prag produse eligibile", money(cfg.minimumEligibleMinor)],
        ["Reducere maximă", money(cfg.maximumDiscountMinor)], ["Cantitate eligibilă minimă", cfg.minimumEligibleQuantity],
        ["Limita campaniei", cfg.maxRedemptions ?? "Fără limită configurată"], ["Limita per client", cfg.perCustomer],
        ["Client verificat", cfg.customerMode === "verified" ? "Necesar" : "Opțional"],
        ["Cumul cu promoții publice", cfg.allowPublicPromotion ? "Dacă politicile permit" : "Interzis"],
        ["Aprobare comercială", cfg.commercialApprovalReference], ["Descriere publică", cfg.publicDescription], ["Notă internă", cfg.internalDescription],
      ]} />}
    </Panel>
    {query.edit === "1" && editable && <CampaignEditor campaign={campaign} kinds={allowedTargetKinds(principal)}
      names={await labelsFor(api, principal, campaign.configuration.targets)} />}
    {actions.length > 0 && <Panel title="Starea campaniei" detail="Schimbările de stare folosesc revizia curentă și se înregistrează în audit.">
      <div className="promo-state-actions">{actions.map(state => <StateAction key={state} campaign={campaign} state={state} />)}</div>
    </Panel>}
  </div>;
}

async function Codes({ api, principal, query, campaign }: Context & { campaign: Campaign }) {
  const { limit, offset } = pageQuery(query.codeOffset, query.codeLimit);
  const page = await api.get("/v1/staff/promotions/campaigns/{id}/codes", { params: { id: campaign.id }, query: { limit, offset } });
  const state = { view: "coduri", campaign: campaign.id, offset: query.offset, limit: query.limit, status: query.status };
  const current = page.items.find(item => item.id === query.code);
  const mayManage = campaign.status !== "archived";
  const customerGrant = hasAllPermissions(principal, ["customers.read"]);
  const partnerGrant = hasAllPermissions(principal, ["promotions.partners"]);
  return <div className="promo-workspace">
    <Panel title={campaign.name} detail="Codurile folosesc reducerea și regulile campaniei. Valoarea completă se afișează o singură dată, la creare."
      actions={mayManage && <ActionLink href={promotionHref({ ...state, new: "1" })} primary><Plus size={16} /> Cod nou</ActionLink>}>
      <DataTable label="Coduri de reducere" columns={["Cod", "Stare configurată", "Început", "Sfârșit", "Limită", "Asociere", "Acțiuni"]}
        emptyTitle="Niciun cod de reducere" emptyHint="Adaugă un cod pentru această campanie."
        rows={page.items.map(item => ({ key: item.id, cells: [
          <code key="mask">••••{item.hint}</code>, item.active ? "Activat" : "Dezactivat", noDate(item.startsAt), noDate(item.endsAt),
          item.maxRedemptions ?? "—", [
            customerGrant && item.customerId ? "Client specific" : "", partnerGrant && item.partnerId ? "Partener" : "",
          ].filter(Boolean).join(", ") || "—",
          (mayManage || item.active) && <IconAction key="manage" href={promotionHref({ ...state, code: item.id, codeOffset: query.codeOffset, codeLimit: query.codeLimit })}
            label={"Schimbă starea codului cu finalul " + item.hint}><Settings2 size={17} /></IconAction>,
        ] }))} />
      <Pagination base={promotionPath} state={state} keys={{ offset: "codeOffset", limit: "codeLimit" }} page={page} resize />
    </Panel>
    {mayManage && query.new === "1" && <CodeEditor campaignId={campaign.id} customer={customerGrant} partner={partnerGrant} />}
    {current && (mayManage || current.active) && <CodeToggle campaignId={campaign.id} codeId={current.id} active={current.active} />}
  </div>;
}

async function Policies({ api, principal, query }: Context) {
  const page = await api.get("/v1/staff/promotions/policies", { query: pageQuery(query.offset, query.limit) });
  const current = page.items.find(item => item.id === query.policy);
  const editorAvailable = hasAllPermissions(principal, ["products.read"]);
  const names = await labelsFor(api, principal, page.items.map(item => ({ kind: item.scope, id: item.targetId })));
  return <div className="promo-workspace">
    <Panel title="Politici comerciale" detail="Se aplică toate politicile relevante. O interdicție prevalează, iar limita cea mai mică se aplică."
      actions={editorAvailable && <ActionLink primary href={promotionHref({ view: "politici", new: "1" })}><Plus size={16} /> Politică nouă</ActionLink>}>
      <DataTable label="Reguli comerciale autorizate" columns={["Domeniu", "Coduri", "Cumul", "Reducere maximă", "Marjă minimă", "Aprobare", "Acțiuni"]}
        emptyTitle="Nicio politică comercială" emptyHint="Configurează o regulă aprobată pentru o marcă, un produs sau o variantă."
        rows={page.items.map(item => ({ key: item.id, cells: [
          <span key="scope">{scopeLabels[item.scope]}<small className="promo-secondary">{names[item.scope + ":" + item.targetId] ?? "Entitate asociată"}</small></span>,
          item.allowCode ? "Permise" : "Interzise", item.allowPublicPromotion ? "Permis" : "Interzis",
          item.maximumBasisPoints === undefined ? "—" : item.maximumBasisPoints / 100 + "%",
          item.minimumGrossMarginBasisPoints === undefined ? "—" : item.minimumGrossMarginBasisPoints / 100 + "%",
          item.approvalReference, <IconAction key="edit" label={"Editează politica " + item.approvalReference}
            href={promotionHref({ view: "politici", limit: query.limit, offset: query.offset, policy: item.id })}><Pencil size={17} /></IconAction>,
        ] }))} />
      <Pagination base={promotionPath} state={{ view: "politici" }} page={page} resize />
    </Panel>
    {current ? <PolicyEditor policy={current} /> : editorAvailable && query.new === "1" && <PolicyEditor />}
  </div>;
}

function Usage({ title, report }: { title: string; report: Report }) {
  return <div className="promo-workspace">
    <Panel title={title} detail="Utilizări pentru selecția curentă, pe întreaga perioadă disponibilă în API." />
    <div className="promo-metrics">
      <SummaryCard label="Confirmate" value={count.format(report.confirmed)} icon={<CheckCircle2 size={19} />} />
      <SummaryCard label="Rezervări active" value={count.format(report.reserved)} icon={<CalendarClock size={19} />} />
      <SummaryCard label="Eliberate sau expirate" value={count.format(report.released)} icon={<ArrowDownRight size={19} />} />
    </div>
    <DataTable columns={["Monedă", "Reducerile confirmate"]} emptyTitle="Nicio reducere confirmată"
      emptyHint="Reducerile apar aici după confirmarea utilizărilor."
      rows={report.currencies.map(item => ({ key: item.currency, cells: [item.currency, promotionMoney(item.confirmedDiscountMinor, item.currency)] }))} />
    <p className="taxonomy-soft">Rezervările active sunt temporare. Valorile confirmate reprezintă reduceri, distinct de vânzări sau comisioane.</p>
  </div>;
}

async function PartnerPerformance({ api, query }: Context) {
  const page = await api.get("/v1/staff/promotions/partners", { query: pageQuery(query.offset, query.limit) });
  const id = reference(query.partner);
  const selected = id ? await api.get("/v1/staff/promotions/partners/{id}/report", { params: { id } }) : undefined;
  const partner = page.items.find(item => item.id === id);
  return <div className="promo-master">
    <Panel title="Parteneri" actions={<ActionLink href={promotionHref({ ...query, new: "1" })}><Plus size={16} /> Partener nou</ActionLink>}>
      <DataTable columns={["Partener", "Tip", "Adăugat"]} emptyTitle="Niciun partener configurat"
        rows={page.items.map(item => ({ key: item.id, cells: [
          <Link key="name" className="promo-identity" href={promotionHref({ view: "performanta", report: "parteneri", offset: query.offset, limit: query.limit, partner: item.id })}>{item.name}</Link>,
          partnerNames[item.kind], noDate(item.createdAt),
        ] }))} />
      <Pagination base={promotionPath} state={{ view: "performanta", report: "parteneri" }} page={page} resize />
    </Panel>
    <div className="promo-workspace">
      {query.new === "1" && <PartnerEditor />}
      {selected ? <Usage title={partner?.name ?? "Utilizarea partenerului selectat"} report={selected} />
        : <Feedback title="Alege un partener">Raportul folosește atribuirea salvată la confirmarea reducerii.</Feedback>}
    </div>
  </div>;
}

async function HistoryPanel({ api, query, campaign }: Context & { campaign: Campaign }) {
  const state = { view: "audit", campaign: campaign.id, offset: query.offset, limit: query.limit, status: query.status };
  const page = await api.get("/v1/staff/promotions/campaigns/{id}/history", {
    params: { id: campaign.id }, query: pageQuery(query.historyOffset, query.historyLimit),
  });
  return <Panel title={campaign.name} detail="Evenimentele campaniei, codurilor și utilizărilor asociate.">
    <DataTable label="Jurnalul campaniei" columns={["Eveniment", "Data", "Sursă", "Operator", "Referință"]}
      emptyTitle="Niciun eveniment înregistrat" rows={page.items.map((item, index) => ({
        key: [item.requestId, item.recordedAt, item.action, item.resourceId, index].join(":"), cells: [
          auditLabels[item.action] ?? "Eveniment de promoție", dateTime(item.recordedAt), item.source === "checkout" ? "Checkout" : "KM0",
          item.actorId ? <code title={item.actorId}>{item.actorId.slice(0, 8)}</code> : "Sistem",
          item.requestId ? <code title={item.requestId}>{item.requestId.slice(0, 8)}</code> : "—",
        ],
      }))} />
    <Pagination base={promotionPath} state={state} keys={{ offset: "historyOffset", limit: "historyLimit" }} page={page} resize />
  </Panel>;
}

export async function PromotionCentre(options: Context & { id?: string }) {
  const { api, principal, query, id } = options;
  const create = id === "nou";
  const active = tabs.find(tab => tab[0] === (id ? "campanii" : query.view)) ?? tabs[0];
  const view = active[0];
  const campaignId = reference(query.campaign ?? id);
  const mayCreate = hasAllPermissions(principal, ["promotions.manage"]);
  const mayReadPartners = hasAllPermissions(principal, ["promotions.analytics", "promotions.partners"]);
  let workspace: ReactNode;
  if (!hasAllPermissions(principal, active[3])) workspace = <Feedback title="Acces restricționat">Contul tău nu are permisiunea pentru acest spațiu.</Feedback>;
  else if (create) workspace = mayCreate ? <div className="promo-workspace">
    <ActionLink href={promotionHref({ view: "campanii" })}><ArrowLeft size={16} /> Înapoi la campanii</ActionLink>
    <CampaignEditor kinds={allowedTargetKinds(principal)} names={{}} />
  </div> : <Feedback title="Acces restricționat">Contul tău nu poate crea campanii.</Feedback>;
  else if (view === "rezumat") workspace = await Overview(options);
  else if (view === "politici") workspace = await Policies(options);
  else if (view === "simulator") workspace = <PromotionSimulator customers={hasAllPermissions(principal, ["customers.read"])} />;
  else if (view === "performanta" && query.report === "parteneri") workspace = mayReadPartners
    ? await PartnerPerformance(options) : <Feedback title="Acces restricționat">Contul tău nu are acces la rapoartele partenerilor.</Feedback>;
  else {
    const [directory, campaign] = await Promise.all([
      CampaignDirectory({ ...options, view }),
      campaignId ? api.get("/v1/staff/promotions/campaigns/{id}", { params: { id: campaignId } }) : undefined,
    ]);
    let detail: ReactNode = <Feedback title="Alege o campanie">Selectează o campanie din registrul din stânga.</Feedback>;
    if (campaign) {
      if (view === "campanii") detail = await CampaignDetails({ ...options, campaign });
      if (view === "coduri") detail = await Codes({ ...options, campaign });
      if (view === "audit") detail = await HistoryPanel({ ...options, campaign });
      if (view === "performanta") detail = <Usage title={campaign.name}
        report={await api.get("/v1/staff/promotions/campaigns/{id}/report", { params: { id: campaign.id } })} />;
    }
    workspace = <div className="promo-master">{directory}{detail}</div>;
  }
  return <div className="taxonomy promotion-centre">
    <PromotionHeading actions={mayCreate && !create && <ActionLink primary href={promotionPath + "/nou"}><Plus size={17} /> Campanie nouă</ActionLink>} />
    <nav className="taxonomy-tabs promo-tabs" aria-label="Spații de lucru Promoții și campanii">
      {tabs.filter(([, , , grants]) => hasAllPermissions(principal, grants)).map(([key, label, Icon]) => (
        <Link key={key} aria-current={view === key ? "page" : undefined} href={promotionHref({
          view: key === "rezumat" ? undefined : key, campaign: ["campanii","coduri","performanta","audit"].includes(key) ? campaignId : undefined,
        })}><Icon size={17} aria-hidden="true" />{label}</Link>
      ))}
    </nav>
    {view === "performanta" && mayReadPartners && <nav className="taxonomy-subtabs" aria-label="Rapoarte de performanță">
      <Link href={promotionHref({ view, campaign: campaignId })} aria-current={query.report !== "parteneri" ? "page" : undefined}>Campanii</Link>
      <Link href={promotionHref({ view, report: "parteneri" })} aria-current={query.report === "parteneri" ? "page" : undefined}>Parteneri</Link>
    </nav>}
    {query.saved === "1" && <p className="notice" role="status">Modificarea a fost salvată.</p>}
    {workspace}
  </div>;
}
