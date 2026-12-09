import {
  Bike, BookOpen, Compass, Flag, Gauge, LayoutGrid, Map, Package, ShoppingBag,
  SlidersHorizontal, Users, Warehouse, Wrench,
} from "lucide-react";

export const statusOptions = ["Nou", "În lucru", "Confirmat", "Finalizat", "Anulat"] as const;
export type Status = typeof statusOptions[number] | "Publicat" | "Ciornă" | "Activ" | "În stoc" | "Stoc redus";

type RecordItem = {
  id: string;
  name: string;
  context: string;
  status: Status;
};

export const sections = [
  { id: "overview", name: "Prezentare", icon: LayoutGrid, group: "General", action: "Activitatea echipei" },
  { id: "vehicles", name: "Vehicule și mărci", icon: Bike, group: "Comerț și service", action: "Listări din showroom și cereri de ofertă" },
  { id: "catalogue", name: "Echipamente și oferte", icon: Package, group: "Comerț și service", action: "Produse, variante, stoc și promoții" },
  { id: "orders", name: "Comenzi", icon: ShoppingBag, group: "Comerț și service", action: "Comenzi din magazinul online" },
  { id: "service", name: "Service", icon: Wrench, group: "Comerț și service", action: "Programări și solicitări pentru atelier" },
  { id: "customers", name: "Clienți", icon: Users, group: "Comerț și service", action: "Conturi și activitate comercială" },
  { id: "garage", name: "My Garage", icon: Warehouse, group: "Comerț și service", action: "Vehicule și istoric service" },
  { id: "kits", name: "Build Your Kit", icon: SlidersHorizontal, group: "Comerț și service", action: "Configurații și solicitări de consultanță" },
  { id: "universes", name: "Universuri", icon: Compass, group: "Adventure", action: "Paginile celor cinci universuri" },
  { id: "hub", name: "Adventure Hub", icon: BookOpen, group: "Adventure", action: "Articole și campanii Adventure 365" },
  { id: "club", name: "Adventure Club", icon: Flag, group: "Adventure", action: "Membri, misiuni și recompense" },
  { id: "map", name: "Adventure Map", icon: Map, group: "Adventure", action: "Trasee, puncte de interes și evenimente" },
  { id: "site", name: "Conținut site", icon: Gauge, group: "Adventure", action: "Pagina principală, Despre noi și pagini de campanie" },
] as const;

export type SectionId = typeof sections[number]["id"];

export const records: Record<SectionId, RecordItem[]> = {
  overview: [],
  vehicles: [
    { id: "OF-1048", name: "Cerere ofertă · Voge DS900X", context: "Moto · Alex N.", status: "Nou" },
    { id: "OF-1045", name: "Cerere test ride · CFMOTO 450MT", context: "Moto · Dan M.", status: "În lucru" },
    { id: "VH-038", name: "CFMOTO · 450MT", context: "Listare showroom · Moto", status: "Publicat" },
    { id: "BR-012", name: "Royal Enfield", context: "Marcă · Moto", status: "Activ" },
  ],
  catalogue: [
    { id: "EQ-120", name: "Airoh Commander 2", context: "Căști · Moto", status: "În stoc" },
    { id: "EQ-248", name: "Kriega R30", context: "Bagaje · Moto", status: "Stoc redus" },
    { id: "PR-024", name: "Echipare Adventure Touring", context: "Promoție · Moto", status: "Ciornă" },
  ],
  orders: [
    { id: "CMD-3912", name: "Comandă · Echipament touring", context: "2 produse · Curier", status: "Nou" },
    { id: "CMD-3911", name: "Comandă · Accesorii ATV", context: "3 produse · Ridicare", status: "În lucru" },
  ],
  service: [
    { id: "SV-0326", name: "Revizie periodică · Yamaha Ténéré 700", context: "Atelier · Andrei P.", status: "Nou" },
    { id: "SV-0323", name: "Diagnostic · CFMOTO CForce 520", context: "Atelier · Ioana D.", status: "În lucru" },
    { id: "SV-0321", name: "Reglaj transmisie · Trek Fuel EX", context: "Atelier biciclete · Mara R.", status: "Confirmat" },
  ],
  customers: [
    { id: "CL-128", name: "Andrei P.", context: "Client · Service", status: "Activ" },
    { id: "CL-124", name: "Ioana D.", context: "Client · ATV & SSV", status: "Activ" },
  ],
  garage: [
    { id: "GR-091", name: "Yamaha Ténéré 700", context: "Andrei P. · Moto", status: "Activ" },
    { id: "GR-084", name: "CFMOTO CForce 520", context: "Ioana D. · ATV & SSV", status: "Activ" },
  ],
  kits: [
    { id: "KT-016", name: "Kit Adventure Touring", context: "Moto · Vară · 5.000 lei", status: "Nou" },
    { id: "KT-013", name: "Kit pentru primele ture MTB", context: "Velo · Primăvară · 2.000 lei", status: "În lucru" },
  ],
  universes: ["Moto", "Velo", "ATV & SSV", "Snow", "Marine"].map((name, index) => ({
    id: "UN-0" + (index + 1), name, context: "Pagină de univers", status: "Publicat",
  })),
  hub: [
    { id: "ED-057", name: "Cum te pregătești pentru prima tură adventure", context: "Ghid · Moto", status: "Publicat" },
    { id: "ED-054", name: "Adventure 365 · Iarnă", context: "Campanie sezonieră", status: "Ciornă" },
  ],
  club: [
    { id: "AC-009", name: "Prima aventură montană", context: "Misiune · Club", status: "Activ" },
    { id: "AC-008", name: "Voucher service", context: "Recompensă · Club", status: "Ciornă" },
  ],
  map: [
    { id: "MP-021", name: "Circuitul Piatra Craiului", context: "Traseu · Velo", status: "Ciornă" },
    { id: "EV-014", name: "Weekend Adventure EST BIKE", context: "Eveniment · Moto", status: "Ciornă" },
  ],
  site: [
    { id: "PG-001", name: "Pagina principală", context: "Site public", status: "Publicat" },
    { id: "PG-002", name: "Despre noi", context: "Site public", status: "Publicat" },
    { id: "PG-003", name: "Descoperă · Touring", context: "Pagină de campanie", status: "Ciornă" },
  ],
};
