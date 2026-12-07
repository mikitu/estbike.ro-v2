import type { Metadata } from "next";
import { ServiceBenefits, ServiceCategories, ServiceExperience, ServiceHero, ServiceInformation, ServiceUniverses, WorkshopShowcase } from "../../components/service/landing";
import "./service.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Service & Workshop — Întreținere și reparații | EST BIKE ADVENTURE" },
  description: "Descoperă opțiunile de întreținere, reparații și pregătire pentru vehiculul tău și discută cu echipa EST BIKE ADVENTURE.",
  alternates: { canonical: "/service" },
  openGraph: {
    locale: "ro_RO", title: "Service & Workshop | EST BIKE ADVENTURE",
    description: "Întreținere, reparații și pregătire pentru următoarea aventură.",
    images: [{ url: "/assets/hero/service-hero.webp", alt: "Ilustrație conceptuală cu mecanic în atelier" }],
  },
};

export default function ServicePage() {
  return <main id="continut" className="svc-page">
    <ServiceHero />
    <ServiceBenefits />
    <ServiceCategories />
    <ServiceInformation />
    <ServiceUniverses />
    <WorkshopShowcase />
    <ServiceExperience />
  </main>;
}
