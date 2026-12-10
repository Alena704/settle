import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CornerMarks } from "@/components/bookings/corner-marks";
import { Button } from "@/components/ui/button";
import { RoomFlowHeader, RoomFlowStatusBar, RoomFlowSteps } from "@/components/bookings/room-flow-components";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import { getCheckInHref, getRoomOpenHref, getWifiHref } from "@/lib/bookings/routes";
import styles from "./check-in.module.css";

export default async function CheckInPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id });
  if (error) return <main className={styles.page}><RoomFlowStatusBar /><p className={styles.error} role="alert">{error}</p></main>;
  const booking = bookings[0];
  if (!booking?.hotel) notFound();
  if (booking.record.status !== "checked_in") redirect(getRoomOpenHref(id));

  const hotel = booking.hotel;

  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <div className={styles.topContent}>
          <RoomFlowStatusBar />
          <div className={styles.screenContent}>
            <RoomFlowHeader title="Вы заселились" backHref={getRoomOpenHref(id)} backLabel="Вернуться к открытию номера" />
            <div className={styles.checkInContent}>
              <RoomFlowSteps activeStep={5} />
              <section className={styles.confirmation} aria-label="Подтверждение заселения">
                <div className={styles.illustrationFrame}>
                  <Image
                    className={styles.illustration}
                    src="/assets/bookings/hotel-entry/check-in-illustration.png"
                    alt="Открытая дверь и кровать в номере"
                    width={1532}
                    height={1027}
                    priority
                    unoptimized
                  />
                  <CornerMarks classNames={{
                    topLeft: `${styles.corner} ${styles.cornerTopLeft}`,
                    topRight: `${styles.corner} ${styles.cornerTopRight}`,
                    bottomLeft: `${styles.corner} ${styles.cornerBottomLeft}`,
                    bottomRight: `${styles.corner} ${styles.cornerBottomRight}`,
                  }} />
                </div>
                <p className={styles.description}>Дверь открыта. Приятного отдыха!</p>
              </section>

              <section className={styles.helpSection}>
                <h2>Все необходимое под рукой</h2>
                <Link className={styles.wifiLink} href={getWifiHref(id)}>
                  <Image className={styles.wifiIcon} src="/assets/bookings/hotel-entry/help-wifi.svg" alt="" width={24} height={24} />
                  <span className={styles.wifiCopy}>
                    <strong>Как подключиться к Wi-Fi?</strong>
                    <small>Название сети и пароль</small>
                  </span>
                  <Image className={styles.arrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
                </Link>
              </section>

              <section className={styles.contactSection} aria-label={`Контакты отеля ${hotel.name}`}>
                <h2>Связаться с отелем</h2>
                <div className={styles.contactMethods}>
                  <a className={styles.contactMethod} href={hotel.contact_phone ? `tel:${hotel.contact_phone}` : undefined} aria-disabled={!hotel.contact_phone || undefined}>
                    <Image src="/assets/bookings/details/call.svg" alt="" width={16} height={16} />
                    <span>Позвонить</span>
                  </a>
                  <a className={styles.contactMethod} href={hotel.contact_phone ? `sms:${hotel.contact_phone}` : undefined} aria-disabled={!hotel.contact_phone || undefined}>
                    <Image src="/assets/bookings/details/chat.svg" alt="" width={16} height={16} />
                    <span>Написать</span>
                  </a>
                  <a className={styles.contactMethod} href={hotel.contact_email ? `mailto:${hotel.contact_email}` : undefined} aria-disabled={!hotel.contact_email || undefined}>
                    <Image src="/assets/bookings/details/email.svg" alt="" width={16} height={16} />
                    <span>Email</span>
                  </a>
                </div>
              </section>
            </div>
          </div>
        </div>

        <Button asChild className={styles.homeButton}>
          <Link href="/bookings" aria-label="Перейти на главную">
            <Image src="/assets/bookings/details/arrow-right.svg" alt="" width={24} height={24} />
            <span>Перейти на главную</span>
          </Link>
        </Button>
      </div>
    </main>
  );
}
