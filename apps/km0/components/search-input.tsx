import { Search } from "lucide-react";
import type { ComponentPropsWithRef } from "react";

export function SearchInput({ label, className, ...props }: Omit<ComponentPropsWithRef<"input">, "type" | "aria-label"> & {
  label: string;
  className?: string;
}) {
  return <label className={["km0-search", className].filter(Boolean).join(" ")}>
    <Search size={16} aria-hidden="true" />
    <input {...props} type="search" aria-label={label} />
  </label>;
}
