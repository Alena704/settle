import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import CheckinAssistant from "@/components/bookings/checkin-assistant";
import styles from "./page.module.css";

export default async function BookingHelpPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect("/admin/bookings");

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id });
  if (error) return <main className={styles.page}><Link href="/bookings">К бронированиям</Link><p role="alert">{error}</p></main>;
  if (!bookings[0]?.hotel) notFound();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href={`/bookings/${id}`} aria-label="Вернуться к бронированию"><Image src="/assets/bookings/details/back-arrow.svg" width={32} height={32} alt="" /></Link>
        <h1>Помощь</h1>
      </header>
      <div className={styles.content}>
        <CheckinAssistant bookingId={id} />
        <section className={styles.contact}>
          <h2>Нужна помощь сотрудника?</h2>
          <p>Если проблема не решается, свяжись с отелем напрямую.</p>
          {bookings[0].hotel.contact_phone
            ? <a href={`tel:${bookings[0].hotel.contact_phone}`}>Позвонить в отель ↗</a>
            : <Link href={`/bookings/${id}`}>Открыть карточку бронирования ↗</Link>}
        </section>
      </div>
    </main>
  );
}
