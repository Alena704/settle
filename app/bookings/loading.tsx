import Image from "next/image";
import styles from "./bookings.module.css";

export default function BookingsLoading() {
  return (
    <main className={styles.screen} aria-busy="true">
      <div className={styles.scrollArea}>
        <section className={styles.hero}>
          <div className={styles.heroBackdrop} aria-hidden="true">
            <div className={styles.backdropImageClip}>
              <Image className={styles.backdropPhoto} src="/assets/bookings/severny-original.png" alt="" fill sizes="390px" />
            </div>
            <div className={styles.backdropShade} />
          </div>
          <div className={styles.heroInner}>
            <header className={styles.header}>
              <Image className={styles.logo} src="/assets/bookings/logo.svg?v=2" alt="Settle" width={32} height={32} />
            </header>
            <div className={styles.currentHeading}><p>Загружаем ваш аккаунт…</p><h1>Ваше бронирование</h1></div>
          </div>
        </section>
        <div className={styles.content}><p className={styles.emptyState} role="status">Загружаем бронирования…</p></div>
      </div>
    </main>
  );
}
