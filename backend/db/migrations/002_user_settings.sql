-- Per-user settings. Its first row for a user marks that their vault was set up,
-- so the sample items are added once and never again after the user deletes them.
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id     uuid        PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now()
);
