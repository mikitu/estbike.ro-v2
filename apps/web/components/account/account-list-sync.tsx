"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { accountLogin } from "../../lib/account-navigation";
import { accountListsSnapshot, changeAccountLists, refreshAccountLists, useAccountLists, type ListChange } from "../../lib/account-lists";
import { browserSavedKits } from "../../lib/kit/storage";
import { browserFavorites } from "../../lib/shop/store";
import { browserGarageVehicles } from "../service/garage-store";

export function AccountListSync() {
  const pathname = usePathname();
  useEffect(() => { void refreshAccountLists(); }, [pathname]);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") void refreshAccountLists(); };
    const preventLoss = (event: BeforeUnloadEvent) => {
      if (!accountListsSnapshot().pending) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const interval = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("beforeunload", preventLoss);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("beforeunload", preventLoss);
    };
  }, []);

  const { error, pending } = useAccountLists();
  if (!error && !pending) return null;
  return <aside className="site-panel account-sync-notice" role="status">
    <p>{error ?? "Se sincronizează cu contul…"}</p>
    {error && <button type="button" className="site-action" onClick={() => void refreshAccountLists()}>Reîncearcă</button>}
  </aside>;
}

export function SavedListsStatus({ garage = false }: { garage?: boolean }) {
  const { status } = useAccountLists();
  if (status === "loading") return <p role="status" className="garage-note">Se încarcă datele salvate…</p>;
  if (status === "unavailable") return <p role="status" className="garage-note">Datele salvate sunt momentan indisponibile.</p>;
  if (status === "account") return <p className="garage-note">{garage
    ? "Vehiculele sunt sincronizate cu contul. Activitatea demonstrativă de service și alertele rămân în acest browser."
    : "Date sincronizate cu contul EST BIKE."}</p>;
  return <p className="garage-note">{garage ? "Garaj demonstrativ. " : "Date salvate în acest browser. "}
    <Link className="arrow-link" href={accountLogin}>Intră în cont pentru sincronizare</Link>
  </p>;
}

export function ImportBrowserLists() {
  const { lists, pending } = useAccountLists();
  if (!lists) return null;
  const changes: ListChange[] = [
    ...browserGarageVehicles().filter(item => !lists.vehicles.some(saved => saved.id === item.id))
      .map(item => ({ kind: "vehicle", item, keepExisting: true }) as const),
    ...browserFavorites().filter(id => !lists.favorites.includes(id))
      .map(id => ({ kind: "favorite", id, saved: true }) as const),
    ...browserSavedKits().filter(item => !lists.kits.some(saved => saved.id === item.id))
      .map(item => ({ kind: "kit", item, keepExisting: true }) as const),
  ];
  if (!changes.length) return null;
  return <section className="site-panel personal-panel">
    <h2 className="site-section-title">Date salvate în acest browser</h2>
    <p>Copiază vehiculele, favoritele și kiturile locale în cont ca să le vezi de pe orice dispozitiv.</p>
    <button type="button" className="site-action" disabled={pending}
      onClick={() => changeAccountLists(changes)}>Copiază în cont ({changes.length})</button>
  </section>;
}
