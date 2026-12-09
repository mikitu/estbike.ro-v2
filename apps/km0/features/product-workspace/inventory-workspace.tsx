"use client";

import { PaginationControls } from "../../components/pagination";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Boxes,
  Check,
  CircleHelp,
  ClipboardList,
  Ellipsis,
  MapPin,
  RefreshCw,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { DataTable } from "../../components/management";
import { Photo } from "./fields";
import { optionLabel, variantImage, type Variant } from "./variant-data";
import { InventoryAdjustment, InventoryDetails } from "./inventory-drawers";
import { capabilities, units, type InventoryData } from "./inventory-data";
import type { Principal } from "../../lib/access";
import type { Product, Workspace } from "./types";
import "./inventory-workspace.css";

type Modal = { variant: Variant; panel: "details" | "adjust"; location?: string };

export function InventoryWorkspace({
  product,
  data,
  site,
  principal,
  mark,
}: {
  product: Product;
  data: Workspace;
  site: string;
  principal: Principal;
  mark: (dirty: boolean) => void;
}) {
  if (!principal.permissions.includes("inventory.read") || !principal.permissions.includes("locations.read")) {
    return (
      <section className="pim-card">
        <h2>Acces restricționat la stocuri</h2>
        <p>Contul tău nu poate consulta stocul și locațiile.</p>
      </section>
    );
  }
  if (!data.inventory)
    return (
      <section className="pim-card">
        <h2>Date de stoc indisponibile</h2>
        <p>Reîncarcă fișa pentru a verifica disponibilitatea API-ului.</p>
      </section>
    );
  return (
    <InventoryManager
      product={product}
      data={data}
      inventory={data.inventory}
      site={site}
      principal={principal}
      mark={mark}
    />
  );
}

function InventoryManager({
  product,
  data,
  inventory,
  site,
  principal,
  mark,
}: {
  product: Product;
  data: Workspace;
  inventory: InventoryData;
  site: string;
  principal: Principal;
  mark: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [refreshing, refresh] = useTransition();
  const [modal, setModal] = useState<Modal>();
  const [message, say] = useState("");
  const [query, search] = useState("");
  const [status, setStatus] = useState("");
  const [size, setSize] = useState("");
  const [colour, setColour] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(4);
  const warehouses = inventory.locations.filter((location) => location.capabilities.includes("warehouse"));
  const location = warehouses.find((item) => item.id === params.get("locatie"))?.id ?? "";
  const bySku = location
    ? new Map(
        inventory.balances
          .filter((row) => row.locationId === location)
          .map((row) => [row.variantId, String(row.quantity)]),
      )
    : new Map(inventory.variants.map((row) => [row.id, row.physical]));
  const summary = [
    {
      title: "Stoc fizic total",
      value: inventory.physical === null ? "Stoc neconfigurat" : units(inventory.physical),
      text: "În depozitele autorizate",
      Icon: Boxes,
    },
    { title: "Rezervări", value: "—", text: "Date indisponibile", Icon: ShoppingCart },
    { title: "Disponibil", value: "—", text: "Disponibil comercial nedeterminat", Icon: Check },
    { title: "Stoc furnizori", value: "—", text: "Fără oferte asociate în API", Icon: Truck },
    { title: "SmartBill", value: "Neconfigurat", text: "Sincronizare indisponibilă", Icon: RefreshCw },
  ];
  const term = query.trim().toLocaleLowerCase("ro");
  const filtered = product.variants.filter((variant) => {
    const balance = bySku.get(variant.id),
      value = [variant.label, variant.sku, variant.attributes.size, variant.attributes.colour]
        .join(" ")
        .toLocaleLowerCase("ro");
    return (
      value.includes(term) &&
      (!size || variant.attributes.size === size) &&
      (!colour || variant.attributes.colour === colour) &&
      (!status ||
        (status === "unknown"
          ? balance === undefined
          : status === "zero"
            ? balance === "0"
            : balance !== undefined && balance !== "0"))
    );
  });
  const pages = Math.max(1, Math.ceil(filtered.length / limit)),
    current = Math.min(page, pages);
  const offset = (current - 1) * limit;
  const visible = filtered.slice(offset, offset + limit);
  const canAdjust = principal.permissions.includes("inventory.adjust") && warehouses.length > 0;
  const locationsWithStock = inventory.locations.filter((item) => item.physical !== null);
  const total = BigInt(inventory.physical ?? "0");
  const segmentColours = ["#73836d", "#b19876", "#a78574", "#8d9c91"];
  const close = () => {
    mark(false);
    setModal(undefined);
  };
  const change = () => {
    say("");
    refresh(() => router.refresh());
  };

  return (
    <div className="inventory-workspace">
      <div className="inventory-summary" aria-label="Rezumat stoc">
        {summary.map(({ title, value, text, Icon }) => (
          <div className="inventory-stat" key={title}>
            <span className="inventory-icon">
              <Icon size={21} aria-hidden="true" />
            </span>
            <div>
              <span>{title}</span>
              <strong>{value}</strong>
              <small>{text}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="inventory-pair">
        <section className="pim-card inventory-distribution">
          <header>
            <div>
              <h2>Stoc produs — toate variantele</h2>
              <p>Distribuția stocului fizic înregistrat.</p>
            </div>
          </header>
          {inventory.physical === null || total === 0n ? (
            <div className="inventory-empty">
              <Boxes size={23} />
              <strong>{inventory.physical === null ? "Stoc neconfigurat" : "Sold fizic zero"}</strong>
              <p>
                {inventory.physical === null
                  ? "Nu există solduri în depozitele la care ai acces."
                  : "Soldurile înregistrate însumează zero unități."}
              </p>
            </div>
          ) : (
            <>
              <div className="inventory-bar" aria-label="Distribuția pe depozite">
                {locationsWithStock.map((item, i) => {
                  const share = Number((BigInt(item.physical ?? "0") * 1000n) / total) / 10;
                  return (
                    BigInt(item.physical ?? "0") > 0n && (
                      <span
                        key={item.id}
                        title={item.name + " · " + units(item.physical)}
                        style={{
                          flexGrow: Math.max(0.1, share),
                          backgroundColor: segmentColours[i % segmentColours.length],
                        }}
                      />
                    )
                  );
                })}
              </div>
              <ul className="inventory-distribution-list">
                {locationsWithStock.map((item, i) => (
                  <li key={item.id}>
                    <i style={{ backgroundColor: segmentColours[i % segmentColours.length] }} />
                    <span>
                      {item.name}
                      {item.isDemo && <small> · Demo</small>}
                    </span>
                    <strong>{units(item.physical)}</strong>
                    <small>
                      {(Number((BigInt(item.physical ?? "0") * 1000n) / total) / 10).toLocaleString("ro-RO")}%
                    </small>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="inventory-note">
            Rezervările, stocul blocat și disponibilul comercial nu sunt furnizate de API.
          </p>
          {product.isDemo && product.demoStockQuantity !== null && (
            <p className="inventory-note">
              <span className="demo-tag">Import demo</span> {units(product.demoStockQuantity)} în datele
              magazinului
            </p>
          )}
        </section>
        <section className="pim-card inventory-locations">
          <header>
            <div>
              <h2>
                <MapPin size={18} /> Stoc pe locații
              </h2>
              <p>Soldurile fizice pe locațiile accesibile.</p>
            </div>
            <Link className="pim-button" href="/operatiuni/locatii">
              Gestionează locațiile
            </Link>
          </header>
          <DataTable
            columns={["Locație", "Stoc fizic", "Rezervat", "Disponibil"]}
            emptyTitle="Nicio locație accesibilă"
            emptyHint="Solicită acces la o locație pentru a consulta soldurile."
            rows={[
              ...inventory.locations.map((item) => ({
                key: item.id,
                cells: [
                  <span key="name">
                    {item.name}
                    {item.isDemo && <small>Demo</small>}
                    <small>
                      {item.capabilities.length
                        ? item.capabilities.map((value) => capabilities[value] ?? value).join(" · ")
                        : "Funcție de stoc neconfigurată"}
                    </small>
                  </span>,
                  units(item.physical),
                  "—",
                  "—",
                ],
              })),
              ...(inventory.physical !== null
                ? [{ key: "total", cells: ["Total", units(inventory.physical), "—", "—"] }]
                : []),
            ]}
          />
        </section>
      </div>
      <section className="pim-card inventory-table-panel">
        <header>
          <div>
            <h2>
              <ClipboardList size={18} /> Stoc pe variante <small>{product.variants.length}</small>
            </h2>
            <p>Solduri fizice și mișcări pe SKU.</p>
          </div>
          <div className="inventory-tools">
            <label>
              <span className="inventory-sr-only">Caută SKU, mărime sau culoare</span>
              <input
                type="search"
                value={query}
                placeholder="Caută SKU, mărime sau culoare"
                onChange={(event) => {
                  search(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label>
              <span className="inventory-sr-only">Depozit</span>
              <select
                value={location}
                onChange={(event) => {
                  const url = new URL(window.location.href);
                  if (event.target.value) url.searchParams.set("locatie", event.target.value);
                  else url.searchParams.delete("locatie");
                  window.history.replaceState(null, "", url);
                  setPage(1);
                }}
              >
                <option value="">Toate depozitele</option>
                {warehouses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="inventory-sr-only">Stare stoc fizic</span>
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Toate variantele</option>
                <option value="positive">Sold fizic pozitiv</option>
                <option value="zero">Sold zero</option>
                <option value="unknown">Stoc neconfigurat</option>
              </select>
            </label>
            <button disabled={refreshing} onClick={change}>
              <RefreshCw size={15} /> {refreshing ? "Se reîncarcă…" : "Reîncarcă datele"}
            </button>
          </div>
        </header>
        <details className="inventory-filters">
          <summary>Filtre de variantă</summary>
          <div className="inventory-tools">
            {product.filterFacts.sizes.length > 0 && (
              <label>
                Mărime
                <select
                  value={size}
                  onChange={(event) => {
                    setSize(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Toate</option>
                  {product.filterFacts.sizes.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            )}
            {product.filterFacts.colours.length > 0 && (
              <label>
                Culoare
                <select
                  value={colour}
                  onChange={(event) => {
                    setColour(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Toate</option>
                  {product.filterFacts.colours.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </details>
        {message && (
          <p role="status" className="pim-save-feedback">
            {message}
          </p>
        )}
        <DataTable
          columns={["SKU", "Variantă", "Stoc fizic", "Rezervat", "Disponibil", "Status", "Acțiuni"]}
          emptyTitle="Nicio variantă în selecție"
          emptyHint="Modifică filtrele pentru a vedea variantele produsului."
          rows={visible.map((variant) => {
            const physical = bySku.get(variant.id);
            const option = [variant.attributes.size, variant.attributes.colour]
              .filter((value) => value !== undefined)
              .map(optionLabel)
              .join(" · ");
            const image = variantImage(data, variant.attributes.colour);
            return {
              key: variant.id,
              cells: [
                <button
                  key="sku"
                  type="button"
                  className="inventory-row-sku"
                  onClick={() => setModal({ variant, panel: "details", location })}
                >
                  {image && <Photo src={image.src} site={site} />}
                  <code>{variant.sku}</code>
                </button>,
                option || variant.label,
                units(physical),
                "—",
                "—",
                <span
                  key="status"
                  className="inventory-status"
                  data-tone={physical === undefined ? "unknown" : physical === "0" ? "empty" : "recorded"}
                >
                  {physical === undefined
                    ? "Stoc neconfigurat"
                    : physical === "0"
                      ? "Sold fizic zero"
                      : "Sold înregistrat"}
                </span>,
                <button
                  key="actions"
                  type="button"
                  aria-label={"Acțiuni de stoc pentru " + variant.sku}
                  onClick={() => setModal({ variant, panel: "details", location })}
                >
                  <Ellipsis size={16} />
                </button>,
              ],
            };
          })}
        />
        <PaginationControls label="Paginarea stocurilor" sizes={[4, 8, 16]}
          page={{ pageNumber: current, limit, count: visible.length, total: filtered.length }}
          onChange={({ pageNumber, limit }) => { setLimit(limit); setPage(pageNumber); }} />
      </section>
      <div className="inventory-pair">
        <section className="pim-card">
          <header>
            <div>
              <h2>
                <Truck size={18} /> Stoc furnizori
              </h2>
              <p>Disponibilitate raportată separat de stocul intern.</p>
            </div>
            {principal.permissions.includes("suppliers.manage") && (
              <Link className="pim-button" href="/operatiuni/furnizori">
                Gestionează furnizorii
              </Link>
            )}
          </header>
          <div className="inventory-empty">
            <CircleHelp size={23} />
            <strong>Date de furnizor indisponibile</strong>
            <p>Importurile de furnizor nu au asocieri de stoc cu SKU-urile produsului.</p>
          </div>
        </section>
        <section className="pim-card">
          <header>
            <div>
              <h2>
                <RefreshCw size={18} /> Integrare SmartBill
              </h2>
              <p>Sincronizare, mapări și reconciliere.</p>
            </div>
            <span className="status">Neconfigurată</span>
          </header>
          <div className="inventory-empty">
            <RefreshCw size={23} />
            <strong>Integrarea SmartBill nu este configurată</strong>
            <p>
              Conectarea depinde de stabilirea sursei autorizate pentru stoc și de maparea SKU-urilor și
              locațiilor.
            </p>
          </div>
        </section>
      </div>
      {modal?.panel === "details" && (
        <InventoryDetails
          product={product}
          data={data}
          inventory={inventory}
          variant={modal.variant}
          site={site}
          initialLocation={modal.location}
          close={close}
          adjust={
            canAdjust
              ? (target) => {
                  say("");
                  setModal({ ...modal, location: target, panel: "adjust" });
                }
              : undefined
          }
        />
      )}
      {modal?.panel === "adjust" && (
        <InventoryAdjustment
          product={product}
          data={data}
          inventory={inventory}
          variant={modal.variant}
          site={site}
          initialLocation={modal.location}
          close={close}
          dirty={mark}
          updated={(text) => {
            if (text) {
              say(text);
              close();
            }
            refresh(() => router.refresh());
          }}
        />
      )}
    </div>
  );
}
