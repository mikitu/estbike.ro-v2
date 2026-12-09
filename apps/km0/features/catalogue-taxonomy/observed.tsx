import Link from "next/link";
import { Eye } from "lucide-react";
import { DataTable } from "../../components/management";
import { TaxonomyDrawer } from "./drawer";
import { counted, observedName, observedSource, type ObservedValue } from "./model";

export function observedGroups(items: ObservedValue[]) {
  const byKey = new Map<string, { key: string; level: ObservedValue["level"]; values: ObservedValue[] }>();
  for (const item of items) {
    if (item.level === "sku" && item.key === "image") continue;
    const id = JSON.stringify([item.level, item.key]);
    const existing = byKey.get(id);
    if (existing) existing.values.push(item);
    else byKey.set(id, { key: item.key, level: item.level, values: [item] });
  }
  return Array.from(byKey.values()).sort((a, b) => observedName(a.key).localeCompare(observedName(b.key), "ro"));
}

export function ValueTable({ items }: { items: ObservedValue[] }) {
  return <DataTable label="Valori observate" columns={["Atribut", "Valoare", "Nivel", "Produse"]}
    emptyTitle="Nicio valoare observată" emptyHint="Valorile sunt preluate din fișele produselor și variantelor."
    rows={items.map(item => ({ key: JSON.stringify([item.level, item.key, item.value]), cells: [
      observedName(item.key), item.value, item.level === "sku" ? "Variantă SKU" : "Produs", counted(item.productCount),
    ] }))} />;
}

export function ObservedAttributes({ items, link, selectedKey, selectedLevel, returnTo, partial }: {
  items: ObservedValue[]; link: (key: string, level: string) => string; selectedKey?: string;
  selectedLevel?: string; returnTo: string; partial: boolean;
}) {
  const groups = observedGroups(items);
  const selected = groups.find(item => item.key === selectedKey && item.level === selectedLevel);
  return <>
    <DataTable label="Atribute observate în categorie" columns={["Atribut", "Valori observate", "Sursă", "Acțiuni"]}
      emptyCell={<div className="taxonomy-empty">Nu există atribute observate în această selecție.</div>}
      rows={groups.map(item => ({ key: JSON.stringify([item.level, item.key]), cells: [
        observedName(item.key),
        <div className="taxonomy-chips" key="values">{item.values.slice(0, 3).map(value =>
          <span key={value.value}>{value.value}</span>)}{item.values.length > 3 && <small>+{item.values.length - 3}</small>}</div>,
        <span className="taxonomy-chip" key="source">{observedSource(item)}</span>,
        <Link key="detail" className="taxonomy-icon-action" href={link(item.key, item.level)} scroll={false} prefetch={false}
          title="Vezi valorile observate" aria-label={`Vezi valorile ${observedName(item.key)} (${observedSource(item)})`}><Eye size={15} aria-hidden="true" /></Link>,
      ] }))} />
    {selected && <TaxonomyDrawer title={observedName(selected.key)} returnTo={returnTo}>
      <p className="taxonomy-soft">Valorile de pe {selected.level === "sku" ? "variantele SKU ale produselor" : "produsele"} atribuite direct categoriei.
        {partial && " Lista reflectă pagina curentă."}</p>
      <ValueTable items={selected.values} />
    </TaxonomyDrawer>}
  </>;
}
