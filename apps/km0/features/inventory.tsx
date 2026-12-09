import { DataTable, Feedback } from "../components/management";
import { Action, Field } from "../components/operations";
import { locationCapabilities } from "../lib/operations";
import { InventoryCentre } from "./inventory-centre";
import { Imports, type RegisterProps } from "./supply";
import { ExchangeRates, Prices } from "./pricing";

export type OperationsSection = "importuri" | "curs-valutar" | "preturi" | "locatii" | "stocuri" | "miscari";

export async function OperationalData(props: RegisterProps & { section: OperationsSection }) {
  const { section, api, principal } = props;
  switch (section) {
    case "importuri": return Imports(props);
    case "curs-valutar": return ExchangeRates(props);
    case "preturi": return Prices(props);
    case "stocuri":
    case "miscari": return InventoryCentre(props);
  }
  const locations = await api.get("/v1/staff/locations", {});
  return <div className="operation-stack">
    <DataTable columns={["Locație", "Identificator URL", "Funcții"]} rows={locations.items.map((item) => ({
      key: item.id, cells: [item.name, item.slug, item.capabilities.join(", ")],
    }))} />
    {locations.hasMore && <Feedback title="Listă limitată de API">API-ul nu oferă paginare pentru locații.</Feedback>}
    <Action principal={principal} operation="location" title="Adaugă locație">
      <Field name="name" label="Denumire" max={120} /><fieldset><legend>Funcții</legend>
        {locationCapabilities.map((item) => <label className="check-field" key={item}><input type="checkbox" name="capabilities" value={item} />{item}</label>)}
      </fieldset>
    </Action>
  </div>;
}
