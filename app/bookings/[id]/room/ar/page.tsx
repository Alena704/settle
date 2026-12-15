import { notFound, redirect } from "next/navigation";
import { RoomArNavigation } from "@/components/bookings/room-ar-navigation";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import { getRoomNavigationSteps } from "@/lib/bookings/room-navigation";
import { getRoomWayfindingDemo } from "@/lib/bookings/room-guide-demo-data";
import { getRoomSearchHref } from "@/lib/bookings/routes";
import styles from "./ar.module.css";

export default async function RoomArPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect(`/admin/bookings/${id}`);

  const { bookings, error } = await fetchBookingViews({ guestId: user.id, bookingId: id });
  if (error) return <main className={styles.errorPage}><p role="alert">{error}</p></main>;

  const booking = bookings[0];
  if (!booking?.hotel) notFound();

  const wayfinding = getRoomWayfindingDemo(
    booking.hotel.slug,
    booking.record.floor,
    booking.record.room_number,
  );

  return (
    <RoomArNavigation
      backHref={getRoomSearchHref(id)}
      bookingId={id}
      roomNumber={booking.record.room_number}
      steps={wayfinding ? getRoomNavigationSteps(wayfinding) : []}
    />
  );
}
