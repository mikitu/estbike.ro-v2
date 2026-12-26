import { Pencil } from "lucide-react";
import type { components } from "../../../packages/contracts/api";
import { IconAction } from "../components/actions";
import { DataTable, Feedback } from "../components/management";
import { MutationForm } from "../components/mutation-form";
import { Field } from "../components/operations";
import { Register, searchParams } from "../components/register";
import { hasAllPermissions } from "../lib/access";
import { runCommand } from "../lib/commands";
import { grants, locationCapabilities } from "../lib/operations";
import { reference } from "../lib/presentation";
import { TaxonomyDrawer } from "./catalogue-taxonomy/drawer";
import { link } from "./showroom/model";
import type { RegisterProps } from "./supply";

const capabilityLabels: Record<string, string> = {
  showroom: "Showroom", retail: "Magazin", workshop: "Atelier service", warehouse: "Depozit", collection: "Punct de ridicare",
};
type Location = components["schemas"]["Location"];

function LocationFields({ location }: { location?: Location }) {
  return <>
    {location && <input type="hidden" name="revision" value={location.revision} />}
    <Field name="name" label="Denumire" value={location?.name} max={120} />
    <Field name="address" label="Adresă" value={location?.address ?? undefined} max={240} optional />
    <fieldset><legend>Funcțiile locației</legend>
      {locationCapabilities.map(value => <label className="check-field" key={value}>
        <input type="checkbox" name="capabilities" value={value} defaultChecked={location?.capabilities.includes(value)} />
        {capabilityLabels[value]}
      </label>)}
    </fieldset>
    {location && <label className="check-field"><input type="checkbox" name="active" defaultChecked={location.active} />Locație activă</label>}
    <label className="check-field">
      <input type="checkbox" name="serviceBookingEnabled" defaultChecked={location?.serviceBookingEnabled ?? true} />Afișează în Programare service
    </label>
    <p className="taxonomy-soft">Wizardul afișează locațiile active cu funcția Atelier service și publicarea activată.</p>
  </>;
}

export async function Locations({ api, principal, path, id, query }: RegisterProps) {
  const canWrite = hasAllPermissions(principal, grants.editLocation);
  if (id && (!canWrite || (id !== "nou" && !reference(id)))) return <Feedback title={canWrite ? "Locație indisponibilă" : "Acces restricționat"} />;
  const state = { q: query.q, offset: query.offset, limit: query.limit };
  const back = link(path, state);
  const [page, selected] = await Promise.all([
    api.get("/v1/staff/locations", { query: { ...searchParams(query), includeInactive: canWrite ? "1" : undefined } }),
    id && id !== "nou" ? api.get("/v1/staff/locations/{id}", { params: { id } }) : undefined,
  ]);

  return <>
    <Register path={path} query={query} search="Caută locație sau adresă" page={page}
      hint="Gestionează locațiile și afișarea atelierelor în Programare service."
      action={canWrite ? { href: link(path + "/nou", state), label: "Adaugă locație" } : undefined}>
      <DataTable columns={["Locație", "Adresă", "Funcții", "Stare", "Programare online", ...(canWrite ? ["Acțiuni"] : [])]}
        rows={page.items.map(item => ({
          key: item.id,
          cells: [
            <span key="location">{item.name}<small>{item.slug}</small></span>,
            item.address ?? "—", item.capabilities.map(value => capabilityLabels[value] ?? value).join(", "),
            item.active ? "Activă" : "Inactivă",
            item.active && item.capabilities.includes("workshop") && item.serviceBookingEnabled ? "Activată" : "Oprită",
            ...(canWrite ? [<IconAction key={item.id} href={link(path + "/" + item.id, state)} label={"Editează " + item.name}>
              <Pencil size={16} aria-hidden="true" />
            </IconAction>] : []),
          ],
        }))} />
    </Register>
    {id && <TaxonomyDrawer key={id} title={selected ? "Editează " + selected.name : "Adaugă locație"} returnTo={back} editable stickyActions>
      <MutationForm heading={false} title={selected ? "Salvează modificările" : "Creează locația"}
        action={runCommand.bind(null, selected ? "editLocation" : "location", selected?.id)}>
        <input type="hidden" name="locationDirectory" value="1" />
        {Object.entries(state).map(([key, value]) => <input key={key} type="hidden" name={key} value={value ?? ""} />)}
        <LocationFields location={selected} />
      </MutationForm>
    </TaxonomyDrawer>}
  </>;
}
