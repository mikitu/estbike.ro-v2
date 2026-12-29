import Link from "next/link";
import { ChevronRight, ListChecks, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import "./work-queue.css";

type Metric = {
  icon: LucideIcon;
  value: number | string;
  label: string;
  tone: "orange" | "red" | "green" | "blue" | "purple";
  href?: string;
  active?: boolean;
};
export function QueueMetrics({ items, label }: { items: Metric[]; label: string }) {
  const Group = items.some(item => item.href) ? "nav" : "section";
  return (
    <Group className="queue-stats" aria-label={label}>
      {items.map(({ icon: Icon, label, value, tone, href, active }) => {
        const contents = (
          <>
            <i><Icon size={25} aria-hidden /></i>
            <div>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          </>
        );
        return href ? (
          <Link key={label} href={href} aria-current={active ? "page" : undefined} data-tone={tone} prefetch={false}>
            {contents}
            <ChevronRight size={17} aria-hidden />
          </Link>
        ) : (
          <div key={label} data-tone={tone}>{contents}</div>
        );
      })}
    </Group>
  );
}
export function WorkQueue({
  title,
  icon: Icon,
  actions,
  description,
  children,
}: {
  title: string;
  icon: LucideIcon;
  actions?: ReactNode;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="work-queue">
      <header className="queue-head">
        <b>
          <Icon size={29} />
        </b>
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {actions}
      </header>
      {children}
    </div>
  );
}
export function QueueRegistry({
  title,
  total,
  children,
  quick,
}: {
  title: string;
  total: number;
  children: ReactNode;
  quick?: ReactNode;
}) {
  return (
    <section aria-label={title} className="table-card queue-card">
      <header className="queue-top">
        <ListChecks size={24} />
        <h2>{title}</h2>
        <b aria-live="polite" aria-label={total + " rezultate"}>
          {total}
        </b>
        {quick && <nav className="queue-tags" aria-label="Filtre rapide">
          {quick}
        </nav>}
      </header>
      {children}
    </section>
  );
}
