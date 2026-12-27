-- Email reminders before a warranty ends. Off until the user turns them on.
ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS reminder_emails boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS lang text NOT NULL DEFAULT 'he' CHECK (lang IN ('he', 'en'));

-- One row per reminder sent, so nobody gets the same one twice. A changed end date is reminded again.
CREATE TABLE IF NOT EXISTS public.sent_reminders (
  item_id   uuid        NOT NULL REFERENCES public.warranty_items(id) ON DELETE CASCADE,
  days      integer     NOT NULL,
  end_date  date        NOT NULL,
  sent_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (item_id, days, end_date)
);

-- Only the backend uses this table: no access through the Neon Data API.
ALTER TABLE public.sent_reminders ENABLE ROW LEVEL SECURITY;
