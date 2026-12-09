import type { ReactNode } from "react";
import { hasAllPermissions, type Principal } from "../lib/access";
import { runCommand } from "../lib/commands";
import { grants, type Operation } from "../lib/operations";
import { MutationForm } from "./mutation-form";

export function Action({ principal, operation, title, target, children, confirmation }: {
  principal: Principal; operation: Operation; title: string; target?: string; children?: ReactNode; confirmation?: string;
}) {
  if (!hasAllPermissions(principal, grants[operation])) return null;
  return <MutationForm title={title} action={runCommand.bind(null, operation, target)} confirmation={confirmation}>{children}</MutationForm>;
}

export function Field({ name, label, type = "text", optional = false, value, max }: {
  name: string; label: string; type?: string; optional?: boolean; value?: string; max?: number;
}) {
  return <label>{label}<input name={name} type={type} required={!optional} defaultValue={value} maxLength={max} /></label>;
}

export function TextField({ name, label, optional = false, max = 2000, value }: {
  name: string; label: string; optional?: boolean; max?: number; value?: string;
}) {
  return <label>{label}<textarea name={name} defaultValue={value} required={!optional} maxLength={max} rows={3} /></label>;
}

export function SelectField<T extends string>({ name, label, options, labels, value }: {
  name: string; label: string; options: readonly T[]; labels?: Readonly<Record<T, string>>; value?: string;
}) {
  return <label>{label}<select name={name} defaultValue={value ?? ""} required>
    <option value="" disabled>Alege</option>
    {options.map((option) => <option key={option} value={option}>{labels?.[option] ?? option}</option>)}
  </select></label>;
}

export function Lookup({ name, label, value }: { name: string; label: string; value?: string }) {
  return <form className="table-card query-tools">
    <Field name={name} label={label} value={value} max={36} /><button className="action-button">Deschide</button>
  </form>;
}
