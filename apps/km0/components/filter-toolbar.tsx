"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { catalogueSearchDelay, filterHref } from "../lib/pagination";

export function FilterToolbar({ path, label, children, className, automatic = false, resetHref, resetFields }: {
  path: string;
  label: string;
  children: ReactNode;
  className?: string;
  automatic?: boolean;
  resetHref?: string;
  resetFields?: readonly string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function apply(form: HTMLFormElement) {
    clearTimeout(timer.current);
    startTransition(() => router.replace(filterHref(path, new FormData(form)), { scroll: false }));
  }

  return <form
    className={["km0-filter-toolbar", className].filter(Boolean).join(" ")}
    aria-label={label}
    aria-busy={automatic && pending || undefined}
    action={path}
    onChange={event => {
      if (!automatic) return;
      clearTimeout(timer.current);
      const form = event.currentTarget;
      if (event.target instanceof HTMLInputElement) timer.current = setTimeout(() => apply(form), catalogueSearchDelay);
      else apply(form);
    }}
    onSubmit={event => {
      if (!automatic) return;
      event.preventDefault();
      apply(event.currentTarget);
    }}
    onReset={event => {
      if (!resetHref) return;
      event.preventDefault();
      clearTimeout(timer.current);
      for (const control of Array.from(event.currentTarget.elements)) {
        if (control instanceof HTMLInputElement && control.type === "search" && (!resetFields || resetFields.includes(control.name))) control.value = "";
        if (control instanceof HTMLSelectElement && (!resetFields || resetFields.includes(control.name))) control.value = "";
      }
      startTransition(() => router.replace(resetHref, { scroll: false }));
    }}
    onClickCapture={event => {
      if (event.target instanceof Element && event.target.closest("a")) clearTimeout(timer.current);
    }}
  >{children}{resetHref && <button className="km0-action" type="reset">Resetează filtrele</button>}</form>;
}
