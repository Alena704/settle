-- Synthetic demonstration data for Settle.
-- Run as the trusted database owner after creating guest@settle.example in Auth.
-- This script only inserts or updates its reserved demo slugs and external IDs;
-- it does not delete rows and is safe to run again.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM auth.users AS u
    JOIN public.profiles AS p ON p.user_id = u.id
    WHERE lower(u.email) = 'guest@settle.example'
      AND u.raw_app_meta_data ->> 'role' = 'guest'
  ) THEN
    RAISE EXCEPTION 'guest@settle.example must exist in Auth with app_metadata.role=guest and a profile';
  END IF;
END;
$$;

INSERT INTO public.hotels (
  slug, name, city, address, check_in_time, check_out_time,
  contact_phone, contact_email, website, wifi_network, wifi_password
)
VALUES
  (
    'hotel-severny-demo', 'Отель «Северный»', 'Калининград', 'ул. Петровская, 12',
    time '14:00', time '12:00', '+7 000 000-00-00', 'severny@example.invalid',
    'https://example.invalid/severny', 'SETTLE-SEVERNY-DEMO', 'demo-only-severny'
  ),
  (
    'river-apart-hotel-demo', 'Апарт-отель River', 'Казань', 'ул. Набережная, 5',
    time '14:00', time '12:00', '+7 000 000-00-00', 'river@example.invalid',
    'https://example.invalid/river', 'SETTLE-RIVER-DEMO', 'demo-only-river'
  ),
  (
    'blue-ocean-hotel-demo', 'Blue Ocean Hotel', 'Сочи', 'Учебная улица, 1',
    time '14:00', time '12:00', '+7 000 000-00-00', 'blue-ocean@example.invalid',
    'https://example.invalid/blue-ocean', 'SETTLE-BLUE-OCEAN-DEMO', 'demo-only-blue-ocean'
  ),
  (
    'city-hotel-demo', 'City Hotel', 'Казань', 'Учебная улица, 2',
    time '14:00', time '12:00', '+7 000 000-00-00', 'city-hotel@example.invalid',
    'https://example.invalid/city-hotel', 'SETTLE-CITY-HOTEL-DEMO', 'demo-only-city-hotel'
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  city = EXCLUDED.city,
  address = EXCLUDED.address,
  check_in_time = EXCLUDED.check_in_time,
  check_out_time = EXCLUDED.check_out_time,
  contact_phone = EXCLUDED.contact_phone,
  contact_email = EXCLUDED.contact_email,
  website = EXCLUDED.website,
  wifi_network = EXCLUDED.wifi_network,
  wifi_password = EXCLUDED.wifi_password;

DO $$
DECLARE
  demo_guest_id uuid;
  severny_hotel_id uuid;
  river_hotel_id uuid;
  blue_ocean_hotel_id uuid;
  city_hotel_id uuid;
BEGIN
  SELECT id INTO demo_guest_id
  FROM auth.users
  WHERE lower(email) = 'guest@settle.example'
    AND raw_app_meta_data ->> 'role' = 'guest'
  ORDER BY created_at
  LIMIT 1;

  IF demo_guest_id IS NULL THEN
    RAISE EXCEPTION 'guest@settle.example with guest role and profile is required';
  END IF;

  SELECT id INTO severny_hotel_id FROM public.hotels WHERE slug = 'hotel-severny-demo';
  SELECT id INTO river_hotel_id FROM public.hotels WHERE slug = 'river-apart-hotel-demo';
  SELECT id INTO blue_ocean_hotel_id FROM public.hotels WHERE slug = 'blue-ocean-hotel-demo';
  SELECT id INTO city_hotel_id FROM public.hotels WHERE slug = 'city-hotel-demo';

  INSERT INTO public.bookings (
    guest_id, hotel_id, external_source, external_booking_id,
    check_in, check_out, check_in_time, check_out_time, status,
    room_type, room_number, floor, guest_count,
    total_amount, paid_amount, currency, payment_due_date
  )
  VALUES
    (
      demo_guest_id, severny_hotel_id, 'Ostrovok', 'SETTLE-DEMO-CURRENT',
      current_date, current_date + 3, time '14:00', time '12:00', 'confirmed',
      'Стандартный двухместный', '305', 3, 2,
      18000.00, 0.00, 'RUB', NULL
    ),
    (
      demo_guest_id, river_hotel_id, 'Яндекс Путешествия', 'SETTLE-DEMO-PARTIAL',
      current_date + 15, current_date + 18, time '14:00', time '12:00', 'confirmed',
      'Апартаменты с видом на реку', '412', 4, 2,
      12000.00, 8000.00, 'RUB', current_date + 31
    ),
    (
      demo_guest_id, blue_ocean_hotel_id, 'Яндекс Путешествия', 'SETTLE-DEMO-PAID',
      current_date + 15, current_date + 18, time '14:00', time '12:00', 'confirmed',
      'Делюкс', '207', 2, 2,
      12000.00, 12000.00, 'RUB', NULL
    ),
    (
      demo_guest_id, city_hotel_id, 'Ostrovok', 'SETTLE-DEMO-COMPLETED',
      current_date - 113, current_date - 110, time '14:00', time '12:00', 'completed',
      'Стандартный двухместный', '108', 1, 2,
      9000.00, 9000.00, 'RUB', NULL
    )
  ON CONFLICT (external_source, external_booking_id) DO UPDATE SET
    guest_id = EXCLUDED.guest_id,
    hotel_id = EXCLUDED.hotel_id,
    check_in = EXCLUDED.check_in,
    check_out = EXCLUDED.check_out,
    check_in_time = EXCLUDED.check_in_time,
    check_out_time = EXCLUDED.check_out_time,
    status = EXCLUDED.status,
    room_type = EXCLUDED.room_type,
    room_number = EXCLUDED.room_number,
    floor = EXCLUDED.floor,
    guest_count = EXCLUDED.guest_count,
    total_amount = EXCLUDED.total_amount,
    paid_amount = EXCLUDED.paid_amount,
    currency = EXCLUDED.currency,
    payment_due_date = EXCLUDED.payment_due_date;
END;
$$;
