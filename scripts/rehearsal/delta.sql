-- Change REPORT (does not modify public tables): what changed between this
-- database ("old", at cutover) and the copy of the new backend in schema
-- "incoming", by primary key and whole-row md5. Run only on a disposable copy.
-- It shows why a timestamp filter is not enough: it counts in-place updates in
-- tables without updated_at, and deletes.
\set ON_ERROR_STOP on
SET client_min_messages = warning;
\pset format unaligned
\pset tuples_only on
SELECT format('delta %s inserts=%s updates=%s deletes=%s', t,
  (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM incoming.%I i WHERE NOT EXISTS (SELECT 1 FROM public.%I p WHERE p.id = i.id)', t, t), false, true, '')))[1]::text,
  (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM incoming.%I i JOIN public.%I p ON p.id = i.id WHERE md5(i::text) <> md5(p::text)', t, t), false, true, '')))[1]::text,
  (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM public.%I p WHERE NOT EXISTS (SELECT 1 FROM incoming.%I i WHERE i.id = p.id)', t, t), false, true, '')))[1]::text)
FROM unnest(ARRAY['job_roles','members','jobs','applications','push_subscriptions','whatsapp_login_challenges',
                  'urgent_shifts','urgent_assignments','shift_ratings','chat_messages','member_blocks','reports']) AS t
ORDER BY t;
