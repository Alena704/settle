import Image from "next/image";
import Link from "next/link";
import { CornerMarks } from "@/components/bookings/corner-marks";
import { ReopenDoorButton } from "@/components/bookings/reopen-door-button";
import type { BookingCardData } from "@/lib/bookings/demo-data";
import type { BookingRecord } from "@/lib/bookings/data";
import { formatDateRange } from "@/lib/bookings/demo-data";
import styles from "@/app/bookings/bookings.module.css";

export function CurrentBookingCard({ booking }: { booking: BookingCardData & { record?: Pick<BookingRecord, "status" | "room_number"> } }) {
  const isCheckedIn = booking.record?.status === "checked_in";
  const checkoutDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(new Date(`${booking.checkOut}T12:00:00`));

  return (
    <article className={styles.currentCard} aria-label={`Текущее бронирование: ${booking.hotelName}`}>
      <div className={styles.currentPhotoWrap}>
        <Image className={styles.currentPhoto} src={booking.photo} alt={`Фотография: ${booking.hotelName}`} fill priority sizes="350px" unoptimized />
        <div className={styles.photoShade} />
      </div>
      <CornerMarks
        color="white"
        classNames={{
          topLeft: `${styles.corner} ${styles.cornerTopLeft}`,
          topRight: `${styles.corner} ${styles.cornerTopRight}`,
          bottomLeft: `${styles.corner} ${styles.cornerBottomLeft}`,
          bottomRight: `${styles.corner} ${styles.cornerBottomRight}`,
        }}
      />
      <div className={styles.currentContent}>
        <div className={`${styles.currentSummary} ${isCheckedIn ? styles.currentSummaryCheckedIn : ""}`}>
          <span className={`${styles.stayBadge} ${isCheckedIn ? styles.stayBadgeCheckedIn : ""}`}>
            {isCheckedIn ? "/ Вы заселены" : "/ Можно заселяться"}
          </span>
          {isCheckedIn ? (
            <div className={styles.currentDetailsCheckedIn}>
              <p className={styles.currentHotelLine}>
                {booking.hotelName}{booking.record?.room_number ? ` / № ${booking.record.room_number}` : ""}
              </p>
              <p className={styles.currentCheckout}>Выезд {checkoutDate}</p>
            </div>
          ) : (
            <div className={styles.currentDetails}>
              <p className={styles.currentDates}>/ {formatDateRange(booking.checkIn, booking.checkOut)}</p>
              <div className={styles.currentHotelDetails}>
                <h2>{booking.hotelName}</h2>
                <p className={styles.currentCity}>{booking.city}</p>
              </div>
            </div>
          )}
        </div>
        {isCheckedIn ? (
          <div className={styles.currentActions}>
            <Link className={`${styles.detailsButton} ${styles.detailsButtonCheckedIn}`} href={`/bookings/${booking.id}`}>
              <Image src="/assets/bookings/arrow-right.svg" alt="" width={24} height={24} />
              <span>Подробнее</span>
            </Link>
            <ReopenDoorButton bookingId={booking.id} />
          </div>
        ) : (
          <Link className={styles.detailsButton} href={`/bookings/${booking.id}`}>
            <Image src="/assets/bookings/arrow-right.svg" alt="" width={24} height={24} />
            <span>Подробнее</span>
          </Link>
        )}
      </div>
    </article>
  );
}

export function UpcomingBookingCard({ booking }: { booking: BookingCardData }) {
  return (
    <Link
      className={styles.upcomingCard}
      href={`/bookings/${booking.id}`}
      aria-label={`Открыть бронирование в отеле ${booking.hotelName}`}
    >
      <div className={styles.upcomingContent}>
        <div className={styles.upcomingMeta}>
          <h3>{booking.hotelName}</h3>
          <p>{booking.city}</p>
        </div>
        <div className={styles.upcomingPhotoWrap}>
          <Image className={styles.upcomingPhoto} src={booking.photo} alt={`Фотография: ${booking.hotelName}`} fill sizes="115px" unoptimized />
        </div>
      </div>
      <p className={styles.upcomingDates}>/ {formatDateRange(booking.checkIn, booking.checkOut)}</p>
    </Link>
  );
}

export function PastBookingCard({ booking }: { booking: BookingCardData }) {
  return (
    <article className={styles.pastCard} aria-label={`Прошлая поездка: ${booking.hotelName}`}>
      <Image className={styles.pastPhoto} src={booking.photo} alt="" width={72} height={72} unoptimized />
      <div className={styles.pastInfo}>
        <div className={styles.pastDetails}>
          <h3>{booking.hotelName}</h3>
          <p>/ {formatDateRange(booking.checkIn, booking.checkOut)}</p>
        </div>
        <p className={styles.pastCity}>{booking.city}</p>
      </div>
    </article>
  );
}
