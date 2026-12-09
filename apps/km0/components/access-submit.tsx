"use client";

import { ArrowRight } from "lucide-react";
import { useFormStatus } from "react-dom";

export function AccessSubmit({ label, busy, appearance = "primary" }: {
  label: string; busy: string; appearance?: "primary" | "secondary";
}) {
  const { pending } = useFormStatus();
  return <button type="submit" className={appearance === "primary" ? "primary" : "access-return"} disabled={pending}>
    {pending ? busy : label}{appearance === "primary" && <ArrowRight size={18} aria-hidden="true" />}
  </button>;
}
