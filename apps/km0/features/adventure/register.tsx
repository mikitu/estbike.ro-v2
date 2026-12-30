import { registerCounts } from "../../lib/register-counts";
import {
  Archive,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FilePenLine,
  Handshake,
  Inbox,
  Layers,
  Lightbulb,
  MapPin,
  Route,
  Tent,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { QueueMetrics, QueueRegistry, WorkQueue } from "../../components/work-queue";
import { QueueFilters } from "../../components/queue-filters";
import { FilterToolbar } from "../../components/filter-toolbar";
import { DataTable, Pagination } from "../../components/management";
import { filterHref } from "../../lib/pagination";
import { sections } from "./config";
import "./register.css";

const registers = {
  "adventure-articole": [BookOpen, "Urmărește publicarea ghidurilor, autorii și versiunile în lucru.", "Articole"],
  "adventure-sfaturi": [Lightbulb, "Verifică sfaturile publicate și programările următoare.", "Sfaturi zilnice"],
  "adventure-destinatii": [
    MapPin,
    "Vezi regiunile, traseele și experiențele asociate fiecărei destinații.",
    "Destinații",
  ],
  "adventure-trasee": [Route, "Verifică dificultatea, accesul și starea fiecărui traseu.", "Trasee"],
  "adventure-experiente": [Tent, "Vezi organizatorii, sesiunile următoare și opțiunile de participare.", "Experiențe"],
  "adventure-solicitari": [Inbox, "Urmărește cererile primite și confirmările de participare.", "Solicitări"],
  "adventure-organizatori": [Handshake, "Verifică organizatorii și starea colaborărilor.", "Organizatori"],
} as const;
type Choice<T> = readonly [T, string, LucideIcon, "blue" | "orange" | "purple" | "green" | "red"];
export const editorialStates = [
  ["published", "Publicate", CheckCircle2, "green"],
  ["review", "În evaluare", Clock3, "orange"],
  ["draft", "Ciorne", FilePenLine, "purple"],
  ["archived", "Arhivate", Archive, "red"],
] as const;
export const tipStates = [
  editorialStates[0],
  ["scheduled", "Programate", CalendarClock, "purple"],
  editorialStates[1],
  editorialStates[2],
] as const;
export const requestStates = [
  ["new", "Noi", Inbox, "orange"],
  ["review", "În evaluare", Clock3, "purple"],
  ["waiting", "Așteaptă clientul", Users, "red"],
  ["closed", "Închise", CheckCircle2, "green"],
] as const;
export const partnerStates = [
  ["true", "Verificați", UserCheck, "green"],
  ["false", "În evaluare", Clock3, "orange"],
] as const;

type Query = Record<string, string | undefined>;
export async function Register<T extends string>({
  section,
  actions,
  filters,
  query,
  path,
  reset,
  choices,
  field = "publication",
  count,
  page,
  columns,
  rows,
  emptyHint,
  quick,
}: {
  section: keyof typeof registers;
  actions?: ReactNode;
  filters: ReactNode;
  query: Query;
  path: string;
  reset?: string;
  choices: readonly Choice<T>[];
  field?: "publication" | "verified" | "status";
  count: (value?: T) => Promise<{ total: number }>;
  page: { limit: number; offset: number; total: number; hasMore: boolean };
  columns: string[];
  rows: { key: string; cells: ReactNode[] }[];
  emptyHint?: string;
  quick?: ReactNode;
}) {
  const [icon, description, label] = registers[section];

  const options: Choice<T | undefined>[] = [[undefined, "Total", Layers, "blue"], ...choices];
  const metrics = await Promise.all(
    options.map(async ([value, label, icon, tone]) => {
      const selected = value === query[field] || (!query[field] && !value);
      return {
        label,
        icon,
        tone,
        active: selected,
        value: selected ? page.total : (await count(value)).total,
        href: filterHref(path, Object.entries({ ...query, [field]: value })),
      };
    }),
  );
  const selectedFilters = Object.keys(query).filter(
    (key) => query[key] && !["offset", "limit", "sort"].includes(key),
  ).length;
  return (
    <WorkQueue title={sections[section]} icon={icon} description={description} actions={actions}>
      <div className="hub-register" data-section={section}>
        <QueueMetrics items={metrics} label={"Filtre după stare · " + label} />
        <QueueFilters summary={selectedFilters === 1 ? "Un filtru activ" : selectedFilters ? String(selectedFilters) + " active" : "Toate"}>
          <FilterToolbar counts={registerCounts(page,"universe demo publication verified relationship pending status kind participation organiserId experienceId sessionId")}
            key={JSON.stringify([query[field],query.sort,query.sessionId,query.experienceId])}
            automatic
            path={path}
            resetHref={reset ?? path}
            label={"Filtre · " + label}
            className="queue-filter"
          >
            <input type="hidden" name="limit" value={page.limit} />
            {filters}
          </FilterToolbar>
        </QueueFilters>
        <QueueRegistry title={label} total={page.total} quick={quick}>
          <DataTable
            label={label}
            columns={columns}
            rows={rows}
            emptyTitle={selectedFilters ? "Nicio potrivire" : "Nicio înregistrare"}
            emptyHint={emptyHint ?? "Nu există rezultate pentru selecția curentă."}
          />
          <Pagination base={path} state={query} page={page} resize />
        </QueueRegistry>
      </div>
    </WorkQueue>
  );
}
export function Badge({ value, children }: { value?: string | null; children: ReactNode }) {
  return value ? (
    <span className="hub-badge" data-status={value}>
      {children}
    </span>
  ) : (
    <>—</>
  );
}
export function Identity({ name, detail, media }: { name: string; detail?: ReactNode; media?: ReactNode }) {
  return (
    <span className="queue-id">
      {media ?? (
        <span className="hub-initial" aria-hidden>
          {name.slice(0, 1)}
        </span>
      )}
      <span>
        <strong>{name}</strong>
        {detail && <small>{detail}</small>}
      </span>
    </span>
  );
}
