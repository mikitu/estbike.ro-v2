"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Photo } from "./fields";
import { VariantDialog } from "./variant-dialog";
import { editVariantOptions } from "./variant-actions";
import {
  dimensionName,
  optionLabel,
  variantImage,
  variantPrice,
  type Dimension,
  type Variant,
} from "./variant-data";
import { money, type Product, type Workspace } from "./types";

export function VariantDetails({
  product,
  data,
  variant,
  dimensions,
  site,
  permissions,
  close,
  saved,
  dirty,
}: {
  product: Product;
  data: Workspace;
  variant: Variant;
  dimensions: Dimension[];
  site: string;
  permissions: readonly string[];
  close: () => void;
  saved: (message: string) => void;
  dirty: (value: boolean) => void;
}) {
  const image = variantImage(data, variant.attributes.colour);
  const price = variantPrice(data, product, variant);
  const canPrice = permissions.includes("pricing.read");
  const canStock = permissions.includes("inventory.read") && permissions.includes("locations.read");
  const canEdit =
    permissions.includes("products.manage") &&
    dimensions.some((item) => item.key === "size" || item.key === "colour");
  const stock = data.stock.filter((row) => row.sku === variant.sku);
  const [editing, edit] = useState(false);
  const [message, setMessage] = useState("");
  const [changed, setChanged] = useState(false);
  const [pending, transition] = useTransition();
  const supported = dimensions.filter((item) => item.key === "size" || item.key === "colour");
  const facts = Object.entries(variant.attributes).filter(([key]) => key !== "image");
  const dismiss = () => {
    if (!pending && (!changed || confirm("Renunți la modificările variantei?"))) close();
  };
  return (
    <VariantDialog title="Detalii variantă" close={dismiss}>
      <div className="sku-form">
        <div className="sku-detail-identity">
          {image && <Photo src={image.src} site={site} alt={image.alt} />}
          <div>
            <h3>{variant.label}</h3>
            <code>{variant.sku}</code>
          </div>
        </div>
        {facts.length > 0 && (
          <dl className="pim-facts">
            {facts.map(([key, value]) => (
              <div key={key}>
                <dt>{dimensionName(key)}</dt>
                <dd>{optionLabel(value)}</dd>
              </div>
            ))}
          </dl>
        )}
        {canEdit && !editing && (
          <button type="button" onClick={() => edit(true)}>
            Editează opțiunile variantei
          </button>
        )}
        {editing && (
          <form
            className="sku-form"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const value = (key: string) =>
                form.has(key)
                  ? String(form.get(key) || "") || null
                  : typeof variant.attributes[key] === "string"
                    ? variant.attributes[key]
                    : null;
              transition(async () => {
                const result = await editVariantOptions(
                  product.id,
                  variant.id,
                  product.version,
                  value("size"),
                  value("colour"),
                );
                if (!result.ok) {
                  setMessage(result.message);
                  return;
                }
                saved("Opțiunile SKU au fost salvate.");
              });
            }}
            onChange={() => {
              setChanged(true);
              dirty(true);
              setMessage("");
            }}
          >
            {supported.map((item) => (
              <label key={item.key}>
                {dimensionName(item.key)}
                <select
                  defaultValue={String(variant.attributes[item.key] ?? "")}
                  disabled={pending}
                  name={item.key}
                >
                  <option value="">Fără selecție</option>
                  {item.values.map((value) => (
                    <option key={String(value)} value={String(value)}>
                      {optionLabel(value)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {message && (
              <p className="pim-save-feedback" data-kind="error" role="alert">
                {message}
              </p>
            )}
            <footer className="sku-footer">
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  edit(false);
                  dirty(false);
                  setChanged(false);
                  setMessage("");
                }}
              >
                Anulează
              </button>
              <button className="pim-primary" disabled={pending || !changed}>
                {pending ? "Se salvează…" : "Salvează opțiunile"}
              </button>
            </footer>
          </form>
        )}
        {canPrice && (
          <section className="sku-detail-block">
            <h3>Preț</h3>
            <strong>{money(price.amount)}</strong>
            <p>{price.source}</p>
            <Link href={"/operatiuni/preturi?variant=" + variant.id}>Vezi prețuri și istoric</Link>
          </section>
        )}
        {canStock && (
          <section className="sku-detail-block">
            <h3>Stoc fizic</h3>
            {stock.length ? (
              <ul>
                {stock.map((row) => (
                  <li key={row.location}>
                    {row.location} · {row.quantity} buc.
                  </li>
                ))}
              </ul>
            ) : (
              <p>Fără sold fizic în locațiile tale.</p>
            )}
            {variant.demoStockQuantity !== null && (
              <p>Stoc importat · {variant.demoStockQuantity} buc. · Demo</p>
            )}
            <Link href={"/operatiuni/stocuri?q=" + encodeURIComponent(variant.sku)}>
              Vezi stocurile pe depozit
            </Link>
          </section>
        )}
        {image && <Link href="?tab=media">Vezi imaginile și asocierile de culoare</Link>}
      </div>
    </VariantDialog>
  );
}
