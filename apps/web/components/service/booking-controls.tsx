"use client";

import Image from "next/image";
import { CalendarDays, ChevronLeft, ChevronRight, FileText, UploadCloud, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

const iso = (date: Date) => date.toISOString().slice(0, 10);
const monthName = new Intl.DateTimeFormat("ro-RO", { month: "long", year: "numeric", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const displayDate = (date: string) => date ? longDate.format(new Date(date + "T00:00:00Z")) : "";

export function BookingSelect({ label, value, options, onChange, disabled, placeholder = "Alege…" }: {
  label: string; value: string; options: readonly { value: string; label: string }[];
  onChange: (value: string) => void; disabled?: boolean; placeholder?: string;
}) {
  const id = useId();
  return <div className="booking-field"><label htmlFor={id}>{label}</label>
    <select id={id} data-searchable-select value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
      {(!value || !options.some(option => option.value === value)) && <option value="" disabled>{placeholder}</option>}
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </div>;
}

export function DateCalendar({ label, value, today, excluded, onChange, optional }: {
  label: string; value: string; today: string; excluded?: string; onChange: (date: string) => void; optional?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(!optional);
  const trigger = useRef<HTMLButtonElement>(null);
  const [month, setMonth] = useState((value || today).slice(0, 7));
  const first = new Date(month + "-01T00:00:00Z");
  const firstColumn = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const move = (offset: number) => setMonth(iso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + offset, 1))).slice(0, 7));
  return <div className="booking-date">
    <span id={id} className="booking-label"><CalendarDays size={20}/>{label}</span>
    {optional && <div className="booking-date-actions">
      <button ref={trigger} className="site-action booking-date-trigger" type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        aria-controls={id + "-calendar"}>{displayDate(value) || "Alege o dată"}<CalendarDays/></button>
      {value && <button type="button" className="site-action" onClick={() => onChange("")} aria-label="Elimină data alternativă"><X/></button>}
    </div>}
    <div className="booking-calendar" id={id + "-calendar"} hidden={!open} role="group" aria-labelledby={id}>
      <div className="booking-calendar-head">
        <button type="button" aria-label="Luna anterioară" disabled={month <= today.slice(0, 7)} onClick={() => move(-1)}><ChevronLeft/></button>
        <strong aria-live="polite">{monthName.format(first)}</strong>
        <button type="button" aria-label="Luna următoare" disabled={first.getUTCFullYear() >= 9999 && first.getUTCMonth() === 11}
          onClick={() => move(1)}><ChevronRight/></button>
      </div>
      <div className="booking-days">
        {["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du"].map(day => <span className="booking-weekday" key={day}>{day}</span>)}
        {Array.from({ length: firstColumn }, (_, index) => <span aria-hidden="true" key={"blank" + index}/>)}
        {Array.from({ length: days }, (_, index) => {
          const date = month + "-" + String(index + 1).padStart(2, "0");
          return <button key={date} type="button" aria-label={displayDate(date)} aria-pressed={date === value} aria-current={date === today ? "date" : undefined}
            disabled={date < today || date === excluded} onClick={() => {
              onChange(date);
              if (optional) {
                setOpen(false);
                trigger.current?.focus();
              }
            }}>{index + 1}</button>;
        })}
      </div>
    </div>
  </div>;
}

export type BookingAttachment = { id: string; file: File };

function AttachmentPreview({ file }: { file: File }) {
  const [source, setSource] = useState("");
  useEffect(() => {
    if (!file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    // The URL is available only once the browser has mounted the preview.
    const frame = requestAnimationFrame(() => setSource(url));
    return () => { cancelAnimationFrame(frame); URL.revokeObjectURL(url); };
  }, [file]);
  return source ? <Image src={source} alt="" width={88} height={64} unoptimized/> : <FileText size={28} aria-hidden="true"/>;
}

const publicAttachmentBytes = 4_000_000;

export function BookingUploads({ files, onChange, localBooking }: {
  files: BookingAttachment[]; onChange: (files: BookingAttachment[]) => void; localBooking: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  function add(selection: FileList | null) {
    if (!selection?.length) return;
    const next = [...files];
    let totalBytes = next.reduce((total, attachment) => total + attachment.file.size, 0);
    const errors = new Set<string>();
    for (const file of Array.from(selection)) {
      if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type) || !file.size) {
        errors.add("Alege fișiere JPG, PNG sau PDF.");
      } else if (localBooking && file.size > 10 * 1024 * 1024) {
        errors.add("Fișierele pot avea maximum 10 MB fiecare.");
      } else if (next.some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)) {
        errors.add("Unul dintre fișiere a fost deja adăugat.");
      } else if (next.length === 5) {
        errors.add("Poți adăuga cel mult 5 fișiere.");
      } else if (!localBooking && totalBytes + file.size > publicAttachmentBytes) {
        errors.add("Atașamentele pot avea maximum 4 MB în total.");
      } else {
        next.push({ id: crypto.randomUUID(), file });
        totalBytes += file.size;
      }
    }
    onChange(next);
    setError([...errors].join(" "));
  }
  return <div className="booking-upload">
    <p className="booking-label">Fotografii și documente <span>(opțional)</span></p>
    <input ref={input} hidden type="file" multiple aria-label="Selectează fișiere" accept="image/jpeg,image/png,application/pdf"
      onChange={event => { add(event.target.files); event.target.value = ""; }}/>
    <button type="button" className="booking-drop" data-dragging={dragging} onClick={() => input.current?.click()}
      onDragOver={event => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); add(event.dataTransfer.files); }}>
      <UploadCloud size={30}/><strong>Adaugă fotografii sau documente</strong>
      <span>Trage fișierele aici sau apasă pentru a le selecta.</span>
      <small>JPG, PNG, PDF · {localBooking ? "10 MB / fișier" : "4 MB în total"} · maximum 5 fișiere</small>
    </button>
    {error && <p className="booking-message booking-error" role="alert">{error}</p>}
    {!!files.length && <ul className="booking-files">{files.map(({ id, file }) => <li key={id}>
      <AttachmentPreview file={file}/><span title={file.name}>{file.name}</span>
      <button className="site-action" type="button" aria-label={"Elimină " + file.name} onClick={() => {
        onChange(files.filter(item => item.id !== id)); setError("");
      }}><X/></button>
    </li>)}</ul>}
  </div>;
}

export function BookingFacts({ children }: { children: ReactNode }) {
  return <dl className="booking-facts">{children}</dl>;
}
