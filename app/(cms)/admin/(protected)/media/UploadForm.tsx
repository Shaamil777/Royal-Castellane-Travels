"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type KeyboardEvent } from "react";
import styles from "../content/editor.module.css";
import { BrandedFileInput } from "./BrandedFileInput";
import brandedStyles from "./BrandedFileInput.module.css";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);

export type UploadedMediaResult = {
  id: string;
  alt: string;
  url?: string;
  filename?: string;
  width?: number;
  height?: number;
  format?: string;
  resourceType?: "image" | "video";
};

function uploadWithProgress(
  body: FormData,
  onProgress: (percent: number) => void,
): Promise<{ ok: boolean; status: number; result: Record<string, unknown> | null }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/media", true);
    xhr.setRequestHeader("Accept", "application/json");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, result: parsed });
    };
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.onabort = () => reject(new Error("Upload aborted"));
    xhr.send(body);
  });
}

export function UploadForm({
  onUploaded,
  limitsId = "upload-limits",
  acceptKind = "any",
}: {
  onUploaded?: (uploaded: UploadedMediaResult) => void;
  limitsId?: string;
  acceptKind?: "image" | "video" | "any";
} = {}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const altRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const acceptAttr =
    acceptKind === "video"
      ? "video/mp4,video/webm"
      : acceptKind === "image"
        ? "image/jpeg,image/png,image/webp"
        : "image/jpeg,image/png,image/webp,video/mp4,video/webm";

  const isVideoOnly = acceptKind === "video";
  const noun = isVideoOnly ? "video" : acceptKind === "image" ? "image" : "media file";

  async function upload() {
    if (inFlight.current) return;
    const file = fileRef.current?.files?.[0] ?? null;
    const alt = (altRef.current?.value ?? "").trim();

    setError("");
    setSuccess("");

    if (!file) {
      setError(
        isVideoOnly
          ? "Choose an MP4 or WebM video file before uploading."
          : acceptKind === "image"
            ? "Choose a JPEG, PNG, or WebP image file before uploading."
            : "Choose an image (JPEG, PNG, WebP) or video (MP4, WebM) file before uploading.",
      );
      fileRef.current?.focus();
      return;
    }

    const isVideo = VIDEO_TYPES.has(file.type) || /\.(mp4|webm)$/i.test(file.name);
    const isImage = IMAGE_TYPES.has(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);

    if (isVideoOnly && !isVideo) {
      setError("Unsupported file type. Choose an MP4 or WebM video.");
      fileRef.current?.focus();
      return;
    }
    if (acceptKind === "image" && !isImage) {
      setError("Unsupported file type. Choose a JPEG, PNG, or WebP image.");
      fileRef.current?.focus();
      return;
    }
    if (acceptKind === "any" && !isImage && !isVideo) {
      setError("Unsupported file type. Choose a JPEG, PNG, WebP image or an MP4, WebM video.");
      fileRef.current?.focus();
      return;
    }
    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      setError("This video exceeds the 50 MiB limit. Compress or trim the clip before uploading.");
      fileRef.current?.focus();
      return;
    }
    if (!isVideo && file.size > MAX_IMAGE_BYTES) {
      setError("This image exceeds the 4 MiB limit. Choose a smaller file.");
      fileRef.current?.focus();
      return;
    }
    if (!alt) {
      setError(`Enter descriptive alt text for the ${noun} before uploading.`);
      altRef.current?.focus();
      return;
    }

    inFlight.current = true;
    const body = new FormData();
    body.set("file", file);
    body.set("alt", alt);

    setBusy(true);
    setProgress(0);
    try {
      const { ok, result } = await uploadWithProgress(body, setProgress);
      if (!ok || !result || typeof result.id !== "string") {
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
      setSelectedFile(null);

      const localPreviewUrl = onUploaded && typeof URL !== "undefined" ? URL.createObjectURL(file) : undefined;
      const uploaded: UploadedMediaResult = {
        id: result.id,
        alt: typeof result.alt === "string" ? result.alt : alt,
        url: typeof result.url === "string" ? result.url : localPreviewUrl,
        filename: typeof result.filename === "string" ? result.filename : file.name,
        width: typeof result.width === "number" ? result.width : undefined,
        height: typeof result.height === "number" ? result.height : undefined,
        format:
          typeof result.format === "string"
            ? result.format
            : isVideo
              ? file.type.replace("video/", "") || "mp4"
              : file.type.replace("image/", ""),
        resourceType: result.resource_type === "video" || isVideo ? "video" : "image",
      };

      if (onUploaded) {
        onUploaded(uploaded);
        router.refresh();
      } else {
        setSuccess(`Uploaded "${uploaded.filename ?? noun}" to the Media Library.`);
        const tabParam = uploaded.resourceType === "video" ? "tab=videos&" : "";
        router.replace(`/admin/media?${tabParam}asset=${encodeURIComponent(result.id)}&result=uploaded`, { scroll: false });
        router.refresh();
      }
    } catch {
      setError("The upload could not be completed. Check your connection and try again.");
    } finally {
      inFlight.current = false;
      setBusy(false);
      setProgress(null);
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
    <div role="group" aria-label={isVideoOnly ? "Upload video" : "Upload image"} aria-busy={busy} data-upload-form="true">
      <fieldset className={styles.formFields} disabled={busy}>
        <div className={styles.fields}>
          <BrandedFileInput
            inputRef={fileRef}
            kind={acceptKind}
            accept={acceptAttr}
            disabled={busy}
            describedBy={limitsId}
            selectedFile={selectedFile}
            onFileChange={(picked) => {
              setSelectedFile(picked);
              setError("");
              setSuccess("");
              if (picked && altRef.current && !altRef.current.value.trim()) {
                const base = picked.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
                if (base) altRef.current.value = base.charAt(0).toUpperCase() + base.slice(1);
              }
            }}
          />
          <label>
            {isVideoOnly ? "Video description" : "Alt text"}
            <input
              ref={altRef}
              type="text"
              name="alt"
              maxLength={1000}
              placeholder={isVideoOnly ? "Describe the footage (e.g. Aerial Kerala backwaters at sunrise)" : "Describe what appears in this image"}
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
          {busy
            ? progress !== null && progress > 0 && progress < 100
              ? `Uploading (${progress}%)…`
              : "Uploading…"
            : isVideoOnly
              ? "Upload video"
              : acceptKind === "image"
                ? "Upload image"
                : "Upload media"}
        </button>
      </div>
      {busy && (
        <div role="status">
          <p className={styles.description}>
            {progress !== null && progress > 0
              ? `Uploading ${noun} to Cloudinary (${progress}%)…`
              : `Uploading ${noun} to media storage…`}
          </p>
          {progress !== null && (
            <div className={brandedStyles.progressTrack} aria-hidden="true">
              <div className={brandedStyles.progressFill} style={{ width: `${Math.max(4, progress)}%` }} />
            </div>
          )}
        </div>
      )}
      {success && <p role="status" data-outcome="saved" className={styles.empty}>{success}</p>}
      {error && <p role="alert" className={styles.empty}>{error}</p>}
    </div>
  );
}
