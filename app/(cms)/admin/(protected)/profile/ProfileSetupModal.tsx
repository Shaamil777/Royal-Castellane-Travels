"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { deriveInitials } from "@/lib/cms/profile";
import styles from "./profile.module.css";

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function ProfileSetupModal({
  open,
  initialName,
  initialAvatarUrl,
  canUploadMedia,
  onCompleted,
  onSkip,
}: {
  open: boolean;
  initialName: string;
  initialAvatarUrl: string | null;
  canUploadMedia: boolean;
  onCompleted: (profile: { displayName: string; avatarUrl: string | null }) => void;
  onSkip: () => void;
}) {
  const router = useRouter();
  const titleId = useId();
  const descId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);

  const [displayName, setDisplayName] = useState(initialName);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [avatarMediaId, setAvatarMediaId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      nameRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  const busy = uploading || saving;
  const initials = deriveInitials(displayName || initialName || "Administrator");

  async function handleFileSelect(file: File | undefined) {
    if (!file || uploading) return;
    setError("");
    if (file.type && !ALLOWED_TYPES.has(file.type)) {
      setError("Choose a JPEG, PNG, or WebP image for your profile picture.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Profile picture must be 4 MiB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("alt", `${(displayName || "Administrator").trim()} profile picture`);
      const res = await fetch("/api/admin/media", {
        method: "POST",
        body: form,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || typeof data.id !== "string") {
        setError(typeof data?.message === "string" ? data.message : "Could not upload profile picture.");
        return;
      }
      setAvatarMediaId(data.id);
      setAvatarUrl(URL.createObjectURL(file));
    } catch {
      setError("Could not upload profile picture. Check your connection and try again.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || busy) return;
    const trimmed = displayName.trim();
    if (!trimmed) {
      setError("Please enter your display name.");
      nameRef.current?.focus();
      return;
    }

    inFlight.current = true;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/profile", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          displayName: trimmed,
          avatarUrl: avatarUrl?.startsWith("blob:") ? null : avatarUrl,
          avatarMediaId,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || typeof data.displayName !== "string") {
        setError(typeof data?.message === "string" ? data.message : "Could not save profile. Please try again.");
        return;
      }
      onCompleted({
        displayName: data.displayName,
        avatarUrl: typeof data.avatarUrl === "string" ? data.avatarUrl : null,
      });
      router.refresh();
    } catch {
      setError("Could not save profile. Check your connection and try again.");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <div className={styles.backdrop}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
      >
        <div className={styles.modalHeader}>
          <p className={styles.eyebrow}>Administrator Profile</p>
          <h2 id={titleId} className={styles.modalTitle}>Welcome to Royal Castellane</h2>
          <p id={descId} className={styles.modalDescription}>
            Let&apos;s set up your administrator profile before you get started.
          </p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.field}>
            Display name
            <input
              ref={nameRef}
              type="text"
              name="displayName"
              required
              maxLength={120}
              value={displayName}
              disabled={busy}
              onChange={(event) => {
                setDisplayName(event.target.value);
                setError("");
              }}
              placeholder="e.g. John Mathew"
              autoComplete="name"
            />
            <span className={styles.hint}>Shown in your Dashboard greeting and the top navigation bar.</span>
          </label>

          <div className={styles.avatarSection}>
            <div className={styles.avatarPreview} aria-hidden="true">
              {avatarUrl ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" /> : initials}
            </div>
            <div className={styles.avatarControls}>
              <strong style={{ fontSize: "0.875rem" }}>Profile picture (optional)</strong>
              <p>
                {canUploadMedia
                  ? "Upload a JPEG, PNG, or WebP photo up to 4 MiB, or continue with your initials."
                  : "Your initials will be shown as your avatar."}
              </p>
              {canUploadMedia && (
                <div className={styles.buttonRow}>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className={styles.fileInputHidden}
                    onChange={(event) => {
                      void handleFileSelect(event.target.files?.[0]);
                    }}
                  />
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                  >
                    {uploading ? "Uploading…" : avatarUrl ? "Replace picture" : "Upload picture"}
                  </button>
                  {avatarUrl && (
                    <button
                      type="button"
                      className={styles.dangerLink}
                      disabled={busy}
                      onClick={() => {
                        setAvatarUrl(null);
                        setAvatarMediaId(null);
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {error && (
            <p className={styles.feedback} data-tone="error" role="alert">
              {error}
            </p>
          )}

          <div className={styles.modalActions}>
            <button type="button" className={styles.secondaryBtn} disabled={busy} onClick={onSkip}>
              Skip for Now
            </button>
            <button type="submit" className={styles.primaryBtn} disabled={busy}>
              {saving ? "Saving profile…" : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
