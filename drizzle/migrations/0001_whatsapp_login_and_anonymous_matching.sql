CREATE SEQUENCE public.member_public_seq START WITH 1;
ALTER TABLE public.members ADD COLUMN public_seq BIGINT NOT NULL DEFAULT nextval('public.member_public_seq');
ALTER TABLE public.members ADD COLUMN phone_verified_at TIMESTAMPTZ;
ALTER TABLE public.members ADD COLUMN employer_type TEXT NOT NULL DEFAULT 'hospital';
ALTER TABLE public.members ADD CONSTRAINT members_employer_type_check CHECK (employer_type IN ('hospital', 'clinic', 'pharmacy'));
CREATE UNIQUE INDEX members_public_seq_uidx ON public.members (public_seq);
CREATE INDEX members_device_verified_idx ON public.members (device_key_hash, phone_verified_at);

CREATE SEQUENCE public.job_public_seq START WITH 1;
ALTER TABLE public.jobs ADD COLUMN job_code TEXT NOT NULL DEFAULT ('JOB-' || lpad(nextval('public.job_public_seq')::text, 4, '0'));
CREATE UNIQUE INDEX jobs_job_code_uidx ON public.jobs (job_code);

ALTER TABLE public.applications ADD COLUMN status TEXT NOT NULL DEFAULT 'applied';
ALTER TABLE public.applications ADD COLUMN initiated_by TEXT NOT NULL DEFAULT 'seeker';
ALTER TABLE public.applications ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.applications ADD CONSTRAINT applications_status_check CHECK (status IN ('applied', 'interested', 'shortlisted', 'declined'));
ALTER TABLE public.applications ADD CONSTRAINT applications_initiated_by_check CHECK (initiated_by IN ('seeker', 'employer'));
CREATE INDEX applications_status_idx ON public.applications (status, updated_at DESC);
CREATE TRIGGER applications_set_updated_at BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.whatsapp_login_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(10) NOT NULL UNIQUE,
  device_key_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('seeker', 'employer')),
  verified_phone TEXT,
  verified_name TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.whatsapp_login_challenges TO service_role;
ALTER TABLE public.whatsapp_login_challenges ENABLE ROW LEVEL SECURITY;
CREATE INDEX whatsapp_login_device_created_idx ON public.whatsapp_login_challenges (device_key_hash, created_at DESC);
CREATE INDEX whatsapp_login_expiry_idx ON public.whatsapp_login_challenges (expires_at);

GRANT USAGE, SELECT ON SEQUENCE public.member_public_seq TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.job_public_seq TO service_role;