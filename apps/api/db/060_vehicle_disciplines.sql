-- Preserve the original frontend snapshot and unknown labels (e.g. new acronyms).
CREATE FUNCTION canonical_vehicle_discipline(raw_label text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  WITH cleaned AS (
    SELECT nullif(btrim(regexp_replace(raw_label, '[[:space:]]+', ' ', 'g')), '') AS label
  )
  SELECT coalesce((
    SELECT name FROM unnest(ARRAY[
      'Adventure','ATV','Clasic','Copii','Cross','Cruiser','Dual Sport','Enduro',
      'Gravel','Mountain','MTB','Naked','Off-road','Pliabile','Recreational',
      'Road','Scrambler','Scuter','Sport','SSV','Street','Touring','Trail','Urban','Utility','UTV'
    ]) AS labels(name)
    WHERE lower(name) = lower(cleaned.label)
  ), cleaned.label) FROM cleaned
$$;

CREATE FUNCTION set_vehicle_discipline() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.discipline := canonical_vehicle_discipline(NEW.discipline);
  RETURN NEW;
END
$$;

CREATE TRIGGER vehicles_normalize_discipline BEFORE INSERT OR UPDATE OF discipline ON vehicles
FOR EACH ROW EXECUTE FUNCTION set_vehicle_discipline();
