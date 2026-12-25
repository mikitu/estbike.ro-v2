"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../packages/api-client";
import type { DailyTipAction, DailyTipFields } from "../../../../packages/api-client/daily-tips";
import type { MutationResult } from "../../lib/mutation";
import { requireSession } from "../../lib/session";

const registry = "/operatiuni/adventure-sfaturi";

function readTip(form: FormData): DailyTipFields {
  return {
    headline: String(form.get("headline") ?? ""),
    content: String(form.get("content") ?? ""),
    universe: String(form.get("universe") ?? "") as DailyTipFields["universe"],
    category: String(form.get("category") ?? "") as DailyTipFields["category"],
  };
}

function failure(error: unknown): MutationResult {
  if (error instanceof ApiError && error.status < 500) {
    return { message: error.validation.join(" · ") || error.message };
  }
  return { message: "Salvarea nu a reușit. Încearcă din nou." };
}

export async function createDailyTip(_state: MutationResult, form: FormData): Promise<MutationResult> {
  const { api } = await requireSession();
  let id: string;
  try {
    ({ id } = await api.post("/v1/staff/adventure/daily-tips", { body: readTip(form) }));
  } catch (error) {
    return failure(error);
  }
  revalidatePath(registry);
  redirect(registry + "/" + id);
}

export async function editDailyTip(id: string, expectedVersion: number, query: string, _state: MutationResult, form: FormData): Promise<MutationResult> {
  const { api } = await requireSession();
  try {
    await api.patch("/v1/staff/adventure/daily-tips/{id}", {
      params: { id }, body: { ...readTip(form), expectedVersion },
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(registry);
  revalidatePath(registry + "/" + id);
  const params = new URLSearchParams();
  for (const [key, value] of new URLSearchParams(query)) {
    if (["q", "publication", "limit", "offset"].includes(key)) params.set(key, value);
  }
  redirect(registry + "/" + id + (params.size ? "?" + params : ""));
}

export async function advanceDailyTip(id: string, action: DailyTipAction, expectedVersion: number): Promise<MutationResult> {
  const { api } = await requireSession();
  try {
    await api.patch("/v1/staff/adventure/daily-tips/{id}/lifecycle", {
      params: { id }, body: { action, expectedVersion },
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(registry);
  revalidatePath(registry + "/" + id);
  return { message: "Starea sfatului a fost actualizată." };
}

export async function scheduleDailyTip(id: string, expectedVersion: number, _state: MutationResult, form: FormData): Promise<MutationResult> {
  const { api } = await requireSession();
  try {
    await api.patch("/v1/staff/adventure/daily-tips/{id}/schedule", {
      params: { id }, body: { date: String(form.get("date") ?? ""), expectedVersion },
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(registry);
  revalidatePath(registry + "/" + id);
  return { message: "Programarea a fost salvată." };
}
