import Image from "next/image";
import Link from "next/link";
import { CornerMarks } from "@/components/bookings/corner-marks";
import type { BookingRecord } from "@/lib/bookings/data";
import styles from "./room-flow-components.module.css";

export function RoomFlowStatusBar() {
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

export function RoomFlowHeader({ title, backHref, backLabel }: { title: string; backHref: string; backLabel: string }) {
  return (
    <header className={styles.header}>
      <Link className={styles.backLink} href={backHref} aria-label={backLabel}>
        <Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} />
      </Link>
      <h1>{title}</h1>
    </header>
  );
}

export function RoomFlowSteps({ activeStep }: { activeStep: 3 | 4 | 5 }) {
  return (
    <nav className={styles.steps} aria-label="Шаги самостоятельного заселения">
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          className={step === activeStep ? styles.activeStep : styles.step}
          aria-current={step === activeStep ? "step" : undefined}
          key={step}
        >{step}</span>
      ))}
    </nav>
  );
}

export function RoomInfoCard({ record, opening = false }: { record: BookingRecord; opening?: boolean }) {
  const roomNumber = record.room_number || "—";
  const floor = record.floor;
  const floorText = floor === null ? null : `/ ${floor} этаж`;
  const searchDescription = record.room_number && floor !== null
    ? `Поднимитесь на ${floor} этаж и найдите номер ${record.room_number}`
    : record.room_number
      ? `Найдите номер ${record.room_number}.`
      : floor !== null
        ? `Поднимитесь на ${floor} этаж. Номер комнаты не указан.`
        : "Информация о номере пока не указана.";

  return (
    <section className={`${styles.roomCardFrame} ${opening ? styles.roomCardFrameOpening : ""}`} aria-label={`Информация о номере ${roomNumber}`}>
      {!opening && <CornerMarks classNames={{
        topLeft: `${styles.corner} ${styles.cornerTopLeft}`,
        topRight: `${styles.corner} ${styles.cornerTopRight}`,
        bottomLeft: `${styles.corner} ${styles.cornerBottomLeft}`,
        bottomRight: `${styles.corner} ${styles.cornerBottomRight}`,
      }} />}
      <div className={`${styles.roomCard} ${opening ? styles.roomCardOpening : ""}`}>
        <div className={styles.roomText}>
          <span className={styles.roomLabel}>Ваш номер:</span>
          <strong className={styles.roomNumber}>{roomNumber}</strong>
          {opening ? (
            <span className={styles.roomDescription}>{record.room_number ? `Вы у двери номера ${roomNumber}` : "Номер комнаты не указан"}</span>
          ) : (
            <span className={styles.roomDescription}>{searchDescription}</span>
          )}
        </div>
        {floorText && <span className={styles.floor}>{floorText}</span>}
      </div>
    </section>
  );
}

export function RoomHelpLink({ phone }: { phone: string | null }) {
  const content = (
    <>
      <Image className={styles.helpIcon} src="/assets/bookings/hotel-entry/help-wifi.svg" alt="" width={24} height={24} />
      <span className={styles.helpText}>
        <strong>Дверь не открывается?</strong>
        <small>Повторите или свяжитесь с отелем</small>
      </span>
      <Image className={styles.helpArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
    </>
  );

  return phone ? (
    <a className={styles.helpLink} href={`tel:${phone}`}>{content}</a>
  ) : (
    <div className={styles.helpLink}>{content}</div>
  );
}
