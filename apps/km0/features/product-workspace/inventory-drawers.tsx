"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { PaginationControls } from "../../components/pagination";
import Link from "next/link";
import { DataTable } from "../../components/management";
import { dateTime } from "../../lib/presentation";
import { VariantDialog } from "./variant-dialog";
import { Photo } from "./fields";
import { moveVariantStock, variantMovements } from "./inventory-actions";
import { optionLabel, variantImage, type Variant } from "./variant-data";
import { units, type InventoryData } from "./inventory-data";
import type { Product, Workspace } from "./types";

type Props = {
  product: Product;
  data: Workspace;
  inventory: InventoryData;
  variant: Variant;
  site: string;
  initialLocation?: string;
  close: () => void;
};

function Identity({ product, data, variant, site }: Props) {
  const image = variantImage(data, variant.attributes.colour);
  const option = [variant.attributes.size, variant.attributes.colour]
    .filter((value) => value !== undefined)
    .map(optionLabel)
    .join(" · ");
  return (
    <div className="inventory-identity">
      {image && <Photo src={image.src} site={site} alt={image.alt} />}
      <div>
        <strong>{product.name}</strong>
        <p>{option || variant.label}</p>
        <code>{variant.sku}</code>
      </div>
    </div>
  );
}

export function InventoryDetails(props: Props & { adjust?: (locationId?: string) => void; identifier?: ReactNode }) {
  const { inventory, variant, initialLocation, close, adjust } = props;
  const warehouses = inventory.locations.filter((location) => location.capabilities.includes("warehouse"));
  const [location, setLocation] = useState(initialLocation || warehouses[0]?.id || "");
  const [offset, setOffset] = useState(0);
  const [retry, reload] = useState(0);
  const [result, setResult] = useState<{ key: string; value: Awaited<ReturnType<typeof variantMovements>> }>();
  const key = [variant.id, location, offset, retry].join("/");
  const history = result?.key === key ? result.value : undefined;
  useEffect(() => {
    if (!location) return;
    let active = true;
    variantMovements(location, variant.id, offset)
      .then((value) => {
        if (active) setResult({ key, value });
      })
      .catch(() => {
        if (active) setResult({ key, value: { ok: false } });
      });
    return () => {
      active = false;
    };
  }, [key, location, offset, variant.id]);
  const balances = inventory.balances.filter((row) => row.variantId === variant.id);
  return (
    <VariantDialog title="Detalii stoc SKU" close={close}>
      <div className="inventory-drawer">
        <Identity {...props} />
        {props.identifier}
        <dl className="pim-facts">
          <div>
            <dt>Stoc fizic în locațiile autorizate</dt>
            <dd>{units(inventory.variants.find((v) => v.id === variant.id)?.physical)}</dd>
          </div>
          <div>
            <dt>Rezervat / disponibil comercial</dt>
            <dd>Date indisponibile</dd>
          </div>
        </dl>
        {adjust && warehouses.length > 0 && (
          <button type="button" className="pim-primary" onClick={() => adjust(location || undefined)}>
            Ajustează stocul
          </button>
        )}
        <section>
          <h3>Solduri pe depozite</h3>
          <DataTable
            columns={["Depozit", "Stoc fizic", "Ultima mișcare"]}
            emptyTitle="Stoc neconfigurat"
            emptyHint="SKU-ul nu are poziții de stoc în depozitele la care ai acces."
            rows={balances.map((row) => ({
              key: row.locationId,
              cells: [
                inventory.locations.find((item) => item.id === row.locationId)?.name ?? "—",
                units(row.quantity),
                row.lastUpdated ? dateTime(row.lastUpdated) : "—",
              ],
            }))}
          />
        </section>
        {variant.demoStockQuantity !== null && (
          <p>Import demonstrativ din magazin · {units(variant.demoStockQuantity)}</p>
        )}
        <section>
          <h3>Istoricul mișcărilor</h3>
          {warehouses.length ? (
            <>
              <label>
                Depozit
                <select
                  value={location}
                  onChange={(event) => {
                    setLocation(event.target.value);
                    setOffset(0);
                  }}
                >
                  {warehouses.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              {!history ? (
                <p role="status">Se încarcă mișcările…</p>
              ) : !history.ok ? (
                <>
                  <p role="alert">Mișcările nu au putut fi încărcate.</p>
                  <button onClick={() => reload(retry + 1)}>Reîncearcă</button>
                </>
              ) : (
                <>
                  <DataTable
                    columns={["Data", "Mișcare", "Stoc înainte / după", "Motiv", "Operator"]}
                    emptyTitle="Nicio mișcare"
                    emptyHint="Registrul nu are mișcări pentru acest SKU în depozitul selectat."
                    rows={history.items.map((move) => ({
                      key: move.id,
                      cells: [
                        dateTime(move.recordedAt),
                        (move.delta > 0 ? "+" : "") + move.delta,
                        move.physicalBefore + " → " + move.physicalAfter,
                        move.reason,
                        move.operator,
                      ],
                    }))}
                  />
                  <PaginationControls compact label="Paginare mișcări de stoc"
                    page={{ offset, limit: history.limit, count: history.items.length, hasMore: history.hasMore }}
                    onChange={(page) => setOffset(page.offset)} />
                  <footer className="inventory-nav">
                    <Link
                      href={
                        "/operatiuni/miscari?location=" + location + "&q=" + encodeURIComponent(variant.sku)
                      }
                    >
                      Registrul de mișcări
                    </Link>
                  </footer>
                </>
              )}
            </>
          ) : (
            <p>Nu ai acces la niciun depozit activ.</p>
          )}
        </section>
      </div>
    </VariantDialog>
  );
}

export function InventoryAdjustment(
  props: Props & { dirty: (dirty: boolean) => void; updated: (message?: string) => void },
) {
  const { inventory, variant, initialLocation, close, dirty, updated } = props;
  return <InventoryAdjustmentForm identity={<Identity {...props} />} variantId={variant.id}
    warehouses={inventory.locations.filter((location) => location.capabilities.includes("warehouse"))}
    balances={inventory.balances.filter((item) => item.variantId === variant.id)}
    initialLocation={initialLocation} close={close} dirty={dirty} updated={updated} />;
}

export function InventoryAdjustmentForm({ identity, variantId, warehouses, balances, initialLocation, close, dirty, updated }: {
  identity: ReactNode;
  variantId: string;
  warehouses: readonly { id: string; name: string; isDemo?: boolean }[];
  balances: readonly Pick<InventoryData["balances"][number], "locationId" | "quantity" | "lastMovementId">[];
  initialLocation?: string;
  close: () => void;
  dirty?: (dirty: boolean) => void;
  updated: (message?: string) => void;
}) {
  const [location, setLocation] = useState(initialLocation || warehouses[0]?.id || "");
  const [direction, setDirection] = useState("add");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState<{ expected: string | null }>();
  const [message, say] = useState("");
  const [pending, transition] = useTransition();
  const current = balances.find((item) => item.locationId === location);
  const amount = /^\d{1,10}$/.test(value) ? Number(value) : 0;
  const delta = direction === "add" ? amount : -amount;
  const proposed = (current?.quantity ?? 0) + delta;
  const valid =
    amount > 0 && amount <= 2147483647 && proposed >= 0 && proposed <= 2147483647 && reason.trim().length > 0;
  const changed = !!(value || reason);
  function invalidate() {
    setConfirmation(undefined);
    say("");
    dirty?.(true);
  }
  function dismiss() {
    if (!pending && (!changed || confirm("Renunți la mișcarea de stoc?"))) close();
  }
  return (
    <VariantDialog title="Ajustează stocul fizic" close={dismiss}>
      <div className="inventory-drawer">
        {identity}
        <form
          className="sku-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid || !location || pending) return;
            if (!confirmation) {
              setConfirmation({ expected: current?.lastMovementId ?? null });
              return;
            }
            transition(async () => {
              const result = await moveVariantStock(location, variantId, delta, reason, confirmation.expected);
              if (!result.ok) {
                say(result.message);
                setConfirmation(undefined);
                if ("conflict" in result && result.conflict) updated();
                return;
              }
              dirty?.(false);
              updated("Mișcarea a fost înregistrată. Sold nou " + units(result.physicalQuantity) + ".");
            });
          }}
        >
          <label>
            Depozit
            <select
              required
              value={location}
              disabled={pending}
              onChange={(event) => {
                setLocation(event.target.value);
                invalidate();
              }}
            >
              {warehouses.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.isDemo ? " · Demo" : ""}
                </option>
              ))}
            </select>
          </label>
          <p>
            {current
              ? "Stoc fizic curent · " + units(current.quantity)
              : "Stoc neconfigurat. O intrare va crea poziția pentru acest SKU."}
          </p>
          <div className="pim-grid">
            <label>
              Tipul mișcării
              <select
                value={direction}
                disabled={pending}
                onChange={(event) => {
                  setDirection(event.target.value);
                  invalidate();
                }}
              >
                <option value="add">Intrare</option>
                <option value="subtract">Ieșire</option>
              </select>
            </label>
            <label>
              Cantitate
              <input
                inputMode="numeric"
                type="number"
                min={1}
                max={2147483647}
                required
                value={value}
                disabled={pending}
                onChange={(event) => {
                  setValue(event.target.value);
                  invalidate();
                }}
              />
            </label>
          </div>
          <label>
            Motivul ajustării
            <textarea
              required
              maxLength={120}
              rows={2}
              value={reason}
              disabled={pending}
              onChange={(event) => {
                setReason(event.target.value);
                invalidate();
              }}
            />
          </label>
          {amount > 0 && (
            <p>
              {proposed < 0
                ? "Cantitatea de scăzut depășește soldul fizic."
                : proposed > 2147483647
                  ? "Soldul propus depășește limita registrului."
                  : "Sold fizic propus · " + units(proposed)}
            </p>
          )}
          {confirmation && (
            <p role="status">
              Verifică depozitul, cantitatea și motivul. Confirmarea înregistrează mișcarea în istoric.
            </p>
          )}
          {message && (
            <div className="pim-save-feedback" data-kind="error" role="alert">
              {message}
            </div>
          )}
          <footer className="sku-footer">
            <button type="button" disabled={pending} onClick={dismiss}>
              Anulează
            </button>
            <button className="pim-primary" disabled={!valid || !location || pending}>
              {pending ? "Se înregistrează…" : confirmation ? "Confirmă mișcarea" : "Verifică ajustarea"}
            </button>
          </footer>
        </form>
      </div>
    </VariantDialog>
  );
}
