"use client";

import { PaginationControls } from "../../components/pagination";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChartNoAxesCombined,
  Check,
  CircleAlert,
  Ellipsis,
  Layers3,
  Percent,
  Pencil,
  RotateCcw,
  Tag,
} from "lucide-react";
import { Photo } from "./fields";
import { VariantDialog } from "./variant-dialog";
import { PricingDrawer } from "./pricing-drawer";
import { recordVariantPrice } from "./pricing-actions";
import {
  decimalPrice,
  parsePrice,
  priceLabel,
  priceSource,
  pricingDate,
  type Currency,
  type PriceRow,
  type PricingData,
} from "./pricing-data";
import { optionLabel, variantImage, type Variant } from "./variant-data";
import type { Product, Workspace } from "./types";
import type { Principal } from "../../lib/access";
import "./pricing-workspace.css";

type Draft = { skuId: string; amount: string; reference: string; expected: string | null };
type Feedback = { text: string; state: "success" | "error"; conflict?: boolean };

export function PricingWorkspace({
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
  if (!principal.permissions.includes("pricing.read")) {
    return (
      <section className="pim-card">
        <h2>Acces restricționat la prețuri</h2>
        <p>Contul tău nu poate consulta registrul de prețuri.</p>
      </section>
    );
  }
  if (!data.pricing)
    return (
      <section className="pim-card">
        <h2>Datele de preț sunt indisponibile</h2>
        <p>Reîncarcă fișa pentru a verifica disponibilitatea API-ului.</p>
      </section>
    );
  return (
    <PriceManager
      product={product}
      data={data}
      pricing={data.pricing}
      site={site}
      principal={principal}
      mark={mark}
    />
  );
}

function PriceManager({
  product,
  data,
  pricing,
  site,
  principal,
  mark,
}: {
  product: Product;
  data: Workspace;
  pricing: PricingData;
  site: string;
  principal: Principal;
  mark: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const [currency, setCurrency] = useState<Currency>(pricing.base?.currency ?? "RON");
  const [draft, setDraft] = useState<Draft>();
  const [feedback, notify] = useState<Feedback>();
  const [pending, transition] = useTransition();
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState<Variant>();
  const [review, setReview] = useState(false);
  const [query, search] = useState("");
  const [size, setSize] = useState("");
  const [colour, setColour] = useState("");
  const [source, setSource] = useState("");
  const [pageSize, setPageSize] = useState(6);
  const [page, setPage] = useState(1);
  const editTarget = useRef<HTMLInputElement>(null);
  const canEdit = principal.permissions.includes("pricing.manage");
  const canCost = principal.permissions.includes("pricing.cost.read");
  const byVariant = new Map(
    pricing.rows.filter((row) => row.currency === currency).map((row) => [row.variantId, row]),
  );
  const base = pricing.base;
  const compared = base
    ? pricing.rows.filter((row) => row.currency === base.currency && row.differenceMinor !== null)
    : [];
  const different = compared.filter((row) => row.differenceMinor !== "0").length;
  const latest = pricing.rows.find((row) => row.recordedAt);
  const references = [...byVariant.values()].filter((row) => row.referenceMinor !== null).length;
  const searchTerm = query.trim().toLocaleLowerCase("ro");
  const variants = product.variants.filter((variant) => {
    const matchesText = [variant.sku, variant.label, variant.attributes.size, variant.attributes.colour]
      .join(" ")
      .toLocaleLowerCase("ro")
      .includes(searchTerm);
    const price = byVariant.get(variant.id);
    return (
      matchesText &&
      (!size || variant.attributes.size === size) &&
      (!colour || variant.attributes.colour === colour) &&
      (!source ||
        (source === "different"
          ? price?.differenceMinor != null && price.differenceMinor !== "0"
          : source === "missing"
            ? !price
            : price?.source === source))
    );
  });
  const pageCount = Math.max(1, Math.ceil(variants.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = variants.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const chosen = new Set(selected);
  const allVisible = visible.length > 0 && visible.every((variant) => chosen.has(variant.id));
  const selectedVariants = product.variants.filter((variant) => chosen.has(variant.id));

  function cancel() {
    setDraft(undefined);
    notify(undefined);
    mark(false);
  }
  function changeView(action: () => void) {
    if (pending || (draft && !confirm("Renunți la modificarea de preț?"))) return;
    if (draft) cancel();
    action();
  }
  function edit(variant: Variant, price?: PriceRow) {
    changeView(() => {
      notify(undefined);
      setDetails(undefined);
      const index = variants.findIndex((row) => row.id === variant.id);
      if (index >= 0) setPage(Math.floor(index / pageSize) + 1);
      else {
        search("");
        setSize("");
        setColour("");
        setSource("");
        setPage(Math.floor(product.variants.findIndex((row) => row.id === variant.id) / pageSize) + 1);
      }
      setDraft({
        skuId: variant.id,
        amount: price ? decimalPrice(price.amountMinor) : "",
        reference: price?.referenceMinor ? decimalPrice(price.referenceMinor) : "",
        expected: price?.priceId ?? null,
      });
      mark(true);
      requestAnimationFrame(() => editTarget.current?.focus());
    });
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !draft) return;
    const amountMinor = parsePrice(draft.amount);
    const compareAtMinor = draft.reference.trim() ? parsePrice(draft.reference) : undefined;
    if (amountMinor === null || compareAtMinor === null) {
      notify({ state: "error", text: "Introdu o sumă validă, cu maximum două zecimale." });
      return;
    }
    notify(undefined);
    transition(async () => {
      const result = await recordVariantPrice(draft.skuId, {
        currency,
        amountMinor,
        compareAtMinor,
        expectedPriceId: draft.expected,
      });
      if (!result.ok) {
        notify({ state: "error", text: result.message, conflict: "conflict" in result && result.conflict });
        if ("conflict" in result && result.conflict) router.refresh();
        return;
      }
      setDraft(undefined);
      mark(false);
      notify({ state: "success", text: "Prețul variantei a fost salvat." });
      router.refresh();
    });
  }
  const summary = [
    {
      title: "Preț de bază",
      value: base ? priceLabel(base.amountMinor, base.currency) : "Neconfigurat",
      text: base ? "Preț de vânzare · Import demonstrativ" : "Prețurile se înregistrează pe SKU",
      Icon: Tag,
    },
    {
      title: "Variante cu preț diferit",
      value: compared.length ? different + " / " + product.variants.length : "—",
      text: compared.length ? "Față de prețul de bază" : "Fără un preț de bază comparabil",
      Icon: Layers3,
    },
    { title: "Promoții publice", value: "—", text: "Situația promoțiilor publice este indisponibilă", Icon: Percent },
    {
      title: "Ultima actualizare",
      value: latest?.recordedAt ? pricingDate.format(new Date(latest.recordedAt)) : "—",
      text: latest?.operator ?? "Nicio modificare în registrul de prețuri",
      Icon: ChartNoAxesCombined,
    },
  ];

  return (
    <div className="price-workspace">
      <div className="price-summary" aria-label="Rezumat prețuri">
        {summary.map(({ title, value, text, Icon }) => (
          <div className="price-summary-card" key={title}>
            <span className="price-icon">
              <Icon aria-hidden="true" size={22} />
            </span>
            <div>
              <span>{title}</span>
              <strong>{value}</strong>
              <small>{text}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="price-settings">
        <section className="pim-card">
          <header>
            <div>
              <h2>Preț produs — nivel general</h2>
              <p>Prețul de bază și regulile comerciale ale produsului.</p>
            </div>
          </header>
          <div className="pim-grid">
            <label>
              Preț de vânzare
              <span className="price-field">
                <input readOnly value={base ? decimalPrice(base.amountMinor) : "—"} />
                <span>{base?.currency ?? "—"}</span>
              </span>
            </label>
            <label>
              TVA
              <input readOnly value="Configurație indisponibilă" />
            </label>
            {canCost && (
              <>
                <label>
                  Preț de achiziție
                  <input readOnly value="Preț de achiziție neconfigurat" />
                </label>
                <label>
                  Marjă brută
                  <input readOnly value="—" />
                </label>
              </>
            )}
          </div>
          <details className="price-advanced">
            <summary>Reguli comerciale și curs valutar</summary>
            <p>
              Registrul permite înregistrarea de prețuri pe SKU. Editarea prețului de bază și moștenirea unui
              preț comun nu sunt încă disponibile.
            </p>
            {principal.permissions.includes("pricing.manage") && (
              <Link href="/operatiuni/curs-valutar">Vezi registrul de curs valutar</Link>
            )}
          </details>
        </section>
        <section className="pim-card price-promotions">
          <header>
            <div>
              <h2>Prețuri promoționale publice</h2>
              <p>Reduceri în prețul afișat în magazin.</p>
            </div>
            {principal.permissions.includes("promotions.read") && <Link className="km0-action" href="/operatiuni/promotii?view=campanii">Campanii la nivel de coș</Link>}
          </header>
          <div className="price-empty">
            <Tag aria-hidden="true" size={28} />
            <strong>Calendarul public este indisponibil</strong>
            <p>Campaniile de coduri se aplică în coș. Fișa SKU afișează prețurile și referințele din registrul de prețuri.</p>
          </div>
          {(references > 0 || base?.referenceMinor) && (
            <p className="price-reference-note">
              {references > 0
                ? references +
                  (references === 1 ? " SKU are" : " SKU-uri au") +
                  " preț de referință în " +
                  currency +
                  "."
                : "Produsul are un preț de referință în datele demonstrative."}
            </p>
          )}
        </section>
      </div>
      <section className="pim-card price-variants">
        <header>
          <div>
            <h2>Prețuri pe variante</h2>
            <p>Gestionează prețurile individuale și diferențele față de prețul de bază.</p>
          </div>
          <div className="price-tools">
            <button disabled={!selected.length || pending} onClick={() => changeView(() => setReview(true))}>
              <Pencil size={15} /> Revizuiește selecția
            </button>
            <button disabled aria-describedby="price-bulk-capability">
              <RotateCcw size={15} /> Resetează la prețul de bază
            </button>
          </div>
        </header>
        <div className="price-toolbar">
          <label>
            <span className="price-sr-only">Caută după SKU sau variantă</span>
            <input
              type="search"
              placeholder="Caută SKU sau variantă"
              value={query}
              onChange={(event) => {
                const value = event.target.value;
                changeView(() => {
                  search(value);
                  setPage(1);
                });
              }}
            />
          </label>
          <label className="price-currency">
            Monedă
            <select
              value={currency}
              onChange={(event) => {
                const value = event.target.value as Currency;
                changeView(() => {
                  setCurrency(value);
                  setPage(1);
                  notify(undefined);
                });
              }}
            >
              <option value="RON">RON</option>
              <option value="EUR">EUR</option>
            </select>
          </label>
          <details className="price-filters">
            <summary>Filtre</summary>
            <div className="price-tools">
              {product.filterFacts.sizes.length > 0 && (
                <label>
                  Mărime
                  <select
                    value={size}
                    onChange={(event) => {
                      const value = event.target.value;
                      changeView(() => {
                        setSize(value);
                        setPage(1);
                      });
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
                      const value = event.target.value;
                      changeView(() => {
                        setColour(value);
                        setPage(1);
                      });
                    }}
                  >
                    <option value="">Toate</option>
                    {product.filterFacts.colours.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Sursă și diferențe
                <select
                  value={source}
                  onChange={(event) => {
                    const value = event.target.value;
                    changeView(() => {
                      setSource(value);
                      setPage(1);
                    });
                  }}
                >
                  <option value="">Toate</option>
                  <option value="registry">Registru de prețuri</option>
                  <option value="demo">Import demonstrativ</option>
                  <option value="different">Preț diferit de bază</option>
                  <option value="missing">Fără preț în moneda aleasă</option>
                </select>
              </label>
            </div>
          </details>
          {selected.length > 0 && <span className="price-selection-count">{selected.length} selectate</span>}
        </div>
        <p id="price-bulk-capability" className="price-capability">
          Registrul salvează câte un SKU. Resetarea la un preț moștenit nu este disponibilă.
        </p>
        {feedback && (
          <div
            role={feedback.state === "error" ? "alert" : "status"}
            data-kind={feedback.state}
            className="pim-save-feedback price-feedback"
          >
            {feedback.state === "error" ? <CircleAlert size={17} /> : <Check size={17} />}
            <span>{feedback.text}</span>
          </div>
        )}
        <div className="pim-scroll">
          <table className="price-table">
            <thead>
              <tr>
                <th scope="col">
                  <input
                    aria-label="Selectează variantele din această pagină"
                    type="checkbox"
                    disabled={!visible.length}
                    checked={allVisible}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? [...new Set([...selected, ...visible.map((variant) => variant.id)])]
                          : selected.filter((id) => !visible.some((variant) => variant.id === id)),
                      )
                    }
                  />
                </th>
                <th scope="col">SKU</th>
                <th scope="col">Variantă</th>
                <th scope="col">Sursă</th>
                <th scope="col">Preț de vânzare</th>
                <th scope="col">Diferență</th>
                <th scope="col">Preț de referință</th>
                <th scope="col">Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((variant) => {
                const price = byVariant.get(variant.id);
                const difference = price?.differenceMinor;
                const options = [variant.attributes.size, variant.attributes.colour]
                  .filter((value) => value !== undefined)
                  .map(optionLabel);
                const image = variantImage(data, variant.attributes.colour);
                const active = draft?.skuId === variant.id;
                const current = price?.amountMinor ?? null;
                const revisionChanged = active && (price?.priceId ?? null) !== draft.expected;
                return (
                  <tr key={variant.id} data-editing={active || undefined}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={"Selectează " + variant.sku}
                        checked={chosen.has(variant.id)}
                        onChange={(event) =>
                          setSelected(
                            event.target.checked
                              ? [...selected, variant.id]
                              : selected.filter((id) => id !== variant.id),
                          )
                        }
                      />
                    </td>
                    <td>
                      <code>{variant.sku}</code>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="price-row-title"
                        onClick={() => changeView(() => setDetails(variant))}
                      >
                        {image && <Photo src={image.src} site={site} />}
                        <span>{options.join(" · ") || variant.label}</span>
                      </button>
                    </td>
                    <td>
                      <small>{priceSource(price)}</small>
                    </td>
                    <td>
                      {active ? (
                        <form onSubmit={save} className="price-inline">
                          <label>
                            <span className="price-sr-only">Preț nou pentru {variant.sku}</span>
                            <span className="price-field">
                              <input
                                ref={editTarget}
                                inputMode="decimal"
                                required
                                disabled={pending}
                                value={draft.amount}
                                onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
                              />
                              <span>{currency}</span>
                            </span>
                          </label>
                          <small>Curent {priceLabel(current, currency)}</small>
                          <details>
                            <summary>Preț de referință</summary>
                            <label>
                              <span className="price-sr-only">Preț de referință pentru {variant.sku}</span>
                              <input
                                inputMode="decimal"
                                disabled={pending}
                                value={draft.reference}
                                onChange={(event) => setDraft({ ...draft, reference: event.target.value })}
                              />
                            </label>
                          </details>
                          {revisionChanged && (
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => {
                                setDraft({
                                  ...draft,
                                  expected: price?.priceId ?? null,
                                  reference: price?.referenceMinor ? decimalPrice(price.referenceMinor) : "",
                                });
                                notify(undefined);
                              }}
                            >
                              Confirmă revizia curentă
                            </button>
                          )}
                          <div className="price-tools">
                            <button
                              className="pim-primary"
                              disabled={pending || revisionChanged || feedback?.conflict}
                            >
                              {pending ? "Se salvează…" : "Salvează prețul"}
                            </button>
                            <button type="button" disabled={pending} onClick={cancel}>
                              Anulează
                            </button>
                          </div>
                        </form>
                      ) : canEdit ? (
                        <button
                          type="button"
                          className="price-field price-edit"
                          aria-label={"Editează prețul pentru " + variant.sku}
                          onClick={() => edit(variant, price)}
                        >
                          <span>{current === null ? "—" : decimalPrice(current)}</span>
                          <span>{currency}</span>
                        </button>
                      ) : (
                        <span className="price-field">
                          <span>{current === null ? "—" : decimalPrice(current)}</span>
                          <span>{currency}</span>
                        </span>
                      )}
                    </td>
                    <td>
                      {difference && difference !== "0" ? (
                        <span className="price-difference">
                          {difference.startsWith("-") ? "" : "+"}
                          {priceLabel(difference, currency)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{priceLabel(price?.referenceMinor ?? null, currency)}</td>
                    <td>
                      <button
                        type="button"
                        className="price-row-menu"
                        aria-label={"Acțiuni de preț pentru " + variant.sku}
                        onClick={() => changeView(() => setDetails(variant))}
                      >
                        <Ellipsis size={17} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!visible.length && (
            <p className="price-no-rows">
              {product.variants.length
                ? "Nicio variantă nu corespunde filtrelor."
                : "Produsul nu are variante cu SKU."}
            </p>
          )}
        </div>
        <PaginationControls label="Paginarea prețurilor" sizes={[6, 12, 24]}
          page={{ pageNumber: currentPage, limit: pageSize, count: visible.length, total: variants.length }}
          onChange={({ pageNumber, limit }) => changeView(() => { setPageSize(limit); setPage(pageNumber); })} />
      </section>
      {details && (
        <PricingDrawer
          variant={details}
          prices={pricing.rows.filter((row) => row.variantId === details.id)}
          currency={currency}
          base={base}
          data={data}
          site={site}
          canEdit={canEdit}
          close={() => setDetails(undefined)}
          edit={() => edit(details, byVariant.get(details.id))}
        />
      )}
      {review && (
        <VariantDialog title="Variante selectate" close={() => setReview(false)}>
          <div className="price-drawer">
            <p>
              {selectedVariants.length} variante selectate · {currency}
            </p>
            <div className="pim-scroll">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Preț curent</th>
                    <th>Acțiuni</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedVariants.map((variant) => (
                    <tr key={variant.id}>
                      <td>{variant.sku}</td>
                      <td>{priceLabel(byVariant.get(variant.id)?.amountMinor ?? null, currency)}</td>
                      <td>
                        <button
                          onClick={() => {
                            setReview(false);
                            setDetails(variant);
                          }}
                        >
                          Detalii preț
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              onClick={() => {
                setSelected([]);
                setReview(false);
              }}
            >
              Golește selecția
            </button>
          </div>
        </VariantDialog>
      )}
    </div>
  );
}
