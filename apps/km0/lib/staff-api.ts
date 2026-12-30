import { rememberRegister } from "./register-count-model";
import { randomUUID } from "node:crypto";
import { apiTransport } from "../../../packages/api-client";
import type { paths } from "../../../packages/contracts/api";

type StaffPath = Extract<keyof paths, `/v1/staff/${string}`>;
type Route<M extends "get" | "post" | "patch"> = {
  [P in StaffPath]: paths[P][M] extends undefined ? never : P
}[StaffPath];
type ParametersOf<T, K extends string> = T extends { parameters: infer Params }
  ? K extends keyof Params ? Exclude<Params[K], undefined> : never : never;
type BodyOption<T> = T extends { requestBody: { content: { "application/json": infer B } } }
  ? { body: B }
  : T extends { requestBody?: { content: { "application/json": infer B } } } ? { body?: B } : { body?: never };
type Reply<T> = T extends { responses: infer R }
  ? R[keyof R & (200 | 201)] extends { content: { "application/json": infer V } } ? V : never : never;
type Option<K extends string, T> = [T] extends [never] ? { [P in K]?: never }
  : { [P in K]: T };
type Options<T> = Option<"params", ParametersOf<T, "path">> &
  { query?: ParametersOf<T, "query">; signal?: AbortSignal } & BodyOption<T>;

export function createKm0Api(baseUrl: string, token: string) {
  const send = apiTransport(baseUrl);
  function call<T>(method: string, template: string, options: {
    params?: object; query?: object; body?: unknown; signal?: AbortSignal;
  }) {
    const params = new Map(Object.entries(options.params ?? {}));
    const path = template.replace(/\{([^}]+)\}/g, (_, key: string) => encodeURIComponent(String(params.get(key))));
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) query.set(key, String(value));
    }
    return send<T>(path + (query.size ? "?" + query : ""), {
      method,
      headers: { authorization: "Bearer " + token },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }, { requestId: randomUUID(), signal: options.signal });
  }

  return {
    adventureMedia(id: string) {
      return fetch(new URL("/v1/staff/adventure/media/" + encodeURIComponent(id),baseUrl),{
        headers:{ authorization:"Bearer " + token },cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000),
      });
    },
    productMedia(id: string) {
      return fetch(baseUrl + "/v1/staff/product-media/" + encodeURIComponent(id), {
        headers: { authorization: "Bearer " + token }, cache: "no-store", redirect: "error",
      });
    },
    serviceRequestAttachment(params: ParametersOf<paths["/v1/staff/workshop/intake/{id}/attachments/{attachmentId}"]["get"], "path">) {
      return fetch(baseUrl + "/v1/staff/workshop/intake/" + encodeURIComponent(params.id) + "/attachments/" + encodeURIComponent(params.attachmentId), {
        headers: { authorization: "Bearer " + token }, cache: "no-store", redirect: "error",
      });
    },
    certificationFile(id: string) {
      return fetch(baseUrl + "/v1/staff/workshop/certification-files/" + encodeURIComponent(id), {
        headers: { authorization: "Bearer " + token }, cache: "no-store", redirect: "error",
      });
    },
    showroomFile(id: string, download: boolean) {
      return fetch(baseUrl + "/v1/staff/showroom-assets/" + encodeURIComponent(id) + (download ? "?download=1" : ""), {
        headers: { authorization: "Bearer " + token }, cache: "no-store", redirect: "error",
      });
    },
    showroomDemoImage(query: ParametersOf<paths["/v1/staff/showroom-assets/demo-image"]["get"], "query">) {
      return fetch(baseUrl + "/v1/staff/showroom-assets/demo-image?" + new URLSearchParams(query), {
        headers: { authorization: "Bearer " + token }, cache: "no-store", redirect: "error",
      });
    },
    publishedFitment(query: ParametersOf<paths["/v1/public/compatibility"]["get"], "query">) {
      const search = new URLSearchParams(query);
      return send<Reply<paths["/v1/public/compatibility"]["get"]>>("/v1/public/compatibility?" + search, {}, { requestId: randomUUID() });
    },
    get<P extends Route<"get">>(path: P, options: Options<paths[P]["get"]>) {
      return call<Reply<paths[P]["get"]>>("GET", path, options).then(page => {
        rememberRegister(page,path,options.params,options.query);
        return page;
      });
    },
    patch<P extends Route<"patch">>(path: P, options: Options<paths[P]["patch"]>) {
      return call<Reply<paths[P]["patch"]>>("PATCH", path, options);
    },
    post<P extends Route<"post">>(path: P, options: Options<paths[P]["post"]>) {
      return call<Reply<paths[P]["post"]>>("POST", path, options);
    },
  };
}

export type Km0Api = ReturnType<typeof createKm0Api>;
