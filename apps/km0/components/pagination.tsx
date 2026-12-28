"use client";

import Link from "next/link";
import { createElement, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { renderPagination } from "../../../packages/ui/pagination";
import {
  numberedPagination, paginationHref, type CursorPage, type NumberedPage, type PageDestination, type PageQueryKeys, type PageTarget,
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

export function PaginationControls({ link, page, cursor, sizes, onChange, onCursor, compact, busy, error, label, hideSingle }: Props) {
  const router = useRouter();
  const canChangeSize = Boolean(!compact && sizes?.length && page);
  const disabled = Boolean(busy || error || cursor?.error);
  const href = (target: PageDestination) => paginationHref(link!.base, link!.state, target, canChangeSize, link!.keys);

  function move(target: PageDestination) {
    if (link) router.replace(href(target), { scroll: false });
    else if ("cursor" in target) onCursor?.(target.cursor);
    else onChange?.(target);
  }

  const sizeSelect = canChangeSize && page && <select aria-label="Rezultate pe pagină" value={page.limit} disabled={disabled}
    onChange={event => move(numberedPagination(page).target(1, Number(event.target.value)))}>
    {[...new Set([...sizes!, page.limit])].sort((left, right) => left - right).map(size =>
      <option value={size} key={size}>{size} / pagină</option>)}
  </select>;
  return renderPagination<ReactNode>({
    theme:"km0",page,cursor,controls:sizeSelect,hrefFor:link?href:undefined,move,compact,busy,error,label,hideSingle,scroll:false,
  },{
    element:createElement,
    link:({key,...options},child)=><Link {...options} key={key} prefetch={false}>{child}</Link>,
  });
}
