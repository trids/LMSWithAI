BEGIN;

CREATE TABLE IF NOT EXISTS public.registrations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name varchar(120) NOT NULL CHECK (btrim(name) <> ''),
  email varchar(254) NOT NULL CHECK (btrim(email) <> ''),
  course text NOT NULL CHECK (btrim(course) <> ''),
  location varchar(500),
  created_at timestamptz NOT NULL DEFAULT now(),
  request_id uuid
);

DO $$
BEGIN
  IF EXISTS (
    SELECT required.name
    FROM (VALUES ('id'), ('name'), ('email'), ('course'), ('location'), ('created_at')) AS required(name)
    EXCEPT
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'registrations'
  ) THEN
    RAISE EXCEPTION 'Existing public.registrations table is missing expected columns';
  END IF;
END;
$$;

ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS request_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS registrations_request_id_uidx
  ON public.registrations (request_id);

COMMIT;
