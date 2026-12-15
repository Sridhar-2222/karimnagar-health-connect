-- Real permission checks with SET ROLE (not only the superuser view).
-- Expected model from migrations 0000-0004:
--   anon, authenticated: SELECT on job_roles only; nothing else; cannot run accept_urgent_shift.
--   service_role: full access to every table (BYPASSRLS on Supabase) and may run accept_urgent_shift.
-- Each check prints "ok ..." or raises, so psql stops with an error.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on

CREATE OR REPLACE FUNCTION pg_temp.expect(role_name text, stmt text, should_work boolean) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE worked boolean := true; err text := '';
BEGIN
  BEGIN
    EXECUTE format('SET LOCAL ROLE %I', role_name);
    EXECUTE stmt;
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'rollback-marker';
  EXCEPTION
    WHEN raise_exception THEN
      IF SQLERRM <> 'rollback-marker' THEN worked := false; err := SQLERRM; END IF;
    WHEN insufficient_privilege THEN worked := false; err := SQLERRM;
  END;
  RESET ROLE;
  IF worked IS DISTINCT FROM should_work THEN
    RAISE EXCEPTION 'PERMISSION MISMATCH: % ran "%": expected %, got % %', role_name, stmt,
      CASE WHEN should_work THEN 'allowed' ELSE 'denied' END, CASE WHEN worked THEN 'allowed' ELSE 'denied' END, err;
  END IF;
  RETURN format('ok %s %s: %s', role_name, CASE WHEN should_work THEN 'allowed' ELSE 'denied' END, stmt);
END $$;

BEGIN;
-- Browser roles
SELECT pg_temp.expect('anon', 'SELECT count(*) FROM public.job_roles', true);
SELECT pg_temp.expect('authenticated', 'SELECT count(*) FROM public.job_roles', true);
SELECT pg_temp.expect(r, format('SELECT 1 FROM public.%I LIMIT 1', t), false)
FROM unnest(ARRAY['anon','authenticated']) r,
     unnest(ARRAY['members','jobs','applications','push_subscriptions','whatsapp_login_challenges','urgent_shifts',
                  'urgent_assignments','shift_ratings','chat_messages','member_blocks','reports']) t
ORDER BY 1;
-- Writes to every private table are denied for both browser roles.
SELECT pg_temp.expect(r, format(op, t), false)
FROM unnest(ARRAY['anon','authenticated']) r,
     unnest(ARRAY['members','jobs','applications','push_subscriptions','whatsapp_login_challenges','urgent_shifts',
                  'urgent_assignments','shift_ratings','chat_messages','member_blocks','reports']) t,
     unnest(ARRAY['INSERT INTO public.%I DEFAULT VALUES',
                  'UPDATE public.%I SET id = id WHERE false',
                  'DELETE FROM public.%I WHERE false',
                  'TRUNCATE public.%I']) op
ORDER BY 1;
SELECT pg_temp.expect(r, 'INSERT INTO public.job_roles VALUES (''x'',''XX'',''x'',''x'',''x'',99)', false) FROM unnest(ARRAY['anon','authenticated']) r ORDER BY 1;
SELECT pg_temp.expect(r, 'UPDATE public.job_roles SET name_en = name_en', false) FROM unnest(ARRAY['anon','authenticated']) r ORDER BY 1;
SELECT pg_temp.expect(r, 'DELETE FROM public.job_roles', false) FROM unnest(ARRAY['anon','authenticated']) r ORDER BY 1;
SELECT pg_temp.expect(r, 'SELECT nextval(''public.member_public_seq'')', false) FROM unnest(ARRAY['anon','authenticated']) r ORDER BY 1;
SELECT pg_temp.expect(r, 'SELECT * FROM public.accept_urgent_shift(gen_random_uuid(), gen_random_uuid())', false)
FROM unnest(ARRAY['anon','authenticated']) r ORDER BY 1;
SELECT pg_temp.expect(r, 'CREATE TABLE public.intruder (id int)', false) FROM unnest(ARRAY['anon','authenticated']) r ORDER BY 1;

-- Server role
SELECT pg_temp.expect('service_role', format('SELECT 1 FROM public.%I LIMIT 1', t), true)
FROM unnest(ARRAY['job_roles','members','jobs','applications','push_subscriptions','whatsapp_login_challenges','urgent_shifts',
                  'urgent_assignments','shift_ratings','chat_messages','member_blocks','reports']) t ORDER BY 1;
SELECT pg_temp.expect('service_role', 'INSERT INTO public.members (role, member_code, name, phone, device_key_hash, place) VALUES (''seeker'',''TEST-P1'',''Perm'',''+910000000099'',''synthetic-dk-p1'',''Test Town'')', true);
SELECT pg_temp.expect('service_role', 'SELECT * FROM public.accept_urgent_shift(gen_random_uuid(), gen_random_uuid())', true);
-- RLS really filters: with RLS on and no policy, a role that has a grant but no BYPASSRLS sees zero rows.
CREATE ROLE rehearsal_no_bypass NOLOGIN;
GRANT USAGE ON SCHEMA public TO rehearsal_no_bypass;
GRANT SELECT ON public.members TO rehearsal_no_bypass;
SET LOCAL ROLE rehearsal_no_bypass;
SELECT CASE WHEN count(*) = 0 THEN 'ok RLS hides members from a granted role without a policy'
            ELSE 'RLS LEAK ' || count(*) END FROM public.members;
RESET ROLE;
ROLLBACK;
