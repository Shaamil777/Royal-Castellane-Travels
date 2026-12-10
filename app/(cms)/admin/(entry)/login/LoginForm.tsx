"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PasswordInput } from "../PasswordInput";
import styles from "../auth.module.css";

function AlertCircleIcon() {
  return (
    <svg className={styles.alertIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg className={styles.alertIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function LoginForm({
  nextPath,
  initialError,
  passwordUpdated,
}: {
  nextPath: string;
  initialError?: string;
  passwordUpdated?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialError === "credentials" ? "Unable to sign in with those credentials." : null,
  );
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Enter a valid administrator email address.");
      return;
    }
    if (!password) {
      setErrorMessage("Enter your password to continue.");
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);

    try {
      const body = new URLSearchParams({
        email: trimmedEmail,
        password,
        next: nextPath,
      });

      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body,
        credentials: "same-origin",
      });

      const payload = await response.json().catch(() => null) as
        | { ok?: boolean; redirectTo?: string; message?: string; error?: string }
        | null;

      if (response.ok && payload?.ok && typeof payload.redirectTo === "string") {
        router.push(payload.redirectTo);
        router.refresh();
        return;
      }

      setErrorMessage(
        payload?.message ||
          payload?.error ||
          "Unable to sign in with those credentials.",
      );
      setSubmitting(false);
    } catch {
      setErrorMessage("Connection interrupted. Check your network and try again.");
      setSubmitting(false);
    }
  }

  return (
    <>
      {passwordUpdated && !errorMessage ? (
        <div className={`${styles.alert} ${styles.alertSuccess}`} role="status">
          <CheckCircleIcon />
          <div className={styles.alertBody}>
            <span className={styles.alertTitle}>Password updated</span>
            Sign in with your new password to access the CMS.
          </div>
        </div>
      ) : null}

      {errorMessage ? (
        <div className={`${styles.alert} ${styles.alertError}`} role="alert">
          <AlertCircleIcon />
          <div className={styles.alertBody}>{errorMessage}</div>
        </div>
      ) : null}

      <form
        className={styles.form}
        action="/api/admin/auth/login"
        method="post"
        onSubmit={handleSubmit}
        noValidate
      >
        <input type="hidden" name="next" value={nextPath} />

        <div className={styles.field}>
          <label htmlFor="rc-login-email" className={styles.label}>
            Email address
          </label>
          <input
            id="rc-login-email"
            type="email"
            name="email"
            autoComplete="username"
            placeholder="admin@royalcastellane.com"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            className={styles.input}
          />
        </div>

        <div className={styles.field}>
          <div className={styles.fieldHeader}>
            <label htmlFor="rc-login-password" className={styles.label}>
              Password
            </label>
            <Link className={styles.inlineLink} href="/admin/recovery">
              Forgot your password?
            </Link>
          </div>
          <PasswordInput
            id="rc-login-password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            maxLength={1024}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
            className={styles.input}
          />
        </div>

        <button
          type="submit"
          className={styles.submitBtn}
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? (
            <>
              <span className={styles.spinner} aria-hidden="true" />
              <span>Signing in…</span>
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>
    </>
  );
}
