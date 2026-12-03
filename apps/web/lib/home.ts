export const shop = "https://estbike.ro";
export const shopSearch = shop + "/echipamente/catalogsearch/result/";
export const shopAccount = shop + "/echipamente/customer/account/login/";
export const shopCart = shop + "/echipamente/checkout/cart/";
export const asset = (file: string) => "/assets/" + file;
export const discover = (slug: string) => "/descopera/" + slug;
export const catalogueSearch = (query: string) => shopSearch + "?q=" + encodeURIComponent(query);

export const universes = [
  { slug: "moto", name: "MOTO", disciplines: "Adventure · Touring · Street · Off-road", image: "universes/moto.webp", summary: "Descoperă echipamentul pentru ture adventure, distanțe lungi, oraș și off-road." },
  { slug: "velo", name: "VELO", disciplines: "MTB · Road · Gravel · E-Bike · Urban", image: "universes/velo.webp", summary: "Explorează biciclete și echipamente pentru poteci, șosea, gravel și naveta prin oraș." },
];

function category(slug: string, name: string, path?: string) {
  return { slug, name, href: path ? shop + "/echipamente/echipamente/" + path + ".html" : catalogueSearch(name) };
}

export const categories = [
  category("casti", "Căști", "casti"),
  category("imbracaminte", "Îmbrăcăminte", "geci"),
  category("incaltaminte", "Încălțăminte", "cizme-ghete"),
  category("manusi", "Mănuși", "manusi"),
  category("protectie", "Protecție", "protectii"),
  category("bagaje", "Bagaje"),
  category("accesorii", "Accesorii", "accesorii"),
  category("piese-consumabile", "Piese & Consumabile"),
];

export interface Product {
  slug: string;
  name: string;
  price: number;
  rating: number;
  reviews: number;
  badge?: string;
}

export const products: Product[] = [
  { slug: "shoei-hornet-adv", name: "Shoei Hornet ADV", price: 2499, rating: 4.5, reviews: 24, badge: "NOU" },
  { slug: "revit-sand-4-h2o", name: "REV’IT! Sand 4 H2O", price: 1799, rating: 5, reviews: 18, badge: "BESTSELLER" },
  { slug: "sidi-adventure-2", name: "Sidi Adventure 2 Gore-Tex", price: 1499, rating: 4.5, reviews: 31, badge: "−10%" },
  { slug: "kriega-r30", name: "Kriega R30", price: 1099, rating: 4.5, reviews: 12 },
  { slug: "trek-fuel-ex-8", name: "Trek Fuel EX 8", price: 18999, rating: 4.5, reviews: 27 },
];

export const priceInLei = (price: number) =>
  new Intl.NumberFormat("ro-RO", { useGrouping: "always" }).format(price) + " lei";

export const articles = [
  { slug: "traseu-montan", category: "Trasee", title: "Top 5 trasee moto de adventure din România", minutes: 12, gpx: true, summary: "Un preview al rubricii de trasee moto. Fișele de traseu și fișierele GPX vor fi disponibile odată cu lansarea Adventure Map." },
  { slug: "review-casca", category: "Review", title: "Test: Shoei Hornet ADV — partenerul perfect de touring?", minutes: 8, gpx: false, summary: "Un preview al rubricii de review-uri. Aici va apărea testul complet, cu observații despre confort, ventilație și utilizarea în ture lungi." },
  { slug: "ghid-mtb", category: "Ghid", title: "Cum îți alegi bicicleta MTB potrivită, în funcție de stilul tău", minutes: 10, gpx: false, summary: "Pornește de la terenul pe care mergi cel mai des. Pentru poteci rapide, uită-te la bicicletele XC. Pentru coborâri tehnice, compară geometria și cursa suspensiei modelelor trail și enduro. Verifică apoi ghidul de mărimi al producătorului." },
];

export const features = [
  { slug: "build-your-kit", icon: "kit", name: "Build Your Kit", summary: "Configurează echipamentul perfect pentru stilul tău de riding." },
  { slug: "my-garage", icon: "garage", name: "My Garage", summary: "Adaugă motocicleta sau bicicleta ta și primește recomandări relevante." },
  { slug: "adventure-map", icon: "map", name: "Adventure Map", summary: "Descoperă trasee moto și velo din toată România." },
  { slug: "adventure-club", icon: "club", name: "Adventure Club", summary: "Devino membru, adună puncte și bucură-te de beneficii exclusive." },
];

export const stores = [
  { slug: "constanta", name: "Constanța", address: "Str. Medeea nr. 1A, Constanța", map: "https://maps.app.goo.gl/jUXJJPKzWC17r7Y79" },
  { slug: "campina", name: "Câmpina", address: "Str. Selimbar nr. 10, Brebu Mânăstirei", map: "https://maps.app.goo.gl/FxB1eg31NvkteFLC8" },
];

type MenuLink = { name: string; href: string };
export const navigation: { name: string; links: MenuLink[] }[] = [
  ...universes.map(({ slug, name, disciplines }) => ({
    name,
    links: [{ name: "Universul " + name, href: discover(slug) }, ...disciplines.split(" · ").map((name) => ({ name, href: catalogueSearch(name) }))],
  })),
  { name: "Echipamente", links: categories },
  { name: "Adventure Hub", links: [{ name: "Articole & Ghiduri", href: "/#adventure-hub" }, { name: "Adventure Map", href: discover("adventure-map") }, { name: "Review-uri", href: discover("review-casca") }] },
  { name: "Comunitate", links: [{ name: "Evenimente", href: discover("evenimente") }, { name: "Adventure Club", href: discover("adventure-club") }] },
  { name: "Despre noi", links: [{ name: "Magazine", href: "/#magazine" }, { name: "Contact", href: shop + "/contact/" }] },
];

export const footerGroups = [
  { name: "Shopping", links: [{ name: "Moto", href: discover("moto") }, { name: "Velo", href: discover("velo") }, { name: "Echipamente", href: "/#echipamente" }, { name: "Oferte", href: "/#adventure-picks" }] },
  { name: "Adventure Hub", links: [...navigation[3].links, { name: "Evenimente", href: discover("evenimente") }] },
  { name: "Despre noi", links: [{ name: "Est Bike Adventure SRL", href: shop + "/contact/" }, ...navigation[5].links, { name: "0371 238 443", href: "tel:+40371238443" }] },
  { name: "Utile", links: [
    { name: "Livrare", href: shop + "/livrare-si-plata" },
    { name: "Retur", href: shop + "/anulare-comanda-si-retur" },
    { name: "Garanție", href: shop + "/termenii-si-conditiile" },
    { name: "Termeni & Condiții", href: shop + "/termenii-si-conditiile" },
    { name: "Politica de Confidențialitate", href: shop + "/politica-de-confidentialitate-gdpr" },
  ] },
];
