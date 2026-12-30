import { BadRequestException, ConflictException, HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import { Database } from '../../core/database';
import { adventureWebDemoEnabled, demoContentEnabled, developmentDemoContentEnabled, localDemoDatabaseEnabled } from '../../core/config';
import { commercialWrite } from '../audit/commercial-write';
import { upcomingSession, publicHero, publicPosition, checkRevision, lockContent, paged } from './content.repository';
import { eventContentSource, eventIntakeEligible, eventOrganiserEligible } from './public-events';
import { destinationConsent } from './contracts';
import type * as contract from './contracts';

type Session = z.infer<typeof contract.sessionInput>;
type Status = Session['status'];
type Enquiry = Omit<z.infer<typeof contract.enquiryInput>, 'captchaToken'>;
type DestinationSubscription = Omit<z.infer<typeof contract.destinationSubscriptionInput>, 'captchaToken'>;
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const sessionTransitions: Record<Status, Status[]> = {
  scheduled: ['open','postponed','cancelled','completed'], open: ['scheduled','postponed','cancelled','completed'],
  cancelled: [], completed: [], postponed: ['scheduled','cancelled'],
};
const enquiryTransitions = {
  new: ['review','closed'], review: ['waiting','closed'], waiting: ['review','closed'], closed: ['review'],
};

@Injectable()
export class AdventureOperations {
  constructor(private readonly db: Database) {}

  organisers(filters: z.infer<typeof contract.organiserQuery>) {
    return paged<z.infer<typeof contract.organiserRow>>(this.db.pool,`SELECT id,name,kind,verified,relationship,revision
      FROM adventure_organisers WHERE ($1 OR NOT is_demo) AND ($2::text IS NULL OR strpos(lower(name),lower($2))>0)
      AND ($3::boolean IS NULL OR verified=$3) AND ($4::text IS NULL OR relationship=$4) AND ($5::boolean IS NULL OR is_demo=$5)`,
    [demoContentEnabled(),filters.q ?? null,filters.verified ?? null,filters.relationship ?? null,filters.demo ?? null],filters,'name');
  }

  async organiser(id: string) {
    const { rows: [row] } = await this.db.pool.query(`SELECT o.id,o.name,o.kind,o.verified,o.relationship,o.revision,o.profile,
      o.partner_id AS "partnerId",
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'title',c.title)) FROM adventure_content c
        WHERE ($2 OR NOT c.is_demo) AND (c.organiser_id=o.id OR EXISTS
          (SELECT 1 FROM adventure_supporting_organisers WHERE experience_id=c.id AND organiser_id=o.id))), '[]') AS experiences
      FROM adventure_organisers o WHERE o.id=$1 AND ($2 OR NOT o.is_demo)`, [id,demoContentEnabled()]);
    if (!row) throw new NotFoundException();
    return row;
  }

  saveOrganiser(actor: string, input: z.infer<typeof contract.organiserInput>, existing?: string) {
    const id = existing ?? randomUUID();
    const { name,kind,partnerId,verified,relationship,expectedRevision,...profile } = input;
    return commercialWrite(this.db,actor,existing ? 'adventure.organiser.edit' : 'adventure.organiser.create',id,async db => {
      const fields = [id,name,kind,partnerId ?? null,verified,relationship,profile,actor];
      if (existing) {
        const { rows: [row] } = await db.query<{ revision: number }>(`SELECT revision FROM adventure_organisers
          WHERE id=$1 AND ($2 OR NOT is_demo) FOR UPDATE`,[id,developmentDemoContentEnabled()]);
        if (!row) throw new NotFoundException();
        checkRevision(expectedRevision,row.revision);
        await db.query(`UPDATE adventure_organisers SET name=$2,kind=$3,partner_id=$4,verified=$5,relationship=$6,profile=$7,
          updated_by=$8,updated_at=now(),revision=revision+1 WHERE id=$1`,fields);
      } else {
        await db.query(`INSERT INTO adventure_organisers(id,name,kind,partner_id,verified,relationship,profile,created_by,updated_by)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8)`,fields);
      }
      return { id };
    });
  }

  sessions(filters: z.infer<typeof contract.sessionQuery> & { events?: 'true' }, publicOnly = false) {
    const source = publicOnly ? 'adventure_web_content($1)' : 'adventure_content';
    const projection = publicOnly ? `c.slug,c.is_demo AS "isDemo",${publicPosition('$1')} AS position,${publicHero} AS hero,
      greatest(s.capacity-cap.confirmed,0) AS available,
      (NOT c.is_demo AND s.status='open' AND cap.confirmed<s.capacity AND (s.opens_at IS NULL OR s.opens_at<=now())
        AND (s.closes_at IS NULL OR s.closes_at>now()) AND coalesce(c.details->>'mode'='participation'
        AND c.details->>'operationalStatus'='active' AND c.details ?& ARRAY['eligibility','safety','cancellation'],false)) AS "acceptingRequests"` :
      `s.capacity,cap.confirmed,s.revision,loc.name AS location,coalesce(o.name,parent_org.name) AS organiser,
       (SELECT count(*)::int FROM adventure_enquiries e WHERE e.session_id=s.id AND e.kind='participation' AND e.status<>'closed'
         AND NOT EXISTS (SELECT 1 FROM adventure_participations p WHERE p.enquiry_id=e.id)) AS pending`;
    return paged<z.infer<typeof contract.sessionRow>>(this.db.pool,`SELECT s.id,s.experience_id AS "experienceId",c.title,
      s.starts_at AS "startsAt",s.ends_at AS "endsAt",s.timezone,
      ${publicOnly ? '' : 's.meeting_point AS "meetingPoint",'}
      s.price_minor AS "priceMinor",s.currency,
      CASE WHEN s.status='open' AND cap.confirmed >= s.capacity THEN 'full' ELSE s.status END AS status,
      ${projection} FROM adventure_sessions s JOIN ${source} c ON c.id=s.experience_id
      JOIN adventure_session_capacity cap ON cap.id=s.id
      LEFT JOIN business_locations loc ON loc.id=s.location_id
      LEFT JOIN adventure_organisers o ON o.id=s.organiser_id
      LEFT JOIN adventure_organisers parent_org ON parent_org.id=c.organiser_id
      WHERE ($1 OR NOT c.is_demo) AND ($2::text IS NULL OR EXISTS(SELECT 1 FROM adventure_universes WHERE content_id=c.id AND universe=$2))
      AND ($3::uuid IS NULL OR coalesce(s.organiser_id,c.organiser_id)=$3) AND ($4::uuid IS NULL OR s.location_id=$4)
      AND ($5::uuid IS NULL OR s.experience_id=$5) AND ($6::text IS NULL OR s.status=$6)
      AND ($10::boolean IS NULL OR c.is_demo=$10)
      AND ($7::timestamptz IS NULL OR s.ends_at>$7) AND ($8::timestamptz IS NULL OR s.starts_at<$8)
      ${!publicOnly && filters.upcoming ? `AND ${upcomingSession}` : ''}
      ${publicOnly ? `AND (NOT $9 OR (c.is_demo AND s.demo_event))
        AND ((c.is_demo AND $1) OR (s.starts_at>now() AND s.status IN ('scheduled','open')
        AND (s.organiser_id IS NULL OR (o.verified AND o.relationship='active' AND NOT o.is_demo))))` : 'AND NOT $9'}`,
    [publicOnly ? adventureWebDemoEnabled() : demoContentEnabled(),filters.universe ?? null,filters.organiserId ?? null,filters.locationId ?? null,
      filters.experienceId ?? null,filters.status ?? null,filters.from ?? null,filters.until ?? null,filters.events === 'true',filters.demo ?? null],filters,'"startsAt"');
  }

  events(filters: z.infer<typeof contract.eventQuery>) {
    const source = eventContentSource('$1');
    return paged<z.infer<typeof contract.publicEvent>>(this.db.pool, `SELECT
      coalesce(s.id,c.id) AS id,c.id AS "experienceId",c.slug,c.title,c.summary,c.featured,c.is_demo AS "isDemo",
      c.details->>'type' AS "eventType",
      ARRAY(SELECT universe FROM adventure_universes WHERE content_id=c.id ORDER BY universe) AS universes,
      ${publicHero} AS hero,
      CASE WHEN d.slug IS NOT NULL THEN jsonb_build_object('slug',d.slug,'title',d.title,'region',d.region) END AS destination,
      coalesce(loc.name,d.title) AS location, s.meeting_point AS "meetingPoint",s.starts_at AS "startsAt",
      state.participation,
      CASE WHEN s.id IS NOT NULL THEN jsonb_build_object(
        'slug',c.slug,'isDemo',c.is_demo,'position',coalesce(c.details->'position',d.position),'hero',${publicHero},
        'id',s.id,'experienceId',c.id,'title',c.title,'startsAt',s.starts_at,'endsAt',s.ends_at,'timezone',s.timezone,
        'status',CASE WHEN state.participation='full' THEN 'full' ELSE s.status END,
        'capacity',s.capacity,'confirmed',cap.confirmed,'available',greatest(s.capacity-cap.confirmed,0),
        'acceptingRequests',state.participation='open','opensAt',CASE WHEN s.opens_at>now() THEN s.opens_at END,'priceMinor',s.price_minor,'currency',s.currency
      ) END AS session
      FROM ${source} c
      LEFT JOIN adventure_sessions s ON s.experience_id=c.id
      LEFT JOIN adventure_session_capacity cap ON cap.id=s.id
      LEFT JOIN business_locations loc ON loc.id=s.location_id
      LEFT JOIN adventure_organisers o ON o.id=s.organiser_id
      LEFT JOIN LATERAL (
        SELECT target.slug,target.title,target.details->>'region' AS region,target.details->'position' AS position FROM adventure_links l
        JOIN ${source} target ON target.id=l.target_id
        WHERE l.source_id=c.id AND l.role='destination' AND (c.is_demo OR NOT target.is_demo)
        ORDER BY target.title,target.id LIMIT 1
      ) d ON true
      CROSS JOIN LATERAL (SELECT CASE
        WHEN s.status='cancelled' THEN 'cancelled'
        WHEN s.status='completed' OR s.ends_at<=now() THEN 'completed'
        WHEN s.status='postponed' THEN 'postponed'
        WHEN c.details->>'mode'='interest' THEN 'interest'
        WHEN c.details->>'mode' IS DISTINCT FROM 'participation' THEN 'information'
        WHEN s.id IS NULL THEN 'closed'
        WHEN s.starts_at<=now() OR s.closes_at<=now() OR NOT coalesce(${eventIntakeEligible},false) THEN 'closed'
        WHEN cap.confirmed>=s.capacity THEN 'full'
        WHEN s.status='scheduled' OR s.opens_at>now() THEN 'upcoming'
        ELSE 'open' END AS participation) state
      WHERE c.kind='experience' AND ($4::uuid IS NULL OR c.id=$4) AND ${eventOrganiserEligible}
      AND ((s.id IS NOT NULL
        AND ($2::date IS NULL OR s.ends_at>($2::date::timestamp AT TIME ZONE 'Europe/Bucharest'))
        AND ($3::date IS NULL OR s.starts_at<($3::date::timestamp AT TIME ZONE 'Europe/Bucharest')))
        OR ($5 AND s.id IS NULL))`,
    [localDemoDatabaseEnabled(),filters.from??null,filters.until??null,filters.experienceId??null,filters.includeUndated==='true'],
    filters,'"startsAt" NULLS LAST');
  }

  async session(id: string) {
    const { rows: [row] } = await this.db.pool.query(`SELECT s.*,c.title,cap.confirmed,loc.name AS location,
      coalesce(o.name,parent_org.name) AS organiser,
      (SELECT count(*)::int FROM adventure_enquiries e WHERE e.session_id=s.id AND e.kind='participation' AND e.status<>'closed'
       AND NOT EXISTS (SELECT 1 FROM adventure_participations p WHERE p.enquiry_id=e.id)) AS pending
      FROM adventure_sessions s JOIN adventure_content c ON c.id=s.experience_id
      JOIN adventure_session_capacity cap ON cap.id=s.id LEFT JOIN business_locations loc ON loc.id=s.location_id
      LEFT JOIN adventure_organisers o ON o.id=s.organiser_id
      LEFT JOIN adventure_organisers parent_org ON parent_org.id=c.organiser_id
      WHERE s.id=$1 AND ($2 OR NOT c.is_demo)`,[id,demoContentEnabled()]);
    if (!row) throw new NotFoundException();
    return row;
  }

  saveSession(actor: string, input: Session, existing?: string) {
    const id = existing ?? randomUUID();
    const starts = Date.parse(input.startsAt);
    if (starts >= Date.parse(input.endsAt) || input.minimumParticipants && input.minimumParticipants > input.capacity
      || input.opensAt && Date.parse(input.opensAt) >= starts || input.closesAt && Date.parse(input.closesAt) > starts
      || input.opensAt && input.closesAt && Date.parse(input.opensAt) >= Date.parse(input.closesAt))
      throw new BadRequestException('Verifică intervalul, perioada de înscriere și capacitatea.');
    try { new Intl.DateTimeFormat('ro-RO',{ timeZone: input.timezone }); }
    catch { throw new BadRequestException('Fus orar invalid.'); }
    if (input.status === 'cancelled' && !input.cancellationReason) throw new BadRequestException('Completează motivul anulării.');
    if ((!existing && !['scheduled','open'].includes(input.status)) || (input.status === 'open' && starts <= Date.now())
      || (input.status === 'completed' && Date.parse(input.endsAt) > Date.now())) throw new ConflictException('Starea sesiunii nu este disponibilă.');
    return commercialWrite(this.db,actor,existing ? 'adventure.session.edit' : 'adventure.session.create',id,async db => {
      const content = await lockContent(db,input.experienceId,'experience');
      if (input.status === 'open') {
        const open = await db.query(`SELECT 1 FROM adventure_content c JOIN adventure_organisers o ON o.id=c.organiser_id
          WHERE c.id=$1 AND o.verified AND o.relationship='active' AND ($2 OR NOT o.is_demo)
          AND c.details->>'mode'='participation' AND c.details->>'operationalStatus'='active'
          AND c.details ?& ARRAY['eligibility','safety','cancellation']
          AND ($3::uuid IS NULL OR EXISTS (SELECT 1 FROM adventure_organisers
           WHERE id=$3 AND verified AND relationship='active' AND ($2 OR NOT is_demo)))`,
        [input.experienceId,content.is_demo,input.organiserId ?? null]);
        if (!open.rowCount) throw new ConflictException('Verifică organizatorul și condițiile de participare ale experienței.');
      }
      const fields = [id,input.experienceId,input.locationId ?? null,input.organiserId ?? null,input.meetingPoint ?? null,
        input.startsAt,input.endsAt,input.timezone,input.capacity,input.minimumParticipants ?? null,input.opensAt ?? null,
        input.closesAt ?? null,input.price?.amountMinor ?? null,input.price?.currency ?? null,input.status,input.cancellationReason ?? null,actor];
      if (existing) {
        const { rows: [row] } = await db.query<{ revision: number; status: Status }>(
          'SELECT revision,status FROM adventure_sessions WHERE id=$1 AND experience_id=$2 FOR UPDATE',[id,input.experienceId]);
        if (!row) throw new NotFoundException();
        checkRevision(input.expectedRevision,row.revision);
        if (input.status !== row.status && !sessionTransitions[row.status].includes(input.status))
          throw new ConflictException('Tranziție indisponibilă pentru sesiune.');
        const confirmed = await this.confirmed(db,id);
        if (input.capacity < confirmed) throw new ConflictException('Capacitatea este sub numărul de participanți confirmați.');
        await db.query(`UPDATE adventure_sessions SET location_id=$3,organiser_id=$4,meeting_point=$5,starts_at=$6,ends_at=$7,
          timezone=$8,capacity=$9,minimum_participants=$10,opens_at=$11,closes_at=$12,price_minor=$13,currency=$14,
          status=$15,cancellation_reason=$16,updated_by=$17,updated_at=now(),revision=revision+1
          WHERE id=$1 AND experience_id=$2`,fields);
        if (input.status === 'cancelled' && row.status !== 'cancelled') await db.query(
          "UPDATE adventure_participations SET status='cancelled',cancelled_at=now() WHERE session_id=$1 AND status='confirmed'",[id]);
      } else {
        await db.query(`INSERT INTO adventure_sessions(id,experience_id,location_id,organiser_id,meeting_point,starts_at,ends_at,
          timezone,capacity,minimum_participants,opens_at,closes_at,price_minor,currency,status,cancellation_reason,created_by,updated_by)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$17)`,fields);
      }
      return { id };
    });
  }

  async rateLimit(subject: string, maximum: number) {
    const { rows: [row] } = await this.db.pool.query<{ attempts: number }>(`INSERT INTO adventure_intake_limits
      VALUES ($1,now()+interval '10 minutes',1) ON CONFLICT(subject) DO UPDATE
      SET attempts=CASE WHEN adventure_intake_limits.expires_at<=now() THEN 1 ELSE adventure_intake_limits.attempts+1 END,
      expires_at=CASE WHEN adventure_intake_limits.expires_at<=now() THEN excluded.expires_at ELSE adventure_intake_limits.expires_at END
      RETURNING attempts`,[digest(subject)]);
    if (row.attempts > maximum) throw new HttpException('Încearcă din nou mai târziu.',429);
  }

  async submit(input: Enquiry, key: string, account: string | null) {
    if (input.consentReference !== 'adventure-intake-v1') throw new BadRequestException('Versiunea informării privind datele este invalidă.');
    const fingerprint = digest(JSON.stringify([account,input]));
    const demo = localDemoDatabaseEnabled();
    return this.db.transaction(async db => {
      // Serialise both retries with the same key and duplicate payloads submitted with a fresh key.
      await db.query('SELECT pg_advisory_xact_lock(701,hashtext($1))',[key]);
      await db.query('SELECT pg_advisory_xact_lock(702,hashtext($1))',[fingerprint]);
      const { rows: [existing] } = await db.query<{ id: string; fingerprint: string }>(
        'SELECT id,fingerprint FROM adventure_enquiries WHERE client_key=$1',[key]);
      if (existing) {
        if (existing.fingerprint !== fingerprint) throw new ConflictException('Cheia de trimitere a fost deja folosită.');
        return { id: existing.id, status: 'received' as const };
      }
      const { rows: [duplicate] } = await db.query<{ id: string }>(
        "SELECT id FROM adventure_enquiries WHERE fingerprint=$1 AND created_at>now()-interval '10 minutes' ORDER BY created_at DESC LIMIT 1",[fingerprint]);
      if (duplicate) return { id: duplicate.id, status: 'received' as const };
      if (input.contentId) {
        const result = await db.query<{ kind: string; mode: string | null }>(
          `SELECT kind,details->>'mode' AS mode FROM ${eventContentSource('$2',false)} c WHERE id=$1`,[input.contentId,demo]);
        if (!result.rowCount) throw new NotFoundException();
        if (input.kind === 'participation' && result.rows[0].mode !== 'participation')
          throw new ConflictException('Experiența nu primește cereri de participare.');
      }
      if (input.sessionId) {
        const session = await db.query(`SELECT 1 FROM adventure_sessions s JOIN ${eventContentSource('$3',false)} c ON c.id=s.experience_id
          WHERE s.id=$1 AND s.experience_id=$2 AND s.starts_at>now() AND s.status IN ('scheduled','open') FOR SHARE OF s`,
        [input.sessionId,input.contentId,demo]);
        if (!session.rowCount) throw new NotFoundException();
        if (input.kind === 'participation') {
          const open = await db.query(`SELECT 1 FROM adventure_sessions s JOIN ${eventContentSource('$3',false)} c ON c.id=s.experience_id
            JOIN adventure_session_capacity cap ON cap.id=s.id LEFT JOIN adventure_organisers o ON o.id=s.organiser_id
            WHERE s.id=$1 AND s.status='open' AND (s.opens_at IS NULL OR s.opens_at<=now()) AND (s.closes_at IS NULL OR s.closes_at>now())
            AND ${eventIntakeEligible} AND ${eventOrganiserEligible}
            AND cap.confirmed+$2<=s.capacity`,[input.sessionId,input.participantCount,demo]);
          if (!open.rowCount) throw new ConflictException('Sesiunea nu mai acceptă cereri pentru acest număr de participanți.');
        }
      }
      const id = randomUUID();
      await db.query(`INSERT INTO adventure_enquiries(id,client_key,fingerprint,website_account_id,content_id,session_id,kind,name,email,
        phone,participant_count,experience_level,message,consent_reference)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [id,key,fingerprint,account,input.contentId ?? null,input.sessionId ?? null,input.kind,input.name,input.email,input.phone ?? null,
        input.participantCount ?? null,input.experienceLevel ?? null,input.message ?? null,input.consentReference]);
      return { id, status: 'received' as const };
    });
  }

  enquiries(filters: z.infer<typeof contract.enquiryQuery>) {
    return paged<z.infer<typeof contract.enquiryRow>>(this.db.pool,`SELECT e.id,e.kind,e.name,e.email,e.status,c.title,
      e.session_id AS "sessionId",e.content_id AS "contentId",e.consent_reference AS "consentReference",
      p.status AS participation,e.created_at AS "createdAt"
      FROM adventure_enquiries e LEFT JOIN adventure_content c ON c.id=e.content_id
      LEFT JOIN adventure_participations p ON p.enquiry_id=e.id
      WHERE ($1 OR NOT coalesce(c.is_demo,false)) AND ($2::text IS NULL OR e.status=$2) AND ($3::text IS NULL OR e.kind=$3)
      AND ($4::text IS NULL OR p.status=$4) AND ($5::uuid IS NULL OR e.session_id=$5)
      AND ($6::text IS NULL OR strpos(lower(concat_ws(' ',e.name,e.email,e.id,e.session_id,c.title)),lower($6))>0)
      AND ($7::text IS NULL OR EXISTS(SELECT 1 FROM adventure_universes u WHERE u.content_id=c.id AND u.universe=$7))
      ${filters.pending ? "AND e.status<>'closed'" : ''}
      AND ($11::boolean IS NULL OR coalesce(c.is_demo,false)=$11)
      AND ($10::uuid IS NULL OR (c.id=$10 AND c.kind='experience'))
      AND ($8::uuid IS NULL OR (c.id=$8 AND c.kind='destination' AND e.consent_reference=$9))`,
    [demoContentEnabled(),filters.status ?? null,filters.kind ?? null,filters.participation ?? null,
      filters.sessionId ?? null,filters.q ?? null,filters.universe ?? null,filters.destinationId ?? null,destinationConsent,filters.experienceId ?? null,filters.demo ?? null],filters,'"createdAt" DESC');
  }

  async subscribeToDestination(slug: string, input: DestinationSubscription) {
    const fingerprint = digest(JSON.stringify([destinationConsent,slug,input.email]));
    const result = await this.db.pool.query(`
      WITH destination AS (
        SELECT id FROM adventure_content WHERE slug=$1 AND kind='destination' AND NOT is_demo
          AND publication='published' AND details->'notificationEnabled'='true'::jsonb FOR SHARE
      ), received AS (
        INSERT INTO adventure_enquiries(id,client_key,fingerprint,content_id,kind,name,email,consent_reference)
        SELECT $2,$3,$4,id,'interest',$5,$6,$7 FROM destination
        ON CONFLICT (content_id,lower(email)) WHERE consent_reference='adventure-destination-notification-v1' DO NOTHING
      )
      SELECT 1 FROM destination`, [slug,randomUUID(),randomUUID(),fingerprint,input.name,input.email,input.consentReference]);
    if (!result.rowCount) throw new NotFoundException();
    return { status:'received' as const };
  }

  async enquiry(id: string) {
    const { rows: [row] } = await this.db.pool.query(`SELECT e.id,e.kind,e.name,e.email,e.phone,e.message,e.participant_count,
      e.experience_level,e.consent_reference,e.created_at,e.status,e.assigned_to,e.session_id,e.content_id,c.title,
      p.status AS participation,p.attendance,p.confirmed_at,p.cancelled_at,
      coalesce((SELECT jsonb_agg(jsonb_build_object('body',n.body,'author',s.display_name,'at',n.created_at) ORDER BY n.created_at DESC)
       FROM adventure_enquiry_notes n JOIN staff_accounts s ON s.id=n.actor_id WHERE n.enquiry_id=e.id), '[]') AS notes
      FROM adventure_enquiries e LEFT JOIN adventure_content c ON c.id=e.content_id LEFT JOIN adventure_participations p ON p.enquiry_id=e.id
      WHERE e.id=$1 AND ($2 OR NOT coalesce(c.is_demo,false))`,[id,demoContentEnabled()]);
    if (!row) throw new NotFoundException();
    return row;
  }

  updateEnquiry(actor: string, id: string, input: z.infer<typeof contract.enquiryUpdate>) {
    return commercialWrite(this.db,actor,'adventure.enquiry.edit',id,async db => {
      const { rows: [row] } = await db.query<{ status: keyof typeof enquiryTransitions }>(`SELECT e.status
        FROM adventure_enquiries e LEFT JOIN adventure_content c ON c.id=e.content_id
        WHERE e.id=$1 AND ($2 OR NOT coalesce(c.is_demo,false)) FOR UPDATE OF e`,[id,developmentDemoContentEnabled()]);
      if (!row) throw new NotFoundException();
      if (input.status && input.status !== row.status && !enquiryTransitions[row.status].includes(input.status))
        throw new ConflictException('Tranziție indisponibilă pentru solicitare.');
      if (input.assignedTo) {
        const eligible = await db.query(`SELECT 1 FROM staff_accounts a JOIN staff_account_roles r ON r.staff_id=a.id
          JOIN staff_role_permissions p ON p.role_code=r.role_code WHERE a.id=$1 AND a.active AND p.permission='adventure.enquiries'`,[input.assignedTo]);
        if (!eligible.rowCount) throw new BadRequestException('Operatorul trebuie să aibă acces la solicitările Adventure Hub.');
      }
      await db.query(`UPDATE adventure_enquiries SET status=coalesce($2,status),updated_at=now(),
        assigned_to=CASE WHEN $3 THEN $4 ELSE assigned_to END,
        resolved_at=CASE WHEN $2='closed' THEN coalesce(resolved_at,now()) WHEN $2 IS NOT NULL THEN NULL ELSE resolved_at END WHERE id=$1`,
      [id,input.status ?? null,input.assignedTo !== undefined,input.assignedTo ?? null]);
      if (input.note) await db.query('INSERT INTO adventure_enquiry_notes (id,enquiry_id,actor_id,body) VALUES ($1,$2,$3,$4)',
        [randomUUID(),id,actor,input.note]);
      return { id };
    });
  }

  participation(actor: string, id: string, status: 'confirmed' | 'cancelled') {
    return commercialWrite(this.db,actor,'adventure.participation.' + status,id,async db => {
      const { rows: [row] } = await db.query<{ session_id: string; participant_count: number; status: string }>(
        `SELECT e.session_id,e.participant_count,e.status FROM adventure_enquiries e JOIN adventure_content c ON c.id=e.content_id
         WHERE e.id=$1 AND e.kind='participation' AND ($2 OR NOT c.is_demo) FOR UPDATE OF e`,[id,developmentDemoContentEnabled()]);
      if (!row) throw new NotFoundException();
      // Every capacity-changing operation takes the same session lock before counting.
      const { rows: [session] } = await db.query<{ status: string; capacity: number; starts_at: Date }>(
        'SELECT status,capacity,starts_at FROM adventure_sessions WHERE id=$1 FOR UPDATE',[row.session_id]);
      const { rows: [existing] } = await db.query<{ id: string; status: string }>(
        'SELECT id,status FROM adventure_participations WHERE enquiry_id=$1',[id]);
      if (existing?.status === status) return { id: existing.id };
      if (status === 'cancelled') {
        if (!existing || session.status === 'completed') throw new ConflictException('Participarea nu poate fi anulată.');
        await db.query("UPDATE adventure_participations SET status='cancelled',cancelled_at=now(),attendance=NULL WHERE id=$1",[existing.id]);
        return { id: existing.id };
      }
      const eligible = await db.query(`SELECT 1 FROM adventure_sessions s JOIN adventure_content c ON c.id=s.experience_id
        JOIN adventure_organisers parent ON parent.id=c.organiser_id LEFT JOIN adventure_organisers assigned ON assigned.id=s.organiser_id
        WHERE s.id=$1 AND c.publication='published' AND c.details->>'mode'='participation'
        AND c.details->>'operationalStatus'='active' AND c.details ?& ARRAY['eligibility','safety','cancellation']
        AND parent.verified AND parent.relationship='active' AND (c.is_demo OR NOT parent.is_demo)
        AND (assigned.id IS NULL OR (assigned.verified AND assigned.relationship='active' AND (c.is_demo OR NOT assigned.is_demo)))`,[row.session_id]);
      if (!eligible.rowCount || row.status === 'closed' || session.status !== 'open' || session.starts_at.getTime() <= Date.now())
        throw new ConflictException('Solicitarea sau sesiunea nu mai permite confirmarea.');
      if (await this.confirmed(db,row.session_id) + row.participant_count > session.capacity)
        throw new ConflictException('Nu sunt suficiente locuri disponibile.');
      const participation = existing?.id ?? randomUUID();
      await db.query(`INSERT INTO adventure_participations(id,enquiry_id,session_id,participant_count,status,confirmed_by)
        VALUES ($1,$2,$3,$4,'confirmed',$5) ON CONFLICT(enquiry_id) DO UPDATE SET
        status='confirmed',confirmed_at=now(),confirmed_by=excluded.confirmed_by,cancelled_at=NULL`,
      [participation,id,row.session_id,row.participant_count,actor]);
      return { id: participation };
    });
  }

  attendance(actor: string, id: string, status: 'attended' | 'absent') {
    return commercialWrite(this.db,actor,'adventure.attendance.' + status,id,async db => {
      const result = await db.query(`UPDATE adventure_participations p SET attendance=$2
        FROM adventure_sessions s JOIN adventure_content c ON c.id=s.experience_id
        WHERE p.enquiry_id=$1 AND p.session_id=s.id AND ($3 OR NOT c.is_demo)
        AND s.status='completed' AND p.status='confirmed'`, [id,status,developmentDemoContentEnabled()]);
      if (!result.rowCount) throw new ConflictException('Prezența poate fi înregistrată pentru participări confirmate la sesiuni încheiate.');
      return { id };
    });
  }

  private async confirmed(db: PoolClient, id: string) {
    const { rows: [row] } = await db.query<{ confirmed: number }>('SELECT confirmed FROM adventure_session_capacity WHERE id=$1',[id]);
    return row.confirmed;
  }
}
