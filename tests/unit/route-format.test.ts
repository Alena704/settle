import { describe, expect, it } from "vitest";
import { formatRouteDuration, formatRouteInstruction } from "@/lib/bookings/route-format";

describe("formatRouteInstruction", () => {
  it("does not repeat a street already included in the instruction", () => {
    expect(formatRouteInstruction("Тбилисская улица", "Тбилисская улица")).toBe("Тбилисская улица");
  });

  it("detects a street name in a different grammatical form", () => {
    expect(formatRouteInstruction("Поверните на Тбилисскую улицу", "Тбилисская улица")).toBe("Поверните на Тбилисскую улицу");
  });

  it("adds the street when the instruction does not mention it", () => {
    expect(formatRouteInstruction("Поверните направо", "Тбилисская улица")).toBe("Поверните направо · Тбилисская улица");
  });
});

describe("formatRouteDuration", () => {
  it("formats a short walking route in minutes", () => {
    expect(formatRouteDuration(8 * 60)).toBe("8 мин");
  });

  it("formats longer journeys in days, hours, and minutes", () => {
    expect(formatRouteDuration(27 * 60 * 60 + 12 * 60)).toBe("1 д 3 ч 12 мин");
  });

  it("omits zero units for a whole number of days", () => {
    expect(formatRouteDuration(2 * 24 * 60 * 60)).toBe("2 д");
  });
});
