import type { ReactNode } from "react";
import styles from "./auth.module.css";

export function AuthShell({
  eyebrow = "CMS Access",
  title,
  description,
  asideTitle = "Royal Castellane Holidays",
  asideSubtitle = "Curate destinations, stories, leadership, and guest enquiries from one calm workspace.",
  children,
  belowCard,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  asideTitle?: string;
  asideSubtitle?: string;
  children: ReactNode;
  belowCard?: ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <aside className={styles.aside} aria-label="Royal Castellane Holidays branding">
        <img
          src="/assets/images/royal-castellane/forest-coast.webp"
          alt=""
          className={styles.asideImage}
        />
        <div className={styles.asideScrim} aria-hidden="true" />
        <div className={styles.asideContent}>
          <div className={styles.asideBrand}>
            <img
              src="/assets/images/royal-castellane/logo-640.webp"
              alt="Royal Castellane Holidays"
              className={styles.asideLogo}
            />
            <div className={styles.asideBrandText}>
              <span className={styles.asideBrandName}>Royal Castellane Holidays</span>
              <span className={styles.asideBrandTag}>Content Management System</span>
            </div>
          </div>
          <div className={styles.asideCopy}>
            <div className={styles.asideRule} aria-hidden="true" />
            <h2 className={styles.asideTitle}>{asideTitle}</h2>
            <p className={styles.asideSubtitle}>{asideSubtitle}</p>
          </div>
        </div>
      </aside>

      <main className={styles.stage}>
        <div className={styles.stageInner}>
          <div className={styles.mobileBrand}>
            <img
              src="/assets/images/royal-castellane/logo-640.webp"
              alt="Royal Castellane Holidays"
              className={styles.mobileLogo}
            />
            <div>
              <div className={styles.mobileBrandName}>Royal Castellane Holidays</div>
              <div className={styles.mobileBrandTag}>Admin CMS</div>
            </div>
          </div>

          <section className={styles.card} aria-labelledby="rc-auth-heading">
            <div className={styles.cardHeader}>
              <p className={styles.eyebrow}>{eyebrow}</p>
              <h1 id="rc-auth-heading" className={styles.title}>{title}</h1>
              {description ? <p className={styles.description}>{description}</p> : null}
            </div>
            {children}
          </section>

          {belowCard ? <div className={styles.cardFooter}>{belowCard}</div> : null}
        </div>
      </main>
    </div>
  );
}
