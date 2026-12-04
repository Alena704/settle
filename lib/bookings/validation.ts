export const bookingStatuses = ["confirmed", "checked_in", "completed", "cancelled"] as const;
export type BookingStatusValue = (typeof bookingStatuses)[number];

export type BookingInput = {
  guest_id: string;
  hotel_id: string;
  external_source: string;
  external_booking_id: string;
  check_in: string;
  check_out: string;
  status: BookingStatusValue;
  room_type: string;
  room_number: string | null;
  floor: number | null;
  guest_count: number;
  total_amount: number;
  paid_amount: number;
  currency: string;
  payment_due_date: string | null;
};

export type ValidationResult =
  | { ok: true; value: BookingInput }
  | { ok: false; error: string };

const MAX_AMOUNT = 9_999_999_999.99;

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function validDate(input: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return false;
  const date = new Date(`${input}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === input;
}

function parseMoneyAmount(input: string): number | null {
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(input)) return null;
  const amount = Number(input);
  return Number.isFinite(amount) ? amount : null;
}

export function validateBookingForm(form: FormData): ValidationResult {
  const guest_id = value(form, "guest_id");
  const hotel_id = value(form, "hotel_id");
  const external_source = value(form, "external_source");
  const external_booking_id = value(form, "external_booking_id");
  const check_in = value(form, "check_in");
  const check_out = value(form, "check_out");
  const status = value(form, "status");
  const room_type = value(form, "room_type");
  const room_number = value(form, "room_number");
  const floorValue = value(form, "floor");
  const guestCountValue = value(form, "guest_count");
  const totalValue = value(form, "total_amount");
  const paidValue = value(form, "paid_amount");
  const currency = value(form, "currency").toUpperCase();
  const dueDateValue = value(form, "payment_due_date");

  if ([guest_id, hotel_id, external_source, external_booking_id, check_in, check_out, room_type].some((item) => !item)) {
    return { ok: false, error: "Заполните все обязательные поля." };
  }
  if (!validDate(check_in) || !validDate(check_out) || check_out <= check_in) {
    return { ok: false, error: "Дата выезда должна быть позже даты заезда." };
  }
  if (!bookingStatuses.includes(status as BookingStatusValue)) {
    return { ok: false, error: "Выберите допустимый статус бронирования." };
  }

  const guest_count = Number(guestCountValue);
  const total_amount = parseMoneyAmount(totalValue);
  const paid_amount = parseMoneyAmount(paidValue);
  const floor = floorValue === "" ? null : Number(floorValue);
  if (!Number.isInteger(guest_count) || guest_count < 1 || guest_count > 12) {
    return { ok: false, error: "Количество гостей должно быть от 1 до 12." };
  }
  if (total_amount === null || paid_amount === null || total_amount <= 0 || paid_amount < 0 || total_amount > MAX_AMOUNT || paid_amount > MAX_AMOUNT || paid_amount > total_amount) {
    return { ok: false, error: "Проверьте стоимость и оплаченную сумму." };
  }
  if (floor !== null && (!Number.isInteger(floor) || floor < -20 || floor > 300)) {
    return { ok: false, error: "Укажите корректный этаж." };
  }
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "Укажите код валюты из трёх букв." };
  if (dueDateValue && !validDate(dueDateValue)) return { ok: false, error: "Проверьте срок оплаты." };

  return {
    ok: true,
    value: {
      guest_id,
      hotel_id,
      external_source,
      external_booking_id,
      check_in,
      check_out,
      status: status as BookingStatusValue,
      room_type,
      room_number: room_number || null,
      floor,
      guest_count,
      total_amount,
      paid_amount,
      currency,
      payment_due_date: dueDateValue || null,
    },
  };
}
