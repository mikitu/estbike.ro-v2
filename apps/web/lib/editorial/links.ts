import type { SeasonId, UniverseId } from "../adventure";
import type { CategoryId } from "./types";

export const hubPath = "/adventure-hub";
export const journalPath = hubPath + "/articole";
export const seasonPath = (season?: SeasonId) => hubPath + "/adventure-365" + (season ? "/" + season : "");
export const articlePath = (slug: string) => journalPath + "/" + slug;

export type EditorialQuery = {
  universe?: UniverseId;
  category?: CategoryId;
  season?: SeasonId;
  search?: string;
  sort?: "recomandate" | "noi" | "citite";
  page?: number;
};

export function editorialHref(path: string, query: EditorialQuery = {}, anchor?: string) {
  const params = new URLSearchParams();
  if (query.universe) params.set("univers", query.universe);
  if (query.category) params.set("categorie", query.category);
  if (query.season) params.set("sezon", query.season);
  if (query.search) params.set("q", query.search);
  if (query.sort && query.sort !== "recomandate") params.set("sort", query.sort);
  if (query.page && query.page > 1) params.set("pagina", String(query.page));
  const search = params.toString();
  return path + (search ? "?" + search : "") + (anchor ? "#" + anchor : "");
}
