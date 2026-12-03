import Link from "next/link";
import { Clock3, Route } from "lucide-react";
import { articles, discover } from "../lib/home";
import { ArrowLink, Photo } from "./visuals";

export function AdventureHub() {
  return (
    <section className="shell adventure-hub" id="adventure-hub" aria-labelledby="hub-title">
      <div className="section-head">
        <h2 id="hub-title">Adventure Hub</h2>
        <p>Trasee, ghiduri, review-uri și povești din comunitate.</p>
        <ArrowLink href={discover("articole")}>Explorează toate articolele</ArrowLink>
      </div>
      <div className="editorial-grid">
        {articles.map((article) => (
          <article key={article.slug}>
            <Link className="editorial-card" href={discover(article.slug)}>
              <Photo file={"editorial/" + article.slug + ".webp"} sizes="(max-width: 640px) max(425px, 92vw), (max-width: 1024px) 325px, 32vw" />
              <div className="editorial-copy">
                <span className="editorial-badge">{article.category}</span>
                <h3>{article.title}</h3>
                <p><Clock3 size={13} /> {article.minutes} min citire{article.gpx && <span className="gpx"><Route size={13} /> GPX la lansare</span>}</p>
              </div>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
