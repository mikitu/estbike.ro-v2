import Link from "next/link";
import { ArrowUpRight, CarFront, CircleHelp } from "lucide-react";
import { CataloguePicker } from "../../components/catalogue-picker";
import { ApiFailure, Feedback, ValueList } from "../../components/management";
import type { RegisterQuery } from "../../components/register";
import { vehiclePresentation } from "../../lib/vehicle-label";
import { reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { FitmentStatus } from "../product-workspace/compatibility-drawers";
import { readDirectory, readEntry, readFitment, readSelected } from "./catalogue";
import { centreUrl, ProductNavigator, SelectedHeading, workspacePath } from "./navigation";

export async function VehicleExplorer({ api, query, canReadProducts, site }: {
  api: Km0Api; query: RegisterQuery; canReadProducts: boolean; site: string;
}) {
  const vehicleVariantId = reference(query.vehicleVariantId);
  const term = query.vehicleSearch?.trim().slice(0, 120) ?? "";
  const requestedOffset = Number(query.vehicleOffset);
  const offset = Number.isSafeInteger(requestedOffset) && requestedOffset > 0 && requestedOffset <= 2147483647 ? requestedOffset : 0;
  const vehicleOptions = vehicleVariantId ? await api.get("/v1/staff/catalogue-options/vehicle-variants", {
    query: { q: term, offset, limit: 20 },
  }) : undefined;
  const vehicle = vehicleOptions?.items.find(item => item.id === vehicleVariantId);
  const state = { view: "vehicule", vehicleVariantId: vehicle?.id, vehicleSearch: term || undefined, vehicleOffset: offset ? String(offset) : undefined };
  const productState = { productId: reference(query.productId), q: query.q?.slice(0, 120), categoryId: reference(query.categoryId),
    brandId: reference(query.brandId), status: query.status, offset: query.offset, skuId: reference(query.skuId) };
  const choosingVehicle = !vehicle || query.alegeVehicul === "1";
  const vehicleInfo = vehicle && vehiclePresentation(vehicle.label);
  return <div className="taxonomy-layout centre-layout">
    <section className="table-card taxonomy-table-card centre-vehicle">
      <header className="taxonomy-section-head"><h2>Vehicul</h2>
        {vehicle && <Link className="taxonomy-action" href={centreUrl({ ...productState, ...state,
          alegeVehicul: choosingVehicle ? undefined : "1" })} scroll={false}>
          {choosingVehicle ? "Anulează" : "Schimbă vehiculul"}
        </Link>}
      </header>
      {vehicleInfo && <div className="centre-vehicle-selected">
        <span className="centre-thumb" data-large><CarFront size={23} aria-hidden="true" /></span>
        <div><strong>{vehicleInfo.title}</strong>{vehicleInfo.subtitle && <small>{vehicleInfo.subtitle}</small>}
          {vehicleInfo.code && <details className="centre-vehicle-reference"><summary>Referință tehnică</summary><small>{vehicleInfo.code}</small></details>}
        </div>
      </div>}
      {choosingVehicle && <CataloguePicker key={vehicle?.id ?? "empty"} kind="vehicle" name="vehicleVariantId" label="Variantă vehicul" selected={vehicle}
        context={{ termName: "vehicleSearch", offsetName: "vehicleOffset", term, offset }}
        optionsLink={{ base: workspacePath, state: { ...productState, skuId: undefined, view: "vehicule" } }} />}
      {vehicleVariantId && !vehicle && <p className="taxonomy-soft" role="status">Varianta nu mai este în rezultatele căutării. Alege din nou vehiculul.</p>}
    </section>
    <div className="taxonomy-detail">
      {!vehicle && <section className="table-card taxonomy-table-card centre-empty"><span className="taxonomy-icon"><CarFront size={22} aria-hidden="true" /></span>
        <h2>Explorează după vehicul</h2><p>Alege marca, modelul și anul din catalog, apoi verifică un produs și o variantă SKU.</p>
      </section>}
      {vehicle && !canReadProducts && <Feedback title="Acces restricționat">Pentru căutarea produselor ai nevoie de permisiunea de citire a catalogului.</Feedback>}
      {vehicle && canReadProducts && await ExplorerProducts({ api, query, state: { ...state, alegeVehicul: choosingVehicle ? "1" : undefined }, vehicleId: vehicle.id, site })}
    </div>
  </div>;
}

async function ExplorerProducts({ api, query, state, vehicleId, site }: {
  api: Km0Api; query: RegisterQuery; state: RegisterQuery; vehicleId: string; site: string;
}) {
  const productId = reference(query.productId);
  const directory = await readDirectory(api, query);
  const entries = await Promise.all(directory.page.items.map(item => readEntry(api, item, item.id === productId, false)));
  const entry = entries.find(item => item.product.id === productId);
  const selection = { ...state, ...directory.filters, productId, offset: directory.page.offset ? String(directory.page.offset) : undefined };
  return <>
    {productId && <div id="centre-result" className="taxonomy-detail">
      {await PublishedEvaluation({ api, state: selection, query, productId, entry, vehicleId, site })}
    </div>}
    <section className="table-card taxonomy-table-card">
      <ProductNavigator directory={directory} entries={entries} state={{ ...selection, skuId: reference(query.skuId) }}
        selected={productId} site={site} inline />
    </section>
  </>;
}

async function PublishedEvaluation({ api, state, query, productId, entry, vehicleId, site }: {
  api: Km0Api; state: RegisterQuery; query: RegisterQuery; productId: string;
  entry?: Awaited<ReturnType<typeof readEntry>>; vehicleId: string; site: string;
}) {
  const load = async () => {
    const [{ product, image }, fitment] = await Promise.all([
      readSelected(api, productId, entry),
      entry?.fitment ?? readFitment(api, productId, { limit: 1 }),
    ]);
    const variant = product.variants.find(item => item.id === reference(query.skuId));
    const eligible = fitment.mode !== "not_applicable" && Boolean(product.publishedAt);
    const verdict = eligible && variant ? await api.publishedFitment({ productVariantId: variant.id, vehicleVariantId: vehicleId }) : undefined;
    return { product, image, fitment, variant, eligible, verdict };
  };
  const result = await load().catch((error: unknown) => ({ error }));
  if ("error" in result) return <ApiFailure error={result.error} retry={centreUrl({ ...state, skuId: query.skuId })} />;
  const { product, image, fitment, variant, eligible, verdict } = result;
  return <>
    <SelectedHeading product={product} image={image} site={site} fitment={fitment}
      actions={<Link href="#centre-product-options" className="taxonomy-action">Schimbă produsul</Link>} />
    <section className="table-card taxonomy-table-card centre-evaluation">
      <header className="taxonomy-section-head"><div><h2>Rezultat pentru vehicul și SKU</h2></div>
        <Link className="taxonomy-action" href={centreUrl({ productId })}>Vezi regulile produsului <ArrowUpRight size={15} aria-hidden="true" /></Link></header>
      {fitment.mode === "not_applicable" && <p>Compatibilitatea cu vehicule nu se aplică acestui produs.</p>}
      {fitment.mode === "universal" && <ValueList fields={[["Condiții de montaj", fitment.conditions ?? "Nicio condiție înregistrată"],
        ["Documentație", fitment.source ?? "Nicio referință înregistrată"]]} />}
      {fitment.mode !== "not_applicable" && !product.variants.length && <div className="centre-evaluation-result">
        <CircleHelp size={18} aria-hidden="true" /><div><strong>Nu există nicio variantă SKU eligibilă</strong>
          <p>Verificarea necesită o variantă SKU. Poți consulta structura variantelor în fișa produsului.</p>
          <Link className="taxonomy-action" href={"/operatiuni/produse/" + product.id + "?tab=sku"}>Vezi variantele SKU</Link></div>
      </div>}
      {fitment.mode !== "not_applicable" && Boolean(product.variants.length) && !product.publishedAt &&
        <p>Evaluarea publică este disponibilă după publicare. Poți consulta regulile și dovezile interne în registrul produsului.</p>}
      {eligible && product.variants.length > 0 && <form className="centre-evaluation-form" action={workspacePath}>
        {Object.entries(state).map(([key, value]) => value && <input key={key} type="hidden" name={key} value={value} />)}
        <label>Variantă produs<select name="skuId" key={product.id} defaultValue={variant?.id ?? ""} required>
          <option value="" disabled>Alege un SKU</option>
          {product.variants.map(item => <option key={item.id} value={item.id}>{item.sku} · {item.label}</option>)}
        </select></label>
        <button type="submit" className="taxonomy-action action-button">Verifică potrivirea</button>
      </form>}
      {verdict && <div className="centre-evaluation-result" aria-label="Verdictul public">
        <div>
          <div className="centre-verdict">
            {verdict.verdict === "unknown" ? <><CircleHelp size={18} aria-hidden="true" /><div><strong>Potrivire necunoscută</strong>
              <p>O evaluare poate lipsi, poate avea condiții de montaj sau poate privi un vehicul nepublicat. Consultă regulile și dovezile produsului.</p></div></>
              : <><FitmentStatus rule={verdict} /><span>Rezultatul efectiv furnizat de API pentru perechea selectată.</span></>}
          </div>
          {variant && <p className="centre-evaluated-sku"><strong>SKU evaluat</strong> {variant.sku} · {variant.label}</p>}
        </div>
      </div>}
    </section>
  </>;
}
