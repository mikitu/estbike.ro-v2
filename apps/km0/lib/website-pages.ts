export const websiteAreas = {
  general: "Pagini generale",
  showroom: "Showroom",
  universuri: "Universuri",
  magazine: "Magazin online",
  atelier: "Service",
  adventure: "Adventure",
  personal: "Cont și My Garage"
} as const;

type Operation = { section: string; label: string };
type Page = {
  id: string;
  route: string;
  title: string;
  area: keyof typeof websiteAreas;
  content: string;
  operations?: readonly Operation[];
};

const manufacturers = { section: "producatori", label: "Administrează producătorii" };
const vehicles = { section: "vehicule", label: "Administrează modelele și variantele" };
const products = { section: "produse", label: "Administrează produsele și SKU-urile" };
const categories = { section: "categorii", label: "Administrează categoriile" };
const locations = { section: "locatii", label: "Administrează locațiile" };
const service = { section: "service", label: "Administrează solicitările service" };
const confirmed = { section: "programari", label: "Vezi programările confirmate" };
const enquiries = { section: "solicitari", label: "Administrează solicitările de ofertă" };
const customers = { section: "clienti", label: "Deschide CRM" };
const compatibility = { section: "compatibilitate", label: "Înregistrează compatibilitatea" };

function universe(id: string, route: string, title: string): Page {
  return { id, route, title, area: "universuri",
    content: "Imagine și text de introducere, secțiuni editoriale, producători, selecții de vehicule și produse.", operations: [manufacturers, vehicles, products] };
}

export const websitePages: readonly Page[] = [
  { id: "homepage", route: "/", title: "Homepage", area: "general",
    content: "Slide-uri, universuri, vehicule și echipamente recomandate, Adventure 365, comunitate și magazine.", operations: [vehicles, products, locations] },
  { id: "despre-noi", route: "/despre-noi", title: "Despre noi", area: "general",
    content: "Prezentarea companiei, povestea, galeria, echipa și datele de contact.", operations: [locations] },
  { id: "cautare", route: "/cautare", title: "Căutare", area: "general",
    content: "Microcopy, sugerări și surse indexate. Rezultatele se generează din resursele pe care API-ul le publică.", operations: [products, vehicles] },
  { id: "descopera", route: "/descopera/[slug]", title: "Pagini de descoperire", area: "general",
    content: "Titluri, conținut, imagini, legături și redirecționări pe slug." },
  universe("moto", "/moto", "Moto"), universe("velo", "/velo", "Velo"), universe("atv-ssv", "/atv-ssv", "ATV și SSV"),
  universe("snow", "/snow", "Snow"), universe("marine", "/marine", "Marine"),
  { id: "showroom", route: "/vehicule", title: "Showroom vehicule", area: "showroom",
    content: "Introducere, filtre, listări promovate, modele și solicitări de ofertă.", operations: [vehicles, manufacturers, enquiries] },
  { id: "marci", route: "/vehicule/marci", title: "Director de producători", area: "showroom", content: "Mărci, logo-uri și universuri asociate.", operations: [manufacturers] },
  { id: "marca", route: "/vehicule/marca/[brandSlug]", title: "Pagină de producător", area: "showroom",
    content: "Prezentare, media, secțiuni de marcă și modele asociate.", operations: [manufacturers, vehicles] },
  { id: "vehicul", route: "/vehicule/[brandSlug]/[modelSlug]", title: "Fișă vehicul", area: "showroom",
    content: "Date tehnice, variante, media, listări, accesorii și solicitări.", operations: [vehicles, compatibility, enquiries] },
  { id: "comparatie", route: "/vehicule/compara", title: "Comparație vehicule", area: "showroom",
    content: "Textele paginii și atributele comparabile. Lista de comparație aparține vizitatorului.", operations: [vehicles] },
  { id: "favorite-vehicule", route: "/vehicule/favorite", title: "Vehicule favorite", area: "showroom",
    content: "Textele și stările goale. Favoritele individuale aparțin contului.", operations: [vehicles] },
  { id: "recomandare", route: "/vehicule/recomandare", title: "Recomandare vehicul", area: "showroom",
    content: "Întrebări, opțiuni și texte. Regulile și rezultatele țin de API.", operations: [vehicles, enquiries] },
  { id: "echipamente", route: "/echipamente", title: "Catalog echipamente", area: "magazine",
    content: "Introducere, categorii, mărci, produse și selecții promovate.", operations: [categories, products] },
  { id: "categorie", route: "/echipamente/[category]", title: "Pagină de categorie", area: "magazine",
    content: "Descriere, imagini, filtre și produse asociate.", operations: [categories, products] },
  { id: "produs", route: "/produse/[slug]", title: "Fișă produs", area: "magazine",
    content: "Descriere, imagini, variante, compatibilitate, recenzii și întrebări.", operations: [products, compatibility] },
  { id: "oferte", route: "/oferte", title: "Oferte și promoții", area: "magazine",
    content: "Campanii, bannere, selecții și perioade de afișare. Reducerile urmează regulile comerciale ale API-ului.", operations: [products] },
  { id: "cos", route: "/cos", title: "Coș", area: "magazine",
    content: "Texte, starea goală și legături utile. Coșurile sunt date tranzacționale." },
  { id: "checkout", route: "/checkout", title: "Checkout", area: "magazine",
    content: "Texte de informare și opțiuni explicative. Tarifele, plățile și validarea comenzilor provin din API." },
  { id: "confirmare", route: "/comanda-confirmata/[orderId]", title: "Confirmare comandă", area: "magazine",
    content: "Texte de confirmare și instrucțiuni. Datele comenzii rămân în fluxul autorizat de comerț." },
  { id: "favorite", route: "/favorite", title: "Produse favorite", area: "magazine",
    content: "Texte, starea goală și recomandări. Favoritele individuale aparțin contului.", operations: [products] },
  { id: "service", route: "/service", title: "Pagina Service", area: "atelier",
    content: "Prezentarea atelierului, servicii, locații, formular și date de contact.", operations: [service, confirmed, locations] },
  { id: "service-sectiune", route: "/service/[section]", title: "Secțiuni și formulare Service", area: "atelier",
    content: "Texte pentru programare, verificare, solicitarea de piese și feedback. Cererile primite au propriul flux.", operations: [service, confirmed] },
  { id: "hub", route: "/adventure-hub", title: "Adventure Hub", area: "adventure",
    content: "Secțiuni editoriale, articole promovate, sezoane și trasee." },
  { id: "articole", route: "/adventure-hub/articole", title: "Director articole", area: "adventure",
    content: "Colecții, categorii, filtre și ordinea editorială." },
  { id: "articol", route: "/adventure-hub/articole/[slug]", title: "Pagină articol", area: "adventure",
    content: "Titlu, text, autor, imagini, SEO și articole asociate." },
  { id: "adventure-365", route: "/adventure-hub/adventure-365", title: "Adventure 365", area: "adventure",
    content: "Selecția anotimpurilor și propunerile de activități." },
  { id: "sezon", route: "/adventure-hub/adventure-365/[season]", title: "Pagină de sezon", area: "adventure",
    content: "Mesaj sezonier, media și selecții de articole, trasee sau echipamente." },
  { id: "harta", route: "/adventure-map", title: "Adventure Map", area: "adventure",
    content: "Trasee, destinații, coordonate, dificultate și puncte de interes." },
  { id: "evenimente", route: "/evenimente", title: "Evenimente și Ride Together", area: "adventure",
    content: "Evenimente, date, descrieri, media și condiții de participare." },
  { id: "club", route: "/adventure-club", title: "Adventure Club", area: "adventure",
    content: "Conținut public, misiuni, beneficii și prezentarea recompenselor." },
  { id: "club-sectiune", route: "/adventure-club/[section]", title: "Secțiuni Adventure Club", area: "adventure",
    content: "Texte și descrierea beneficiilor. Soldul și istoricul punctelor aparțin contului." },
  { id: "kit", route: "/build-your-kit", title: "Build Your Kit", area: "adventure",
    content: "Texte, șabloane, activități și selecții de echipamente.", operations: [products] },
  { id: "kit-salvate", route: "/build-your-kit/salvate", title: "Kituri salvate", area: "personal",
    content: "Textele paginii și starea goală. Kit-urile salvate sunt datele contului." },
  { id: "cont", route: "/cont", title: "Contul clientului", area: "personal",
    content: "Texte și legături de navigare. Datele clientului sunt accesibile prin CRM după permisiuni.", operations: [customers] },
  { id: "cont-comenzi", route: "/cont/comenzi", title: "Comenzile clientului", area: "personal",
    content: "Texte, explicații despre statusuri și starea goală. Comenzile țin de fluxul de comerț." },
  { id: "garage", route: "/my-garage", title: "My Garage", area: "personal",
    content: "Prezentare și stări goale. Vehiculele clientului, service-ul și documentele sunt date personale.", operations: [customers, service] },
  { id: "garage-sectiune", route: "/my-garage/[...segments]", title: "Fișe și secțiuni My Garage", area: "personal",
    content: "Texte pentru vehicul, istoric și documente. Înregistrările individuale sunt administrate în fluxurile autorizate.", operations: [customers, service] },
];

export const websiteShared = {
  navigatie: { title: "Navigație, antet și subsol", content: "Elemente comune afișate în site.", source: "/", sections: ["site-chrome"] },
  campanii: { title: "Bannere și campanii", content: "Bannere și selecții din homepage.", source: "/", sections: ["homepage", "featured-vehicles"] },
  media: { title: "Bibliotecă media", content: "Administrarea fișierelor necesită un API de media." },
} as const;

export function matchesWebsiteRoute(template: string, path: string) {
  if (path === "/") return template === "/";
  if (path.length > 500 || !/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(path)) return false;
  const expected = template.slice(1).split("/");
  const actual = path.slice(1).split("/");
  return expected.every((segment, index) =>
    segment.startsWith("[") ? !!actual[index] : segment === actual[index])
    && (expected.at(-1)?.startsWith("[...") || expected.length === actual.length);
}
