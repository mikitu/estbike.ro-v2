import { adventureWebDemoEnabled } from '../../core/config';

// The established public view remains the production authority. The optional union
// is bound to the local development database by the caller. Persisted WEB
// demo data is opt-in for reads and always excluded from intake.
export function eventContentSource(demo: string, includeDataset = adventureWebDemoEnabled()) {
  const columns = "id,kind,slug,title,summary,details,blocks,featured,is_demo,seo_title,seo_description,organiser_id,editorial_concept";
  return `(SELECT ${columns} FROM adventure_public_content
    UNION ALL
    SELECT c.${columns.replaceAll(",", ",c.")} FROM adventure_content c
    LEFT JOIN adventure_organisers o ON o.id=c.organiser_id
    LEFT JOIN adventure_route_access a ON a.id=c.id
    WHERE ${demo} AND c.is_demo AND c.publication='published'
      ${includeDataset ? '' : 'AND c.dataset IS NULL'}
      AND (c.kind='destination'
        OR (c.kind='experience' AND o.verified AND o.relationship='active')
        OR (c.kind='route' AND a.approved_at IS NOT NULL AND a.access='permitted' AND a.verification='verified')))`;
}

export const eventOrganiserEligible = `(s.organiser_id IS NULL OR
  (o.verified AND o.relationship='active' AND (c.is_demo OR NOT o.is_demo)))`;

export const eventIntakeEligible = `c.details->>'operationalStatus'='active'
  AND c.details ?& ARRAY['eligibility','safety','cancellation']`;
