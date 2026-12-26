"use server";

import { cookies } from "next/headers";
import { ApiError } from "../../../../../packages/api-client";
import type { WebsiteListChanges, WebsiteSavedLists } from "../../../../../packages/api-client/server";
import { accountSessionCookie, websiteAccountClient } from "../../../lib/website-account";

type Result = { status: "saved"; lists: WebsiteSavedLists } | { status: "guest" | "rejected" | "unavailable" };

export async function saveAccountLists(changes: WebsiteListChanges): Promise<Result> {
  const token = (await cookies()).get(accountSessionCookie)?.value;
  if (!token) return { status: "guest" };
  try {
    const client = await websiteAccountClient();
    if (client) return { status: "saved", lists: await client.updateSavedLists(token, changes) };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) return { status: "guest" };
      if ([400, 409, 413].includes(error.status)) return { status: "rejected" };
    }
  }
  return { status: "unavailable" };
}
