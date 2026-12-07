import Image from "next/image";
import styles from "./bottom-navigation.module.css";

type NavigationTab = "home" | "map" | "account";

type NavigationItem = {
  id: NavigationTab;
  label: string;
  href: string;
  icon: string;
};

const navigationItems: NavigationItem[] = [
  { id: "home", label: "Главная", href: "/bookings", icon: "/assets/bookings/home.svg" },
  { id: "map", label: "Карта", href: "#map", icon: "/assets/bookings/map.svg" },
  { id: "account", label: "Профиль", href: "#profile", icon: "/assets/bookings/account.svg" },
];

export function BottomNavigation({ activeTab = "home" }: { activeTab?: NavigationTab }) {
  return (
    <nav className={styles.bottomNav} aria-label="Основная навигация">
      {navigationItems.map((item) => {
        const isActive = item.id === activeTab;

        return (
          <a
            className={`${styles.navItem} ${isActive ? styles.navItemActive : styles.navItemInactive}`}
            data-tab={item.id}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            key={item.id}
          >
            <span className={styles.navIcon}>
              <Image src={item.icon} alt="" width={24} height={24} />
              {isActive && <span className={styles.activeIndicator} aria-hidden="true" />}
            </span>
            <span className={styles.navLabel}>{item.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
