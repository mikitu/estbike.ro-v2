"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Plus, SlidersHorizontal, SquarePlus } from "lucide-react";
import { VariantDialog } from "./variant-dialog";
import { createVariants } from "./variant-actions";
import {
  dimensionName,
  optionLabel,
  optionSignature,
  type Dimension,
  type Options,
  type Value,
} from "./variant-data";
import type { Product } from "./types";

export type CreateStart = {
  mode: "menu" | "option" | "combination" | "manual";
  dimension?: string;
  values?: Options;
};
type Candidate = { key: string; options: Options; exists: boolean };
const limit = 50;

export function CreateVariants({
  product,
  dimensions,
  start,
  close,
  saved,
  dirty,
}: {
  product: Product;
  dimensions: Dimension[];
  start: CreateStart;
  close: () => void;
  saved: (message: string) => void;
  dirty: (value: boolean) => void;
}) {
  const [mode, setMode] = useState(start.mode);
  const [dimension, setDimension] = useState(
    start.dimension ??
      dimensions.find((item) => !item.values.some((value) => typeof value === "boolean"))?.key ??
      "size",
  );
  const [option, setOption] = useState("");
  const [values, setValues] = useState<Options>(start.values ?? {});
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, transition] = useTransition();
  const [changed, setChanged] = useState(false);
  const editableDimensions = [
    ...dimensions,
    ...["size", "colour"]
      .filter((key) => !dimensions.some((item) => item.key === key))
      .map((key) => ({ key, values: [] })),
  ];
  const definition = editableDimensions.find((item) => item.key === dimension);
  const text = option.trim();
  const newValue: Value | undefined = text
    ? typeof definition?.values[0] === "number"
      ? Number.isFinite(Number(text))
        ? Number(text)
        : undefined
      : text
    : undefined;
  const optionExists = definition?.values.some(
    (value) =>
      optionSignature([{ key: dimension, values: [] }], { [dimension]: value }) ===
      optionSignature([{ key: dimension, values: [] }], { [dimension]: newValue ?? "" }),
  );
  const combinationKeys =
    mode === "option" && !dimensions.some((item) => item.key === dimension)
      ? [...dimensions, { key: dimension, values: [] }]
      : dimensions;
  const other = dimensions.filter((item) => item.key !== dimension);
  const tooMany = other.reduce((total, item) => total * item.values.length, 1) > limit;
  const expanded =
    mode === "option" && newValue !== undefined && !optionExists && !tooMany
      ? other
          .reduce<
            Options[]
          >((rows, item) => rows.flatMap((row) => item.values.map((value) => ({ ...row, [item.key]: value }))), [{}])
          .map((row) => ({ ...row, [dimension]: newValue }))
      : [];
  const existing = new Set(
    product.variants.map((variant) => optionSignature(combinationKeys, variant.attributes)),
  );
  const proposals = (
    mode === "option"
      ? expanded
      : mode === "manual" ||
          (mode === "combination" &&
            dimensions.length &&
            dimensions.every((item) => values[item.key] !== undefined))
        ? [values]
        : []
  ).map<Candidate>((options) => {
    const ordered = Object.fromEntries(
      combinationKeys
        .filter((item) => options[item.key] !== undefined)
        .map((item) => [item.key, options[item.key]]),
    );
    const key = optionSignature(combinationKeys, ordered);
    return { key, options: ordered, exists: existing.has(key) };
  });
  const toCreate = proposals.filter(
    (candidate) => !candidate.exists && (mode === "manual" || selected.includes(candidate.key)),
  );

  function change() {
    setChanged(true);
    dirty(true);
    setError("");
  }
  function changeOptions() {
    change();
    setSelected([]);
    setCodes({});
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!toCreate.length || pending) return;
    const variants = toCreate.map((row) => ({ sku: codes[row.key]?.trim() ?? "", attributes: row.options }));
    if (variants.some((row) => !/^[a-z0-9_.-]{1,100}$/i.test(row.sku))) {
      setError("Completează câte un cod SKU valid pentru fiecare variantă selectată.");
      return;
    }
    if (new Set(variants.map((row) => row.sku.toUpperCase())).size !== variants.length) {
      setError("Fiecare variantă selectată trebuie să aibă un cod SKU diferit.");
      return;
    }
    setError("");
    transition(async () => {
      const result = await createVariants(product.id, product.version, variants);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      saved(
        variants.length === 1 ? "Varianta a fost creată." : "Au fost create " + variants.length + " variante.",
      );
    });
  }
  const dismiss = () => {
    if (!pending && (!changed || confirm("Renunți la variantele pregătite?"))) close();
  };
  return (
    <VariantDialog title="Adaugă variante" close={dismiss}>
      {mode === "menu" ? (
        <div className="sku-create-menu">
          <button onClick={() => setMode("option")}>
            <Plus size={19} />
            <span>
              <strong>Adaugă o valoare nouă</strong>
              <small>Adaugă o mărime, o culoare sau altă opțiune și alege combinațiile.</small>
            </span>
          </button>
          {dimensions.length > 0 && (
            <button onClick={() => setMode("combination")}>
              <SquarePlus size={19} />
              <span>
                <strong>Completează o combinație</strong>
                <small>Alege valori dintre opțiunile produsului.</small>
              </span>
            </button>
          )}
          <button onClick={() => setMode("manual")}>
            <SlidersHorizontal size={19} />
            <span>
              <strong>Adaugă o variantă manual</strong>
              <small>Pentru un cod specific furnizorului sau un produs simplu.</small>
            </span>
          </button>
        </div>
      ) : (
        <form className="sku-form" onSubmit={submit}>
          {start.mode === "menu" && (
            <button
              className="sku-back"
              type="button"
              disabled={pending}
              onClick={() => {
                setMode("menu");
                setSelected([]);
                setCodes({});
                setValues({});
                setOption("");
                setError("");
              }}
            >
              Înapoi la metode
            </button>
          )}
          {mode === "option" ? (
            <>
              <h3>Valoare nouă</h3>
              <div className="pim-grid">
                <label>
                  Opțiune
                  <select
                    value={dimension}
                    disabled={pending}
                    onChange={(event) => {
                      setDimension(event.target.value);
                      setOption("");
                      changeOptions();
                    }}
                  >
                    {editableDimensions
                      .filter((item) => !item.values.some((value) => typeof value === "boolean"))
                      .map((item) => (
                        <option key={item.key} value={item.key}>
                          {dimensionName(item.key)}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Valoare nouă
                  <input
                    value={option}
                    maxLength={120}
                    disabled={pending}
                    onChange={(event) => {
                      setOption(event.target.value);
                      changeOptions();
                    }}
                  />
                </label>
              </div>
              {optionExists && (
                <p role="status">Valoarea există deja. O poți folosi într-o combinație lipsă.</p>
              )}
              {tooMany && (
                <p role="status">
                  Peste {limit} combinații posibile. Folosește fluxul manual pentru o variantă individuală.
                </p>
              )}
            </>
          ) : (
            <>
              <h3>{mode === "manual" ? "Configurație manuală" : "Combinație din opțiunile existente"}</h3>
              <div className="pim-grid">
                {dimensions.map((item) => (
                  <label key={item.key}>
                    {dimensionName(item.key)}
                    {mode === "manual" && item.values.every((value) => typeof value === "string") ? (
                      <input
                        value={optionLabel(values[item.key] ?? "")}
                        disabled={pending}
                        maxLength={120}
                        onChange={(event) => {
                          setValues({ ...values, [item.key]: event.target.value });
                          changeOptions();
                        }}
                      />
                    ) : (
                      <select
                        disabled={pending}
                        value={item.values.findIndex((value) => value === values[item.key])}
                        onChange={(event) => {
                          const next = { ...values },
                            index = Number(event.target.value);
                          if (index < 0) delete next[item.key];
                          else next[item.key] = item.values[index];
                          setValues(next);
                          changeOptions();
                        }}
                      >
                        <option value={-1}>Alege</option>
                        {item.values.map((value, index) => (
                          <option key={index} value={index}>
                            {optionLabel(value)}
                          </option>
                        ))}
                      </select>
                    )}
                  </label>
                ))}
              </div>
            </>
          )}
          {proposals.length > 0 && (
            <section className="sku-proposals">
              <h3>
                Previzualizare <small>{toCreate.length} de creat</small>
              </h3>
              <p>Introdu codurile SKU pentru variantele pe care vrei să le creezi.</p>
              {proposals.map((candidate) => {
                const include = mode === "manual" || selected.includes(candidate.key);
                const variantName = [product.name, ...Object.values(candidate.options).map(optionLabel)].join(
                  " — ",
                );
                return (
                  <div className="sku-proposal" key={candidate.key}>
                    {mode !== "manual" && (
                      <label className="pim-check">
                        <input
                          type="checkbox"
                          disabled={candidate.exists || pending}
                          checked={include}
                          onChange={(event) => {
                            setSelected(
                              event.target.checked
                                ? [...selected, candidate.key]
                                : selected.filter((key) => key !== candidate.key),
                            );
                            change();
                          }}
                        />
                        <strong>{variantName}</strong>
                      </label>
                    )}
                    {mode === "manual" && <strong>{variantName}</strong>}
                    {candidate.exists ? (
                      <small>Combinație existentă</small>
                    ) : (
                      include && (
                        <label>
                          Cod SKU
                          <input
                            required
                            maxLength={100}
                            pattern="[A-Za-z0-9_.\\-]+"
                            autoComplete="off"
                            disabled={pending}
                            value={codes[candidate.key] ?? ""}
                            onChange={(event) => {
                              setCodes({ ...codes, [candidate.key]: event.target.value });
                              change();
                            }}
                          />
                        </label>
                      )
                    )}
                  </div>
                );
              })}
            </section>
          )}
          {error && (
            <p className="pim-save-feedback" data-kind="error" role="alert">
              {error}
            </p>
          )}
          <footer className="sku-footer">
            <button type="button" disabled={pending} onClick={dismiss}>
              Anulează
            </button>
            <button className="pim-primary" disabled={pending || !toCreate.length}>
              {pending ? "Se creează…" : "Creează variantele selectate"}
            </button>
          </footer>
        </form>
      )}
    </VariantDialog>
  );
}
