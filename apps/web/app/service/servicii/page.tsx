import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ServiceCategoryGrid } from "../../../components/service/landing";
import { serviceCataloguePath, servicePath } from "../../../lib/service/config";
import "../service.css";

export const metadata: Metadata = {
  title: "Serviciile atelierului",
  description: "Explorează serviciile atelierului EST BIKE pentru întreținere, reparații, personalizare și pregătire sezonieră.",
  alternates: { canonical: serviceCataloguePath },
};

export default function ServiceCataloguePage() {
  return <main id="continut" className="svc-page">
    <div className="shell svc-catalogue">
      <header className="svc-catalogue-header">
        <Link href={servicePath} className="site-action"><ArrowLeft aria-hidden="true" />Service &amp; Workshop</Link>
        <h1 className="site-page-title">Serviciile noastre</h1>
      </header>
      <ServiceCategoryGrid />
    </div>
  </main>;
}
