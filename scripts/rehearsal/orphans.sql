-- Independent foreign-key orphan check for every FK in schema public.
-- Column pairs come from unnest(conkey, confkey) WITH ORDINALITY, so composite keys pair
-- in declared order. Postgres semantics:
--   MATCH SIMPLE (default): a child row is checked only when ALL its FK columns are non-null.
--   MATCH FULL: all null = not checked; some but not all null = violation; all non-null = must match.
-- Raises "ORPHANS FOUND" if any child row breaks its FK; prints "orphan check: none" otherwise.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
SET client_min_messages = warning;
DO $$
DECLARE
  c record; n int; total int := 0; detail text := '';
  allnn text; anynull text; allnull text; join_on text;
BEGIN
  FOR c IN
    SELECT con.conname, con.conrelid::regclass AS child, con.confrelid::regclass AS parent, con.confmatchtype,
           array_agg(quote_ident(ca.attname) ORDER BY k.ord) AS ccols,
           array_agg(quote_ident(pa.attname) ORDER BY k.ord) AS pcols
    FROM pg_constraint con
    CROSS JOIN LATERAL unnest(con.conkey, con.confkey) WITH ORDINALITY AS k(ck, pk, ord)
    JOIN pg_attribute ca ON ca.attrelid = con.conrelid AND ca.attnum = k.ck
    JOIN pg_attribute pa ON pa.attrelid = con.confrelid AND pa.attnum = k.pk
    WHERE con.contype = 'f' AND con.connamespace = 'public'::regnamespace
    GROUP BY con.oid, con.conname, con.conrelid, con.confrelid, con.confmatchtype
    ORDER BY con.conname
  LOOP
    SELECT string_agg(format('ch.%s IS NOT NULL', x), ' AND '),
           string_agg(format('ch.%s IS NULL', x), ' OR '),
           string_agg(format('ch.%s IS NULL', x), ' AND ')
      INTO allnn, anynull, allnull FROM unnest(c.ccols) x;
    SELECT string_agg(format('pa.%s = ch.%s', p, ch), ' AND ') INTO join_on
      FROM unnest(c.pcols, c.ccols) AS u(p, ch);
    IF c.confmatchtype = 'f' THEN
      EXECUTE format('SELECT count(*) FROM %s ch WHERE ((%s) AND NOT (%s)) OR ((%s) AND NOT EXISTS (SELECT 1 FROM %s pa WHERE %s))',
                     c.child, anynull, allnull, allnn, c.parent, join_on) INTO n;
    ELSE
      EXECUTE format('SELECT count(*) FROM %s ch WHERE (%s) AND NOT EXISTS (SELECT 1 FROM %s pa WHERE %s)',
                     c.child, allnn, c.parent, join_on) INTO n;
    END IF;
    IF n > 0 THEN detail := detail || format(' %s(%s->%s)=%s', c.conname, c.child, c.parent, n); END IF;
    total := total + n;
  END LOOP;
  IF total > 0 THEN RAISE EXCEPTION 'ORPHANS FOUND: %;%', total, detail; END IF;
END $$;
SELECT 'orphan check: none';
