import Link from "next/link";
import { ArrowLeftRight, ArrowUpRight, Box, Calendar, ChartNoAxesCombined, Layers, MapPin, TriangleAlert } from "lucide-react";
import { ActionLink, IconAction } from "../../components/actions";
import { DataTable, Feedback, SummaryCard, ValueList } from "../../components/management";
import { capabilities, units } from "../product-workspace/inventory-data";
import { inventoryHref, movementPath, stockPath, type completeStock, type InventoryTab } from "./model";
import type { Location, StockRow } from "./data";

const tabs = [
  ["stocuri", "Stocuri", Layers], ["locatii", "Locații", MapPin], ["miscari", "Mișcări de stoc", ArrowLeftRight],
  ["rezervari", "Rezervări", Calendar], ["rapoarte", "Rapoarte", ChartNoAxesCombined],
] as const;

export type StockSummary = ReturnType<typeof completeStock>;

export function InventoryTabs({ tab, location, limit }: { tab: InventoryTab; location?: string; limit: string }) {
  return <nav className="taxonomy-tabs stock-centre-tabs" aria-label="Centrul de inventar">
    {tabs.map(([id, label, Icon]) => <Link key={id} aria-current={id === tab ? "page" : undefined}
      href={inventoryHref(id === "miscari" ? movementPath : stockPath, {
        view: id === "stocuri" || id === "miscari" ? undefined : id, location, limit,
      })}><Icon size={17} aria-hidden="true" />{label}</Link>)}
  </nav>;
}

export function InventorySummary({ summary, location, active }: { summary: StockSummary; location?: Location; active?: number }) {
  const cards = [
    ["Stoc fizic", summary?.physical != null ? units(summary.physical) : undefined, Box],
    ["Variante cu stoc fizic", summary?.positive, Layers],
    ["Variante cu sold zero", summary?.zero, TriangleAlert],
    ["Locații active accesibile", active, MapPin],
    ["Cantitate rezervată", summary?.reserved != null ? units(summary.reserved) : undefined, Calendar],
  ] as const;
  return <section className="stock-centre-summary" aria-label="Rezumat inventar">
    <p className="taxonomy-soft">Stoc fizic pentru <strong>{location?.name ?? "locația selectată"}</strong></p>
    <div className="stock-centre-summary-grid">
      {cards.map(([label, value, Icon]) => <SummaryCard key={label} label={label}
        icon={<Icon size={19} aria-hidden="true" />} value={value ?? <span className="stock-centre-unavailable">Indisponibil</span>} />)}
    </div>
  </section>;
}

export function LocationsPanel({ locations, location, summary, incomplete, limit }: {
  locations: readonly Location[]; location?: Location; summary: StockSummary; incomplete: boolean; limit: string;
}) {
  return <div className="taxonomy-layout stock-centre-locations">
    <section className="table-card taxonomy-table-card stock-centre-section">
      <h2>Locații active</h2>
      {locations.length ? <ul className="stock-centre-location-list">
        {locations.map(item => <li className="taxonomy-tree-row" key={item.id} data-selected={item.id === location?.id || undefined}>
          <Link href={inventoryHref(stockPath, { view: "locatii", location: item.id, limit })} aria-current={item.id === location?.id ? "page" : undefined}>
            <MapPin size={16} aria-hidden="true" />{item.name}
          </Link>
        </li>)}
      </ul> : <p className="taxonomy-soft">Nu ai acces la nicio locație activă.</p>}
      {incomplete && <p className="taxonomy-soft">API-ul afișează primele 100 de locații accesibile.</p>}
    </section>
    {location ? <section className="table-card taxonomy-table-card stock-centre-section">
      <div className="taxonomy-section-head"><h2>{location.name}</h2>
        {location.capabilities.includes("warehouse") && <div className="taxonomy-tools">
          <ActionLink href={inventoryHref(stockPath, { location: location.id, limit })}>Vezi stocul</ActionLink>
          <ActionLink href={inventoryHref(movementPath, { location: location.id, limit })}>Vezi mișcările</ActionLink>
        </div>}
      </div>
      <ValueList fields={[
        ["Identificator URL", location.slug], ["Funcții", location.capabilities.map(item => capabilities[item] ?? item).join(", ")],
        ["Stoc fizic", location.capabilities.includes("warehouse") ? summary?.physical != null ? units(summary.physical) : "Indisponibil" : "Nu se aplică"],
        ["Variante cu stoc fizic", summary?.positive ?? "Indisponibil"], ["Mapare SmartBill", "Date indisponibile"],
      ]} />
    </section> : <Feedback title="Selectează o locație" />}
  </div>;
}

export function StockPanels({ location, summary, zero, inspect, adjust }: {
  location: Location; summary: StockSummary; zero: readonly StockRow[];
  inspect: (variant: string, sku: string) => string; adjust?: string;
}) {
  return <div className="stock-centre-bottom">
    <section className="table-card taxonomy-table-card stock-centre-section">
      <h2>Distribuția stocului pe locații</h2>
      <ValueList fields={[[location.name, summary?.physical != null ? units(summary.physical) : "Indisponibil"]]} />
      <p className="taxonomy-soft">Distribuția între depozite necesită un agregat API.</p>
    </section>
    <section className="table-card taxonomy-table-card stock-centre-section">
      <h2>Alerte stoc</h2>
      {zero.length > 0 ? <ul className="stock-centre-alerts">
        {zero.slice(0, 3).map(item => <li key={item.variantId}>
          <div><strong>{item.product}</strong><small>{item.sku} · Sold zero</small></div>
          <IconAction href={inspect(item.variantId, item.sku)} label={"Detalii pentru " + item.sku}><ArrowUpRight size={15} aria-hidden="true" /></IconAction>
        </li>)}
      </ul> : <p className="taxonomy-soft">{summary ? "Niciun sold zero în depozitul selectat." : "Soldurile zero ale depozitului nu pot fi determinate."}</p>}
      <p className="taxonomy-soft">Pragurile și alertele configurabile nu sunt disponibile în API.</p>
    </section>
    <section className="table-card taxonomy-table-card stock-centre-section">
      <h2>Acțiuni rapide</h2>
      <div className="stock-centre-quick">
        {adjust && <ActionLink href={adjust}>Ajustează stocul</ActionLink>}
        <ActionLink href={inventoryHref(movementPath, { location: location.id })}>Istoric mișcări</ActionLink>
        <ActionLink href={inventoryHref(stockPath, { location: location.id, view: "locatii" })}>Detalii depozit</ActionLink>
      </div>
    </section>
  </div>;
}

export function InventoryReports({ location, summary }: { location?: Location; summary: StockSummary }) {
  return <section className="table-card taxonomy-table-card stock-centre-section">
    <h2>Rapoarte de inventar</h2>
    {location && summary ? <DataTable label="Situația fizică a depozitului" columns={["Depozit", "Stoc fizic", "Variante cu stoc", "Variante cu sold zero"]}
      rows={[{ key: location.id, cells: [location.name, units(summary.physical), summary.positive, summary.zero] }]} /> :
      <p className="taxonomy-soft">Situația fizică integrală a depozitului nu este disponibilă.</p>}
    <p className="taxonomy-soft">Valorizarea, tendințele, exportul și rapoartele între depozite necesită date suplimentare din API.</p>
  </section>;
}
