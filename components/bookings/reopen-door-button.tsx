"use client";

import Image from "next/image";
import { useActionState, useEffect, useState } from "react";
import { reopenCheckedInDoorAction, type ReopenDoorState } from "@/app/bookings/open-checked-in-door";
import styles from "./reopen-door-button.module.css";

const initialState: ReopenDoorState = { error: null, completedAt: null };

export function ReopenDoorButton({ bookingId }: { bookingId: string }) {
  const action = reopenCheckedInDoorAction.bind(null, bookingId);
  const [state, formAction, pending] = useActionState(action, initialState);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (state.completedAt === null) return;

    setOpened(true);
    const timeout = window.setTimeout(() => setOpened(false), 3000);
    return () => window.clearTimeout(timeout);
  }, [state.completedAt]);

  return (
    <form className={styles.form} action={formAction} onSubmit={() => setOpened(false)}>
      <button className={`${styles.button} ${opened && !pending ? styles.buttonOpened : ""}`} type="submit" disabled={pending}>
        <Image src={opened && !pending ? "/assets/bookings/hotel-entry/door-open-check.svg" : "/assets/bookings/hotel-entry/door-key.svg"} alt="" width={24} height={24} />
        <span>{pending ? "Открываем дверь…" : opened ? "Дверь открыта" : "Открыть дверь"}</span>
      </button>
      {state.error && <p className={styles.message} role="alert">{state.error}</p>}
    </form>
  );
}
