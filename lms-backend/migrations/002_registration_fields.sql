BEGIN;

ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS password_hash text,
  ADD COLUMN IF NOT EXISTS user_type text NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS remark text;

-- The default labels existing public registrations. Future inserts supply user_type explicitly.
ALTER TABLE public.registrations ALTER COLUMN user_type DROP DEFAULT;

COMMENT ON COLUMN public.registrations.user_type IS 'Requested user type for registration intake. Application permissions require a separate trusted assignment.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.registrations'::regclass AND conname = 'registrations_user_type_check'
  ) THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_user_type_check
      CHECK (user_type IN ('student', 'faculty', 'admin'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.registrations'::regclass AND conname = 'registrations_remark_length_check'
  ) THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_remark_length_check
      CHECK (char_length(remark) <= 500);
  END IF;
END;
$$;

COMMIT;
