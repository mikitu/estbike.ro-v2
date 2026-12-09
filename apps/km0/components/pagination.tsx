"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  cursorPagination, numberedPagination, paginationHref, type CursorPage, type NumberedPage, type PageDestination, type PageQueryKeys, type PageTarget,
} from "../lib/pagination";

type Props = {
  compact?: boolean;
  busy?: boolean;
  error?: boolean;
  label?: string;
  hideSingle?: boolean;
  link?: { base: string; state: Record<string, string | undefined>; keys?: PageQueryKeys };
} & (
  { page: NumberedPage; cursor?: never; sizes?: readonly number[]; onChange?: (destination: PageTarget) => void; onCursor?: never } |
  { cursor: CursorPage; page?: never; sizes?: never; onChange?: never; onCursor?: (cursor: string) => void }
);

export function PaginationControls({ link, page, cursor, sizes, onChange, onCursor, compact, busy, error, label = "Paginare", hideSingle }: Props) {
  const router = useRouter();
  const numbered = page ? numberedPagination(page) : undefined;
  const model = numbered ?? cursorPagination(cursor!);
  const disabled = Boolean(busy || error || cursor?.error);
  const canChangeSize = Boolean(!compact && sizes?.length && page);
  if (!disabled && hideSingle && !model.previous && !model.next && !canChangeSize) return null;

  function href(target: PageDestination) {
    return paginationHref(link!.base, link!.state, target, canChangeSize, link!.keys);
  }

  function move(target: PageDestination) {
    if (link) router.replace(href(target), { scroll: false });
    else if ("cursor" in target) onCursor?.(target.cursor);
    else onChange?.(target);
  }

  function control(title: string, target: PageDestination | undefined, Icon?: LucideIcon, value?: number, current?: boolean) {
    const child = Icon ? <Icon size={16} aria-hidden="true" /> : value;
    const shared = { className: "km0-page-action", title, "aria-label": title };
    if (current) return <span {...shared} aria-current="page" key={value}>{child}</span>;
    if (target && !disabled && link) return <Link {...shared} href={href(target)} scroll={false} prefetch={false} key={value}>{child}</Link>;
    return <button {...shared} key={value} type="button" disabled={!target || disabled} onClick={() => target && move(target)}>{child}</button>;
  }

  return <nav className="km0-pagination" data-compact={compact || undefined} aria-label={label} aria-busy={busy || undefined}>
    <span className="km0-page-range" aria-live="polite">{disabled ? undefined : model.range}</span>
    <div className="km0-page-tools">
      {canChangeSize && page && numbered && <select aria-label="Rezultate pe pagină" value={page.limit} disabled={disabled}
        onChange={event => move(numbered.target(1, Number(event.target.value)))}>
        {[...new Set([...sizes!, page.limit])].sort((left, right) => left - right).map(size =>
          <option value={size} key={size}>{size} / pagină</option>)}
      </select>}
      {!compact && numbered && control("Prima pagină", numbered.first, ChevronsLeft)}
      {control("Pagina anterioară", model.previous, ChevronLeft)}
      {numbered && (compact ? [numbered.current] : numbered.nearby).map(value =>
        control(`Pagina ${value}`, value === numbered.current - 1 ? numbered.previous : numbered.next, undefined, value, value === numbered.current))}
      {control("Pagina următoare", model.next, ChevronRight)}
      {!compact && numbered?.end && control("Ultima pagină", numbered.end, ChevronsRight)}
      {!compact && numbered && page?.total !== undefined && !numbered.end && control("Ultima pagină", undefined, ChevronsRight)}
    </div>
  </nav>;
}
