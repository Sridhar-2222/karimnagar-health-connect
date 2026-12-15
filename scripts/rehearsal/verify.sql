-- Deterministic fingerprint of the database. Run on the source and on the
-- restore; the two outputs must be byte-identical. It prints full definitions
-- (not just names) so a weakened policy, function, constraint, trigger, index
-- or grant changes the output. Object OIDs and "now" are never printed.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
\pset footer off

SELECT '== tables (rows, md5 of rows ordered by primary key)';
SELECT format('%s rows=%s md5=%s', t,
  (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM public.%I', t), false, true, '')))[1]::text,
  (xpath('/row/m/text()', query_to_xml(format('SELECT md5(coalesce(string_agg(x::text, E''\n'' ORDER BY x.id), '''')) AS m FROM public.%I x', t), false, true, '')))[1]::text)
FROM (SELECT relname AS t FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r') s
ORDER BY t;

SELECT '== columns';
SELECT format('%s.%s %s notnull=%s default=%s', c.relname, a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull,
       coalesce(pg_get_expr(d.adbin, d.adrelid), '-'))
FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY 1;

SELECT '== sequences (value and is_called read from the sequence itself; full options)';
SELECT format('%s last_value=%s is_called=%s type=%s start=%s inc=%s min=%s max=%s cache=%s cycle=%s owner=%s', sequencename,
  (xpath('/row/v/text()', query_to_xml(format('SELECT last_value AS v FROM public.%I', sequencename), false, true, '')))[1]::text,
  (xpath('/row/c/text()', query_to_xml(format('SELECT is_called AS c FROM public.%I', sequencename), false, true, '')))[1]::text,
  data_type, start_value, increment_by, min_value, max_value, cache_size, cycle, sequenceowner)
FROM pg_sequences WHERE schemaname = 'public' ORDER BY 1;

SELECT '== owners (schema, tables, sequences, functions)';
SELECT format('schema public owner=%s', pg_get_userbyid(nspowner)) FROM pg_namespace WHERE nspname = 'public';
SELECT format('%s %s owner=%s', relkind, relname, pg_get_userbyid(relowner))
FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'S', 'v', 'm') ORDER BY 1;
SELECT format('function %s owner=%s', p.oid::regprocedure, pg_get_userbyid(p.proowner))
FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace ORDER BY 1;

SELECT '== API roles (attributes and memberships)';
SELECT format('%s super=%s inherit=%s createrole=%s createdb=%s login=%s bypassrls=%s replication=%s',
  rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin, rolbypassrls, rolreplication)
FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1;
SELECT format('member %s of %s admin=%s', pg_get_userbyid(m.member), pg_get_userbyid(m.roleid), m.admin_option)
FROM pg_auth_members m
WHERE pg_get_userbyid(m.member) IN ('anon', 'authenticated', 'service_role')
   OR pg_get_userbyid(m.roleid) IN ('anon', 'authenticated', 'service_role')
ORDER BY 1;

SELECT '== default ACLs';
SELECT format('%s in=%s type=%s %s', pg_get_userbyid(defaclrole), coalesce(defaclnamespace::regnamespace::text, '(all)'),
  defaclobjtype, array_to_string(defaclacl, ' '))
FROM pg_default_acl ORDER BY 1;

SELECT '== constraints (definition; all must be validated)';
SELECT format('%s.%s %s validated=%s %s', conrelid::regclass, conname, contype, convalidated, pg_get_constraintdef(oid, true))
FROM pg_constraint WHERE connamespace = 'public'::regnamespace ORDER BY 1;

SELECT '== rls';
SELECT format('%s rls=%s force=%s', relname, relrowsecurity, relforcerowsecurity)
FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' ORDER BY 1;

SELECT '== policies (with using / with check)';
SELECT format('%s %s %s %s roles=%s using=%s check=%s', tablename, policyname, permissive, cmd, roles,
       coalesce(qual, '-'), coalesce(with_check, '-'))
FROM pg_policies WHERE schemaname = 'public' ORDER BY 1;

SELECT '== table grants (every grantee, PUBLIC included)';
SELECT format('%s %s', c.relname, coalesce(array_to_string(c.relacl, ' '), 'default'))
FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'S', 'v') ORDER BY 1;

SELECT '== column grants';
SELECT format('%s.%s %s', c.relname, a.attname, array_to_string(a.attacl, ' '))
FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
WHERE c.relnamespace = 'public'::regnamespace AND a.attacl IS NOT NULL ORDER BY 1;

SELECT '== schema grants';
SELECT format('public %s', coalesce(array_to_string(nspacl, ' '), 'default')) FROM pg_namespace WHERE nspname = 'public';

SELECT '== functions (security, volatility, config, acl, md5 of full definition)';
SELECT format('%s secdef=%s volatile=%s config=%s acl=%s def_md5=%s', p.oid::regprocedure, p.prosecdef, p.provolatile,
       coalesce(array_to_string(p.proconfig, ','), '-'),
       coalesce(array_to_string(p.proacl, ' '), 'default'), md5(pg_get_functiondef(p.oid)))
FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace ORDER BY 1;

SELECT '== triggers';
SELECT format('%s enabled=%s', pg_get_triggerdef(t.oid, true), t.tgenabled)
FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
WHERE NOT t.tgisinternal AND c.relnamespace = 'public'::regnamespace ORDER BY 1;

SELECT '== indexes';
SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' ORDER BY 1;

SELECT '== comments';
SELECT format('%s.%s %s', c.relname, coalesce(a.attname, '-'), d.description)
FROM pg_description d JOIN pg_class c ON c.oid = d.objoid AND d.classoid = 'pg_class'::regclass
LEFT JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = d.objsubid AND d.objsubid > 0
WHERE c.relnamespace = 'public'::regnamespace ORDER BY 1;

SELECT '== media paths';
SELECT media_path FROM public.chat_messages WHERE media_path IS NOT NULL ORDER BY 1;
