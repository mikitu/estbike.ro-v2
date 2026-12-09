import { standardPageSizes } from "./pagination";
import type { components } from "../../../packages/contracts/api";

export type RequestStatus = components["schemas"]["Receipt"]["status"];
export const requestStatuses = {
  requested: "Nouă",
  awaiting_confirmation: "În așteptarea confirmării",
  confirmed: "Confirmată",
  in_progress: "În lucru",
  completed: "Finalizată",
  cancelled: "Anulată",
} satisfies Record<RequestStatus, string>;

export function requestStatus(value: string | undefined): RequestStatus | undefined {
  return value && Object.hasOwn(requestStatuses, value) ? value as RequestStatus : undefined;
}

export function date(value?: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeZone: "Europe/Bucharest" }).format(new Date(value));
}

export function dateTime(value: string) {
  return new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Bucharest" }).format(new Date(value));
}

export function reference(value?: string) {
  return value && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value) ? value : undefined;
}

export function pageQuery(value?: string, size?: string) {
  const offset = Number(value);
  const limit = standardPageSizes.find(value => String(value) === size) ?? 25;
  return { offset: Number.isInteger(offset) && offset > 0 && offset <= 2147483647 ? offset : 0, limit };
}
