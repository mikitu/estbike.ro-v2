"use client";

import Link from "next/link";
import { Bike, CalendarDays, ClipboardList, Bell, Plus } from "lucide-react";
import { useState } from "react";
import { resetGarageDemo, useGarageData } from "../service/garage-store";
import { ArrowLink, Photo } from "../visuals";
import { ProductCarousel } from "../product-carousel";
import { vehicleLink } from "../../lib/vehicles/config";
import { kitHref } from "../../lib/kit/config";
import { activeRequest, getVehicleUniverse } from "../../lib/garage/helpers";
import { recommend, fitFor } from "../../lib/garage/recommendations";
import { serviceHref } from "../../lib/service/config";
import type { ShopProduct } from "../../lib/shop/types";
import { AppointmentLine, GarageEmpty, GarageHeading, GarageNav, GarageNote, HistoryLine, ReminderLine, VehicleTile, garageAdd, garageSection, scheduleService } from "./shared";

export function GarageDashboard({ curated, fallback }: { curated: readonly ShopProduct[]; fallback: readonly ShopProduct[] }) {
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
  return <main id="continut">
    <section className="garage-hero">
      <Photo file="hero/my-garage-hero.webp" sizes="100vw" preload alt="Motocicletă de aventură și cort portocaliu pe o culme la apus" />
      <div className="garage-wrap"><h1>My Garage</h1>
        <p>Vehiculele tale. Service. Istoric.<br />Totul într-un singur loc.</p><span className="garage-brush" aria-hidden="true" /></div>
    </section>
    <div className="garage-wrap garage-dashboard">
      <div className="garage-shell">
        <GarageNav />
        <div className="garage-primary">
          <div className="garage-stats">{stats.map(([Icon, count, label, slug]) => <Link key={slug} href={garageSection(slug)} className="garage-panel"><Icon aria-hidden="true" /><span><strong>{count}</strong><small>{label}</small></span></Link>)}</div>
          <section className="garage-panel garage-block">
            <GarageHeading title="Vehiculele mele" href={garageAdd} label="Adaugă vehicul" add />
            {vehicles.length ? <div className="garage-vehicle-grid">{vehicles.map(vehicle => <VehicleTile key={vehicle.id} vehicle={vehicle} />)}</div> : <GarageEmpty>Adaugă primul vehicul ca să primești recomandări și să urmărești întreținerea.</GarageEmpty>}
          </section>
          <div className="garage-pair">
            <section className="garage-panel garage-block"><GarageHeading title="Programări service" href={garageSection("programari")} label="Vezi toate" />
              {activeAppointments.length ? activeAppointments.slice(0, 2).map(item => <AppointmentLine key={item.id} item={item} compact />) : <GarageEmpty>Nicio programare activă.</GarageEmpty>}
              <Link className="garage-text-link" href={scheduleService(vehicles[0])}><Plus aria-hidden="true" /> Programează service</Link>
            </section>
            <section className="garage-panel garage-block"><GarageHeading title="Mentenanță & alerte" href={garageSection("mentenanta")} label="Vezi toate" />
              {activeReminders.length ? activeReminders.slice(0, 2).map(item => { const vehicle = vehicles.find(vehicle => vehicle.id === item.vehicleId); return vehicle && <ReminderLine key={item.id} item={item} vehicle={vehicle} />; }) : <GarageEmpty>Nicio alertă activă.</GarageEmpty>}
            </section>
          </div>
        </div>
      </div>
      <div className="garage-lower">
        <section className="garage-panel garage-block"><GarageHeading title="Istoric service" href={garageSection("istoric-service")} label="Vezi istoricul complet" />
          {history.length ? [...history].sort((a,b) => b.completedAt.localeCompare(a.completedAt)).slice(0, 3).map(item => { const vehicle = vehicles.find(vehicle => vehicle.id === item.vehicleId); return vehicle && <HistoryLine key={item.id} item={item} vehicle={vehicle} />; }) : <GarageEmpty>Nicio intervenție înregistrată.</GarageEmpty>}
        </section>
        <section className="garage-panel garage-block garage-picks"><GarageHeading title="Recomandări pentru vehiculele tale" href={garageSection("compatibilitate")} label="Verifică potrivirea" />
          <ProductCarousel items={products.map(product => ({ slug: product.slug, name: product.name, price: product.price / 100, rating: product.averageRating, reviews: product.reviewCount, image: product.primaryImage, universes: product.universeIds, badge: product.discountPercentage ? "−" + product.discountPercentage + "%" : undefined }))} verification={verification} />
          <Link className="garage-text-link" href={kitHref({ vehicleId: vehicles[0]?.id, sursa: "my_garage" })}>Configurează echipamentul</Link>
          <GarageNote>Produse și prețuri demonstrative. Piesele cu scut necesită verificarea compatibilității.</GarageNote>
        </section>
      </div>
      <Link className="garage-text-link" href={vehicleLink({univers:getVehicleUniverse(vehicles[0])})}>Descoperă următorul tău vehicul</Link>
      <GarageNote />
      {process.env.NODE_ENV === "development" && <button type="button" className="garage-text-link" onClick={() => {
        if (window.confirm("Resetezi datele My Garage din acest browser?")) setResetNotice(resetGarageDemo() ? "Datele demonstrative au fost resetate." : "Resetarea nu a putut fi salvată.");
      }}>Resetează datele demonstrative</button>}
      {resetNotice && <p role="status">{resetNotice}</p>}
    </div>
    <section className="garage-manifesto"><Photo file="hero/adventure-hub-hero.webp" sizes="100vw" />
      <div className="garage-wrap"><h2>Ai un nou vehicul?<br />Adaugă-l în My Garage!</h2><p>Gestionează service-ul, mentenanța și echipamentele compatibile pentru toate vehiculele tale.</p><ArrowLink className="button button-outline garage-closing-cta" href={garageAdd}><Bike aria-hidden="true" />Adaugă vehicul</ArrowLink></div>
    </section>
  </main>;
}
