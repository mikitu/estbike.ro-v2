import { ArrowUpRight } from "lucide-react";
import { IconAction } from "../components/actions";
import { DataTable } from "../components/management";
import { Register, searchParams, type RegisterQuery } from "../components/register";
import { dateTime } from "../lib/presentation";
import type { Km0Api } from "../lib/staff-api";
import { intakeStates, serviceName } from "./workshop/model";

export async function DigitalActivity({ api, path, query }: { api: Km0Api; path: string; query: RegisterQuery }) {
  const page = await api.get("/v1/staff/workshop/intake", { query: { ...searchParams(query), source: "website" } });

  return <Register path={path} query={query} page={page}
    hint="Solicitări de service primite din formularul site-ului."
    search="Caută după referință, client sau vehicul">
    <DataTable columns={["Solicitare", "Vehicul", "Primită la", "Stare", "Acțiuni"]}
      emptyTitle={query.q ? "Nicio solicitare pentru căutarea curentă" : "Nicio solicitare primită de pe site"}
      rows={page.items.map(item => ({
        key: item.id,
        cells: [
          <div key="identity">{serviceName(item.category)}<small>{item.reference}</small></div>,
          [item.manufacturer, item.model].filter(Boolean).join(" ") || "—",
          dateTime(item.createdAt),
          intakeStates[item.state],
          <IconAction key="open" href={"/operatiuni/service/" + item.id} label={`Deschide solicitarea ${item.reference}`}>
            <ArrowUpRight aria-hidden="true" size={16} />
          </IconAction>,
        ],
      }))} />
  </Register>;
}
