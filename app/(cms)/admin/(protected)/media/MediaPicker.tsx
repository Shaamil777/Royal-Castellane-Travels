"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { MediaChoice } from "@/lib/cms/media-choices";
import { UploadForm } from "./UploadForm";
import editor from "../content/editor.module.css";
import styles from "./media.module.css";

export function MediaPicker({
  name,
  defaultValue,
  required,
  options,
  mediaKind = "image",
  "aria-describedby": describedBy,
}: {
  name: string;
  defaultValue: string;
  required?: boolean;
  options: readonly MediaChoice[];
  mediaKind?: "image" | "video";
  "aria-describedby"?: string;
}) {
  const isVideoPicker = mediaKind === "video";
  const mediaNoun = isVideoPicker ? "video" : "image";
  const headingId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);

  const [uploadedChoices, setUploadedChoices] = useState<MediaChoice[]>([]);
  const [current, setCurrent] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"browse" | "upload">("browse");
  const [draftSelection, setDraftSelection] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const [formatFilter, setFormatFilter] = useState("");
  const [stateFilter, setStateFilter] = useState("");

  const allChoices = useMemo(() => {
    const seen = new Set(options.map((o) => o.value));
    const extras = uploadedChoices.filter((o) => !seen.has(o.value));
    return [...extras, ...options];
  }, [options, uploadedChoices]);

  const selected = allChoices.find(({ value }) => value === current);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allChoices.filter((choice) => {
      if (formatFilter && choice.format !== formatFilter) return false;
      if (stateFilter && choice.state !== stateFilter) return false;
      if (!q) return true;
      const haystack = `${choice.alt ?? ""} ${choice.label} ${choice.assetKey ?? ""} ${choice.format ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [allChoices, formatFilter, query, stateFilter]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open && mode === "browse") {
      searchRef.current?.focus();
    }
  }, [open, mode]);

  const selectedPos =
    typeof selected?.focalX === "number" && typeof selected?.focalY === "number"
      ? `${selected.focalX}% ${selected.focalY}%`
      : undefined;

  useEffect(() => {
    setCurrent(defaultValue);
  }, [defaultValue]);

  useEffect(() => {
    const form = hiddenInputRef.current?.form;
    if (!form) return;
    const onReset = () => setCurrent(defaultValue);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue]);

  function applySelection(nextValue: string) {
    if (nextValue === current) return;
    setCurrent(nextValue);
    const input = hiddenInputRef.current;
    if (input) {
      input.value = nextValue;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function openModal() {
    setDraftSelection(current);
    setMode("browse");
    setOpen(true);
  }

  function closeModal() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function confirmSelection() {
    applySelection(draftSelection);
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <span className={styles.picker}>
      <input ref={hiddenInputRef} type="hidden" name={name} value={current} required={required} aria-describedby={describedBy} />

      <div className={styles.pickerControl}>
        {selected?.preview ? (
          <div className={styles.pickerPreview}>
            {selected.resourceType === "video" || isVideoPicker ? (
              <video
                src={selected.preview}
                muted
                loop
                playsInline
                controls
                preload="metadata"
                style={{ width: "8.5rem", height: "4.75rem", objectFit: "cover", borderRadius: "0.45rem", background: "#24291f" }}
              />
            ) : (
              <img
                src={selected.preview}
                alt=""
                style={selectedPos ? { objectPosition: selectedPos } : undefined}
                referrerPolicy="no-referrer"
              />
            )}
            <div className={styles.pickerMeta}>
              <strong>{selected.alt || selected.label}</strong>
              <small>
                {selected.state ? `${selected.state === "published" ? "Published" : "Draft"}` : "Selected"}
                {selected.format ? ` · ${selected.format.toUpperCase()}` : ""}
                {selected.width && selected.height ? ` · ${selected.width}×${selected.height}` : ""}
              </small>
            </div>
          </div>
        ) : (
          <span className={styles.pickerMeta}>
            <small>{current ? "Existing media reference" : `No ${mediaNoun} selected`}</small>
          </span>
        )}

        <div className={styles.pickerActions}>
          <button
            ref={triggerRef}
            type="button"
            className={styles.secondaryButton}
            onClick={openModal}
            data-media-picker-trigger={name}
          >
            {current ? `Change ${mediaNoun}` : `Choose ${mediaNoun}`}
          </button>
          {!required && current && (
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => applySelection("")}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {open && (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            className={styles.modalDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby={headingId}
          >
            <div className={styles.modalHeader}>
              <h3 id={headingId}>Select {mediaNoun}</h3>
              <div className={styles.pickerActions}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setMode(mode === "browse" ? "upload" : "browse")}
                >
                  {mode === "browse" ? "Upload new" : "Browse library"}
                </button>
                <button type="button" className={styles.secondaryButton} onClick={closeModal}>
                  Close
                </button>
              </div>
            </div>

            {mode === "browse" ? (
              <>
                <div className={styles.modalToolbar}>
                  <label>
                    Search
                    <input
                      ref={searchRef}
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Alt text or asset key"
                    />
                  </label>
                  <label>
                    Format
                    <select value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)}>
                      <option value="">All formats</option>
                      {isVideoPicker ? (
                        <>
                          <option value="mp4">MP4</option>
                          <option value="webm">WebM</option>
                        </>
                      ) : (
                        <>
                          <option value="jpg">JPEG</option>
                          <option value="png">PNG</option>
                          <option value="webp">WebP</option>
                          <option value="other">Other</option>
                        </>
                      )}
                    </select>
                  </label>
                  <label>
                    Status
                    <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
                      <option value="">All states</option>
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  </label>
                  {(query || formatFilter || stateFilter) && (
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => {
                        setQuery("");
                        setFormatFilter("");
                        setStateFilter("");
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className={styles.modalBody}>
                  {filtered.length === 0 ? (
                    <p className={editor.empty}>No media images match your current filters.</p>
                  ) : (
                    <ul className={styles.modalGrid}>
                      {filtered.map((choice) => {
                        const pos =
                          typeof choice.focalX === "number" && typeof choice.focalY === "number"
                            ? `${choice.focalX}% ${choice.focalY}%`
                            : undefined;
                        return (
                          <li key={choice.value}>
                            <button
                              type="button"
                              className={styles.modalCard}
                              aria-pressed={draftSelection === choice.value}
                              data-media-choice={choice.value}
                              onClick={() => setDraftSelection(choice.value)}
                            >
                              {choice.preview ? (
                                choice.resourceType === "video" || isVideoPicker ? (
                                  <video
                                    src={choice.preview}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    style={{ width: "100%", aspectRatio: "16 / 10", objectFit: "cover", background: "#24291f" }}
                                  />
                                ) : (
                                  <img
                                    src={choice.preview}
                                    alt=""
                                    style={pos ? { objectPosition: pos } : undefined}
                                    referrerPolicy="no-referrer"
                                  />
                                )
                              ) : (
                                <span className={styles.tileEmpty}>No preview</span>
                              )}
                              <span className={styles.tileText}>
                                <span className={styles.tileHeader}>
                                  <strong>{choice.alt || choice.label}</strong>
                                  {choice.state && (
                                    <span className={choice.state === "published" ? styles.badgePublished : styles.badgeDraft}>
                                      {choice.state === "published" ? "Published" : "Draft"}
                                    </span>
                                  )}
                                </span>
                                <small>
                                  {choice.format ? choice.format.toUpperCase() : "IMAGE"}
                                  {choice.width && choice.height ? ` · ${choice.width}×${choice.height}` : ""}
                                </small>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className={styles.modalFooter}>
                  <span className={styles.pickerMeta}>
                    <small>
                      {draftSelection
                        ? `Selected: ${allChoices.find((c) => c.value === draftSelection)?.alt || "Image"}`
                        : "Select an image above"}
                    </small>
                  </span>
                  <div className={styles.pickerActions}>
                    <button type="button" className={styles.secondaryButton} onClick={closeModal}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className={editor.button}
                      disabled={!draftSelection}
                      onClick={confirmSelection}
                    >
                      Confirm selection
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className={styles.modalBody}>
                  <p id={`${headingId}-limits`} className={editor.description}>
                    {isVideoPicker
                      ? "Upload a new MP4 or WebM video (up to 50 MiB). It will be saved as a CMS draft and selected automatically."
                      : "Upload a new JPEG, PNG, or WebP image (up to 4 MiB). It will be saved as a CMS draft and selected automatically."}
                  </p>
                  <UploadForm
                    acceptKind={isVideoPicker ? "video" : "image"}
                    limitsId={`${headingId}-limits`}
                    onUploaded={({ id, alt, url, filename, width, height, format, resourceType }) => {
                      setUploadedChoices((prev) => [
                        {
                          value: id,
                          label: `${alt || filename || `Uploaded ${mediaNoun}`} (draft)`,
                          alt,
                          preview: url,
                          width,
                          height,
                          format,
                          resourceType,
                          state: "draft",
                        },
                        ...prev,
                      ]);
                      applySelection(id);
                      setDraftSelection(id);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                  />
                </div>
                <div className={styles.modalFooter}>
                  <button type="button" className={styles.secondaryButton} onClick={() => setMode("browse")}>
                    Back to library
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </span>
  );
}
