import { cache } from "react";
import { ApiError } from "../../../../packages/api-client";
import { createEditorialClient, type ArticleQuery } from "../../../../packages/api-client/editorial";
import { websiteApiBase } from "../website-api";
import type { EditorialQuery } from "./links";

const client = cache(async () => {
  const base = await websiteApiBase();
  return base ? createEditorialClient(base) : undefined;
});

export const loadArticle = cache(async (slug:string) => {
  const api = await client();
  if (!api) return { unavailable:true } as const;
  try { return { article:await api.detail(slug) } as const; }
  catch (error) {
    return error instanceof ApiError && error.status === 404 ? { missing:true } as const : { unavailable:true } as const;
  }
});

export async function loadArticles(filters:ArticleQuery = {}) {
  try { return await (await client())?.list(filters); }
  catch { return undefined; }
}

export function articleFilters(query:EditorialQuery):ArticleQuery {
  return { universe:query.universe, category:query.category, season:query.season, q:query.search,
    sort:query.sort === "noi" ? "recent" : "featured" };
}

