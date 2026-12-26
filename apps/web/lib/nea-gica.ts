import { createDailyTipsClient, dailyTipCategoryLabels, type DailyTip } from "../../../packages/api-client/daily-tips";
import { universes } from "./adventure";
import { websiteApiBase } from "./website-api";

export { neaGicaArchive, neaGicaPortrait } from "./nea-gica-design";


export async function loadDailyTips(limit: number, offset = 0, scope?: "today") {
  const base = await websiteApiBase();
  if (!base) return undefined;
  try {
    return await createDailyTipsClient(base).list({ limit, offset, scope });
  } catch {
    return undefined;
  }
}

export async function findPublishedDailyTips(ids: ReadonlySet<string>) {
  const found = new Map<string, DailyTip>();
  if (!ids.size) return found;
  const limit = 100;
  for (let offset = 0; found.size < ids.size; offset += limit) {
    const page = await loadDailyTips(limit, offset);
    if (!page) break;
    for (const tip of page.items) if (ids.has(tip.id)) found.set(tip.id, tip);
    if (!page.hasMore || !page.items.length) break;
  }
  return found;
}

export function presentDailyTip(tip: DailyTip) {
  return {
    ...tip,
    universeLabel: universes.find(universe => universe.slug === tip.universe)?.shortName ?? tip.universe,
    categoryLabel: dailyTipCategoryLabels[tip.category],
  };
}
