"use client";

import { ArrowRight, CalendarDays, Phone } from "lucide-react";
import { useState } from "react";
import { businessContact } from "../../lib/business";
import { serviceHref } from "../../lib/service/config";
import { todayInRomania } from "../../lib/service/requests";
import { useGarageVehicles } from "./garage-store";
import { VehicleOptions, vehicleLabel } from "./vehicle-fields";

export function QuickBooking({ today = todayInRomania() }: { today?: string }) {
  const vehicles = useGarageVehicles();
  const [selection, setSelection] = useState("");
  const garage = vehicles.find(item => "garage:" + item.id === selection);
  return (
    <aside className="svc-quick" aria-labelledby="service-quick-title">
      <h2 id="service-quick-title"><CalendarDays aria-hidden="true" /><span>Programează<br /> service</span></h2>
      <form action={serviceHref("programare")} method="get">
        <label className="sr-only" htmlFor="quick-vehicle">Alege vehiculul</label>
        <select id="quick-vehicle" value={selection} onChange={event => setSelection(event.target.value)}>
          <VehicleOptions />
          {vehicles.length > 0 && <optgroup label="My Garage">{vehicles.map(item =>
            <option key={item.id} value={"garage:" + item.id}>{vehicleLabel(item)}</option>
          )}</optgroup>}
        </select>
        <input type="hidden" name="vehicul" value={garage?.type ?? (selection.startsWith("garage:") ? "" : selection)} />
        {garage && <input type="hidden" name="garaj" value={garage.id} />}
        <label className="svc-date-control" htmlFor="quick-date"><CalendarDays aria-hidden="true" /> <span>Alege data</span>
          <input id="quick-date" type="date" name="data" min={today} aria-label="Alege data preferată" />
        </label>
        <button className="button button-orange" type="submit">Programează acum <ArrowRight aria-hidden="true" /></button>
      </form>
      <a className="svc-quick-phone" href={businessContact.tel}><Phone aria-hidden="true" /><span>Contact general EST BIKE<strong>{businessContact.phone}</strong></span></a>
    </aside>
  );
}
