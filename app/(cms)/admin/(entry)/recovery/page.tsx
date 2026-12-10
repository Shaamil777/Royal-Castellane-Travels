import Link from "next/link";
import { AuthShell } from "../AuthShell";
import styles from "../auth.module.css";
import { RecoveryRequestForm } from "./RecoveryRequestForm";

export default async function RecoveryPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;

  return (
    <AuthShell
      eyebrow="Password Recovery"
      title="Reset your CMS password"
      description="Enter your administrator email address and we’ll send a secure recovery link."
      asideTitle="Secure Account Recovery"
      asideSubtitle="Password reset links are single-use, time-limited, and bound to this browser session."
      belowCard={
        <>
          <Link className={styles.footerLink} href="/admin/login">
            ← Back to sign in
          </Link>
          <a className={styles.footerLink} href="/">
            Website
          </a>
        </>
      }
    >
      <RecoveryRequestForm initialStatus={status} />
    </AuthShell>
  );
}
