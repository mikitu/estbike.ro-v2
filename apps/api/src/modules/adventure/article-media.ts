export const articleMediaFields = `m.id AS "mediaRef",coalesce(m.reference,'/adventure-media/'||m.id) AS href,
  m.alt,m.caption,m.credit,m.illustrative`;

export const publicArticleHero = `(SELECT jsonb_strip_nulls(to_jsonb(hero)) FROM (
  SELECT ${articleMediaFields} FROM adventure_media m WHERE m.id=nullif(r.document#>>'{hero,mediaRef}','')::uuid AND m.rights='cleared'
  AND m.role IN ('hero','gallery') AND m.detached_at IS NULL) hero)`;
