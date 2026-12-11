"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { deriveInitials } from "@/lib/cms/profile";
import styles from "./profile.module.css";

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function ProfileEditor({
  initialDisplayName,
  initialAvatarUrl,
  initialAvatarMediaId,
  canUploadMedia,
  redirectAfterSave,
}: {
  initialDisplayName: string;
  initialAvatarUrl: string | null;
  initialAvatarMediaId: string | null;
  canUploadMedia: boolean;
  redirectAfterSave?: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);

  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [avatarMediaId, setAvatarMediaId] = useState<string | null>(initialAvatarMediaId);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const busy = uploading || saving;
  const initials = deriveInitials(displayName || initialDisplayName || "Administrator");

  async function handleFileSelect(file: File | undefined) {
    if (!file || uploading) return;
    setFeedback(null);
    if (file.type && !ALLOWED_TYPES.has(file.type)) {
      setFeedback({ tone: "error", text: "Choose a JPEG, PNG, or WebP image for your profile picture." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setFeedback({ tone: "error", text: "Profile picture must be 4 MiB or smaller." });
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
        setFeedback({
          tone: "error",
          text: typeof data?.message === "string" ? data.message : "Could not upload profile picture.",
        });
        return;
      }
      setAvatarMediaId(data.id);
      setAvatarUrl(URL.createObjectURL(file));
      setFeedback({ tone: "success", text: "Picture uploaded. Click Save profile to apply it." });
    } catch {
      setFeedback({ tone: "error", text: "Could not upload profile picture. Check your connection and try again." });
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
      setFeedback({ tone: "error", text: "Display name is required." });
      return;
    }

    inFlight.current = true;
    setSaving(true);
    setFeedback(null);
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
        setFeedback({
          tone: "error",
          text: typeof data?.message === "string" ? data.message : "Could not save profile. Please try again.",
        });
        return;
      }
      setDisplayName(data.displayName);
      setAvatarUrl(typeof data.avatarUrl === "string" ? data.avatarUrl : null);
      setAvatarMediaId(typeof data.avatarMediaId === "string" ? data.avatarMediaId : null);
      setFeedback({ tone: "success", text: "Profile updated. Your new name and avatar are active across the workspace." });
      if (redirectAfterSave) {
        router.replace(redirectAfterSave);
      }
      router.refresh();
    } catch {
      setFeedback({ tone: "error", text: "Could not save profile. Check your connection and try again." });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.avatarSection}>
        <div className={styles.avatarPreview} aria-hidden="true">
          {avatarUrl ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" /> : initials}
        </div>
        <div className={styles.avatarControls}>
          <strong style={{ fontSize: "0.9rem" }}>Profile picture</strong>
          <p>
            {canUploadMedia
              ? "Optional JPEG, PNG, or WebP photo (up to 4 MiB). When removed, your initials are displayed."
              : "Profile picture upload requires media storage and content write permissions. Your initials are displayed."}
          </p>
          <div className={styles.buttonRow}>
            {canUploadMedia && (
              <>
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
              </>
            )}
            {avatarUrl && (
              <button
                type="button"
                className={styles.dangerLink}
                disabled={busy}
                onClick={() => {
                  setAvatarUrl(null);
                  setAvatarMediaId(null);
                  setFeedback(null);
                }}
              >
                Remove picture
              </button>
            )}
          </div>
        </div>
      </div>

      <label className={styles.field}>
        Display name
        <input
          type="text"
          name="displayName"
          required
          maxLength={120}
          value={displayName}
          disabled={busy}
          onChange={(event) => setDisplayName(event.target.value)}
          placeholder="e.g. John Mathew"
          autoComplete="name"
        />
        <span className={styles.hint}>Used in the Dashboard welcome greeting and the top navigation bar.</span>
      </label>

      {feedback && (
        <p
          className={styles.feedback}
          data-tone={feedback.tone}
          role={feedback.tone === "error" ? "alert" : "status"}
        >
          {feedback.text}
        </p>
      )}

      <div className={styles.buttonRow}>
        <button type="submit" className={styles.primaryBtn} disabled={busy}>
          {saving ? "Saving changes…" : "Save profile"}
        </button>
      </div>
    </form>
  );
}
