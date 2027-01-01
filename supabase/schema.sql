-- ============================================================================
-- Askim Food (أشكيم فود) — Hardened Supabase Schema, RLS, RPCs & Seed Data
-- Run this entire script once inside Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 0. Enable pgcrypto for secure bcrypt password hashing inside PostgreSQL
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Categories Table
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id TEXT PRIMARY KEY,
  ar TEXT NOT NULL,
  fr TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '',
  group_id TEXT NOT NULL DEFAULT 'extras',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Menu Items Table (flexible branch_availability JSONB supports future branches)
CREATE TABLE IF NOT EXISTS public.menu_items (
  id BIGINT PRIMARY KEY,
  cat TEXT NOT NULL REFERENCES public.menu_categories(id) ON UPDATE CASCADE ON DELETE CASCADE,
  ar TEXT NOT NULL,
  fr TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0 AND price <= 1000000),
  img TEXT NOT NULL DEFAULT '',
  note TEXT,
  volume_ml INTEGER,
  ingredients TEXT,
  available BOOLEAN NOT NULL DEFAULT true,
  branch_availability JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Wilayas Table
CREATE TABLE IF NOT EXISTS public.wilayas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  whatsapp_number TEXT NOT NULL DEFAULT '',
  open_time TEXT NOT NULL DEFAULT '',
  close_time TEXT NOT NULL DEFAULT '',
  min_delivery_fee INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.wilayas ADD COLUMN IF NOT EXISTS whatsapp_number TEXT NOT NULL DEFAULT '';
ALTER TABLE public.wilayas ADD COLUMN IF NOT EXISTS open_time TEXT NOT NULL DEFAULT '';
ALTER TABLE public.wilayas ADD COLUMN IF NOT EXISTS close_time TEXT NOT NULL DEFAULT '';
ALTER TABLE public.wilayas ADD COLUMN IF NOT EXISTS min_delivery_fee INTEGER;

-- 4. Branches Table (new branches added in Admin auto-sync here with Wilaya, Google Maps & hours)
CREATE TABLE IF NOT EXISTS public.branches (
  id TEXT PRIMARY KEY,
  wilaya_id TEXT NOT NULL DEFAULT 'annaba',
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  phones JSONB NOT NULL DEFAULT '[]'::jsonb,
  google_maps_url TEXT,
  location JSONB,
  open_time TEXT NOT NULL DEFAULT '11:00',
  close_time TEXT NOT NULL DEFAULT '22:00',
  is_open BOOLEAN NOT NULL DEFAULT true,
  status_mode TEXT NOT NULL DEFAULT 'auto',
  closed_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.branches ADD COLUMN IF NOT EXISTS wilaya_id TEXT NOT NULL DEFAULT 'annaba';

-- 5. Delivery Zones & Per-Branch Pricing Table
CREATE TABLE IF NOT EXISTS public.delivery_zones (
  id TEXT PRIMARY KEY,
  wilaya_id TEXT NOT NULL REFERENCES public.wilayas(id) ON UPDATE CASCADE ON DELETE CASCADE,
  branch_id TEXT NOT NULL REFERENCES public.branches(id) ON UPDATE CASCADE ON DELETE CASCADE,
  name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0 AND price <= 1000000),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Store Settings Table (public settings + server-only bcrypt admin password hash)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  whatsapp_number TEXT NOT NULL DEFAULT '213557005094',
  delivery_fee INTEGER NOT NULL DEFAULT 100 CHECK (delivery_fee >= 0 AND delivery_fee <= 1000000),
  open_time TEXT NOT NULL DEFAULT '11:00',
  close_time TEXT NOT NULL DEFAULT '22:00',
  mode TEXT NOT NULL DEFAULT 'auto',
  reason TEXT NOT NULL DEFAULT '',
  admin_password TEXT NOT NULL DEFAULT '',
  admin_password_hash TEXT,
  branch_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS admin_password TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS admin_password_hash TEXT;

-- 7. Orders & Revenue Table (validated strictly inside PostgreSQL via create_validated_order RPC)
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  wilaya_name TEXT,
  zone_name TEXT,
  branch_id TEXT NOT NULL,
  branch_name TEXT NOT NULL CHECK (char_length(branch_name) <= 80),
  customer_name TEXT NOT NULL CHECK (char_length(customer_name) <= 80),
  customer_phone TEXT NOT NULL CHECK (char_length(customer_phone) <= 24),
  address TEXT NOT NULL CHECK (char_length(address) <= 240),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal INTEGER NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  delivery_fee INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0 AND total = subtotal + delivery_fee)
);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS wilaya_name TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS zone_name TEXT;

-- Idempotent constraints upgrade for existing databases
DO $$
BEGIN
  BEGIN
    ALTER TABLE public.menu_items ADD CONSTRAINT menu_items_price_bounds CHECK (price >= 0 AND price <= 1000000);
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER TABLE public.delivery_zones ADD CONSTRAINT delivery_zones_price_bounds CHECK (price >= 0 AND price <= 1000000);
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER TABLE public.store_settings ADD CONSTRAINT store_settings_fee_bounds CHECK (delivery_fee >= 0 AND delivery_fee <= 1000000);
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER TABLE public.orders ADD CONSTRAINT orders_totals_check CHECK (subtotal >= 0 AND delivery_fee >= 0 AND total >= 0 AND total = subtotal + delivery_fee);
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER TABLE public.orders ADD CONSTRAINT orders_lengths_check CHECK (char_length(branch_name) <= 80 AND char_length(customer_name) <= 80 AND char_length(customer_phone) <= 24 AND char_length(address) <= 240);
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END
$$;

-- 8. Meal Star Likes Table
CREATE TABLE IF NOT EXISTS public.item_likes (
  item_id BIGINT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Meal Comments & Replies Table
CREATE TABLE IF NOT EXISTS public.item_comments (
  item_id BIGINT PRIMARY KEY,
  comments JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Migrate any legacy plaintext admin_password into bcrypt admin_password_hash & scrub plaintext
INSERT INTO public.store_settings (id, whatsapp_number, delivery_fee, open_time, close_time, mode, reason, admin_password, admin_password_hash, branch_overrides)
VALUES (
  'default',
  '213557005094',
  100,
  '11:00',
  '22:00',
  'auto',
  '',
  '',
  crypt('askim.food', gen_salt('bf', 10)),
  '{}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

UPDATE public.store_settings
SET admin_password_hash = crypt(COALESCE(NULLIF(admin_password, ''), 'askim.food'), gen_salt('bf', 10)),
    admin_password = ''
WHERE id = 'default'
  AND (admin_password_hash IS NULL OR admin_password_hash = '');

UPDATE public.store_settings
SET admin_password = ''
WHERE id = 'default'
  AND admin_password IS NOT NULL
  AND admin_password <> ''
  AND admin_password_hash IS NOT NULL
  AND admin_password_hash <> '';

-- 11. Hardened Row Level Security (RLS) & Column-Level Secret Protection
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wilayas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_comments ENABLE ROW LEVEL SECURITY;

-- Drop any legacy wide-open policies first
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    'menu_categories',
    'menu_items',
    'wilayas',
    'branches',
    'delivery_zones',
    'store_settings',
    'orders',
    'item_likes',
    'item_comments'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Public read %s" ON public.%I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Public insert %s" ON public.%I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Public update %s" ON public.%I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Public delete %s" ON public.%I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Auth manage %s" ON public.%I;', t, t);
  END LOOP;
END
$$;

-- 11a. Strictly lock secret password columns on store_settings (never readable/writable directly by clients)
REVOKE ALL ON public.store_settings FROM anon, authenticated;
GRANT SELECT (id, whatsapp_number, delivery_fee, open_time, close_time, mode, reason, branch_overrides, updated_at)
  ON public.store_settings TO anon, authenticated;
GRANT INSERT (id, whatsapp_number, delivery_fee, open_time, close_time, mode, reason, branch_overrides, updated_at),
      UPDATE (id, whatsapp_number, delivery_fee, open_time, close_time, mode, reason, branch_overrides, updated_at)
  ON public.store_settings TO anon, authenticated;

CREATE POLICY "Public read store_settings"
  ON public.store_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert store_settings"
  ON public.store_settings FOR INSERT TO anon, authenticated WITH CHECK (id = 'default');
CREATE POLICY "Public update store_settings"
  ON public.store_settings FOR UPDATE TO anon, authenticated USING (id = 'default') WITH CHECK (id = 'default');

-- 11b. Strictly lock customer orders PII & prevent client-side price tampering
-- All order creation goes through public.create_validated_order(...) RPC.
-- All admin order reads/clears go through public.get_admin_orders(...) / public.clear_admin_orders(...).
REVOKE ALL ON public.orders FROM anon, authenticated;

-- 11c. Public catalog reads + interaction tables
DO $$
DECLARE
  t TEXT;
  catalog_tables TEXT[] := ARRAY[
    'menu_categories',
    'menu_items',
    'wilayas',
    'branches',
    'delivery_zones'
  ];
BEGIN
  FOREACH t IN ARRAY catalog_tables LOOP
    EXECUTE format('CREATE POLICY "Public read %s" ON public.%I FOR SELECT TO anon, authenticated USING (true);', t, t);
    -- NOTE: For maximum lock-down once you switch Admin login to Supabase Auth (auth.users),
    -- replace "TO anon, authenticated" below with "TO authenticated" (or remove direct anon writes).
    EXECUTE format('CREATE POLICY "Public insert %s" ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (true);', t, t);
    EXECUTE format('CREATE POLICY "Public update %s" ON public.%I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);', t, t);
    EXECUTE format('CREATE POLICY "Public delete %s" ON public.%I FOR DELETE TO anon, authenticated USING (true);', t, t);
  END LOOP;
END
$$;

-- Likes & comments: public read/upsert, non-negative likes check
CREATE POLICY "Public read item_likes" ON public.item_likes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert item_likes" ON public.item_likes FOR INSERT TO anon, authenticated WITH CHECK (count >= 0);
CREATE POLICY "Public update item_likes" ON public.item_likes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (count >= 0);

CREATE POLICY "Public read item_comments" ON public.item_comments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert item_comments" ON public.item_comments FOR INSERT TO anon, authenticated WITH CHECK (jsonb_typeof(comments) = 'array');
CREATE POLICY "Public update item_comments" ON public.item_comments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (jsonb_typeof(comments) = 'array');

-- 12. Strictly Parameterized SECURITY DEFINER RPCs (Zero Dynamic SQL)

-- 12a. Verify Admin Password against bcrypt hash without ever exposing the hash to clients
CREATE OR REPLACE FUNCTION public.verify_admin_password(input_password TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  stored_hash TEXT;
BEGIN
  IF input_password IS NULL OR char_length(input_password) = 0 OR char_length(input_password) > 200 THEN
    RETURN FALSE;
  END IF;

  SELECT admin_password_hash INTO stored_hash
  FROM public.store_settings
  WHERE id = 'default'
  LIMIT 1;

  IF stored_hash IS NULL OR stored_hash = '' THEN
    RETURN FALSE;
  END IF;

  RETURN (crypt(input_password, stored_hash) = stored_hash);
END;
$$;

-- 12b. Change Admin Password (requires valid old password, enforces min 6 chars, stores bcrypt hash)
CREATE OR REPLACE FUNCTION public.change_admin_password(old_password TEXT, new_password TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(old_password) THEN
    RETURN FALSE;
  END IF;

  IF new_password IS NULL OR char_length(new_password) < 6 OR char_length(new_password) > 200 THEN
    RAISE EXCEPTION 'Password must be between 6 and 200 characters';
  END IF;

  UPDATE public.store_settings
  SET admin_password_hash = crypt(new_password, gen_salt('bf', 10)),
      admin_password = '',
      updated_at = now()
  WHERE id = 'default';

  RETURN TRUE;
END;
$$;

-- 12c. Create Validated Order (ignores client prices; recomputes unit prices, delivery fee & total on server)
CREATE OR REPLACE FUNCTION public.create_validated_order(
  p_id TEXT,
  p_wilaya_name TEXT,
  p_zone_id TEXT,
  p_branch_id TEXT,
  p_branch_name TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_address TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_elem JSONB;
  v_item_id BIGINT;
  v_qty INTEGER;
  v_menu_row public.menu_items%ROWTYPE;
  v_items_snapshot JSONB := '[]'::jsonb;
  v_subtotal INTEGER := 0;
  v_delivery_fee INTEGER := 0;
  v_zone_name TEXT := NULL;
  v_total INTEGER := 0;
  v_order public.orders%ROWTYPE;
  v_phone_digits TEXT;
  v_order_id TEXT;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order items are required';
  END IF;
  IF jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'Too many line items';
  END IF;

  v_phone_digits := regexp_replace(COALESCE(p_customer_phone, ''), '\D', '', 'g');
  IF char_length(v_phone_digits) < 8 OR char_length(v_phone_digits) > 15 THEN
    RAISE EXCEPTION 'Invalid customer phone number';
  END IF;

  IF char_length(trim(COALESCE(p_customer_name, ''))) = 0
     OR char_length(trim(COALESCE(p_address, ''))) = 0
     OR char_length(trim(COALESCE(p_branch_name, ''))) = 0 THEN
    RAISE EXCEPTION 'Missing required customer or branch fields';
  END IF;

  -- Recompute every line item strictly from authoritative menu_items prices
  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_item_id := (v_elem->>'id')::BIGINT;
    v_qty := LEAST(99, GREATEST(1, COALESCE((v_elem->>'qty')::INTEGER, 0)));

    SELECT * INTO v_menu_row
    FROM public.menu_items
    WHERE id = v_item_id
      AND available = true
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Menu item % is unavailable or does not exist', v_item_id;
    END IF;

    v_subtotal := v_subtotal + (v_menu_row.price * v_qty);
    v_items_snapshot := v_items_snapshot || jsonb_build_array(
      jsonb_build_object(
        'id', v_menu_row.id,
        'ar', v_menu_row.ar,
        'fr', v_menu_row.fr,
        'price', v_menu_row.price,
        'qty', v_qty
      )
    );
  END LOOP;

  -- Look up authoritative delivery fee from delivery_zones (fallback: store_settings.delivery_fee)
  IF p_zone_id IS NOT NULL AND char_length(trim(p_zone_id)) > 0 THEN
    SELECT name, price INTO v_zone_name, v_delivery_fee
    FROM public.delivery_zones
    WHERE id = p_zone_id
    LIMIT 1;
  END IF;

  IF v_zone_name IS NULL THEN
    SELECT COALESCE(delivery_fee, 0) INTO v_delivery_fee
    FROM public.store_settings
    WHERE id = 'default'
    LIMIT 1;
  END IF;

  v_delivery_fee := GREATEST(0, COALESCE(v_delivery_fee, 0));
  v_total := v_subtotal + v_delivery_fee;

  v_order_id := left(COALESCE(NULLIF(trim(p_id), ''), 'ord_' || extract(epoch from now())::BIGINT::TEXT), 80);

  INSERT INTO public.orders (
    id, created_at, wilaya_name, zone_name, branch_id, branch_name,
    customer_name, customer_phone, address, items, subtotal, delivery_fee, total
  )
  VALUES (
    v_order_id,
    now(),
    NULLIF(left(trim(COALESCE(p_wilaya_name, '')), 60), ''),
    v_zone_name,
    left(COALESCE(NULLIF(trim(p_branch_id), ''), 'custom'), 60),
    left(trim(p_branch_name), 80),
    left(trim(p_customer_name), 80),
    left(trim(p_customer_phone), 24),
    left(trim(p_address), 240),
    v_items_snapshot,
    v_subtotal,
    v_delivery_fee,
    v_total
  )
  RETURNING * INTO v_order;

  RETURN to_jsonb(v_order);
END;
$$;

-- 12d. Password-verified admin reads & clears for customer orders
CREATE OR REPLACE FUNCTION public.get_admin_orders(input_password TEXT)
RETURNS SETOF public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(input_password) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT * FROM public.orders
  ORDER BY created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_admin_order(input_password TEXT, target_order_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_deleted INTEGER := 0;
BEGIN
  IF NOT public.verify_admin_password(input_password) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF target_order_id IS NULL OR char_length(trim(target_order_id)) = 0 THEN
    RETURN FALSE;
  END IF;

  DELETE FROM public.orders WHERE id = trim(target_order_id);
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.clear_admin_orders(input_password TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(input_password) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  DELETE FROM public.orders WHERE id <> '';
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_admin_password(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.change_admin_password(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_validated_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_admin_orders(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_admin_order(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.clear_admin_orders(TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.verify_admin_password(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.change_admin_password(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_validated_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_orders(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_admin_order(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.clear_admin_orders(TEXT) TO anon, authenticated;

-- 13. Enable Supabase Realtime on public catalog & interaction tables (orders excluded to prevent PII broadcasts)
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    'menu_categories',
    'menu_items',
    'wilayas',
    'branches',
    'delivery_zones',
    'store_settings',
    'item_likes',
    'item_comments'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', t);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
      WHEN undefined_object THEN NULL;
    END;
  END LOOP;
END
$$;

-- 14. Seed Wilayas
INSERT INTO public.wilayas (id, name, sort_order, whatsapp_number, open_time, close_time, min_delivery_fee)
VALUES ('annaba', 'عنابة', 0, '213557005094', '11:00', '22:00', 100)
ON CONFLICT (id) DO NOTHING;

-- 14. Seed Branches
INSERT INTO public.branches (id, wilaya_id, name, address, phone, phones, google_maps_url, location, open_time, close_time, is_open, status_mode, closed_reason)
VALUES
  ('elhadjar', 'annaba', 'الحجار (المقر الرئيسي)', 'الطريق الوطني N21، الحجار (QPXP+FW8)', '0655717523', '["0655717523"]'::jsonb, 'https://www.google.com/maps?q=36.798662,7.737328', '{"lat":36.798662,"lng":7.737328}'::jsonb, '11:00', '22:00', true, 'auto', ''),
  ('sidiammar', 'annaba', 'سيدي عمار (Askim Food+)', 'بلدية سيدي عمار، عنابة', '0672944128', '["0672944128"]'::jsonb, 'https://www.google.com/maps?q=36.817500,7.717780', '{"lat":36.8175,"lng":7.71778}'::jsonb, '11:00', '22:00', true, 'auto', '')
ON CONFLICT (id) DO NOTHING;

-- 15. Seed Annaba Delivery Zones & Per-Branch Pricing (34)
INSERT INTO public.delivery_zones (id, wilaya_id, branch_id, name, price, sort_order)
VALUES
  ('elhadjar__elhadjar', 'annaba', 'elhadjar', 'الحجار', 100, 0),
  ('elhadjar__sidiammar', 'annaba', 'elhadjar', 'سيدي عمار', 200, 1),
  ('elhadjar__chabia', 'annaba', 'elhadjar', 'الشعيبة', 150, 2),
  ('elhadjar__elbouni', 'annaba', 'elhadjar', 'البوني', 150, 3),
  ('elhadjar__boukhadra', 'annaba', 'elhadjar', 'بوخضرة', 150, 4),
  ('elhadjar__annaba_centre', 'annaba', 'elhadjar', 'عنابة وسط', 250, 5),
  ('elhadjar__sidisalem', 'annaba', 'elhadjar', 'سيدي سالم', 200, 6),
  ('elhadjar__chabou', 'annaba', 'elhadjar', 'شابو', 250, 7),
  ('elhadjar__sidiachour', 'annaba', 'elhadjar', 'سيدي عاشور', 200, 8),
  ('elhadjar__berrhal', 'annaba', 'elhadjar', 'برحال', 350, 9),
  ('elhadjar__ainelberda', 'annaba', 'elhadjar', 'عين الباردة', 300, 10),
  ('elhadjar__elhadjar_centre', 'annaba', 'elhadjar', 'الحجار مركز', 100, 11),
  ('elhadjar__ouedelaneb', 'annaba', 'elhadjar', 'واد العنب', 350, 12),
  ('elhadjar__treat', 'annaba', 'elhadjar', 'تريعات', 400, 13),
  ('elhadjar__chetaibi', 'annaba', 'elhadjar', 'شطايبي', 600, 14),
  ('elhadjar__seraidi', 'annaba', 'elhadjar', 'سرايدي', 450, 15),
  ('elhadjar__other_annaba', 'annaba', 'elhadjar', 'مناطق أخرى في عنابة', 300, 16),
  ('sidiammar__elhadjar', 'annaba', 'sidiammar', 'الحجار', 200, 17),
  ('sidiammar__sidiammar', 'annaba', 'sidiammar', 'سيدي عمار', 100, 18),
  ('sidiammar__chabia', 'annaba', 'sidiammar', 'الشعيبة', 100, 19),
  ('sidiammar__elbouni', 'annaba', 'sidiammar', 'البوني', 200, 20),
  ('sidiammar__boukhadra', 'annaba', 'sidiammar', 'بوخضرة', 200, 21),
  ('sidiammar__annaba_centre', 'annaba', 'sidiammar', 'عنابة وسط', 300, 22),
  ('sidiammar__sidisalem', 'annaba', 'sidiammar', 'سيدي سالم', 250, 23),
  ('sidiammar__chabou', 'annaba', 'sidiammar', 'شابو', 300, 24),
  ('sidiammar__sidiachour', 'annaba', 'sidiammar', 'سيدي عاشور', 150, 25),
  ('sidiammar__berrhal', 'annaba', 'sidiammar', 'برحال', 350, 26),
  ('sidiammar__ainelberda', 'annaba', 'sidiammar', 'عين الباردة', 350, 27),
  ('sidiammar__elhadjar_centre', 'annaba', 'sidiammar', 'الحجار مركز', 200, 28),
  ('sidiammar__ouedelaneb', 'annaba', 'sidiammar', 'واد العنب', 300, 29),
  ('sidiammar__treat', 'annaba', 'sidiammar', 'تريعات', 400, 30),
  ('sidiammar__chetaibi', 'annaba', 'sidiammar', 'شطايبي', 600, 31),
  ('sidiammar__seraidi', 'annaba', 'sidiammar', 'سرايدي', 450, 32),
  ('sidiammar__other_annaba', 'annaba', 'sidiammar', 'مناطق أخرى في عنابة', 300, 33)
ON CONFLICT (id) DO NOTHING;

-- 12. Seed Categories (30)
INSERT INTO public.menu_categories (id, ar, fr, image, group_id, sort_order)
VALUES
  ('offers', 'العروض', 'OFFRES SPÉCIALES', '/src/assets/images/hero_askim_feast_1798240536140.jpg', 'offers', 0),
  ('petit_pain', 'خبز صغير (بوتي بان)', 'PETIT PAIN', '/assets/menu/petit_pain.jpg', 'sandwiches', 1),
  ('pain_maison', 'خبز الدار (بان ميزون)', 'PAIN MAISON', '/assets/menu/pain_maison.jpg', 'sandwiches', 2),
  ('panini', 'بانيني', 'PANINI', '/assets/menu/panini.jpg', 'sandwiches', 3),
  ('grec', 'غريك', 'GREC', '/assets/menu/grec.jpg', 'sandwiches', 4),
  ('egyptien', 'إيجيبسيان', 'EGYPTIEN', '/assets/menu/egyptien.jpg', 'sandwiches', 5),
  ('sous_marin', 'سوماران', 'SOUS-MARIN', '/assets/menu/sous_marin.jpg', 'sandwiches', 6),
  ('burger', 'برغر', 'BURGER', '/assets/menu/burger.jpg', 'burgers', 7),
  ('tacos_classic', 'طاكوس كلاسيك', 'TACOS CLASSIC', '/assets/menu/tacos_classic.jpg', 'tacos', 8),
  ('maxy_tacos', 'ماكسي طاكوس', 'MAXY TACOS', '/assets/menu/maxy_tacos.jpg', 'tacos', 9),
  ('crunchy_tacos', 'كرانشي طاكوس', 'CRUNCHY TACOS', '/assets/menu/crunchy_tacos.jpg', 'tacos', 10),
  ('crespy_tacos', 'كريسبي طاكوس', 'CRESPY TACOS', '/assets/menu/crespy_tacos.jpg', 'tacos', 11),
  ('askim_tacos', 'أشكيم طاكوس', 'ASKIM TACOS', '/assets/menu/askim_tacos.jpg', 'tacos', 12),
  ('fajitas', 'فاهيتاس', 'FAJITAS', '/assets/menu/fajitas.jpg', 'tacos', 13),
  ('galette', 'غاليت', 'GALETTE', '/assets/menu/galette.jpg', 'tacos', 14),
  ('salade', 'سلطة', 'SALADE', '/assets/menu/salade.jpg', 'extras', 15),
  ('cheese_fries', 'تشيز فرايز', 'CHEESE FRIES', '/assets/menu/cheese_fries.jpg', 'crispy', 16),
  ('gratin', 'غراتان', 'GRATIN', '/assets/menu/gratin.jpg', 'crispy', 17),
  ('panuzzo', 'بانوزو', 'PANUZZO', '/assets/menu/panuzzo.jpg', 'pizzas', 18),
  ('tasty_crousty', 'تايستي كروستي', 'TASTY CROUSTY', '/assets/menu/tasty_crousty.jpg', 'crispy', 19),
  ('crespy_fromage', 'كريسبي فروماج', 'CRESPY FROMAGE', '/assets/menu/crespy_fromage.jpg', 'crispy', 20),
  ('crespy_chicken', 'كريسبي تشيكن', 'CRESPY CHICKEN', '/assets/menu/crespy_chicken.jpg', 'crispy', 21),
  ('pizza_rouge', 'بيتزا صوص روج', 'PIZZA SAUCE ROUGE', '/assets/menu/pizza_rouge.jpg', 'pizzas', 22),
  ('pizza_blanche', 'بيتزا صوص بلونش', 'PIZZA SAUCE BLANCHE', '/assets/menu/pizza_blanche.jpg', 'pizzas', 23),
  ('souffle', 'سوفلي', 'SOUFFLÉ', '/assets/menu/souffle.jpg', 'pizzas', 24),
  ('makloub', 'مقلوب', 'MAKLOUB', '/assets/menu/makloub.jpg', 'sandwiches', 25),
  ('frites', 'فريت (بطاطا مقلية)', 'FRITES', '/assets/menu/frites.jpg', 'crispy', 26),
  ('supplements', 'إضافات', 'SUPPLÉMENTS', '/assets/menu/cheese_fries.jpg', 'extras', 27),
  ('sauces', 'صوصات', 'SAUCES', '/assets/menu/frites.jpg', 'extras', 28),
  ('drinks', 'المشروبات الغازية والمياه', 'BOISSONS & EAU (≤ 1L)', '/src/assets/images/cat_drinks_algerian_1798240537253.jpg', 'drinks', 29)
ON CONFLICT (id) DO NOTHING;

-- 13. Seed All Menu Items & Drinks (299)
INSERT INTO public.menu_items (id, cat, ar, fr, price, img, note, volume_ml, ingredients, available, branch_availability, sort_order)
VALUES
  (1, 'offers', 'عرض 100 ألف يشبّعك', 'Galette mexicaine + galette poulet + boisson 1L', 1000, '/src/assets/images/hero_askim_feast_1798240536140.jpg', 'غاليت مكسيكان + غاليت دجاج + مشروب 1 لتر', NULL, 'غاليت مكسيكان + غاليت دجاج + مشروب 1 لتر — يُحضر طازجاً عند الطلب مع صوصات أشكيم المميزة', true, '{}'::jsonb, 0),
  (2, 'offers', 'كريسبي بوكس (شخصين)', 'Crespy Box (2 Personnes)', 1500, '/src/assets/images/offer_crispy_box_two_1798244986413.jpg', 'تشكيلة كريسبي تشيكن مع فريت وصوصات لشخصين', NULL, 'تشكيلة كريسبي تشيكن مع فريت وصوصات لشخصين — يُحضر طازجاً عند الطلب مع صوصات أشكيم المميزة', true, '{}'::jsonb, 1),
  (3, 'offers', 'سباسيال كريسبي بوكس عائلي (4 أشخاص)', 'Spécial Crespy Box (Familial 4 Personnes)', 3000, '/src/assets/images/offer_family_crispy_box_1798244986712.jpg', 'بوكس عائلي مشكل يكفي 4 أشخاص', NULL, 'بوكس عائلي مشكل يكفي 4 أشخاص — يُحضر طازجاً عند الطلب مع صوصات أشكيم المميزة', true, '{}'::jsonb, 2),
  (4, 'petit_pain', 'بوتي بان دجاج', 'POULET', 300, '', NULL, NULL, 'خبز صغير طازج، دجاج، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 3),
  (5, 'petit_pain', 'بوتي بان لحم مفروم', 'VIANDE HACHÉE', 350, '', NULL, NULL, 'خبز صغير طازج، لحم مفروم، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 4),
  (6, 'petit_pain', 'بوتي بان دجاج مفروم', 'POULET HACHÉ', 300, '', NULL, NULL, 'خبز صغير طازج، دجاج مفروم، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 5),
  (7, 'petit_pain', 'بوتي بان مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 400, '', NULL, NULL, 'خبز صغير طازج، مرقاز (سباسيال)، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 6),
  (8, 'petit_pain', 'بوتي بان كبدة', 'KEBDA', 350, '', NULL, NULL, 'خبز صغير طازج، كبدة، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 7),
  (9, 'petit_pain', 'بوتي بان مكسيكان', 'MEXICAIN', 350, '', NULL, NULL, 'خبز صغير طازج، مكسيكان، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 8),
  (10, 'petit_pain', 'بوتي بان دجاج ماريني', 'POULET MARINÉ', 350, '', NULL, NULL, 'خبز صغير طازج، دجاج ماريني، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 9),
  (11, 'petit_pain', 'بوتي بان ميكس 3 لحوم', 'MIXTE VIANDE 3', 500, '', NULL, NULL, 'خبز صغير طازج، ميكس 3 لحوم، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 10),
  (12, 'petit_pain', 'بوتي بان 3 أجبان', '3 FROMAGES', 600, '', NULL, NULL, 'خبز صغير طازج، 3 أجبان، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 11),
  (13, 'petit_pain', 'بوتي بان سباسيال', 'SPÉCIAL', 450, '', NULL, NULL, 'خبز صغير طازج، سباسيال، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة', true, '{}'::jsonb, 12),
  (14, 'pain_maison', 'بان ميزون دجاج', 'POULET', 300, '', NULL, NULL, 'خبز الدار محمّر، دجاج، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص', true, '{}'::jsonb, 13),
  (15, 'pain_maison', 'بان ميزون لحم مفروم', 'VIANDE HACHÉE', 350, '', NULL, NULL, 'خبز الدار محمّر، لحم مفروم، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص', true, '{}'::jsonb, 14),
  (16, 'pain_maison', 'بان ميزون مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 400, '', NULL, NULL, 'خبز الدار محمّر، مرقاز (سباسيال)، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص', true, '{}'::jsonb, 15),
  (17, 'pain_maison', 'بان ميزون كبدة', 'KEBDA', 350, '', NULL, NULL, 'خبز الدار محمّر، كبدة، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص', true, '{}'::jsonb, 16),
  (18, 'pain_maison', 'بان ميزون مكسيكان', 'MEXICAIN', 350, '', NULL, NULL, 'خبز الدار محمّر، مكسيكان، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص', true, '{}'::jsonb, 17),
  (19, 'pain_maison', 'بان ميزون دجاج ماريني', 'POULET MARINÉ', 350, '', NULL, NULL, 'خبز الدار محمّر، دجاج ماريني، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص', true, '{}'::jsonb, 18),
  (20, 'pain_maison', 'بان ميزون ميكس لحوم', 'MIXTE VIANDE', 350, '', NULL, NULL, 'خبز الدار محمّر، ميكس لحوم، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص', true, '{}'::jsonb, 19),
  (21, 'pain_maison', 'بان ميزون 3 أجبان', '3 FROMAGES', 600, '', NULL, NULL, 'خبز الدار محمّر، 3 أجبان، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص', true, '{}'::jsonb, 20),
  (22, 'pain_maison', 'بان ميزون سباسيال', 'SPÉCIAL', 450, '', NULL, NULL, 'خبز الدار محمّر، سباسيال، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص', true, '{}'::jsonb, 21),
  (23, 'panini', 'بانيني تونة', 'THON', 300, '', NULL, NULL, 'خبز بانيني محمّص، تونة، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 22),
  (24, 'panini', 'بانيني دجاج', 'POULET', 250, '', NULL, NULL, 'خبز بانيني محمّص، دجاج، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 23),
  (25, 'panini', 'بانيني لحم مفروم', 'VIANDE HACHÉE', 300, '', NULL, NULL, 'خبز بانيني محمّص، لحم مفروم، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 24),
  (26, 'panini', 'بانيني دجاج مفروم', 'POULET HACHÉ', 250, '', NULL, NULL, 'خبز بانيني محمّص، دجاج مفروم، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 25),
  (27, 'panini', 'بانيني مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 350, '', NULL, NULL, 'خبز بانيني محمّص، مرقاز (سباسيال)، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 26),
  (28, 'panini', 'بانيني كبدة', 'KEBDA', 300, '', NULL, NULL, 'خبز بانيني محمّص، كبدة، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 27),
  (29, 'panini', 'بانيني دجاج ماريني', 'POULET MARINÉ', 300, '', NULL, NULL, 'خبز بانيني محمّص، دجاج ماريني، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 28),
  (30, 'panini', 'بانيني مكسيكان', 'MEXICAIN', 300, '', NULL, NULL, 'خبز بانيني محمّص، مكسيكان، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 29),
  (31, 'panini', 'بانيني 3 أجبان', '3 FROMAGES', 450, '', NULL, NULL, 'خبز بانيني محمّص، 3 أجبان، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 30),
  (32, 'panini', 'بانيني 5 أجبان', '5 FROMAGES', 550, '', NULL, NULL, 'خبز بانيني محمّص، 5 أجبان، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 31),
  (33, 'panini', 'بانيني سباسيال', 'SPÉCIAL', 400, '', NULL, NULL, 'خبز بانيني محمّص، سباسيال، جبن موزاريلا ذائب، صوص جبن أو ثومية', true, '{}'::jsonb, 32),
  (34, 'grec', 'غريك دجاج', 'POULET', 450, '', NULL, NULL, 'خبز غريك، دجاج، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 33),
  (35, 'grec', 'غريك لحم مفروم', 'VIANDE HACHÉE', 500, '', NULL, NULL, 'خبز غريك، لحم مفروم، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 34),
  (36, 'grec', 'غريك دجاج مفروم', 'POULET HACHÉ', 450, '', NULL, NULL, 'خبز غريك، دجاج مفروم، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 35),
  (37, 'grec', 'غريك مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 550, '', NULL, NULL, 'خبز غريك، مرقاز (سباسيال)، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 36),
  (38, 'grec', 'غريك كبدة', 'KEBDA', 500, '', NULL, NULL, 'خبز غريك، كبدة، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 37),
  (39, 'grec', 'غريك مكسيكان', 'MEXICAIN', 500, '', NULL, NULL, 'خبز غريك، مكسيكان، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 38),
  (40, 'grec', 'غريك ميكس لحوم', 'MIXTE VIANDE', 500, '', NULL, NULL, 'خبز غريك، ميكس لحوم، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 39),
  (41, 'grec', 'غريك دجاج ماريني', 'POULET MARINÉ', 500, '', NULL, NULL, 'خبز غريك، دجاج ماريني، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 40),
  (42, 'grec', 'غريك 3 أجبان', '3 FROMAGES', 700, '', NULL, NULL, 'خبز غريك، 3 أجبان، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 41),
  (43, 'grec', 'غريك 5 أجبان', '5 FROMAGES', 900, '', NULL, NULL, 'خبز غريك، 5 أجبان، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 42),
  (44, 'grec', 'غريك سباسيال', 'SPÉCIAL', 650, '', NULL, NULL, 'خبز غريك، سباسيال، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء', true, '{}'::jsonb, 43),
  (45, 'egyptien', 'إيجيبسيان دجاج', 'POULET', 400, '', NULL, NULL, 'خبز إيجيبسيان طري، دجاج، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 44),
  (46, 'egyptien', 'إيجيبسيان لحم مفروم', 'VIANDE HACHÉE', 450, '', NULL, NULL, 'خبز إيجيبسيان طري، لحم مفروم، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 45),
  (47, 'egyptien', 'إيجيبسيان دجاج مفروم', 'POULET HACHÉ', 400, '', NULL, NULL, 'خبز إيجيبسيان طري، دجاج مفروم، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 46),
  (48, 'egyptien', 'إيجيبسيان مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 450, '', NULL, NULL, 'خبز إيجيبسيان طري، مرقاز (سباسيال)، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 47),
  (49, 'egyptien', 'إيجيبسيان كبدة', 'KEBDA', 450, '', NULL, NULL, 'خبز إيجيبسيان طري، كبدة، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 48),
  (50, 'egyptien', 'إيجيبسيان مكسيكان', 'MEXICAIN', 450, '', NULL, NULL, 'خبز إيجيبسيان طري، مكسيكان، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 49),
  (51, 'egyptien', 'إيجيبسيان دجاج ماريني', 'POULET MARINÉ', 450, '', NULL, NULL, 'خبز إيجيبسيان طري، دجاج ماريني، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 50),
  (52, 'egyptien', 'إيجيبسيان ميكس لحوم', 'MIXTE VIANDE', 450, '', NULL, NULL, 'خبز إيجيبسيان طري، ميكس لحوم، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 51),
  (53, 'egyptien', 'إيجيبسيان 3 أجبان', '3 FROMAGES', 600, '', NULL, NULL, 'خبز إيجيبسيان طري، 3 أجبان، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 52),
  (54, 'egyptien', 'إيجيبسيان 5 أجبان', '5 FROMAGES', 750, '', NULL, NULL, 'خبز إيجيبسيان طري، 5 أجبان، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 53),
  (55, 'egyptien', 'إيجيبسيان سباسيال', 'SPÉCIAL', 650, '', NULL, NULL, 'خبز إيجيبسيان طري، سباسيال، بطاطا مقلية، جبن ذائب، صوص خاصة', true, '{}'::jsonb, 54),
  (56, 'sous_marin', 'سوماران دجاج', 'POULET', 450, '', NULL, NULL, 'خبز سوماران طويل، دجاج، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 55),
  (57, 'sous_marin', 'سوماران لحم مفروم', 'VIANDE HACHÉE', 500, '', NULL, NULL, 'خبز سوماران طويل، لحم مفروم، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 56),
  (58, 'sous_marin', 'سوماران دجاج مفروم', 'POULET HACHÉ', 450, '', NULL, NULL, 'خبز سوماران طويل، دجاج مفروم، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 57),
  (59, 'sous_marin', 'سوماران مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 550, '', NULL, NULL, 'خبز سوماران طويل، مرقاز (سباسيال)، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 58),
  (60, 'sous_marin', 'سوماران كبدة', 'KEBDA', 500, '', NULL, NULL, 'خبز سوماران طويل، كبدة، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 59),
  (61, 'sous_marin', 'سوماران مكسيكان', 'MEXICAIN', 500, '', NULL, NULL, 'خبز سوماران طويل، مكسيكان، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 60),
  (62, 'sous_marin', 'سوماران دجاج ماريني', 'POULET MARINÉ', 450, '', NULL, NULL, 'خبز سوماران طويل، دجاج ماريني، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 61),
  (63, 'sous_marin', 'سوماران ميكس لحوم', 'MIXTE VIANDE', 450, '', NULL, NULL, 'خبز سوماران طويل، ميكس لحوم، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 62),
  (64, 'sous_marin', 'سوماران 3 أجبان', '3 FROMAGES', 750, '', NULL, NULL, 'خبز سوماران طويل، 3 أجبان، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 63),
  (65, 'sous_marin', 'سوماران 5 أجبان', '5 FROMAGES', 900, '', NULL, NULL, 'خبز سوماران طويل، 5 أجبان، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 64),
  (66, 'sous_marin', 'سوماران سباسيال', 'SPÉCIAL', 650, '', NULL, NULL, 'خبز سوماران طويل، سباسيال، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم', true, '{}'::jsonb, 65),
  (67, 'burger', 'تشيز برغر', 'CHEESE BURGER', 250, '', NULL, NULL, 'خبز برغر بالسمسم، تشيز برغر، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 66),
  (68, 'burger', 'تشيكن برغر', 'CHICKEN BURGER', 200, '', NULL, NULL, 'خبز برغر بالسمسم، تشيكن برغر، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 67),
  (69, 'burger', 'دبل تشيز برغر', 'DOUBLE CHEESE', 350, '', NULL, NULL, 'خبز برغر بالسمسم، دبل تشيز برغر، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 68),
  (70, 'burger', 'دبل تشيكن برغر', 'DOUBLE CHICKEN', 300, '', NULL, NULL, 'خبز برغر بالسمسم، دبل تشيكن برغر، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 69),
  (71, 'burger', 'برغر رويال', 'BURGER ROYAL', 450, '', NULL, NULL, 'خبز برغر بالسمسم، رويال، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 70),
  (72, 'burger', 'كريسبي برغر', 'CRISPY BURGER', 400, '', NULL, NULL, 'خبز برغر بالسمسم، كريسبي برغر، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 71),
  (73, 'burger', 'برغر ميكس', 'BURGER MIXTE', 400, '', NULL, NULL, 'خبز برغر بالسمسم، ميكس، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 72),
  (74, 'burger', 'برغر باربيكيو', 'BURGER BARBECUE', 450, '', NULL, NULL, 'خبز برغر بالسمسم، باربيكيو، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 73),
  (75, 'burger', 'دبل ميكس برغر', 'DOUBLE MIXTE', 550, '', NULL, NULL, 'خبز برغر بالسمسم، دبل ميكس برغر، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 74),
  (76, 'burger', 'برغر باناشي', 'BURGER PANACHÉ', 700, '', NULL, NULL, 'خبز برغر بالسمسم، باناشي، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 75),
  (77, 'burger', 'أشكيم برغر', 'ASKIM BURGER', 700, '', NULL, NULL, 'خبز برغر بالسمسم، أشكيم برغر، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 76),
  (78, 'burger', 'سماش برغر', 'SMASH BURGER', 800, '', NULL, NULL, 'خبز برغر بالسمسم، سماش برغر، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 77),
  (79, 'burger', 'برغر ستيكس', 'BURGER STICKS', 850, '', NULL, NULL, 'خبز برغر بالسمسم، ستيكس، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 78),
  (80, 'burger', 'بيغ ماك', 'BIG MAC', 1100, '', NULL, NULL, 'خبز برغر بالسمسم، بيغ ماك، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 79),
  (81, 'burger', 'برغر سباسيال', 'BURGER SPÉCIAL', 900, '', NULL, NULL, 'خبز برغر بالسمسم، سباسيال، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة', true, '{}'::jsonb, 80),
  (82, 'tacos_classic', 'طاكوس كلاسيك دجاج', 'POULET', 450, '', NULL, NULL, 'خبز تورتيلا، دجاج، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 81),
  (83, 'tacos_classic', 'طاكوس كلاسيك لحم مفروم', 'VIANDE HACHÉE', 500, '', NULL, NULL, 'خبز تورتيلا، لحم مفروم، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 82),
  (84, 'tacos_classic', 'طاكوس كلاسيك دجاج مفروم', 'POULET HACHÉ', 450, '', NULL, NULL, 'خبز تورتيلا، دجاج مفروم، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 83),
  (85, 'tacos_classic', 'طاكوس كلاسيك مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 500, '', NULL, NULL, 'خبز تورتيلا، مرقاز (سباسيال)، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 84),
  (86, 'tacos_classic', 'طاكوس كلاسيك كبدة', 'KEBDA', 500, '', NULL, NULL, 'خبز تورتيلا، كبدة، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 85),
  (87, 'tacos_classic', 'طاكوس كلاسيك مكسيكان', 'MEXICAIN', 500, '', NULL, NULL, 'خبز تورتيلا، مكسيكان، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 86),
  (88, 'tacos_classic', 'طاكوس كلاسيك دجاج باني', 'POULET PANÉ', 450, '', NULL, NULL, 'خبز تورتيلا، دجاج باني، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 87),
  (89, 'tacos_classic', 'طاكوس كلاسيك دجاج ماريني', 'POULET MARINÉ', 500, '', NULL, NULL, 'خبز تورتيلا، دجاج ماريني، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 88),
  (90, 'tacos_classic', 'طاكوس كلاسيك ميكس لحوم', 'MIXTE VIANDE', 500, '', NULL, NULL, 'خبز تورتيلا، ميكس لحوم، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 89),
  (91, 'tacos_classic', 'طاكوس كلاسيك 3 أجبان', '3 FROMAGES', 650, '', NULL, NULL, 'خبز تورتيلا، 3 أجبان، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 90),
  (92, 'tacos_classic', 'طاكوس كلاسيك سباسيال', 'SPÉCIAL', 600, '', NULL, NULL, 'خبز تورتيلا، سباسيال، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 91),
  (93, 'tacos_classic', 'طاكوس كلاسيك غراتيني غرويار', 'GRATINÉ GRUYÈRE', 650, '', NULL, NULL, 'خبز تورتيلا، غراتيني غرويار، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 92),
  (94, 'tacos_classic', 'طاكوس كلاسيك ستيكس', 'STICKS', 600, '', NULL, NULL, 'خبز تورتيلا، ستيكس، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 93),
  (95, 'tacos_classic', 'طاكوس كلاسيك ناغتس', 'NUGGETS', 700, '', NULL, NULL, 'خبز تورتيلا، ناغتس، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 94),
  (96, 'tacos_classic', 'طاكوس كلاسيك كوردون بلو', 'CORDON BLEU', 750, '', NULL, NULL, 'خبز تورتيلا، كوردون بلو، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية', true, '{}'::jsonb, 95),
  (97, 'maxy_tacos', 'ماكسي طاكوس دجاج', 'POULET', 800, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، دجاج مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 96),
  (98, 'maxy_tacos', 'ماكسي طاكوس دجاج باني', 'POULET PANÉ', 850, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، دجاج باني مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 97),
  (99, 'maxy_tacos', 'ماكسي طاكوس لحم مفروم', 'VIANDE HACHÉE', 850, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، لحم مفروم مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 98),
  (100, 'maxy_tacos', 'ماكسي طاكوس دجاج مفروم', 'POULET HACHÉ', 800, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، دجاج مفروم مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 99),
  (101, 'maxy_tacos', 'ماكسي طاكوس مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 1000, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، مرقاز (سباسيال) مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 100),
  (102, 'maxy_tacos', 'ماكسي طاكوس كبدة', 'KEBDA', 850, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، كبدة مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 101),
  (103, 'maxy_tacos', 'ماكسي طاكوس مكسيكان', 'MEXICAIN', 850, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، مكسيكان مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 102),
  (104, 'maxy_tacos', 'ماكسي طاكوس دجاج ماريني', 'POULET MARINÉ', 900, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، دجاج ماريني مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 103),
  (105, 'maxy_tacos', 'ماكسي طاكوس ميكس لحوم', 'MIXTE VIANDE', 900, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، ميكس لحوم مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 104),
  (106, 'maxy_tacos', 'ماكسي طاكوس تريبل ميكس لحوم', 'TRIPLE MIXTE VIANDE', 1000, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، تريبل ميكس لحوم مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 105),
  (107, 'maxy_tacos', 'ماكسي طاكوس 3 أجبان', '3 FROMAGES', 1200, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، 3 أجبان مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 106),
  (108, 'maxy_tacos', 'ماكسي طاكوس 5 أجبان', '5 FROMAGES', 1400, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، 5 أجبان مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 107),
  (109, 'maxy_tacos', 'ماكسي طاكوس سباسيال', 'SPÉCIAL', 1100, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، سباسيال مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 108),
  (110, 'maxy_tacos', 'ماكسي طاكوس غراتيني غرويار', 'GRATINÉ GRUYÈRE', 1500, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، غراتيني غرويار مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 109),
  (111, 'maxy_tacos', 'ماكسي طاكوس كوردون بلو', 'CORDON BLEU', 1400, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، كوردون بلو مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 110),
  (112, 'maxy_tacos', 'ماكسي طاكوس ناغتس', 'NUGGETS', 1300, '', NULL, NULL, 'خبز تورتيلا كبير (XL)، ناغتس مضاعف، بطاطا مقلية، صوص جبن غنية، صوص', true, '{}'::jsonb, 111),
  (113, 'crunchy_tacos', 'كرانشي طاكوس دجاج', 'POULET', 750, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، دجاج مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 112),
  (114, 'crunchy_tacos', 'كرانشي طاكوس دجاج باني', 'POULET PANÉ', 800, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، دجاج باني مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 113),
  (115, 'crunchy_tacos', 'كرانشي طاكوس لحم مفروم', 'VIANDE HACHÉE', 800, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، لحم مفروم مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 114),
  (116, 'crunchy_tacos', 'كرانشي طاكوس دجاج مفروم', 'POULET HACHÉ', 750, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، دجاج مفروم مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 115),
  (117, 'crunchy_tacos', 'كرانشي طاكوس مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 900, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، مرقاز (سباسيال) مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 116),
  (118, 'crunchy_tacos', 'كرانشي طاكوس كبدة', 'KEBDA', 800, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، كبدة مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 117),
  (119, 'crunchy_tacos', 'كرانشي طاكوس مكسيكان', 'MEXICAIN', 800, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، مكسيكان مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 118),
  (120, 'crunchy_tacos', 'كرانشي طاكوس دجاج ماريني', 'POULET MARINÉ', 800, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، دجاج ماريني مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 119),
  (121, 'crunchy_tacos', 'كرانشي طاكوس ميكس لحوم', 'MIXTE VIANDE', 800, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، ميكس لحوم مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 120),
  (122, 'crunchy_tacos', 'كرانشي طاكوس 3 أجبان', '3 FROMAGES', 1000, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، 3 أجبان مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 121),
  (123, 'crunchy_tacos', 'كرانشي طاكوس 5 أجبان', '5 FROMAGES', 1200, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، 5 أجبان مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 122),
  (124, 'crunchy_tacos', 'كرانشي طاكوس سباسيال', 'SPÉCIAL', 1100, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، سباسيال مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 123),
  (125, 'crunchy_tacos', 'كرانشي طاكوس غراتيني غرويار', 'GRATINÉ GRUYÈRE', 1250, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، غراتيني غرويار مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 124),
  (126, 'crunchy_tacos', 'كرانشي طاكوس كوردون بلو', 'CORDON BLEU', 1300, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، كوردون بلو مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 125),
  (127, 'crunchy_tacos', 'كرانشي طاكوس ناغتس', 'NUGGETS', 1200, '', NULL, NULL, 'خبز تورتيلا محمّص بالجبن، ناغتس مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة', true, '{}'::jsonb, 126),
  (128, 'crespy_tacos', 'كريسبي طاكوس دجاج', 'POULET', 600, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (دجاج)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 127),
  (129, 'crespy_tacos', 'كريسبي طاكوس دجاج باني', 'POULET PANÉ', 650, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (دجاج باني)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 128),
  (130, 'crespy_tacos', 'كريسبي طاكوس لحم مفروم', 'VIANDE HACHÉE', 650, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (لحم مفروم)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 129),
  (131, 'crespy_tacos', 'كريسبي طاكوس دجاج مفروم', 'POULET HACHÉ', 600, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (دجاج مفروم)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 130),
  (132, 'crespy_tacos', 'كريسبي طاكوس مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 700, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (مرقاز (سباسيال))، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 131),
  (133, 'crespy_tacos', 'كريسبي طاكوس كبدة', 'KEBDA', 650, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (كبدة)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 132),
  (134, 'crespy_tacos', 'كريسبي طاكوس مكسيكان', 'MEXICAIN', 650, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (مكسيكان)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 133),
  (135, 'crespy_tacos', 'كريسبي طاكوس دجاج ماريني', 'POULET MARINÉ', 650, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (دجاج ماريني)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 134),
  (136, 'crespy_tacos', 'كريسبي طاكوس ميكس لحوم', 'MIXTE VIANDE', 650, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (ميكس لحوم)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 135),
  (137, 'crespy_tacos', 'كريسبي طاكوس إضافة غرويار', 'SUPPLÉMENT GRUYÈRE', 750, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (إضافة غرويار)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 136),
  (138, 'crespy_tacos', 'كريسبي طاكوس 3 أجبان', '3 FROMAGES', 900, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (3 أجبان)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 137),
  (139, 'crespy_tacos', 'كريسبي طاكوس 5 أجبان', '5 FROMAGES', 1100, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (5 أجبان)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 138),
  (140, 'crespy_tacos', 'كريسبي طاكوس سباسيال', 'SPÉCIAL', 750, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (سباسيال)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 139),
  (141, 'crespy_tacos', 'كريسبي طاكوس إكسترا سباسيال', 'EXTRA (SPÉCIAL)', 900, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (إكسترا سباسيال)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 140),
  (142, 'crespy_tacos', 'كريسبي طاكوس غراتيني غرويار', 'GRATINÉ GRUYÈRE', 850, '', NULL, NULL, 'خبز تورتيلا، دجاج كريسبي مقرمش (غراتيني غرويار)، بطاطا مقلية، صوص جبن، صوص', true, '{}'::jsonb, 141),
  (143, 'askim_tacos', 'أشكيم طاكوس كلاسيك', 'CLASSIC', 600, '', NULL, NULL, 'خبز تورتيلا، كلاسيك، خلطات أشكيم السرية، بطاطا مقلية، أجبان ذائبة، صوص خاصة', true, '{}'::jsonb, 142),
  (144, 'askim_tacos', 'أشكيم طاكوس سباسيال', 'SPÉCIAL', 800, '', NULL, NULL, 'خبز تورتيلا، سباسيال، خلطات أشكيم السرية، بطاطا مقلية، أجبان ذائبة، صوص خاصة', true, '{}'::jsonb, 143),
  (145, 'askim_tacos', 'أشكيم طاكوس 3 أجبان', '3 FROMAGES', 1000, '', NULL, NULL, 'خبز تورتيلا، 3 أجبان، خلطات أشكيم السرية، بطاطا مقلية، أجبان ذائبة، صوص خاصة', true, '{}'::jsonb, 144),
  (146, 'fajitas', 'فاهيتاس دجاج', 'POULET', 600, '', NULL, NULL, 'خبز فاهيتاس، دجاج متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 145),
  (147, 'fajitas', 'فاهيتاس لحم مفروم', 'VIANDE HACHÉE', 650, '', NULL, NULL, 'خبز فاهيتاس، لحم مفروم متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 146),
  (148, 'fajitas', 'فاهيتاس دجاج مفروم', 'POULET HACHÉ', 600, '', NULL, NULL, 'خبز فاهيتاس، دجاج مفروم متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 147),
  (149, 'fajitas', 'فاهيتاس مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 750, '', NULL, NULL, 'خبز فاهيتاس، مرقاز (سباسيال) متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 148),
  (150, 'fajitas', 'فاهيتاس كبدة', 'KEBDA', 650, '', NULL, NULL, 'خبز فاهيتاس، كبدة متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 149),
  (151, 'fajitas', 'فاهيتاس مكسيكان', 'MEXICAIN', 650, '', NULL, NULL, 'خبز فاهيتاس، مكسيكان متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 150),
  (152, 'fajitas', 'فاهيتاس دجاج ماريني', 'POULET MARINÉ', 650, '', NULL, NULL, 'خبز فاهيتاس، دجاج ماريني متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 151),
  (153, 'fajitas', 'فاهيتاس ميكس لحوم', 'MIXTE VIANDE', 650, '', NULL, NULL, 'خبز فاهيتاس، ميكس لحوم متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 152),
  (154, 'fajitas', 'فاهيتاس 3 أجبان', '3 FROMAGES', 850, '', NULL, NULL, 'خبز فاهيتاس، 3 أجبان متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 153),
  (155, 'fajitas', 'فاهيتاس 5 أجبان', '5 FROMAGES', 1150, '', NULL, NULL, 'خبز فاهيتاس، 5 أجبان متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 154),
  (156, 'fajitas', 'فاهيتاس إكسترا', 'EXTRA', 1250, '', NULL, NULL, 'خبز فاهيتاس، إكسترا متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان', true, '{}'::jsonb, 155),
  (157, 'galette', 'غاليت دجاج', 'POULET', 350, '', NULL, NULL, 'عجينة غاليت طرية، دجاج، بطاطا مقلية، جبن ذائب، سلطة، صوص خاصة', true, '{}'::jsonb, 156),
  (158, 'galette', 'غاليت لحم مفروم', 'VIANDE HACHÉE', 400, '', NULL, NULL, 'عجينة غاليت طرية، لحم مفروم، بطاطا مقلية، جبن ذائب، سلطة، صوص خاصة', true, '{}'::jsonb, 157),
  (159, 'galette', 'غاليت كبدة', 'KEBDA', 400, '', NULL, NULL, 'عجينة غاليت طرية، كبدة، بطاطا مقلية، جبن ذائب، سلطة، صوص خاصة', true, '{}'::jsonb, 158),
  (160, 'galette', 'غاليت مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 450, '', NULL, NULL, 'عجينة غاليت طرية، مرقاز (سباسيال)، بطاطا مقلية، جبن ذائب، سلطة، صوص خاصة', true, '{}'::jsonb, 159),
  (161, 'galette', 'غاليت ميكس لحوم', 'MIXTE VIANDE', 400, '', NULL, NULL, 'عجينة غاليت طرية، ميكس لحوم، بطاطا مقلية، جبن ذائب، سلطة، صوص خاصة', true, '{}'::jsonb, 160),
  (162, 'galette', 'غاليت دجاج ماريني', 'POULET MARINÉ', 400, '', NULL, NULL, 'عجينة غاليت طرية، دجاج ماريني، بطاطا مقلية، جبن ذائب، سلطة، صوص خاصة', true, '{}'::jsonb, 161),
  (163, 'galette', 'غاليت مكسيكان', 'MEXICAIN', 400, '', NULL, NULL, 'عجينة غاليت طرية، مكسيكان، بطاطا مقلية، جبن ذائب، سلطة، صوص خاصة', true, '{}'::jsonb, 162),
  (164, 'galette', 'غاليت سباسيال', 'SPÉCIAL', 500, '', NULL, NULL, 'عجينة غاليت طرية، سباسيال، بطاطا مقلية، جبن ذائب، سلطة، صوص خاصة', true, '{}'::jsonb, 163),
  (165, 'salade', 'سلطة طازجة', 'SALADE FRAÎCHE', 250, '', NULL, NULL, 'خس طازج، طماطم كرزية، خيار، ذرة، زيتون، طازجة، تتبيلة ليمون وزيت زيتون', true, '{}'::jsonb, 164),
  (166, 'salade', 'سلطة دجاج', 'CHICKEN SALAD', 350, '', NULL, NULL, 'خس طازج، طماطم كرزية، خيار، ذرة، زيتون، دجاج، تتبيلة ليمون وزيت زيتون', true, '{}'::jsonb, 165),
  (167, 'salade', 'سلطة تونة', 'SALADE DE THON', 400, '', NULL, NULL, 'خس طازج، طماطم كرزية، خيار، ذرة، زيتون، تونة، تتبيلة ليمون وزيت زيتون', true, '{}'::jsonb, 166),
  (168, 'salade', 'سلطة سيزار', 'SALADE CÉSAR', 500, '', NULL, NULL, 'خس طازج، طماطم كرزية، خيار، ذرة، زيتون، سيزار، تتبيلة ليمون وزيت زيتون', true, '{}'::jsonb, 167),
  (169, 'cheese_fries', 'تشيز فرايز كلاسيك', 'CLASSIC', 400, '', NULL, NULL, 'بطاطا مقلية ذهبية، كلاسيك، طبقة سخية من صوص الشيدر والجبن الذائب', true, '{}'::jsonb, 168),
  (170, 'cheese_fries', 'تشيز فرايز غرويار', 'GRUYÈRE', 600, '', NULL, NULL, 'بطاطا مقلية ذهبية، غرويار، طبقة سخية من صوص الشيدر والجبن الذائب', true, '{}'::jsonb, 169),
  (171, 'cheese_fries', 'تشيز فرايز جبن أحمر', 'ROUGE', 600, '', NULL, NULL, 'بطاطا مقلية ذهبية، جبن أحمر، طبقة سخية من صوص الشيدر والجبن الذائب', true, '{}'::jsonb, 170),
  (172, 'cheese_fries', 'تشيز فرايز غودا', 'GOUDA', 600, '', NULL, NULL, 'بطاطا مقلية ذهبية، غودا، طبقة سخية من صوص الشيدر والجبن الذائب', true, '{}'::jsonb, 171),
  (173, 'cheese_fries', 'تشيز فرايز كاممبير', 'CAMEMBERT', 500, '', NULL, NULL, 'بطاطا مقلية ذهبية، كاممبير، طبقة سخية من صوص الشيدر والجبن الذائب', true, '{}'::jsonb, 172),
  (174, 'cheese_fries', 'تشيز فرايز ميكس أجبان', 'MIXTE FROMAGE', 650, '', NULL, NULL, 'بطاطا مقلية ذهبية، ميكس أجبان، طبقة سخية من صوص الشيدر والجبن الذائب', true, '{}'::jsonb, 173),
  (175, 'cheese_fries', 'تشيز فرايز 3 أجبان', '3 FROMAGES', 900, '', NULL, NULL, 'بطاطا مقلية ذهبية، 3 أجبان، طبقة سخية من صوص الشيدر والجبن الذائب', true, '{}'::jsonb, 174),
  (176, 'cheese_fries', 'تشيز فرايز 5 أجبان', '5 FROMAGES', 1100, '', NULL, NULL, 'بطاطا مقلية ذهبية، 5 أجبان، طبقة سخية من صوص الشيدر والجبن الذائب', true, '{}'::jsonb, 175),
  (177, 'cheese_fries', 'تشيز فرايز سباسيال', 'SPÉCIAL', 750, '', NULL, NULL, 'بطاطا مقلية ذهبية، سباسيال، طبقة سخية من صوص الشيدر والجبن الذائب', true, '{}'::jsonb, 176),
  (178, 'gratin', 'غراتان دجاج', 'POULET', 600, '', NULL, NULL, 'بطاطا مقلية، دجاج، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 177),
  (179, 'gratin', 'غراتان لحم مفروم', 'VIANDE HACHÉE', 650, '', NULL, NULL, 'بطاطا مقلية، لحم مفروم، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 178),
  (180, 'gratin', 'غراتان دجاج مفروم', 'POULET HACHÉ', 650, '', NULL, NULL, 'بطاطا مقلية، دجاج مفروم، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 179),
  (181, 'gratin', 'غراتان مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 700, '', NULL, NULL, 'بطاطا مقلية، مرقاز (سباسيال)، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 180),
  (182, 'gratin', 'غراتان كبدة', 'KEBDA', 700, '', NULL, NULL, 'بطاطا مقلية، كبدة، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 181),
  (183, 'gratin', 'غراتان دجاج ماريني', 'POULET MARINÉ', 650, '', NULL, NULL, 'بطاطا مقلية، دجاج ماريني، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 182),
  (184, 'gratin', 'غراتان 3 أجبان', '3 FROMAGES', 900, '', NULL, NULL, 'بطاطا مقلية، 3 أجبان، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 183),
  (185, 'gratin', 'غراتان كريسبي', 'CRESPY', 650, '', NULL, NULL, 'بطاطا مقلية، كريسبي، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 184),
  (186, 'gratin', 'غراتان كوردون بلو', 'CORDON BLEU', 850, '', NULL, NULL, 'بطاطا مقلية، كوردون بلو، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 185),
  (187, 'gratin', 'غراتان ناغتس', 'NUGGETS', 800, '', NULL, NULL, 'بطاطا مقلية، ناغتس، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 186),
  (188, 'gratin', 'غراتان 5 أجبان', '5 FROMAGES', 1200, '', NULL, NULL, 'بطاطا مقلية، 5 أجبان، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 187),
  (189, 'gratin', 'غراتان سباسيال', 'SPÉCIAL', 900, '', NULL, NULL, 'بطاطا مقلية، سباسيال، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 188),
  (190, 'gratin', 'غراتان ميكس لحوم', 'MIXTE VIANDE', 700, '', NULL, NULL, 'بطاطا مقلية، ميكس لحوم، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن', true, '{}'::jsonb, 189),
  (191, 'panuzzo', 'بانوزو دجاج', 'POULET', 600, '', NULL, NULL, 'عجينة بيتزا مخبوزة طازجة، دجاج، جبن موزاريلا، طماطم، خس، صوص إيطالية', true, '{}'::jsonb, 190),
  (192, 'panuzzo', 'بانوزو لحم مفروم', 'VIANDE HACHÉE', 650, '', NULL, NULL, 'عجينة بيتزا مخبوزة طازجة، لحم مفروم، جبن موزاريلا، طماطم، خس، صوص إيطالية', true, '{}'::jsonb, 191),
  (193, 'panuzzo', 'بانوزو مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 650, '', NULL, NULL, 'عجينة بيتزا مخبوزة طازجة، مرقاز (سباسيال)، جبن موزاريلا، طماطم، خس، صوص إيطالية', true, '{}'::jsonb, 192),
  (194, 'panuzzo', 'بانوزو دجاج ماريني', 'POULET MARINÉ', 650, '', NULL, NULL, 'عجينة بيتزا مخبوزة طازجة، دجاج ماريني، جبن موزاريلا، طماطم، خس، صوص إيطالية', true, '{}'::jsonb, 193),
  (195, 'panuzzo', 'بانوزو ميكس لحوم', 'MIXTE VIANDE', 650, '', NULL, NULL, 'عجينة بيتزا مخبوزة طازجة، ميكس لحوم، جبن موزاريلا، طماطم، خس، صوص إيطالية', true, '{}'::jsonb, 194),
  (196, 'panuzzo', 'بانوزو 3 أجبان', '3 FROMAGES', 800, '', NULL, NULL, 'عجينة بيتزا مخبوزة طازجة، 3 أجبان، جبن موزاريلا، طماطم، خس، صوص إيطالية', true, '{}'::jsonb, 195),
  (197, 'panuzzo', 'بانوزو 5 أجبان', '5 FROMAGES', 1100, '', NULL, NULL, 'عجينة بيتزا مخبوزة طازجة، 5 أجبان، جبن موزاريلا، طماطم، خس، صوص إيطالية', true, '{}'::jsonb, 196),
  (198, 'panuzzo', 'بانوزو إكسترا تشيز', 'EXTRA CHEESE', 1300, '', NULL, NULL, 'عجينة بيتزا مخبوزة طازجة، إكسترا تشيز، جبن موزاريلا، طماطم، خس، صوص إيطالية', true, '{}'::jsonb, 197),
  (199, 'panuzzo', 'بانوزو الشاف', 'PANUZZO DU CHEF', 1500, '', NULL, NULL, 'عجينة بيتزا مخبوزة طازجة، الشاف، جبن موزاريلا، طماطم، خس، صوص إيطالية', true, '{}'::jsonb, 198),
  (200, 'tasty_crousty', 'تايستي كروستي سويت صوص', 'SWEET SAUCE', 650, '', NULL, NULL, 'قطع دجاج مقرمشة (سويت صوص)، بطاطا مقلية، جبن ذائب، صوص تايستي كروستي', true, '{}'::jsonb, 199),
  (201, 'tasty_crousty', 'تايستي كروستي سبايسي صوص', 'SPICY SAUCE', 650, '', NULL, NULL, 'قطع دجاج مقرمشة (سبايسي صوص)، بطاطا مقلية، جبن ذائب، صوص تايستي كروستي', true, '{}'::jsonb, 200),
  (202, 'tasty_crousty', 'تايستي كروستي ميكس صوص', 'MIXTE SAUCE', 750, '', NULL, NULL, 'قطع دجاج مقرمشة (ميكس صوص)، بطاطا مقلية، جبن ذائب، صوص تايستي كروستي', true, '{}'::jsonb, 201),
  (203, 'tasty_crousty', 'تايستي كروستي سباسيال', 'SPÉCIAL', 900, '', NULL, NULL, 'قطع دجاج مقرمشة (سباسيال)، بطاطا مقلية، جبن ذائب، صوص تايستي كروستي', true, '{}'::jsonb, 202),
  (204, 'crespy_fromage', 'كريسبي غرويار (4 قطع)', 'CRESPY GRUYÈRE ×4', 650, '', NULL, NULL, 'دجاج كريسبي مقرمش، كريسبي غرويار (4 قطع)، بطاطا مقلية، صوص جبن غنية ومتعددة الأجبان', true, '{}'::jsonb, 203),
  (205, 'crespy_fromage', 'كريسبي كاممبير (4 قطع)', 'CRESPY CAMEMBERT ×4', 600, '', NULL, NULL, 'دجاج كريسبي مقرمش، كريسبي كاممبير (4 قطع)، بطاطا مقلية، صوص جبن غنية ومتعددة الأجبان', true, '{}'::jsonb, 204),
  (206, 'crespy_fromage', 'كريسبي غودا (4 قطع)', 'CRESPY GOUDA ×4', 650, '', NULL, NULL, 'دجاج كريسبي مقرمش، كريسبي غودا (4 قطع)، بطاطا مقلية، صوص جبن غنية ومتعددة الأجبان', true, '{}'::jsonb, 205),
  (207, 'crespy_fromage', 'كريسبي جبن أحمر (4 قطع)', 'CRESPY ROUGE ×4', 650, '', NULL, NULL, 'دجاج كريسبي مقرمش، كريسبي جبن أحمر (4 قطع)، بطاطا مقلية، صوص جبن غنية ومتعددة الأجبان', true, '{}'::jsonb, 206),
  (208, 'crespy_fromage', 'كريسبي شيدر (4 قطع)', 'CRESPY CHEDDAR ×4', 600, '', NULL, NULL, 'دجاج كريسبي مقرمش، كريسبي شيدر (4 قطع)، بطاطا مقلية، صوص جبن غنية ومتعددة الأجبان', true, '{}'::jsonb, 207),
  (209, 'crespy_fromage', 'كريسبي ميكس أجبان (6 قطع)', 'CRESPY MIXTE CHEESE ×6', 850, '', NULL, NULL, 'دجاج كريسبي مقرمش، كريسبي ميكس أجبان (6 قطع)، بطاطا مقلية، صوص جبن غنية ومتعددة الأجبان', true, '{}'::jsonb, 208),
  (210, 'crespy_fromage', 'كريسبي دبل ميكس (10 قطع)', 'CRESPY DOUBLE MIXTE ×10', 1000, '', NULL, NULL, 'دجاج كريسبي مقرمش، كريسبي دبل ميكس (10 قطع)، بطاطا مقلية، صوص جبن غنية ومتعددة الأجبان', true, '{}'::jsonb, 209),
  (211, 'crespy_chicken', 'تشيكن تندرز', 'CHICKEN TENDERS', 600, '', NULL, NULL, 'قطع دجاج كريسبي متبلة ومقرمشة (تشيكن تندرز)، بطاطا مقلية، صوصات أشكيم', true, '{}'::jsonb, 210),
  (212, 'crespy_chicken', 'أفخاذ دجاج كريسبي', 'CHICKEN LEGS', 700, '', NULL, NULL, 'قطع دجاج كريسبي متبلة ومقرمشة (أفخاذ دجاج كريسبي)، بطاطا مقلية، صوصات أشكيم', true, '{}'::jsonb, 211),
  (213, 'crespy_chicken', 'أجنحة دجاج كريسبي', 'CHICKEN WINGS', 700, '', NULL, NULL, 'قطع دجاج كريسبي متبلة ومقرمشة (أجنحة دجاج كريسبي)، بطاطا مقلية، صوصات أشكيم', true, '{}'::jsonb, 212),
  (214, 'crespy_chicken', 'ناغتس دجاج', 'NUGGETS DE POULET', 750, '', NULL, NULL, 'قطع دجاج كريسبي متبلة ومقرمشة (ناغتس دجاج)، بطاطا مقلية، صوصات أشكيم', true, '{}'::jsonb, 213),
  (215, 'crespy_chicken', 'كوردون بلو', 'CORDON BLEU', 850, '', NULL, NULL, 'قطع دجاج كريسبي متبلة ومقرمشة (كوردون بلو)، بطاطا مقلية، صوصات أشكيم', true, '{}'::jsonb, 214),
  (216, 'crespy_chicken', 'كريسبي بوكس (شخصين)', 'CRESPY BOX (2 PERSONNES)', 1500, '', NULL, NULL, 'قطع دجاج كريسبي متبلة ومقرمشة (كريسبي بوكس (شخصين))، بطاطا مقلية، صوصات أشكيم', true, '{}'::jsonb, 215),
  (217, 'crespy_chicken', 'سباسيال كريسبي بوكس عائلي (4 أشخاص)', 'SPÉCIAL CRESPY BOX (FAMILIAL 4 PERSONNES)', 3000, '', NULL, NULL, 'قطع دجاج كريسبي متبلة ومقرمشة (سباسيال كريسبي بوكس عائلي (4 أشخاص))، بطاطا مقلية، صوصات أشكيم', true, '{}'::jsonb, 216),
  (218, 'pizza_rouge', 'بيتزا مارغريتا', 'MARGUERITE', 350, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، مارغريتا، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 217),
  (219, 'pizza_rouge', 'بيتزا صوص روج دجاج', 'POULET', 500, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، دجاج، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 218),
  (220, 'pizza_rouge', 'بيتزا صوص روج لحم مفروم', 'VIANDE HACHÉE', 600, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، لحم مفروم، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 219),
  (221, 'pizza_rouge', 'بيتزا صوص روج مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 600, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، مرقاز (سباسيال)، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 220),
  (222, 'pizza_rouge', 'بيتزا خضار', 'VÉGÉTARIENNE', 500, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، خضار، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 221),
  (223, 'pizza_rouge', 'بيتزا نابوليتان', 'NAPOLITAINE', 550, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، نابوليتان، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 222),
  (224, 'pizza_rouge', 'بيتزا صوص روج تونة', 'THON', 500, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، تونة، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 223),
  (225, 'pizza_rouge', 'بيتزا صوص روج جبنين', '2 FROMAGES', 750, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، جبنين، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 224),
  (226, 'pizza_rouge', 'بيتزا صوص روج 5 أجبان', '5 FROMAGES', 950, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، 5 أجبان، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 225),
  (227, 'pizza_rouge', 'بيتزا 4 فصول', '4 SAISONS', 1000, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، 4 فصول، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 226),
  (228, 'pizza_rouge', 'بيتزا فواكه البحر', 'FRUIT DE MER', 1300, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، فواكه البحر، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 227),
  (229, 'pizza_rouge', 'بيتزا الشاف', 'PIZZA DU CHEF', 1200, '', NULL, NULL, 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، الشاف، جبن موزاريلا، زيتون أسود وأعشاب', true, '{}'::jsonb, 228),
  (230, 'pizza_blanche', 'بيتزا صوص بلونش دجاج', 'POULET', 600, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، دجاج، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 229),
  (231, 'pizza_blanche', 'بيتزا صوص بلونش لحم مفروم', 'VIANDE HACHÉE', 650, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، لحم مفروم، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 230),
  (232, 'pizza_blanche', 'بيتزا صوص بلونش مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 600, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، مرقاز (سباسيال)، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 231),
  (233, 'pizza_blanche', 'بيتزا بيضاء خضار', 'VÉGÉTARIENNE', 500, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، بيضاء خضار، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 232),
  (234, 'pizza_blanche', 'بيتزا صوص بلونش 3 أجبان', '3 FROMAGES', 800, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، 3 أجبان، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 233),
  (235, 'pizza_blanche', 'بيتزا صوص بلونش 4 أجبان', '4 FROMAGES', 1050, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، 4 أجبان، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 234),
  (236, 'pizza_blanche', 'بيتزا صوص بلونش 5 أجبان', '5 FROMAGES', 1250, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، 5 أجبان، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 235),
  (237, 'pizza_blanche', 'بيتزا بيضاء 4 فصول', '4 SAISONS', 1150, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، بيضاء 4 فصول، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 236),
  (238, 'pizza_blanche', 'بيتزا بيضاء فواكه البحر', 'FRUIT DE MER', 1350, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، بيضاء فواكه البحر، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 237),
  (239, 'pizza_blanche', 'بيتزا بيضاء الشاف', 'PIZZA DU CHEF', 1050, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، بيضاء الشاف، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 238),
  (240, 'pizza_blanche', 'بيتزا بيضاء بالفطر', 'CHAMPIGNONS', 650, '', NULL, NULL, 'عجينة بيتزا خفيفة، كريمة بيضاء، بيضاء بالفطر، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار', true, '{}'::jsonb, 239),
  (241, 'souffle', 'سوفلي دجاج', 'POULET', 500, '', NULL, NULL, 'عجينة سوفلي مخبوزة ذهبية، دجاج، جبن موزاريلا ذائب، صوص طماطم أو كريمة', true, '{}'::jsonb, 240),
  (242, 'souffle', 'سوفلي لحم مفروم', 'VIANDE HACHÉE', 550, '', NULL, NULL, 'عجينة سوفلي مخبوزة ذهبية، لحم مفروم، جبن موزاريلا ذائب، صوص طماطم أو كريمة', true, '{}'::jsonb, 241),
  (243, 'souffle', 'سوفلي مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 600, '', NULL, NULL, 'عجينة سوفلي مخبوزة ذهبية، مرقاز (سباسيال)، جبن موزاريلا ذائب، صوص طماطم أو كريمة', true, '{}'::jsonb, 242),
  (244, 'souffle', 'سوفلي كبدة', 'KEBDA', 600, '', NULL, NULL, 'عجينة سوفلي مخبوزة ذهبية، كبدة، جبن موزاريلا ذائب، صوص طماطم أو كريمة', true, '{}'::jsonb, 243),
  (245, 'souffle', 'سوفلي دجاج ماريني', 'POULET MARINÉ', 600, '', NULL, NULL, 'عجينة سوفلي مخبوزة ذهبية، دجاج ماريني، جبن موزاريلا ذائب، صوص طماطم أو كريمة', true, '{}'::jsonb, 244),
  (246, 'souffle', 'سوفلي ميكس لحوم', 'MIXTE VIANDE', 600, '', NULL, NULL, 'عجينة سوفلي مخبوزة ذهبية، ميكس لحوم، جبن موزاريلا ذائب، صوص طماطم أو كريمة', true, '{}'::jsonb, 245),
  (247, 'souffle', 'سوفلي 3 أجبان', '3 FROMAGES', 750, '', NULL, NULL, 'عجينة سوفلي مخبوزة ذهبية، 3 أجبان، جبن موزاريلا ذائب، صوص طماطم أو كريمة', true, '{}'::jsonb, 246),
  (248, 'souffle', 'سوفلي 5 أجبان', '5 FROMAGES', 1000, '', NULL, NULL, 'عجينة سوفلي مخبوزة ذهبية، 5 أجبان، جبن موزاريلا ذائب، صوص طماطم أو كريمة', true, '{}'::jsonb, 247),
  (249, 'souffle', 'سوفلي إكسترا تشيز', 'EXTRA CHEESE', 1200, '', NULL, NULL, 'عجينة سوفلي مخبوزة ذهبية، إكسترا تشيز، جبن موزاريلا ذائب، صوص طماطم أو كريمة', true, '{}'::jsonb, 248),
  (250, 'makloub', 'مقلوب دجاج', 'POULET', 400, '', NULL, NULL, 'عجينة مقلوب محشوة ومحمّرة، دجاج، جبن ذائب، بطاطا مقلية، سلطة وصوص', true, '{}'::jsonb, 249),
  (251, 'makloub', 'مقلوب لحم مفروم', 'VIANDE HACHÉE', 450, '', NULL, NULL, 'عجينة مقلوب محشوة ومحمّرة، لحم مفروم، جبن ذائب، بطاطا مقلية، سلطة وصوص', true, '{}'::jsonb, 250),
  (252, 'makloub', 'مقلوب مرقاز (سباسيال)', 'MERGUEZ (SPÉCIAL)', 550, '', NULL, NULL, 'عجينة مقلوب محشوة ومحمّرة، مرقاز (سباسيال)، جبن ذائب، بطاطا مقلية، سلطة وصوص', true, '{}'::jsonb, 251),
  (253, 'makloub', 'مقلوب كبدة', 'KEBDA', 450, '', NULL, NULL, 'عجينة مقلوب محشوة ومحمّرة، كبدة، جبن ذائب، بطاطا مقلية، سلطة وصوص', true, '{}'::jsonb, 252),
  (254, 'makloub', 'مقلوب مكسيكان', 'MEXICAIN', 450, '', NULL, NULL, 'عجينة مقلوب محشوة ومحمّرة، مكسيكان، جبن ذائب، بطاطا مقلية، سلطة وصوص', true, '{}'::jsonb, 253),
  (255, 'makloub', 'مقلوب ميكس لحوم', 'MIXTE VIANDE', 500, '', NULL, NULL, 'عجينة مقلوب محشوة ومحمّرة، ميكس لحوم، جبن ذائب، بطاطا مقلية، سلطة وصوص', true, '{}'::jsonb, 254),
  (256, 'makloub', 'مقلوب 3 أجبان', '3 FROMAGES', 750, '', NULL, NULL, 'عجينة مقلوب محشوة ومحمّرة، 3 أجبان، جبن ذائب، بطاطا مقلية، سلطة وصوص', true, '{}'::jsonb, 255),
  (257, 'makloub', 'مقلوب 5 أجبان', '5 FROMAGES', 900, '', NULL, NULL, 'عجينة مقلوب محشوة ومحمّرة، 5 أجبان، جبن ذائب، بطاطا مقلية، سلطة وصوص', true, '{}'::jsonb, 256),
  (258, 'makloub', 'مقلوب سباسيال', 'SPÉCIAL', 1000, '', NULL, NULL, 'عجينة مقلوب محشوة ومحمّرة، سباسيال، جبن ذائب، بطاطا مقلية، سلطة وصوص', true, '{}'::jsonb, 257),
  (259, 'frites', 'صحن فريت صغير (S)', 'BARQUETTE (S)', 100, '', NULL, NULL, 'بطاطا طازجة مقلية ذهبية (صحن فريت صغير (S)) مع رشة ملح خفيفة', true, '{}'::jsonb, 258),
  (260, 'frites', 'صحن فريت متوسط (M)', 'BARQUETTE (M)', 150, '', NULL, NULL, 'بطاطا طازجة مقلية ذهبية (صحن فريت متوسط (M)) مع رشة ملح خفيفة', true, '{}'::jsonb, 259),
  (261, 'frites', 'صحن فريت كبير (G)', 'BARQUETTE (G)', 200, '', NULL, NULL, 'بطاطا طازجة مقلية ذهبية (صحن فريت كبير (G)) مع رشة ملح خفيفة', true, '{}'::jsonb, 260),
  (262, 'frites', 'صحن أشكيم فريت', 'ASKIM BARQUETTE', 350, '', NULL, NULL, 'بطاطا طازجة مقلية ذهبية (صحن أشكيم فريت) مع رشة ملح خفيفة', true, '{}'::jsonb, 261),
  (263, 'frites', 'صحن فريت سباسيال', 'SPÉCIAL BARQUETTE', 450, '', NULL, NULL, 'بطاطا طازجة مقلية ذهبية (صحن فريت سباسيال) مع رشة ملح خفيفة', true, '{}'::jsonb, 262),
  (264, 'supplements', 'إضافة غرويار', 'GRUYÈRE', 200, '', NULL, NULL, 'إضافة طازجة (إضافة غرويار) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 263),
  (265, 'supplements', 'إضافة غودا', 'GOUDA', 200, '', NULL, NULL, 'إضافة طازجة (إضافة غودا) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 264),
  (266, 'supplements', 'إضافة جبن أحمر', 'ROUGE', 200, '', NULL, NULL, 'إضافة طازجة (إضافة جبن أحمر) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 265),
  (267, 'supplements', 'إضافة كاممبير', 'CAMEMBERT', 200, '', NULL, NULL, 'إضافة طازجة (إضافة كاممبير) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 266),
  (268, 'supplements', 'إضافة شيدر', 'CHEDDAR', 200, '', NULL, NULL, 'إضافة طازجة (إضافة شيدر) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 267),
  (269, 'supplements', 'إضافة جبن الماعز', 'FROMAGE DE CHÈVRE', 250, '', NULL, NULL, 'إضافة طازجة (إضافة جبن الماعز) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 268),
  (270, 'supplements', 'إضافة موتزاريلا', 'MOZZARELLA', 150, '', NULL, NULL, 'إضافة طازجة (إضافة موتزاريلا) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 269),
  (271, 'supplements', 'إضافة بيضة', 'ŒUF', 50, '', NULL, NULL, 'إضافة طازجة (إضافة بيضة) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 270),
  (272, 'supplements', 'إضافة دجاج', 'POULET', 200, '', NULL, NULL, 'إضافة طازجة (إضافة دجاج) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 271),
  (273, 'supplements', 'إضافة لحم مفروم', 'VIANDE HACHÉE', 250, '', NULL, NULL, 'إضافة طازجة (إضافة لحم مفروم) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 272),
  (274, 'supplements', 'إضافة مرقاز', 'MERGUEZ', 250, '', NULL, NULL, 'إضافة طازجة (إضافة مرقاز) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 273),
  (275, 'supplements', 'إضافة كبدة', 'KEBDA', 250, '', NULL, NULL, 'إضافة طازجة (إضافة كبدة) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 274),
  (276, 'supplements', 'إضافة جبن أبيض', 'FROMAGE BLANC', 50, '', NULL, NULL, 'إضافة طازجة (إضافة جبن أبيض) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 275),
  (277, 'supplements', 'فريت منفصلة', 'FRITES SÉPARÉES', 50, '', NULL, NULL, 'إضافة طازجة (منفصلة) تُضاف مباشرة إلى وجبتك حسب الرغبة', true, '{}'::jsonb, 276),
  (278, 'sauces', 'صوص جزائرية', 'SAUCE ALGÉRIENNE', 100, '', NULL, NULL, 'صوص محضّرة بعناية (جزائرية) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 277),
  (279, 'sauces', 'صوص بريزيدون', 'SAUCE PRÉSIDENT', 100, '', NULL, NULL, 'صوص محضّرة بعناية (بريزيدون) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 278),
  (280, 'sauces', 'صوص بصل', 'SAUCE OIGNONS', 100, '', NULL, NULL, 'صوص محضّرة بعناية (بصل) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 279),
  (281, 'sauces', 'صوص برغر', 'SAUCE BURGER', 100, '', NULL, NULL, 'صوص محضّرة بعناية (برغر) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 280),
  (282, 'sauces', 'صوص باربيكيو', 'SAUCE BARBECUE', 100, '', NULL, NULL, 'صوص محضّرة بعناية (باربيكيو) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 281),
  (283, 'sauces', 'صوص فروماجار', 'SAUCE FROMAGÈRE', 100, '', NULL, NULL, 'صوص محضّرة بعناية (فروماجار) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 282),
  (284, 'sauces', 'صوص شيدر', 'SAUCE CHEDDAR', 100, '', NULL, NULL, 'صوص محضّرة بعناية (شيدر) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 283),
  (285, 'sauces', 'صوص كاممبير', 'SAUCE CAMEMBERT', 150, '', NULL, NULL, 'صوص محضّرة بعناية (كاممبير) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 284),
  (286, 'sauces', 'صوص غودا', 'SAUCE GOUDA', 150, '', NULL, NULL, 'صوص محضّرة بعناية (غودا) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 285),
  (287, 'sauces', 'صوص طازجة', 'SAUCE FRAÎCHE', 100, '', NULL, NULL, 'صوص محضّرة بعناية (طازجة) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 286),
  (288, 'sauces', 'أشكيم صوص', 'ASKIM SAUCE', 200, '', NULL, NULL, 'صوص محضّرة بعناية (أشكيم صوص) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 287),
  (289, 'sauces', 'صوص غرويار', 'SAUCE GRUYÈRE', 150, '', NULL, NULL, 'صوص محضّرة بعناية (غرويار) تقدم في علبة مرافقة للوجبة', true, '{}'::jsonb, 288),
  (290, 'drinks', 'كوكا كولا علبة 33cl', 'Coca-Cola Canette 33cl', 100, '', 'حجم صغير 33cl بارد', 330, 'مشروب بارد ومنعش (كوكا كولا علبة 33cl) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 289),
  (291, 'drinks', 'كوكا كولا قارورة 1L', 'Coca-Cola Bouteille 1L', 180, '', 'حجم 1 لتر فقط', 1000, 'مشروب بارد ومنعش (كوكا كولا قارورة 1L) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 290),
  (292, 'drinks', 'حمود بوعلام سيلكتو علبة 33cl', 'Hamoud Boualem Selecto 33cl', 100, '', 'حجم صغير 33cl بارد', 330, 'مشروب بارد ومنعش (حمود بوعلام سيلكتو علبة 33cl) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 291),
  (293, 'drinks', 'حمود بوعلام سيلكتو قارورة 1L', 'Hamoud Boualem Selecto 1L', 150, '', 'حجم 1 لتر فقط', 1000, 'مشروب بارد ومنعش (حمود بوعلام سيلكتو قارورة 1L) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 292),
  (294, 'drinks', 'حمود بوعلام أبيض علبة 33cl', 'Hamoud Boualem Blanche 33cl', 100, '', 'حجم صغير 33cl بارد', 330, 'مشروب بارد ومنعش (حمود بوعلام أبيض علبة 33cl) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 293),
  (295, 'drinks', 'حمود بوعلام أبيض قارورة 1L', 'Hamoud Boualem Blanche 1L', 150, '', 'حجم 1 لتر فقط', 1000, 'مشروب بارد ومنعش (حمود بوعلام أبيض قارورة 1L) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 294),
  (296, 'drinks', 'سبرايت علبة 33cl', 'Sprite Canette 33cl', 100, '', 'حجم صغير 33cl بارد', 330, 'مشروب بارد ومنعش (سبرايت علبة 33cl) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 295),
  (297, 'drinks', 'سبرايت قارورة 1L', 'Sprite Bouteille 1L', 180, '', 'حجم 1 لتر فقط', 1000, 'مشروب بارد ومنعش (سبرايت قارورة 1L) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 296),
  (298, 'drinks', 'ماء معدني إيفري 0.5L', 'Eau Minérale Ifri 0.5L', 50, '', 'قارورة صغيرة نصف لتر', 500, 'مشروب بارد ومنعش (ماء معدني إيفري 0.5L) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 297),
  (299, 'drinks', 'ماء معدني إيفري 1L', 'Eau Minérale Ifri 1L', 80, '', 'قارورة 1 لتر', 1000, 'مشروب بارد ومنعش (ماء معدني إيفري 1L) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)', true, '{}'::jsonb, 298)
ON CONFLICT (id) DO NOTHING;
