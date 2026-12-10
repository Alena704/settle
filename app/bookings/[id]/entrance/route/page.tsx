import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { HotelRouteMap } from "@/components/bookings/hotel-route-map";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import styles from "./route.module.css";

export default async function HotelRoutePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ testMode?: string }>;
}) {
  const [{ id }, query, { user, role }] = await Promise.all([params, searchParams, requireUser()]);
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id });
  if (error) {
    return (
      <main className={styles.page}>
        <Link className={styles.back} href={`/bookings/${id}/entrance`} aria-label="Вернуться к поиску входа">
          <Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} />
        </Link>
        <p className={styles.pageError} role="alert">{error}</p>
      </main>
    );
  }

  const booking = bookings[0];
  if (!booking?.hotel) notFound();
  const destination = [booking.hotel.city, booking.hotel.address].filter(Boolean).join(", ");

  return (
    <main className={styles.page}>
      <HotelRouteMap
        bookingId={id}
        hotelName={booking.hotel.name}
        destination={destination}
        destinationCoordinates={booking.hotel.latitude !== null && booking.hotel.longitude !== null
          ? [booking.hotel.latitude, booking.hotel.longitude]
          : null}
        testMode={process.env.NODE_ENV !== "production" && query.testMode === "1"}
        backHref={`/bookings/${id}/entrance`}
      />
    </main>
  );
}
