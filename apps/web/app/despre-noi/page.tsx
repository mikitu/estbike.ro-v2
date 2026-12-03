import type { Metadata } from "next";
import { AboutHero, BrandManifestoBanner, BrandPillars, BrandStory, BrandValues } from "../../components/about";
import { aboutContent } from "../../lib/about";
import { asset } from "../../lib/home";
import "./about.css";

export const metadata: Metadata = {
  title: { absolute: aboutContent.title },
  description: aboutContent.description,
  alternates: { canonical: "/despre-noi" },
  openGraph: {
    title: aboutContent.title,
    description: aboutContent.description,
    url: "/despre-noi",
    locale: "ro_RO",
    type: "website",
    siteName: "Est Bike Adventure",
    images: [{ url: asset(aboutContent.hero.image), alt: aboutContent.hero.imageAlt }],
  },
};

export default function AboutPage() {
  return (
    <main id="continut" className="about-page">
      <AboutHero />
      <BrandPillars />
      <BrandStory />
      <BrandValues />
      <BrandManifestoBanner />
    </main>
  );
}
