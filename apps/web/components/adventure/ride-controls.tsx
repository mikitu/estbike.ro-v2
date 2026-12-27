"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Share2 } from "lucide-react";

export function RideShare({ title, href, manualLabel = "Link către eveniment" }: { title: string; href: string; manualLabel?: string }) {
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState("");
  async function share() {
    const url = new URL(href, window.location.origin).href;
    try {
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title, url });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(url);
      setMessage("Link copiat.");
    } catch {
      setManual(url);
    }
  }
  return <div className="rt-share">
    <button className="site-action" type="button" onClick={share}><Share2 aria-hidden="true"/>Distribuie</button>
    {message && <span role="status">{message}</span>}
    {manual && <label>{manualLabel}<input type="url" value={manual} readOnly onFocus={event => event.currentTarget.select()}/></label>}
  </div>;
}

export function RideRetry() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button className="site-action" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
    {pending ? "Se reîncarcă…" : "Încearcă din nou"}
  </button>;
}
