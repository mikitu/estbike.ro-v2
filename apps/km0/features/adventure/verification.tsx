import { registerCounts } from "../../lib/register-counts";
import { demoChoices, demoValue } from "../../lib/data-scope";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  Bike,
  CarFront,
  ChevronDown,
  CheckCircle2,
  Clock3,
  FileCheck2,
  FilePenLine,
  FileWarning,
  Image as ImageIcon,
  ListFilter,
  MapPin,
  MapPinned,
  Motorbike,
  Route,
  RotateCcw,
  Sailboat,
  ShieldCheck,
  Snowflake,
  Tent,
  TriangleAlert,
  UserRoundCheck,
  UserRoundSearch,
  type LucideIcon,
} from "lucide-react";
import type { operations } from "../../../../packages/contracts/api";
import type { requireSession } from "../../lib/session";
import { QueueFilters } from "../../components/queue-filters";
import { FilterToolbar } from "../../components/filter-toolbar";
import { SearchInput } from "../../components/search-input";
import { DashboardThumbnail } from "../../components/dashboard-thumbnail";
import { ApiFailure, Feedback, Pagination } from "../../components/management";
import { QueueMetrics, QueueRegistry, WorkQueue } from "../../components/work-queue";
import { pathForRecord, publicationLabels, universeLabels } from "./config";
import { adventureAsset } from "./forms";
import { filterHref } from "../../lib/pagination";

type Review = operations["listAdventureReview"];
type Filters = NonNullable<Review["parameters"]["query"]>;
type Page = Review["responses"][200]["content"]["application/json"];
type Row = Page["items"][number];
type Code = Row["problems"][number]["code"];
type Group = NonNullable<Filters["queue"]>;
type Props = {
  api: Awaited<ReturnType<typeof requireSession>>["api"];
  path: string;
  query: Record<string, string | undefined>;
  paging: { limit: number; offset: number };
};
const groups = {
  attention: "Necesită atenție",
  published: "Publicate cu probleme",
  verification: "Trasee de verificat",
  incomplete: "Experiențe cu date lipsă",
  expiry: "Dovezi care expiră",
  access: "Acces și GPX",
  organisers: "Organizatori",
  media: "Drepturi media",
} satisfies Record<Group, string>;
const metrics = [
  ["attention", TriangleAlert, "orange"],
  ["published", FileWarning, "red"],
  ["verification", Route, "green"],
  ["incomplete", Tent, "blue"],
  ["expiry", Clock3, "purple"],
] as const;
const kinds = { destination: "Destinație", experience: "Experiență", route: "Traseu" };
const worlds = { velo: Bike, moto: Motorbike, "atv-ssv": CarFront, snow: Snowflake, marine: Sailboat };
const tabs = {
  universe: "general",
  cover: "media",
  rights: "media",
  destination: "asocieri",
  activity: "traseu",
  gpxActivity: "gpx",
  gpxMissing: "gpx",
  gpxApproval: "gpx",
  conflict: "acces",
  access: "acces",
  expired: "acces",
  expiry: "acces",
  organiser: "asocieri",
  contact: "asocieri",
  safety: "conditii",
  eligibility: "conditii",
  active: "conditii",
  cancellation: "conditii",
} satisfies Record<Code, string>;
const quick = [
  ["attention", ListFilter],
  ["access", MapPinned],
  ["organisers", UserRoundCheck],
  ["expiry", Clock3],
] as const;
function choice<T extends string>(values: Record<T, string>, value?: string) {
  return value && Object.hasOwn(values, value) ? (value as T) : undefined;
}
function select(name: string, label: string, choices: Record<string, string>, value?: string) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value ?? ""}>
        <option value={name === "queue" ? "all" : ""}>Toate</option>
        {Object.entries(choices).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
function ReviewLine({ row, group, issue }: { row: Row; group?: Group; issue?: string }) {
  const Type = { route: Route, experience: Tent, destination: MapPin }[row.kind];
  const State = row.publication === "published" ? CheckCircle2 : row.publication === "review" ? Clock3 : FilePenLine;
  const preferred =
    group === "expiry"
      ? ["expired", "expiry"]
      : group === "media"
        ? ["cover", "rights"]
        : group === "organisers"
          ? ["organiser", "contact"]
          : group === "access" || group === "verification"
            ? ["gpxActivity", "gpxMissing", "gpxApproval", "access", "conflict"]
            : [];
  const priority = (problem: Row["problems"][number]) =>
    issue && (problem.title + " " + problem.message).toLocaleLowerCase("ro").includes(issue.toLocaleLowerCase("ro"))
      ? 2
      : Number(preferred.includes(problem.code));
  const [first, ...rest] = [...row.problems].sort((a, b) => priority(b) - priority(a));
  const tab = first ? tabs[first.code] : "publicare";
  const Issue: LucideIcon =
    (
      { gpx: FileCheck2, asocieri: UserRoundSearch, media: ImageIcon, acces: ShieldCheck } as Record<string, LucideIcon>
    )[tab] ?? FileWarning;
  const href = (target: string) => pathForRecord(row.kind, row.id) + "?tab=" + target;
  return (
    <tr className="queue-row">
      <th scope="row">
        <div className="queue-id">
          <DashboardThumbnail src={row.hero ? adventureAsset(row.hero.reference, row.hero.id) : undefined} />
          <strong>{row.title}</strong>
        </div>
      </th>
      <td>
        <div className="queue-type">
          <Type size={17} />
          {kinds[row.kind]}
        </div>
      </td>
      <td>
        {row.universes.length
          ? row.universes.map((u) => {
              const Icon = worlds[u];
              return (
                <div key={u} className="queue-world">
                  <Icon size={16} />
                  {universeLabels[u]}
                </div>
              );
            })
          : "Fără univers"}
      </td>
      <td>
        <span className="queue-badge" data-state={row.publication}>
          <State size={14} />
          {publicationLabels[row.publication]}
        </span>
      </td>
      <td>
        {first ? (
          <div className="queue-issue">
            <i>
              <Issue size={18} />
            </i>
            <div>
              <strong>{first.title}</strong>
              {rest.length > 0 && <em>+{rest.length}</em>}
              <p>{first.message}</p>
              {rest.length > 0 && (
                <details>
                  <summary className="queue-more">
                    <ChevronDown size={14} />
                    {rest.map((issue) => issue.title).join(" · ")}
                  </summary>
                  {rest.map((issue) => (
                    <Link key={issue.code} prefetch={false} href={href(tabs[issue.code])}>
                      {issue.message} <ArrowRight size={14} />
                    </Link>
                  ))}
                </details>
              )}
            </div>
          </div>
        ) : (
          <span className="queue-ready">
            <CheckCircle2 size={17} />
            Pregătit pentru evaluarea editorială
          </span>
        )}
      </td>
      <td>
        <Link
          className="queue-action"
          href={href(tab)}
          prefetch={false}
          aria-label={(first ? "Rezolvă" : "Verifică") + " · " + row.title + " · " + (first?.title ?? "Publicare")}
        >
          {first ? "Rezolvă" : "Verifică"}
          <ArrowRight size={16} />
        </Link>
      </td>
    </tr>
  );
}
async function Registry({ api, path, query, paging }: Props) {
  const group = choice(
    groups,
    query.queue ?? (query.q || query.issue || query.kind || query.publication ? "all" : "attention"),
  );
  const universe = choice(universeLabels, query.universe);
  const filters = {
    ...paging,
    demo: demoValue(query.demo),
    queue: group,
    universe,
    publication: choice(publicationLabels, query.publication),
    kind: choice(kinds, query.kind),
    q: query.q?.trim() || undefined,
    issue: query.issue?.trim() || undefined,
  };
  let page: Page;
  try {
    page = await api.get("/v1/staff/adventure/review", { query: filters });
  } catch (error) {
    return <ApiFailure error={error} retry={path} />;
  }
  const link = (queue?: Group, keep = false) =>
    filterHref(
      path,
      Object.entries({ ...(keep ? query : {}), universe, demo: filters.demo, limit: String(paging.limit), queue: queue ?? "all" }),
    );
  const reset = link();
  const selected = { ...query, queue: group ?? "all" };
  const filtered = !!(filters.demo || filters.q || filters.issue || filters.publication || filters.kind);
  const noIssues = group === "attention" && !filtered && !page.counts.attention;
  return (
    <>
      <QueueMetrics
        label="Indicatori pentru universul selectat"
        items={metrics.map(([key, icon, tone]) => ({
          icon,
          tone,
          label: groups[key],
          value: page.counts[key],
          active: group === key,
          href: link(key),
        }))}
      />
      <QueueFilters
        summary={[group ? groups[group] : "Toate", universe && universeLabels[universe], filtered && "selecție activă"]
          .filter(Boolean)
          .join(" · ")}
      >
        <FilterToolbar counts={registerCounts(page,"universe queue kind demo publication")}
          automatic
          key={JSON.stringify([group, universe, filters.demo, filters.kind, filters.publication])}
          resetFields={["universe", "demo", "kind", "publication", "issue", "q"]}
          path={path}
          className="queue-filter"
          label="Filtre de verificare"
          showReset={false}
          resetHref={path + "?queue=all"}
        >
          <input type="hidden" name="limit" value={paging.limit} />
          <div>
            Denumire
            <SearchInput
              name="q"
              label="Denumire"
              maxLength={200}
              defaultValue={query.q}
              placeholder="Caută după denumire"
            />
          </div>
          {select("universe", "Univers", universeLabels, universe)}
          {select("queue", "Grup", groups, group ?? "all")}
          {select("kind", "Tip", kinds, filters.kind)}
          {select("demo", "Tipul datelor", demoChoices, filters.demo)}
          {select("publication", "Stare editorială", publicationLabels, filters.publication)}
          <div>
            Problemă
            <SearchInput
              name="issue"
              label="Problemă"
              maxLength={200}
              defaultValue={query.issue}
              placeholder="Caută o problemă"
            />
          </div>
          <button type="reset" className="km0-action">
            <RotateCcw size={16} />
            Resetează filtrele
          </button>
        </FilterToolbar>
      </QueueFilters>
      <QueueRegistry
        title="Fișe de verificat"
        total={page.total}
        quick={quick.map(([key, Icon]) => (
          <Link prefetch={false} key={key} aria-current={group === key ? "page" : undefined} href={link(key, true)}>
            <Icon size={15} />
            {key === "attention" ? "Toate problemele" : groups[key]}
          </Link>
        ))}
      >
        {page.items.length ? (
          <table className="queue-table">
            <thead>
              <tr>
                {["Fișă", "Tip", "Univers", "Stare editorială", "Probleme identificate", "Acțiuni"].map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.items.map((row) => (
                <ReviewLine key={row.id} row={row} group={group} issue={filters.issue} />
              ))}
            </tbody>
          </table>
        ) : (
          <Feedback
            title={
              page.total
                ? "Pagina nu mai conține fișe"
                : noIssues
                  ? "Nu sunt probleme de verificare"
                  : "Nicio fișă pentru filtrele alese"
            }
          >
            <Link href={page.total ? link(group, true) : reset}>
              {page.total ? "Revino la prima pagină" : "Vezi toate fișele din acest univers"}
            </Link>
          </Feedback>
        )}
        {!!page.total && <Pagination base={path} state={selected} page={page} resize />}
      </QueueRegistry>
    </>
  );
}
export function Verification(props: Props) {
  return (
    <WorkQueue
      title="Verificare și publicare"
      description="Gestionează verificările, dovezile și pregătirea conținutului pentru publicare."
      icon={ShieldCheck}
    >
      <Suspense fallback={<p role="status">Se încarcă fișele de verificat…</p>}>
        <Registry {...props} />
      </Suspense>
    </WorkQueue>
  );
}
