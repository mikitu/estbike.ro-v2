import { adventureSeasons, universes } from "../adventure";
import type { EditorialQuery } from "./links";
import { editorialCategories } from "./types";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
export function editorialQuery(params: Awaited<SearchParams>): EditorialQuery {
  const first = (key: string) => Array.isArray(params[key]) ? params[key][0] : params[key];
  const sort = first("sort");
  const page = Number(first("pagina"));
  return {
    universe: universes.find(item => item.slug === first("univers"))?.slug,
    category: Object.values(editorialCategories).find(item => item.id === first("categorie"))?.id,
    season: adventureSeasons.find(item => item.slug === first("sezon"))?.slug,
    search: first("q")?.trim().slice(0, 120) || undefined,
    sort: sort === "noi" || sort === "citite" ? sort : "recomandate",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}
