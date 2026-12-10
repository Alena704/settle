import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CornerMarks } from "@/components/bookings/corner-marks";
import { Button } from "@/components/ui/button";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import { getEntranceGuideDemoData } from "@/lib/bookings/entrance-guide-demo-data";
import { getHotelEntryHref } from "@/lib/bookings/routes";
import styles from "./entrance.module.css";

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

export default async function EntranceDirectionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id, includeGallery: true });
  if (error) {
    return <main className={styles.page}><Link className={styles.backLink} href={`/bookings/${id}`} aria-label="Вернуться к бронированию"><Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} /></Link><p className={styles.error} role="alert">{error}</p></main>;
  }
  const booking = bookings[0];
  if (!booking?.hotel) notFound();

  const { hotel } = booking;
  const guide = getEntranceGuideDemoData(hotel.slug);

  return (
    <main className={styles.page}>
      <StatusBar />
      <div className={styles.layout}>
        <header className={styles.header}>
          <Link className={styles.backLink} href={`/bookings/${id}`} aria-label="Вернуться к деталям бронирования">
            <Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} />
          </Link>
          <h1>Как найти вход</h1>
        </header>

        <div className={styles.content}>
          <nav className={styles.steps} aria-label="Шаги поиска входа">
            {[1, 2, 3, 4, 5].map((step) => (
              <span className={step === 1 ? styles.activeStep : styles.step} aria-current={step === 1 ? "step" : undefined} key={step}>{step}</span>
            ))}
          </nav>

          <section className={styles.entranceFrame} aria-labelledby="entrance-title">
            <CornerMarks
              classNames={{
                topLeft: `${styles.corner} ${styles.cornerTopLeft}`,
                topRight: `${styles.corner} ${styles.cornerTopRight}`,
                bottomLeft: `${styles.corner} ${styles.cornerBottomLeft}`,
                bottomRight: `${styles.corner} ${styles.cornerBottomRight}`,
              }}
            />
            <div className={styles.entranceCard}>
              <div className={styles.entranceDetails}>
                <h2 id="entrance-title">Вход в отель</h2>
                <p>{hotel.city}, {hotel.address}</p>
              </div>
              {guide ? (
                <Image className={styles.entrancePhoto} src={guide.photo} alt={`Вход в отель ${hotel.name}`} width={150} height={175} unoptimized />
              ) : (
                <div className={styles.photoMissing} role="img" aria-label={`Фотография входа отеля ${hotel.name} не добавлена`} />
              )}
              <p className={styles.instructionMissing}>{guide?.instruction ?? "Информация о входе для этого отеля пока не добавлена."}</p>
            </div>
          </section>

          <section className={styles.landmarks} aria-labelledby="landmarks-title">
            <h2 id="landmarks-title">Ориентиры</h2>
            {guide?.landmarks.length ? (
              <div className={styles.landmarkList}>
                {guide.landmarks.map((landmark, index) => (
                  <article className={styles.landmarkCard} key={`${landmark.photo}-${index}`}>
                    <div className={styles.landmarkContent}>
                      <div className={styles.landmarkDetails}>
                        <h3>{landmark.title}</h3>
                        <p>{hotel.city}</p>
                      </div>
                      <div className={styles.landmarkImage}>
                        <div className={styles.landmarkImageViewport}>
                          <Image
                            className={`${styles.landmarkPhoto} ${landmark.imageCrop ? styles.landmarkPhotoCropped : landmark.imagePosition === "bottom" ? styles.landmarkPhotoBottom : ""}`}
                            style={landmark.imageCrop ? {
                              "--crop-width": `${(100 / landmark.imageCrop.width).toFixed(4)}%`,
                              "--crop-height": `${(100 / landmark.imageCrop.height).toFixed(4)}%`,
                              "--crop-left": `${(-100 * landmark.imageCrop.x / landmark.imageCrop.width).toFixed(4)}%`,
                              "--crop-top": `${(-100 * landmark.imageCrop.y / landmark.imageCrop.height).toFixed(4)}%`,
                            } as CSSProperties : undefined}
                            src={landmark.photo}
                            alt={landmark.title}
                            width={115}
                            height={130}
                            unoptimized
                          />
                        </div>
                      </div>
                    </div>
                    <span className={styles.landmarkIndex}>/ {index + 1}</span>
                  </article>
                ))}
              </div>
            ) : (
              <p className={styles.landmarksMissing}>Дополнительные фотографии и ориентиры для этого отеля пока не добавлены.</p>
            )}
          </section>

          <a className={styles.helpLink} href={hotel.contact_phone ? `tel:${hotel.contact_phone}` : undefined} aria-disabled={!hotel.contact_phone}>
            <Image src="/assets/bookings/entrance/attention.svg" alt="" width={24} height={24} />
            <span><strong>Не можете найти вход?</strong><small>{hotel.contact_phone ? "Позвоните в отель — подскажем дорогу" : "Контактный номер отеля не указан"}</small></span>
            <Image className={styles.helpArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
          </a>
        </div>
      </div>

      <div className={styles.actions}>
        <Button asChild variant="outline" className={styles.routeAction}>
          <Link href={`/bookings/${id}/entrance/route`} aria-label={`Построить маршрут до ${hotel.name}`}>
            <Image src="/assets/bookings/entrance/route-arrow.svg" alt="" width={24} height={24} />
            <span>Построить маршрут</span>
          </Link>
        </Button>
        <Button asChild variant="ghost" className={styles.arrivalAction}>
          <Link href={getHotelEntryHref(id)} aria-label="Я у входа">
            <Image src="/assets/bookings/entrance/arrival-arrow.svg" alt="" width={24} height={24} />
            <span>Я у входа</span>
          </Link>
        </Button>
      </div>
    </main>
  );
}
