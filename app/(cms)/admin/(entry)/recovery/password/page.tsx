import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cmsRecovery } from "@/lib/cms/recovery";
import { AuthShell } from "../../AuthShell";
import styles from "../../auth.module.css";
import { RecoveryPasswordForm } from "./RecoveryPasswordForm";

export default async function RecoveryPasswordPage({ searchParams }: { searchParams: Promise<{ flow?: string; status?: string }> }) {
  const { flow, status } = await searchParams;
  if (!flow || !(await cmsRecovery.hasRecovery(flow, await cookies()))) redirect("/admin/recovery?status=invalid");

  return (
    <AuthShell
      eyebrow="Password Recovery"
      title="Set a new CMS password"
      description="Create a strong new password for your Royal Castellane Holidays administrator account."
      asideTitle="Choose a New Password"
      asideSubtitle="Once saved, existing sessions are signed out and you can sign in immediately with your new password."
      belowCard={
        <Link className={styles.footerLink} href="/admin/login">
          ← Back to sign in
        </Link>
      }
    >
      <RecoveryPasswordForm flow={flow} initialStatus={status} />
    </AuthShell>
  );
}
