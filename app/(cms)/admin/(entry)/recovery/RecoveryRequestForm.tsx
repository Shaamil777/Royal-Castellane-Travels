"use client";

import { useState, type FormEvent } from "react";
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

function MailCheckIcon() {
  return (
    <svg className={styles.alertIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h8" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      <path d="m16 19 2 2 4-4" />
    </svg>
  );
}

function initialErrorForStatus(status?: string): string | null {
  switch (status) {
    case "email":
      return "Enter a valid email address.";
    case "invalid":
      return "This reset link or session is invalid or expired. Request a new link.";
    case "interrupted":
      return "The update could not be confirmed. Try signing in with the new password or request a fresh link.";
    case "rate-limited":
      return "Too many reset emails have been requested recently. Please wait a few minutes and try again.";
    case "mfa-required":
      return "This account still has a legacy MFA factor enabled in Supabase Auth, which blocks password-only recovery. Remove the legacy MFA factor in Supabase Auth and request a new reset link.";
    default:
      return null;
  }
}

export function RecoveryRequestForm({ initialStatus }: { initialStatus?: string }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(
    initialStatus === "sent"
      ? "If an administrator account exists for this email, a password reset link has been sent. Please check your inbox."
      : null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialErrorForStatus(initialStatus),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || trimmedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSentMessage(null);
      setErrorMessage("Enter a valid email address.");
      return;
    }

    setErrorMessage(null);
    setSentMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/admin/recovery/request", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: new URLSearchParams({ email: trimmedEmail }),
        credentials: "same-origin",
      });

      const payload = await response.json().catch(() => null) as
        | { ok?: boolean; message?: string; error?: string }
        | null;

      if (response.ok && payload?.ok) {
        setSentMessage(
          payload.message ||
            "If an administrator account exists for this email, a password reset link has been sent. Please check your inbox.",
        );
        setSubmitting(false);
        return;
      }

      setErrorMessage(
        payload?.message ||
          payload?.error ||
          "Unable to process the password reset request right now. Please try again.",
      );
      setSubmitting(false);
    } catch {
      setErrorMessage("Connection interrupted. Check your network and try again.");
      setSubmitting(false);
    }
  }

  return (
    <>
      {sentMessage ? (
        <div className={`${styles.alert} ${styles.alertSuccess}`} role="status">
          <MailCheckIcon />
          <div className={styles.alertBody}>
            <span className={styles.alertTitle}>Check your inbox</span>
            {sentMessage}
            <p className={styles.alertNote}>
              If you do not see the email within a few minutes, check your spam or junk folder and open the link in this same browser.
            </p>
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
        action="/admin/recovery/request"
        method="post"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className={styles.field}>
          <label htmlFor="rc-recovery-email" className={styles.label}>
            Administrator email
          </label>
          <input
            id="rc-recovery-email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="admin@royalcastellane.com"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            className={styles.input}
          />
          <p className={styles.fieldHint}>
            Open the reset link in this same browser to complete your password update securely.
          </p>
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
              <span>Sending reset link…</span>
            </>
          ) : (
            "Send reset link"
          )}
        </button>
      </form>

      <div className={styles.divider} />

      <form className={styles.cancelForm} action="/admin/recovery/cancel" method="post">
        <button type="submit" className={styles.secondaryBtn}>
          Cancel recovery and return to sign in
        </button>
      </form>
    </>
  );
}
