import { FilterToolbar } from "../components/filter-toolbar";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ExternalLink } from "lucide-react";
import { ApiError } from "../../../packages/api-client";
import type { components } from "../../../packages/contracts/api";
import { DataTable, Feedback } from "../components/management";
import type { Principal } from "../lib/access";
import { canOpen, findEntry, routeFor } from "../lib/navigation";
import type { Km0Api } from "../lib/staff-api";
import {
  matchesWebsiteRoute, websiteAreas, websitePages, websiteShared,
} from "../lib/website-pages";

const defaults: Record<string, string> = { homepage: "homepage", hub: "hub", harta: "harta", ride: "evenimente", club: "club", kit: "kit" };
const websiteSections = ["cms", "homepage", "universuri", "navigatie", "campanii", "hub", "harta", "ride", "club", "kit", "media"];
const expectedRoute = /^\/[a-z0-9/-]*$/;
function websiteOrigin() {
  const configured = process.env.ESTBIKE_SITE_BASE_URL ?? "http://localhost:3002";
  try {
    const url = new URL(configured);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

export function isWebsiteSection(id: string) {
  return websiteSections.includes(id);
}

function keyIn<T extends object>(object: T, key: string | undefined): key is string & keyof T {
  return !!key && Object.hasOwn(object, key);
}

function textField(value: unknown, key: string) {
  if (!value || typeof value !== "object") return;
  const field = (value as Record<string, unknown>)[key];
  return typeof field === "string" && field.trim() ? field : undefined;
}

async function available<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

function href(path: string, values: Record<string, string | undefined> = {}) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) if (value) params.set(name, value);
  return params.size ? path + "?" + params : path;
}

function mayOpen(section: string, principal: Principal) {
  const target = findEntry(section);
  return !!target?.entry.permissions && canOpen(target.entry, principal);
}

function PublicPageLink({ route }: { route: string }) {
  const origin = websiteOrigin();
  if (!origin || !expectedRoute.test(route) || route.startsWith("//")) return null;
  return <a href={origin + route} target="_blank" rel="noreferrer">
    Deschide pagina publică <ExternalLink size={13} aria-hidden="true" />
  </a>;
}

const sectionLabels: Record<string, string> = {
  "site-chrome": "Antet și subsol",
  presentation: "Texte din pagină",
  homepage: "Blocuri homepage",
  "featured-vehicles": "Vehicule recomandate",
  about: "Prezentarea companiei",
  detail: "Detalii",
  "vehicle-listing": "Listare comercială",
  manufacturer: "Producător",
  "manufacturer-content": "Prezentarea producătorului",
  "product-category": "Categorie produs",
  "product-brand": "Marcă produs",
  "store-locations": "Magazine",
  "service-categories": "Categorii service",
  "service-settings": "Informații service",
};

type PageContent = components["schemas"]["WebsitePageContent"];
const previewFields = ["title", "heading", "name", "label", "subtitle", "description", "summary", "intro", "text", "caption"];

function previewText(payload: unknown) {
  if (!payload || typeof payload !== "object") return [];
  const data = payload as Record<string, unknown>;
  const candidates = [data, data.value, data.listing];
  const values = candidates.flatMap((item) => previewFields.flatMap((field) => textField(item, field) ?? []));
  if (Array.isArray(data.fragments)) {
    for (const fragment of data.fragments) {
      const kind = textField(fragment, "kind");
      const value = textField(fragment, "value");
      if (value && kind && previewFields.includes(kind)) values.push(value.trim());
    }
  }
  return values.filter((value) => value.length < 1000);
}

function PagePreview({ data, sections }: { data: PageContent; sections?: readonly string[] }) {
  const groups = new Map<string, Set<string>>();
  for (const item of data.sections) {
    if (sections && !sections.includes(item.section)) continue;
    const values = previewText(item.payload);
    if (!values.length) continue;
    const current = groups.get(item.section) ?? new Set();
    for (const value of values) current.add(value);
    groups.set(item.section, current);
  }
  return <section className="table-card message cms-preview">
    <h2>Conținutul paginii</h2>
    <p>{data.isDemo ? "Previzualizare locală. " : ""}Editarea și publicarea vor fi disponibile când API-ul le va permite.</p>
    {data.redirectTo && <p>Redirecționează către <code>{data.redirectTo}</code>.</p>}
    {[...groups].map(([key, values]) => <details key={key}>
      <summary>{sectionLabels[key] ?? key.replaceAll("-", " ")}</summary>
      <ul>{[...values].map((value) => <li key={value}>{value}</li>)}</ul>
    </details>)}
    {!groups.size && !data.redirectTo && <p>API-ul nu a furnizat texte pentru această pagină.</p>}
  </section>;
}

export async function WebsiteContent({ api, principal, section, query, path }: {
  api: Km0Api; principal: Principal; section: string; path: string; query: Record<string, string | undefined>;
}) {
  const defaultPage = defaults[section];
  const page = websitePages.find((entry) => entry.id === (query.page ?? defaultPage));
  const sharedKey = query.shared ?? (keyIn(websiteShared, section) ? section : undefined);
  const shared = keyIn(websiteShared, sharedKey) ? websiteShared[sharedKey] : undefined;

  if ((query.page && !page) || (query.shared && !shared) || (page && shared)) {
    return <Feedback title="Pagină sau zonă necunoscută"><Link href={routeFor("cms")}>Vezi inventarul site-ului</Link></Feedback>;
  }

  if (!page && !shared) {
    const area = keyIn(websiteAreas, query.area) ? query.area : section === "universuri" ? "universuri" : undefined;
    const pattern = (query.q ?? "").trim().toLocaleLowerCase("ro").normalize("NFD").replace(/\p{Diacritic}/gu, "");
    const rows = websitePages.filter((item) => (!area || item.area === area) &&
      `${item.title} ${item.route}`.toLocaleLowerCase("ro").normalize("NFD").replace(/\p{Diacritic}/gu, "").includes(pattern));
    return <div className="operation-stack">
      <p className="section-description">Deschide o pagină ca să vezi sursele de conținut și operațiile de administrare disponibile.</p>
      <FilterToolbar automatic path={path} label="Filtre pagini" className="table-card query-tools" resetHref={path}>
        <label>Pagină<input name="q" type="search" defaultValue={query.q} placeholder="Nume sau rută" /></label>
        <label>Zonă<select name="area" defaultValue={area ?? ""}>
          <option value="">Toate zonele</option>
          {Object.entries(websiteAreas).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </select></label>
      </FilterToolbar>
      <DataTable columns={["Pagină", "Rută publică", "Zonă"]} rows={rows.map((item) => ({
        key: item.id, cells: [<Link key="page" href={href(routeFor("cms"), { page: item.id })}>{item.title}</Link>,
          <code key="route">{item.route}</code>, websiteAreas[item.area]],
      }))} />
      <section className="table-card message">
        <h2>Conținut partajat</h2>
        <ul className="cms-links">{Object.entries(websiteShared).map(([key, item]) =>
          <li key={key}><Link href={href(routeFor("cms"), { shared: key })}>{item.title}</Link></li>)}</ul>
      </section>
    </div>;
  }

  const item = page ?? shared!;
  const state = { page: page?.id, shared: page ? undefined : sharedKey };
  const operations = (page?.operations ?? []).filter((entry) => mayOpen(entry.section, principal));
  const dynamicPage = page?.route.includes("[") ? page : undefined;
  const address = query.address?.trim();
  const validAddress = !dynamicPage || !address || matchesWebsiteRoute(dynamicPage.route, address);
  const sharedSource = shared && "source" in shared ? shared : undefined;
  const source = sharedSource?.source ?? (dynamicPage ? (validAddress ? address : undefined) : page?.route);
  const response = source ? await available(api.websitePage({ path: source })) : null;
  const data = dynamicPage && response?.template !== "app" + dynamicPage.route + "/page.tsx" ? null : response;

  return <div className="operation-stack">
    <Link className="cms-back" href={routeFor("cms")}><ArrowLeft size={16} aria-hidden="true" />Toate paginile site-ului</Link>
    <section className="table-card message cms-page">
      <div className="cms-page-heading"><div><h2>{item.title}</h2>{page && <code>{page.route}</code>}</div></div>
      <p>{item.content}</p>
      {source && page && <PublicPageLink route={source} />}
      {operations.length > 0 && <ul className="cms-links">{operations.map((entry) =>
        <li key={entry.section}><Link href={routeFor(entry.section)}>{entry.label} <ArrowUpRight size={14} aria-hidden="true" /></Link></li>)}</ul>}
    </section>
    {dynamicPage && <form action={path} className="table-card query-tools">
      {state.page && <input type="hidden" name="page" value={state.page} />}
      <label>Adresa paginii<input name="address" defaultValue={address} placeholder={page?.route} required maxLength={500} /></label>
      <button className="action-button">Deschide conținutul</button>
    </form>}
    {!validAddress && <Feedback title="Adresa introdusă nu corespunde acestui tip de pagină" />}
    {data && <PagePreview data={data} sections={sharedSource?.sections} />}
    {source && !data && <Feedback title="Conținut indisponibil">API-ul nu a furnizat conținut pentru această adresă.</Feedback>}
  </div>;
}
