"use server";

import { ApiError, apiTransport } from "../../../../packages/api-client";
import type { operations } from "../../../../packages/contracts/api";
import { localWorkshopIntake } from "./local-intake-config";
import { validPreferredDate } from "./requests";

type Intake = operations["submitWorkshopRequest"];
type Payload = Intake["requestBody"]["content"]["application/json"];
type Receipt = Intake["responses"][201]["content"]["application/json"];

export async function submitLocalWorkshopAppointment(payload: Omit<Payload, "workshopLocationId">, key: string) {
  const config = localWorkshopIntake();
  if (!config) return { ok: false, message: "Trimiterea către KM0 local este indisponibilă." };
  if (!payload || typeof payload.preferredDate !== "string" || !validPreferredDate(payload.preferredDate)) return { ok: false, message: "Alege o dată preferată începând de astăzi." };

  try {
    await apiTransport(config.apiBase)<Receipt>("/v1/public/workshop/appointment-requests", {
      method: "POST",
      headers: { "idempotency-key": key },
      body: JSON.stringify({ ...payload, workshopLocationId: config.locationId }),
    }, {});
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError && error.status === 400
      ? "Verifică datele vehiculului și informațiile de contact."
      : "KM0 local nu a confirmat primirea. Încearcă din nou." };
  }
}
