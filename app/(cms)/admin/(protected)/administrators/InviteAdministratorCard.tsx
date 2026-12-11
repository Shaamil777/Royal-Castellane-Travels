"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ConfirmDialog } from "../ConfirmDialog";
import styles from "../workspace.module.css";

const ROLE_INFO = {
  editor: {
    label: "Editor",
    description: "Can edit website content, media, enquiries, and publish snapshots. Cannot manage administrators.",
  },
  viewer: {
    label: "Viewer",
    description: "Read-only access to published CMS content and summaries. Cannot edit, delete, or publish.",
  },
} as const;

export function InviteAdministratorCard() {
  const router = useRouter();
  const inFlight = useRef(false);
  const [expanded, setExpanded] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"editor" | "viewer">("editor");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  function handleReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFeedback({ tone: "error", text: "Enter a valid email address before continuing." });
      return;
    }
    setConfirmOpen(true);
  }

  async function confirmInvite() {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/administrators/invite", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email: email.trim(), role }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setConfirmOpen(false);
        setFeedback({
          tone: "error",
          text: typeof data?.message === "string" ? data.message : "Could not send invitation. Please try again.",
        });
        return;
      }
      setConfirmOpen(false);
      setFeedback({
        tone: "success",
        text: `Invitation sent to ${data.email} as ${ROLE_INFO[role].label}. They will complete setup on first login.`,
      });
      setEmail("");
      setRole("editor");
      setExpanded(false);
      router.refresh();
    } catch {
      setConfirmOpen(false);
      setFeedback({ tone: "error", text: "Could not send invitation. Check your connection and try again." });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="invite-admin-heading">
      <div className={styles.panelHeader}>
        <div>
          <h2 id="invite-admin-heading">Add administrator</h2>
          <p className={styles.message} style={{ padding: 0, marginTop: "0.2rem" }}>
            Invite additional team members with Editor or Viewer permissions.
          </p>
        </div>
        {!expanded && (
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => {
              setFeedback(null);
              setExpanded(true);
            }}
          >
            Add Administrator
          </button>
        )}
      </div>

      {feedback && (
        <p
          className={styles.alertBanner}
          data-tone={feedback.tone}
          role={feedback.tone === "error" ? "alert" : "status"}
          style={{ marginTop: "0.9rem" }}
        >
          {feedback.text}
        </p>
      )}

      {expanded && (
        <form onSubmit={handleReview} style={{ display: "grid", gap: "1rem", marginTop: "1rem" }}>
          <div className={styles.filterBar}>
            <label className={styles.filterField}>
              Email address
              <input
                type="email"
                name="email"
                required
                maxLength={254}
                value={email}
                disabled={busy}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@royalcastellane.com"
              />
            </label>
            <label className={styles.filterField}>
              Role
              <select
                name="role"
                value={role}
                disabled={busy}
                onChange={(e) => setRole(e.target.value as "editor" | "viewer")}
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
            </label>
          </div>
          <p className={styles.message} style={{ padding: 0, margin: 0 }}>
            <strong>{ROLE_INFO[role].label}:</strong> {ROLE_INFO[role].description}
          </p>
          <div className={styles.buttonRow}>
            <button type="submit" className={styles.primaryBtn} disabled={busy}>
              Review &amp; Send Invite
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              disabled={busy}
              onClick={() => {
                setExpanded(false);
                setFeedback(null);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Send administrator invitation?"
        description={`Send a secure invitation email to "${email.trim()}" with ${ROLE_INFO[role].label} access? They will set their own password and display name on first login.`}
        confirmLabel={busy ? "Sending invitation…" : "Confirm & Send Invite"}
        tone="primary"
        busy={busy}
        onConfirm={() => void confirmInvite()}
        onCancel={() => {
          if (!busy) setConfirmOpen(false);
        }}
      />
    </section>
  );
}
