"use client";

import { useActionState, type FormEvent } from "react";
import { deleteBooking } from "@/app/admin/bookings/actions";
import styles from "@/app/admin/bookings/admin.module.css";

export function DeleteBookingButton({ bookingId }: { bookingId: string }) {
  const [state, action, pending] = useActionState(deleteBooking.bind(null, bookingId), {});

  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm("Удалить это бронирование? Действие нельзя отменить.")) event.preventDefault();
  }

  return (
    <form action={action} onSubmit={confirmDelete}>
      <button className={styles.dangerButton} type="submit" disabled={pending}>{pending ? "Удаление…" : "Удалить бронирование"}</button>
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
    </form>
  );
}
