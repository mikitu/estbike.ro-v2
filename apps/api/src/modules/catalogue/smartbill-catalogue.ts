import { BadGatewayException } from '@nestjs/common';
import { z } from 'zod';

const smartBillOrigin = 'https://ws.smartbill.ro';
const responseSchema = z.object({
  items: z.array(z.object({ id: z.string().regex(/^prod_[A-Za-z0-9]+$/).max(100), code: z.string(), isService: z.boolean() })),
  pagination: z.object({ next: z.string().nullable(), previous: z.string().nullable() }),
});

export function smartBillConfig(env = process.env) {
  const company = env.SMARTBILL_CATALOGUE_COMPANY?.trim();
  const token = env.SMARTBILL_CATALOGUE_TOKEN?.trim();
  if (env.SMARTBILL_CATALOGUE_CODE_IS_GTIN !== 'true' || !company || !/^(RO)?[0-9]{2,20}$/i.test(company) || !token) return;
  return { company: company.toUpperCase(), token };
}

export async function verifySmartBillGtin(config: NonNullable<ReturnType<typeof smartBillConfig>>, gtin: string, request = fetch) {
  // SmartBill V3 publishes exact internal-code lookup. Enable only for a company that stores GTIN in that field.
  const url = new URL('/SBORO/api/v3/companies/' + encodeURIComponent(config.company) + '/products', smartBillOrigin);
  url.searchParams.set('code', gtin);
  url.searchParams.set('limit', '2');
  const result = await request(url, {
    headers: { authorization: 'Bearer ' + config.token, accept: 'application/json' },
    redirect: 'error', signal: AbortSignal.timeout(5000),
  }).then(async response => response.ok ? responseSchema.safeParse(await response.json()) : undefined).catch(() => undefined);
  if (!result?.success) throw new BadGatewayException('SmartBill catalogue lookup was unavailable');
  const matches = result.data.items.filter(item => !item.isService && item.code === gtin);
  if (matches.length > 1 || result.data.pagination.next !== null)
    return { status: 'conflict' as const, externalReference: null };
  if (!matches.length) return { status: 'not_found' as const, externalReference: null };
  return { status: 'matched' as const, externalReference: matches[0].id };
}
