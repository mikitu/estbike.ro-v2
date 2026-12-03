import Image from "next/image";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { asset, discover, features } from "../lib/home";
import { ArrowLink, Photo } from "./visuals";

export function RideTogether() {
  return (
    <section className="community" id="comunitate" aria-labelledby="community-title">
      <Photo file="community/ride-together.webp" sizes="(max-width: 640px) max(690px, 100vw), 100vw" />
      <div className="shell community-inner">
        <div>
          <p className="eyebrow">Ride Together</p>
          <h2 id="community-title">Comunitate,<br />evenimente, ture</h2>
          <p>Hai cu noi la următoarea aventură!</p>
        </div>
        <ArrowLink href={discover("evenimente")} className="button button-outline"><CalendarDays size={18} /> <span>Vezi calendarul de evenimente</span></ArrowLink>
      </div>
    </section>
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
