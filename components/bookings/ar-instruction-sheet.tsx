"use client";

import { useId, useRef, useState, type ReactNode, type PointerEvent, type TouchEvent } from "react";
import { getExpandedSheetStateFromDrag } from "@/lib/bookings/route-sheet";
import styles from "./ar-instruction-sheet.module.css";

export function ArInstructionSheet({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState(true);
  const start = useRef<{ y: number; pointerId: number } | null>(null);
  const dragged = useRef(false);
  const contentTouch = useRef<{ y: number; atTop: boolean } | null>(null);
  const contentId = useId();

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    start.current = { y: event.clientY, pointerId: event.pointerId };
    dragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerUp(event: PointerEvent<HTMLButtonElement>) {
    if (!start.current || start.current.pointerId !== event.pointerId) return;
    const delta = event.clientY - start.current.y;
    dragged.current = Math.abs(delta) >= 28;
    if (dragged.current) setExpanded((current) => getExpandedSheetStateFromDrag(delta, current));
    start.current = null;
  }

  return (
    <section
      className={`${styles.sheet} ${expanded ? styles.expanded : styles.collapsed}`}
      aria-label="Инструкции маршрута"
      onTouchStart={(event: TouchEvent<HTMLElement>) => {
        const touch = event.touches[0];
        if (touch) contentTouch.current = { y: touch.clientY, atTop: (event.currentTarget.querySelector(`.${styles.content}`)?.scrollTop ?? 0) <= 0 };
      }}
      onTouchEnd={(event: TouchEvent<HTMLElement>) => {
        const touch = event.changedTouches[0];
        const initial = contentTouch.current;
        if (touch && initial?.atTop && expanded && touch.clientY - initial.y >= 28) setExpanded(false);
        contentTouch.current = null;
      }}
      onTouchCancel={() => { contentTouch.current = null; }}
    >
      <button
        className={styles.handleButton}
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        aria-label={expanded ? "Свернуть инструкции маршрута" : "Развернуть инструкции маршрута"}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { start.current = null; dragged.current = false; }}
        onLostPointerCapture={() => { start.current = null; }}
        onClick={(event) => {
          if (dragged.current && event.detail !== 0) {
            dragged.current = false;
            return;
          }
          dragged.current = false;
          setExpanded((current) => !current);
        }}
      ><span className="sheet-drag-indicator" aria-hidden="true" /></button>
      <div id={contentId} className={styles.content} hidden={!expanded} aria-live="polite">
        {children}
      </div>
    </section>
  );
}
