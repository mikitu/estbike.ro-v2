"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { kitHref } from "../../lib/kit/config";
import { universes, type UniverseId } from "../../lib/adventure";
import { garagePages, type GarageRoute } from "../../lib/garage/navigation";
import { fitFor, forVehicle, recommend } from "../../lib/garage/recommendations";
import { getVehicleUniverse, vehicleName } from "../../lib/garage/helpers";
import { serviceHref } from "../../lib/service/config";
import type { SavedVehicle } from "../../lib/service/requests";
import { normalizeSearch, productHref, type ShopProduct } from "../../lib/shop/types";
import { saveGaragePreference, useGarageData } from "../service/garage-store";
import { ShopProductCard } from "../shop/catalogue-product-card";
import { SavedListsStatus } from "../account/account-list-sync";
import { useAccountLists } from "../../lib/account-lists";
import { PersonalArea } from "../account/personal-area";
import { Appointments, Documents, Maintenance, ServiceHistory, VehicleOptions } from "./activity";
import { GarageEmpty, GarageHeading, GarageNote, Status, VehicleTile, garageAdd, garageBase, garageSection } from "./shared";
import { LostVehicle, VehicleOverview, VehicleWizard, type VehicleSuggestion } from "./vehicles";

type ProductSectionProps = {
  products: readonly ShopProduct[]; vehicles: readonly SavedVehicle[]; selected: string; maintenance: boolean;
  preferredUniverse?: UniverseId;
  categories: readonly { id: string; name: string }[];
};
function ProductSection({ products, vehicles, selected, maintenance, categories, offers, preferredUniverse }: ProductSectionProps & { offers: boolean }) {
  const [vehicleId, setVehicleId] = useState(selected || (offers ? "" : vehicles[0]?.id ?? ""));
  const [category, setCategory] = useState("");
  const [universe, setUniverse] = useState("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(12);
  const [preferenceFeedback, setPreferenceFeedback] = useState("");
  const vehicle = vehicles.find(item => item.id === vehicleId);
  const candidates = forVehicle(products, vehicle).filter(item => {
    return (!category || item.categoryId === category) && (!universe || item.universeIds.some(id => id === universe))
      && normalizeSearch(item.name + " " + item.sku).includes(normalizeSearch(query.trim()));
  });
  const items = recommend(candidates, vehicle ? [vehicle] : vehicles, maintenance, preferredUniverse);
  const displayed = items.slice(0, limit);
  const categoryChoices = categories.filter(item => forVehicle(products, vehicle).some(product => product.categoryId === item.id));
  const productSlugs = new Map(products.map(item => [item.id, item.slug]));

  return <section className="site-panel garage-block">
    <GarageNote>{offers ? "Promoții demonstrative din catalogul comun. Selecția ține cont de universurile vehiculelor salvate." : "Selecție orientativă. Compatibilitatea verificată cere o înregistrare pentru modelul, anul și versiunea exacte."}</GarageNote>
    <div className="garage-fields garage-form">
      <label>Vehicul<select value={vehicleId} onChange={event => { setVehicleId(event.target.value); setCategory(""); setUniverse(""); setLimit(12); }}><VehicleOptions vehicles={vehicles} empty="Toate vehiculele" /></select></label>
      <label>Categorie produse<select value={category} onChange={event => { setCategory(event.target.value); setLimit(12); }}><option value="">Toate categoriile</option>{categoryChoices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Caută produse<input type="search" value={query} onChange={event => { setQuery(event.target.value); setLimit(12); }} placeholder="Nume sau cod produs" /></label>
      {offers && <label>Univers preferat<select value={preferredUniverse ?? ""} onChange={event => {
        const preferred = universes.find(item => item.slug === event.target.value)?.slug;
        setPreferenceFeedback(saveGaragePreference(preferred) ? "Preferința a fost salvată." : "Preferința nu a putut fi salvată.");
      }}><option value="">Fără preferință</option>{universes.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>}
      {offers && !vehicle && <label>Univers<select value={universe} onChange={event => { setUniverse(event.target.value); setLimit(12); }}><option value="">Toate universurile</option>{universes.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>}
    </div>
    {!offers && <Link className="garage-text-link" href={kitHref({ vehicleId: vehicle?.id, sursa: "my_garage" })}>Configurează echipamentul vehiculului</Link>}
    {preferenceFeedback && <p className="garage-note" role="status">{preferenceFeedback}</p>}
    {!vehicles.length && <GarageNote><Link href={garageAdd}>Adaugă un vehicul</Link> pentru a prioritiza produsele relevante.</GarageNote>}
    {!displayed.length && <GarageEmpty>Niciun produs pentru filtrele selectate.</GarageEmpty>}
    {displayed.length > 0 && <ul className="garage-product-grid">{displayed.map(product => {
      const fit = fitFor(product, vehicle);
      const required = fit.verified && !fit.verified.isFictional ? fit.verified.requiredProductIds ?? [] : [];
      const general = !vehicle && fit.status === "unknown";
      return <li key={product.id}>
        <ShopProductCard product={product} />
        <div className="garage-fit">
          <Status level={fit.status === "verified" ? "done" : fit.status === "review" || fit.status === "potential" ? "soon" : "neutral"}>{general ? "Recomandare generală" : fit.label}</Status>
          {fit.verified && !fit.verified.isFictional && <small>{fit.verified.source} · {fit.verified.verifiedAt}</small>}
          {required.map(id => { const slug = productSlugs.get(id); return slug ? <Link key={id} href={productHref(slug)}>Piesă necesară {products.find(item => item.id === id)?.name}</Link> : <small key={id}>Piesă necesară {id}</small>; })}
          {fit.status !== "verified" && (!offers || fit.status === "review") && <Link className="garage-text-link" href={serviceHref("compatibilitate", { garaj: vehicle?.id, vehicul: vehicle?.type, produs: product.slug })}><ShieldCheck aria-hidden="true" />Cere verificare</Link>}
        </div>
      </li>;
    })}</ul>}
    {limit < items.length && <button className="site-action" type="button" onClick={() => setLimit(previous => previous + 12)}>Arată mai multe produse</button>}
  </section>;
}

export function GarageWorkspace({ route, selected = "", message, suggestions = [], products = [], categories = [] }: {
  route: GarageRoute; selected?: string; message?: string; suggestions?: readonly VehicleSuggestion[];
  products?: readonly ShopProduct[]; categories?: readonly { id: string; name: string }[];
}) {
  const account = useAccountLists();
  const data = useGarageData();
  const vehicle = data.vehicles.find(item => item.id === route.id);
  const selectedVehicle = data.vehicles.find(item => item.id === selected);
  const currentId = selectedVehicle?.id ?? "";
  const title = route.view === "add" ? "Adaugă vehicul" : route.view === "edit" ? "Editează vehiculul" : route.view === "vehicle" && vehicle ? vehicleName(vehicle) : garagePages[route.section];

  return <PersonalArea pathname={garageSection(route.section)} title={title} headingPrefix={
    <Link className="garage-text-link" href={route.view ? garageSection("vehicule") : garageBase}>
      <ArrowLeft aria-hidden="true" />{route.view ? "Vehiculele mele" : "My Garage"}
    </Link>
  }>
    <SavedListsStatus garage />
    {(account.lists || account.status === "guest") && <div className="garage-primary garage-workspace" key={route.section + "-" + currentId + "-" + (route.id ?? "")}>
      {route.section === "vehicule" && (route.view === "add" ? <VehicleWizard suggestions={suggestions} />
        : route.view && !vehicle ? <LostVehicle />
        : route.view === "edit" && vehicle ? <VehicleWizard vehicle={vehicle} suggestions={suggestions} />
        : route.view === "vehicle" && vehicle ? <VehicleOverview vehicle={vehicle} message={message} />
        : <section className="site-panel garage-block"><GarageHeading title="Vehicule salvate" href={garageAdd} label="Adaugă vehicul" add />
          {data.vehicles.length ? <div className="garage-vehicle-grid">{data.vehicles.map(item => <VehicleTile key={item.id} vehicle={item} />)}</div>
            : <GarageEmpty>Garajul tău este gol. Adaugă un vehicul pentru a urmări întreținerea și programările.</GarageEmpty>}
        </section>)}
      {route.section === "programari" && <Appointments data={data} selected={currentId} />}
      {route.section === "mentenanta" && <Maintenance data={data} selected={currentId} />}
      {route.section === "istoric-service" && <ServiceHistory data={data} selected={currentId} />}
      {route.section === "documente" && <Documents data={data} selected={currentId} />}
      {selectedVehicle && getVehicleUniverse(selectedVehicle) && route.section === "compatibilitate" && <GarageNote>Rezultatele pornesc de la universul vehiculului {vehicleName(selectedVehicle)}.</GarageNote>}
      {(route.section === "compatibilitate" || route.section === "oferte") && <ProductSection products={products} categories={categories}
        vehicles={data.vehicles} selected={currentId} preferredUniverse={data.preferredUniverse} maintenance={data.reminders.some(item => !item.completedAt)} offers={route.section === "oferte"} />}
    </div>}
  </PersonalArea>;
}
