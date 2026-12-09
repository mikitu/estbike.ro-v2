"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Palette, Pencil, Plus, Ruler, Tags } from "lucide-react";
import { Photo } from "./fields";
import { saveSection } from "./actions";
import { updateColourComponents } from "./colour-actions";
import { catalogueFilterColours } from "./variant-actions";
import { VariantDialog } from "./variant-dialog";
import { dimensionName, optionLabel, sizeParts, type Dimension, type Value } from "./variant-data";
import type { Product, Workspace } from "./types";

const swatchColors: Record<string, string> = {
  negru: "#282826",
  alb: "#fbfaf6",
  portocaliu: "#ed7523",
  albastru: "#235d9d",
  rosu: "#b73431",
  verde: "#507a4d",
  gri: "#898982",
  galben: "#e8bd38",
  roz: "#d8799b",
  maro: "#805941",
  mov: "#805688",
  argintiu: "#a9abb0",
  bej: "#d8c3a3",
};

export function Swatch({ colours }: { colours: string[] }) {
  const paints = colours.map(
    (colour) =>
      swatchColors[
        colour
          .toLowerCase()
          .normalize("NFD")
          .replace(/\p{Diacritic}/gu, "")
      ] ?? "#dddcd5",
  );
  return (
    <span className="sku-swatch" aria-hidden="true">
      {paints.length ? (
        paints.map((paint, index) => <i key={index} style={{ backgroundColor: paint }} />)
      ) : (
        <i />
      )}
    </span>
  );
}

export function VariantOptions({
  product,
  data,
  dimensions,
  site,
  canEdit,
  canCreate,
  onCreate,
  onEdit,
}: {
  product: Product;
  data: Workspace;
  dimensions: Dimension[];
  site: string;
  canEdit: boolean;
  canCreate: boolean;
  onCreate: (key: string) => void;
  onEdit: (key: "size" | "colour", value: string) => void;
}) {
  const ordered = ["size", "colour"]
    .flatMap((key) => {
      const item = dimensions.find((d) => d.key === key);
      return item ? [item] : canCreate ? [{ key, values: [] }] : [];
    })
    .concat(dimensions.filter((item) => item.key !== "size" && item.key !== "colour"));
  return (
    <section className="pim-card sku-options">
      <header>
        <h2>Opțiuni produs</h2>
      </header>
      {!ordered.length && <p>Produs fără opțiuni de variantă.</p>}
      {ordered.map((item) => {
        const key = item.key;
        const Icon = key === "size" ? Ruler : key === "colour" ? Palette : Tags;
        return (
          <section key={key} className="sku-option-group">
            <h3>
              <Icon size={17} />
              {key === "size" ? "Mărimi" : key === "colour" ? "Culori" : dimensionName(key)}{" "}
              <small>{item.values.length}</small>
            </h3>
            {key === "colour" ? (
              <div className="sku-color-list">
                {item.values.map((value) => {
                  const colour = String(value);
                  const components = product.filterFacts.colourComponents[colour] ?? [];
                  const photo = data.media.find((image) => image.colours.includes(colour));
                  return (
                    <div key={colour} className="sku-color-row">
                      {photo && <Photo src={photo.src} site={site} />}
                      <Swatch colours={colour.split("/").map((part) => part.trim())} />
                      <div>
                        <strong>{colour}</strong>
                        {components.length > 0 && <small>Filtre: {components.join(", ")}</small>}
                      </div>
                      <button
                        type="button"
                        aria-label={"Opțiuni pentru " + colour}
                        onClick={() => onEdit("colour", colour)}
                      >
                        <Pencil size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="sku-option-chips">
                {item.values.map((value: Value) => {
                  const size = sizeParts(value);
                  return key === "size" && typeof value === "string" ? (
                    <button
                      key={value}
                      type="button"
                      className="sku-size-chip"
                      onClick={() => onEdit("size", value)}
                      aria-label={(canEdit ? "Editează mărimea " : "Vezi mărimea ") + value}
                    >
                      <strong>{size.name}</strong>
                      {size.detail && <small>{size.detail}</small>}
                      {canEdit && <Pencil size={12} />}
                    </button>
                  ) : (
                    <span key={String(value)} className="status">
                      {optionLabel(value)}
                    </span>
                  );
                })}
              </div>
            )}
            {canCreate &&
              (key === "size" ||
                key === "colour" ||
                !item.values.some((value) => typeof value === "boolean")) && (
                <button type="button" className="sku-add-option" onClick={() => onCreate(key)}>
                  <Plus size={16} />
                  {key === "size" ? "Adaugă mărime" : key === "colour" ? "Adaugă culoare" : "Adaugă valoare"}
                </button>
              )}
          </section>
        );
      })}
    </section>
  );
}

export function EditVariantOption({
  product,
  data,
  site,
  option,
  can,
  close,
  saved,
  dirty,
}: {
  product: Product;
  data: Workspace;
  site: string;
  option: { key: "size" | "colour"; value: string };
  can: boolean;
  close: () => void;
  saved: (message: string) => void;
  dirty: (value: boolean) => void;
}) {
  const { key, value } = option;
  const isColour = key === "colour";
  const [name, setName] = useState(value);
  const [extra, setExtra] = useState("");
  const [catalogue, setCatalogue] = useState<string[]>([]);
  const components = product.filterFacts.colourComponents[value] ?? [];
  const [selected, setSelected] = useState(components);
  const [mode, begin] = useState<"name" | "filter" | null>(null);
  const [message, setMessage] = useState("");
  const [pending, transition] = useTransition();
  const choices = [
    ...new Set([...Object.values(product.filterFacts.colourComponents).flat(), ...catalogue, ...selected]),
  ].sort((a, b) => a.localeCompare(b, "ro"));
  const count = product.variants.filter((variant) => variant.attributes[key] === value).length;
  const media = data.media.filter((image) => image.colours.includes(value));
  useEffect(() => {
    if (!isColour || !can) return;
    let active = true;
    catalogueFilterColours()
      .then((results) => {
        if (active) setCatalogue(results);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isColour, can]);
  function dismiss() {
    if (!pending && (!mode || confirm("Renunți la modificările opțiunii?"))) close();
  }
  function change(kind: "name" | "filter") {
    begin(kind);
    dirty(true);
    setMessage("");
  }
  function addColour() {
    const colour = extra.trim().replace(/\s+/g, " ");
    if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .’'-]*$/u.test(colour)) {
      setMessage("Introdu o singură culoare.");
      return;
    }
    const existing = choices.find((item) => item.localeCompare(colour, "ro", { sensitivity: "accent" }) === 0);
    setSelected([...new Set([...selected, existing ?? colour])]);
    setExtra("");
    change("filter");
  }
  return (
    <VariantDialog title={isColour ? "Opțiune culoare" : "Opțiune mărime"} close={dismiss}>
      <div className="sku-form">
        <div className="sku-option-intro">
          {isColour && <Swatch colours={value.split("/").map((part) => part.trim())} />}
          <strong>{value}</strong>
          <small>
            {count} {count === 1 ? "variantă folosește această opțiune" : "variante folosesc această opțiune"}
          </small>
        </div>
        {isColour && media.length > 0 && (
          <div className="sku-detail-media">
            {media.map((image) => (
              <Photo key={image.src} src={image.src} site={site} alt={image.alt} />
            ))}
          </div>
        )}
        {isColour && <Link href={"?tab=media"}>Gestionează fotografiile în Imagini și media</Link>}
        {can && (
          <form
            className="sku-form"
            onSubmit={(event) => {
              event.preventDefault();
              transition(async () => {
                const result = await saveSection(product.id, {
                  section: "variantOption",
                  expectedVersion: product.version,
                  key,
                  from: value,
                  to: name,
                });
                if (!result.ok) {
                  setMessage(result.message);
                  return;
                }
                saved("Denumirea opțiunii a fost actualizată.");
              });
            }}
          >
            <label>
              {isColour ? "Denumire comercială" : "Mărime și interval"}
              <input
                required
                disabled={pending || mode === "filter"}
                maxLength={120}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  change("name");
                }}
              />
            </label>
            <p>Redenumirea actualizează valoarea pentru {count} SKU-uri existente.</p>
            <button className="pim-primary" disabled={pending || mode !== "name" || name.trim() === value}>
              Salvează denumirea
            </button>
          </form>
        )}
        {isColour && (
          <form
            className="sku-form"
            onSubmit={(event) => {
              event.preventDefault();
              transition(async () => {
                const result = await updateColourComponents(product.id, product.version, value, selected);
                if (!result.ok) {
                  setMessage(result.message);
                  return;
                }
                saved("Culorile pentru filtrare au fost salvate.");
              });
            }}
          >
            <fieldset disabled={!can || pending || mode === "name"}>
              <legend>Culori pentru filtrare</legend>
              <div className="sku-filter-choices">
                {choices.map((colour) => (
                  <label className="pim-check" key={colour}>
                    <input
                      type="checkbox"
                      checked={selected.includes(colour)}
                      onChange={(event) => {
                        setSelected(
                          event.target.checked
                            ? [...selected, colour]
                            : selected.filter((item) => item !== colour),
                        );
                        change("filter");
                      }}
                    />
                    {colour}
                  </label>
                ))}
              </div>
              {can && (
                <>
                  <label>
                    Culoare suplimentară
                    <input
                      value={extra}
                      maxLength={80}
                      onChange={(event) => {
                        setExtra(event.target.value);
                        change("filter");
                      }}
                    />
                  </label>
                  <button type="button" disabled={!extra.trim() || selected.length >= 16} onClick={addColour}>
                    Adaugă la selecție
                  </button>
                </>
              )}
            </fieldset>
            {can && (
              <button
                className="pim-primary"
                disabled={
                  pending || mode !== "filter" || !selected.length || selected.length > 16 || !!extra.trim()
                }
              >
                Salvează culorile
              </button>
            )}
          </form>
        )}
        {message && (
          <p role="alert" className="pim-save-feedback" data-kind="error">
            {message}
          </p>
        )}
        {count > 0 && (
          <p>Opțiunea este folosită de SKU-uri existente. Eliminarea necesită retragerea lor din catalog.</p>
        )}
      </div>
    </VariantDialog>
  );
}
