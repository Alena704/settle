export function getHotelEntryHref(bookingId: string) {
  return `/bookings/${encodeURIComponent(bookingId)}/entry`;
}

export function getRoomSearchHref(bookingId: string) {
  return `/bookings/${encodeURIComponent(bookingId)}/room`;
}

export function getRoomArHref(bookingId: string) {
  return `${getRoomSearchHref(bookingId)}/ar`;
}

export function getRoomOpenHref(bookingId: string) {
  return `${getRoomSearchHref(bookingId)}/open`;
}

export function getCheckInHref(bookingId: string) {
  return `/bookings/${encodeURIComponent(bookingId)}/check-in`;
}

export function getWifiHref(bookingId: string) {
  return `/bookings/${encodeURIComponent(bookingId)}/wifi`;
}
