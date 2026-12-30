"use client";

import { equipmentKitCategories, kitHref } from "../../lib/kit/config";
import { vehicleModelPath } from "../../lib/vehicles/config";
import { vehicleRepository } from "../../lib/vehicles/data";
import { garagePath, serviceHref, requiresFitCheck } from "../../lib/service/config";

import { Check, Heart, RotateCcw, ShieldCheck, ShoppingCart, Truck, BadgeCheck } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { availabilityLabels, formatMoney, type ShopProduct, type ShopVariant } from "../../lib/shop/types";
import { Photo } from "../visuals";
import { QuantitySelector } from "./basket-common";
import { CatalogueRating } from "./catalogue-product-card";
import { ProductGallery } from "./product-gallery";
import { useShop } from "./shop-provider";

export function ProductDetail({ product, brand, variantId }: { product: ShopProduct; brand: string; variantId?:string }) {
  const catalogueOnly = product.catalogueOnly === true;
  const initial = variantId ? product.variants.find(item=>item.id===variantId) : undefined;
  const [size, setSize] = useState((catalogueOnly ? initial?.sizeLabel : undefined) ?? initial?.size ?? "");
  const [colour, setColour] = useState(initial?.colour ?? "");
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const guide = useRef<HTMLDialogElement>(null);
  const { addProduct, isFavorite, toggleFavorite, favoritesReady } = useShop();
  const selectedColour = colour || (catalogueOnly ? product.colours[0] ?? "" : "");
  const optionSize = (item: ShopVariant) => catalogueOnly ? item.sizeLabel ?? item.size : item.size;
  const sizeOptions = catalogueOnly && product.variants.some((item) => item.sizeLabel)
    ? [...new Set(product.variants.flatMap((item) => {
      const label = optionSize(item);
      return label ? [label] : [];
    }))]
    : product.sizes;
  const variant = product.variants.find((item) => catalogueOnly
    ? (optionSize(item) ?? "") === size && (item.colour ?? "") === selectedColour
    : optionSize(item) === size && item.colour === selectedColour);
  const availability = variant?.availability ?? product.availability;
  const maximum = variant?.stockQuantity ?? (product.variants.length ? 1 : product.stockQuantity);
  const currentPrice = variant?.price ?? product.price;
  const original = product.originalPrice ? product.originalPrice + currentPrice - product.price : undefined;
  const variantImage = product.variantImages[selectedColour];
  const images = variantImage && variantImage !== product.primaryImage
    ? [
        product.galleryImages.find(({ src }) => src === variantImage) ?? { src: variantImage, alt: product.name + ", " + selectedColour },
        ...product.galleryImages.filter(({ src }) => src !== product.primaryImage && src !== variantImage),
      ]
    : product.galleryImages;
  const keyFacts = Object.entries(product.specifications);
  const favorite = isFavorite(product.id);
  const specialist = requiresFitCheck(product);
  const vehicle = vehicleRepository.byShopProduct(product.id);
  const badge = product.isNew ? "NOU" : product.discountPercentage ? "−" + product.discountPercentage + "%" : product.isBestseller ? "BESTSELLER" : "";

  return (
    <>
      <div className="shop-detail-buy">
        <ProductGallery key={images[0]?.src??"empty"} images={images} name={product.name} />
        <section className="shop-detail-summary" aria-labelledby="detail-title">
          <div className="shop-detail-brandline">
            {badge && <span className="shop-detail-badge">{badge}</span>}
            <span>{brand}</span>
          </div>
          <h1 id="detail-title">{product.name}</h1>
          {!catalogueOnly && <p className="shop-detail-rating"><CatalogueRating rating={product.averageRating} reviews={product.reviewCount} /> <span>recenzii demo</span></p>}
          <div className="shop-detail-priceline">
            {!catalogueOnly && <div>
              {original && <del>{formatMoney(original)}</del>}
              <strong>{formatMoney(currentPrice)}</strong>
            </div>}
            <span className="shop-detail-availability" data-stock={catalogueOnly ? "unavailable" : availability}><i aria-hidden="true" />{catalogueOnly ? "Stoc necunoscut" : availabilityLabels[availability]}</span>
          </div>
          <p className="shop-detail-demo">{catalogueOnly ? "Catalog VELO" : "Date și imagini demonstrative"}</p>
          <ul className="shop-detail-keyfacts">
            {(catalogueOnly ? keyFacts.slice(0, 5) : keyFacts).map(([label, value]) => <li key={label}><Check size={15} aria-hidden="true" /><span>{label + " · " + value}</span></li>)}
          </ul>
          <p className="shop-detail-sku">Cod produs <strong>{variant?.supplierSku ?? variant?.sku ?? product.sku}</strong></p>
          {variant?.gtin && <p className="shop-detail-sku">EAN <strong>{variant.gtin}</strong></p>}
          <form onSubmit={(event) => {
            event.preventDefault();
            if (catalogueOnly) return;
            if (product.variants.length && !variant) {
              setError("Alege mărimea și culoarea înainte de a adăuga produsul.");
              return;
            }
            if (addProduct(product, variant, quantity)) setError("");
          }}>
            {sizeOptions.length > 0 && <div className="shop-detail-size-row">
              <div className="shop-detail-size-field">
                <label htmlFor="shop-product-size">Mărime</label>
                <select id="shop-product-size" value={size} onChange={(event) => {
                  setSize(event.target.value);
                  setQuantity(1);
                  setError("");
                }}>
                  <option value="">Alege mărimea</option>
                  {sizeOptions.map((value) => <option key={value} value={value}
                    disabled={!product.variants.some((item) => optionSize(item) === value && (!selectedColour || item.colour === selectedColour) && (catalogueOnly || item.stockQuantity > 0))}>{value}</option>)}
                </select>
              </div>
              <button className="shop-detail-guide" type="button" onClick={() => guide.current?.showModal()}>Ghid mărimi</button>
            </div>}
            {product.colours.length > 0 && <fieldset className="shop-detail-colours">
              <legend>Culoare{selectedColour && " · " + selectedColour}</legend>
              <div>{product.colours.map((value) => <button type="button" key={value} aria-label={value} aria-pressed={value === selectedColour}
                title={value} disabled={!product.variants.some((item) => item.colour === value && (catalogueOnly || ((!size || item.size === size) && item.stockQuantity > 0)))}
                onClick={() => {
                  if (catalogueOnly && size && !product.variants.some((item) => item.colour === value && optionSize(item) === size)) setSize("");
                  setColour(value);
                  setQuantity(1);
                  setError("");
                }}>
                {product.variantImages[value] ? <Photo file={product.variantImages[value]} sizes="56px" /> : value}
              </button>)}</div>
            </fieldset>}
            <div className="shop-detail-actions">
              {catalogueOnly ? <button type="button" className="shop-detail-add" disabled>Cumpărare indisponibilă</button> :
                vehicle ? <Link className="shop-detail-add" href={vehicleModelPath(vehicle.brand.slug,vehicle.definition.slug)}>Vezi vehiculul în showroom</Link> :
                specialist ? <Link className="shop-detail-add" href={serviceHref("compatibilitate", { produs: product.slug })}>Verifică compatibilitatea</Link> : <>
                <QuantitySelector quantity={quantity} maximum={Math.max(1, maximum)} onChange={setQuantity} />
                <button type="submit" className="shop-detail-add" disabled={maximum < 1}><ShoppingCart aria-hidden="true" size={19} />Adaugă în coș</button>
              </>}
              <button type="button" className="shop-detail-wishlist" aria-pressed={favorite} disabled={!favoritesReady}
                aria-label={favorite ? "Elimină din favorite" : "Adaugă la favorite"} onClick={() => toggleFavorite(product.id)}><Heart aria-hidden="true" size={20} /></button>
            </div>
            {error && <p role="alert" className="shop-detail-error">{error}</p>}
          </form>
          {equipmentKitCategories.has(product.categoryId) && <p className="shop-detail-demo"><Link href={kitHref({ univers: product.universeIds[0], productId: product.id, variantId: variant?.id, sursa: "product_detail" })}>Completează-ți echipamentul</Link></p>}
          {!catalogueOnly && specialist && <p className="shop-detail-demo">Piesa necesită confirmarea unui specialist înainte de cumpărare.</p>}
          <p className="shop-detail-demo"><Link href={serviceHref("cerere-produs", { produs: product.slug })}>Întreabă despre produs</Link></p>
          <dialog className="shop-detail-size-dialog" aria-labelledby="size-guide-title" ref={guide}>
            <h2 id="size-guide-title">{catalogueOnly ? "Mărimile modelului" : "Ghid mărimi demonstrativ"}</h2>
            <p>{catalogueOnly ? "Pentru alegerea mărimii, consultă tabelul producătorului pentru acest model. Lista de mai jos nu indică disponibilitatea în stoc." : "Mărimile din prototip sunt orientative. Pentru o alegere reală, urmează tabelul oficial al producătorului și probează echipamentul."}</p>
            <ul>{sizeOptions.map((value) => <li key={value}>{value}</li>)}</ul>
            <button type="button" onClick={() => guide.current?.close()}>Închide</button>
          </dialog>
        </section>
      </div>
      {!catalogueOnly && <ul className="shop-detail-benefits" aria-label="Servicii prezentate în prototip">
        <li><Truck aria-hidden="true" />Livrare în România</li>
        <li><RotateCcw aria-hidden="true" />Retur demonstrativ</li>
        <li><ShieldCheck aria-hidden="true" />Plată simulată</li>
        <li><BadgeCheck aria-hidden="true" />Suport specializat</li>
      </ul>}
    </>
  );
}

const informationTabs = ["Descriere", "Specificații", "Recenzii", "Întrebări"] as const;

export function ProductInformation({ product }: { product: ShopProduct }) {
  const tabs = product.catalogueOnly ? informationTabs.slice(0, 2) : informationTabs;
  const [active, setActive] = useState(0);
  const controls = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <section className="shop-detail-information" aria-label="Informații produs">
      <div role="tablist" aria-label="Informații produs">
        {tabs.map((tab, index) => (
          <button type="button" key={tab} role="tab" ref={(node) => { controls.current[index] = node; }} id={"shop-tab-" + index}
            aria-selected={index === active} aria-controls={"shop-panel-" + index} tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={(event) => {
              const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              if (!direction && event.key !== "Home" && event.key !== "End") return;
              event.preventDefault();
              const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + direction + tabs.length) % tabs.length;
              setActive(next);
              controls.current[next]?.focus();
            }}>
            {tab}{index === 2 && " (" + product.reviewCount + ")"}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="shop-panel-0" aria-labelledby="shop-tab-0" tabIndex={0} hidden={active !== 0} className="shop-detail-description">
        <p>{product.description}</p>
        {product.descriptionBanner && <Photo file={product.descriptionBanner} sizes="570px" />}
      </div>
      <div role="tabpanel" id="shop-panel-1" aria-labelledby="shop-tab-1" tabIndex={0} hidden={active !== 1}>
        {!product.catalogueOnly && <p>Toate specificațiile afișate sunt demonstrative.</p>}
        <dl>{Object.entries(product.specifications).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {!product.catalogueOnly && <>
        <h3>Compatibilitate cu vehicule</h3>
        {product.compatibility.length ? <ul>{product.compatibility.map((fit) => (
          <li key={fit.model}>{fit.vehicleType + " " + fit.manufacturer + " " + fit.model + ", " + fit.year + (fit.isFictional ? " · Exemplu fictiv" : " · Verificat la " + fit.verifiedAt)}</li>
        ))}</ul> : <p>Compatibilitate necunoscută. Verifică modelul și recomandările producătorului.</p>}
        <Link href={garagePath}>My Garage</Link> · <Link href={serviceHref("compatibilitate", { produs: product.slug })}>Solicită verificarea</Link>
        </>}
      </div>
      {!product.catalogueOnly && <>
      <div role="tabpanel" id="shop-panel-2" aria-labelledby="shop-tab-2" tabIndex={0} hidden={active !== 2}>
        <p>Recenzii, autori și evaluări fictive.</p>
        {product.reviews.map((review) => <article key={review.id}><h3>{review.title}</h3><p>{review.author} · {review.rating}/5</p><p>{review.text}</p></article>)}
        {!product.reviews.length && <p>Acest produs demonstrativ nu are recenzii.</p>}
      </div>
      <div role="tabpanel" id="shop-panel-3" aria-labelledby="shop-tab-3" tabIndex={0} hidden={active !== 3}>
        {product.questions.map((question) => <details key={question.id}><summary>{question.question}</summary><p>{question.answer}</p></details>)}
      </div>
      </>}
    </section>
  );
}
