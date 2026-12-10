import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CornerMarks } from "@/components/bookings/corner-marks";
import { Button } from "@/components/ui/button";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import { getRoomSearchHref } from "@/lib/bookings/routes";
import styles from "./entry.module.css";

const ENTRY_INSTRUCTIONS = "Подойдите к главному входу и откройте дверь с помощью приложения. Дверь оборудована электронным замком. Нажмите кнопку ниже, чтобы открыть вход.";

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

export default async function HotelEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id });
  if (error) {
    return (
      <main className={styles.page}>
        <StatusBar />
        <div className={styles.errorLayout}>
          <Link className={styles.backLink} href={`/bookings/${id}/entrance`} aria-label="Вернуться к поиску входа">
            <Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} />
          </Link>
          <p className={styles.error} role="alert">{error}</p>
        </div>
      </main>
    );
  }

  const booking = bookings[0];
  if (!booking?.hotel) notFound();
  const { hotel } = booking;

  return (
    <main className={styles.page}>
      <StatusBar />
      <div className={styles.layout}>
        <div className={styles.topContent}>
          <header className={styles.header}>
            <Link className={styles.backLink} href={`/bookings/${id}/entrance`} aria-label="Вернуться к поиску входа">
              <Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} />
            </Link>
            <h1>Вход в отель</h1>
          </header>

          <div className={styles.content}>
            <nav className={styles.steps} aria-label="Шаги самостоятельного заселения">
              {[1, 2, 3, 4, 5].map((step) => (
                <span className={step === 2 ? styles.activeStep : styles.step} aria-current={step === 2 ? "step" : undefined} key={step}>{step}</span>
              ))}
            </nav>

            <div className={styles.mainContent}>
              <div className={styles.illustrationAndInstructions}>
                <section className={styles.illustrationFrame} aria-label={`Вход в отель ${hotel.name}`}>
                  <CornerMarks
                    classNames={{
                      topLeft: `${styles.corner} ${styles.cornerTopLeft}`,
                      topRight: `${styles.corner} ${styles.cornerTopRight}`,
                      bottomLeft: `${styles.corner} ${styles.cornerBottomLeft}`,
                      bottomRight: `${styles.corner} ${styles.cornerBottomRight}`,
                    }}
                  />
                  <Image
                    className={styles.illustration}
                    src="/assets/bookings/hotel-entry/door-illustration.png"
                    alt="Иллюстрация входной двери с электронным замком"
                    width={1532}
                    height={1027}
                    priority
                    unoptimized
                  />
                </section>

                <p className={styles.instructions}>{ENTRY_INSTRUCTIONS}</p>
              </div>

              {hotel.contact_phone ? (
                <a className={styles.helpLink} href={`tel:${hotel.contact_phone}`}>
                  <Image src="/assets/bookings/hotel-entry/help-wifi.svg" alt="" width={24} height={24} />
                  <span className={styles.helpText}>
                    <strong>Дверь не открывается?</strong>
                    <small>Повторите или свяжитесь с отелем</small>
                  </span>
                  <Image className={styles.helpArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
                </a>
              ) : (
                <div className={styles.helpLink} aria-label="Помощь с открытием двери">
                  <Image src="/assets/bookings/hotel-entry/help-wifi.svg" alt="" width={24} height={24} />
                  <span className={styles.helpText}>
                    <strong>Дверь не открывается?</strong>
                    <small>Повторите или свяжитесь с отелем</small>
                  </span>
                  <Image className={styles.helpArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
                </div>
              )}
            </div>
          </div>
        </div>

        <Button asChild className={styles.openButton}>
          <Link href={getRoomSearchHref(id)} aria-label="Открыть вход">
            <Image src="/assets/bookings/hotel-entry/door-key.svg" alt="" width={24} height={24} />
            <span>Открыть вход</span>
          </Link>
        </Button>
      </div>
    </main>
  );
}
