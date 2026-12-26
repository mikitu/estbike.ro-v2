import { cookies } from "next/headers";
import { ApiError, createPublicServiceClient, type PublicServiceInput } from "../../../../../packages/api-client";
import { accountSessionCookie } from "../../../lib/website-account";
import { serviceBookingApi } from "../../../lib/service/booking-api";

const universes = new Set(["moto", "velo", "atv-ssv", "snow", "marine"]);
const problem = (message: string, status: number) => Response.json({ message }, { status });

export async function GET(request: Request) {
  const url = new URL(request.url);
  const universe = url.searchParams.get("universe");
  if (universe && !universes.has(universe)) return problem("Univers invalid.", 400);
  const { base } = await serviceBookingApi();
  if (!base) return problem("Datele pentru service sunt momentan indisponibile.", 503);
  try {
    const client = createPublicServiceClient(base);
    const options = { signal: AbortSignal.timeout(6000) };
    const data = universe ? await client.catalogue(universe as PublicServiceInput["universe"], options) : await client.locations(options);
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return problem("Datele pentru service sunt momentan indisponibile.", 503);
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return problem("Origine invalidă.", 403);
  const contentType = request.headers.get("content-type");
  const key = request.headers.get("idempotency-key");
  if (!request.body || !contentType?.startsWith("multipart/form-data;") || !key) return problem("Solicitare invalidă.", 400);
  const { base } = await serviceBookingApi();
  if (!base) return problem("Serviciul de programări este momentan indisponibil.", 503);
  const token = (await cookies()).get(accountSessionCookie)?.value;
  try {
    const receipt = await createPublicServiceClient(base).submit(request.body, contentType, key, token);
    return Response.json(receipt, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) {
      const messages: Record<number, string> = {
        400: error.validation.length ? "Verifică datele solicitării și încearcă din nou." : error.message,
        401: "Sesiunea a expirat. Reautentifică-te sau deconectează-te înainte de a retrimite solicitarea.",
        403: "Verificarea de securitate a eșuat. Încearcă din nou.",
        409: "Identificatorul solicitării a fost folosit cu alte date.",
        413: "Atașamentele depășesc limita permisă.",
        429: "Prea multe încercări. Încearcă din nou mai târziu.",
      };
      return problem(messages[error.status] ?? "Verifică solicitarea și încearcă din nou.", error.status);
    }
    return problem("Serviciul de programări este momentan indisponibil. Încearcă din nou.", 503);
  }
}
