export function getHotelEntryHref(bookingId: string) {
  return `/bookings/${encodeURIComponent(bookingId)}/entry`;
}

export function getRoomSearchHref(bookingId: string) {
  return `/bookings/${encodeURIComponent(bookingId)}/room`;
}

export function getRoomOpenHref(bookingId: string) {
  return `${getRoomSearchHref(bookingId)}/open`;
}
