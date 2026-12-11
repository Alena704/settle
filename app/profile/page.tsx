import Image from "next/image";
import { redirect } from "next/navigation";
import { BottomNavigation } from "@/components/bookings/bottom-navigation";
import { CornerMarks } from "@/components/bookings/corner-marks";
import { LogoutButton } from "@/components/auth/logout-button";
import { requireUser } from "@/lib/bookings/data";
import styles from "./profile.module.css";

const profileSections = [
  {
    title: "Аккаунт",
    links: [
      { label: "Личные данные", icon: "personal-data.svg" },
      { label: "Уведомления", icon: "notifications.svg" },
    ],
  },
  {
    title: "Поддержка",
    links: [
      { label: "Частые вопросы", icon: "faq.svg" },
      { label: "Связаться с поддержкой", icon: "support.svg" },
    ],
  },
  {
    title: "О приложении",
    links: [
      { label: "Политика конфиденциальности", icon: "privacy.svg" },
      { label: "О приложении", icon: "about.svg" },
    ],
  },
];

function StatusBar() {
  return (
    <div className={styles.statusBar} aria-hidden="true">
      <span className={styles.statusTime}>9:41</span>
      <span className={styles.statusIndicators}>
        <span className={styles.cellBars}><i /><i /><i /><i /></span>
        <Image src="/assets/auth/wifi.svg" alt="" width={20} height={14} />
        <span className={styles.battery}><i /></span>
      </span>
    </div>
  );
}

export default async function ProfilePage() {
  const { supabase, user } = await requireUser();
  if (!user) redirect("/");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name,email")
    .eq("user_id", user.id)
    .maybeSingle();

  const name = profile?.full_name?.trim() || user.user_metadata?.full_name?.trim() || "Гость";
  const email = profile?.email?.trim() || user.email || "";

  return (
    <main className={styles.screen}>
      <div className={styles.scrollArea}>
        <div className={styles.content}>
          <StatusBar />
          <h1 className={styles.pageTitle}>ПРОФИЛЬ</h1>

          <div className={styles.accountCard}>
            <div className={styles.accountCardSurface}>
              <Image className={styles.avatar} src="/assets/bookings/profile-avatar.png" alt="" width={60} height={60} priority />
              <div className={styles.identity}>
                <p className={styles.name}>{name}</p>
                <p className={styles.email}>{email}</p>
              </div>
            </div>
            <CornerMarks classNames={{ topLeft: styles.cornerTopLeft, topRight: styles.cornerTopRight, bottomRight: styles.cornerBottomRight, bottomLeft: styles.cornerBottomLeft }} />
          </div>

          <section className={styles.profileSection} aria-labelledby="account-heading">
            <h2 id="account-heading">Аккаунт</h2>
            <div className={styles.menuList}>
              {profileSections[0].links.map((link, index) => (
                <div className={`${styles.menuRow} ${index > 0 ? styles.menuRowJoined : ""}`} key={link.label}>
                  <Image className={styles.menuIcon} src={`/assets/profile/${link.icon}`} alt="" width={16} height={16} />
                  <span>{link.label}</span>
                  <Image className={styles.rowArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
                </div>
              ))}
            </div>
          </section>

          {profileSections.slice(1).map((section) => (
            <section className={styles.profileSection} aria-labelledby={`section-${section.title}`} key={section.title}>
              <h2 id={`section-${section.title}`}>{section.title}</h2>
              <div className={styles.menuList}>
                {section.links.map((link, index) => (
                  <div className={`${styles.menuRow} ${index > 0 ? styles.menuRowJoined : ""}`} key={link.label}>
                    <Image className={styles.menuIcon} src={`/assets/profile/${link.icon}`} alt="" width={16} height={16} />
                    <span>{link.label}</span>
                    <Image className={styles.rowArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={32} height={32} />
                  </div>
                ))}
              </div>
            </section>
          ))}

          <LogoutButton className={styles.logoutButton}>
            <Image src="/assets/bookings/arrow-right.svg" alt="" width={24} height={24} />
            <span>Выйти из аккаунта</span>
          </LogoutButton>
        </div>
      </div>
      <BottomNavigation activeItem="profile" />
    </main>
  );
}
