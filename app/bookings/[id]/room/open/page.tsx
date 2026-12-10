import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { CornerMarks } from "@/components/bookings/corner-marks";
import { Button } from "@/components/ui/button";
import { RoomFlowHeader, RoomFlowSteps, RoomFlowStatusBar, RoomHelpLink, RoomInfoCard } from "@/components/bookings/room-flow-components";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import { getRoomSearchHref } from "@/lib/bookings/routes";
import styles from "./room-open.module.css";

const OPENING_DESCRIPTION = "Подойдите к двери вашего номера и откройте её с помощью приложения. Дверь оборудована электронным замком. Нажмите кнопку ниже, чтобы открыть дверь номера.";

export default async function RoomOpenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id });
  if (error) return <main className={styles.page}><RoomFlowStatusBar /><p className={styles.error} role="alert">{error}</p></main>;
  const booking = bookings[0];
  if (!booking?.hotel) notFound();

  return (
    <main className={styles.page}>
      <RoomFlowStatusBar />
      <div className={styles.layout}>
        <div className={styles.topContent}>
          <RoomFlowHeader title="Открытие номера" backHref={getRoomSearchHref(id)} backLabel="Вернуться к поиску номера" />
          <div className={styles.content}>
            <RoomFlowSteps activeStep={4} />
            <div className={styles.instructions}>
              <div className={styles.illustrationFrame}>
                <Image className={styles.doorIllustration} src="/assets/bookings/hotel-entry/door-illustration.png" alt="Дверь номера с электронным замком" width={1532} height={1027} priority unoptimized />
                <CornerMarks classNames={{
                  topLeft: `${styles.corner} ${styles.cornerTopLeft}`,
                  topRight: `${styles.corner} ${styles.cornerTopRight}`,
                  bottomLeft: `${styles.corner} ${styles.cornerBottomLeft}`,
                  bottomRight: `${styles.corner} ${styles.cornerBottomRight}`,
                }} />
              </div>
              <RoomInfoCard record={booking.record} opening />
              <p className={styles.description}>{OPENING_DESCRIPTION}</p>
            </div>
            <RoomHelpLink phone={booking.hotel.contact_phone} />
          </div>
        </div>
      </div>
      <div className={styles.actions}>
        <Button className={styles.openButton} type="button" disabled>
          <Image src="/assets/bookings/room/open-key.svg" alt="" width={24} height={24} />
          <span>Открыть дверь</span>
        </Button>
      </div>
    </main>
  );
}
