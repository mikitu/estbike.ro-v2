"use client";

import type { CountLoader } from "../lib/register-counts";
import { OptionCounts, useOptionCounts } from "./option-counts";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { catalogueSearchDelay, filterHref } from "../lib/pagination";

export function FilterToolbar({ counts, path, label, children, className, automatic = false, resetHref, resetFields, showReset = true, clearOnChange }: {
  counts?: CountLoader;
  path: string;
  label: string;
  children: ReactNode;
  className?: string;
  automatic?: boolean;
  resetHref?: string;
  resetFields?: readonly string[];
  showReset?: boolean;
  clearOnChange?: Readonly<Record<string, readonly string[]>>;
}) {
  const formRef=useRef<HTMLFormElement>(null);
  useOptionCounts(formRef,counts);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function apply(form: HTMLFormElement, changed?: string) {
    clearTimeout(timer.current);
    const values = new FormData(form);
    // FormData omits disabled choices, including a selection emptied by a search.
    for (const select of form.querySelectorAll<HTMLSelectElement>("select[name]:enabled")) {
      if (select.selectedOptions[0]?.disabled && select.value) values.set(select.name,select.value);
    }
    for (const key of (changed && clearOnChange?.[changed]) || []) values.delete(key);
    startTransition(() => router.replace(filterHref(path, values), { scroll: false }));
  }

  return <OptionCounts.Provider value={counts}><form ref={formRef}
    className={["km0-filter-toolbar", className].filter(Boolean).join(" ")}
    aria-label={label}
    aria-busy={automatic && pending || undefined}
    action={path}
    onChange={event => {
      const target = event.target;
      if (!automatic || !(target instanceof HTMLInputElement || target instanceof HTMLSelectElement) || !target.name) return;
      clearTimeout(timer.current);
      const form = event.currentTarget;
      if (target instanceof HTMLInputElement) timer.current = setTimeout(() => apply(form, target.name), catalogueSearchDelay);
      else apply(form, target.name);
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
        if (control instanceof HTMLInputElement &&
          (resetFields ? resetFields.includes(control.name) : ["search", "text", "number", "date"].includes(control.type))) control.value = "";
        if (control instanceof HTMLSelectElement && (!resetFields || resetFields.includes(control.name))) control.value = "";
      }
      startTransition(() => router.replace(resetHref, { scroll: false }));
    }}
    onClickCapture={event => {
      if (event.target instanceof Element && event.target.closest("a")) clearTimeout(timer.current);
    }}
  >{children}{resetHref && showReset && <button className="km0-action" type="reset">Resetează filtrele</button>}</form></OptionCounts.Provider>;
}
