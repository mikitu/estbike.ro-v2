import { randomUUID } from 'node:crypto';
import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { z } from 'zod';
import { Database } from '../../core/database';

export const bnrSource = 'BNR · flux XML';
const feedUrl = 'https://curs.bnr.ro/nbrfxrates.xml';
const bucharest = { timeZone: 'Europe/Bucharest' };
const calendar = new Intl.DateTimeFormat('en-CA', { ...bucharest, year: 'numeric', month: '2-digit', day: '2-digit' });
const hour = new Intl.DateTimeFormat('en-GB', { ...bucharest, hour: '2-digit', hourCycle: 'h23' });

export function parseBnrRate(xml: string, today: string) {
  if (xml.length > 65536 || /<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) throw new Error('Invalid BNR XML');
  const doc = new XMLParser({ ignoreAttributes: false, parseTagValue: false, processEntities: false }).parse(xml).DataSet;
  const cube = doc?.Body?.Cube;
  const date = z.iso.date().parse(cube?.['@_date']);
  if (doc.Header?.Publisher !== 'National Bank of Romania' || doc.Body?.OrigCurrency !== 'RON' || date > today) throw new Error('Unexpected BNR publication');
  const eur = z.array(z.object({ '@_currency': z.string(), '@_multiplier': z.string().optional(), '#text': z.string() }))
    .parse(Array.isArray(cube.Rate) ? cube.Rate : [cube.Rate]).filter(rate => rate['@_currency'] === 'EUR');
  if (eur.length !== 1 || (eur[0]['@_multiplier'] ?? '1') !== '1') throw new Error('Missing unit EUR quotation');
  const rate = z.string().regex(/^\d{1,10}(?:\.\d{1,8})?$/).refine(value => Number(value) > 0).parse(eur[0]['#text']);
  return { date, rate };
}

@Injectable()
export class BnrRates implements OnApplicationBootstrap, OnApplicationShutdown {
  private timer?: NodeJS.Timeout;
  private checked = '';
  private running = false;
  private readonly logger = new Logger(BnrRates.name);
  constructor(private readonly database: Database) {}

  onApplicationBootstrap() {
    if (process.env.BNR_IMPORT_ENABLED !== 'true') return;
    void this.check(true);
    this.timer = setInterval(() => void this.check(false), 30 * 60 * 1000);
    this.timer.unref();
  }

  onApplicationShutdown() { clearInterval(this.timer); }

  private async check(startup: boolean) {
    const now = new Date();
    const today = calendar.format(now);
    const localHour = Number(hour.format(now));
    if (this.running || this.checked === today || (!startup && localHour < 14)) return;
    this.running = true;
    try {
      const response = await fetch(feedUrl, { signal: AbortSignal.timeout(15000), redirect: 'error' });
      if (!response.ok) throw new Error('BNR HTTP ' + response.status);
      const { date, rate } = parseBnrRate(await response.text(), today);
      await this.database.pool.query(
        `INSERT INTO exchange_rates (id, base_currency, quote_currency, rate, effective_date, source)
         VALUES ($1, 'EUR', 'RON', $2, $3, $4)
         ON CONFLICT (base_currency, quote_currency, source, effective_date) DO UPDATE SET rate = EXCLUDED.rate
         WHERE exchange_rates.rate IS DISTINCT FROM EXCLUDED.rate`, [randomUUID(), rate, date, bnrSource]);
      const weekend = [0, 6].includes(new Date(today + 'T12:00:00Z').getUTCDay());
      if (date === today || weekend) this.checked = today;
    } catch (error) {
      this.logger.warn('Import BNR nereușit. ' + (error instanceof Error ? error.name : 'Eroare'));
    } finally { this.running = false; }
  }
}
