import { describe, expect, it } from "vitest";
import { confirmsHotelArrival, HOTEL_ARRIVAL_RADIUS_METERS, MAX_ARRIVAL_ACCURACY_METERS } from "@/lib/bookings/arrival";

const hotel: readonly [number, number] = [54.720447, 20.487606];

describe("confirmsHotelArrival", () => {
  it("confirms a location inside the arrival radius with accurate GPS", () => {
    expect(confirmsHotelArrival([hotel[0], hotel[1] + 0.00008], 8, hotel)).toBe(true);
  });

  it("does not confirm a point outside the arrival radius", () => {
    expect(confirmsHotelArrival([hotel[0], hotel[1] + 0.0004], 5, hotel)).toBe(false);
  });

  it("waits for a more accurate GPS fix", () => {
    expect(confirmsHotelArrival(hotel, MAX_ARRIVAL_ACCURACY_METERS + 1, hotel)).toBe(false);
  });

  it("never turns the manual test-mode point into an arrival", () => {
    expect(confirmsHotelArrival(hotel, 1, hotel, true)).toBe(false);
  });

  it("rejects invalid coordinates and accuracy values", () => {
    expect(confirmsHotelArrival([Number.NaN, 20], 1, hotel)).toBe(false);
    expect(confirmsHotelArrival(hotel, Number.POSITIVE_INFINITY, hotel)).toBe(false);
  });

  it("uses the approved radius", () => {
    expect(HOTEL_ARRIVAL_RADIUS_METERS).toBe(25);
  });
});
