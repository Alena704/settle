"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveBooking } from "@/app/admin/bookings/actions";
import type { BookingView, HotelRecord } from "@/lib/bookings/data";
import styles from "@/app/admin/bookings/admin.module.css";

type ProfileOption = { user_id: string; full_name: string; email: string };

export function BookingForm({ booking, hotels, profiles }: { booking?: BookingView; hotels: HotelRecord[]; profiles: ProfileOption[] }) {
  const [state, action, pending] = useActionState(saveBooking, {});
  const record = booking?.record;

  return (
    <form className={styles.form} action={action}>
      {booking && <input type="hidden" name="id" value={booking.id} />}
      <label>Гость<select name="guest_id" required defaultValue={record?.guest_id ?? profiles[0]?.user_id ?? ""}>
        {profiles.map((profile) => <option key={profile.user_id} value={profile.user_id}>{profile.full_name} · {profile.email}</option>)}
      </select></label>
      <label>Отель<select name="hotel_id" required defaultValue={record?.hotel_id ?? hotels[0]?.id ?? ""}>
        {hotels.map((hotel) => <option key={hotel.id} value={hotel.id}>{hotel.name} · {hotel.city}</option>)}
      </select></label>
      <div className={styles.row}>
        <label>Источник бронирования<input name="external_source" required defaultValue={record?.external_source ?? "Учебная демонстрация"} /></label>
        <label>Внешний номер<input name="external_booking_id" required defaultValue={record?.external_booking_id ?? ""} /></label>
      </div>
      <div className={styles.row}>
        <label>Заезд<input name="check_in" type="date" required defaultValue={record?.check_in ?? ""} /></label>
        <label>Выезд<input name="check_out" type="date" required defaultValue={record?.check_out ?? ""} /></label>
      </div>
      <div className={styles.row}>
        <label>Статус<select name="status" defaultValue={record?.status ?? "confirmed"}>
          <option value="confirmed">Подтверждено</option><option value="checked_in">Гость заселился</option><option value="completed">Завершено</option><option value="cancelled">Отменено</option>
        </select></label>
        <label>Тип номера<input name="room_type" required defaultValue={record?.room_type ?? "Стандарт"} /></label>
      </div>
      <div className={styles.row}>
        <label>Номер комнаты<input name="room_number" defaultValue={record?.room_number ?? ""} /></label>
        <label>Этаж<input name="floor" type="number" step="1" defaultValue={record?.floor ?? ""} /></label>
        <label>Количество гостей<input name="guest_count" type="number" min="1" max="12" required defaultValue={record?.guest_count ?? 1} /></label>
      </div>
      <div className={styles.row}>
        <label>Стоимость<input name="total_amount" type="number" min="0.01" step="0.01" required defaultValue={record?.total_amount ?? ""} /></label>
        <label>Оплачено<input name="paid_amount" type="number" min="0" step="0.01" required defaultValue={record?.paid_amount ?? 0} /></label>
        <label>Валюта<input name="currency" minLength={3} maxLength={3} required defaultValue={record?.currency ?? "RUB"} /></label>
      </div>
      <label>Оплатить до<input name="payment_due_date" type="date" defaultValue={record?.payment_due_date ?? ""} /></label>
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
      {state.success && <p className={styles.success} role="status">{state.success}</p>}
      {profiles.length === 0 && <p className={styles.error} role="alert">Нет профилей гостей. Создайте пользователя в Supabase Auth.</p>}
      {hotels.length === 0 && <p className={styles.error} role="alert">Нет отелей для выбора.</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={pending || !profiles.length || !hotels.length}>{pending ? "Сохранение…" : booking ? "Сохранить" : "Создать бронирование"}</button>
        <Link className={styles.secondaryButton} href="/admin/bookings">К списку</Link>
      </div>
    </form>
  );
}
