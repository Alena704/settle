import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookingForm } from "@/components/admin/booking-form";
import { DeleteBookingButton } from "@/components/admin/delete-booking-button";
import { LogoutButton } from "@/components/auth/logout-button";
import { fetchBookingViews, requireUser, type HotelRecord } from "@/lib/bookings/data";
import styles from "../admin.module.css";

export default async function EditBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role, supabase } = await requireUser();
  if (!user || role !== "admin") redirect("/");
  const [bookingResult, hotelsResult, profilesResult] = await Promise.all([
    fetchBookingViews({ bookingId: id }),
    supabase.from("hotels").select("id,slug,name,city,address,check_in_time,check_out_time,contact_phone,contact_email,website").order("name"),
    supabase.from("profiles").select("user_id,full_name,email").order("full_name"),
  ]);
  const booking = bookingResult.bookings[0];
  if (!booking) notFound();
  const hotels = (hotelsResult.data ?? []) as HotelRecord[];
  const profiles = profilesResult.data ?? [];

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div><p className={styles.eyebrow}>Settle · административная панель</p><h1>Бронирование</h1></div>
        <div className={styles.headerActions}><Link className={styles.secondaryButton} href="/admin/bookings">К списку</Link><LogoutButton className={styles.secondaryButton} /></div>
      </header>
      {(hotelsResult.error || profilesResult.error || bookingResult.error) ? <p className={styles.error} role="alert">Не удалось загрузить данные бронирования.</p> : (
        <>
          <section className={styles.section}>
            <h2>Редактирование записи</h2>
            <BookingForm booking={booking} hotels={hotels} profiles={profiles} />
          </section>
          <div className={styles.footer}><DeleteBookingButton bookingId={id} /></div>
        </>
      )}
    </main>
  );
}
