"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { notifyBadgeCountsChanged } from "@/lib/cms/badge-sync";
import { enquiryStatuses, enquiryStatusLabels, type EnquiryStatus } from "@/lib/enquiry";
import { ConfirmDialog } from "../../ConfirmDialog";
import styles from "../../workspace.module.css";

export function EnquiryActions({
  id,
  enquiryName,
  initialStatus,
  initialRevision,
  initialIsRead,
  canWrite,
  canDelete,
}: {
  id: string;
  enquiryName: string;
  initialStatus: EnquiryStatus;
  initialRevision: number;
  initialIsRead: boolean;
  canWrite: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [status, setStatus] = useState<EnquiryStatus>(initialStatus);
  const [selectedStatus, setSelectedStatus] = useState<EnquiryStatus>(initialStatus);
  const [revision, setRevision] = useState(initialRevision);
  const [isRead, setIsRead] = useState(initialIsRead);
  const [pending, setPending] = useState<"read" | "status" | "archive" | "restore" | "delete" | null>(null);
  const [confirmMode, setConfirmMode] = useState<"archive" | "restore" | "delete" | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    setStatus(initialStatus);
    setSelectedStatus(initialStatus);
    setRevision(initialRevision);
  }, [initialStatus, initialRevision]);

  const endpoint = "/api/admin/enquiries/" + id;
  const busy = pending !== null;

  function extractBadgeCounts(data: unknown) {
    if (!data || typeof data !== "object") return undefined;
    const record = data as { unreadEnquiries?: unknown; unreadNotifications?: unknown };
    if (
      typeof record.unreadEnquiries === "number" &&
      Number.isFinite(record.unreadEnquiries) &&
      typeof record.unreadNotifications === "number" &&
      Number.isFinite(record.unreadNotifications)
    ) {
      return {
        unreadEnquiries: record.unreadEnquiries,
        unreadNotifications: record.unreadNotifications,
      };
    }
    return undefined;
  }

  async function toggleRead() {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    const nextOp = isRead ? "unread" : "read";
    setPending("read");
    setFeedback(null);
    try {
      const body = new URLSearchParams({ operation: nextOp });
      const res = await fetch(endpoint, {
        method: "POST",
        body,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setFeedback({ tone: "error", text: data?.error ?? "Could not update read state. Please try again." });
        return;
      }
      setIsRead(nextOp === "read");
      setFeedback({ tone: "success", text: nextOp === "read" ? "Marked as read." : "Marked as unread." });
      notifyBadgeCountsChanged(extractBadgeCounts(data));
    } catch {
      setFeedback({ tone: "error", text: "Could not update read state. Check your connection and try again." });
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }

  async function saveStatus(nextStatus: EnquiryStatus, actionKind: "status" | "archive" | "restore") {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setPending(actionKind);
    setFeedback(null);
    try {
      const body = new URLSearchParams({
        operation: "status",
        revision: String(revision),
        status: nextStatus,
      });
      const res = await fetch(endpoint, {
        method: "POST",
        body,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setFeedback({
          tone: "error",
          text:
            data?.code === "conflict"
              ? "This enquiry was updated elsewhere. Refresh to see the latest status."
              : (data?.error ?? "Could not save status. Please try again."),
        });
        return;
      }
      setStatus(nextStatus);
      setSelectedStatus(nextStatus);
      if (typeof data.revision === "number") setRevision(data.revision);
      setConfirmMode(null);
      setFeedback({
        tone: "success",
        text:
          actionKind === "archive"
            ? "Enquiry archived. It remains available in the Archived view."
            : actionKind === "restore"
              ? "Enquiry restored to the active inbox."
              : `Status updated to ${enquiryStatusLabels[nextStatus]}.`,
      });
      notifyBadgeCountsChanged(extractBadgeCounts(data));
      router.refresh();
    } catch {
      setFeedback({ tone: "error", text: "Could not save status. Check your connection and try again." });
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }

  function onStatusSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void saveStatus(selectedStatus, "status");
  }

  async function confirmDelete() {
    if (inFlight.current || busy || !canDelete) return;
    inFlight.current = true;
    setPending("delete");
    setFeedback(null);
    try {
      const res = await fetch(endpoint, {
        method: "DELETE",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.deleted !== true) {
        setConfirmMode(null);
        setFeedback({ tone: "error", text: data?.error ?? "Could not delete enquiry. Please try again." });
        return;
      }
      setConfirmMode(null);
      notifyBadgeCountsChanged(extractBadgeCounts(data));
      router.replace("/admin/enquiries?deleted=1");
    } catch {
      setConfirmMode(null);
      setFeedback({ tone: "error", text: "Could not delete enquiry. Check your connection and try again." });
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }

  return (
    <div className={styles.pageStack}>
      {feedback && (
        <p
          className={styles.alertBanner}
          data-tone={feedback.tone}
          role={feedback.tone === "error" ? "alert" : "status"}
        >
          {feedback.text}
        </p>
      )}
      <div className={styles.adminGrid}>
        <div className={styles.adminCard}>
          <div style={{ display: "grid", gap: "0.45rem" }}>
            <strong style={{ fontSize: "0.9rem" }}>Read status</strong>
            <p className={styles.message} style={{ padding: 0, margin: 0 }}>
              Currently marked as <strong>{isRead ? "Read" : "Unread"}</strong>.
            </p>
          </div>
          <div className={styles.buttonRow}>
            <button
              type="button"
              className={styles.secondaryBtn}
              disabled={busy}
              onClick={() => void toggleRead()}
            >
              {pending === "read"
                ? "Updating…"
                : isRead
                  ? "Mark as unread"
                  : "Mark as read"}
            </button>
          </div>
        </div>

        {canWrite && (
          <>
            <div className={styles.adminCard}>
              <form className={styles.filterBar} onSubmit={onStatusSubmit}>
                <label className={styles.filterField}>
                  Enquiry status
                  <select
                    name="status"
                    value={selectedStatus}
                    disabled={busy}
                    onChange={(event) => setSelectedStatus(event.target.value as EnquiryStatus)}
                  >
                    {enquiryStatuses.map((s) => (
                      <option value={s} key={s}>
                        {enquiryStatusLabels[s]}
                      </option>
                    ))}
                  </select>
                </label>
                <button className={styles.primaryBtn} type="submit" disabled={busy}>
                  {pending === "status" ? "Saving…" : "Save status"}
                </button>
              </form>
            </div>

            <div className={styles.adminCard}>
              <div style={{ display: "grid", gap: "0.45rem" }}>
                <strong style={{ fontSize: "0.9rem" }}>
                  {status === "archived" ? "Archived enquiry" : "Archive enquiry"}
                </strong>
                <p className={styles.message} style={{ padding: 0, margin: 0 }}>
                  {status === "archived"
                    ? "This enquiry is in the Archived view. Restore it anytime to return it to the active inbox."
                    : "Handled marks an enquiry as dealt with. Archiving moves it out of the active inbox without deleting it."}
                </p>
              </div>
              <div className={styles.buttonRow}>
                {status !== "archived" ? (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    disabled={busy}
                    onClick={() => {
                      setFeedback(null);
                      setConfirmMode("archive");
                    }}
                  >
                    Archive enquiry
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    disabled={busy}
                    onClick={() => {
                      setFeedback(null);
                      setConfirmMode("restore");
                    }}
                  >
                    Restore to active inbox
                  </button>
                )}
              </div>
            </div>
            {canDelete && (
              <div className={styles.adminCard} style={{ borderColor: "#e6c7c4" }}>
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  <strong style={{ fontSize: "0.9rem", color: "#8c2f28" }}>Delete enquiry permanently</strong>
                  <p className={styles.message} style={{ padding: 0, margin: 0 }}>
                    Permanently deletes this enquiry along with all linked notes, history, and notifications. Use Archive above if you want to keep the record.
                  </p>
                </div>
                <div className={styles.buttonRow}>
                  <button
                    type="button"
                    className={styles.signOut}
                    disabled={busy}
                    onClick={() => {
                      setFeedback(null);
                      setConfirmMode("delete");
                    }}
                  >
                    {pending === "delete" ? "Deleting…" : "Delete Enquiry"}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmMode === "delete"}
        title={`Permanently delete enquiry from "${enquiryName}"?`}
        description="This permanently removes the enquiry and all linked notes, status history, and notifications from the CMS. This action cannot be undone."
        confirmLabel={pending === "delete" ? "Deleting…" : "Permanently Delete"}
        tone="danger"
        busy={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!busy) setConfirmMode(null);
        }}
      />

      <ConfirmDialog
        open={confirmMode === "archive"}
        title="Archive this enquiry?"
        description="The enquiry will be moved out of the active inbox into the Archived view. No enquiry data is deleted and you can restore it later."
        confirmLabel={pending === "archive" ? "Archiving…" : "Confirm archive"}
        tone="primary"
        busy={busy}
        onConfirm={() => void saveStatus("archived", "archive")}
        onCancel={() => {
          if (!busy) setConfirmMode(null);
        }}
      />

      <ConfirmDialog
        open={confirmMode === "restore"}
        title="Restore enquiry to active inbox?"
        description="This will move the enquiry back to the active inbox with status Read."
        confirmLabel={pending === "restore" ? "Restoring…" : "Restore enquiry"}
        tone="primary"
        busy={busy}
        onConfirm={() => void saveStatus("read", "restore")}
        onCancel={() => {
          if (!busy) setConfirmMode(null);
        }}
      />
    </div>
  );
}
