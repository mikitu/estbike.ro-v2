import type { operations } from '../contracts/api';
import { apiTransport } from './index';

type List = operations['listPublishedDailyTips'];
export type DailyTipPage = List['responses'][200]['content']['application/json'];
export type DailyTip = DailyTipPage['items'][number];
export type DailyTipFields = operations['createDailyTip']['requestBody']['content']['application/json'];
export type DailyTipAction = operations['advanceDailyTip']['requestBody']['content']['application/json']['action'];

export const dailyTipCategoryLabels = {
  equipment: 'Echipament',
  maintenance: 'Întreținere',
  riding: 'Pilotaj',
  preparation: 'Pregătire',
} as const satisfies Record<DailyTip['category'], string>;

export function createDailyTipsClient(baseUrl: string) {
  const send = apiTransport(baseUrl, 3000);
  return {
    list({ limit = 25, offset = 0, scope }: NonNullable<List['parameters']['query']> = {}) {
      const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      if (scope) query.set('scope', scope);
      return send<DailyTipPage>('/v1/public/adventure/daily-tips?' + query, {}, {});
    },
  };
}
