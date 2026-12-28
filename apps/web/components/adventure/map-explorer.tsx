import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Flag, MapPinned, Mountain, Route, Search, UsersRound } from "lucide-react";
import type { PublicAdventureDiscoveryItem } from "../../../../packages/api-client/adventure";
import { detailHref, mediaHref } from "../../lib/adventure-hub";
import { DiscoveryMetrics } from "./adventure-route-card";

const shortcuts = [
  { Icon: Route, label: "Trasee de explorat", href: "/adventure-map?tip=route#harta" },
  { Icon: Mountain, label: "Destinații de aventură", href: "/adventure-map?tip=destination#harta" },
  { Icon: Flag, label: "Experiențe în natură", href: "/adventure-map?tip=experience#harta" },
  { Icon: UsersRound, label: "Ride Together", href: "/adventure-hub/ride-together" },
];

export function MapExplorerHero() {
  return <>
    <header className="am-explorer-hero">
      <Image src="/assets/adventure/maps/explorer-hero.webp" alt="" fill preload unoptimized />
      <div className="am-explorer-hero-copy">
        <Link href="/adventure-hub" className="am-explorer-breadcrumb">Adventure Hub</Link>
        <h1 className="site-page-title">Adventure Map</h1>
        <p>Descoperă trasee, destinații și experiențe pe două roți, pe patru roți, pe zăpadă sau pe apă.</p>
        <div className="am-explorer-actions">
          <a className="site-action site-action-primary" href="#harta"><MapPinned aria-hidden="true"/>Explorează harta</a>
          <Link className="site-action" href="/adventure-hub/trasee"><Route aria-hidden="true"/>Vezi traseele</Link>
        </div>
      </div>
    </header>
    <nav className="am-explorer-shortcuts" aria-label="Explorează Adventure Hub">
      {shortcuts.map(({Icon, label, href}) => <Link key={href} href={href}><Icon aria-hidden="true"/>{label}<ArrowRight aria-hidden="true"/></Link>)}
    </nav>
  </>;
}

export function MapExplorerSearch({ filters, query }: { filters: Record<string, string | undefined>; query?: string }) {
  return <form action="/adventure-map" className="am-explorer-search" role="search" aria-label="Caută pe hartă">
    {Object.entries(filters).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value}/>)}
    <label className="sr-only" htmlFor="am-search">Caută un traseu, o destinație sau o regiune</label>
    <input id="am-search" type="search" name="q" defaultValue={query} placeholder="Caută trasee, destinații, regiuni…" maxLength={120}/>
    <button type="submit" aria-label="Caută"><Search aria-hidden="true"/></button>
  </form>;
}

export function MapExplorerRoutes({ items }: { items: PublicAdventureDiscoveryItem[] }) {
  if (!items.length) return null;
  return <section className="am-explorer-routes" aria-labelledby="am-explorer-routes-heading">
    <div className="am-explorer-routes-heading">
      <h2 id="am-explorer-routes-heading">Trasee recomandate</h2>
      <Link href="/adventure-hub/trasee">Vezi toate <ArrowRight aria-hidden="true"/></Link>
    </div>
    <div className="am-explorer-route-grid">
      {items.map(item => <article key={item.id}>
        <Link href={detailHref("route", item.slug)}>
          {item.hero && <div className="am-explorer-route-photo">
            <Image src={mediaHref(item.hero)} alt={item.hero.alt ?? ""} fill sizes="(max-width: 640px) 46vw, 280px" unoptimized/>
            {item.disciplines[0] && <span>{item.disciplines[0]}</span>}
          </div>}
          <div className="am-explorer-route-description">
            <h3>{item.title}</h3>
            <DiscoveryMetrics item={item}/>
            <ArrowRight className="am-explorer-card-arrow" aria-hidden="true"/>
          </div>
        </Link>
      </article>)}
    </div>
  </section>;
}
