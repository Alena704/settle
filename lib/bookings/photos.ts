const fallbackPhotos: Record<string, string> = {
  severny: "/assets/bookings/severny-original.png",
  "hotel-severny-demo": "/assets/bookings/severny-original.png",
  river: "/assets/bookings/river-original.png",
  "river-apart-hotel-demo": "/assets/bookings/river-original.png",
  "blue-ocean": "/assets/bookings/blue-ocean-original.png",
  "blue-ocean-hotel-demo": "/assets/bookings/blue-ocean-original.png",
  "city-hotel": "/assets/bookings/city-hotel-original.png",
  "city-hotel-demo": "/assets/bookings/city-hotel-original.png",
};

export function getHotelPhotoFallback(slug: string | null | undefined): string {
  return (slug && fallbackPhotos[slug]) || fallbackPhotos.severny;
}
