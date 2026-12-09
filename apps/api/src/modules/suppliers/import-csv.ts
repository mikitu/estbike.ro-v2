import { BadRequestException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';

const sku = z.string().trim().min(1).max(100).regex(/^[a-zA-Z0-9_.-]+$/);
const row = z.tuple([
  sku,
  z.string().trim().min(1).max(120),
  z.enum(['EUR', 'RON']),
  z.string().regex(/^\d{1,15}$/),
  z.string().regex(/^\d{1,9}$/),
]);

type SnapshotRow = { sku: string; name: string; currency: 'EUR' | 'RON'; amountMinor: string; supplierQuantity: number };
type StagedRow = {
  sku: string | null;
  source: string[];
  normalized: SnapshotRow | null;
  error: string | null;
  change: 'new' | 'changed' | 'unchanged' | 'missing' | 'invalid';
};
const columns = ['sku', 'name', 'currency', 'amount_minor', 'supplier_quantity'];

export function stageCsv(csv: string, previous: ReadonlyMap<string, SnapshotRow>): StagedRow[] {
  let records: string[][];
  try {
    records = parse(csv, { bom: true, skip_empty_lines: true, relax_column_count: true, max_record_size: 4096 });
  } catch {
    throw new BadRequestException('Invalid CSV structure');
  }
  const header = records.shift();
  if (header?.length !== columns.length || columns.some((column, index) => column !== header[index]) || !records.length || records.length > 500) {
    throw new BadRequestException('Expected the supplier CSV header and 1–500 records');
  }

  const remaining = new Map(previous);
  const counts = new Map<string, number>();
  for (const record of records) {
    const key = sku.safeParse(record[0]);
    if (key.success) counts.set(key.data, (counts.get(key.data) ?? 0) + 1);
  }

  const staged = records.map((record): StagedRow => {
    const key = sku.safeParse(record[0]);
    if (key.success) remaining.delete(key.data);
    const result = row.safeParse(record);
    if (!result.success || (key.success && (counts.get(key.data) ?? 0) > 1)) {
      return { sku: key.success ? key.data : null, source: record, normalized: null,
        error: result.success ? 'Duplicate supplier SKU' : 'Invalid row fields', change: 'invalid' };
    }
    const [identifier, name, currency, amount, quantity] = result.data;
    const normalized = { sku: identifier, name, currency, amountMinor: BigInt(amount).toString(), supplierQuantity: Number(quantity) };
    const prior = previous.get(identifier);
    const same = prior && prior.name === name && prior.currency === currency
      && prior.amountMinor === normalized.amountMinor && prior.supplierQuantity === normalized.supplierQuantity;
    return { sku: identifier, source: record, normalized, error: null, change: prior ? same ? 'unchanged' : 'changed' : 'new' };
  });
  for (const identifier of remaining.keys()) {
    staged.push({ sku: identifier, source: [], normalized: null, error: null, change: 'missing' });
  }
  return staged;
}
