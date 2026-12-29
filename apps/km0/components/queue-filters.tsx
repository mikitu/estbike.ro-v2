"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";

export function QueueFilters({ children, summary }: { children: ReactNode; summary: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <div className="queue-filter-panel" data-open={open}>
      <button
        type="button"
        className="km0-action queue-toggle"
        aria-controls={id}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal size={16} /> Filtre · {summary} <Icon size={16} />
      </button>
      <div id={id}>{children}</div>
    </div>
  );
}
