"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Bike, ChevronDown, Menu as MenuIcon, Search, ShoppingCart, UserRound, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { shopCart, shopSearch } from "../lib/home";
import { isMenuLocation, navigationMenus } from "../lib/navigation-menus";
import { Brand } from "./visuals";
import { savedKitsPath } from "../lib/kit/config";
import { garagePath } from "../lib/service/config";
import { matchGlobalSearch, type SearchResult } from "../lib/search-match";
import { useShop } from "./shop/shop-provider";
import "./header-shop.css";
import "./account/account-menu.css";

const NavigationMegaMenu = dynamic(() => import("./navigation-mega-menu").then(module => module.NavigationMegaMenu));
const AccountMegaMenu=dynamic(()=>import("./account/account-mega-menu").then(module=>module.AccountMegaMenu));


export function Header({ suggestions }: { suggestions: readonly SearchResult[] }) {
  const pathname = usePathname();
  return <HeaderContent key={pathname} pathname={pathname} suggestions={suggestions} />;
}

function HeaderContent({ suggestions, pathname }: { suggestions: readonly SearchResult[]; pathname:string }) {
  const [panel, setPanel] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const { basketCount } = useShop();
  const matches = matchGlobalSearch(suggestions, query, 7);
  const router = useRouter();
  const activeMenu = navigationMenus.find(menu => menu.id === panel);
  const activeMenuId = activeMenu?.id;
  const garageCurrent = pathname === garagePath ? "page" : pathname.startsWith(garagePath + "/") ? "location" : undefined;

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      const target=event.target;
      if(!(target instanceof Element))return;
      const outsideAccount=panel==="account"&&!target.closest(".header-account");
      const outsideMenu = activeMenuId && !target.closest(`#${activeMenuId}, [data-nav-menu="${activeMenuId}"]`);
      if (!header.current?.contains(target) || outsideAccount || outsideMenu) setPanel(null);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [panel, activeMenuId]);

  function closeAccount() {
    setPanel(null);
    const trigger=header.current?.querySelector<HTMLButtonElement>(window.matchMedia("(max-width: 640px)").matches?".mobile-toggle":".account-trigger");
    requestAnimationFrame(() => trigger?.focus());
  }

  function closeMobileMenu(menuId: string) {
    setPanel("mobile");
    requestAnimationFrame(() => header.current?.querySelector<HTMLButtonElement>(`#mobile-nav [data-nav-menu="${menuId}"]`)?.focus());
  }

  function toggle(name: string) {
    setPanel((current) => current === name ? null : name);
  }

  return (
    <header className="site-header" ref={header} onKeyDown={(event) => {
      if (event.key === "Escape" && panel && !(event.target instanceof Element && event.target.closest("dialog"))) {
        header.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"][aria-controls]')?.focus();
        setPanel(null);
      }
    }} onClick={(event) => {
      if (event.target instanceof Element && event.target.closest("a")) setPanel(null);
    }}>
      <div className="header-inner">
        <Brand />
        <nav className="main-nav" aria-label="Navigație principală">
          {navigationMenus.map(menu => (
            <div className="nav-group" key={menu.id}>
              <button type="button" className="navigation-menu-trigger" data-nav-menu={menu.id}
                aria-expanded={panel === menu.id} aria-controls={panel === menu.id ? menu.id : undefined}
                aria-current={isMenuLocation(menu, pathname) ? "location" : undefined} onClick={() => toggle(menu.id)}>
                {menu.name}<ChevronDown aria-hidden="true" size={12} />
              </button>
            </div>
          ))}
        </nav>
        {activeMenu && <NavigationMegaMenu key={activeMenu.id} menu={activeMenu} pathname={pathname} close={() => closeMobileMenu(activeMenu.id)} />}
        <div className="header-actions">
          <button aria-label="Caută în magazin" aria-controls="site-search" aria-expanded={panel === "search"} onClick={() => toggle("search")}><Search /></button>
          <Link className="garage-action" aria-label="My Garage" href={garagePath} aria-current={garageCurrent}><Bike /><span>My Garage</span></Link>
          <div className="header-account">
            <button type="button" className="account-trigger" aria-expanded={panel === "account"} aria-controls={panel === "account" ? "account-menu" : undefined} onClick={() => toggle("account")}>
              <UserRound aria-hidden="true" /><span>Cont</span><ChevronDown className="account-chevron" aria-hidden="true" />
            </button>
            {panel === "account" && <AccountMegaMenu pathname={pathname} close={closeAccount} />}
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
          {navigationMenus.map(menu => (
            <button type="button" className="mobile-navigation-menu-trigger" data-nav-menu={menu.id} key={menu.id}
              aria-expanded={panel === menu.id} aria-controls={panel === menu.id ? menu.id : undefined}
              aria-current={isMenuLocation(menu, pathname) ? "location" : undefined} onClick={() => toggle(menu.id)}>
              {menu.name}<ChevronDown aria-hidden="true" size={16} />
            </button>
          ))}
          <Link href="/favorite">Favorite</Link>
          <Link href={garagePath} aria-current={garageCurrent}>My Garage</Link>
          <Link href={savedKitsPath}>Kit-urile mele</Link>
          <button className="mobile-account-trigger" type="button" aria-expanded={panel === "account"} aria-controls={panel === "account" ? "account-menu" : undefined} onClick={() => toggle("account")}><UserRound aria-hidden="true" />Cont</button>
        </nav>
      </div>
    </header>
  );
}
