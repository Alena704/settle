import styles from "./ar-direction-card.module.css";

export type ArDirection = "left" | "right" | "straight";

export function getArDirection(text: string): ArDirection {
  if (/(налево|влево|левый|левой|слева)/i.test(text)) return "left";
  if (/(направо|вправо|правый|правой|справа)/i.test(text)) return "right";
  return "straight";
}

export function ArDirectionCard({ title, description, direction }: {
  title: string;
  description: string;
  direction: ArDirection;
}) {
  return (
    <section className={styles.card} aria-live="polite" data-testid="ar-direction-card">
      <span className={`${styles.icon} ${styles[direction]}`} aria-hidden="true">
        <svg viewBox="0 0 32 32" width="32" height="32" fill="none">
          <path d="M16 28V5m0 0L7 14m9-9 9 9" stroke="currentColor" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" />
        </svg>
      </span>
      <div className={styles.copy}><h2>{title}</h2><p>{description}</p></div>
    </section>
  );
}
