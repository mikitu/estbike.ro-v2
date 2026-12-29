import Link from "next/link";
import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { Sidebar, type VisibleGroup } from "./sidebar";
import { applicationMode, type Principal } from "../lib/access";
import { canOpen, findEntry, navigation } from "../lib/navigation";
import { logout } from "../lib/login-actions";
import { PaginationControls } from "./pagination";
import { standardPageSizes, type PageQueryKeys } from "../lib/pagination";
import { ApiError } from "../../../packages/api-client";

export function Shell({ principal, active, heading, customHeading, children }: { principal: Principal; active: string; heading?: string; customHeading?: boolean; children: ReactNode }) {
  const context = findEntry(active);
  const groups: VisibleGroup[] = navigation.map((group) => ({
    id: group.id, label: group.label,
    entries: group.entries.filter((item) => canOpen(item, principal)).map((item) => ({
      id: item.id, label: item.label,
      children: item.children?.filter((child) => canOpen(child, principal)).map((child) => ({
        id: child.id, label: child.label,
      })),
    })),
  }));
  return <div className="workspace management">
    <Sidebar groups={groups} active={active} activeGroup={context?.group} activeParent={context?.parent} />
    <main className="panel">
      <header className="toolbar">
        {applicationMode(process.env) === "local-api" && <span className="demo-tag">API LOCAL</span>}
        <span className="user-email">{principal.name}{principal.roles?.includes("admin") ? " · Administrator" : ""}</span>
        <form action={logout}><button className="text-button"><LogOut size={16} aria-hidden="true" /> Ieși din cont</button></form>
      </header>
      <div className="panel-content">
        {context && !customHeading && <nav aria-label="Fir de navigare" className="breadcrumbs">
          <Link href="/operatiuni">KM0</Link> / {context.group}{context.parent && " / " + context.parent}
        </nav>}
        {!customHeading && <div className="panel-title"><h1>{heading ?? context?.entry.label ?? "Operațiuni"}</h1></div>}
        {children}
      </div>
    </main>
  </div>;
}

export function PageHeader({ title, description, icon, actions }: {
  title: string; description: string; icon: ReactNode; actions?: ReactNode;
}) {
  return <header className="workspace-heading">
    <div>
      <h1 className="taxonomy-title"><span className="taxonomy-icon">{icon}</span>{title}</h1>
      <p className="taxonomy-intro">{description}</p>
    </div>
    {actions && <div className="workspace-heading-actions">{actions}</div>}
  </header>;
}

export function SectionHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <header className="km0-section-header">
    <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
    {actions && <div className="workspace-heading-actions">{actions}</div>}
  </header>;
}

export function DetailTabs({ label, items, selected, href, className = "taxonomy-tabs" }: {
  label: string;
  items: readonly (readonly [string, ReactNode])[];
  selected: string;
  href: (key: string) => string;
  className?: string;
}) {
  return <nav className={className} aria-label={label}>{items.map(([key, title]) =>
    <Link key={key} aria-current={key === selected ? "page" : undefined} href={href(key)}>{title}</Link>
  )}</nav>;
}

export function SummaryCard({ label, value, icon }: { label: string; value: ReactNode; icon: ReactNode }) {
  return <article className="table-card workspace-stat">
    <span className="taxonomy-icon">{icon}</span>
    <div><h2>{label}</h2><div>{value}</div></div>
  </article>;
}

export function Feedback({ title, children }: { title: string; children?: ReactNode }) {
  return <section className="table-card message"><h2>{title}</h2>{children && <p>{children}</p>}</section>;
}

export function ApiFailure({ error, retry }: { error: unknown; retry: string }) {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 403) return <Feedback title="Acces restricționat">Contul tău nu are permisiunea necesară.</Feedback>;
  if (status === 404) return <Feedback title="Înregistrare indisponibilă">Verifică identificatorul introdus.</Feedback>;
  if (status === 400) return <Feedback title="Filtre invalide"><Link href={retry}>Revino la secțiune</Link></Feedback>;
  return <Feedback title="Datele nu au putut fi încărcate">
    {error instanceof ApiError && error.requestId && <>Referință API {error.requestId}. </>}
    <Link href={retry}>Încearcă din nou</Link>
  </Feedback>;
}

export function DataTable({ columns, rows, emptyTitle, emptyHint, emptyCell, label, rowHeaderColumn = 0 }: {
  emptyTitle?: string; emptyHint?: string; emptyCell?: ReactNode; label?: string;
  columns: readonly (string | { key: string; heading: ReactNode; align?: "end" | "center" })[];
  rowHeaderColumn?: number;
  rows: readonly { key: string; cells: readonly ReactNode[] }[];
}) {
  if (!rows.length && emptyCell === undefined) return <Feedback title={emptyTitle ?? "Nicio înregistrare"}>{emptyHint ?? "Nu există rezultate pentru selecția curentă."}</Feedback>;
  return <div className="table-card table-scroll" role="region" aria-label="Rezultate" tabIndex={0}><table className="data-table" aria-label={label}>
    <thead><tr>{columns.map(column => typeof column === "string" ? <th key={column} scope="col">{column}</th> :
      <th key={column.key} scope="col" data-align={column.align}>{column.heading}</th>)}</tr></thead>
    <tbody>{!rows.length && <tr><td colSpan={columns.length}>{emptyCell}</td></tr>}{rows.map(({ key, cells }) => <tr key={key}>{cells.map((value, index) => {
      const column = columns[index];
      const align = typeof column === "object" ? column.align : undefined;
      return index === rowHeaderColumn ? <th scope="row" key={index} data-column={typeof column==="string"?column:undefined} data-align={align}>{value}</th> : <td key={index} data-column={typeof column==="string"?column:undefined} data-align={align}>{value}</td>;
    })}</tr>)}</tbody>
  </table></div>;
}

export function Pagination({ base, state, page, compact, resize, keys }: {
  base: string;
  state: Record<string, string | undefined>;
  page: { limit: number; offset: number; hasMore: boolean; total?: number; items?: readonly unknown[] };
  compact?: boolean;
  resize?: boolean;
  keys?: PageQueryKeys;
}) {
  return <PaginationControls compact={compact} sizes={resize ? standardPageSizes : undefined} link={{ base, state, keys }}
    page={{ limit: page.limit, offset: page.offset, hasMore: page.hasMore, total: page.total, count: page.items?.length }} />;
}

export function ValueList({ fields }: { fields: readonly (readonly [string, ReactNode])[] }) {
  return <dl className="value-list">{fields.map(([label, value], index) => <div key={label + ":" + index}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>)}</dl>;
}
