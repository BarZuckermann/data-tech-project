-- Covered AI: warranty items table, one row per item in a user's vault.
--
-- Users come from Neon Auth (Managed Better Auth), stored in neon_auth."user".
-- The app reads and writes this table through the Neon Data API with the
-- signed-in user's JWT. Row Level Security limits every user to their own rows.
--
-- Requires the Data API to be enabled on the branch (`dataApi: true` in neon.ts,
-- then `neon deploy`), which creates the `authenticated` role and auth.user_id().

CREATE TABLE IF NOT EXISTS public.warranty_items (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid        NOT NULL DEFAULT (auth.user_id())::uuid
                               REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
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

-- Row Level Security: each signed-in user sees and changes only their own items.
ALTER TABLE public.warranty_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.warranty_items TO authenticated;

DROP POLICY IF EXISTS "Users manage their own items" ON public.warranty_items;
CREATE POLICY "Users manage their own items" ON public.warranty_items
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.user_id())::uuid)
  WITH CHECK (user_id = (SELECT auth.user_id())::uuid);
