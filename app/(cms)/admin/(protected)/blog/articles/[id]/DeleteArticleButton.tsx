"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ConfirmDialog } from "../../../ConfirmDialog";
import styles from "../../../content/editor.module.css";

export function DeleteArticleButton({
  id,
  revision,
  title,
  blockCount,
  blockSnapshot,
}: {
  id: string;
  revision: number;
  title: string;
  blockCount: number;
  blockSnapshot: string;
}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirmDelete() {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const body = new URLSearchParams({
        kind: "delete",
        id,
        revision: String(revision),
        block_snapshot: blockSnapshot,
      });
      const res = await fetch("/api/admin/blog/articles", {
        method: "POST",
        body,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.deleted !== true) {
        setError(typeof data?.message === "string" ? data.message : "Could not delete article draft. Refresh and try again.");
        return;
      }
      setOpen(false);
      router.replace("/admin/blog?result=deleted", { scroll: false });
      router.refresh();
    } catch {
      setError("Could not delete article draft. Check your connection and try again.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className={styles.card} aria-label="Danger zone">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
        <div>
          <h2 style={{ margin: 0 }}>Delete article draft</h2>
          <p className={styles.description} style={{ margin: "0.25rem 0 0" }}>
            Permanently removes this unpublished draft and its {blockCount} {blockCount === 1 ? "body block" : "body blocks"}. Referenced media remains intact.
          </p>
        </div>
        <button
          type="button"
          className={styles.dangerButton}
          disabled={busy}
          onClick={() => {
            setError("");
            setOpen(true);
          }}
        >
          Delete Draft
        </button>
      </div>

      <ConfirmDialog
        open={open}
        title={`Delete draft "${title}"?`}
        description={`This permanently deletes the unpublished draft "${title}" and its ${blockCount} ${blockCount === 1 ? "body block" : "body blocks"} and removes it from the Publishing queue. Referenced media assets will not be deleted.`}
        confirmLabel={busy ? "Deleting…" : "Confirm Delete"}
        tone="danger"
        busy={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!busy) {
            setOpen(false);
            setError("");
          }
        }}
      >
        {error && <p role="alert" className={styles.empty}>{error}</p>}
      </ConfirmDialog>
    </section>
  );
}
