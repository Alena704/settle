export function getHotelEntryHref(bookingId: string) {
  return `/bookings/${encodeURIComponent(bookingId)}/entry`;
}
