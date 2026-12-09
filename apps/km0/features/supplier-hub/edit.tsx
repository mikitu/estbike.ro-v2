import { Action, Field, TextField } from "../../components/operations";
import type { Principal } from "../../lib/access";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import type { Supplier, SupplierTab } from "./model";

export function SupplierEditor({ item, principal, returnTo, view }: {
  item?: Supplier; principal: Principal; returnTo: string; view: SupplierTab;
}) {
  const title = item ? "Editează furnizorul" : "Furnizor nou";
  return <TaxonomyDrawer title={title} returnTo={returnTo} editable>
    <Action principal={principal} operation={item ? "renameSupplier" : "supplier"} target={item?.id}
      title={item ? "Salvează furnizorul" : "Creează furnizorul"}>
      {item && <><input type="hidden" name="expectedName" value={item.name} /><input type="hidden" name="version" value={item.version} />
        <input type="hidden" name="supplierView" value={view} /></>}
      <Field name="name" label="Denumire furnizor" max={120} value={item?.name} />
      {item ? <p className="taxonomy-soft">Cod furnizor {item.code}</p> : <label>Cod furnizor
        <input name="code" required type="text" maxLength={100} pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          title="Folosește litere mici, cifre și cratime între segmente" />
        <small>Cod intern stabil. Folosește litere mici, cifre și cratime.</small>
      </label>}
      <label>Metodă preferată de transmitere<select name="integration" defaultValue={item?.profile.integration ?? ""}>
        <option value="">Alege mai târziu</option><option value="csv">Fișier CSV</option>
        <option value="api">API · trimitere lot către EST BIKE</option>
      </select></label>
      <details className="supplier-profile-fields" open={Boolean(item)}>
        <summary>Date de contact și documentație</summary>
        <div>
          <Field name="taxId" label="Cod fiscal / TVA" optional max={40} value={item?.profile.taxId} />
          <Field name="contactName" label="Persoană de contact" optional max={120} value={item?.profile.contactName} />
          <Field name="email" label="E-mail de contact" type="email" optional max={254} value={item?.profile.email} />
          <Field name="phone" label="Telefon" type="tel" optional max={40} value={item?.profile.phone} />
          <Field name="website" label="Website (HTTPS)" type="url" optional max={2000} value={item?.profile.website} />
          <Field name="documentationUrl" label="Adresă documentație (HTTPS)" type="url" optional max={2000} value={item?.profile.documentationUrl} />
          <TextField name="notes" label="Observații comerciale sau tehnice" optional max={2000} value={item?.profile.notes} />
        </div>
      </details>
      {!item && <p className="taxonomy-soft">API-ul creează sursa inițială de catalog la salvarea furnizorului.</p>}
    </Action>
  </TaxonomyDrawer>;
}
