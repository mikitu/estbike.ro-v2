import { headers } from "next/headers";
import { websiteApiBase } from "../website-api";

export async function serviceBookingApi() {
  const host = (await headers()).get("host") ?? "";
  const localBooking = process.env.ESTBIKE_LOCAL_SERVICE_BOOKING === "true"
    && /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host);
  return { localBooking, base: localBooking ? "http://127.0.0.1:3003" : await websiteApiBase() };
}
