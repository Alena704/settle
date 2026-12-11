import Image from "next/image";
import styles from "@/app/bookings/bookings.module.css";

export type BottomNavigationItem = "home" | "map" | "profile";

export function BottomNavigation({ activeItem }: { activeItem: BottomNavigationItem }) {
  return (
    <nav className={styles.bottomNav} aria-label="Основная навигация">
      <a className={`${styles.navItem} ${activeItem === "home" ? styles.navItemActive : styles.navItemInactive}`} href="/bookings" aria-current={activeItem === "home" ? "page" : undefined}>
        <span className={styles.navIcon}><Image src="/assets/bookings/home.svg" alt="" width={24} height={24} /></span>
        <span>Главная</span>
      </a>
      <a className={`${styles.navItem} ${activeItem === "map" ? styles.navItemActive : styles.navItemInactive}`} href="#map" aria-current={activeItem === "map" ? "page" : undefined}>
        <span className={styles.navIcon}><Image src="/assets/bookings/map.svg" alt="" width={24} height={24} /></span>
        <span>Карта</span>
      </a>
      <a className={`${styles.navItem} ${activeItem === "profile" ? styles.navItemActive : styles.navItemInactive}`} href="/profile" aria-current={activeItem === "profile" ? "page" : undefined}>
        <span className={styles.navIcon}><Image src="/assets/bookings/account.svg" alt="" width={24} height={24} /></span>
        <span>Профиль</span>
      </a>
    </nav>
  );
}
