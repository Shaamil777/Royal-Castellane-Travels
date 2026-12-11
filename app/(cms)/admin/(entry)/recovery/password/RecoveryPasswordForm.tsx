"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PasswordInput } from "../../PasswordInput";
import styles from "../../auth.module.css";

function AlertCircleIcon() {
  return (
    <svg className={styles.alertIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function initialErrorForStatus(status?: string): string | null {
  switch (status) {
    case "length":
      return "Use at least 12 characters and no more than 72 bytes.";
    case "mismatch":
      return "The passwords do not match.";
    case "rejected":
      return "The password was rejected. Choose a different password and try again.";
    default:
      return null;
  }
}

export function RecoveryPasswordForm({
  flow,
  initialStatus,
}: {
  flow: string;
  initialStatus?: string;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialErrorForStatus(initialStatus),
  );
  const [sessionEnded, setSessionEnded] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || sessionEnded) return;

    const charCount = [...password].length;
    const byteCount = new TextEncoder().encode(password).length;
    if (charCount < 12 || byteCount > 72) {
      setErrorMessage("Use at least 12 characters and no more than 72 bytes.");
      return;
    }
    if (password !== confirmation) {
      setErrorMessage("The passwords do not match.");
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/admin/recovery/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: new URLSearchParams({ flow, password, confirmation }),
        credentials: "same-origin",
      });

      const payload = await response.json().catch(() => null) as
        | { ok?: boolean; redirectTo?: string; code?: string; message?: string; error?: string }
        | null;

      if (response.ok && payload?.ok && typeof payload.redirectTo === "string") {
        router.push(payload.redirectTo);
        router.refresh();
        return;
      }

      if (
        response.status === 410 ||
        payload?.code === "invalid" ||
        payload?.code === "mfa_required" ||
        payload?.code === "interrupted"
      ) {
        setSessionEnded(true);
      }

      setErrorMessage(
        payload?.message ||
          payload?.error ||
          "Unable to update the password right now. Please try again.",
      );
      setSubmitting(false);
    } catch {
      setErrorMessage("Connection interrupted. Check your network and try again.");
      setSubmitting(false);
    }
  }

  return (
    <>
      {errorMessage ? (
        <div className={`${styles.alert} ${styles.alertError}`} role="alert">
          <AlertCircleIcon />
          <div className={styles.alertBody}>
            {errorMessage}
            {sessionEnded ? (
              <p className={styles.alertNote}>
                <Link className={styles.inlineLink} href="/admin/recovery">
                  Request a new reset link
                </Link>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className={styles.requirements}>
        <strong>Password requirements</strong>
        Use at least 12 characters and no more than 72 bytes. Choose a unique password not used on other services.
      </div>

      <form
        className={styles.form}
        action="/admin/recovery/update"
        method="post"
        onSubmit={handleSubmit}
        noValidate
        style={{ marginTop: "1.1rem" }}
      >
        <input type="hidden" name="flow" value={flow} />

        <div className={styles.field}>
          <label htmlFor="rc-recovery-password" className={styles.label}>
            New password
          </label>
          <PasswordInput
            id="rc-recovery-password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 12 characters"
            minLength={12}
            maxLength={72}
            required
            showLabel="Show new password"
            hideLabel="Hide new password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting || sessionEnded}
            className={styles.input}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="rc-recovery-confirm" className={styles.label}>
            Confirm new password
          </label>
          <PasswordInput
            id="rc-recovery-confirm"
            name="confirmation"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            minLength={12}
            maxLength={72}
            required
            showLabel="Show confirm password"
            hideLabel="Hide confirm password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            disabled={submitting || sessionEnded}
            className={styles.input}
          />
        </div>

        <button
          type="submit"
          className={styles.submitBtn}
          disabled={submitting || sessionEnded}
          aria-busy={submitting}
        >
          {submitting ? (
            <>
              <span className={styles.spinner} aria-hidden="true" />
              <span>Updating password…</span>
            </>
          ) : (
            "Update password"
          )}
        </button>
      </form>

      <div className={styles.divider} />

      <form className={styles.cancelForm} action="/admin/recovery/cancel" method="post">
        <input type="hidden" name="flow" value={flow} />
        <button type="submit" className={styles.secondaryBtn} disabled={submitting}>
          Cancel recovery
        </button>
      </form>
    </>
  );
}
