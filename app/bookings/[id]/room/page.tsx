import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { RoomFlowHeader, RoomFlowSteps, RoomFlowStatusBar, RoomHelpLink, RoomInfoCard } from "@/components/bookings/room-flow-components";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import { getHotelEntryHref, getRoomArHref, getRoomOpenHref } from "@/lib/bookings/routes";
import { getRoomWayfindingDemo } from "@/lib/bookings/room-guide-demo-data";
import styles from "./room-search.module.css";

export default async function RoomSearchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id });
  if (error) return <main className={styles.page}><RoomFlowStatusBar /><p className={styles.error} role="alert">{error}</p></main>;
  const booking = bookings[0];
  if (!booking?.hotel) notFound();

  const { record, hotel } = booking;
  const wayfinding = getRoomWayfindingDemo(hotel.slug, record.floor, record.room_number);

  return (
    <main className={styles.page}>
      <RoomFlowStatusBar />
      <div className={styles.layout}>
        <div className={styles.topContent}>
          <RoomFlowHeader title="Как найти номер" backHref={getHotelEntryHref(id)} backLabel="Вернуться ко входу в отель" />
          <div className={styles.content}>
            <RoomFlowSteps activeStep={3} />
            <RoomInfoCard record={record} />

            {wayfinding && (
              <>
                <section className={styles.directions} aria-labelledby="directions-title">
                  <h2 id="directions-title">Как добраться</h2>
                  <div className={styles.directionList}>
                    {wayfinding.directions.map((direction, index) => (
                      <article className={styles.directionCard} key={direction.title}>
                        <div className={styles.directionHeader}><h3>{direction.title}</h3><span>/ {index + 1}</span></div>
                        <p>{direction.description}</p>
                      </article>
                    ))}
                  </div>
                </section>

                <section className={styles.floorGuide} aria-labelledby="floor-guide-title">
                  <div className={styles.floorCopy}>
                    <h2 id="floor-guide-title">{wayfinding.floorTitle}</h2>
                    <p>{wayfinding.floorDescription}</p>
                  </div>
                  <Image className={styles.hallwayPhoto} src={wayfinding.photo} alt={`Указатели к номеру ${record.room_number} в отеле ${hotel.name}`} width={1536} height={1024} unoptimized />
                </section>
              </>
            )}

            <RoomHelpLink phone={hotel.contact_phone} />
          </div>
        </div>
      </div>

      <div className={styles.actions}>
        {wayfinding ? (
          <Button asChild variant="outline" className={styles.arButton}>
            <Link href={getRoomArHref(id)} aria-label="Включить AR-навигацию">
              <Image src="/assets/bookings/room/ar-arrow.svg" alt="" width={24} height={24} />
              <span>Включить AR-навигацию</span>
            </Link>
          </Button>
        ) : (
          <Button type="button" variant="outline" className={styles.arButton} disabled>
            <Image src="/assets/bookings/room/ar-arrow.svg" alt="" width={24} height={24} />
            <span>Включить AR-навигацию</span>
          </Button>
        )}
        <Button asChild className={styles.confirmButton}>
          <Link href={getRoomOpenHref(id)} aria-label="Я у номера">
            <Image src="/assets/bookings/entrance/arrival-arrow.svg" alt="" width={24} height={24} />
            <span>Я у номера</span>
          </Link>
        </Button>
      </div>
    </main>
  );
}
