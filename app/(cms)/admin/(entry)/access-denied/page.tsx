import Link from "next/link";
import { AuthShell } from "../AuthShell";
import styles from "../auth.module.css";

export default async function AccessDeniedPage({ searchParams }: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const unavailable = reason === "unavailable";

  return (
    <AuthShell
      eyebrow="Access Control"
      title={unavailable ? "Admin access unavailable" : "Access denied"}
      description={
        unavailable
          ? "We could not verify your administrator access right now. Please try again in a few moments."
          : "This administrator account does not have permission to view this section."
      }
      belowCard={
        <a className={styles.footerLink} href="/">
          ← Back to the website
        </a>
      }
    >
      <div className={styles.form}>
        <Link href="/admin" className={styles.submitBtn} style={{ textDecoration: "none" }}>
          Return to Dashboard
        </Link>
        <Link href="/admin/login" className={styles.secondaryBtn}>
          Return to sign in
        </Link>
      </div>
    </AuthShell>
  );
}
