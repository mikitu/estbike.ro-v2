import { sections as adventureSections } from "../features/adventure/config";
import { hasAllPermissions, type Principal } from "./access";

type Entry = { id: string; label: string; permissions?: readonly string[]; children?: readonly Entry[]; partial?: boolean };

const planned = (id: string, label: string): Entry => ({ id, label });
const section = (id: string, label: string, permissions: string[], partial = false): Entry => ({ id, label, permissions, partial });
export const reportPermissions = ["reports.read", "locations.all", "sales.enquiries.read", "workshop.appointments.read"];
const workshopPermissions = ["workshop.appointments.read", "locations.all"];

export const navigation: ReadonlyArray<{ id: string; label: string; entries: readonly Entry[] }> = [
  { id: "general", label: "General", entries: [
    section("dashboard", "Dashboard", []), section("activitate", "Centrul de activitate", []), section("sarcini", "Sarcinile mele", []),
  ] },
  { id: "comercial", label: "Operațiuni comerciale", entries: [
    section("solicitari", "Solicitări și lead-uri", ["sales.enquiries.read"], true),
    section("oferte", "Oferte comerciale", ["sales.enquiries.read"]), section("comenzi", "Comenzi", ["sales.enquiries.read"]), section("retururi", "Retururi", ["sales.enquiries.read"]),
    section("promotii", "Promoții și campanii", ["promotions.read"], true), section("clienti", "Clienți / CRM", ["customers.read"], true),
  ] },
  { id: "showroom", label: "Showroom", entries: [
    section("producatori", "Producători", ["manufacturers.read"], true),
    section("vehicule", "Modele de vehicule", ["vehicles.read"], true),
    section("variante", "Configurații vehicule", ["vehicles.read"]), section("listari", "Listări comerciale", ["vehicles.read"]),
    section("oem", "Accesorii OEM", ["vehicles.read","products.read"]), section("documente", "Documente", ["vehicles.read"]),
  ] },
  { id: "catalog", label: "Catalog și stocuri", entries: [
    section("produse", "Catalog produse", ["products.read"], true), section("categorii", "Categorii și atribute", ["products.read"], true),
    section("marci-produse", "Mărci de produse", ["products.read"]), section("compatibilitate", "Compatibilitate", ["compatibility.review"], true),
    section("furnizori", "Furnizori", ["suppliers.manage"], true),
    section("importuri", "Importuri cataloage", ["imports.read", "pricing.cost.read"], true),
    section("stocuri", "Stocuri și locații", ["inventory.read", "locations.read"], true),
    section("miscari", "Istoricul mișcărilor de stoc", ["inventory.read", "locations.read"]),
    section("preturi", "Prețuri și marje", ["pricing.read"], true),
    section("curs-valutar", "Curs valutar", ["pricing.manage"], true),
  ] },
  { id: "atelier", label: "Service și workshop", entries: [
    section("calendar", "Calendar service", ["workshop.appointments.read"]), section("service", "Solicitări service", workshopPermissions, true),
    section("programari", "Programări", ["workshop.appointments.read"], true), section("ordine", "Ordine de lucru", workshopPermissions),
    section("devize", "Devize", workshopPermissions), section("consumabile", "Piese și consumabile", [...workshopPermissions,"inventory.read","locations.read"]), section("istoric", "Istoric service", workshopPermissions),
    section("echipa", "Echipă tehnică", workshopPermissions),
  ] },
  { id: "digital", label: "Experiența digitală", entries: [
    section("cms", "Website și CMS", ["catalogue.bootstrap.read"], true), section("homepage", "Homepage", ["catalogue.bootstrap.read"], true), section("universuri", "Universuri", ["catalogue.bootstrap.read"], true),
    section("navigatie", "Navigație", ["catalogue.bootstrap.read"], true), section("campanii", "Bannere și campanii", ["catalogue.bootstrap.read"], true), section("hub", "Adventure Hub", ["catalogue.bootstrap.read"], true),
    section("harta", "Adventure Map", ["catalogue.bootstrap.read"], true), section("ride", "Ride Together", ["catalogue.bootstrap.read"], true), section("club", "Adventure Club", ["catalogue.bootstrap.read"], true),
    section("kit", "Build Your Kit", ["catalogue.bootstrap.read"], true), section("media", "Bibliotecă media", ["catalogue.bootstrap.read"], true),
  ] },
  { id: "adventure", label: "Adventure Hub", entries: Object.entries(adventureSections).map(([id,label]) =>
    section(id,label,[id==="adventure-solicitari"?"adventure.enquiries":"adventure.read"])) },
  { id: "analiza", label: "Analiză", entries: [
    section("rapoarte", "Rapoarte și statistici", reportPermissions, true), section("performanta-vanzari", "Performanță comercială", ["sales.enquiries.read","reports.read"]),
    section("performanta-service", "Performanță service", [...workshopPermissions,"reports.read"]), section("performanta-catalog", "Performanță catalog", ["products.read"], true),
    section("activitate-clienti", "Activitate clienți", ["sales.enquiries.read","customers.read"]), planned("activitate-digitala", "Activitate digitală"),
  ] },
  { id: "administrare", label: "Administrare", entries: [
    section("utilizatori", "Utilizatori", ["staff.directory.read"]), section("roluri", "Roluri și permisiuni", ["staff.directory.read"]),
    section("locatii", "Magazine și locații", ["locations.read"]),
    section("integrari", "Integrări", ["staff.integrations.read"]), section("notificari", "Notificări", []), section("audit", "Jurnal de audit", ["staff.audit.read"]),
    section("configurare", "Configurare sistem", ["staff.settings.manage"]),
  ] },
];

export const routeFor = (id: string) => id === "dashboard" ? "/operatiuni" : "/operatiuni/" + id;
export const canOpen = (entry: Entry, principal: Principal) => !entry.permissions || hasAllPermissions(principal, entry.permissions);
export function findEntry(id: string) {
  for (const group of navigation) {
    for (const entry of group.entries) {
      if (entry.id === id && !entry.children) return { entry, group: group.label };
      const child = entry.children?.find((item) => item.id === id);
      if (child) return { entry: child, group: group.label, parent: entry.label };
    }
  }
}
