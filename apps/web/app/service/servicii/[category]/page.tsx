import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Check } from "lucide-react";
import { Photo } from "../../../../components/visuals";
import { serviceCategoryDetails } from "../../../../lib/service/category-details";
import { serviceCataloguePath, serviceCategories, serviceCategoryHref, serviceHref } from "../../../../lib/service/config";
import "../../service.css";

type Props = { params: Promise<{ category: string }> };

export function generateStaticParams() {
  return serviceCategories.map(({ id }) => ({ category: id }));
}

async function getCategory(params: Props["params"]) {
  const { category } = await params;
  const entry = serviceCategories.find(({ id }) => id === category);
  if (!entry) notFound();
  return entry;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, title, description } = await getCategory(params);
  return {
    title,
    description: description + " la atelierul EST BIKE.",
    alternates: { canonical: serviceCategoryHref(id) },
  };
}

export default async function ServiceCategoryPage({ params }: Props) {
  const { id, title, image } = await getCategory(params);
  const { intro, jobs } = serviceCategoryDetails[id];

  return <main id="continut" className="svc-page">
    <div className="shell svc-catalogue">
      <Link href={serviceCataloguePath} className="site-action"><ArrowLeft aria-hidden="true" />Toate serviciile</Link>
      <header className="site-panel svc-detail-hero">
        <div className="svc-detail-copy">
          <h1 className="site-page-title">{title}</h1>
          <p>{intro}</p>
          <Link href={serviceHref("programare", { serviciu: id })} className="site-action site-action-primary">
            <CalendarDays aria-hidden="true" />Solicită o programare
          </Link>
        </div>
        <div className="svc-detail-image">
          <Photo file={"services/service-" + image + ".webp"} sizes="(max-width: 720px) 93vw, (max-width: 1920px) 46vw, 893px" preload />
        </div>
      </header>
      <section className="svc-detail-jobs" aria-labelledby="svc-jobs-title">
        <h2 className="site-section-title" id="svc-jobs-title">Exemple de lucrări</h2>
        <ul>
          {jobs.map(job => <li key={job}><Check aria-hidden="true" />{job}</li>)}
        </ul>
        <p>Echipa confirmă lucrările disponibile pentru vehiculul tău înainte de programare.</p>
      </section>
    </div>
  </main>;
}
