import type { UniverseId } from "../adventure";
import type { SavedVehicle, ServiceRequest, VehicleSnapshot } from "../service/requests";

type AppointmentRequest = Extract<ServiceRequest, { kind: "appointment" }>;
export type GarageAppointment = Pick<AppointmentRequest, "id" | "vehicleId" | "categoryId" | "preferredDate" | "confirmedDate" | "workshopLocationId" | "status" | "createdAt" | "updatedAt"> & {
  vehicle: VehicleSnapshot;
  isDemo: true;
};
export type Reminder = {
  id: string;
  vehicleId: string;
  title: string;
  categoryId: string;
  trigger: "date" | "km" | "hours";
  due: string | number;
  completedAt?: string;
  source: "demo" | "customer";
};
export type ServiceRecord = {
  id: string; vehicleId: string; categoryId: string; title: string; completedAt: string; description: string;
  locationId?: string; mileageKm?: number; serviceRequestId?: string; installedProductIds?: string[];
  source: "workshop-demo" | "customer"; isDemo: true;
};
export const documentTypes = {
  factura: "Factură", fisa: "Fișă service", deviz: "Deviz", garantie: "Garanție", vehicul: "Document vehicul", altele: "Alte documente",
} as const;
export type GarageDocument = {
  id: string; vehicleId: string; recordId?: string; type: keyof typeof documentTypes; title: string; date: string;
  access: "metadata-demo"; isDemo: true;
};

export type GarageData = {
  vehicles: SavedVehicle[];
  appointments: GarageAppointment[];
  reminders: Reminder[];
  history: ServiceRecord[];
  documents: GarageDocument[];
  preferredUniverse?: UniverseId;
};


const ktm: SavedVehicle = {
  id: "demo-ktm-890", definitionId: "demo-ktm-890-adventure-r", type: "motocicletă", manufacturer: "KTM", model: "890 Adventure R", year: "2023",
  mileageKm: 12480, status: "active", image: "garage/garage-ktm-890-adventure-r.webp", isDemo: true,
};
const trek: SavedVehicle = {
  id: "demo-trek-fuel", definitionId: "demo-trek-fuel-ex-8", type: "bicicletă", manufacturer: "Trek", model: "Fuel EX 8", year: "2024",
  mileageKm: 1260, status: "active", image: "garage/garage-trek-fuel-ex-8.webp", isDemo: true,
};
export const demoGarage: GarageData = {
  vehicles: [ktm, trek],
  appointments: [{
    id: "demo-appointment", vehicleId: ktm.id, vehicle: { type: ktm.type, manufacturer: ktm.manufacturer, model: ktm.model, year: ktm.year },
    categoryId: "intretinere", preferredDate: "2027-01-24", status: "awaiting_confirmation", createdAt: "2026-11-20", updatedAt: "2026-11-20", isDemo: true,
  }],
  reminders: [
    { id: "demo-oil", vehicleId: ktm.id, title: "Schimb ulei + filtru", categoryId: "intretinere", trigger: "km", due: 12960, source: "demo" },
    { id: "demo-chain", vehicleId: trek.id, title: "Verificare și ungere lanț", categoryId: "intretinere", trigger: "km", due: 1380, source: "demo" },
  ],
  history: [
    { id: "demo-review", vehicleId: ktm.id, categoryId: "intretinere", title: "Revizie generală", completedAt: "2026-10-12", locationId: "constanta", description: "Exemplu de fișă cu verificări generale și consumabile înlocuite.", mileageKm: 11250, source: "workshop-demo", isDemo: true },
    { id: "demo-brakes", vehicleId: ktm.id, categoryId: "frane", title: "Schimb plăcuțe frână", completedAt: "2026-06-28", locationId: "constanta", description: "Exemplu de intervenție documentată la sistemul de frânare.", source: "workshop-demo", isDemo: true },
    { id: "demo-suspension", vehicleId: trek.id, categoryId: "suspensie", title: "Revizie suspensie", completedAt: "2026-05-15", description: "Exemplu de intervenție pentru verificarea și reglarea suspensiei.", source: "workshop-demo", isDemo: true },
  ],
  documents: [
    { id: "demo-doc-review", vehicleId: ktm.id, recordId: "demo-review", type: "fisa", title: "Fișă de revizie demonstrativă", date: "2026-10-12", access: "metadata-demo", isDemo: true },
    { id: "demo-doc-trek", vehicleId: trek.id, recordId: "demo-suspension", type: "deviz", title: "Deviz demonstrativ · suspensie", date: "2026-05-15", access: "metadata-demo", isDemo: true },
  ],
};
