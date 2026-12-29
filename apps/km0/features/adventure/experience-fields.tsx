"use client";
import { useState } from "react";
import type { operations } from "../../../../packages/contracts/api";
import type { AdventureRecord } from "./config";
import { universeLabels } from "./config";
import type { ExperienceDetails } from "./experience-write";
import { EditorCard } from "../../components/entity-editor";
import { Field, TextField } from "../../components/operations";
import { Repeatable } from "./destination-fields";

type Disciplines = operations["adventureDisciplines"]["responses"][200]["content"]["application/json"];
export function Taxonomy({
  options,
  selected = [],
  disciplines = [],
}: {
  options: Disciplines;
  selected?: AdventureRecord["universes"];
  disciplines?: AdventureRecord["disciplines"];
}) {
  const [active, setActive] = useState(selected);
  return (
    <>
      <fieldset className="studio-options">
        <legend>Universuri *</legend>
        {(Object.keys(universeLabels) as (keyof typeof universeLabels)[]).map((id) => (
          <label key={id}>
            <input
              type="checkbox"
              name="universe"
              value={id}
              checked={active.includes(id)}
              onChange={(e) => setActive(e.target.checked ? [...active, id] : active.filter((x) => x !== id))}
            />
            {universeLabels[id]}
          </label>
        ))}
      </fieldset>
      {!active.length && <p>Alege cel puțin un univers.</p>}
      {active.map((id) => {
        const choices = [
          ...new Set([...options, ...disciplines].filter((d) => d.universe === id).map((d) => d.discipline)),
        ];
        return (
          <fieldset className="studio-options" key={id}>
            <legend>Discipline · {universeLabels[id]}</legend>
            {choices.map((d) => (
              <label key={d}>
                <input
                  type="checkbox"
                  name="discipline"
                  value={JSON.stringify({ universe: id, discipline: d })}
                  defaultChecked={disciplines.some((x) => x.universe === id && x.discipline === d)}
                />
                {d}
              </label>
            ))}
            {!choices.length && <p>Nicio disciplină în catalogul acestui univers.</p>}
          </fieldset>
        );
      })}
    </>
  );
}

export function Points({ items, editable }: { items: ExperienceDetails["points"]; editable: boolean }) {
  return (
    <Repeatable
      prefix="point"
      title="Repere geografice"
      add="Adaugă reper"
      items={items ?? []}
      editable={editable}
      max={100}
    >
      {(item, name) => (
        <>
          <Field name={name + "-name"} label="Denumire" value={item?.name} />
          <label>
            Latitudine
            <input
              type="number"
              min="-90"
              max="90"
              step="any"
              name={name + "-latitude"}
              defaultValue={item?.position?.latitude}
            />
          </label>
          <label>
            Longitudine
            <input
              type="number"
              min="-180"
              max="180"
              step="any"
              name={name + "-longitude"}
              defaultValue={item?.position?.longitude}
            />
          </label>
          <TextField name={name + "-description"} label="Descriere" optional max={12000} value={item?.description} />
        </>
      )}
    </Repeatable>
  );
}

const sections = {
  introduction: "Introducere",
  highlights: "Repere",
  expectations: "Ce vei face",
  practical: "Informații practice",
  safety: "Informații de siguranță",
  equipment: "Echipament recomandat",
  faq: "Întrebări frecvente",
  related: "Conținut asociat",
};
type Block = AdventureRecord["blocks"][number];
export function Story({
  blocks,
  cover,
  title,
  base,
}: {
  blocks: Block[];
  cover: React.ReactNode;
  title: string;
  base: string;
}) {
  const [rows, setRows] = useState<Block[]>(() => [
    ...blocks,
    ...(Object.keys(sections) as Block["type"][])
      .filter((type) => !blocks.some((b) => b.type === type))
      .map((type) => ({ type, heading: sections[type], text: "" })),
  ]);
  const [selected, select] = useState(0);
  const current = rows[selected];
  return (
    <div className="editor-split">
      <input type="hidden" name="blocks" value={JSON.stringify(rows.filter((b) => b.text.trim()))} />
      <div className="editor-stack">
        {rows.map((row, i) => {
          const update = (patch: Partial<Block>) => setRows(rows.map((x, j) => (i === j ? { ...x, ...patch } : x)));
          const lines = row.text.split("\n");
          return (
            <details className="editor-card" key={i} open={i < 2} onFocus={() => select(i)}>
              <summary>{sections[row.type]}</summary>
              <label>
                {row.type === "faq" ? "Întrebare" : "Titlul secțiunii"}
                <input
                  value={row.heading ?? ""}
                  maxLength={200}
                  onChange={(e) => update({ heading: e.target.value || undefined })}
                />
              </label>
              {["highlights", "equipment", "expectations"].includes(row.type) ? (
                <>
                  {lines.map((line, j) => (
                    <div className="editor-line" key={j}>
                      <label>
                        {sections[row.type]} · {j + 1}
                        <input
                          value={line}
                          onChange={(e) =>
                            update({ text: lines.map((v, k) => (k === j ? e.target.value : v)).join("\n") })
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="km0-action"
                        aria-label={"Elimină rândul " + (j + 1)}
                        onClick={(e) => {
                          update({ text: lines.filter((_, k) => j !== k).join("\n") });
                          e.currentTarget.dispatchEvent(new Event("input", { bubbles: true }));
                        }}
                      >
                        −
                      </button>
                    </div>
                  ))}
                  <button type="button" className="km0-action" onClick={() => update({ text: row.text + "\n" })}>
                    Adaugă rând
                  </button>
                </>
              ) : (
                <label>
                  {row.type === "faq" ? "Răspuns" : "Text"}
                  <textarea
                    rows={6}
                    maxLength={12000}
                    value={row.text}
                    onChange={(e) => update({ text: e.target.value })}
                  />
                </label>
              )}
              {row.type === "faq" && (
                <button
                  className="km0-action"
                  type="button"
                  onClick={() => setRows([...rows, { type: "faq", text: "" }])}
                >
                  Adaugă întrebare
                </button>
              )}
              {row.type === "related" && <a href={base + "?tab=asocieri"}>Editează legăturile din Asocieri</a>}
            </details>
          );
        })}
      </div>
      <aside>
        <EditorCard title="Previzualizare text">
          {cover}
          <h3>{title}</h3>
          <h4>{current.heading}</h4>
          {current.text.split("\n").map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          <a href={base + "?tab=previzualizare"}>Pagina salvată în WEB</a>
        </EditorCard>
      </aside>
    </div>
  );
}

export function Seo({ record }: { record: AdventureRecord }) {
  const [title, setTitle] = useState(record.seoTitle ?? "");
  const [desc, setDesc] = useState(record.seoDescription ?? "");
  const url = "https://estbike.ro/adventure-hub/experiente/" + record.slug;
  return (
    <EditorCard title="Afișare în căutări">
      <label>
        Titlu SEO · {title.length} / 200
        <input name="seoTitle" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label>
        Descriere SEO · {desc.length} / 200
        <textarea
          name="seoDescription"
          rows={4}
          maxLength={200}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
      </label>
      <h3>Exemplu de rezultat</h3>
      <small>{url}</small>
      <h3 className="seo-title">{title || record.title}</h3>
      <p>{desc || record.summary}</p>
    </EditorCard>
  );
}

export function NumberRange({ duration = false, low, high }: { duration?: boolean; low?: number; high?: number }) {
  const [min, setMin] = useState(low?.toString() ?? "");
  const [max, setMax] = useState(high?.toString() ?? "");
  const error =
    min && max && Number(min) > Number(max)
      ? "Maximul trebuie să fie cel puțin egal cu minimul."
      : duration && Boolean(min) !== Boolean(max)
        ? "Completează ambele limite ale duratei."
        : "";
  return (
    <>
      <label>
        {duration ? "Durată minimă estimată (min)" : "Participanți · minim"}
        <input
          type="number"
          name={duration ? "planningDurationMin" : "minimumParticipants"}
          min={1}
          max={10000000}
          value={min}
          required={duration && !!max}
          onChange={(e) => setMin(e.target.value)}
        />
      </label>
      <label>
        {duration ? "Durată maximă estimată (min)" : "Participanți · maxim"}
        <input
          type="number"
          name={duration ? "planningDurationMax" : "maximumParticipants"}
          min={Math.max(1, Number(min))}
          max={10000000}
          value={max}
          required={duration && !!min}
          onChange={(e) => setMax(e.target.value)}
        />
        {error && <span role="alert">{error}</span>}
      </label>
    </>
  );
}
