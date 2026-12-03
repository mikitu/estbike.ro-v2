"use client";

import Link from "next/link";
import { Bike, ChevronDown, Menu as MenuIcon, Search, ShoppingCart, UserRound, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { discover, navigation, shopAccount, shopCart, shopSearch } from "../lib/home";
import { Brand } from "./visuals";

export function Header() {
  const [panel, setPanel] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const pathname = usePathname();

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
              <button type="button" aria-expanded={panel === group.name} aria-controls={"nav-" + index} onClick={() => toggle(group.name)}>
                {group.name}<ChevronDown aria-hidden="true" size={12} />
              </button>
              <ul className="dropdown" id={"nav-" + index} hidden={panel !== group.name}>
                {group.links.map((link) => <li key={link.name}><Link href={link.href}>{link.name}</Link></li>)}
              </ul>
            </div>
          ))}
        </nav>
        <div className="header-actions">
          <button aria-label="Caută în magazin" aria-controls="site-search" aria-expanded={panel === "search"} onClick={() => toggle("search")}><Search /></button>
          <Link className="garage-action" aria-label="My Garage" href={discover("my-garage")}><Bike /><span>My Garage</span></Link>
          <a className="account-action" aria-label="Cont" href={shopAccount}><UserRound /><span>Cont</span></a>
          <a aria-label="Coș de cumpărături, 0 articole în prototip" href={shopCart}><ShoppingCart /><span className="cart-count" aria-hidden="true">0</span></a>
          <button className="mobile-toggle" aria-controls="mobile-nav" aria-expanded={panel === "mobile"} aria-label={panel === "mobile" ? "Închide meniul" : "Deschide meniul"} onClick={() => toggle("mobile")}>
            {panel === "mobile" ? <X /> : <MenuIcon />}
          </button>
        </div>
        <div className="search-panel" id="site-search" hidden={panel !== "search"}>
          {panel === "search" && (
            <form action={shopSearch} role="search">
              <label htmlFor="site-search-input">Caută în magazin</label>
              <div className="search-fields">
                <input id="site-search-input" name="q" type="search" required ref={(input) => input?.focus()} placeholder="Cască, bicicletă, mănuși…" />
                <button type="submit" aria-label="Caută"><Search size={19} /></button>
              </div>
            </form>
          )}
        </div>
        <nav className="mobile-nav" id="mobile-nav" aria-label="Navigație mobilă" hidden={panel !== "mobile"}>
          {navigation.map((group) => (
            <details key={group.name}>
              <summary>{group.name}<ChevronDown size={16} /></summary>
              <ul>{group.links.map((link) => <li key={link.name}><Link href={link.href}>{link.name}</Link></li>)}</ul>
            </details>
          ))}
          <Link href={discover("my-garage")}>My Garage</Link>
          <a href={shopAccount}>Cont</a>
        </nav>
      </div>
    </header>
  );
}
