"use client";
import { DashboardThumbnail } from "../../components/dashboard-thumbnail";
import { useState } from "react";
import type { AdventureRecord, AdventureWrite } from "./config";

type Details = Extract<AdventureWrite, { kind: "experience" }>["details"];
type Day = NonNullable<Details["itinerary"]>[number];
function controls<T>(items: T[], index: number, update: (rows: T[]) => void, label: string) {
  function move(offset: number) {
    const copy = [...items];
    copy.splice(index + offset, 0, ...copy.splice(index, 1));
    update(copy);
  }
  return (
    <div className="adventure-actions">
      <button className="km0-action" type="button" disabled={!index} onClick={() => move(-1)}>
        Mută mai sus
      </button>
      <button className="km0-action" type="button" disabled={index === items.length - 1} onClick={() => move(1)}>
        Mută mai jos
      </button>
      <button
        className="km0-action"
        type="button"
        onClick={() => {
          if (confirm("Elimini " + label + " din program?")) update(items.filter((_, i) => i !== index));
        }}
      >
        Elimină {label}
      </button>
    </div>
  );
}
type Option = { id: string; title: string; photo?:string };
function picker(label: string, options: Option[], value: string | undefined, change: (id?: string) => void) {
  return (
    <label>
      {label}
      {options.some(o=>o.photo)&&<DashboardThumbnail src={options.find(o=>o.id===value)?.photo}/>}
      <select value={value ?? ""} onChange={(e) => change(e.target.value || undefined)}>
        <option value="">Fără asociere</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.title}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Itinerary({ record, images={} }: { record: AdventureRecord; images?:Record<string,string> }) {
  const d = record.details as Details;
  const [days, setDays] = useState<Day[]>(d.itinerary ?? []);
  const photos = record.media
    .filter((m) => m.role === "gallery" && !m.detached && m.rights === "cleared")
    .map((m) => ({ id: m.id, photo:images[m.id],title: m.caption ?? m.alt ?? m.provenance }));
  const [featured, setFeatured] = useState(d.featuredMediaId);
  const [kit, setKit] = useState(d.kitMediaId);
  return (
    <div className="adventure-stack editor-timeline" onClick={e=>{
      if((e.target as Element).closest("button[type=button]"))e.currentTarget.dispatchEvent(new Event("input",{bubbles:true}));
    }}>
      <input type="hidden" name="itinerary" value={JSON.stringify(days)} />
      <input type="hidden" name="featuredMediaId" value={featured ?? ""} />
      <input type="hidden" name="kitMediaId" value={kit ?? ""} />
      <div className="adventure-fields editor-card">
        {picker("Imagine principală în descriere", photos, featured, setFeatured)}
        {picker("Imagine echipament", photos, kit, setKit)}
      </div>
      {!days.length&&<p>Nu există zile în program. Pentru un atelier poți folosi doar programul din Condiții de participare.</p>}
      {days.map((day, i) => {
        const update = (patch: Partial<Day>) => setDays(days.map((row, j) => (i === j ? { ...row, ...patch } : row)));
        const stages = day.stages ?? [];
        return (
          <details key={i} className="editor-card editor-day" open={i===0}>
            <summary><span>{i+1}</span>{day.title||"Zi nouă"}</summary>
            {controls(days, i, setDays, "ziua")}
            <div className="adventure-fields">
              {(
                [
                  ["title", "Titlu"],
                  ["start", "Plecare"],
                  ["finish", "Sosire"],
                  ["accommodation", "Cazare"],
                  ["evidence", "Sursă măsurători (HTTPS)"],
                  ["durationMinutes", "Durată (min)"],
                  ["distanceMeters", "Distanță (m)"],
                  ["elevationGainMeters", "Urcare (m)"],
                ] as const
              ).map(([key, label]) => {
                const numeric = key.endsWith("Meters") || key === "durationMinutes";
                return (
                  <label key={key}>
                    {label}
                    <input
                      required={key==="title"||(key==="evidence"&&[day.distanceMeters,day.durationMinutes,day.elevationGainMeters].some(n=>n!==undefined))} type={numeric ? "number" : key === "evidence" ? "url" : "text"}
                      value={day[key] ?? ""}
                      onChange={(e) =>
                        update({
                          [key]: e.target.value ? (numeric ? Number(e.target.value) : e.target.value) : undefined,
                        })
                      }
                    />
                  </label>
                );
              })}
              {picker("Fotografie", photos, day.mediaId, (mediaId) => update({ mediaId }))}
              <label>
                Descriere
                <textarea required value={day.description} onChange={(e) => update({ description: e.target.value })} />
              </label>
              <label>
                Pregătire
                <textarea
                  value={day.preparation ?? ""}
                  onChange={(e) => update({ preparation: e.target.value || undefined })}
                />
              </label>
            </div>
            {stages.map((stage, j) => {
              const edit = (patch: Partial<typeof stage>) =>
                update({ stages: stages.map((row, k) => (j === k ? { ...row, ...patch } : row)) });
              return (
                <fieldset key={j}>
                  <legend>Etapa {j + 1}</legend>
                  <div className="adventure-fields">
                    {(
                      [
                        ["title", "Titlu"],
                        ["activity", "Activitate"],
                        ["transport", "Transport"],
                        ["description", "Opriri și repere"],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key}>
                        {label}
                        <input
                          required={key==="title"} value={stage[key] ?? ""}
                          onChange={(e) => edit({ [key]: e.target.value || undefined })}
                        />
                      </label>
                    ))}
                    {picker(
                      "Destinație",
                      record.links.filter((l) => l.role === "destination"),
                      stage.destinationId,
                      (destinationId) => edit({ destinationId }),
                    )}
                    {picker(
                      "Traseu",
                      record.links.filter((l) => l.role === "route"),
                      stage.routeId,
                      (routeId) => edit({ routeId }),
                    )}
                  </div>
                  {controls(stages, j, (stages) => update({ stages }), "etapa")}
                </fieldset>
              );
            })}
            <button className="km0-action" type="button" onClick={() => update({ stages: [...stages, { title: "" }] })}>
              Adaugă etapă
            </button>
          </details>
        );
      })}
      <button className="km0-action" type="button" onClick={() => setDays([...days, { title: "", description: "" }])}>
        Adaugă zi
      </button>
    </div>
  );
}
