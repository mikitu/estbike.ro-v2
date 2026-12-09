import Link from "next/link";
import { DataTable, Feedback, Pagination, ValueList } from "../components/management";
import { Action, Field, SelectField, TextField } from "../components/operations";
import type { Principal } from "../lib/access";
import { universes, saleModes } from "../lib/operations";
import { date, pageQuery, reference } from "../lib/presentation";
import type { Km0Api } from "../lib/staff-api";

export type CatalogueSection = "clienti" | "producatori" | "vehicule";

function Publication({ at }: { at?: string | null }) {
  return <span className="status" data-status={at ? "completed" : "draft"}>{at ? "Publicat · " + date(at) : "Ciornă"}</span>;
}

export async function Catalogue({ api, principal, section, path, id, offset, limit }: {
  api: Km0Api; principal: Principal; section: CatalogueSection; path: string; id?: string; offset?: string; limit?: string;
}) {
  const query = pageQuery(offset, limit);
  if (id) {
    const recordId = reference(id);
    if (!recordId) return <Feedback title="Referință invalidă">Verifică identificatorul înregistrării.</Feedback>;
    if (section === "clienti") {
      const item = await api.get("/v1/staff/customers/{id}", { params: { id: recordId } });
      return <div className="operation-stack"><Link href={path}>Înapoi la listă</Link>
        <section className="table-card message"><h2>{item.name}</h2><ValueList fields={[
          ["Referință", item.id], ["E-mail", item.email], ["Telefon", item.phone], ["Creat", date(item.createdAt)],
        ]} /></section>
      </div>;
    }
    if (section === "vehicule") {
      const item = await api.get("/v1/staff/vehicles/{id}", { params: { id: recordId } });
      return <div className="operation-stack"><Link href={path}>Înapoi la listă</Link>
        <section className="table-card message"><h2>{item.model}</h2><ValueList fields={[
          ["Referință", item.id], ["Producător", item.manufacturerId], ["Univers", item.universe],
          ["Publicare", <Publication key="publication" at={item.publishedAt} />],
        ]} /></section>
        <h2>Variante și listări</h2>
        <DataTable columns={["Variantă", "Cod", "An", "Listare", "Specificații", "UUID variantă"]} rows={item.variants.map((variant) => ({
          key: variant.id, cells: [variant.label, variant.code, variant.modelYear, variant.listing?.saleMode ?? "—",
            Object.entries(variant.specifications).map(([label, value]) => label + " · " + String(value)).join(", ") || "—", <code key="id">{variant.id}</code>],
        }))} />
        <Action principal={principal} operation="vehicleVariant" target={item.id} title="Adaugă variantă">
          <Field name="code" label="Cod" /><Field name="label" label="Denumire" /><Field name="modelYear" label="An model" type="number" />
          <SelectField name="saleMode" label="Mod comercial" options={saleModes} labels={{
            quote_required: "Necesită ofertă", direct_purchase: "Cumpărare directă", availability_confirmation: "Confirmare disponibilitate", enquiry_only: "Doar solicitare",
          }} /><TextField name="specifications" label="Specificații (obiect JSON)" optional />
        </Action>
        {!item.publishedAt && <Action principal={principal} operation="publishVehicle" target={item.id} title="Publică modelul" confirmation="Confirmi publicarea modelului?" />}
      </div>;
    }
    return <Feedback title="Fișă indisponibilă"><Link href={path}>Înapoi la listă</Link></Feedback>;
  }

  if (section === "clienti") {
    const page = await api.get("/v1/staff/customers", { query });
    return <div className="operation-stack">
      <DataTable columns={["Client", "E-mail", "Telefon", "Creat"]} rows={page.items.map((item) => ({
        key: item.id, cells: [<Link key="name" href={path + "/" + item.id}>{item.name}</Link>, item.email ?? "—", item.phone ?? "—", date(item.createdAt)],
      }))} />
      <Pagination resize base={path} state={{}} page={page} />
      <Action principal={principal} operation="customer" title="Adaugă client">
        <Field name="name" label="Nume" /><Field name="email" label="E-mail" type="email" optional />
        <Field name="phone" label="Telefon" type="tel" optional />
      </Action>
    </div>;
  }
  if (section === "producatori") {
    const page = await api.get("/v1/staff/manufacturers", { query });
    return <div className="operation-stack">
      <DataTable columns={["Producător", "UUID", "Publicare", "Detalii"]} rows={page.items.map((item) => ({
        key: item.id, cells: [item.name, <code key="id">{item.id}</code>, <Publication key="status" at={item.publishedAt} />,
          <details key="details"><summary>{item.slug}</summary><p>{item.description}</p>
            {!item.publishedAt && <Action principal={principal} operation="publishManufacturer" target={item.id} title="Publică producătorul" confirmation="Confirmi publicarea producătorului?" />}
          </details>],
      }))} />
      <Pagination resize base={path} state={{}} page={page} />
      <Action principal={principal} operation="manufacturer" title="Adaugă producător">
        <Field name="name" label="Denumire" max={120} /><TextField name="description" label="Descriere" optional />
      </Action>
    </div>;
  }
  if (section === "vehicule") {
    const page = await api.get("/v1/staff/vehicles", { query });
    return <div className="operation-stack">
      <DataTable columns={["Model", "Univers", "Publicare"]} rows={page.items.map((item) => ({
        key: item.id, cells: [<Link key="item" href={path + "/" + item.id}>{item.model}</Link>, item.universe, <Publication key="status" at={item.publishedAt} />],
      }))} />
      <Pagination resize base={path} state={{}} page={page} />
      <Action principal={principal} operation="vehicle" title="Adaugă model">
        <Field name="model" label="Model" />
        <Field name="manufacturerId" label="UUID producător" max={36} /><SelectField name="universe" label="Univers" options={universes} />
      </Action>
    </div>;
  }
}
