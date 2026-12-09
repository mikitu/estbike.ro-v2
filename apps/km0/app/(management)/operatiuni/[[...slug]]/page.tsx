import { notFound } from "next/navigation";
import { ApiFailure, Feedback, Shell } from "../../../../components/management";
import { Catalogue } from "../../../../features/catalogue";
import { Dashboard } from "../../../../features/dashboard";
import { CompatibilityHeading, GlobalCompatibility } from "../../../../features/global-compatibility";
import { OperationalData } from "../../../../features/inventory";
import { InventoryHeading } from "../../../../features/inventory-centre";
import { Products } from "../../../../features/products";
import { PromotionCentre, PromotionHeading } from "../../../../features/promotions/centre";
import { CatalogueHeading } from "../../../../features/product-catalogue";
import { BrandManager, BrandManagerHeading } from "../../../../features/brand-manager";
import { CatalogueTaxonomy, TaxonomyHeading } from "../../../../features/catalogue-taxonomy";
import { SupplierHeading, SupplierHub } from "../../../../features/supplier-hub";
import { Requests } from "../../../../features/requests";
import { isWebsiteSection, WebsiteContent } from "../../../../features/website-content";
import { canOpen, findEntry, routeFor } from "../../../../lib/navigation";
import { requireSession } from "../../../../lib/session";

type PageProps = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ManagementPage({ params, searchParams }: PageProps) {
  const { slug = [] } = await params;
  const [section = "dashboard", id] = slug;
  const context = findEntry(section);
  if (!context || slug.length > 2) notFound();
  const session = await requireSession();
  const path = routeFor(section);
  const query = Object.fromEntries(Object.entries(await searchParams).map(([key, value]) => [key, typeof value === "string" ? value : undefined]));
  if (!canOpen(context.entry, session.principal)) {
    return <Shell principal={session.principal} active={section}><Feedback title="Acces restricționat">
      Contul tău nu are permisiunile pentru această secțiune.
    </Feedback></Shell>;
  }
  if (!context.entry.permissions) {
    return <Shell principal={session.principal} active={section}><Feedback title="În pregătire">
      Această secțiune are nevoie de funcționalitate suplimentară în API.
    </Feedback></Shell>;
  }
  const inventory = section === "stocuri" || section === "miscari";
  const options = { ...session, path, id, query };
  let content;
  try {
    if (isWebsiteSection(section)) content = await WebsiteContent({ ...options, section });
    else switch (section) {
      case "dashboard":
      case "rapoarte":
        content = await Dashboard({ ...options, report: section === "rapoarte" });
        break;
      case "solicitari":
      case "service":
      case "programari":
        content = await Requests({ ...options, sales: section === "solicitari", confirmed: section === "programari" });
        break;
      case "clienti":
      case "producatori":
      case "vehicule":
        content = await Catalogue({ ...options, section, offset: query.offset, limit: query.limit });
        break;
      case "categorii":
        content = await CatalogueTaxonomy(options);
        break;
      case "marci-produse":
        content = await BrandManager(options);
        break;
      case "produse":
        content = await Products(options);
        break;
      case "promotii":
        content = await PromotionCentre(options);
        break;
      case "compatibilitate":
        content = await GlobalCompatibility(options);
        break;
      case "furnizori":
        content = await SupplierHub(options);
        break;
      case "importuri":
      case "curs-valutar":
      case "preturi":
      case "locatii":
      case "miscari":
      case "stocuri":
        content = await OperationalData({ ...options, section });
        break;
    }
  } catch (error) {
    const failure = <ApiFailure error={error} retry={path} />;
    if (section === "categorii") content = <div className="taxonomy"><TaxonomyHeading />{failure}</div>;
    else if (section === "marci-produse") content = <div className="taxonomy"><BrandManagerHeading />{failure}</div>;
    else if (section === "compatibilitate") content = <div className="taxonomy"><CompatibilityHeading />{failure}</div>;
    else if (section === "furnizori") content = <div className="taxonomy"><SupplierHeading />{failure}</div>;
    else if (section === "promotii") content = <div className="taxonomy promotion-centre"><PromotionHeading />{failure}</div>;
    else if (section === "produse" && (!id || id === "nou")) content = <div className="taxonomy catalogue-centre"><CatalogueHeading />{failure}</div>;
    else if (inventory) content = <div className="taxonomy inventory-centre"><InventoryHeading movements={section === "miscari"} />{failure}</div>;
    else content = failure;
  }
  const createHeadings: Record<string, string> = {
    produse: "Produs nou",
    importuri: "Import nou", "curs-valutar": "Curs valutar nou", preturi: "Preț nou",
  };
  const subHeadings: Record<string, string> = { "regula-noua": "Regulă de preț nouă", ajustare: "Ajustare de stoc", "depozit-nou": "Depozit nou" };
  const heading = id === "nou" ? createHeadings[section] : id ? subHeadings[id] : undefined;
  const directory = inventory || section === "categorii" || section === "marci-produse" || section === "compatibilitate" || section === "furnizori" || section === "promotii";
  return <Shell principal={session.principal} active={section} heading={heading} customHeading={directory || section === "produse"}>{!directory && query.salvat === "1" && <p className="notice" role="status">Modificarea a fost salvată.</p>}{content}</Shell>;
}
