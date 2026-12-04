import { describe, expect, it } from "vitest";
import { getHotelPhotoFallback } from "@/lib/bookings/photos";

describe("hotel photo fallbacks", () => {
  it.each([
    ["hotel-severny-demo", "/assets/bookings/severny-original.png"],
    ["river-apart-hotel-demo", "/assets/bookings/river-original.png"],
    ["blue-ocean-hotel-demo", "/assets/bookings/blue-ocean-original.png"],
    ["city-hotel-demo", "/assets/bookings/city-hotel-original.png"],
  ])("uses the matching local photo for %s", (slug, photo) => {
    expect(getHotelPhotoFallback(slug)).toBe(photo);
  });

  it("uses the primary hotel photo when the hotel slug is missing or unknown", () => {
    expect(getHotelPhotoFallback(null)).toBe("/assets/bookings/severny-original.png");
    expect(getHotelPhotoFallback("unknown-hotel")).toBe("/assets/bookings/severny-original.png");
  });
});
