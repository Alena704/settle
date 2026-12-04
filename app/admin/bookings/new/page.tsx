import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingForm } from "@/components/admin/booking-form";
import { LogoutButton } from "@/components/auth/logout-button";
import type { HotelRecord } from "@/lib/bookings/data";
import { requireUser } from "@/lib/bookings/data";
import styles from "../admin.module.css";

export default async function NewBookingPage() {
  const { user, role, supabase } = await requireUser();
  if (!user || role !== "admin") redirect("/");
  const [hotelsResult, profilesResult] = await Promise.all([
    supabase.from("hotels").select("id,slug,name,city,address,check_in_time,check_out_time,contact_phone,contact_email,website").order("name"),
    supabase.from("profiles").select("user_id,full_name,email").order("full_name"),
  ]);
  const hotels = (hotelsResult.data ?? []) as HotelRecord[];
  const profiles = profilesResult.data ?? [];

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div><p className={styles.eyebrow}>Settle · административная панель</p><h1>Новое бронирование</h1></div>
        <div className={styles.headerActions}><Link className={styles.secondaryButton} href="/admin/bookings">К списку</Link><LogoutButton className={styles.secondaryButton} /></div>
      </header>
      {(hotelsResult.error || profilesResult.error) ? <p className={styles.error} role="alert">Не удалось загрузить список гостей или отелей.</p> : (
        <section className={styles.section}>
          <h2>Данные бронирования</h2>
          <BookingForm hotels={hotels} profiles={profiles} />
        </section>
      )}
    </main>
  );
}
