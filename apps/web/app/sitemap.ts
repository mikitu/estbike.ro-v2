import type { MetadataRoute } from "next";
import { loadArticles } from "../lib/editorial/api";
import { articlePath } from "../lib/editorial/links";

export default async function sitemap():Promise<MetadataRoute.Sitemap> {
  const first = await loadArticles({ demo:"false",limit:100,sort:"recent" });
  if (!first) return [];
  const items = [...first.items];
  let offset = first.limit;
  while (offset<first.total) {
    const page = await loadArticles({demo:"false",limit:100,offset,sort:"recent"});
    if (!page?.items.length) break;
    items.push(...page.items);
    offset += page.limit;
  }
  return items.map(article=>({
    url:"https://estbike.ro"+articlePath(article.slug),
    lastModified:article.updatedAt,
  }));
}
