BEGIN;

ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS authorized_role text
    CHECK (authorized_role IS NULL OR (
      authorized_role IN ('student', 'faculty', 'admin') AND password_hash IS NOT NULL
    ));

CREATE UNIQUE INDEX IF NOT EXISTS registrations_authorized_email_uidx
  ON public.registrations (lower(btrim(email))) WHERE authorized_role IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.lms_sessions (
  token_hash text PRIMARY KEY,
  registration_id bigint NOT NULL REFERENCES public.registrations (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS lms_sessions_expiry_idx ON public.lms_sessions (expires_at);

COMMIT;
