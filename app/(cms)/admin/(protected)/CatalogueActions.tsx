"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { DraftSavedNotice } from "./DraftSavedNotice";
import { notifyDraftsChanged } from "@/lib/cms/publish-awareness";
import styles from "./content/editor.module.css";

export function CatalogueLifecycleActions({
  catalogue,
  itemName,
  draftId,
  draftRevision,
  hasPublished,
  canUnpublish,
  canDeleteDraft,
  unpublishFields,
}: {
  catalogue: "destinations" | "leadership";
  itemName: string;
  draftId?: string;
  draftRevision?: number;
  hasPublished: boolean;
  canUnpublish: boolean;
  canDeleteDraft: boolean;
  unpublishFields: Record<string, string>;
}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [dialog, setDialog] = useState<"unpublish" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const endpoint = `/api/admin/catalogue/${catalogue}`;

  async function runUnpublish() {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const body = new URLSearchParams({ kind: "save", ...unpublishFields });
      if (draftId && draftRevision !== undefined) {
        body.set("id", draftId);
        body.set("revision", String(draftRevision));
      }
      const res = await fetch(endpoint, {
        method: "POST",
        body,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !Number.isInteger(data?.revision)) {
        setFeedback({
          tone: "error",
          text: typeof data?.message === "string" ? data.message : "Could not save unpublish draft. Refresh and try again.",
        });
        return;
      }
      setDialog(null);
      setFeedback({
        tone: "success",
        text: `Pending removal draft saved for "${itemName}". It stays live on your website until you publish on the Publishing page.`,
      });
      notifyDraftsChanged();
      router.refresh();
    } catch {
      setFeedback({ tone: "error", text: "Could not save unpublish draft. Check your connection and try again." });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function runDeleteDraft() {
    if (inFlight.current || busy || !draftId || draftRevision === undefined) return;
    inFlight.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const body = new URLSearchParams({
        kind: "delete",
        id: draftId,
        revision: String(draftRevision),
      });
      const res = await fetch(endpoint, {
        method: "POST",
        body,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.deleted !== true) {
        setFeedback({
          tone: "error",
          text: typeof data?.message === "string" ? data.message : "Could not delete draft. Refresh and try again.",
        });
        return;
      }
      setDialog(null);
      setFeedback({ tone: "success", text: `Draft "${itemName}" deleted.` });
      notifyDraftsChanged();
      router.refresh();
    } catch {
      setFeedback({ tone: "error", text: "Could not delete draft. Check your connection and try again." });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (!canUnpublish && !canDeleteDraft) return null;

  return (
    <div style={{ display: "grid", gap: "0.65rem", marginTop: "0.75rem", paddingTop: "0.75rem", borderTop: "1px solid var(--line)" }}>
      {feedback && feedback.tone === "error" && (
        <p className={styles.empty} role="alert">
          {feedback.text}
        </p>
      )}
      {feedback && feedback.tone === "success" && <DraftSavedNotice message={feedback.text} />}
      <div className={styles.actions}>
        {canUnpublish && (
          <button
            type="button"
            className={styles.secondary}
            disabled={busy}
            onClick={() => {
              setFeedback(null);
              setDialog("unpublish");
            }}
          >
            Unpublish
          </button>
        )}
        {canDeleteDraft && (
          <button
            type="button"
            className={styles.dangerButton}
            disabled={busy}
            onClick={() => {
              setFeedback(null);
              setDialog("delete");
            }}
          >
            Delete Draft
          </button>
        )}
      </div>

      <ConfirmDialog
        open={dialog === "unpublish"}
        title={`Unpublish "${itemName}"?`}
        description={`This creates a draft that hides "${itemName}" from the public website while keeping its CMS record and media intact. Other items are not affected. Publish on the Publishing page to make it live.`}
        confirmLabel={busy ? "Saving…" : "Save unpublish draft"}
        tone="primary"
        busy={busy}
        onConfirm={() => void runUnpublish()}
        onCancel={() => {
          if (!busy) setDialog(null);
        }}
      />

      <ConfirmDialog
        open={dialog === "delete"}
        title={`Delete draft "${itemName}"?`}
        description={
          hasPublished
            ? `This permanently deletes the unpublished draft for "${itemName}". The currently published version remains live on the website.`
            : `This permanently deletes the unpublished draft "${itemName}" from the CMS and removes it from the Publishing queue. This cannot be undone.`
        }
        confirmLabel={busy ? "Deleting…" : "Confirm Delete"}
        tone="danger"
        busy={busy}
        onConfirm={() => void runDeleteDraft()}
        onCancel={() => {
          if (!busy) setDialog(null);
        }}
      />
    </div>
  );
}

export function RestoreOriginalDirectorsButton({
  missingDirectors,
}: {
  missingDirectors: readonly { name: string; designation: string; position: number }[];
}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  if (!missingDirectors.length) return null;

  async function restore() {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      for (const director of missingDirectors) {
        const body = new URLSearchParams({
          kind: "save",
          name: director.name,
          designation: director.designation,
          position: String(director.position),
          visible: "true",
        });
        const res = await fetch("/api/admin/catalogue/leadership", {
          method: "POST",
          body,
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          setFeedback({
            tone: "error",
            text: typeof data?.message === "string" ? data.message : `Could not restore ${director.name}.`,
          });
          return;
        }
      }
      setFeedback({
        tone: "success",
        text: "Original director drafts restored. Review them below and publish on the Publishing page.",
      });
      router.refresh();
    } catch {
      setFeedback({ tone: "error", text: "Could not restore original directors. Please try again." });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "0.5rem", marginTop: "0.75rem" }}>
      <div className={styles.actions}>
        <button type="button" className={styles.button} disabled={busy} onClick={() => void restore()}>
          {busy ? "Restoring original directors…" : "Restore original directors"}
        </button>
      </div>
      {feedback && feedback.tone === "error" && (
        <p className={styles.empty} role="alert">
          {feedback.text}
        </p>
      )}
      {feedback && feedback.tone === "success" && <DraftSavedNotice message={feedback.text} />}
    </div>
  );
}
