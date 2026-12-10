"use server";

import { redirect } from "next/navigation";
import { getCheckInHref } from "@/lib/bookings/routes";
import { requireUser } from "@/lib/bookings/data";

export type CheckInActionState = { error: string | null };

export async function completeCheckInAction(
  bookingId: string,
  _previousState: CheckInActionState,
  _formData: FormData,
): Promise<CheckInActionState> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId)) {
    return { error: "Не удалось подтвердить заселение. Обновите страницу и попробуйте ещё раз." };
  }

  try {
    const { user, role, supabase } = await requireUser();
    if (!user || role !== "guest") {
      return { error: "Не удалось подтвердить заселение. Войдите в аккаунт гостя и попробуйте ещё раз." };
    }

    const { data, error } = await supabase.rpc("complete_guest_check_in", { p_booking_id: bookingId });
    if (error || data !== true) {
      return { error: "Не удалось подтвердить заселение. Проверьте даты бронирования и повторите попытку." };
    }
  } catch {
    return { error: "Сервис временно недоступен. Проверьте подключение и повторите попытку." };
  }

  redirect(getCheckInHref(bookingId));
}
