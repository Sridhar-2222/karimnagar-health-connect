-- Deterministic fingerprint of the database. Run on source and on restore;
-- the two outputs must be byte-identical. No timestamps of "now" are printed.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
\pset footer off
SELECT '== tables (rows, md5 of rows ordered by primary key)';
SELECT format('%s rows=%s md5=%s', t, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM public.%I', t), false, true, '')))[1]::text,
       (xpath('/row/m/text()', query_to_xml(format('SELECT md5(coalesce(string_agg(x::text, E''\n'' ORDER BY x.id), '''')) AS m FROM public.%I x', t), false, true, '')))[1]::text)
FROM unnest(ARRAY['job_roles','members','jobs','applications','push_subscriptions','whatsapp_login_challenges','urgent_shifts','urgent_assignments','shift_ratings','chat_messages','member_blocks','reports']) AS t
ORDER BY t;
SELECT '== sequences';
SELECT format('%s last_value=%s', sequencename, coalesce(last_value::text,'unused')) FROM pg_sequences WHERE schemaname='public' ORDER BY 1;
SELECT '== constraints (all must be validated)';
SELECT format('%s.%s %s validated=%s', conrelid::regclass, conname, contype, convalidated) FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY 1;
SELECT '== rls';
SELECT format('%s rls=%s', relname, relrowsecurity) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY 1;
SELECT '== policies';
SELECT format('%s %s %s roles=%s', tablename, policyname, cmd, roles) FROM pg_policies WHERE schemaname='public' ORDER BY 1;
SELECT '== grants';
SELECT format('%s %s %s', table_name, grantee, string_agg(privilege_type, ',' ORDER BY privilege_type)) FROM information_schema.role_table_grants
WHERE table_schema='public' AND grantee IN ('anon','authenticated','service_role') GROUP BY table_name, grantee ORDER BY 1;
SELECT '== functions';
SELECT format('%s secdef=%s acl=%s', p.oid::regprocedure, p.prosecdef, p.proacl) FROM pg_proc p WHERE pronamespace='public'::regnamespace ORDER BY 1;
SELECT '== triggers';
SELECT format('%s %s', tgrelid::regclass, tgname) FROM pg_trigger WHERE NOT tgisinternal ORDER BY 1;
SELECT '== indexes';
SELECT format('%s %s', tablename, indexname) FROM pg_indexes WHERE schemaname='public' ORDER BY 1;
SELECT '== orphan media references (rows whose media_path has no object in the manifest are checked by the shell script)';
SELECT media_path FROM public.chat_messages WHERE media_path IS NOT NULL ORDER BY 1;
