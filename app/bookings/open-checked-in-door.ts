"use server";

import { requireUser } from "@/lib/bookings/data";

export type ReopenDoorState = { error: string | null; success: string | null };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function moscowDateToday() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function reopenCheckedInDoorAction(
  bookingId: string,
  _previousState: ReopenDoorState,
  _formData: FormData,
): Promise<ReopenDoorState> {
  if (!UUID_PATTERN.test(bookingId)) {
    return { error: "Не удалось открыть дверь. Обновите страницу и попробуйте ещё раз.", success: null };
  }

  try {
    const { user, role, supabase } = await requireUser();
    if (!user || role !== "guest") {
      return { error: "Войдите в аккаунт гостя, чтобы открыть дверь номера.", success: null };
    }

    const { data: booking, error } = await supabase
      .from("bookings")
      .select("status,check_in,check_out")
      .eq("id", bookingId)
      .eq("guest_id", user.id)
      .maybeSingle();

    const today = moscowDateToday();
    if (error || !booking || booking.status !== "checked_in" || booking.check_in > today || booking.check_out <= today) {
      return { error: "Повторное открытие доступно во время активного проживания.", success: null };
    }

    return { error: null, success: "Дверь открыта. Приятного отдыха!" };
  } catch {
    return { error: "Не удалось открыть дверь. Проверьте подключение и повторите попытку.", success: null };
  }
}
