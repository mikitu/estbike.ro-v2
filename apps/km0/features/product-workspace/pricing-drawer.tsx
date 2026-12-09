"use client";

import { useEffect, useState } from "react";
import { PaginationControls } from "../../components/pagination";
import { Photo } from "./fields";
import { VariantDialog } from "./variant-dialog";
import { optionLabel, variantImage, type Variant } from "./variant-data";
import { loadVariantPriceHistory } from "./pricing-actions";
import {
  priceLabel,
  priceSource,
  pricingDate,
  type Currency,
  type PriceRow,
  type PricingData,
} from "./pricing-data";
import type { Workspace } from "./types";

type History = Awaited<ReturnType<typeof loadVariantPriceHistory>>;

export function PricingDrawer({
  variant,
  prices,
  currency,
  base,
  data,
  site,
  canEdit,
  close,
  edit,
}: {
  variant: Variant;
  prices: PriceRow[];
  currency: Currency;
  base: PricingData["base"];
  data: Workspace;
  site: string;
  canEdit: boolean;
  close: () => void;
  edit: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const [revision, retry] = useState(0);
  const [result, setResult] = useState<{ key: string; page: History }>();
  const key = [variant.id, offset, revision].join("/");
  const history = result?.key === key ? result.page : undefined;
  const image = variantImage(data, variant.attributes.colour);
  const current = prices.find((price) => price.currency === currency);
  const options = [variant.attributes.size, variant.attributes.colour]
    .filter((option) => option !== undefined)
    .map(optionLabel);
  useEffect(() => {
    let active = true;
    loadVariantPriceHistory(variant.id, offset)
      .then((page) => {
        if (active) setResult({ key, page });
      })
      .catch(() => {
        if (active) setResult({ key, page: { ok: false } });
      });
    return () => {
      active = false;
    };
  }, [variant.id, offset, key]);
  return (
    <VariantDialog title="Detalii preț SKU" close={close}>
      <div className="price-drawer">
        <div className="price-variant-title">
          {image && <Photo src={image.src} site={site} alt={image.alt} />}
          <div>
            <strong>{options.join(" · ") || variant.label}</strong>
            <code>{variant.sku}</code>
          </div>
        </div>
        <dl className="pim-facts">
          <div>
            <dt>Preț de bază</dt>
            <dd>{base ? priceLabel(base.amountMinor, base.currency) : "Neconfigurat"}</dd>
          </div>
          <div>
            <dt>Preț de vânzare</dt>
            <dd>{priceLabel(current?.amountMinor ?? null, currency)}</dd>
          </div>
          <div>
            <dt>Sursă</dt>
            <dd>{priceSource(current)}</dd>
          </div>
          <div>
            <dt>Preț de referință</dt>
            <dd>{priceLabel(current?.referenceMinor ?? null, currency)}</dd>
          </div>
        </dl>
        {canEdit && (
          <button type="button" className="pim-primary" onClick={edit}>
            Editează prețul în tabel
          </button>
        )}
        <section className="price-history">
          <h3>Istoricul prețurilor</h3>
          {!history ? (
            <p role="status">Se încarcă istoricul…</p>
          ) : !history.ok ? (
            <div>
              <p role="alert">Istoricul nu a putut fi încărcat.</p>
              <button onClick={() => retry(revision + 1)}>Reîncearcă</button>
            </div>
          ) : !history.items.length ? (
            <p>Nu există modificări înregistrate pentru acest SKU.</p>
          ) : (
            <>
              <div className="pim-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Data și ora</th>
                      <th>Preț de vânzare</th>
                      <th>Preț de referință</th>
                      <th>Operator</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.items.map((entry) => (
                      <tr key={entry.id}>
                        <td>{pricingDate.format(new Date(entry.recordedAt))}</td>
                        <td>{priceLabel(entry.amountMinor, entry.currency)}</td>
                        <td>{priceLabel(entry.compareAtMinor, entry.currency)}</td>
                        <td>{entry.operator}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationControls compact label="Paginare istoric prețuri"
                page={{ offset, limit: history.limit, count: history.items.length, hasMore: history.hasMore }}
                onChange={(page) => setOffset(page.offset)} />
            </>
          )}
        </section>
      </div>
    </VariantDialog>
  );
}
