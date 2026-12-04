"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/bookings/data";
import { validateBookingForm } from "@/lib/bookings/validation";

export type BookingActionState = { error?: string; success?: string };

async function adminSession() {
  const { supabase, user, role } = await requireUser();
  if (!user || role !== "admin") redirect("/");
  return { supabase, user };
}

export async function saveBooking(_previous: BookingActionState, formData: FormData): Promise<BookingActionState> {
  const { supabase } = await adminSession();
  const result = validateBookingForm(formData);
  if (!result.ok) return { error: result.error };
  const id = String(formData.get("id") ?? "").trim();
  const operation = id
    ? supabase.from("bookings").update(result.value).eq("id", id).select("id").single()
    : supabase.from("bookings").insert(result.value).select("id").single();
  const { error } = await operation;

  if (error?.code === "23505") return { error: "Такой внешний номер бронирования уже используется для этого источника." };
  if (error?.code === "23503") return { error: "Выбранный гость или отель больше не существует." };
  if (error) return { error: "Сервер не сохранил бронирование. Проверьте данные и повторите попытку." };

  revalidatePath("/admin/bookings");
  revalidatePath("/bookings");
  return { success: id ? "Изменения сохранены." : "Бронирование создано." };
}

export async function deleteBooking(bookingId: string, _previous: { error?: string }, _formData: FormData): Promise<{ error?: string }> {
  const { supabase } = await adminSession();
  let deletedId: string | null = null;
  try {
    const { data, error } = await supabase.from("bookings").delete().eq("id", bookingId).select("id").maybeSingle();
    if (error) return { error: "Не удалось удалить бронирование. Попробуйте ещё раз." };
    deletedId = data?.id ?? null;
  } catch {
    return { error: "Не удалось удалить бронирование из-за ошибки сервера. Попробуйте ещё раз." };
  }
  if (!deletedId) return { error: "Бронирование не найдено или уже удалено. Обновите список." };
  revalidatePath("/admin/bookings");
  revalidatePath("/bookings");
  redirect("/admin/bookings");
}
