-- Settle booking schema, access policies, and private file buckets.
-- Apply with Supabase CLI after reviewing the migration; this file is not applied remotely here.

CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL CHECK (btrim(email) <> '' AND position('@' IN email) > 1),
  full_name text NOT NULL CHECK (btrim(full_name) <> '' AND char_length(full_name) <= 120),
  phone text CHECK (phone IS NULL OR char_length(phone) <= 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.hotels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (btrim(slug) <> ''),
  name text NOT NULL CHECK (btrim(name) <> ''),
  city text NOT NULL CHECK (btrim(city) <> ''),
  address text NOT NULL CHECK (btrim(address) <> ''),
  latitude double precision CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude double precision CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  check_in_time time NOT NULL DEFAULT time '14:00',
  check_out_time time NOT NULL DEFAULT time '12:00',
  contact_phone text CHECK (contact_phone IS NULL OR char_length(contact_phone) <= 32),
  contact_email text CHECK (contact_email IS NULL OR position('@' IN contact_email) > 1),
  website text,
  wifi_network text,
  wifi_password text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.hotel_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels (id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE CHECK (btrim(storage_path) <> ''),
  alt_text text NOT NULL CHECK (btrim(alt_text) <> ''),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hotel_id, sort_order)
);

CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_id uuid NOT NULL REFERENCES public.profiles (user_id) ON DELETE CASCADE,
  hotel_id uuid NOT NULL REFERENCES public.hotels (id) ON DELETE RESTRICT,
  external_source text NOT NULL CHECK (btrim(external_source) <> ''),
  external_booking_id text NOT NULL CHECK (btrim(external_booking_id) <> ''),
  check_in date NOT NULL,
  check_out date NOT NULL,
  check_in_time time NOT NULL DEFAULT time '14:00',
  check_out_time time NOT NULL DEFAULT time '12:00',
  status text NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed', 'checked_in', 'completed', 'cancelled')),
  room_type text NOT NULL CHECK (btrim(room_type) <> ''),
  room_number text CHECK (room_number IS NULL OR btrim(room_number) <> ''),
  floor smallint,
  guest_count smallint NOT NULL DEFAULT 1 CHECK (guest_count BETWEEN 1 AND 12),
  total_amount numeric(12, 2) NOT NULL CHECK (total_amount > 0),
  paid_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  remaining_amount numeric(12, 2)
    GENERATED ALWAYS AS (total_amount - paid_amount) STORED,
  payment_status text GENERATED ALWAYS AS (
    CASE
      WHEN paid_amount = 0 THEN 'unpaid'
      WHEN paid_amount = total_amount THEN 'paid'
      ELSE 'partially_paid'
    END
  ) STORED,
  currency text NOT NULL DEFAULT 'RUB' CHECK (currency ~ '^[A-Z]{3}$'),
  payment_due_date date,
  receipt_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_stay_dates_valid CHECK (check_out > check_in),
  CONSTRAINT bookings_payment_not_over_total CHECK (paid_amount <= total_amount),
  CONSTRAINT bookings_receipt_path_matches_booking
    CHECK (receipt_path IS NULL OR receipt_path LIKE id::text || '/%'),
  CONSTRAINT bookings_source_reference_unique UNIQUE (external_source, external_booking_id)
);

CREATE INDEX bookings_guest_dates_idx ON public.bookings (guest_id, check_in DESC);
CREATE INDEX bookings_hotel_dates_idx ON public.bookings (hotel_id, check_in, check_out);
CREATE INDEX bookings_status_idx ON public.bookings (status);
CREATE INDEX hotel_photos_hotel_order_idx ON public.hotel_photos (hotel_id, sort_order);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_booking_id_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'booking id cannot be changed' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER hotels_set_updated_at
  BEFORE UPDATE ON public.hotels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER hotel_photos_set_updated_at
  BEFORE UPDATE ON public.hotel_photos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER bookings_set_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER bookings_id_immutable
  BEFORE UPDATE OF id ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.prevent_booking_id_change();

-- Every new account starts as a guest. Clients can edit user_metadata, but cannot
-- write raw_app_meta_data; assigning an admin role remains a trusted operation.
CREATE OR REPLACE FUNCTION public.set_new_user_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.raw_app_meta_data := jsonb_set(
    coalesce(NEW.raw_app_meta_data, '{}'::jsonb),
    '{role}',
    '"guest"'::jsonb,
    true
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_profile_for_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (
    NEW.id,
    lower(NEW.email),
    coalesce(nullif(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), 'Гость')
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_profile_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.profiles SET email = lower(NEW.email) WHERE user_id = NEW.id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER auth_users_default_guest_role
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.set_new_user_role();
CREATE TRIGGER auth_users_create_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_profile_for_auth_user();
CREATE TRIGGER auth_users_sync_profile_email
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW WHEN (OLD.email IS DISTINCT FROM NEW.email)
  EXECUTE FUNCTION public.sync_profile_email();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotels FORCE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_photos FORCE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings FORCE ROW LEVEL SECURITY;

CREATE POLICY profiles_read_self_or_admin ON public.profiles
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY hotels_read_for_booking_guest_or_admin ON public.hotels
  FOR SELECT TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    OR EXISTS (
      SELECT 1 FROM public.bookings AS b
      WHERE b.hotel_id = hotels.id AND b.guest_id = (SELECT auth.uid())
    )
  );

CREATE POLICY hotel_photos_read_for_booking_guest_or_admin ON public.hotel_photos
  FOR SELECT TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    OR EXISTS (
      SELECT 1 FROM public.bookings AS b
      WHERE b.hotel_id = hotel_photos.hotel_id AND b.guest_id = (SELECT auth.uid())
    )
  );
CREATE POLICY hotel_photos_admin_manage ON public.hotel_photos
  FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

CREATE POLICY bookings_read_self_or_admin ON public.bookings
  FOR SELECT TO authenticated
  USING (
    guest_id = (SELECT auth.uid())
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
CREATE POLICY bookings_admin_manage ON public.bookings
  FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Guests can read public hotel fields only. Wi-Fi credentials have no table-level
-- SELECT grant and are returned by the guarded RPC below instead.
REVOKE ALL ON TABLE public.profiles, public.hotels, public.hotel_photos, public.bookings
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, phone) ON TABLE public.profiles TO authenticated;
GRANT SELECT (
  id, slug, name, city, address, latitude, longitude, check_in_time,
  check_out_time, contact_phone, contact_email, website, created_at, updated_at
) ON TABLE public.hotels TO authenticated;
GRANT SELECT ON TABLE public.hotel_photos TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.hotel_photos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.bookings TO authenticated;

CREATE OR REPLACE FUNCTION public.get_booking_wifi(p_booking_id uuid)
RETURNS TABLE (network_name text, network_password text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT h.wifi_network, h.wifi_password
  FROM public.bookings AS b
  JOIN public.hotels AS h ON h.id = b.hotel_id
  WHERE b.id = p_booking_id
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
      OR (
        b.guest_id = (SELECT auth.uid())
        AND b.status = 'checked_in'
        AND b.check_in <= current_date
        AND b.check_out > current_date
      )
    );
$$;
REVOKE ALL ON FUNCTION public.get_booking_wifi(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_booking_wifi(uuid) TO authenticated;

-- Keep profile lifecycle functions callable only by the trigger machinery.
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_booking_id_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_new_user_role() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_profile_for_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_profile_email() FROM PUBLIC, anon, authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('hotel-photos', 'hotel-photos', false, 10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('booking-receipts', 'booking-receipts', false, 10485760,
    ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY hotel_photos_storage_read_for_booking_guest_or_admin
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'hotel-photos'
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
      OR EXISTS (
        SELECT 1
        FROM public.hotel_photos AS p
        JOIN public.bookings AS b ON b.hotel_id = p.hotel_id
        WHERE p.storage_path = storage.objects.name
          AND b.guest_id = (SELECT auth.uid())
          AND b.status <> 'cancelled'
      )
    )
  );
CREATE POLICY hotel_photos_storage_admin_manage
  ON storage.objects FOR ALL TO authenticated
  USING (
    bucket_id = 'hotel-photos'
    AND (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    bucket_id = 'hotel-photos'
    AND (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

CREATE POLICY booking_receipts_storage_read_owner_or_admin
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'booking-receipts'
    AND EXISTS (
      SELECT 1 FROM public.bookings AS b
      WHERE b.receipt_path = storage.objects.name
        AND (
          b.guest_id = (SELECT auth.uid())
          OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
        )
    )
  );
CREATE POLICY booking_receipts_storage_admin_manage
  ON storage.objects FOR ALL TO authenticated
  USING (
    bucket_id = 'booking-receipts'
    AND (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    bucket_id = 'booking-receipts'
    AND (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
