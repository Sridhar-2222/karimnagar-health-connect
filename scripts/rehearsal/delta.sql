-- Rollback reverse delta: bring the OLD database (this one) to the state of
-- the NEW one, whose tables were copied into schema "incoming".
-- The delta is computed by primary key and whole-row md5, so it includes
-- inserts, in-place updates (also in tables with no updated_at) and deletes.
-- Set rehearsal.mode = 'full' or 'inserts-only' (the negative control).
\set ON_ERROR_STOP on
SET client_min_messages = warning;
\pset format unaligned
\pset tuples_only on
BEGIN;
SET LOCAL session_replication_role = replica;  -- keep updated_at exactly as copied; FKs are re-checked below
CREATE TEMP TABLE delta_counts (t text, inserts int, updates int, deletes int);
DO $$
DECLARE
  tabs text[] := ARRAY['job_roles','members','jobs','applications','push_subscriptions','whatsapp_login_challenges',
                       'urgent_shifts','urgent_assignments','shift_ratings','chat_messages','member_blocks','reports'];
  t text; cols text; n_ins int; n_upd int; n_del int; mode text := current_setting('rehearsal.mode');
BEGIN
  FOREACH t IN ARRAY tabs LOOP
    EXECUTE format('SELECT count(*) FROM incoming.%I i WHERE NOT EXISTS (SELECT 1 FROM public.%I p WHERE p.id = i.id)', t, t) INTO n_ins;
    EXECUTE format('SELECT count(*) FROM incoming.%I i JOIN public.%I p ON p.id = i.id WHERE md5(i::text) <> md5(p::text)', t, t) INTO n_upd;
    EXECUTE format('SELECT count(*) FROM public.%I p WHERE NOT EXISTS (SELECT 1 FROM incoming.%I i WHERE i.id = p.id)', t, t) INTO n_del;
    INSERT INTO delta_counts VALUES (t, n_ins, n_upd, n_del);
  END LOOP;
  IF mode = 'full' THEN
    FOR i IN REVERSE array_length(tabs, 1) .. 1 LOOP   -- children first
      EXECUTE format('DELETE FROM public.%I p WHERE NOT EXISTS (SELECT 1 FROM incoming.%I i WHERE i.id = p.id)', tabs[i], tabs[i]);
    END LOOP;
  END IF;
  FOREACH t IN ARRAY tabs LOOP                         -- parents first
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO cols
    FROM pg_attribute WHERE attrelid = format('public.%I', t)::regclass AND attnum > 0 AND NOT attisdropped;
    IF mode = 'full' THEN
      EXECUTE format('UPDATE public.%I p SET (%s) = (SELECT %s FROM incoming.%I i WHERE i.id = p.id)
                      WHERE EXISTS (SELECT 1 FROM incoming.%I i WHERE i.id = p.id AND md5(i::text) <> md5(p::text))',
                     t, cols, cols, t, t);
    END IF;
    EXECUTE format('INSERT INTO public.%I SELECT * FROM incoming.%I i WHERE NOT EXISTS (SELECT 1 FROM public.%I p WHERE p.id = i.id)', t, t, t);
  END LOOP;
END $$;
SELECT format('delta %s inserts=%s updates=%s deletes=%s', t, inserts, updates, deletes) FROM delta_counts ORDER BY t;
-- Re-check every foreign key, because replica mode skipped the FK triggers.
DO $$
DECLARE c record; n int;
BEGIN
  FOR c IN SELECT conrelid::regclass AS child, confrelid::regclass AS parent, conkey, confkey FROM pg_constraint
           WHERE contype = 'f' AND connamespace = 'public'::regnamespace LOOP
    EXECUTE format('SELECT count(*) FROM %s ch WHERE (%s) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM %s pa WHERE (%s) = (%s))',
      c.child,
      (SELECT string_agg('ch.' || quote_ident(attname), ', ') FROM pg_attribute WHERE attrelid = c.child AND attnum = ANY (c.conkey)),
      c.parent,
      (SELECT string_agg('pa.' || quote_ident(attname), ', ') FROM pg_attribute WHERE attrelid = c.parent AND attnum = ANY (c.confkey)),
      (SELECT string_agg('ch.' || quote_ident(attname), ', ') FROM pg_attribute WHERE attrelid = c.child AND attnum = ANY (c.conkey)))
    INTO n;
    IF n > 0 THEN RAISE EXCEPTION 'orphan rows after delta: % -> % (%)', c.child, c.parent, n; END IF;
  END LOOP;
END $$;
DROP SCHEMA incoming CASCADE;
COMMIT;
