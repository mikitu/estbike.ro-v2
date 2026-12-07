import { serviceCategories, serviceVehicles, type ServiceVehicleType } from "./config";

export type VehicleSnapshot = {
  type: ServiceVehicleType;
  manufacturer: string;
  model: string;
  year?: string;
  version?: string;
  engine?: string;
};
export type SavedVehicle = VehicleSnapshot & {
  id: string;
  definitionId?: string;
  nickname?: string;
  mileageKm?: number;
  engineHours?: number;
  purchaseDate?: string;
  lastServiceDate?: string;
  image?: string;
  status?: "active" | "inactive";
  createdAt?: string;
  updatedAt?: string;
  isDemo?: true;
};
export type ServiceRequestStatus = "requested" | "awaiting_confirmation" | "confirmed" | "in_progress" | "completed" | "cancelled";
type Contact = { name: string; phone: string; email?: string };
type RequestPayload =
  | { kind: "vehicle-enquiry"; enquiryType: "quote" | "availability" | "information" | "recommendation" | "test-ride"; context: Record<string, string | number | undefined>; contact?: Contact; message?: string }
  | { kind: "appointment"; vehicle: VehicleSnapshot; vehicleId?: string; categoryId: string; description: string; notes?: string; preferredDate: string; workshopLocationId?: string; contact: Contact }
  | { kind: "product"; vehicle: VehicleSnapshot; productId?: string; sku?: string; description: string; notes?: string; contact: Contact }
  | { kind: "compatibility"; vehicle: VehicleSnapshot; vehicleId?: string; productId: string; sku: string; contact: Contact }
  | { kind: "kit-consultation"; contact: Contact; preferredContact: "phone" | "email"; question?: string; config: { universe: string; activity: string; season: string; budget: number }; productIds: readonly string[]; vehicle?: VehicleSnapshot }
  | { kind: "feedback"; workshopLocationId?: string; rating: string; description: string; phone?: string };
export type ServiceRequest = RequestPayload & {
  id: string;
  userId?: string;
  status: ServiceRequestStatus;
  confirmedDate?: string;
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
};

export const serviceNotification = { recipient: process.env.SERVICE_NOTIFICATION_EMAIL, enabled: false };
export const todayInRomania = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export const validPreferredDate = (date: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date && date >= todayInRomania();
};
export const validServicePhone = (phone: string) => /^\+?\d{7,15}$/.test(phone.replace(/[\s().-]/g, ""));
export const isServiceVehicle = (value: unknown): value is ServiceVehicleType => serviceVehicles.some(item => item.value === value);
export const isServiceCategory = (value: unknown) => serviceCategories.some(item => item.id === value);

export const serviceRequestRepository = {
  // Only a local preview. The payload is never stored or sent.
  previewEnquiry(payload: Extract<RequestPayload, { kind: "vehicle-enquiry" }>) {
    return { id: crypto.randomUUID(), status: "requested" as const, enquiryType: payload.enquiryType, context: payload.context,
      anonymous: !payload.contact, createdAt: new Date().toISOString(), isDemo: true };
  },
  simulate(payload: RequestPayload): Pick<ServiceRequest, "status" | "isDemo"> {
    return { status: payload.kind === "appointment" ? "awaiting_confirmation" : "requested", isDemo: true };
  },
};
