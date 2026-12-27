-- The price paid for an item, read from the receipt or typed in. Optional; in shekels.
ALTER TABLE public.warranty_items
  ADD COLUMN IF NOT EXISTS price numeric(10, 2) CHECK (price IS NULL OR price >= 0);
