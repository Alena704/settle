import { describe, expect, it } from "vitest";
import { validateBookingForm } from "@/lib/bookings/validation";

function validForm(): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    guest_id: "guest-id", hotel_id: "hotel-id", external_source: "Учебная демонстрация", external_booking_id: "DEMO-123",
    check_in: "2027-01-10", check_out: "2027-01-13", status: "confirmed", room_type: "Стандарт", room_number: "12",
    floor: "2", guest_count: "2", total_amount: "10000", paid_amount: "2500", currency: "RUB",
  })) form.set(key, value);
  return form;
}

describe("server-side booking validation", () => {
  it("accepts a valid booking and normalizes currency", () => {
    const form = validForm();
    form.set("currency", "rub");
    const result = validateBookingForm(form);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.currency).toBe("RUB");
  });

  it("accepts ordinary decimal currency values without floating-point false rejections", () => {
    const form = validForm();
    form.set("total_amount", "0.29");
    form.set("paid_amount", ".29");
    expect(validateBookingForm(form).ok).toBe(true);
  });

  it("rejects values with more than two decimal places and amounts above NUMERIC(12,2)'s range", () => {
    const overprecise = validForm();
    overprecise.set("paid_amount", "1.001");
    expect(validateBookingForm(overprecise).ok).toBe(false);

    const tooLarge = validForm();
    tooLarge.set("total_amount", "10000000000");
    expect(validateBookingForm(tooLarge).ok).toBe(false);
  });

  it("rejects checkout on or before check-in", () => {
    const form = validForm();
    form.set("check_out", "2027-01-10");
    expect(validateBookingForm(form)).toMatchObject({ ok: false, error: "Дата выезда должна быть позже даты заезда." });
  });

  it("rejects payment above the total and unsupported status values", () => {
    const overpaid = validForm();
    overpaid.set("paid_amount", "10000.01");
    expect(validateBookingForm(overpaid).ok).toBe(false);

    const unknownStatus = validForm();
    unknownStatus.set("status", "refunded");
    expect(validateBookingForm(unknownStatus).ok).toBe(false);
  });

  it("rejects guest counts outside the database constraint", () => {
    const form = validForm();
    form.set("guest_count", "13");
    expect(validateBookingForm(form).ok).toBe(false);
  });

  it("accepts floor boundaries and rejects values outside the database constraint", () => {
    for (const floor of ["-20", "300"]) {
      const form = validForm();
      form.set("floor", floor);
      expect(validateBookingForm(form).ok).toBe(true);
    }
    for (const floor of ["-21", "301"]) {
      const form = validForm();
      form.set("floor", floor);
      expect(validateBookingForm(form).ok).toBe(false);
    }
  });
});
