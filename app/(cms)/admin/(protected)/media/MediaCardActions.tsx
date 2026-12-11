"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ConfirmDialog } from "../ConfirmDialog";
import styles from "./media.module.css";

export function CopyUrlButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      className={styles.cardAction}
      onClick={() => {
        void handleCopy();
      }}
    >
      {copied ? "Copied" : "Copy URL"}
    </button>
  );
}

export function DeleteMediaButton({
  id,
  revision,
  filename,
  hasStorageFile,
  deletingPending,
  returnPath,
  compact = false,
}: {
  id: string;
  revision: number;
  filename: string;
  hasStorageFile: boolean;
  deletingPending?: boolean;
  returnPath?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirmDelete() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const body = new URLSearchParams({
        kind: "delete",
        id,
        revision: String(revision),
      });
      const response = await fetch("/api/admin/media", {
        method: "POST",
        body,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const outcome = await response.json().catch(() => null);
      if (!response.ok || outcome?.deleted !== true) {
        setError(
          typeof outcome?.message === "string"
            ? outcome.message
            : outcome?.code === "conflict"
              ? "This image is now in use or was modified. Refresh and check its usage before deleting."
              : "The image could not be deleted right now. Please try again.",
        );
        return;
      }
      setOpen(false);
      if (returnPath) {
        router.replace(returnPath + (returnPath.includes("?") ? "&" : "?") + "result=deleted", { scroll: false });
      }
      router.refresh();
    } catch {
      setError("The image could not be deleted right now. Check your connection and try again.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={compact ? styles.cardActionDanger : styles.dangerButton}
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        {deletingPending ? "Retry delete" : "Delete"}
      </button>
      <ConfirmDialog
        open={open}
        title={deletingPending ? `Retry deleting "${filename}"?` : `Delete "${filename}"?`}
        description={
          hasStorageFile
            ? "This unused draft image will be permanently removed from the Media Library and image storage. Live website content is not affected."
            : "This unused draft record will be removed from the Media Library. Any built-in repository asset remains intact."
        }
        confirmLabel={busy ? "Deleting…" : "Delete image"}
        tone="danger"
        busy={busy}
        onConfirm={() => {
          void confirmDelete();
        }}
        onCancel={() => {
          if (!busy) {
            setOpen(false);
            setError("");
          }
        }}
      >
        {error && <p role="alert" className={styles.dialogError}>{error}</p>}
      </ConfirmDialog>
    </>
  );
}
