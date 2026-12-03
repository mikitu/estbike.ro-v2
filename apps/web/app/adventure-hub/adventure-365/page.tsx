import type { Metadata } from "next";
import Link from "next/link";
import { Adventure365 } from "../../../components/adventure-365";
import { HubHero } from "../../../components/hub/discovery";
import { hubPath, seasonPath } from "../../../lib/editorial/links";

export const metadata: Metadata = {
  title: "Adventure 365 — Descoperă fiecare anotimp",
  description: "Inspirație pentru echipare, destinații și experiențe în toate anotimpurile.",
  alternates: { canonical: seasonPath() },
  openGraph: { title: "Adventure 365", locale: "ro_RO", images: ["/assets/seasons/primavara.webp"] },
};

export default function SeasonsPage() {
  return <main className="hub-page hub-listing" id="continut">
    <HubHero compact title="Adventure 365" description="Aventura nu are extrasezon." image="seasons/primavara.webp" />
    <div className="hub-shell"><nav className="hub-breadcrumbs" aria-label="Navigare contextuală"><Link href={hubPath}>Adventure Hub</Link><span aria-current="page">Adventure 365</span></nav></div>
    <Adventure365 />
  </main>;
}
