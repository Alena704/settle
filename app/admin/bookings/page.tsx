import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/logout-button";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import { formatDateRange } from "@/lib/bookings/demo-data";
import styles from "./admin.module.css";

export default async function AdminBookingsPage() {
  const { user, role } = await requireUser();
  if (!user || role !== "admin") redirect("/");
  const { bookings, error } = await fetchBookingViews();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div><p className={styles.eyebrow}>Settle · административная панель</p><h1>Бронирования</h1></div>
        <div className={styles.headerActions}>
          <Link className={styles.primaryButton} href="/admin/bookings/new">Добавить бронирование</Link>
          <LogoutButton className={styles.secondaryButton} />
        </div>
      </header>
      {error ? <p className={styles.error} role="alert">{error}</p> : bookings.length === 0 ? (
        <section className={styles.section}><h2>Пока нет бронирований</h2><p>Создайте тестовую запись для демонстрации.</p></section>
      ) : (
        <div className={styles.list}>
          {bookings.map((booking) => (
            <Link className={styles.bookingRow} key={booking.id} href={`/admin/bookings/${booking.id}`}>
              <div>
                <h2>{booking.hotelName} · {booking.city}</h2>
                <p>{booking.guestName ?? booking.guestEmail ?? "Гость"}</p>
                <p>{formatDateRange(booking.checkIn, booking.checkOut)} · {booking.record.room_type}</p>
                <p>Внешний номер: {booking.record.external_booking_id}</p>
                <p>{booking.record.paid_amount} из {booking.record.total_amount} {booking.record.currency} оплачено</p>
              </div>
              <span className={styles.badge}>{booking.record.status}</span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
