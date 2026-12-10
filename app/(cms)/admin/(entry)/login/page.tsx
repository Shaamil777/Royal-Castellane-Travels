import { safeAdminPath } from "@/lib/cms/request-security";
import { AuthShell } from "../AuthShell";
import styles from "../auth.module.css";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ error?: string; next?: string; status?: string }>;
}) {
  const { error, next, status } = await searchParams;
  const nextPath = safeAdminPath(typeof next === "string" ? next : null);

  return (
    <AuthShell
      eyebrow="Administrator Sign In"
      title="Welcome back"
      description="Sign in with your Royal Castellane Holidays administrator account."
      belowCard={
        <a className={styles.footerLink} href="/">
          ← Back to the website
        </a>
      }
    >
      <LoginForm
        nextPath={nextPath}
        initialError={error}
        passwordUpdated={status === "password-updated"}
      />
    </AuthShell>
  );
}
