import type { BookingCardData } from "@/lib/bookings/demo-data";
import { getHotelPhotoFallback } from "@/lib/bookings/photos";
import { createClient } from "@/lib/supabase/server";

export type BookingRecord = {
  id: string;
  guest_id: string;
  hotel_id: string;
  external_source: string;
  external_booking_id: string;
  check_in: string;
  check_out: string;
  check_in_time: string;
  check_out_time: string;
  status: "confirmed" | "checked_in" | "completed" | "cancelled";
  room_type: string;
  room_number: string | null;
  floor: number | null;
  guest_count: number;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  payment_status: "unpaid" | "partially_paid" | "paid";
  currency: string;
  payment_due_date: string | null;
  receipt_path: string | null;
  created_at: string;
  updated_at: string;
};

export type HotelRecord = {
  id: string;
  slug: string;
  name: string;
  city: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  check_in_time: string;
  check_out_time: string;
  contact_phone: string | null;
  contact_email: string | null;
  website: string | null;
};

export type BookingPhotoView = {
  src: string;
  alt: string;
};

export type BookingView = BookingCardData & {
  record: BookingRecord;
  hotel: HotelRecord | null;
  photos: BookingPhotoView[];
  guestName?: string;
  guestEmail?: string;
};

export async function requireUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, role: null };
  return {
    supabase,
    user,
    role: user.app_metadata?.role === "admin" ? "admin" : "guest",
  } as const;
}

export function isAdmin(user: { app_metadata?: Record<string, unknown> }): boolean {
  return user.app_metadata?.role === "admin";
}

export async function fetchBookingViews(options: { guestId?: string; bookingId?: string; includeGallery?: boolean } = {}): Promise<{ bookings: BookingView[]; error: string | null }> {
  const supabase = await createClient();
  let query = supabase.from("bookings").select("*").order("check_in", { ascending: false });
  if (options.guestId) query = query.eq("guest_id", options.guestId);
  if (options.bookingId) query = query.eq("id", options.bookingId);
  const { data: bookingRows, error: bookingError } = await query;
  if (bookingError) return { bookings: [], error: "Не удалось загрузить бронирования. Обновите страницу или попробуйте позже." };

  const records = (bookingRows ?? []) as BookingRecord[];
  const hotelIds = [...new Set(records.map((record) => record.hotel_id))];
  const guestIds = [...new Set(records.map((record) => record.guest_id))];
  const [hotelsResult, profilesResult] = await Promise.all([
    hotelIds.length ? supabase.from("hotels").select("id,slug,name,city,address,latitude,longitude,check_in_time,check_out_time,contact_phone,contact_email,website").in("id", hotelIds) : Promise.resolve({ data: [], error: null }),
    guestIds.length ? supabase.from("profiles").select("user_id,full_name,email").in("user_id", guestIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (hotelsResult.error) return { bookings: [], error: "Не удалось загрузить информацию об отелях." };
  if (profilesResult.error) return { bookings: [], error: "Не удалось загрузить профили гостей." };

  const hotels = (hotelsResult.data ?? []) as HotelRecord[];
  const profiles = (profilesResult.data ?? []) as { user_id: string; full_name: string; email: string }[];
  const hotelById = new Map(hotels.map((hotel) => [hotel.id, hotel]));
  const profileById = new Map(profiles.map((profile) => [profile.user_id, profile]));
  const { data: photos } = hotelIds.length
    ? await supabase.from("hotel_photos").select("hotel_id,storage_path,alt_text,sort_order").in("hotel_id", hotelIds).order("sort_order", { ascending: true })
    : { data: [] };
  const photoRows = (photos ?? []) as { hotel_id: string; storage_path: string; alt_text: string; sort_order: number }[];
  const firstPhotoByHotel = new Map<string, typeof photoRows[number]>();
  for (const photo of photoRows) {
    if (!firstPhotoByHotel.has(photo.hotel_id)) firstPhotoByHotel.set(photo.hotel_id, photo);
  }
  const photosToSign = options.includeGallery ? photoRows : [...firstPhotoByHotel.values()];
  const signedPhotos = await Promise.all(photosToSign.map(async (photo) => {
    try {
      const { data, error } = await supabase.storage.from("hotel-photos").createSignedUrl(photo.storage_path, 60 * 30);
      return !error && data?.signedUrl ? { photo, src: data.signedUrl } : null;
    } catch {
      // Storage/network errors fall back to the matching bundled hotel photo.
      return null;
    }
  }));
  const photosByHotel = new Map<string, BookingPhotoView[]>();
  for (const signedPhoto of signedPhotos) {
    if (!signedPhoto) continue;
    const hotelPhotos = photosByHotel.get(signedPhoto.photo.hotel_id) ?? [];
    hotelPhotos.push({ src: signedPhoto.src, alt: signedPhoto.photo.alt_text });
    photosByHotel.set(signedPhoto.photo.hotel_id, hotelPhotos);
  }

  const today = new Date().toISOString().slice(0, 10);
  const bookings = records.map((record): BookingView => {
    const hotel = hotelById.get(record.hotel_id) ?? null;
    const photoFallback = getHotelPhotoFallback(hotel?.slug);
    const hotelPhotos = photosByHotel.get(record.hotel_id);
    const gallery = hotelPhotos?.length
      ? hotelPhotos
      : [{ src: photoFallback, alt: `Фотография отеля ${hotel?.name ?? ""}`.trim() }];
    const status = record.status === "cancelled" || record.status === "completed" || record.check_out <= today
      ? "completed"
      : record.status === "checked_in" || (record.status === "confirmed" && record.check_in <= today)
        ? "current"
        : "upcoming";
    const profile = profileById.get(record.guest_id);
    return {
      id: record.id,
      hotelName: hotel?.name ?? "Отель",
      city: hotel?.city ?? "",
      checkIn: record.check_in,
      checkOut: record.check_out,
      photo: gallery[0].src,
      photos: gallery,
      status,
      paymentStatus: record.payment_status,
      totalAmount: Number(record.total_amount),
      paidAmount: Number(record.paid_amount),
      record,
      hotel,
      guestName: profile?.full_name,
      guestEmail: profile?.email,
    };
  });

  return { bookings, error: null };
}
