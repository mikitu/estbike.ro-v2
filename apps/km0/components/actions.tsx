import Link from "next/link";
import type { ReactNode } from "react";

export function ActionLink({ href, children, primary = false, scroll }: {
  href: string; children: ReactNode; primary?: boolean; scroll?: boolean;
}) {
  return <Link href={href} scroll={scroll} className={primary ? "km0-action action-button" : "km0-action"}>{children}</Link>;
}

export function IconAction({ label, children, href, disabled, onClick, destructive }: {
  label: string; children: ReactNode; href?: string; disabled?: boolean; onClick?: () => void; destructive?: boolean;
}) {
  const props = { className: "km0-action km0-icon-action", "aria-label": label, title: label, "data-destructive": destructive || undefined };
  return href && !disabled ? <Link {...props} href={href}>{children}</Link> :
    <button {...props} type="button" disabled={disabled} onClick={onClick}>{children}</button>;
}
