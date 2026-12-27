-- Splits an item's chat into conversations, one per fault: 1, 2, 3… for each user and item.
-- Messages saved before this migration all belong to conversation 1.
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS conversation integer NOT NULL DEFAULT 1 CHECK (conversation > 0);
