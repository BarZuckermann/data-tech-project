-- Covered AI: warranty items, one row per item in a user's vault.
--
-- Users come from Neon Auth (Managed Better Auth), stored in neon_auth."user".
-- The backend reads and writes this table as the database owner and always filters
-- by the signed-in user's id. Safe to run again on a branch that already has the table.

CREATE TABLE IF NOT EXISTS public.warranty_items (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid        NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  name             text        NOT NULL CHECK (length(trim(name)) > 0),
  brand            text        NOT NULL DEFAULT '',
  model            text,
  serial           text,
  store            text,
  purchase_date    date        NOT NULL,
  warranty_months  integer     NOT NULL CHECK (warranty_months > 0),
  end_date         date        NOT NULL,
  archived         boolean     NOT NULL DEFAULT false,
  receipt_uri      text,
  receipt_mime     text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS warranty_items_user_end_idx
  ON public.warranty_items (user_id, end_date);

-- Keep updated_at current on every update.
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS warranty_items_updated_at ON public.warranty_items;
CREATE TRIGGER warranty_items_updated_at
  BEFORE UPDATE ON public.warranty_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security as a second guard: if the Neon Data API is on for this branch, a signed-in
-- user reaching the table directly still sees only their own rows. (The owner role the backend
-- uses is not affected.)
ALTER TABLE public.warranty_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
     AND to_regprocedure('auth.user_id()') IS NOT NULL THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.warranty_items TO authenticated;
    DROP POLICY IF EXISTS "Users manage their own items" ON public.warranty_items;
    CREATE POLICY "Users manage their own items" ON public.warranty_items
      FOR ALL TO authenticated
      USING (user_id = (SELECT auth.user_id())::uuid)
      WITH CHECK (user_id = (SELECT auth.user_id())::uuid);
  END IF;
END;
$$;
