import Image from "next/image";
import { redirect } from "next/navigation";
import { CurrentBookingCard, PastBookingCard, UpcomingBookingCard } from "@/components/bookings/booking-cards";
import { LogoutButton } from "@/components/auth/logout-button";
import { fetchBookingViews, requireUser } from "@/lib/bookings/data";
import styles from "./bookings.module.css";

function StatusBar() {
  return (
    <div className={`status-bar ${styles.statusBar}`} aria-hidden="true">
      <span className="status-time">9:41</span>
      <span className="status-indicators">
        <span className="cell-bars"><i /><i /><i /><i /></span>
        <Image src="/assets/auth/wifi.svg" alt="" width={20} height={14} />
        <span className="battery"><i /></span>
      </span>
    </div>
  );
}

function BottomNavigation() {
  return (
    <nav className={styles.bottomNav} aria-label="Основная навигация">
      <a className={`${styles.navItem} ${styles.navItemActive}`} href="/bookings" aria-current="page">
        <span className={styles.navIcon}><Image src="/assets/bookings/home.svg" alt="" width={24} height={24} /></span>
        <span>Главная</span>
      </a>
      <a className={`${styles.navItem} ${styles.navItemInactive}`} href="#map">
        <span className={styles.navIcon}><Image src="/assets/bookings/map.svg" alt="" width={24} height={24} /></span>
        <span>Карта</span>
      </a>
      <a className={`${styles.navItem} ${styles.navItemInactive}`} href="#profile">
        <span className={styles.navIcon}><Image src="/assets/bookings/account.svg" alt="" width={24} height={24} /></span>
        <span>Профиль</span>
      </a>
    </nav>
  );
}

export default async function BookingsPage() {
  const { user, role, supabase } = await requireUser();
  if (!user) redirect("/");
  if (role === "admin") redirect("/admin/bookings");

  const [{ bookings, error }, profileResult] = await Promise.all([
    fetchBookingViews({ guestId: user.id }),
    supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle(),
  ]);
  const name = profileResult.data?.full_name?.trim() || user.user_metadata?.full_name?.trim() || "Гость";
  const greetingName = name.split(/\s+/)[0];
  const current = bookings.find((booking) => booking.status === "current");
  const isCheckedIn = current?.record.status === "checked_in";
  const upcoming = bookings.filter((booking) => booking.status === "upcoming");
  const past = bookings.filter((booking) => booking.status === "completed");

  return (
    <main className={styles.screen}>
      <div className={styles.scrollArea}>
        <section className={`${styles.hero} ${isCheckedIn ? styles.heroCheckedIn : ""}`} aria-label="Текущее бронирование">
          <div className={styles.heroBackdrop} aria-hidden="true">
            <div className={styles.backdropImageClip}>
              <Image className={styles.backdropPhoto} src={current?.photo ?? "/assets/bookings/severny-original.png"} alt="" fill priority sizes="390px" />
            </div>
            <div className={styles.backdropShade} />
          </div>
          <StatusBar />
          <div className={styles.heroInner}>
            <header className={styles.header}>
              <Image className={styles.logo} src="/assets/bookings/logo.svg?v=2" alt="Settle" width={32} height={32} priority />
              <LogoutButton className={styles.profileButton} aria-label="Выйти из аккаунта">
                <Image src="/assets/bookings/profile-avatar.png" alt="" width={40} height={40} priority />
              </LogoutButton>
            </header>
            {isCheckedIn ? (
              <div className={`${styles.currentHeading} ${styles.currentHeadingCheckedIn}`}>
                <h1 id="current-heading">Все для вашего отдыха</h1>
              </div>
            ) : (
              <div className={styles.currentHeading}>
                <p>Привет, {greetingName}!</p>
                <h1 id="current-heading">Ваше бронирование</h1>
              </div>
            )}
            {current ? <CurrentBookingCard booking={current} /> : <p className={styles.emptyState}>Сейчас у вас нет активного бронирования</p>}
          </div>
        </section>

        <div className={`${styles.content} ${isCheckedIn ? styles.contentCheckedIn : ""}`}>
          {error && <p className={styles.emptyState} role="alert">{error}</p>}
          {isCheckedIn && current && (
            <section className={styles.nearbyCard} aria-label="Рядом много интересного">
              <div className={styles.nearbyDetails}>
                <h2>Рядом много интересного</h2>
                <p>Исследуйте окрестности на карте и не переставайте открывать новое.</p>
              </div>
              <Image className={styles.nearbyMap} src="/assets/bookings/neighborhood-map.png" alt="Иллюстрация карты окрестностей" width={150} height={175} />
              <a className={styles.nearbyButton} href={`/bookings/${current.id}/entrance/route`}>
                <Image src="/assets/bookings/arrow-right.svg" alt="" width={24} height={24} />
                <span>Исследовать</span>
              </a>
            </section>
          )}
          <section className={styles.upcomingSection} aria-labelledby="upcoming-heading">
            <div className={styles.sectionHeading}>
              <h2 id="upcoming-heading">Предстоящие поездки</h2>
              <span>{upcoming.length} бронирования</span>
            </div>
            {upcoming.length > 0 ? (
              <div className={styles.upcomingTrack}>
                {upcoming.map((booking) => <UpcomingBookingCard key={booking.id} booking={booking} />)}
              </div>
            ) : <p className={styles.emptyState}>Предстоящих поездок пока нет</p>}
          </section>

          <section className={styles.pastSection} aria-labelledby="past-heading">
            <h2 id="past-heading">История поездок</h2>
            {past.length > 0 ? (
              <div className={styles.pastList}>
                {past.map((booking) => <PastBookingCard key={booking.id} booking={booking} />)}
              </div>
            ) : <p className={styles.emptyState}>Прошлых поездок пока нет</p>}
          </section>
        </div>
      </div>
      <BottomNavigation />
    </main>
  );
}
