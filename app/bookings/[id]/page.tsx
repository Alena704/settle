import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import BookingPhotoGallery from "@/components/bookings/booking-photo-gallery";
import { formatDateRange } from "@/lib/bookings/demo-data";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import styles from "../details.module.css";

function StatusBar() {
  return (
    <div className={`status-bar ${styles.statusBar}`} aria-hidden="true">
      <span className="status-time">9:41</span>
      <span className="status-indicators">
        <span className="cell-bars"><i /><i /><i /><i /></span>
        <Image src="/assets/bookings/details/wifi.svg" alt="" width={19} height={14} />
        <span className="battery"><i /></span>
      </span>
    </div>
  );
}

function formatBookingDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  const parts = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" }).formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const year = parts.find((part) => part.type === "year")?.value;
  return `${day} ${month} ${year}`;
}

function guestLabel(count: number) {
  const mod100 = count % 100;
  const mod10 = count % 10;
  const noun = mod100 >= 11 && mod100 <= 14 ? "гостей" : mod10 === 1 ? "гость" : mod10 >= 2 && mod10 <= 4 ? "гостя" : "гостей";
  return `${count} ${noun}`;
}

function currentStatus(booking: { status: string }, displayStatus: string) {
  if (displayStatus === "current" || booking.status === "checked_in") return "Можно заселяться";
  if (booking.status === "completed") return "Завершено";
  if (booking.status === "cancelled") return "Отменено";
  return "Подтверждено";
}

export default async function BookingDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id, includeGallery: true });
  if (error) return <main className={styles.page}><Link className={styles.back} href="/bookings"><Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} /><span>К бронированиям</span></Link><p className={styles.error} role="alert">{error}</p></main>;
  const booking = bookings[0];
  if (!booking?.hotel) notFound();

  const { record, hotel } = booking;
  const infoRows = [
    { label: "Номер", value: record.room_type },
    { label: "Гости", value: guestLabel(record.guest_count) },
    { label: "Источник", value: record.external_source },
  ];

  return (
    <main className={styles.page}>
      <StatusBar />
      <header className={styles.header}>
        <Link className={styles.back} href="/bookings" aria-label="Вернуться к моим бронированиям">
          <Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} />
        </Link>
        <h1>Бронирование</h1>
      </header>

      <div className={styles.content}>
        <section className={styles.bookingCard} aria-label={`Бронирование в отеле ${hotel.name}`}>
          <BookingPhotoGallery photos={booking.photos} hotelName={hotel.name} fallbackPhoto={booking.photo} />
          <div className={styles.bookingDetails}>
            <div className={styles.hotelSummary}>
              <span className={styles.statusBadge}>/ {currentStatus(record, booking.status)}</span>
              <div className={styles.hotelText}>
                <h2>{hotel.name}</h2>
                <p className={styles.address}>{hotel.city}, {hotel.address}</p>
              </div>
            </div>
            <div className={styles.stayDates}>
              <Image className={`${styles.dateCorner} ${styles.dateCornerTopLeft}`} src="/assets/bookings/details/corner-bracket.svg" alt="" width={24} height={24} />
              <Image className={`${styles.dateCorner} ${styles.dateCornerBottomLeft}`} src="/assets/bookings/details/corner-bracket.svg" alt="" width={24} height={24} />
              <Image className={`${styles.dateCorner} ${styles.dateCornerTopRight}`} src="/assets/bookings/details/corner-bracket.svg" alt="" width={24} height={24} />
              <Image className={`${styles.dateCorner} ${styles.dateCornerBottomRight}`} src="/assets/bookings/details/corner-bracket.svg" alt="" width={24} height={24} />
              <div className={styles.dateEvent}>
                <Image src="/assets/bookings/details/calendar.svg" alt="" width={16} height={16} />
                <div className={styles.dateDetails}>
                  <span>Заезд</span>
                  <strong>/ {formatBookingDate(record.check_in)}</strong>
                  <small>с {record.check_in_time.slice(0, 5)}</small>
                </div>
              </div>
              <span className={styles.dateDivider} aria-hidden="true" />
              <div className={styles.dateEvent}>
                <Image src="/assets/bookings/details/calendar.svg" alt="" width={16} height={16} />
                <div className={styles.dateDetails}>
                  <span>Выезд</span>
                  <strong>/ {formatBookingDate(record.check_out)}</strong>
                  <small>до {record.check_out_time.slice(0, 5)}</small>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.helpSection} aria-label="Информация для заселения">
          <div className={styles.helpRow}>
            <span className={styles.helpContent}>
              <Image src="/assets/bookings/details/location-marker.svg" alt="" width={24} height={24} />
              <span className={styles.helpText}><strong>Как найти вход?</strong><small>Фото входа и ориентиры</small></span>
            </span>
            <Image className={styles.helpArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
          </div>
          <div className={styles.helpRow}>
            <span className={styles.helpContent}>
              <Image src="/assets/bookings/details/clipboard.svg" alt="" width={24} height={24} />
              <span className={styles.helpText}><strong>Как заселиться?</strong><small>Пошаговая инструкция</small></span>
            </span>
            <Image className={styles.helpArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
          </div>
        </section>

        <section className={styles.hotelInfo} aria-labelledby="hotel-info-heading">
          <h2 id="hotel-info-heading">О бронировании</h2>
          <div className={styles.infoRows}>
            {infoRows.map((row, index) => (
              <div className={`${styles.infoRow} ${index === 0 ? styles.infoRowFirst : index === infoRows.length - 1 ? styles.infoRowLast : styles.infoRowMiddle}`} key={row.label}>
                <span>{row.label}</span>
                <strong>{row.value}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.contacts} aria-labelledby="contacts-heading">
          <h2 className={styles.contactHeading} id="contacts-heading">Связаться с отелем</h2>
          <div className={styles.contactActions}>
            <ContactLink kind="call" label="Позвонить" href={hotel.contact_phone ? `tel:${hotel.contact_phone}` : undefined} />
            <ContactLink kind="chat" label="Написать" href={hotel.contact_phone ? `sms:${hotel.contact_phone}` : undefined} />
            <ContactLink kind="email" label="Email" href={hotel.contact_email ? `mailto:${hotel.contact_email}` : undefined} />
          </div>
        </section>

      </div>
    </main>
  );
}

function ContactLink({ kind, label, href }: { kind: "call" | "chat" | "email"; label: string; href?: string }) {
  const icon = `/assets/bookings/details/${kind}.svg`;
  if (!href) return <span className={styles.contactAction} aria-disabled="true"><Image src={icon} alt="" width={16} height={16} /><span>{label}</span></span>;
  return <a className={styles.contactAction} href={href}><Image src={icon} alt="" width={16} height={16} /><span>{label}</span></a>;
}
