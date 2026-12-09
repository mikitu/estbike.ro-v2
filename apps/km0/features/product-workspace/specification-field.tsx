"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { components } from "../../../../packages/contracts/api";
import { findSpecificationAttributes } from "./actions";

type Choice = components["schemas"]["ProductAttributeChoice"];
type Props = {
  productId: string;
  name: string;
  disabled: boolean;
  focus: boolean;
  onChange: (name: string, attributeId?: string) => void;
};

export function SpecificationField({ productId, name, disabled, focus, onChange }: Props) {
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [results, setResults] = useState<{ query: string; items: Choice[]; failed?: boolean }>();
  const query = name.trim();
  const current = results?.query === query ? results : undefined;
  const choices = current?.items ?? [];
  const loading = !current;
  const exact = choices.some((choice) => choice.name.localeCompare(query, "ro", { sensitivity: "base" }) === 0);
  const message = loading
    ? "Se caută atribute…"
    : current.failed
      ? "Sugestiile sunt momentan indisponibile."
      : !choices.length
        ? query
          ? "Atribut nou. Va fi creat la salvare."
          : "Nu există încă atribute în catalog."
        : !exact && query
          ? "Alege un atribut sau păstrează denumirea pentru a o salva."
          : "";

  useEffect(() => {
    if (focus) input.current?.focus();
  }, [focus]);
  useEffect(() => {
    if (!open || disabled) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const page = await findSpecificationAttributes(productId, query);
        if (!cancelled) setResults({ query, items: page.items });
      } catch {
        if (!cancelled) setResults({ query, items: [], failed: true });
      }
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, disabled, productId, query]);

  function choose(choice: Choice) {
    onChange(choice.name, choice.id);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className="pim-attribute-field">
      <label htmlFor={listId + "-input"}>Atribut</label>
      <input
        ref={input}
        id={listId + "-input"}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open && choices.length > 0}
        aria-controls={open && choices.length ? listId : undefined}
        aria-activedescendant={open && choices[active] ? listId + "-" + active : undefined}
        disabled={disabled}
        value={name}
        maxLength={120}
        placeholder="Caută sau scrie un atribut"
        onFocus={() => {
          setOpen(true);
          setActive(-1);
        }}
        onChange={(event) => {
          onChange(event.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            setOpen(false);
            setActive(-1);
          } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (choices.length) {
              const next =
                event.key === "ArrowDown" ? active + 1 : active < 0 ? choices.length - 1 : active - 1;
              setActive((next + choices.length) % choices.length);
            }
          } else if (event.key === "Enter" && open && choices[active]) {
            event.preventDefault();
            choose(choices[active]);
          }
        }}
      />
      {open && (
        <div className="pim-attribute-popover">
          {choices.length > 0 && (
            <ul id={listId} role="listbox" aria-label="Atribute existente">
              {choices.map((choice, index) => (
                <li
                  key={choice.id}
                  id={listId + "-" + index}
                  role="option"
                  aria-selected={active === index}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(choice)}
                >
                  {choice.name}
                </li>
              ))}
            </ul>
          )}
          {message && <p role="status">{message}</p>}
        </div>
      )}
    </div>
  );
}
