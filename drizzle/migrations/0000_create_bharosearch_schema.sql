-- Utility trigger for updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. Job roles catalog (21 healthcare roles with Telugu + English + icon)
CREATE TABLE public.job_roles (
  id TEXT PRIMARY KEY,
  code_prefix TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_te TEXT NOT NULL,
  icon TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

GRANT SELECT ON public.job_roles TO anon, authenticated;
GRANT ALL ON public.job_roles TO service_role;

ALTER TABLE public.job_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view job roles"
ON public.job_roles
FOR SELECT
TO anon, authenticated
USING (true);

INSERT INTO public.job_roles (id, code_prefix, name_en, name_te, icon, sort_order) VALUES
  ('pharmacist', 'PH', 'Pharmacist', 'ఫార్మసిస్ట్', '💊', 1),
  ('pharmacy_assistant', 'PA', 'Pharmacy assistant', 'ఫార్మసీ అసిస్టెంట్', '🧪', 2),
  ('staff_nurse_female', 'NU', 'Staff nurse (female)', 'స్టాఫ్ నర్స్ (మహిళ)', '👩‍⚕️', 3),
  ('staff_nurse_male', 'NM', 'Staff nurse (male)', 'స్టాఫ్ నర్స్ (పురుషుడు)', '👨‍⚕️', 4),
  ('ot_assistant', 'OT', 'Theatre (OT) assistant', 'ఆపరేషన్ థియేటర్ అసిస్టెంట్', '🩺', 5),
  ('lab_technician', 'LB', 'Lab technician', 'ల్యాబ్ టెక్నీషియన్', '🔬', 6),
  ('xray_technician', 'XR', 'X-ray / radiology technician', 'ఎక్స్-రే / రేడియాలజీ టెక్నీషియన్', '🩻', 7),
  ('doctor_mbbs', 'DR', 'Doctor (MBBS)', 'డాక్టర్ (MBBS)', '⚕️', 8),
  ('specialist_doctor', 'SP', 'Specialist doctor', 'స్పెషలిస్ట్ డాక్టర్', '🏥', 9),
  ('duty_doctor_rmo', 'DD', 'Duty doctor (RMO)', 'డ్యూటీ డాక్టర్ (RMO)', '🩹', 10),
  ('hospital_admin', 'AD', 'Hospital administrator', 'హాస్పిటల్ అడ్మినిస్ట్రేటర్', '📋', 11),
  ('front_office', 'FO', 'Front office / reception', 'ఫ్రంట్ ఆఫీస్ / రిసెప్షన్', '💁', 12),
  ('computer_operator', 'CO', 'System / computer operator', 'కంప్యూటర్ ఆపరేటర్', '💻', 13),
  ('billing_staff', 'BL', 'Billing staff', 'బిల్లింగ్ స్టాఫ్', '🧾', 14),
  ('ward_boy_aaya', 'WB', 'Ward boy / aaya', 'వార్డ్ బాయ్ / ఆయా', '🛏️', 15),
  ('ambulance_driver', 'AM', 'Ambulance driver', 'అంబులెన్స్ డ్రైవర్', '🚑', 16),
  ('physiotherapist', 'PT', 'Physiotherapist', 'ఫిజియోథెరపిస్ట్', '🤸', 17),
  ('dialysis_technician', 'DL', 'Dialysis technician', 'డయాలసిస్ టెక్నీషియన్', '🩸', 18),
  ('housekeeping', 'HK', 'Housekeeping', 'హౌస్ కీపింగ్', '🧹', 19),
  ('security', 'SC', 'Security', 'సెక్యూరిటీ గార్డ్', '🛡️', 20),
  ('other', 'HC', 'Other', 'ఇతర హాస్పిటల్ పని', '➕', 21);

-- 2. Members (employers and job seekers, device-key authenticated via server functions)
CREATE TABLE public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('employer', 'seeker')),
  member_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  device_key_hash TEXT NOT NULL UNIQUE,
  place TEXT NOT NULL,
  titles TEXT[] NOT NULL DEFAULT '{}',
  qualification TEXT NOT NULL DEFAULT '',
  experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0 AND experience_years <= 60),
  expected_salary INTEGER CHECK (expected_salary IS NULL OR expected_salary >= 0),
  available_from DATE,
  is_available BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (phone, role)
);

GRANT ALL ON public.members TO service_role;

ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;

CREATE INDEX members_role_available_idx ON public.members (role, is_available, updated_at DESC);
CREATE INDEX members_titles_gin_idx ON public.members USING GIN (titles);

CREATE TRIGGER members_set_updated_at
BEFORE UPDATE ON public.members
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Jobs
CREATE TABLE public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES public.job_roles(id),
  custom_title TEXT NOT NULL DEFAULT '',
  posts_count INTEGER NOT NULL DEFAULT 1 CHECK (posts_count >= 1 AND posts_count <= 200),
  salary_min INTEGER NOT NULL CHECK (salary_min >= 0),
  salary_max INTEGER NOT NULL CHECK (salary_max >= salary_min),
  shift TEXT NOT NULL CHECK (shift IN ('day', 'night', 'rotating')),
  experience TEXT NOT NULL DEFAULT '',
  qualification TEXT NOT NULL DEFAULT '',
  place TEXT NOT NULL,
  last_date DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'filled', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.jobs TO service_role;

ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

CREATE INDEX jobs_status_created_idx ON public.jobs (status, created_at DESC);
CREATE INDEX jobs_role_status_created_idx ON public.jobs (role_id, status, created_at DESC);
CREATE INDEX jobs_employer_created_idx ON public.jobs (employer_id, created_at DESC);

CREATE TRIGGER jobs_set_updated_at
BEFORE UPDATE ON public.jobs
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Applications
CREATE TABLE public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  seeker_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (job_id, seeker_id)
);

GRANT ALL ON public.applications TO service_role;

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

CREATE INDEX applications_job_created_idx ON public.applications (job_id, created_at DESC);
CREATE INDEX applications_seeker_created_idx ON public.applications (seeker_id, created_at DESC);

-- 5. Web Push Subscriptions
CREATE TABLE public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.push_subscriptions TO service_role;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE INDEX push_subscriptions_member_idx ON public.push_subscriptions (member_id);
