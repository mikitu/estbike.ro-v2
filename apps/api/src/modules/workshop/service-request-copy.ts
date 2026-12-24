import { Injectable, Logger } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import type { z } from 'zod';
import { Database } from '../../core/database';
import { sendWebsiteMail, websiteMailConfig } from '../../core/website-mail';
import { localServiceBookingEnabled } from './local-service-booking';
import { type publicServiceInput } from './public-service-contract';
import { PublicServiceRepository } from './public-service.repository';

type Category = z.infer<typeof publicServiceInput>['categoryId'];
const categories: Record<Category, string> = {
  intretinere: 'Întreținere periodică', frane: 'Sistem de frânare', suspensie: 'Suspensie și rulare',
  diagnoza: 'Diagnoză și reparații', upgrade: 'Upgrade-uri și personalizare', sezonier: 'Pregătire sezonieră', alta: 'Altă lucrare',
};
const formatDate = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'long', timeZone: 'UTC' });
const date = (value: string) => formatDate.format(new Date(value + 'T00:00:00Z'));

interface CopyDetails extends QueryResultRow {
  email: string;
  manufacturer: string;
  model: string;
  model_year: string | null;
  vehicle_version: string | null;
  category_id: Category;
  description: string;
  location: string | null;
  preferred_date: string;
  alternative_date: string | null;
  flexible_date: boolean;
}

@Injectable()
export class ServiceRequestCopy {
  private readonly logger = new Logger(ServiceRequestCopy.name);
  constructor(private readonly database: Database, private readonly requests: PublicServiceRepository) {}

  async deliver(id: string, reference: string): Promise<'pending' | 'sent' | 'failed'> {
    try {
      const { rows: [copy] } = await this.database.pool.query<CopyDetails>(`WITH claimed AS (
        UPDATE service_requests SET request_copy_status='sending' WHERE request_id=$1 AND request_copy_status='pending'
        RETURNING *
      ) SELECT r.contact_email AS email,s.manufacturer,s.model,s.model_year,s.vehicle_version,s.category_id,s.description,
        l.name AS location,s.preferred_date,s.alternative_date,s.flexible_date
        FROM claimed s JOIN requests r ON r.id=s.request_id
        LEFT JOIN business_locations l ON l.id::text=s.workshop_location_id`, [id]);
      if (!copy) {
        const { rows: [row] } = await this.database.pool.query<{ request_copy_status: string }>(
          'SELECT request_copy_status FROM service_requests WHERE request_id=$1', [id],
        );
        return row?.request_copy_status === 'sent' || row?.request_copy_status === 'failed' ? row.request_copy_status : 'pending';
      }

      let status: 'sent' | 'failed';
      try {
        const config = websiteMailConfig();
        if (localServiceBookingEnabled() && !config.localRelay) throw new Error('Use a loopback relay for local service bookings');
        await this.requests.rateLimit('copy-email:' + copy.email.toLowerCase(), 4);
        const lines = [
          `Solicitarea ta de service EST BIKE ${reference} a fost înregistrată.`, '',
          'Vehicul: ' + [copy.manufacturer + ' ' + copy.model, copy.model_year, copy.vehicle_version].filter(Boolean).join(' · '),
          'Lucrare: ' + categories[copy.category_id],
          'Descriere: ' + copy.description,
          'Locație preferată: ' + (copy.location ?? 'De confirmat'),
          'Data preferată: ' + date(copy.preferred_date),
          ...(copy.alternative_date ? ['Data alternativă: ' + date(copy.alternative_date)] : []),
          'Dată flexibilă: ' + (copy.flexible_date ? 'Da' : 'Nu'), '',
          'Data selectată reprezintă o preferință. Programarea va fi confirmată de echipa EST BIKE.',
        ];
        await sendWebsiteMail(config, copy.email, 'Copia solicitării de service ' + reference, lines.join('\n'));
        status = 'sent';
      } catch {
        this.logger.warn('Service request copy was not accepted for delivery');
        status = 'failed';
      }
      await this.database.pool.query('UPDATE service_requests SET request_copy_status=$2 WHERE request_id=$1', [id, status]);
      return status;
    } catch {
      this.logger.warn('Service request copy status could not be confirmed');
      return 'pending';
    }
  }
}
