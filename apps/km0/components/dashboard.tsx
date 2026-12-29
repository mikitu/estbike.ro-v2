import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Children, type ReactNode } from "react";
import { PageHeader } from "./management";
import "./dashboard.css";

type Tone = "orange" | "green" | "blue" | "purple" | "amber" | "red" | "slate";
export type Metric = { label: string; value: number | null; href: string; icon: LucideIcon; tone: Tone };

export function DashboardHeader({ image, ...props }: Parameters<typeof PageHeader>[0] & { image: string }) {
  return (
    <div className="dash-header" style={{ backgroundImage: `url("${image}")` }}>
      <PageHeader {...props} />
    </div>
  );
}

export function MetricGroup({ filter, metrics }: { filter: ReactNode; metrics: Metric[] }) {
  return (
    <div className="dash-summary">
      {filter}
      <div className="dash-metrics">
        {metrics.map(({ label, value, href, icon: Icon, tone }) => {
          const content = (
            <>
              <span className="dash-icon">
                <Icon aria-hidden />
              </span>
              <span>
                <strong>{value === null ? "Restricționat" : (value ?? "—")}</strong>
                {label}
              </span>
            </>
          );
          return value == null ? (
            <div className="dash-metric" key={label} data-tone="slate">
              {content}
            </div>
          ) : (
            <Link className="dash-metric" key={label} data-tone={tone} href={href}>
              {content}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function OperationalPanel({
  title,
  icon: Icon,
  action,
  children,
  empty,
  tone = "orange",
}: {
  title: string;
  icon: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  empty: string;
  tone?: Tone;
}) {
  const rows = Children.toArray(children);
  return (
    <section className="dash-panel" data-tone={tone} aria-label={title}>
      <header>
        <h2>
          <Icon aria-hidden />
          {title}
        </h2>
        {action}
      </header>
      {rows.length ? (
        <ul>
          {rows.map((row, index) => (
            <li key={index}>{row}</li>
          ))}
        </ul>
      ) : (
        <p>{empty}</p>
      )}
    </section>
  );
}

export function OperationalRow({
  href,
  title,
  detail,
  leading,
  trailing = <ChevronRight size={17} aria-hidden />,
}: {
  href: string;
  title: string;
  detail?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <Link href={href} className="dash-row">
      {leading}
      <span className="dash-copy">
        <strong>{title}</strong>
        {detail && <small>{detail}</small>}
      </span>
      {trailing}
    </Link>
  );
}

export function DashboardLoading() {
  return (
    <div role="status" className="dash-loading">
      Se încarcă indicatorii și activitatea…
    </div>
  );
}
