import Image from "next/image";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { asset, discover, features } from "../lib/home";
import { ExperienceBanner } from "./experience-banner";

export function RideTogether() {
  return (
    <ExperienceBanner actionIcon={<CalendarDays size={18} aria-hidden="true" />} content={{
      eyebrow: "Ride Together",
      heading: ["Comunitate,", "evenimente, ture"],
      description: ["Hai cu noi la următoarea aventură!"],
      image: "community/ride-together.webp",
      imageAlt: "",
      action: { label: "Vezi calendarul de evenimente", href: "/evenimente" },
    }} />
  );
}

export function PlatformFeatures() {
  return (
    <section className="features textured" aria-label="Platforma Adventure, în pregătire">
      <ul className="shell features-grid">
        {features.map((feature) => (
          <li key={feature.slug}>
            <Link className="feature-card" href={discover(feature.slug)}>
              <Image src={asset("icons/" + feature.icon + ".svg")} alt="" width={40} height={40} unoptimized />
              <div><h2>{feature.name}</h2><p>{feature.summary}</p></div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
