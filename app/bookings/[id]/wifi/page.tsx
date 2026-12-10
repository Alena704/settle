import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { CornerMarks } from "@/components/bookings/corner-marks";
import { RoomFlowHeader, RoomFlowStatusBar } from "@/components/bookings/room-flow-components";
import { WifiCopyField } from "@/components/bookings/wifi-copy-field";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import { getCheckInHref } from "@/lib/bookings/routes";
import styles from "./wifi.module.css";

type BookingWifi = { network_name: string | null; network_password: string | null };

export default async function BookingWifiPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role, supabase } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id });
  if (error) return <main className={styles.page}><RoomFlowStatusBar /><p className={styles.error} role="alert">{error}</p></main>;
  const booking = bookings[0];
  if (!booking?.hotel) notFound();

  // Credentials are exposed only by the owner- and checked-in-scoped RPC.
  const { data: wifiRows, error: wifiError } = await supabase.rpc("get_booking_wifi", { p_booking_id: id });
  const wifi = !wifiError && Array.isArray(wifiRows) ? (wifiRows[0] as BookingWifi | undefined) : undefined;
  const networkName = wifi?.network_name ?? "";
  const networkPassword = wifi?.network_password ?? "";
  const hasCredentials = Boolean(networkName && networkPassword);
  const credentialsMessage = wifiError
    ? "Не удалось загрузить данные Wi-Fi. Попробуйте позже."
    : "Данные Wi-Fi будут доступны после завершения заселения.";

  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <RoomFlowStatusBar />
        <RoomFlowHeader title="Wi-Fi" backHref={getCheckInHref(id)} backLabel="Вернуться к заселению" />

        <section className={styles.intro}>
          <div className={styles.illustrationFrame}>
            <Image
              className={styles.illustration}
              src="/assets/bookings/hotel-entry/wifi-illustration.png"
              alt="Кровать и прикроватная тумба с символом Wi-Fi"
              width={1536}
              height={1024}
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
          <p>Подключитесь к Wi-Fi, чтобы пользоваться интернетом во время проживания.</p>
        </section>

        <section className={styles.credentials} aria-label="Данные сети Wi-Fi">
          <WifiCopyField label="Название сети" value={networkName || "—"} copyLabel="Скопировать название сети" disabled={!hasCredentials} />
          <WifiCopyField label="Пароль" value={networkPassword || "—"} copyLabel="Скопировать пароль Wi-Fi" disabled={!hasCredentials} />
          {!hasCredentials && <p className={styles.unavailable} role="status">{credentialsMessage}</p>}
        </section>

        <section className={styles.helpCard} aria-label="Помощь с подключением">
          <Image className={styles.attention} src="/assets/bookings/entrance/attention.svg" alt="" width={24} height={24} unoptimized />
          <span className={styles.helpText}>
            <strong>Не получается подключиться?</strong>
            <small>Повторите попытку или свяжитесь с отелем</small>
          </span>
          <Image className={styles.arrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
        </section>
      </div>
    </main>
  );
}
