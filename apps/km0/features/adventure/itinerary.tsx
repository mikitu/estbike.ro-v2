"use client";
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
type Option = { id: string; title: string };
function picker(label: string, options: Option[], value: string | undefined, change: (id?: string) => void) {
  return (
    <label>
      {label}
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
export function Itinerary({ record }: { record: AdventureRecord }) {
  const d = record.details as Details;
  const [days, setDays] = useState<Day[]>(d.itinerary ?? []);
  const photos = record.media
    .filter((m) => m.role === "gallery" && !m.detached && m.rights === "cleared")
    .map((m) => ({ id: m.id, title: m.caption ?? m.alt ?? m.reference ?? m.id }));
  const [featured, setFeatured] = useState(d.featuredMediaId);
  const [kit, setKit] = useState(d.kitMediaId);
  return (
    <div className="adventure-stack">
      <input type="hidden" name="itinerary" value={JSON.stringify(days)} />
      <input type="hidden" name="featuredMediaId" value={featured ?? ""} />
      <input type="hidden" name="kitMediaId" value={kit ?? ""} />
      <div className="adventure-fields">
        {picker("Imagine principală în descriere", photos, featured, setFeatured)}
        {picker("Imagine echipament", photos, kit, setKit)}
      </div>
      {days.map((day, i) => {
        const update = (patch: Partial<Day>) => setDays(days.map((row, j) => (i === j ? { ...row, ...patch } : row)));
        const stages = day.stages ?? [];
        return (
          <section key={i} className="summary-card">
            <h3>Ziua {i + 1}</h3>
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
                      type={numeric ? "number" : key === "evidence" ? "url" : "text"}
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
                <textarea value={day.description} onChange={(e) => update({ description: e.target.value })} />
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
                          value={stage[key] ?? ""}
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
          </section>
        );
      })}
      <button className="km0-action" type="button" onClick={() => setDays([...days, { title: "", description: "" }])}>
        Adaugă zi
      </button>
    </div>
  );
}
