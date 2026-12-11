import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CornerMarks } from "@/components/bookings/corner-marks";
import BookingPhotoGallery from "@/components/bookings/booking-photo-gallery";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import { getRoomSearchHref, getWifiHref } from "@/lib/bookings/routes";
import type { BookingRecord } from "@/lib/bookings/data";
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
  if (booking.status === "checked_in") return "Вы заселены";
  if (displayStatus === "current") return "Можно заселяться";
  if (booking.status === "completed") return "Завершено";
  if (booking.status === "cancelled") return "Отменено";
  return "Подтверждено";
}

function daysUntilCheckIn(value: string) {
  const checkIn = Date.parse(`${value}T00:00:00Z`);
  const today = Date.parse(`${new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Moscow" })}T00:00:00Z`);
  return Math.max(0, Math.ceil((checkIn - today) / 86_400_000));
}

function daysLabel(value: number) {
  const lastTwoDigits = value % 100;
  const lastDigit = value % 10;
  const noun = lastTwoDigits >= 11 && lastTwoDigits <= 14
    ? "дней"
    : lastDigit === 1
      ? "день"
      : lastDigit >= 2 && lastDigit <= 4
        ? "дня"
        : "дней";
  return `До заезда ${value} ${noun}`;
}

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function PaymentSummary({ record, receiptUrl }: { record: BookingRecord; receiptUrl: string | null }) {
  const isPaid = record.payment_status === "paid";
  const remainingAmount = Number(record.remaining_amount);
  const paymentLabel = isPaid
    ? "Оплачено полностью"
    : record.payment_status === "partially_paid"
      ? "Оплачено частично"
      : "Не оплачено";
  const total = formatMoney(Number(record.total_amount), record.currency);
  const paid = formatMoney(Number(record.paid_amount), record.currency);
  const remaining = formatMoney(remainingAmount, record.currency);
  const paymentHeader = (
    <header className={styles.paymentHeader}>
      <h2>Оплата</h2>
      <span className={`${styles.paymentBadge} ${isPaid ? styles.paymentBadgePaid : styles.paymentBadgeOutstanding}`}>
        / {paymentLabel}
      </span>
    </header>
  );
  const paymentRows = (
    <div className={styles.paymentRows}>
      <div className={`${styles.paymentRow} ${styles.paymentRowTotal}`}>
        <span>Общая стоимость</span><strong>{total}</strong>
      </div>
      <div className={`${styles.paymentRow} ${isPaid ? styles.paymentRowPaidFull : styles.paymentRowPaid}`}>
        <span>Оплачено</span><strong>{paid}</strong>
      </div>
      {!isPaid && remainingAmount > 0 && (
        <div className={`${styles.paymentRow} ${styles.paymentRowBalance}`}>
          <span>Осталось оплатить</span><strong>{remaining}</strong>
        </div>
      )}
    </div>
  );
  const receiptAction = receiptUrl ? (
    <a className={styles.receiptAction} href={receiptUrl} download>
      <Image src="/assets/bookings/details/receipt-check.svg" alt="" width={24} height={24} />
      <span className={styles.receiptText}><strong>Квитанция об оплате</strong><small>Скачать PDF</small></span>
      <Image className={styles.receiptArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
    </a>
  ) : (
    <div className={styles.receiptAction} aria-disabled="true">
      <Image src="/assets/bookings/details/receipt-check.svg" alt="" width={24} height={24} />
      <span className={styles.receiptText}><strong>Квитанция об оплате</strong><small>Скачать PDF</small></span>
      <Image className={styles.receiptArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
    </div>
  );

  return (
    <section className={`${styles.paymentSection} ${isPaid ? styles.paymentSectionPaid : styles.paymentSectionOutstanding}`} aria-label="Оплата">
      {isPaid ? (
        <>
          {paymentHeader}
          <div className={styles.paymentBodyPaid}>
            {paymentRows}
            {receiptAction}
          </div>
        </>
      ) : (
        <>
          <div className={styles.paymentFrameOutstanding}>
            {paymentHeader}
            <div className={styles.paymentBodyOutstanding}>
              {paymentRows}
              {record.payment_due_date && (
                <p>Необходимо оплатить до {formatBookingDate(record.payment_due_date)}</p>
              )}
            </div>
          </div>
          <span className={styles.payButton} aria-disabled="true">
            <Image src="/assets/bookings/details/payment-arrow.svg" alt="" width={24} height={24} />
            <strong>Оплатить</strong>
          </span>
        </>
      )}
    </section>
  );
}

function HelpLinks({ bookingId, entranceEnabled }: { bookingId: string; entranceEnabled: boolean }) {
  const entranceRow = (
    <>
      <span className={styles.helpContent}>
        <Image src="/assets/bookings/details/location-marker.svg" alt="" width={24} height={24} />
        <span className={styles.helpText}><strong>Как найти вход?</strong><small>Фото входа и ориентиры</small></span>
      </span>
      <Image className={styles.helpArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
    </>
  );

  return (
    <div className={styles.helpSection}>
      {entranceEnabled ? (
        <Link className={styles.helpRow} href={`/bookings/${bookingId}/entrance`}>{entranceRow}</Link>
      ) : (
        <div className={styles.helpRow}>{entranceRow}</div>
      )}
      <Link className={styles.helpRow} href={getRoomSearchHref(bookingId)}>
        <span className={styles.helpContent}>
          <Image src="/assets/bookings/details/clipboard.svg" alt="" width={24} height={24} />
          <span className={styles.helpText}><strong>Как заселиться?</strong><small>Пошаговая инструкция</small></span>
        </span>
        <Image className={styles.helpArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
      </Link>
    </div>
  );
}

export default async function BookingDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id, includeGallery: true });
  if (error) return <main className={styles.page}><Link className={styles.back} href="/bookings"><Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} /><span>К бронированиям</span></Link><p className={styles.error} role="alert">{error}</p></main>;
  const booking = bookings[0];
  if (!booking?.hotel) notFound();

  const { record, hotel } = booking;
  const isCheckedIn = record.status === "checked_in";
  const isUpcoming = booking.status === "upcoming";
  let receiptUrl: string | null = null;
  if (isUpcoming && record.payment_status === "paid" && record.receipt_path) {
    try {
      const { data } = await supabase.storage
        .from("booking-receipts")
        .createSignedUrl(record.receipt_path, 60 * 30, { download: "receipt.pdf" });
      receiptUrl = data?.signedUrl ?? null;
    } catch {
      // The visual receipt row remains available when Storage has no readable file.
    }
  }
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

      <div className={`${styles.content} ${isUpcoming ? styles.contentUpcoming : ""} ${isCheckedIn ? styles.contentCheckedIn : ""}`}>
        <section
          className={`${styles.bookingCard} ${isUpcoming ? styles.bookingCardUpcoming : ""}`}
          aria-label={`Бронирование в отеле ${hotel.name}`}
        >
          <BookingPhotoGallery photos={booking.photos} hotelName={hotel.name} fallbackPhoto={booking.photo} />
          <div className={styles.bookingDetails}>
            <div className={styles.hotelSummary}>
              <span className={isUpcoming ? styles.bookingConfirmedBadge : `${styles.statusBadge} ${isCheckedIn ? styles.bookingStatusCheckedIn : ""}`}>
                {isUpcoming ? "/ Бронирование подтверждено" : `/ ${currentStatus(record, booking.status)}`}
              </span>
              <div className={styles.hotelText}>
                <h2>{hotel.name}</h2>
                <p className={`${styles.address} ${isUpcoming ? styles.addressUpcoming : ""}`}>
                  <span>{hotel.city}, {hotel.address}</span>
                </p>
              </div>
            </div>
            <div className={styles.stayDates}>
            <CornerMarks
              classNames={{
                topLeft: `${styles.dateCorner} ${styles.dateCornerTopLeft}`,
                topRight: `${styles.dateCorner} ${styles.dateCornerTopRight}`,
                bottomLeft: `${styles.dateCorner} ${styles.dateCornerBottomLeft}`,
                bottomRight: `${styles.dateCorner} ${styles.dateCornerBottomRight}`,
              }}
            />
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
          {isUpcoming && <PaymentSummary record={record} receiptUrl={receiptUrl} />}
        </section>

        {isCheckedIn ? (
          <>
            <section className={styles.contacts} aria-labelledby="contacts-heading">
              <h2 className={styles.contactHeading} id="contacts-heading">Связаться с отелем</h2>
              <div className={styles.contactActions}>
                <ContactLink kind="call" label="Позвонить" href={hotel.contact_phone ? `tel:${hotel.contact_phone}` : undefined} />
                <ContactLink kind="chat" label="Написать" href={hotel.contact_phone ? `sms:${hotel.contact_phone}` : undefined} />
                <ContactLink kind="email" label="Email" href={hotel.contact_email ? `mailto:${hotel.contact_email}` : undefined} />
              </div>
            </section>

            <section className={styles.checkedInHelp} aria-labelledby="checked-in-help-heading">
              <h2 id="checked-in-help-heading">Все необходимое под рукой</h2>
              <Link className={styles.checkedInWifiLink} href={getWifiHref(id)}>
                <Image src="/assets/bookings/hotel-entry/help-wifi.svg" alt="" width={24} height={24} />
                <span className={styles.checkedInWifiText}>
                  <strong>Как подключиться к Wi-Fi?</strong>
                  <small>Название сети и пароль</small>
                </span>
                <Image className={styles.checkedInWifiArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
              </Link>
            </section>

            <HotelInfo rows={infoRows} />
          </>
        ) : (
          <>
            {isUpcoming ? (
              <section className={styles.bookingStatusAndHelp} aria-label="Статус бронирования и информация для заселения">
                <span className={styles.daysBadge}>/ {daysLabel(daysUntilCheckIn(record.check_in))}</span>
                <HelpLinks bookingId={id} entranceEnabled={booking.status === "current"} />
              </section>
            ) : (
              <HelpLinks bookingId={id} entranceEnabled={booking.status === "current"} />
            )}
            <HotelInfo rows={infoRows} />
            <section className={styles.contacts} aria-labelledby="contacts-heading">
              <h2 className={styles.contactHeading} id="contacts-heading">Связаться с отелем</h2>
              <div className={styles.contactActions}>
                <ContactLink kind="call" label="Позвонить" href={hotel.contact_phone ? `tel:${hotel.contact_phone}` : undefined} />
                <ContactLink kind="chat" label="Написать" href={hotel.contact_phone ? `sms:${hotel.contact_phone}` : undefined} />
                <ContactLink kind="email" label="Email" href={hotel.contact_email ? `mailto:${hotel.contact_email}` : undefined} />
              </div>
            </section>
          </>
        )}

      </div>
    </main>
  );
}

function HotelInfo({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <section className={styles.hotelInfo} aria-labelledby="hotel-info-heading">
      <h2 id="hotel-info-heading">О бронировании</h2>
      <div className={styles.infoRows}>
        {rows.map((row, index) => (
          <div className={`${styles.infoRow} ${index === 0 ? styles.infoRowFirst : index === rows.length - 1 ? styles.infoRowLast : styles.infoRowMiddle}`} key={row.label}>
            <span>{row.label}</span>
            <strong>{row.value}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function ContactLink({ kind, label, href }: { kind: "call" | "chat" | "email"; label: string; href?: string }) {
  const icon = `/assets/bookings/details/${kind}.svg`;
  if (!href) return <span className={styles.contactAction} aria-disabled="true"><Image src={icon} alt="" width={16} height={16} /><span>{label}</span></span>;
  return <a className={styles.contactAction} href={href}><Image src={icon} alt="" width={16} height={16} /><span>{label}</span></a>;
}
