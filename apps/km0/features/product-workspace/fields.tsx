"use client";
import { useId, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { imageUrl, type Directory } from "./types";
export function Photo({
  src,
  site,
  alt = "",
  onError,
}: {
  src: string;
  site: string;
  alt?: string;
  onError?: () => void;
}) {
  return <Image width={640} height={480} unoptimized src={imageUrl(src, site)} alt={alt} onError={onError} />;
}
export function Selector({
  label,
  items,
  initial,
  name,
  required = false,
}: {
  label: string;
  items: Directory[];
  initial: string | null;
  name: string;
  required?: boolean;
}) {
  const list = useId(),
    [text, setText] = useState(items.find((i) => i.id === initial)?.name ?? "");
  const selected = items.find((i) => i.name === text);
  return (
    <label>
      {label}
      <input
        list={list}
        required={required}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          e.target.setCustomValidity(
            e.target.value && !items.some((i) => i.name === e.target.value)
              ? "Alege o valoare din catalog."
              : "",
          );
        }}
      />
      <datalist id={list}>
        {items.map((i) => (
          <option key={i.id} value={i.name} />
        ))}
      </datalist>
      <input type="hidden" name={name} value={selected?.id ?? ""} />
    </label>
  );
}
export function Order({
  i,
  length,
  shift,
  remove,
}: {
  i: number;
  length: number;
  shift: (d: number) => void;
  remove: () => void;
}) {
  return (
    <span className="pim-icons">
      <button type="button" aria-label="Mută mai sus" disabled={!i} onClick={() => shift(-1)}>
        <ArrowUp size={15} />
      </button>
      <button type="button" aria-label="Mută mai jos" disabled={i === length - 1} onClick={() => shift(1)}>
        <ArrowDown size={15} />
      </button>
      <button type="button" aria-label="Elimină asocierea" onClick={remove}>
        <Trash2 size={15} />
      </button>
    </span>
  );
}
