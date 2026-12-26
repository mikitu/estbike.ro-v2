import { AdventureDetail, AdventureLanding } from "../../../components/adventure/hub";
import { adventureRead, browseHref, detailHref, localAdventurePreview } from "../../../lib/adventure-hub";
import { clubPath } from "../../../lib/club/navigation";
import { editorialQuery, type SearchParams } from "../../../lib/editorial/query";
import { kitPath } from "../../../lib/kit/config";
import { articlePath, editorialHref, journalPath, seasonPath } from "../../../lib/editorial/links";
import { editorialRepository } from "../../../lib/repository-editorial";
import { productHref } from "../../../lib/shop/types";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { ArrowLink, Photo } from "../../../components/visuals";
import { adventureSeasons, universeHref, universes } from "../../../lib/adventure";
import { articles, catalogueSearch, discover, features, priceInLei, productImage, products, shop, stores } from "../../../lib/home";

import { routeDetailSlug, type AdventureRoute } from "../../../lib/adventure-routes";
import { marineLanding, universeLandings } from "../../../lib/universe-landing";
import { marineActivities } from "../../../lib/marine-activities";

type DetailEntry = {
  slug: string;
  title: string;
  eyebrow: string;
  text: string;
  file: string;
  fileAlt?: string;
  links: { name: string; href: string }[];
};

const universeArticles = universeLandings.flatMap(({ editorial }) => editorial.items);
const allArticles = [...articles, ...universeArticles];
const allProducts = [...new Map([...products, ...universeLandings.flatMap(({ picks }) => picks.items)]
  .map((product) => [product.slug, product])).values()];
const canonicalVeloRouteAliases = new Set([
  "piatra-craiului-mtb", "transbucegi-road", "cicloturul-apusenilor", "delta-dunarii-bike",
]);

function marineDestinationDetails(marine: NonNullable<AdventureRoute["marine"]>) {
  if (marine.access === "unverified") {
    return "Tip de apă: " + marine.waterBody.toLowerCase() + ". Temă ilustrată: " + marine.illustratedActivity + ". Activitățile, accesul motorizat, locurile de lansare, permisele, restricțiile locale și condițiile de navigație sunt neverificate. Imaginea este o ilustrație generată.";
  }
  return [
    "Verificat la " + marine.verifiedAt,
    "Tip de apă: " + marine.waterBody.toLowerCase(),
    "Ambarcațiuni acceptate: " + marine.supportedWatercraft.join(", "),
    "Activități: " + marine.supportedActivities.join(", "),
    "Locuri de lansare: " + marine.launchLocations,
    "Marine și porturi de agrement: " + marine.marinaAvailability,
    "Restricții de navigație: " + marine.navigationRestrictions,
    "Restricții în arii protejate: " + marine.protectedAreaRestrictions,
    "Disponibilitate sezonieră: " + marine.seasonalAvailability,
    "Condiții meteo: " + marine.weatherConditions,
    "Condiții pe apă: " + marine.waterConditions,
    "Permise: " + marine.permits,
    "Acces: " + marine.accessPermissions,
    "Informații de siguranță: " + marine.safetyInformation,
  ].join(". ") + ".";
}

const entries: DetailEntry[] = [
  ...universes.map((item) => ({ slug: item.slug, title: "Universul " + item.name, eyebrow: item.disciplines.join(" · "), text: item.summary, file: item.image, links: [{ name: "Vezi echipamentul", href: "/#echipamente" }, { name: "Deschide magazinul", href: catalogueSearch(item.search) }] })),
  ...allProducts.map((item) => ({ slug: item.slug, title: item.name, eyebrow: "Produs demonstrativ", text: priceInLei(item.price) + " · " + item.rating + "/5 · " + item.reviews + " recenzii demonstrative. Consultă magazinul pentru informații comerciale." + (item.universes.includes("marine") ? " Imaginea este o ilustrație generată." : ""), file: productImage(item), links: [{ name: "Caută produsul în magazin", href: catalogueSearch(item.name) }] })),
  ...features.map((item) => ({ slug: item.slug, title: item.name, eyebrow: "În pregătire", text: item.summary, file: "", links: [] })),
  ...stores.map((item) => ({ slug: item.slug, title: item.name, eyebrow: "Magazine Est Bike Adventure", text: item.address + " · Imagine conceptuală.", file: "stores/" + item.slug + "-hd.webp", links: [{ name: "Deschide locația pe hartă", href: item.map }, { name: "Contact", href: shop + "/contact/" }] })),
  ...adventureSeasons.map((season) => ({
    slug: season.slug,
    title: season.title,
    eyebrow: "Adventure 365 · " + season.label,
    text: "Descoperă universurile care te inspiră în acest anotimp.",
    file: season.image,
    links: universes.filter(({ slug }) => season.universes.some((id) => id === slug)).map(({ name, slug }) => ({ name, href: universeHref(slug) })),
  })),
  ...universeLandings.flatMap((landing): DetailEntry[] => [
    ...landing.routes.items.map((route) => {
      const example = route.publicationStatus === "prototype";
      const cycling = route.cycling ? " " + route.cycling.discipline + " · " + route.cycling.surface + "." : "";

      const offRoad = route.offRoad ? " Teren: " + route.offRoad.terrain + ". Vehicule vizate: " + route.offRoad.vehicleTypes.join(", ") + "." : "";
      const access = route.offRoad?.access === "unverified"
        ? " Accesul motorizat și restricțiile locale sunt neverificate. Fișa ilustrează un concept editorial."
        : route.offRoad?.access === "verified"
          ? " Acces: " + route.offRoad.permissions + " Restricții: " + route.offRoad.restrictions
          : "";
      const winter = route.winter;
      const winterContext = winter ? " Activitate ilustrată: " + winter.activity + ". Teren: " + winter.terrain + "." : "";
      const winterAccess = winter?.access === "unverified"
        ? " Accesul motorizat, restricțiile sezoniere, condițiile de zăpadă și informațiile privind riscul de avalanșă sunt neverificate. Fișa ilustrează un concept editorial."
        : winter?.access === "verified"
          ? " Verificat la " + winter.checkedAt + ". Acces: " + winter.permissions + " Restricții sezoniere: " + winter.seasonalRestrictions + " Condiții de zăpadă și meteo: " + winter.snowAndWeatherConditions + " Informații privind avalanșele: " + winter.avalancheInformation
          : "";
      const prototypeLabel = route.marine ? " · Destinație demonstrativă" : " · Traseu demonstrativ";
      return {
        slug: routeDetailSlug(route.slug),
        title: route.title,
        eyebrow: route.region + (example ? prototypeLabel : ""),
        text: route.marine
          ? route.description + " " + marineDestinationDetails(route.marine)
          : route.description + cycling + offRoad + winterContext + (example ? " Imagine ilustrativă." : "") + access + winterAccess,
        file: route.image,
        fileAlt: route.imageAlt,
        links: [
          { name: landing.routes.returnLabel ?? "Toate traseele " + landing.title, href: landing.routes.browse.href },
          ...(route.marine?.access === "verified" ? route.marine.verificationSources.map((href, index) => ({ name: "Sursă de verificare " + (index + 1), href })) : []),
          ...(route.gpx.status === "published" && !example ? [{ name: "Descarcă GPX", href: route.gpx.url }] : []),
        ],
      };
    }),
    {
      slug: landing.routes.directorySlug ?? "trasee-" + landing.id,
      title: landing.routes.title,
      eyebrow: "Universul " + landing.title,
      text: landing.routes.description,
      file: "",
      links: landing.routes.items.map(({ title, slug }) => ({ name: title, href: discover(routeDetailSlug(slug)) })),
    },
  ]),
  ...universeLandings.flatMap(({ id, title, equipment }): DetailEntry[] => equipment.directory ? [{
    slug: "echipamente-" + id,
    title: equipment.title,
    eyebrow: "Universul " + title,
    text: equipment.directory,
    file: "",
    links: equipment.items.map(({ name, href }) => ({ name, href })),
  }] : []),
  {
    slug: "oferte-snow",
    title: "Oferte SNOW",
    eyebrow: "Universul SNOW",
    text: "Ofertele și disponibilitatea snowmobilelor sau a echipamentelor de iarnă se confirmă cu echipa Est Bike Adventure. Produsele ilustrate în SNOW Picks sunt demonstrative.",
    file: "",
    links: [
      { name: "Întreabă despre disponibilitate", href: shop + "/contact/" },
      { name: "Explorează echipamentele SNOW", href: "/snow#echipamente" },
    ],
  },
  ...marineActivities.map(({ slug, name, summary, image, imageAlt }) => ({
    slug,
    title: name,
    eyebrow: "WATER & MARINE · În pregătire",
    text: summary,
    file: image,
    fileAlt: imageAlt,
    links: [
      { name: "Explorează echipamentele MARINE", href: universeHref("marine") + "#echipamente" },
      { name: "Întreabă despre disponibilitate", href: discover("oferte-marine") },
    ],
  })),
  {
    slug: "oferte-marine",
    title: "Oferte MARINE",
    eyebrow: "WATER & MARINE",
    text: "Ofertele și disponibilitatea pentru jet ski-uri, ambarcațiuni și echipamente nautice se confirmă cu echipa Est Bike Adventure. Produsele MARINE Picks sunt demonstrative.",
    file: "",
    links: [
      { name: "Întreabă despre disponibilitate", href: shop + "/moto/contact" },
      { name: "Explorează echipamentele MARINE", href: universeHref("marine") + "#echipamente" },
    ],
  },
  {
    slug: "comunitate-marine",
    title: "Comunitatea MARINE",
    eyebrow: "MARINE Experience · În pregătire",
    text: "Comunitatea MARINE este în pregătire. Aici vor apărea întâlniri și experiențe nautice după confirmarea lor.",
    file: marineLanding.experience.image,
    fileAlt: marineLanding.experience.imageAlt,
    links: [
      { name: "Comunitatea Est Bike Adventure", href: "/#comunitate" },
      { name: "Vezi calendarul de evenimente", href: discover("evenimente") },
    ],
  },
  { slug: "despre-noi", title: "Est Bike Adventure", eyebrow: "Despre noi", text: "Pe asfalt, pe munte, pe zăpadă sau pe apă. Aventura începe aici.", file: "", links: [{ name: "Descoperă universurile", href: "/#universuri" }, { name: "Vezi magazinele", href: "/#magazine" }] },
  { slug: "evenimente", title: "Calendar de evenimente", eyebrow: "Ride Together · În pregătire", text: "Calendarul este în pregătire și va include " + universes.map(({ eventActivity }) => eventActivity).join(", ") + ".", file: "community/ride-together.webp", links: [] },
  { slug: "articole", title: "Adventure Hub", eyebrow: "Articole & ghiduri", text: "Trasee, ghiduri, review-uri și povești din comunitate.", file: "", links: allArticles.map((item) => ({ name: item.title, href: discover(item.slug) })) },
];

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return [...new Set([...entries.map(({ slug }) => slug), ...allArticles.map(({ slug }) => slug), ...universeLandings.map(({ id }) => "articole-" + id)])]
    .filter(slug => slug !== "trasee-velo").map(slug => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const entry = entries.find((item) => item.slug === slug);
  return entry ? { title: entry.title, description: entry.text } : {};
}

export default async function DiscoverPage({ params, searchParams }: PageProps & {searchParams:SearchParams}) {
  const { slug } = await params;
  if (slug.startsWith("traseu-") && canonicalVeloRouteAliases.has(slug.slice("traseu-".length))) {
    permanentRedirect(detailHref("route", slug.slice("traseu-".length)));
  }
  if (localAdventurePreview() && slug === "adventure-map") {
    redirect(editorialHref("/adventure-map",{universe:editorialQuery(await searchParams).universe}));
  }
  if (localAdventurePreview() && slug.startsWith("trasee-") && slug !== "trasee-snow") {
    const universe=universeLandings.find(item=>item.routes.directorySlug===slug)?.id;
    if (universe) redirect(browseHref({universe,kind:universe==="marine"?"destination":"route"}));
  }
  if (localAdventurePreview() && slug.startsWith("traseu-")) {
    const concept=universeLandings.flatMap(item=>item.routes.items).find(item=>routeDetailSlug(item.slug)===slug);
    const aliases:Record<string,string>={transalpina:"pasul-urdele",transfagarasan:"lacul-balea","maramures-adventure":"pasul-prislop",
      "valea-doftanei-off-road":"valea-doftanei","muntii-bucegi-atv":"busteni","padurea-calimani":"vatra-dornei","tara-lapusului-adventure":"targu-lapus",
      "marine-delta-dunarii":"sulina","marine-lacul-bicaz":"lacul-izvorul-muntelui","marine-lacul-colibita":"lacul-colibita","marine-marea-neagra":"constanta"};
    if (concept) redirect(detailHref("destination",aliases[concept.slug]??concept.slug));
  }
  if (slug === "trasee-snow") return <AdventureLanding universe="snow" scoped/>;
  const snowConcept = universeLandings.find(item=>item.id==="snow")?.routes.items.find(item=>routeDetailSlug(item.slug)===slug);
  if (snowConcept) {
    const destination=await adventureRead(client=>client.detail("destination",snowConcept.slug));
    if (destination.data) return <AdventureDetail item={destination.data}/>;
  }
  if (slug === "adventure-club") permanentRedirect(editorialHref(clubPath, { universe:editorialQuery(await searchParams).universe }));
  if (slug === "evenimente") {
    const query = await searchParams;
    const target = new URLSearchParams();
    const { universe } = editorialQuery(query);
    if (universe) target.set("univers", universe);
    if (typeof query.previzualizare === "string") target.set("previzualizare", query.previzualizare);
    permanentRedirect("/evenimente" + (target.size ? "?" + target : ""));
  }
  if (slug === "articole") permanentRedirect(journalPath);
  if (editorialRepository.get(slug)) permanentRedirect(articlePath(slug));
  const season = editorialRepository.season(slug);
  if (season) permanentRedirect(seasonPath(season.slug));
  const journal = universeLandings.find(({ id }) => "articole-" + id === slug);
  if (journal) permanentRedirect(editorialHref(journalPath, { universe: journal.id }));
  if (slug === "build-your-kit") permanentRedirect(kitPath);
  if (slug === "my-garage") permanentRedirect("/my-garage");
  if (slug === "despre-noi") permanentRedirect("/despre-noi");
  const landing = universeLandings.find(({ id }) => id === slug);
  if (landing) permanentRedirect(universeHref(landing.id));
  if (allProducts.some((product) => product.slug === slug)) permanentRedirect(productHref(slug));
  const entry = entries.find((item) => item.slug === slug);
  if (!entry) notFound();

  return (
    <main className="shell detail" id="continut">
      <Link className="detail-back" href="/">← Prima pagină</Link>
      <p className="eyebrow">{entry.eyebrow}</p>
      <h1>{entry.title}</h1>
      <p>{entry.text}</p>
      {entry.file && <div className={"detail-photo" + (entry.file.startsWith("products/") ? " detail-product" : "")}>
        <Photo file={entry.file} alt={entry.fileAlt} sizes="(max-width: 760px) 92vw, 760px" />
      </div>}
      <div className="detail-links">{entry.links.map((link) => <ArrowLink key={link.href} href={link.href}>{link.name}</ArrowLink>)}</div>
    </main>
  );
}
