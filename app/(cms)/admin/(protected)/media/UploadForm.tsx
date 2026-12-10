"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type KeyboardEvent } from "react";
import styles from "../content/editor.module.css";

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type UploadedMediaResult = {
  id: string;
  alt: string;
  url?: string;
  filename?: string;
  width?: number;
  height?: number;
  format?: string;
};

export function UploadForm({
  onUploaded,
  limitsId = "upload-limits",
}: {
  onUploaded?: (uploaded: UploadedMediaResult) => void;
  limitsId?: string;
} = {}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const altRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedFileName, setSelectedFileName] = useState("");

  async function upload() {
    if (inFlight.current) return;
    const file = fileRef.current?.files?.[0] ?? null;
    const alt = (altRef.current?.value ?? "").trim();

    setError("");
    setSuccess("");

    if (!file) {
      setError("Choose a JPEG, PNG, or WebP image file before uploading.");
      fileRef.current?.focus();
      return;
    }
    if (file.type && !ALLOWED_TYPES.has(file.type)) {
      setError("Unsupported file type. Choose a JPEG, PNG, or WebP image.");
      fileRef.current?.focus();
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("This image exceeds the 4 MiB limit. Choose a smaller file.");
      fileRef.current?.focus();
      return;
    }
    if (!alt) {
      setError("Enter descriptive alt text for the image before uploading.");
      altRef.current?.focus();
      return;
    }

    inFlight.current = true;
    const body = new FormData();
    body.set("file", file);
    body.set("alt", alt);

    setBusy(true);
    try {
      const response = await fetch("/api/admin/media", {
        method: "POST",
        body,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result || typeof result.id !== "string") {
        setError(
          typeof result?.message === "string"
            ? result.message
            : result?.code === "unauthenticated"
              ? "Your session expired. Sign in again to upload."
              : "The upload could not be completed. Please try again.",
        );
        return;
      }

      if (fileRef.current) fileRef.current.value = "";
      if (altRef.current) altRef.current.value = "";
      setSelectedFileName("");

      const localPreviewUrl = onUploaded && typeof URL !== "undefined" ? URL.createObjectURL(file) : undefined;
      const uploaded: UploadedMediaResult = {
        id: result.id,
        alt: typeof result.alt === "string" ? result.alt : alt,
        url: typeof result.url === "string" ? result.url : localPreviewUrl,
        filename: typeof result.filename === "string" ? result.filename : file.name,
        width: typeof result.width === "number" ? result.width : undefined,
        height: typeof result.height === "number" ? result.height : undefined,
        format: typeof result.format === "string" ? result.format : file.type.replace("image/", ""),
      };

      if (onUploaded) {
        onUploaded(uploaded);
        router.refresh();
      } else {
        setSuccess(`Uploaded "${uploaded.filename ?? "image"}" to the Media Library.`);
        router.replace("/admin/media?asset=" + encodeURIComponent(result.id) + "&result=uploaded", { scroll: false });
        router.refresh();
      }
    } catch {
      setError("The upload could not be completed. Check your connection and try again.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function onAltKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      void upload();
    }
  }

  return (
    <div role="group" aria-label="Upload image" aria-busy={busy} data-upload-form="true">
      <fieldset className={styles.formFields} disabled={busy}>
        <div className={styles.fields}>
          <label>
            Image file
            <input
              ref={fileRef}
              type="file"
              name="file"
              accept="image/jpeg,image/png,image/webp"
              aria-describedby={limitsId}
              onChange={(event) => {
                const picked = event.target.files?.[0];
                setSelectedFileName(picked ? picked.name : "");
                setError("");
                setSuccess("");
                if (picked && altRef.current && !altRef.current.value.trim()) {
                  const base = picked.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
                  if (base) altRef.current.value = base.charAt(0).toUpperCase() + base.slice(1);
                }
              }}
            />
          </label>
          <label>
            Alt text
            <input
              ref={altRef}
              type="text"
              name="alt"
              maxLength={1000}
              placeholder="Describe what appears in this image"
              onKeyDown={onAltKeyDown}
            />
          </label>
        </div>
      </fieldset>
      <div className={styles.actions}>
        <button
          className={styles.button}
          type="button"
          disabled={busy}
          onClick={() => {
            void upload();
          }}
        >
          {busy ? "Uploading…" : "Upload image"}
        </button>
        {selectedFileName && !busy && (
          <small className={styles.description}>Selected: {selectedFileName}</small>
        )}
      </div>
      {busy && <p role="status" className={styles.description}>Uploading image to media storage…</p>}
      {success && <p role="status" data-outcome="saved" className={styles.empty}>{success}</p>}
      {error && <p role="alert" className={styles.empty}>{error}</p>}
    </div>
  );
}
