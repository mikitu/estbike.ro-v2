import { SupplierNews } from "../../../../features/supplier-hub/news";
import { AdventureWorkspace } from "../../../../features/adventure/workspace";
import { sections as adventureSections, type AdventureSection } from "../../../../features/adventure/config";
import { TechnicalTeam } from "../../../../features/workshop/team";
import { Parts, ServiceHistory } from "../../../../features/workshop/parts-history";
import { Quotations } from "../../../../features/workshop/quotations";
import { Jobs } from "../../../../features/workshop/jobs";
import { ServiceIntake } from "../../../../features/workshop/intake";
import { WorkshopPlanning } from "../../../../features/workshop/planning";
import { Library } from "../../../../features/showroom/library";
import { notFound, redirect, unstable_rethrow } from "next/navigation";
import { ApiFailure, Feedback, Shell } from "../../../../components/management";
import { Showroom } from "../../../../features/showroom/detail";
import { Breadcrumb, DirectoryHeading } from "../../../../features/showroom/directory";
import { Catalogue } from "../../../../features/catalogue";
import { DigitalActivity } from "../../../../features/digital-activity";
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
import { CommercialOffers } from "../../../../features/operational-work";
import { SalesRegister } from "../../../../features/sales-register";
import { ReferencesConfig } from "../../../../features/references-config";
import { StaffOperations } from "../../../../features/staff-operations";
import { Requests } from "../../../../features/requests";
import { canOpen, findEntry, routeFor } from "../../../../lib/navigation";
import { developmentAutoLogin, readSession, requireSession } from "../../../../lib/session";

type PageProps = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ManagementPage({ params, searchParams }: PageProps) {
  const { slug = [] } = await params;
  const [section = "dashboard", id] = slug;
  const context = findEntry(section);
  if (!context || slug.length > 2) notFound();
  if (section === "noutati-furnizori" && await developmentAutoLogin() && !await readSession()) {
    redirect("/acces/dezvoltare?next=noutati-furnizori");
  }
  const session = await requireSession();
  const path = routeFor(section);
  const query = Object.fromEntries(Object.entries(await searchParams).map(([key, value]) => [key, typeof value === "string" ? value : undefined]));
  if (!canOpen(context.entry, session.principal)) {
    return <Shell principal={session.principal} active={section}><Feedback title="Acces restricționat">
      Contul tău nu are permisiunile pentru această secțiune.
    </Feedback></Shell>;
  }
  if (section === "performanta-catalog") redirect("/operatiuni/produse?view=rapoarte");
  if (!context.entry.permissions) {
    return <Shell principal={session.principal} active={section}><Feedback title="În pregătire">
      Această secțiune are nevoie de funcționalitate suplimentară în API.
    </Feedback></Shell>;
  }
  const showroomKinds = { producatori:"manufacturers",vehicule:"models",variante:"configurations",listari:"listings" } as const;
  const showroomKind = showroomKinds[section as keyof typeof showroomKinds];
  const inventory = section === "stocuri" || section === "miscari";
  const options = { ...session, path, id, query };
  let content;
  try {
    if (section in adventureSections) content = await AdventureWorkspace({ ...options, section: section as AdventureSection });
    else switch (section) {
      case "dashboard":
      case "rapoarte":
        content = await Dashboard({ ...options, report: section === "rapoarte" });
        break;
      case "activitate": case "audit": case "sarcini": case "notificari": case "utilizatori":
      case "roluri": case "performanta-service":
        content = await StaffOperations({ ...options,section });
        break;
      case "activitate-digitala":
        content = await DigitalActivity(options);
        break;
      case "echipa":
        content = await TechnicalTeam(options);
        break;
      case "comenzi": case "retururi": case "performanta-vanzari": case "activitate-clienti":
        content = await SalesRegister({ ...options,section });
        break;
      case "ordine":
        content = await Jobs(options);
        break;
      case "devize":
        content = await Quotations(options);
        break;
      case "consumabile":
        content = await Parts(options);
        break;
      case "istoric":
        content = await ServiceHistory(options);
        break;
      case "oem": case "documente":
        content = await Library({ ...options,kind:section==="oem"?"oem":"documents" });
        break;
      case "configurare": case "integrari":
        content = await ReferencesConfig({ ...options,section });
        break;
      case "oferte":
        content = await CommercialOffers(options);
        break;
      case "calendar": case "programari":
        content = await WorkshopPlanning({ ...options,variant:section==="calendar"?"calendar":"appointments" });
        break;
      case "service":
        content = await ServiceIntake(options);
        break;
      case "solicitari":
        content = await Requests({ ...options, sales: true, confirmed: false });
        break;
      case "producatori": case "vehicule": case "variante": case "listari":
        content = await Showroom({ ...options,kind:showroomKind! });
        break;
      case "clienti":
        content = await Catalogue({ ...options, offset: query.offset, limit: query.limit });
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
      case "noutati-furnizori":
        content = await SupplierNews(options);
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
    unstable_rethrow(error);
    const failure = <ApiFailure error={error} retry={path} />;
    if (showroomKind) content = <div className="taxonomy"><Breadcrumb kind={showroomKind}/><DirectoryHeading kind={showroomKind}/>{failure}</div>;
    else if (section === "categorii") content = <div className="taxonomy"><TaxonomyHeading />{failure}</div>;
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
  const directory = section === "noutati-furnizori" || section in adventureSections || ["ordine","devize","consumabile","istoric","echipa"].includes(section) || section==="service" || section==="calendar" || section==="programari" || section==="oem" || section==="documente" || Boolean(showroomKind) || inventory || section === "categorii" || section === "marci-produse" || section === "compatibilitate" || section === "furnizori" || section === "promotii";
  return <Shell principal={session.principal} active={section} heading={heading} customHeading={directory || section === "produse"}>{!directory && query.salvat === "1" && <p className="notice" role="status">Modificarea a fost salvată.</p>}{content}</Shell>;
}
