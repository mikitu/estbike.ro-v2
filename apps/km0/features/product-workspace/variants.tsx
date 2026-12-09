"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutGrid, List, Layers3, Palette, Package, Plus, Ruler, Check, MoreHorizontal } from "lucide-react";
import { Photo } from "./fields";
import { VariantOptions, EditVariantOption, Swatch } from "./variant-options";
import { VariantDetails } from "./variant-details";
import { CreateVariants, type CreateStart } from "./variant-create";
import {
  dimensionName,
  optionLabel,
  sizeParts,
  variantImage,
  variantPrice,
  type Dimension,
  type Variant,
} from "./variant-data";
import type { Principal } from "../../lib/access";
import { money, type Product, type Workspace } from "./types";
import "./variants.css";

type Modal =
  | { kind: "create"; start: CreateStart }
  | { kind: "details"; variant: Variant }
  | { kind: "option"; key: "size" | "colour"; value: string };

export function Variants({
  p,
  principal,
  initial,
  data,
  site,
  mark,
  saved,
}: {
  p: Product;
  principal: Principal;
  initial?: string;
  data: Workspace;
  site: string;
  mark: (dirty: boolean) => void;
  saved: (message: string) => void;
}) {
  const dimensions =
    p.filterFacts.variantDimensions ??
    [
      { key: "size", values: p.filterFacts.sizes },
      { key: "colour", values: p.filterFacts.colours },
    ].filter((item) => item.values.length);
  const size = dimensions.find((d) => d.key === "size");
  const colour = dimensions.find((d) => d.key === "colour");
  const canEdit = principal.permissions.includes("products.manage");
  const canCreate = canEdit && !p.publishedAt;
  const canPrice = principal.permissions.includes("pricing.read");
  const canStock =
    principal.permissions.includes("inventory.read") && principal.permissions.includes("locations.read");
  const supportsMatrix =
    dimensions.length === 2 &&
    p.variants.every((v) =>
      dimensions.every((d) => v.attributes[d.key] !== undefined && v.attributes[d.key] !== ""),
    );
  const [mode, setMode] = useState<"matrix" | "list">(supportsMatrix ? "matrix" : "list");
  const initialVariant = p.variants.find((v) => v.id === initial);
  const [modal, setModal] = useState<Modal | null>(
    initialVariant
      ? { kind: "details", variant: initialVariant }
      : initial === "new" && canCreate
        ? { kind: "create", start: { mode: "menu" } }
        : null,
  );
  const [query, search] = useState("");
  const [filter, setFilter] = useState<Record<string, number>>({});
  const cols = size ?? dimensions[0];
  const rows = colour && colour !== cols ? colour : dimensions.find((d) => d !== cols);
  const combinations = supportsMatrix ? cols.values.length * (rows?.values.length ?? 0) : 0;
  const configured = supportsMatrix
    ? new Set(p.variants.map((v) => JSON.stringify([v.attributes[cols.key], v.attributes[rows!.key]]))).size
    : 0;
  const summary = [
    {
      title: "Dimensiuni de variantă",
      count: dimensions.length,
      description: dimensions.map((d) => dimensionName(d.key)).join(", "),
      Icon: Layers3,
    },
    ...(size
      ? [
          {
            title: "Mărimi",
            count: size.values.length,
            description: size.values.map((v) => sizeParts(v).name).join(", "),
            Icon: Ruler,
          },
        ]
      : []),
    ...(colour
      ? [{ title: "Combinații de culori", count: colour.values.length, description: "", Icon: Palette }]
      : []),
    { title: "SKU existente", count: p.variants.length, description: "", Icon: Package },
    ...(supportsMatrix
      ? [
          {
            title: "Combinații configurate",
            count: configured + " / " + combinations,
            description: "",
            Icon: Check,
          },
        ]
      : []),
  ];
  const results = p.variants.filter((v) => {
    const matchesFilter = dimensions.every(
      (d) => (filter[d.key] ?? -1) < 0 || v.attributes[d.key] === d.values[filter[d.key]],
    );
    const text = [v.label, v.sku, ...Object.values(v.attributes)].join(" ").toLocaleLowerCase("ro");
    return matchesFilter && text.includes(query.trim().toLocaleLowerCase("ro"));
  });
  const show = (variant: Variant) => setModal({ kind: "details", variant });
  const add = (start: CreateStart) => setModal({ kind: "create", start });
  const close = () => {
    mark(false);
    setModal(null);
  };
  const done = (message: string) => {
    close();
    saved(message);
  };

  return (
    <div className="sku-workspace">
      <div className="sku-summary" aria-label="Rezumat variante">
        {summary.map(({ title, count, description, Icon }) => (
          <div className="sku-stat" key={title}>
            <Icon size={20} />
            <div>
              <strong>{count}</strong>
              <span>{title}</span>
              {description && <small>{description}</small>}
            </div>
          </div>
        ))}
      </div>
      <div className="sku-layout">
        <VariantOptions
          product={p}
          data={data}
          site={site}
          dimensions={dimensions}
          canEdit={canEdit}
          canCreate={canCreate}
          onCreate={(dimension) => add({ mode: "option", dimension })}
          onEdit={(key, value) => setModal({ kind: "option", key, value })}
        />
        <section className="pim-card sku-configurations">
          <header>
            <h2>{mode === "matrix" ? "Matrice variante" : "Listă variante"}</h2>
            {supportsMatrix && (
              <div className="pim-switch" aria-label="Afișare variante">
                <button aria-pressed={mode === "matrix"} onClick={() => setMode("matrix")}>
                  <LayoutGrid size={15} /> Matrice
                </button>
                <button aria-pressed={mode === "list"} onClick={() => setMode("list")}>
                  <List size={15} /> Listă
                </button>
              </div>
            )}
          </header>
          {mode === "matrix" && supportsMatrix && rows ? (
            <VariantMatrix
              product={p}
              cols={cols}
              rows={rows}
              canCreate={canCreate}
              show={show}
              add={(values) => add({ mode: "combination", values })}
            />
          ) : (
            <>
              {p.variants.length > 0 && (
                <div className="sku-list-tools">
                  <label>
                    Caută variantă
                    <input
                      type="search"
                      value={query}
                      placeholder="Nume sau SKU"
                      onChange={(event) => search(event.target.value)}
                    />
                  </label>
                  {dimensions.map((d) => (
                    <label key={d.key}>
                      {dimensionName(d.key)}
                      <select
                        value={filter[d.key] ?? -1}
                        onChange={(event) => setFilter({ ...filter, [d.key]: Number(event.target.value) })}
                      >
                        <option value={-1}>Toate</option>
                        {d.values.map((value, index) => (
                          <option key={index} value={index}>
                            {optionLabel(value)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )}
              <div className="pim-scroll">
                {results.length ? (
                  <table className="sku-list">
                    <thead>
                      <tr>
                        <th>Variantă</th>
                        <th>SKU</th>
                        {dimensions.map((d) => (
                          <th key={d.key}>{dimensionName(d.key)}</th>
                        ))}
                        {canPrice && <th>Preț RON</th>}
                        {canStock && <th>Stoc fizic</th>}
                        <th scope="col">
                          <span className="sku-sr-only">Acțiuni</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((v) => {
                        const image = variantImage(data, v.attributes.colour),
                          balances = data.stock.filter((row) => row.sku === v.sku);
                        return (
                          <tr key={v.id}>
                            <td>
                              <button className="sku-row-name" type="button" onClick={() => show(v)}>
                                {image && <Photo src={image.src} site={site} />}
                                <span>{v.label}</span>
                              </button>
                            </td>
                            <td>
                              <code>{v.sku}</code>
                            </td>
                            {dimensions.map((d) => (
                              <td key={d.key}>{optionLabel(v.attributes[d.key])}</td>
                            ))}
                            {canPrice && <td>{money(variantPrice(data, p, v).amount)}</td>}
                            {canStock && (
                              <td>
                                {balances.length ? balances.reduce((sum, row) => sum + row.quantity, 0) : "—"}
                              </td>
                            )}
                            <td>
                              <details className="sku-row-menu">
                                <summary aria-label={"Acțiuni pentru " + v.sku}>
                                  <MoreHorizontal size={17} />
                                </summary>
                                <div className="pim-menu">
                                  <button onClick={() => show(v)}>Detalii variantă</button>
                                  {canPrice && (
                                    <Link href={"/operatiuni/preturi?variant=" + v.id}>Prețuri</Link>
                                  )}
                                  {canStock && (
                                    <Link href={"/operatiuni/stocuri?q=" + encodeURIComponent(v.sku)}>
                                      Stoc
                                    </Link>
                                  )}
                                </div>
                              </details>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <p>
                    {p.variants.length
                      ? "Nicio variantă corespunde filtrelor."
                      : "Produsul nu are încă variante."}
                  </p>
                )}
              </div>
            </>
          )}
          <footer className="sku-configuration-footer">
            {supportsMatrix ? (
              <p>
                {configured} din {combinations} combinații configurate
              </p>
            ) : (
              <p>
                {results.length} din {p.variants.length} variante
              </p>
            )}
            {canCreate ? (
              <button className="pim-primary" onClick={() => add({ mode: "menu" })}>
                <Plus size={16} /> Adaugă variante
              </button>
            ) : (
              canEdit && <small>Adăugarea de variante este disponibilă în ciornă.</small>
            )}
          </footer>
        </section>
      </div>
      {modal?.kind === "create" && (
        <CreateVariants
          product={p}
          dimensions={dimensions}
          start={modal.start}
          close={close}
          saved={done}
          dirty={mark}
        />
      )}
      {modal?.kind === "details" && (
        <VariantDetails
          product={p}
          data={data}
          variant={modal.variant}
          dimensions={dimensions}
          site={site}
          permissions={principal.permissions}
          close={close}
          saved={done}
          dirty={mark}
        />
      )}
      {modal?.kind === "option" && (
        <EditVariantOption
          product={p}
          data={data}
          site={site}
          option={modal}
          can={canEdit}
          close={close}
          saved={done}
          dirty={mark}
        />
      )}
    </div>
  );
}

function VariantMatrix({
  product,
  cols,
  rows,
  canCreate,
  show,
  add,
}: {
  product: Product;
  cols: Dimension;
  rows: Dimension;
  canCreate: boolean;
  show: (v: Variant) => void;
  add: (values: Variant["attributes"]) => void;
}) {
  return (
    <div className="pim-scroll">
      <table className="sku-matrix">
        <thead>
          <tr>
            <th scope="col">
              {dimensionName(rows.key)} / {dimensionName(cols.key)}
            </th>
            {cols.values.map((value) => {
              const size = cols.key === "size" ? sizeParts(value) : { name: optionLabel(value) };
              return (
                <th scope="col" key={String(value)}>
                  {size.name}
                  {"detail" in size && size.detail && <small>{size.detail}</small>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.values.map((row) => (
            <tr key={String(row)}>
              <th scope="row">
                <span className="sku-matrix-label">
                  {rows.key === "colour" && (
                    <Swatch
                      colours={String(row)
                        .split("/")
                        .map((v) => v.trim())}
                    />
                  )}
                  {optionLabel(row)}
                </span>
              </th>
              {cols.values.map((col) => {
                const matching = product.variants.filter(
                  (v) => v.attributes[cols.key] === col && v.attributes[rows.key] === row,
                );
                return (
                  <td key={String(col)}>
                    {matching.length ? (
                      matching.map((v) => (
                        <button
                          className="sku-cell"
                          type="button"
                          key={v.id}
                          aria-label={"Deschide varianta " + v.sku}
                          title={v.sku}
                          onClick={() => show(v)}
                        >
                          {v.sku}
                        </button>
                      ))
                    ) : canCreate ? (
                      <button
                        className="sku-cell sku-cell-missing"
                        aria-label={"Adaugă " + optionLabel(col) + " / " + optionLabel(row)}
                        onClick={() => add({ [cols.key]: col, [rows.key]: row })}
                      >
                        <Plus size={15} /> Lipsă
                      </button>
                    ) : (
                      <span className="sku-cell sku-cell-missing">Lipsă</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
