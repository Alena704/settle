"use client";

import Image from "next/image";
import { useActionState } from "react";
import { reopenCheckedInDoorAction, type ReopenDoorState } from "@/app/bookings/open-checked-in-door";
import styles from "./reopen-door-button.module.css";

const initialState: ReopenDoorState = { error: null, success: null };

export function ReopenDoorButton({ bookingId }: { bookingId: string }) {
  const action = reopenCheckedInDoorAction.bind(null, bookingId);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form className={styles.form} action={formAction}>
      <button className={styles.button} type="submit" disabled={pending}>
        <Image src="/assets/bookings/hotel-entry/door-key.svg" alt="" width={24} height={24} />
        <span>{pending ? "Открываем дверь…" : "Открыть дверь"}</span>
      </button>
      {state.error && <p className={styles.message} role="alert">{state.error}</p>}
      {state.success && <p className={styles.message} role="status">{state.success}</p>}
    </form>
  );
}
