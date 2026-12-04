import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatDateRange } from "@/lib/bookings/demo-data";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import styles from "../details.module.css";

export default async function BookingDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id });
  if (error) return <main className={styles.page}><Link href="/bookings">← К бронированиям</Link><p role="alert">{error}</p></main>;
  const booking = bookings[0];
  if (!booking?.hotel) notFound();

  return (
    <main className={styles.page}>
      <Link className={styles.back} href="/bookings">← Мои бронирования</Link>
      <div className={styles.photo}>
        <Image src={booking.photo} alt={`Фотография: ${booking.hotelName}`} fill sizes="(max-width: 720px) 100vw, 680px" unoptimized />
      </div>
      <section className={styles.details}>
        <p className={styles.kicker}>БРОНИРОВАНИЕ</p>
        <h1>{booking.hotelName}</h1>
        <p>{booking.hotel.city} · {booking.hotel.address}</p>
        <dl>
          <div><dt>Даты проживания</dt><dd>{formatDateRange(booking.checkIn, booking.checkOut)}</dd></div>
          <div><dt>Номер</dt><dd>{booking.record.room_type}{booking.record.room_number ? ` · ${booking.record.room_number}` : ""}</dd></div>
          <div><dt>Гости</dt><dd>{booking.record.guest_count}</dd></div>
          <div><dt>Статус</dt><dd>{booking.record.status === "checked_in" ? "Можно заселяться" : booking.record.status === "completed" ? "Завершено" : booking.record.status === "cancelled" ? "Отменено" : "Подтверждено"}</dd></div>
          <div><dt>Оплачено</dt><dd>{booking.record.paid_amount} {booking.record.currency} из {booking.record.total_amount} {booking.record.currency}</dd></div>
          {booking.record.payment_due_date && <div><dt>Оплатить до</dt><dd>{booking.record.payment_due_date}</dd></div>}
          <div><dt>Заезд / выезд</dt><dd>{booking.record.check_in_time.slice(0, 5)} / {booking.record.check_out_time.slice(0, 5)}</dd></div>
          {booking.hotel.contact_phone && <div><dt>Телефон отеля</dt><dd><a href={`tel:${booking.hotel.contact_phone}`}>{booking.hotel.contact_phone}</a></dd></div>}
        </dl>
      </section>
    </main>
  );
}
