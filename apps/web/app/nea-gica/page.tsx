import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { loadDailyTips, neaGicaArchive, neaGicaPortrait, presentDailyTip } from "../../lib/nea-gica";
import "./archive.css";

export const metadata: Metadata = {
  title: "Nea Gică · Sfatul zilei",
  description: "Sfaturi practice de la Nea Gică pentru echipament, întreținere, pilotaj și pregătirea turelor.",
  alternates: { canonical: neaGicaArchive },
};

const pageSize = 12;
const archiveDate = new Intl.DateTimeFormat("ro-RO", { dateStyle: "long", timeZone: "Europe/Bucharest" });
const pageHref = (page: number) => page === 1 ? neaGicaArchive : `${neaGicaArchive}?pagina=${page}`;

export default async function NeaGicaArchive({ searchParams }: {
  searchParams: Promise<{ pagina?: string | string[] }>;
}) {
  const { pagina } = await searchParams;
  const page = typeof pagina === "string" && /^\d+$/.test(pagina)
    ? Math.max(1, Math.min(Math.floor(2147483647 / pageSize), Number(pagina)))
    : 1;
  const results = await loadDailyTips(pageSize, (page - 1) * pageSize);

  return (
    <main id="continut" className="shell nea-archive">
      <header className="site-panel nea-archive-header">
        <div className="nea-archive-portrait">
          <Image src={neaGicaPortrait} alt="Nea Gică în atelier" fill unoptimized />
        </div>
        <div className="nea-archive-intro">
          <p className="eyebrow">Sfatul zilei</p>
          <h1 className="site-page-title">Sfaturi de la Nea Gică</h1>
        </div>
      </header>
      {!results && <p className="site-panel nea-archive-message">Sfaturile sunt momentan indisponibile.</p>}
      {results && (
        <>
          {results.items.length ? (
            <ol className="nea-archive-list">
              {results.items.map(presentDailyTip).map(tip => (
                <li className="site-panel nea-archive-tip" key={tip.id} id={tip.id}>
                  <article>
                    <header className="nea-archive-tip-header">
                      <p>{tip.universeLabel} · {tip.categoryLabel}</p>
                      <time dateTime={tip.publishedAt}>{archiveDate.format(new Date(tip.publishedAt))}</time>
                    </header>
                    <h2>{tip.headline}</h2>
                    <p className="nea-archive-content">{tip.content}</p>
                  </article>
                </li>
              ))}
            </ol>
          ) : (
            <p className="site-panel nea-archive-message">
              {page === 1 ? "Încă nu sunt sfaturi publicate." : "Nu sunt sfaturi pe această pagină."}
            </p>
          )}
          {(page > 1 || results.hasMore) && (
            <nav className="nea-archive-pagination" aria-label="Paginare sfaturi">
              {page > 1 && <Link className="site-action" href={pageHref(page - 1)}><ArrowLeft aria-hidden="true" /> Pagina anterioară</Link>}
              {results.hasMore && <Link className="site-action" href={pageHref(page + 1)}>Pagina următoare <ArrowRight aria-hidden="true" /></Link>}
            </nav>
          )}
        </>
      )}
    </main>
  );
}
