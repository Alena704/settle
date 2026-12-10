"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "./wifi-copy-field.module.css";

export function WifiCopyField({ label, value, copyLabel, disabled = false }: { label: string; value: string; copyLabel: string; disabled?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function copyValue() {
    if (disabled || value === "—" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={styles.fieldGroup}>
      <span className={styles.label}>{label}</span>
      <div className={styles.field}>
        <span className={styles.value} data-private-credential>{value}</span>
        <button className={styles.copyButton} type="button" onClick={copyValue} aria-label={copyLabel} disabled={disabled || value === "—"}>
          <Image src="/assets/bookings/hotel-entry/wifi-copy.svg" alt="" width={16} height={16} unoptimized />
        </button>
        <Image className={styles.outline} src="/assets/bookings/hotel-entry/wifi-field-outline.svg" alt="" width={351} height={42} unoptimized />
      </div>
      {copied && <span className={styles.copied} role="status">Скопировано</span>}
    </div>
  );
}
