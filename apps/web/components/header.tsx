"use client";

import Link from "next/link";
import { Bike, ChevronDown, Menu as MenuIcon, Search, ShoppingCart, UserRound, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navigation, shopAccount, shopCart, shopSearch } from "../lib/home";
import { Brand } from "./visuals";
import { savedKitsPath } from "../lib/kit/config";
import { garagePath, servicePath } from "../lib/service/config";
import { matchGlobalSearch, type SearchResult } from "../lib/search-match";
import { useShop } from "./shop/shop-provider";
import "./header-shop.css";


export function Header({ suggestions }: { suggestions: readonly SearchResult[] }) {
  const [panel, setPanel] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const { basketCount } = useShop();
  const matches = matchGlobalSearch(suggestions, query, 7);
  const pathname = usePathname();
  const router = useRouter();
  const garageCurrent = pathname === garagePath ? "page" : pathname.startsWith(garagePath + "/") ? "location" : undefined;

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setPanel(null);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  function toggle(name: string) {
    setPanel((current) => current === name ? null : name);
  }

  return (
    <header className="site-header" ref={header} key={pathname} onKeyDown={(event) => {
      if (event.key === "Escape" && panel) {
        header.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"][aria-controls]')?.focus();
        setPanel(null);
      }
    }} onClick={(event) => {
      if (event.target instanceof Element && event.target.closest("a")) setPanel(null);
    }}>
      <div className="header-inner">
        <Brand />
        <nav className="main-nav" aria-label="Navigație principală">
          {navigation.map((group, index) => (
            <div className="nav-group" key={group.name}>
              {group.landing && (
                <Link className="nav-landing" href={group.landing} aria-current={pathname === group.landing ? "page" : group.landing === servicePath && pathname.startsWith(servicePath + "/") ? "location" : undefined}>
                  {group.name}
                </Link>
              )}
              <button type="button" aria-label={group.landing ? "Meniu " + group.name : undefined} aria-current={group.name === "Echipamente" && pathname.startsWith("/build-your-kit") ? "location" : undefined} aria-expanded={panel === group.name} aria-controls={"nav-" + index} onClick={() => toggle(group.name)}>
                {!group.landing && group.name}<ChevronDown aria-hidden="true" size={12} />
              </button>
              <ul className="dropdown" id={"nav-" + index} hidden={panel !== group.name}>
                {group.links.map((link) => <li key={link.name}><Link href={link.href} aria-current={pathname === link.href ? "page" : undefined}>{link.name}</Link></li>)}
              </ul>
            </div>
          ))}
        </nav>
        <div className="header-actions">
          <button aria-label="Caută în magazin" aria-controls="site-search" aria-expanded={panel === "search"} onClick={() => toggle("search")}><Search /></button>
          <Link className="garage-action" aria-label="My Garage" href={garagePath} aria-current={garageCurrent}><Bike /><span>My Garage</span></Link>
          <div className="header-account">
            <a className="account-action" aria-label="Cont" href={shopAccount}><UserRound /><span>Cont</span></a>
            <button type="button" aria-label="Opțiuni cont" aria-expanded={panel === "account"} aria-controls="account-menu" onClick={() => toggle("account")}><ChevronDown aria-hidden="true" /></button>
            <ul className="dropdown" id="account-menu" hidden={panel !== "account"}><li><Link href={savedKitsPath}>Kit-urile mele</Link></li></ul>
          </div>
          <Link aria-label={"Coș de cumpărături, " + basketCount + " articole"} href={shopCart}><ShoppingCart /><span className="cart-count" aria-hidden="true">{basketCount}</span></Link>
          <button className="mobile-toggle" aria-controls="mobile-nav" aria-expanded={panel === "mobile"} aria-label={panel === "mobile" ? "Închide meniul" : "Deschide meniul"} onClick={() => toggle("mobile")}>
            {panel === "mobile" ? <X /> : <MenuIcon />}
          </button>
        </div>
        <div className="search-panel" id="site-search" hidden={panel !== "search"}>
          {panel === "search" && (
            <form action={shopSearch} role="search" onSubmit={(event) => {
              event.preventDefault();
              const term = query.trim();
              if (!term) return;
              setPanel(null);
              router.push(shopSearch + "?q=" + encodeURIComponent(term));
            }}>
              <label htmlFor="site-search-input">Caută în magazin</label>
              <div className="search-fields">
                <input id="site-search-input" name="q" type="search" value={query} onChange={(event) => setQuery(event.target.value)} required ref={(input) => input?.focus()} placeholder="Cască, bicicletă, mănuși…" />
                <button type="submit" aria-label="Caută"><Search size={19} /></button>
              </div>
              {matches.length > 0 && <ul className="header-search-suggestions" aria-label="Sugestii de căutare">
                {matches.map(({ href, name, category }) => <li key={href}><Link href={href}>{name}<small>{category}</small></Link></li>)}
              </ul>}
            </form>
          )}
        </div>
        <nav className="mobile-nav" id="mobile-nav" aria-label="Navigație mobilă" hidden={panel !== "mobile"}>
          {navigation.map((group) => (
            <details key={group.name} data-active={group.landing === servicePath && (pathname === servicePath || pathname.startsWith(servicePath + "/")) || undefined}>
              <summary>{group.name}<ChevronDown size={16} /></summary>
              <ul>{group.links.map((link) => <li key={link.name}><Link href={link.href} aria-current={pathname === link.href ? "page" : undefined}>{link.name}</Link></li>)}</ul>
            </details>
          ))}
          <Link href="/favorite">Favorite</Link>
          <Link href={garagePath} aria-current={garageCurrent}>My Garage</Link>
          <Link href={savedKitsPath}>Kit-urile mele</Link>
          <a href={shopAccount}>Cont</a>
        </nav>
      </div>
    </header>
  );
}
