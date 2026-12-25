import { BookOpen, ChevronRight } from "lucide-react";
import { dailyTipCategoryLabels, type DailyTipAction, type DailyTipFields } from "../../../../packages/api-client/daily-tips";
import type { operations } from "../../../../packages/contracts/api";
import { ActionLink, IconAction } from "../../components/actions";
import { FilterToolbar } from "../../components/filter-toolbar";
import { DataTable, Feedback, PageHeader, Pagination, ValueList } from "../../components/management";
import { MutationForm } from "../../components/mutation-form";
import { Field, SelectField, TextField } from "../../components/operations";
import { SearchInput } from "../../components/search-input";
import type { requireSession } from "../../lib/session";
import { publicationLabels, universeLabels } from "../adventure/config";
import { createDailyTip, editDailyTip, advanceDailyTip, scheduleDailyTip } from "./actions";
import "./daily-tips.css";

type Props = Awaited<ReturnType<typeof requireSession>> & { path: string; id?: string; query: Record<string, string | undefined> };
type StaffTip = operations["getDailyTip"]["responses"][200]["content"]["application/json"];

const states = { ...publicationLabels, archived: "Retras", scheduled: "Programat" };
const scheduledDateFormat = new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeZone: "Europe/Bucharest" });
const dateFormat = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Bucharest",
});

function TipFields({ tip }: { tip?: DailyTipFields }) {
  return (
    <>
      <Field name="headline" label="Titlu" value={tip?.headline} max={100} />
      <div className="daily-tip-fields">
        <SelectField name="universe" label="Univers" value={tip?.universe} labels={universeLabels}
          options={Object.keys(universeLabels) as DailyTipFields["universe"][]} />
        <SelectField name="category" label="Categorie" value={tip?.category} labels={dailyTipCategoryLabels}
          options={Object.keys(dailyTipCategoryLabels) as DailyTipFields["category"][]} />
      </div>
      <TextField name="content" label="Sfatul zilei" value={tip?.content} max={600} />
    </>
  );
}

type Transition = { action: DailyTipAction; label: string; confirmation?: string; primary?: boolean };

function availableActions(tip: StaffTip, canManage: boolean, canPublish: boolean) {
  const actions: Transition[] = [];
  if (canManage && tip.workingState === "draft") {
    actions.push({ action: "submit", label: "Trimite la evaluare", primary: true });
  }
  if (tip.workingState === "review") {
    if (canPublish) actions.push({ action: "publish", label: "Publică sfatul", confirmation: "Publici această versiune a sfatului?", primary: true });
    if (canManage) actions.push({ action: "return", label: "Înapoi la ciornă", primary: !canPublish });
  }
  if (canManage && tip.workingState === null) {
    actions.push({ action: "revise", label: "Creează o revizie", primary: true });
  }
  if (canPublish && (tip.publication === "published" || tip.publication === "scheduled")) {
    actions.push({ action: "withdraw", label: "Retrage sfatul", confirmation: "Retragi sfatul din homepage și din arhiva publică?" });
  }
  return actions;
}

export async function DailyTipsWorkspace({ api, principal, path, id, query }: Props) {
  const canManage = principal.permissions.includes("adventure.manage");
  const canPublish = principal.permissions.includes("adventure.publish");
  const limit = [10,25,50,100].includes(Number(query.limit)) ? Number(query.limit) : 25;
  const offset = Math.max(0, Math.min(2147483647, Number.parseInt(query.offset ?? "0", 10) || 0));
  const publication = (["draft","review","scheduled","published","archived"] as const).find(value => value === query.publication);
  const q = query.q?.trim().slice(0, 100) || undefined;
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (publication) params.set("publication", publication);
  if (limit !== 25) params.set("limit", String(limit));
  if (offset) params.set("offset", String(offset));
  const suffix = params.size ? "?" + params : "";
  const back = path + suffix;

  if (id === "nou") {
    const cancel = <ActionLink href={back}>Înapoi la registru</ActionLink>;
    return (
      <>
        <PageHeader title="Creează un sfat" description="Sfatul zilei cu Nea Gică" icon={<BookOpen />} actions={cancel} />
        {canManage ? (
          <MutationForm action={createDailyTip} title="Creează ciorna" heading={false} cancelHref={back}>
            <TipFields />
          </MutationForm>
        ) : <Feedback title="Acces restricționat">Ai nevoie de permisiunea de editare editorială.</Feedback>}
      </>
    );
  }

  if (id) {
    const tip = await api.get("/v1/staff/adventure/daily-tips/{id}", { params: { id } });
    const detail = path + "/" + tip.id + suffix;
    const canEdit = canManage && tip.workingState === "draft";
    const editParams = new URLSearchParams(params);
    editParams.set("mod", "editare");
    if (canEdit && query.mod === "editare") {
      return (
        <>
          <PageHeader title="Editează ciorna" description="Sfatul zilei cu Nea Gică" icon={<BookOpen />} actions={<ActionLink href={detail}>Înapoi la sfat</ActionLink>} />
          <MutationForm action={editDailyTip.bind(null, tip.id, tip.version, params.toString())} title="Salvează ciorna" heading={false} cancelHref={detail}>
            <TipFields tip={tip} />
          </MutationForm>
        </>
      );
    }

    const canSchedule = canPublish && (tip.workingState === "review" ||
      (tip.workingState === null && tip.publishedVersion !== null && !tip.withdrawnAt));
    const actions = availableActions(tip, canManage, canPublish);
    return (
      <>
        <PageHeader title={tip.headline} description="Sfatul zilei cu Nea Gică" icon={<BookOpen />}
          actions={<><ActionLink href={back}>Înapoi la registru</ActionLink>
            {canEdit && <ActionLink href={path + "/" + tip.id + "?" + editParams}>Editează ciorna</ActionLink>}</>} />
        <section className="table-card daily-tip-preview">
          <ValueList fields={[
            ["Univers", universeLabels[tip.universe]], ["Categorie", dailyTipCategoryLabels[tip.category]],
            ["Publicare", states[tip.publication]],
            ["Versiune de lucru", tip.workingState ? states[tip.workingState] : null],
            ["Programat pentru", tip.scheduledFor ? scheduledDateFormat.format(new Date(tip.scheduledFor)) : null],
            ["Prima aprobare pentru publicare", tip.publishedAt ? dateFormat.format(new Date(tip.publishedAt)) : null],
          ]} />
          {tip.publication === "published" && tip.workingState && <p>Versiunea publicată rămâne vizibilă până la aprobarea reviziei.</p>}
          <h2>Textul sfatului</h2>
          <p className="daily-tip-content">{tip.content}</p>
        </section>
        {canSchedule && <MutationForm key={"schedule-" + tip.version} action={scheduleDailyTip.bind(null, tip.id, tip.version)}
          title="Salvează programarea" heading="Programează publicarea"
          confirmation="Salvezi ziua de publicare? Într-o zi viitoare, sfatul va deveni vizibil de la miezul nopții, ora României.">
          <Field name="date" label="Ziua publicării (ora României)" type="date" value={tip.scheduledFor ?? undefined} />
        </MutationForm>}
        {actions.length > 0 && <section className="daily-tip-actions" aria-label="Acțiuni editoriale" key={tip.version}>
          {actions.map(({ action, label, confirmation, primary }) => (
            <MutationForm key={action} formId={"daily-tip-" + action} action={advanceDailyTip.bind(null, tip.id, action, tip.version)}
              title={label} heading={false} confirmation={confirmation} className="daily-tip-transition">
              <button className={primary ? "action-button" : "km0-action"} type="submit">{label}</button>
            </MutationForm>
          ))}
        </section>}
      </>
    );
  }

  const result = await api.get("/v1/staff/adventure/daily-tips", { query: { limit, offset, publication, q } });
  return (
    <>
      <PageHeader title="Sfaturi Nea Gică" description="Registrul sfaturilor zilnice" icon={<BookOpen />}
        actions={canManage && <ActionLink href={path + "/nou" + suffix} primary>Creează un sfat</ActionLink>} />
      <FilterToolbar path={path} label="Filtre sfaturi" resetHref={path} automatic>
        <SearchInput name="q" label="Caută sfaturi" defaultValue={q} placeholder="Titlu" />
        <label>Stare<select name="publication" defaultValue={publication ?? ""}>
          <option value="">Toate stările</option>
          {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
      </FilterToolbar>
      <div className="table-card">
        <DataTable columns={["Titlu", "Univers", "Categorie", "Publicare", "Programat pentru", "Versiune de lucru", "Actualizat", "Acțiuni"]}
          emptyTitle="Niciun sfat" emptyHint={q || publication ? "Schimbă filtrele pentru a vedea alte rezultate." : "Registrul sfaturilor este gol."}
          rows={result.items.map(tip => ({ key: tip.id, cells: [
            tip.headline, universeLabels[tip.universe], dailyTipCategoryLabels[tip.category], states[tip.publication],
            tip.scheduledFor ? scheduledDateFormat.format(new Date(tip.scheduledFor)) : "—",
            tip.workingState ? states[tip.workingState] : "—", dateFormat.format(new Date(tip.updatedAt)),
            <IconAction key="open" href={path + "/" + tip.id + suffix} label={"Deschide " + tip.headline}><ChevronRight size={17} /></IconAction>,
          ] }))} />
        <Pagination base={path} state={{ q, publication }} page={result} resize />
      </div>
    </>
  );
}
