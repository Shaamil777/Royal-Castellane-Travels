"use client";

import { useId, type ChangeEvent, type RefObject } from "react";
import styles from "./BrandedFileInput.module.css";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileExtLabel(file: File): string {
  const fromName = file.name.split(".").pop()?.toUpperCase();
  if (fromName && fromName.length <= 5) return fromName;
  const fromType = file.type.split("/").pop()?.toUpperCase();
  return fromType || "FILE";
}

export function BrandedFileInput({
  inputRef,
  kind = "any",
  accept,
  name = "file",
  disabled = false,
  describedBy,
  selectedFile,
  onFileChange,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  kind?: "image" | "video" | "any";
  accept: string;
  name?: string;
  disabled?: boolean;
  describedBy?: string;
  selectedFile: File | null;
  onFileChange: (file: File | null) => void;
}) {
  const inputId = useId();
  const fieldLabel =
    kind === "video" ? "Video file" : kind === "image" ? "Image file" : "Image or video file";
  const buttonLabel =
    selectedFile
      ? kind === "video"
        ? "Change Video"
        : kind === "image"
          ? "Change Image"
          : "Change File"
      : kind === "video"
        ? "Choose Video"
        : kind === "image"
          ? "Choose Image"
          : "Choose Media";
  const emptyHint =
    kind === "video"
      ? "MP4 or WebM, up to 50 MiB"
      : kind === "image"
        ? "JPEG, PNG or WebP, up to 4 MiB"
        : "Images up to 4 MiB · Videos up to 50 MiB";

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onFileChange(event.target.files?.[0] ?? null);
  }

  return (
    <div className={styles.wrapper}>
      <span className={styles.fieldLabel}>{fieldLabel}</span>
      <div
        className={styles.control}
        data-media-kind={kind}
        data-selected={selectedFile ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
      >
        <input
          ref={inputRef}
          id={inputId}
          className={styles.nativeInput}
          type="file"
          name={name}
          accept={accept}
          disabled={disabled}
          aria-describedby={describedBy}
          onChange={handleChange}
        />
        <label htmlFor={inputId} className={styles.trigger} data-branded-trigger="true" data-media-kind={kind}>
          {kind === "video" ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="2" y="5" width="14" height="14" rx="2" />
              <path d="m16 10 6-3v10l-6-3v-4Z" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="m21 15-5-5L5 21" />
            </svg>
          )}
          <span>{buttonLabel}</span>
        </label>

        <div className={styles.fileMeta}>
          {selectedFile ? (
            <>
              <span className={styles.fileName} title={selectedFile.name}>{selectedFile.name}</span>
              <span className={styles.formatBadge}>{fileExtLabel(selectedFile)}</span>
              <span className={styles.sizeLabel}>{formatBytes(selectedFile.size)}</span>
            </>
          ) : (
            <span className={styles.placeholder}>{emptyHint}</span>
          )}
        </div>
      </div>
    </div>
  );
}
