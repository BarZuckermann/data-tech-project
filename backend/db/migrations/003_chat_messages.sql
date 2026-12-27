-- The assistant chat: one row per message, kept per user and item, so a conversation is still
-- there when the user comes back. Deleting an item (or the user) deletes its messages.
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     uuid        NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  item_id     uuid        NOT NULL REFERENCES public.warranty_items(id) ON DELETE CASCADE,
  role        text        NOT NULL,
  text        text,       -- what the user wrote
  result      jsonb,      -- the assistant's answer: verdict, explanation and claim letter
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_messages_content CHECK (
    (role = 'user' AND text IS NOT NULL AND result IS NULL)
    OR (role = 'ai' AND text IS NULL AND result IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS chat_messages_item_idx
  ON public.chat_messages (item_id, user_id, id);

-- Same second guard as warranty_items: through the Neon Data API, users reach only their own rows.
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
     AND to_regprocedure('auth.user_id()') IS NOT NULL THEN
    GRANT SELECT, INSERT, DELETE ON public.chat_messages TO authenticated;
    DROP POLICY IF EXISTS "Users manage their own chat messages" ON public.chat_messages;
    CREATE POLICY "Users manage their own chat messages" ON public.chat_messages
      FOR ALL TO authenticated
      USING (user_id = (SELECT auth.user_id())::uuid)
      WITH CHECK (user_id = (SELECT auth.user_id())::uuid);
  END IF;
END;
$$;
