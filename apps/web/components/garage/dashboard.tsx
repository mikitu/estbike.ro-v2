"use client";

import Link from "next/link";
import { Bike, CalendarDays, ClipboardList, Bell, Plus } from "lucide-react";
import { useState } from "react";
import { resetGarageDemo, useGarageData } from "../service/garage-store";
import { SavedListsStatus } from "../account/account-list-sync";
import { useAccountLists } from "../../lib/account-lists";
import { PersonalArea } from "../account/personal-area";
import { ProductCarousel } from "../product-carousel";
import { vehicleLink } from "../../lib/vehicles/config";
import { kitHref } from "../../lib/kit/config";
import { activeRequest, getVehicleUniverse } from "../../lib/garage/helpers";
import { recommend, fitFor } from "../../lib/garage/recommendations";
import { serviceHref } from "../../lib/service/config";
import type { ShopProduct } from "../../lib/shop/types";
import { AppointmentLine, GarageEmpty, GarageHeading, GarageNote, HistoryLine, ReminderLine, VehicleTile, garageAdd, garageBase, garageSection, scheduleService } from "./shared";

export function GarageDashboard({ curated, fallback }: { curated: readonly ShopProduct[]; fallback: readonly ShopProduct[] }) {
  const account = useAccountLists();
  const { vehicles, appointments, reminders, history, preferredUniverse } = useGarageData();
  const [resetNotice, setResetNotice] = useState("");
  const activeAppointments = appointments.filter(item => activeRequest(item.status));
  const activeReminders = reminders.filter(item => !item.completedAt);
  const stats = [
    [Bike, vehicles.length, "Vehicule", "vehicule"],
    [CalendarDays, activeAppointments.length, "Programare activă", "programari"],
    [ClipboardList, history.length, "Intervenții în istoric", "istoric-service"],
    [Bell, activeReminders.length, "Alerte de mentenanță", "mentenanta"],
  ] as const;
  const products = recommend([...curated, ...fallback], vehicles, activeReminders.length > 0, preferredUniverse).slice(0, 4);
  const verification = Object.fromEntries(products.flatMap(product => {
    const vehicle = vehicles.find(item => fitFor(product, item).status === "verified")
      ?? vehicles.find(item => { const universe = getVehicleUniverse(item); return universe && product.universeIds.includes(universe); });
    const status = fitFor(product, vehicle);
    return status.status === "review" ? [[product.slug, { label: status.label, href: serviceHref("compatibilitate", { garaj: vehicle?.id, vehicul: vehicle?.type, produs: product.slug }) }]] : [];
  }));
  return <PersonalArea pathname={garageBase} title="My Garage" photo="hero/my-garage-hero.webp"
    description="Urmărește vehiculele, programările și întreținerea."
    actions={<Link href={garageAdd} className="site-action site-action-primary"><Plus aria-hidden="true" /> Adaugă vehicul</Link>}>
    <SavedListsStatus garage />
    {(account.lists || account.status === "guest") && <div className="garage-primary">
      <div className="site-panel garage-stats">{stats.map(([Icon, count, label, slug]) => <Link key={slug} href={garageSection(slug)}><Icon aria-hidden="true" /><span><strong>{count}</strong><small>{label}</small></span></Link>)}</div>
      <section className="site-panel garage-block">
        <GarageHeading title="Vehiculele mele" />
        {vehicles.length ? <div className="garage-vehicle-grid">{vehicles.map(vehicle => <VehicleTile key={vehicle.id} vehicle={vehicle} />)}</div> : <GarageEmpty>Adaugă primul vehicul ca să primești recomandări și să urmărești întreținerea.</GarageEmpty>}
      </section>
      <div className="garage-pair">
        <section className="site-panel garage-block"><GarageHeading title="Programări service" href={garageSection("programari")} label="Vezi toate" />
          {activeAppointments.length ? activeAppointments.slice(0, 2).map(item => <AppointmentLine key={item.id} item={item} compact />) : <GarageEmpty>Nicio programare activă.</GarageEmpty>}
          <Link className="garage-text-link" href={scheduleService(vehicles[0])}><Plus aria-hidden="true" /> Programează service</Link>
        </section>
        <section className="site-panel garage-block"><GarageHeading title="Mentenanță & alerte" href={garageSection("mentenanta")} label="Vezi toate" />
          {activeReminders.length ? activeReminders.slice(0, 2).map(item => { const vehicle = vehicles.find(vehicle => vehicle.id === item.vehicleId); return vehicle && <ReminderLine key={item.id} item={item} vehicle={vehicle} />; }) : <GarageEmpty>Nicio alertă activă.</GarageEmpty>}
        </section>
      </div>
      <div className="garage-lower">
        <section className="site-panel garage-block"><GarageHeading title="Istoric service" href={garageSection("istoric-service")} label="Vezi istoricul complet" />
          {history.length ? [...history].sort((a,b) => b.completedAt.localeCompare(a.completedAt)).slice(0, 3).map(item => { const vehicle = vehicles.find(vehicle => vehicle.id === item.vehicleId); return vehicle && <HistoryLine key={item.id} item={item} vehicle={vehicle} />; }) : <GarageEmpty>Nicio intervenție înregistrată.</GarageEmpty>}
        </section>
        <section className="site-panel garage-block garage-picks"><GarageHeading title="Recomandări pentru vehiculele tale" href={garageSection("compatibilitate")} label="Verifică potrivirea" />
          <ProductCarousel items={products.map(product => ({ slug: product.slug, name: product.name, price: product.price / 100, rating: product.averageRating, reviews: product.reviewCount, image: product.primaryImage, universes: product.universeIds, badge: product.discountPercentage ? "−" + product.discountPercentage + "%" : undefined }))} verification={verification} />
          <Link className="garage-text-link" href={kitHref({ vehicleId: vehicles[0]?.id, sursa: "my_garage" })}>Configurează echipamentul</Link>
          <GarageNote>Produse și prețuri demonstrative. Piesele cu scut necesită verificarea compatibilității.</GarageNote>
        </section>
      </div>
      <Link className="garage-text-link" href={vehicleLink({univers:getVehicleUniverse(vehicles[0])})}>Descoperă următorul tău vehicul</Link>
      {process.env.NODE_ENV === "development" && account.status === "guest" && <button type="button" className="garage-text-link" onClick={() => {
        if (window.confirm("Resetezi datele My Garage din acest browser?")) setResetNotice(resetGarageDemo() ? "Datele demonstrative au fost resetate." : "Resetarea nu a putut fi salvată.");
      }}>Resetează datele demonstrative</button>}
      {resetNotice && <p role="status">{resetNotice}</p>}
    </div>}
  </PersonalArea>;
}
