-- SYNTHETIC rehearsal data only. Every name, phone and code below is invented.
-- Phones use the reserved-looking +91 00000 000xx range; nothing here is real.
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.members (id, role, member_code, name, phone, device_key_hash, place, titles, phone_verified_at, employer_type)
VALUES
  ('00000000-0000-4000-8000-000000000001','employer','TEST-E1','Test Hospital One','+910000000001','synthetic-dk-e1','Test Town','{}',now(),'hospital'),
  ('00000000-0000-4000-8000-000000000002','employer','TEST-E2','Test Clinic Two','+910000000002','synthetic-dk-e2','Test Town','{}',now(),'clinic'),
  ('00000000-0000-4000-8000-000000000011','seeker','TEST-S1','Test Seeker One','+910000000011','synthetic-dk-s1','Test Town','{pharmacist}',now(),'hospital'),
  ('00000000-0000-4000-8000-000000000012','seeker','TEST-S2','Test Seeker Two','+910000000012','synthetic-dk-s2','Test Village','{staff_nurse_female}',now(),'hospital'),
  ('00000000-0000-4000-8000-000000000013','seeker','TEST-S3','Test Seeker Three','+910000000013','synthetic-dk-s3','Test Village','{lab_technician}',NULL,'hospital');
UPDATE public.members SET wa_profile = '{"synthetic":true,"lang":"te"}'::jsonb, skills = 'synthetic skill' WHERE id = '00000000-0000-4000-8000-000000000011';

INSERT INTO public.jobs (id, employer_id, role_id, posts_count, salary_min, salary_max, shift, place)
VALUES
  ('00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000001','pharmacist',2,15000,20000,'day','Test Town'),
  ('00000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000002','staff_nurse_female',1,12000,16000,'night','Test Town');

INSERT INTO public.applications (id, job_id, seeker_id, status, initiated_by)
VALUES
  ('00000000-0000-4000-8000-000000000201','00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000011','shortlisted','seeker'),
  ('00000000-0000-4000-8000-000000000202','00000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000012','interested','employer');

INSERT INTO public.urgent_shifts (id, employer_id, role_id, shift_date, start_time, end_time, pay_per_shift, needed_count, place)
VALUES ('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000001','pharmacist_shift_cover',DATE '2030-01-01',TIME '09:00',TIME '17:00',900,1,'Test Town');

-- Use the real function so its locking and "filled" logic run on the fixture.
SELECT accepted, reason FROM public.accept_urgent_shift('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000011');

INSERT INTO public.shift_ratings (assignment_id, rater_id, rated_id, rating)
SELECT a.id, '00000000-0000-4000-8000-000000000001', a.seeker_id, 5
FROM public.urgent_assignments a WHERE a.shift_id = '00000000-0000-4000-8000-000000000301';

INSERT INTO public.chat_messages (id, application_id, sender_id, recipient_id, kind, body, media_path)
VALUES
  ('00000000-0000-4000-8000-000000000401','00000000-0000-4000-8000-000000000201','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011','text','synthetic hello',NULL),
  ('00000000-0000-4000-8000-000000000402','00000000-0000-4000-8000-000000000201','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001','photo','','synthetic/a1/photo-1.bin'),
  ('00000000-0000-4000-8000-000000000403','00000000-0000-4000-8000-000000000202','00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000002','voice','','synthetic/a2/voice-1.bin');

INSERT INTO public.member_blocks (blocker_id, blocked_id) VALUES ('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000001');
INSERT INTO public.reports (reporter_id, reported_id, message_id, application_id, reason)
VALUES ('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000403','00000000-0000-4000-8000-000000000202','synthetic test');
INSERT INTO public.push_subscriptions (member_id, endpoint, p256dh, auth)
VALUES ('00000000-0000-4000-8000-000000000011','https://push.invalid/synthetic-1','synthetic-p256dh','synthetic-auth');
INSERT INTO public.whatsapp_login_challenges (code, device_key_hash, role, expires_at)
VALUES ('TST0001','synthetic-dk-new','seeker', now() + interval '10 minutes');
COMMIT;
