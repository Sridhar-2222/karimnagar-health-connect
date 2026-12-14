-- Checks run after schema.sql on a clean database. Everything it inserts is rolled back at the end.
BEGIN;

DO $$
DECLARE
  n integer;
  employer uuid;
  seeker_a uuid;
  seeker_b uuid;
  shift uuid;
  role_id text;
  r record;
BEGIN
  SELECT count(*) INTO n FROM information_schema.tables WHERE table_schema = 'hj' AND table_type = 'BASE TABLE';
  IF n <> 12 THEN RAISE EXCEPTION 'expected 12 tables in hj, found %', n; END IF;

  SELECT count(*) INTO n FROM pg_tables WHERE schemaname = 'hj' AND NOT rowsecurity;
  IF n <> 0 THEN RAISE EXCEPTION '% table(s) in hj have row level security off', n; END IF;

  SELECT count(*) INTO n FROM hj.job_roles;
  IF n < 27 THEN RAISE EXCEPTION 'job roles not seeded (found %)', n; END IF;

  IF has_schema_privilege('anon', 'hj', 'USAGE') OR has_schema_privilege('authenticated', 'hj', 'USAGE') THEN
    RAISE EXCEPTION 'browser roles must not be able to enter schema hj';
  END IF;
  IF NOT has_schema_privilege('service_role', 'hj', 'USAGE') THEN
    RAISE EXCEPTION 'service_role cannot enter schema hj';
  END IF;

  -- Urgent shift with one place: the first verified seeker gets it, the second is told it is full.
  SELECT id INTO role_id FROM hj.job_roles ORDER BY sort_order LIMIT 1;
  INSERT INTO hj.members (role, member_code, name, phone, device_key_hash, place, phone_verified_at)
    VALUES ('employer', 'T-EMP', 'Test employer', '9000000001', 'hash-emp', 'Test town', now()) RETURNING id INTO employer;
  INSERT INTO hj.members (role, member_code, name, phone, device_key_hash, place, phone_verified_at)
    VALUES ('seeker', 'T-SA', 'Test seeker A', '9000000002', 'hash-sa', 'Test town', now()) RETURNING id INTO seeker_a;
  INSERT INTO hj.members (role, member_code, name, phone, device_key_hash, place, phone_verified_at)
    VALUES ('seeker', 'T-SB', 'Test seeker B', '9000000003', 'hash-sb', 'Test town', now()) RETURNING id INTO seeker_b;
  INSERT INTO hj.urgent_shifts (employer_id, role_id, shift_date, start_time, end_time, pay_per_shift, needed_count, place)
    VALUES (employer, role_id, current_date, '09:00', '17:00', 500, 1, 'Test town') RETURNING id INTO shift;

  SELECT * INTO r FROM hj.accept_urgent_shift(shift, seeker_a);
  IF NOT r.accepted THEN RAISE EXCEPTION 'first accept refused: %', r.reason; END IF;
  SELECT * INTO r FROM hj.accept_urgent_shift(shift, seeker_b);
  IF r.accepted OR r.reason NOT IN ('slots_full', 'shift_not_open') THEN
    RAISE EXCEPTION 'second accept should be refused as full, got accepted=% reason=%', r.accepted, r.reason;
  END IF;

  SELECT count(*) INTO n FROM hj.urgent_shifts WHERE id = shift AND status = 'filled' AND urgent_code LIKE 'URG-%';
  IF n <> 1 THEN RAISE EXCEPTION 'shift should be filled and carry a URG code'; END IF;

  RAISE NOTICE 'schema checks passed';
END;
$$;

ROLLBACK;
