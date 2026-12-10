"use client";

import Image from "next/image";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { completeCheckInAction } from "./actions";
import type { CheckInActionState } from "./actions";
import styles from "./room-open.module.css";

const initialState: CheckInActionState = { error: null };

export function OpenDoorForm({ bookingId }: { bookingId: string }) {
  const action = completeCheckInAction.bind(null, bookingId);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <>
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
      <form action={formAction}>
        <Button className={styles.openButton} type="submit" disabled={pending} aria-label="Открыть дверь">
          <Image src="/assets/bookings/room/open-key.svg" alt="" width={24} height={24} />
          <span>{pending ? "Подтверждаем заселение…" : "Открыть дверь"}</span>
        </Button>
      </form>
    </>
  );
}
