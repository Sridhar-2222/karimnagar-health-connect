ALTER TABLE public.members ADD COLUMN available_today_date DATE;
ALTER TABLE public.members ADD COLUMN available_today_titles TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.members ADD COLUMN available_today_place TEXT NOT NULL DEFAULT '';
CREATE INDEX members_available_today_idx ON public.members (available_today_date) WHERE available_today_date IS NOT NULL;

INSERT INTO public.job_roles (id, code_prefix, name_en, name_te, icon, sort_order) VALUES
  ('home_nursing', 'HN', 'Home nursing', 'ఇంటి నర్సింగ్', '🏠', 22),
  ('patient_attendant', 'AT', 'Patient attendant', 'పేషెంట్ అటెండెంట్', '🤝', 23),
  ('hospital_catering', 'CT', 'Hospital catering', 'ఆసుపత్రి కేటరింగ్', '🍲', 24),
  ('health_camp_staff', 'HE', 'Health camp staff', 'హెల్త్ క్యాంప్ సిబ్బంది', '⛺', 25),
  ('scrub_nurse', 'SN', 'Scrub nurse', 'స్క్రబ్ నర్స్', '🥼', 26),
  ('pharmacist_shift_cover', 'PC', 'Pharmacist shift cover', 'ఫార్మసిస్ట్ షిఫ్ట్ కవర్', '💊', 27)
ON CONFLICT (id) DO NOTHING;

CREATE SEQUENCE public.urgent_public_seq START WITH 1;
CREATE TABLE public.urgent_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id UUID NOT NULL REFERENCES public.members(id),
  role_id TEXT NOT NULL REFERENCES public.job_roles(id),
  shift_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  pay_per_shift INTEGER NOT NULL CHECK (pay_per_shift > 0),
  needed_count INTEGER NOT NULL CHECK (needed_count > 0),
  place TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'filled', 'closed')),
  urgent_code TEXT NOT NULL DEFAULT ('URG-' || lpad(nextval('public.urgent_public_seq')::text, 4, '0')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.urgent_shifts TO service_role;
ALTER TABLE public.urgent_shifts ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX urgent_shifts_code_uidx ON public.urgent_shifts (urgent_code);
CREATE INDEX urgent_shifts_employer_date_idx ON public.urgent_shifts (employer_id, shift_date DESC);
CREATE INDEX urgent_shifts_role_status_date_idx ON public.urgent_shifts (role_id, status, shift_date);
CREATE TRIGGER urgent_shifts_set_updated_at BEFORE UPDATE ON public.urgent_shifts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.urgent_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id UUID NOT NULL REFERENCES public.urgent_shifts(id),
  seeker_id UUID NOT NULL REFERENCES public.members(id),
  status TEXT NOT NULL DEFAULT 'accepted' CHECK (status IN ('accepted', 'cancelled')),
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (shift_id, seeker_id)
);
GRANT ALL ON public.urgent_assignments TO service_role;
ALTER TABLE public.urgent_assignments ENABLE ROW LEVEL SECURITY;
CREATE INDEX urgent_assignments_shift_status_idx ON public.urgent_assignments (shift_id, status);
CREATE INDEX urgent_assignments_seeker_status_idx ON public.urgent_assignments (seeker_id, status, accepted_at DESC);
CREATE TRIGGER urgent_assignments_set_updated_at BEFORE UPDATE ON public.urgent_assignments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.shift_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.urgent_assignments(id),
  rater_id UUID NOT NULL REFERENCES public.members(id),
  rated_id UUID NOT NULL REFERENCES public.members(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, rater_id),
  CHECK (rater_id <> rated_id)
);
GRANT ALL ON public.shift_ratings TO service_role;
ALTER TABLE public.shift_ratings ENABLE ROW LEVEL SECURITY;
CREATE INDEX shift_ratings_rated_idx ON public.shift_ratings (rated_id, rating);
CREATE INDEX shift_ratings_assignment_idx ON public.shift_ratings (assignment_id);

CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES public.applications(id),
  urgent_assignment_id UUID REFERENCES public.urgent_assignments(id),
  sender_id UUID NOT NULL REFERENCES public.members(id),
  recipient_id UUID NOT NULL REFERENCES public.members(id),
  kind TEXT NOT NULL CHECK (kind IN ('text', 'voice', 'photo', 'location')),
  body TEXT NOT NULL DEFAULT '',
  media_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((application_id IS NOT NULL AND urgent_assignment_id IS NULL) OR (application_id IS NULL AND urgent_assignment_id IS NOT NULL)),
  CHECK (sender_id <> recipient_id),
  CHECK ((kind IN ('text', 'location') AND media_path IS NULL) OR (kind IN ('voice', 'photo') AND media_path IS NOT NULL))
);
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX chat_messages_application_idx ON public.chat_messages (application_id, created_at) WHERE application_id IS NOT NULL;
CREATE INDEX chat_messages_urgent_idx ON public.chat_messages (urgent_assignment_id, created_at) WHERE urgent_assignment_id IS NOT NULL;
CREATE INDEX chat_messages_recipient_idx ON public.chat_messages (recipient_id, created_at DESC);

CREATE TABLE public.member_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES public.members(id),
  blocked_id UUID NOT NULL REFERENCES public.members(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
GRANT ALL ON public.member_blocks TO service_role;
ALTER TABLE public.member_blocks ENABLE ROW LEVEL SECURITY;
CREATE INDEX member_blocks_blocked_idx ON public.member_blocks (blocked_id, blocker_id);

CREATE TABLE public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.members(id),
  reported_id UUID NOT NULL REFERENCES public.members(id),
  message_id UUID REFERENCES public.chat_messages(id),
  application_id UUID REFERENCES public.applications(id),
  urgent_assignment_id UUID REFERENCES public.urgent_assignments(id),
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (reporter_id <> reported_id),
  CHECK ((application_id IS NOT NULL AND urgent_assignment_id IS NULL) OR (application_id IS NULL AND urgent_assignment_id IS NOT NULL))
);
GRANT ALL ON public.reports TO service_role;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE INDEX reports_created_idx ON public.reports (created_at DESC);
CREATE INDEX reports_reported_idx ON public.reports (reported_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.accept_urgent_shift(p_shift_id UUID, p_seeker_id UUID)
RETURNS TABLE (assignment_id UUID, accepted BOOLEAN, reason TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  shift_row public.urgent_shifts%ROWTYPE;
  existing_assignment public.urgent_assignments%ROWTYPE;
  accepted_total INTEGER;
BEGIN
  SELECT * INTO shift_row FROM public.urgent_shifts WHERE id = p_shift_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::UUID, FALSE, 'not_found';
    RETURN;
  END IF;
  IF shift_row.status <> 'open' THEN
    RETURN QUERY SELECT NULL::UUID, FALSE, 'shift_not_open';
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.members
    WHERE id = p_seeker_id AND role = 'seeker' AND phone_verified_at IS NOT NULL
  ) THEN
    RETURN QUERY SELECT NULL::UUID, FALSE, 'invalid_seeker';
    RETURN;
  END IF;

  SELECT * INTO existing_assignment
  FROM public.urgent_assignments
  WHERE shift_id = p_shift_id AND seeker_id = p_seeker_id
  FOR UPDATE;
  IF existing_assignment.id IS NOT NULL AND existing_assignment.status = 'accepted' THEN
    RETURN QUERY SELECT existing_assignment.id, TRUE, 'already_accepted';
    RETURN;
  END IF;

  SELECT count(*) INTO accepted_total
  FROM public.urgent_assignments
  WHERE shift_id = p_shift_id AND status = 'accepted';
  IF accepted_total >= shift_row.needed_count THEN
    UPDATE public.urgent_shifts SET status = 'filled' WHERE id = p_shift_id;
    RETURN QUERY SELECT NULL::UUID, FALSE, 'slots_full';
    RETURN;
  END IF;

  IF existing_assignment.id IS NOT NULL THEN
    UPDATE public.urgent_assignments
    SET status = 'accepted', accepted_at = now()
    WHERE id = existing_assignment.id;
  ELSE
    INSERT INTO public.urgent_assignments (shift_id, seeker_id, status)
    VALUES (p_shift_id, p_seeker_id, 'accepted')
    RETURNING id INTO existing_assignment.id;
  END IF;

  IF accepted_total + 1 >= shift_row.needed_count THEN
    UPDATE public.urgent_shifts SET status = 'filled' WHERE id = p_shift_id;
  END IF;
  RETURN QUERY SELECT existing_assignment.id, TRUE, 'accepted';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.accept_urgent_shift(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_urgent_shift(UUID, UUID) TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.urgent_public_seq TO service_role;