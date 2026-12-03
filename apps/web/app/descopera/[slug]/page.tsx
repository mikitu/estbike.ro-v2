import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLink, Photo } from "../../../components/visuals";
import { articles, catalogueSearch, discover, features, priceInLei, products, shop, stores, universes } from "../../../lib/home";

const entries = [
  ...universes.map((item) => ({ slug: item.slug, title: "Universul " + item.name, eyebrow: item.disciplines, text: item.summary, file: item.image, links: [{ name: "Vezi echipamentul", href: "/#echipamente" }, { name: "Deschide magazinul", href: catalogueSearch(item.name === "MOTO" ? "moto" : "bicicleta") }] })),
  ...products.map((item) => ({ slug: item.slug, title: item.name, eyebrow: "Produs demonstrativ", text: priceInLei(item.price) + " · " + item.rating + "/5 · " + item.reviews + " recenzii demonstrative. Consultă magazinul pentru informații comerciale.", file: "products/" + item.slug + "-hd.webp", links: [{ name: "Caută produsul în magazin", href: catalogueSearch(item.name) }] })),
  ...articles.map((item) => ({ slug: item.slug, title: item.title, eyebrow: item.category, text: item.summary, file: "editorial/" + item.slug + ".webp", links: [{ name: "Toate articolele", href: discover("articole") }] })),
  ...features.map((item) => ({ slug: item.slug, title: item.name, eyebrow: "În pregătire", text: item.summary, file: "", links: [] })),
  ...stores.map((item) => ({ slug: item.slug, title: item.name, eyebrow: "Magazine Est Bike Adventure", text: item.address + " · Imagine conceptuală.", file: "stores/" + item.slug + "-hd.webp", links: [{ name: "Deschide locația pe hartă", href: item.map }, { name: "Contact", href: shop + "/contact/" }] })),
  { slug: "evenimente", title: "Calendar de evenimente", eyebrow: "Ride Together · În pregătire", text: "Calendarul de ture și evenimente va fi disponibil odată cu lansarea secțiunii Ride Together.", file: "community/ride-together.webp", links: [] },
  { slug: "articole", title: "Adventure Hub", eyebrow: "Articole & ghiduri", text: "Trasee, ghiduri, review-uri și povești din comunitate.", file: "", links: articles.map((item) => ({ name: item.title, href: discover(item.slug) })) },
];

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return entries.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const entry = entries.find((item) => item.slug === slug);
  return entry ? { title: entry.title, description: entry.text } : {};
}

export default async function DiscoverPage({ params }: PageProps) {
  const { slug } = await params;
  const entry = entries.find((item) => item.slug === slug);
  if (!entry) notFound();

  return (
    <main className="shell detail" id="continut">
      <Link className="detail-back" href="/">← Prima pagină</Link>
      <p className="eyebrow">{entry.eyebrow}</p>
      <h1>{entry.title}</h1>
      <p>{entry.text}</p>
      {entry.file && <div className={"detail-photo" + (entry.file.startsWith("products/") ? " detail-product" : "")}>
        <Photo file={entry.file} sizes="(max-width: 760px) 92vw, 760px" />
      </div>}
      <div className="detail-links">{entry.links.map((link) => <ArrowLink key={link.href} href={link.href}>{link.name}</ArrowLink>)}</div>
    </main>
  );
}
