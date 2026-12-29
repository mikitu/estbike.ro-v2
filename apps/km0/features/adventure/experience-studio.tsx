import type { ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronRight, CircleAlert, Compass, Eye, ArrowLeft } from "lucide-react";
import { EditorTabs, EditorCard, DevicePreview } from "../../components/entity-editor";
import { DashboardThumbnail } from "../../components/dashboard-thumbnail";
import { MutationForm } from "../../components/mutation-form";
import { ActionLink } from "../../components/actions";
import { Field, TextField, SelectField } from "../../components/operations";
import { DataTable, Feedback, Pagination } from "../../components/management";
import { CataloguePicker } from "../../components/catalogue-picker";
import type { requireSession } from "../../lib/session";
import { type AdventureRecord, publicationLabels, universeLabels, statusLabels, pathForRecord } from "./config";
import { mutate } from "./actions";
import { adventureAsset, Media, Recommendations, RomanianDate } from "./forms";
import { DestinationLinks } from "./destination-fields";
import { Itinerary } from "./itinerary";
import { NumberRange, Taxonomy, Story, Points, Seo } from "./experience-fields";
import type { ExperienceDetails } from "./experience-write";

const tabs = {
  general: "Prezentare generală",
  editorial: "Conținut editorial",
  itinerar: "Itinerar",
  conditii: "Condiții de participare",
  sesiuni: "Sesiuni și solicitări",
  asocieri: "Asocieri",
  media: "Galerie media",
  recomandari: "Recomandări",
  previzualizare: "Previzualizare",
  publicare: "SEO și publicare",
  istoric: "Istoric și audit",
};
type Props = Pick<Awaited<ReturnType<typeof requireSession>>, "api"> & {
  record?: AdventureRecord;
  path: string;
  query: Record<string, string | undefined>;
  canManage: boolean;
  canPublish: boolean;
  enquiries: boolean;
  organisers: { id: string; name: string; verified: boolean; relationship: string }[];
};
function Cover({ record }: { record: AdventureRecord }) {
  return <DashboardThumbnail src={record.hero ? adventureAsset(record.hero.reference, record.hero.id) : undefined} />;
}
function Readiness({ record, base }: { record: AdventureRecord; base: string }) {
  const group = (issue: string) =>
    /univers/i.test(issue)
      ? "general"
      : /drepturi|fotografie/i.test(issue)
        ? "media"
        : /organizator|destinație/i.test(issue)
          ? "asocieri"
          : "conditii";
  return (
    <EditorCard title="Pregătire pentru publicare">
      {(["general", "asocieri", "conditii", "media"] as const).map((key) => {
        const issues = record.issues.filter((i) => group(i) === key);
        return (
          <Link key={key} className="editor-check" href={base + "?tab=" + key}>
            {issues.length ? <CircleAlert color="#c45b00" /> : <CheckCircle2 color="#39743a" />}
            <span>
              {tabs[key]}
              <small>{issues.join(" ") || "Fără blocaje raportate"}</small>
            </span>
            <ChevronRight />
          </Link>
        );
      })}
      {record.editorialConcept && <p>Propunere editorială · Organizatorul și rezervările nu se aplică.</p>}
    </EditorCard>
  );
}
function Conditions({ record }: { record: AdventureRecord }) {
  const d = record.details as ExperienceDetails;
  const seasons: Record<string, string> = { primavara: "Primăvară", vara: "Vară", toamna: "Toamnă", iarna: "Iarnă" };
  const field = (name: string, label: string, value?: string | number, type = "text") => (
    <Field optional name={name} label={label} value={value?.toString()} type={type} />
  );
  return (
    <div className="editor-stack">
      <EditorCard title="Tip și participare">
        {record.editorialConcept && (
          <p>Idee de experiență în planificare. Păstrează modul informativ fără locuri sau preț.</p>
        )}
        <div className="adventure-fields">
          {field("experienceType", "Tip experiență", d.type)}
          {field("participationLevel", "Nivel de participare", d.participationLevel)}
          {field("minimumAge", "Vârstă minimă (ani)", d.minimumAge, "number")}
          <SelectField
            name="operationalStatus"
            label="Stare operațională"
            options={record.editorialConcept ? ["planning"] : ["planning", "active", "paused", "ended"]}
            labels={statusLabels}
            value={d.operationalStatus ?? "planning"}
          />
          <SelectField
            name="mode"
            label="Mod de participare"
            options={
              record.editorialConcept ? ["information"] : ["interest", "information", "participation", "external"]
            }
            labels={statusLabels}
            value={d.mode ?? "interest"}
          />
          <SelectField
            name="pricing"
            label="Tarifare"
            options={record.editorialConcept ? ["unannounced"] : ["unannounced", "free", "indicative", "on_request"]}
            labels={statusLabels}
            value={d.pricing ?? "unannounced"}
          />
          {!record.editorialConcept && (
            <>
              <label>
                Preț orientativ
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  name="price"
                  defaultValue={d.indicativePrice ? d.indicativePrice.amountMinor / 100 : undefined}
                />
              </label>
              {field("currency", "Monedă (ISO)", d.indicativePrice?.currency)}
            </>
          )}
        </div>
      </EditorCard>
      <EditorCard title="Durată și sezoane">
        <div className="adventure-fields">
          {field("durationMinutes", "Durată (min)", d.durationMinutes, "number")}
          <NumberRange duration low={d.planningDurationMinutes?.min} high={d.planningDurationMinutes?.max} />
        </div>
        <fieldset className="studio-options">
          <legend>Sezoane</legend>
          {[...new Set([...Object.keys(seasons), ...(d.seasons ?? [])])].map((id) => (
            <label key={id}>
              <input type="checkbox" name="season" value={id} defaultChecked={d.seasons?.includes(id)} />
              {seasons[id] ?? id}
            </label>
          ))}
        </fieldset>
      </EditorCard>
      <EditorCard title="Condiții și organizare">
        <div className="adventure-fields">
          {!record.editorialConcept && (
            <>
              <NumberRange low={d.minimumParticipants} high={d.maximumParticipants} />
            </>
          )}
          {(
            [
              ["eligibility", "Eligibilitate"],
              ["safety", "Siguranță"],
              ["cancellation", "Anulare"],
              ["schedule", "Program"],
              ["meetingInstructions", "Întâlnire"],
            ] as const
          ).map(([name, label]) => (
            <TextField key={name} name={name} label={label} max={12000} optional value={d[name]} />
          ))}
        </div>
      </EditorCard>
      <EditorCard title="Descoperire">
        {field("discoveryRank", "Ordine în descoperire", d.discoveryRank, "number")}
      </EditorCard>
    </div>
  );
}

function Associations({ record: r, organisers, canManage }: Props & { record: AdventureRecord }) {
  const principal = organisers.find((o) => o.id === r.organiserId);
  return (
    <div className="editor-stack">
      <EditorCard title="Organizatori și parteneri">
        <div className="adventure-fields">
          <div>
            <CataloguePicker
              kind="adventureOrganiser"
              combobox
              required={false}
              name="organiserId"
              label="Organizator principal"
              selected={r.organiserId ? { id: r.organiserId, label: r.organiser ?? "Organizator" } : undefined}
            />
            {principal && (
              <p>
                {principal.verified ? "Verificat" : "Neverificat"} ·{" "}
                {statusLabels[principal.relationship as keyof typeof statusLabels]}
              </p>
            )}
          </div>
          <DestinationLinks
            kind="adventureOrganiser"
            name="supportingOrganiser"
            title="Organizatori de sprijin"
            add="Adaugă organizator"
            editable={canManage}
            max={40}
            items={r.supportingOrganisers.map((id) => ({
              id,
              title: organisers.find((o) => o.id === id)?.name ?? "Organizator asociat",
            }))}
          />
        </div>
      </EditorCard>
      <div className="editor-groups">
        {(
          [
            ["destination", "destination", "Destinații", "adventureDestination"],
            ["route", "route", "Trasee", "adventureRoute"],
            ["related", "experience", "Experiențe asociate", "adventureExperience"],
            ["related", "destination", "Alte destinații", "adventureDestination"],
            ["related", "route", "Alte trasee", "adventureRoute"],
          ] as const
        ).map(([role, kind, title, picker]) => {
          const items = r.links.filter((l) => l.role === role && l.kind === kind);
          return (
            <section className="editor-card" key={title}>
              <DestinationLinks
                name={"link-" + role}
                kind={picker}
                title={title}
                items={items}
                max={100}
                scope={r.id}
                editable={canManage}
                add="Adaugă asociere"
              />
              {items.map((l) => (
                <Link key={l.id} href={pathForRecord(l.kind, l.id)}>
                  Deschide · {l.title}
                </Link>
              ))}
            </section>
          );
        })}
        <section className="editor-card">
          <DestinationLinks
            name="guideId"
            title="Articole publicate"
            add="Adaugă articol"
            kind="adventureArticle"
            items={r.guides}
            max={25}
            editable={canManage}
          />
        </section>
      </div>
      {r.linkedFrom.length > 0 && (
        <EditorCard title="Fișe care trimit aici">
          {r.linkedFrom.map((l) => (
            <Link key={l.id} href={pathForRecord(l.kind, l.id)}>
              {l.title}
            </Link>
          ))}
        </EditorCard>
      )}
    </div>
  );
}

async function Sessions({ api, record: r, query, canManage, enquiries, path }: Props & { record: AdventureRecord }) {
  const base = path + "/" + r.id;
  const calendar = "/operatiuni/adventure-calendar",
    requests = "/operatiuni/adventure-solicitari";
  const showing = enquiries && query.list === "requests";
  const page = {
    experienceId: r.id,
    limit: [10, 25, 50, 100].includes(Number(query.limit)) ? Number(query.limit) : 10,
    offset: Math.max(0, Number.parseInt(query.offset ?? "0") || 0),
  };
  const [sessions, recent] = await Promise.all([
    api.get("/v1/staff/adventure/sessions", {
      query: { ...page, limit: showing ? 1 : page.limit, offset: showing ? 0 : page.offset },
    }),
    enquiries
      ? api.get("/v1/staff/adventure/enquiries", {
          query: { ...page, limit: showing ? page.limit : 1, offset: showing ? page.offset : 0 },
        })
      : undefined,
  ]);
  return (
    <EditorCard title="Sesiuni și solicitări">
      <div className="adventure-actions">
        <ActionLink href={base + "?tab=sesiuni"} primary={!showing}>
          Sesiuni ({sessions.total})
        </ActionLink>
        {recent && (
          <ActionLink href={base + "?tab=sesiuni&list=requests"} primary={showing}>
            Solicitări ({recent.total})
          </ActionLink>
        )}
        <ActionLink href={calendar + "?experienceId=" + r.id}>Calendar</ActionLink>
        {!r.editorialConcept && canManage && r.publication !== "archived" && (
          <ActionLink primary href={calendar + "/nou?experienceId=" + r.id}>
            Adaugă o sesiune
          </ActionLink>
        )}
      </div>
      {showing && recent ? (
        <DataTable
          columns={["Solicitant", "Data", "Stare", "Detalii"]}
          rows={recent.items.map((i) => ({
            key: i.id,
            cells: [
              i.name,
              RomanianDate(i.createdAt),
              statusLabels[i.status],
              <ActionLink key="request" href={requests + "/" + i.id}>
                Deschide
              </ActionLink>,
            ],
          }))}
          emptyTitle="Nicio solicitare pentru această experiență"
        />
      ) : (
        <DataTable
          columns={["Data și ora", "Capacitate", "În așteptare", "Confirmați", "Stare", "Acțiuni"]}
          emptyTitle="Nu există sesiuni programate"
          emptyHint={
            r.editorialConcept
              ? "Aceasta este o propunere editorială fără program de înscrieri."
              : "Consultă calendarul pentru planificare."
          }
          rows={sessions.items.map((i) => ({
            key: i.id,
            cells: [
              RomanianDate(i.startsAt),
              i.capacity,
              i.pending,
              i.confirmed,
              statusLabels[i.status],
              <div key="actions" className="adventure-actions">
                <ActionLink href={calendar + "/" + i.id}>{canManage ? "Editează" : "Detalii"}</ActionLink>
                {enquiries && <ActionLink href={requests + "?sessionId=" + i.id}>Participanți</ActionLink>}
              </div>,
            ],
          }))}
        />
      )}
      <Pagination base={base} state={query} page={showing && recent ? recent : sessions} resize />
    </EditorCard>
  );
}

const audit: Record<string, string> = {
  "content.create": "Fișă creată",
  "content.edit": "Fișă modificată",
  "media.add": "Material adăugat",
  "media.edit": "Material actualizat",
  "recommendation.add": "Recomandare adăugată",
  "recommendation.remove": "Recomandare retrasă",
  "recommendation.edit": "Recomandare modificată",
  "publication.published": "Publicare",
  "publication.review": "Trimitere în evaluare",
  "publication.archived": "Arhivare",
  "publication.draft": "Revenire la ciornă",
  "discovery.import": "Import în registru",
  "editorial.import": "Import editorial",
};

export async function ExperienceStudio(props: Props) {
  const { record: r, api, path, query, canPublish, canManage } = props;
  if (!r && !canManage) return <Feedback title="Acces restricționat" />;
  const tab = r && query.tab && Object.hasOwn(tabs, query.tab) ? (query.tab as keyof typeof tabs) : "general";
  const base = path + "/" + (r?.id ?? "nou");
  const d = r?.details as ExperienceDetails | undefined;
  const form = (children: ReactNode) =>
    canManage ? (
      <MutationForm
        action={mutate.bind(null, "record", path, r?.id)}
        heading={false}
        title={r ? "Salvează modificările" : "Creează experiența"}
        cancelHref={r ? base + "?tab=" + tab : path}
        className="editor-form"
        reloadOnCancel={!!r}
        key={tab}
      >
        <input type="hidden" name="kind" value="experience" />
        <input type="hidden" name="experienceTab" value={tab} />
        <input type="hidden" name="revision" value={r?.revision ?? ""} />
        {r?.publication === "published" && (
          <p className="notice">Salvarea modificărilor trimite experiența înapoi în evaluare.</p>
        )}
        {children}
      </MutationForm>
    ) : (
      <div className="operation-form editor-form">
        <fieldset disabled>{children}</fieldset>
      </div>
    );
  let body: ReactNode;
  if (tab === "general") {
    const options = await api.get("/v1/staff/adventure/disciplines", {});
    body = (
      <div className="editor-split">
        {form(
          <>
            <EditorCard title="Identitate">
              <Field name="title" label="Denumire *" max={200} value={r?.title} />
              <label>
                Adresă URL *
                <span className="slug-field">
                  <span>/adventure-hub/experiente/</span>
                  <input name="slug" required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={r?.slug} />
                </span>
              </label>
              <Field name="subtitle" label="Subtitlu" optional max={200} value={String(r?.details.subtitle ?? "")} />
              <TextField name="summary" label="Descriere scurtă *" value={r?.summary} max={12000} />
              <div className="studio-options">
                <label>
                  <input name="featured" type="checkbox" defaultChecked={r?.featured} />
                  Conținut recomandat
                </label>
                {!r?.isDemo && (
                  <label>
                    <input name="editorialConcept" type="checkbox" defaultChecked={r?.editorialConcept} />
                    Idee de experiență
                  </label>
                )}
              </div>
            </EditorCard>
            <EditorCard title="Clasificare">
              <Taxonomy
                selected={r?.universes}
                disciplines={r?.disciplines}
                options={options.filter((o) => !o.demoOnly || r?.isDemo)}
              />
            </EditorCard>
          </>,
        )}
        {r ? (
          <aside className="editor-stack">
            <EditorCard title="Fișa experienței">
              <Cover record={r} />
              <h3>{r.title}</h3>
              <p>
                {[publicationLabels[r.publication], d?.type, ...r.universes.map((u) => universeLabels[u])]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <small>Actualizat la {RomanianDate(r.updatedAt)}</small>
            </EditorCard>
            <Readiness record={r} base={base} />
            <ActionLink href={base + "?tab=publicare"}>SEO și publicare</ActionLink>
          </aside>
        ) : (
          <EditorCard title="Experiență nouă">
            <p>Salvează ciorna pentru a adăuga programul, fotografiile și asocierile.</p>
          </EditorCard>
        )}
      </div>
    );
  } else if (r && d) {
    switch (tab) {
      case "editorial":
        body = form(<Story blocks={r.blocks} cover={<Cover record={r} />} title={r.title} base={base} />);
        break;
      case "itinerar":
        body = form(
          <>
            <Itinerary
              record={r}
              images={Object.fromEntries(r.media.map((m) => [m.id, adventureAsset(m.reference, m.id)]))}
            />
            <EditorCard title="Activitate și dificultate">
              <div className="adventure-fields">
                <Field name="nights" label="Nopți" type="number" optional value={d.nights?.toString()} />
                {(["audience", "activity", "difficulty", "technicalDifficulty"] as const).map((key, i) => (
                  <Field
                    key={key}
                    name={key}
                    label={["Public", "Activitate", "Dificultate fizică", "Dificultate tehnică"][i]}
                    optional
                    value={d[key]}
                  />
                ))}
                <TextField
                  name="assessmentSource"
                  label="Baza evaluării"
                  max={12000}
                  value={d.assessmentSource}
                  optional
                />
                <TextField
                  name="notes"
                  label="Dovezi și restricții"
                  max={12000}
                  value={d.verification?.notes}
                  optional
                />
                <Field
                  name="verifiedOn"
                  label="Data verificării"
                  type="date"
                  optional
                  value={d.verification?.verifiedOn}
                />
              </div>
            </EditorCard>
            <section className="editor-card">
              <Points items={d.points} editable={canManage} />
            </section>
            <EditorCard title="Sfaturi Nea Gică">
              {r.availableTips?.length ? (
                r.availableTips.map((t) => (
                  <label key={t.id} className="tip-option">
                    <input
                      type="checkbox"
                      name="dailyTip"
                      value={t.id}
                      defaultChecked={r.dailyTipIds?.includes(t.id)}
                    />
                    {t.headline}
                    <small>{t.content}</small>
                  </label>
                ))
              ) : (
                <p>Nu există sfaturi publicate pentru universurile selectate.</p>
              )}
            </EditorCard>
          </>,
        );
        break;
      case "conditii":
        body = form(<Conditions record={r} />);
        break;
      case "asocieri":
        body = form(<Associations {...props} record={r} />);
        break;
      case "sesiuni":
        body = await Sessions({ ...props, record: r });
        break;
      case "media":
        body = <Media {...props} record={r} />;
        break;
      case "recomandari":
        body = <Recommendations {...props} record={r} />;
        break;
      case "previzualizare":
        body = <DevicePreview src={"/experience-preview/" + r.id} />;
        break;
      case "publicare": {
        const states = {
          draft: ["review", "archived"],
          review: ["draft", "published", "archived"],
          published: ["review", "archived"],
          archived: ["draft"],
        } as const;
        body = (
          <div className="editor-split">
            {form(<Seo record={r} />)}
            <aside className="editor-stack">
              <Readiness record={r} base={base} />
              {canPublish ? (
                <MutationForm
                  action={mutate.bind(null, "publish", path, r.id)}
                  title="Confirmă schimbarea"
                  heading={publicationLabels[r.publication]}
                  confirmation="Aplici noua stare editorială pentru versiunea salvată?"
                  cancelHref={base}
                >
                  <input type="hidden" name="revision" value={r.revision} />
                  <SelectField
                    name="publication"
                    label="Stare nouă"
                    options={states[r.publication].filter((s) => s !== "published" || !r.issues.length)}
                    labels={publicationLabels}
                  />
                </MutationForm>
              ) : (
                <p>Schimbarea stării necesită drept de publicare.</p>
              )}
            </aside>
          </div>
        );
        break;
      }
      case "istoric": {
        const limit = [10, 25, 50, 100].includes(Number(query.limit)) ? Number(query.limit) : 10;
        const total = r.history.length;
        const offset = Math.max(
          0,
          Math.min(Number.parseInt(query.offset ?? "0") || 0, Math.floor((total - 1) / limit) * limit),
        );
        const items = r.history.slice(offset, offset + limit);
        body = (
          <EditorCard title="Istoric și audit">
            <DataTable
              columns={["Data și ora", "Utilizator", "Acțiune", "Detalii"]}
              emptyTitle="Nu sunt disponibile evenimente de audit"
              rows={items.map((item, i) => ({
                key: String(i),
                cells: [
                  RomanianDate(item.at),
                  item.actor,
                  audit[item.action.replace(/^adventure\./, "")] ?? "Actualizare",
                  <details key="details">
                    <summary>Eveniment</summary>
                    {item.action}
                  </details>,
                ],
              }))}
            />
            {total > 0 && (
              <Pagination
                base={base}
                state={query}
                page={{ limit, offset, total, items, hasMore: offset + limit < total }}
                resize
              />
            )}
            <small>Cel mult 50 de evenimente recente pentru această fișă.</small>
          </EditorCard>
        );
      }
    }
  }
  return (
    <div className="entity-editor" key={base + tab}>
      <nav className="editor-crumb" aria-label="Fir de navigare">
        <Link href="/operatiuni/adventure-hub">Adventure Hub</Link> / <Link href={path}>Experiențe</Link> /{" "}
        {r?.title ?? "Experiență nouă"}
      </nav>
      <header className="editor-head">
        <span className="editor-symbol">
          <Compass />
        </span>
        <div>
          <h1>{r?.title ?? "Experiență nouă"}</h1>
          {r && (
            <div className="editor-meta">
              <strong>{publicationLabels[r.publication]}</strong>
              {r.editorialConcept && <span>Propunere editorială</span>}
              {r.isDemo && <span>Date demonstrative</span>}
              <span>{d?.type}</span>
              <span>{r.universes.map((u) => universeLabels[u]).join(" · ")}</span>
              <small>{RomanianDate(r.updatedAt)}</small>
            </div>
          )}
        </div>
        <div className="adventure-actions">
          {r && (
            <>
              <Cover record={r} />
              <ActionLink href={base + "?tab=previzualizare"}>
                <Eye size={16} />
                Previzualizează
              </ActionLink>
            </>
          )}
          <ActionLink href={path}>
            <ArrowLeft size={16} />
            Înapoi la registru
          </ActionLink>
        </div>
      </header>
      {r && <EditorTabs tabs={tabs} base={base} active={tab} />}
      <div className="editor-stack" key={tab}>
        {body}
      </div>
    </div>
  );
}
