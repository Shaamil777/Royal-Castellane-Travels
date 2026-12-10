"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import styles from "./media.module.css";
import editor from "../content/editor.module.css";

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function FocalPointEditor({
  id,
  revision,
  url,
  alt,
  initialFocalX,
  initialFocalY,
  editable,
}: {
  id: string;
  revision: number;
  url: string;
  alt: string;
  initialFocalX: number | null;
  initialFocalY: number | null;
  editable: boolean;
}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [fx, setFx] = useState<number | null>(initialFocalX);
  const [fy, setFy] = useState<number | null>(initialFocalY);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const activeX = fx ?? 50;
  const activeY = fy ?? 50;
  const objectPosition = fx !== null && fy !== null ? `${fx}% ${fy}%` : "50% 50%";

  function handleCanvasClick(event: MouseEvent<HTMLDivElement>) {
    if (!editable || busy) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nextX = clampPercent(((event.clientX - rect.left) / rect.width) * 100);
    const nextY = clampPercent(((event.clientY - rect.top) / rect.height) * 100);
    setFx(nextX);
    setFy(nextY);
    setStatus("");
    setError("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!editable || busy) return;
    const step = event.shiftKey ? 10 : 2;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setFx(clampPercent(activeX - step));
      setFy(activeY);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setFx(clampPercent(activeX + step));
      setFy(activeY);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setFx(activeX);
      setFy(clampPercent(activeY - step));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setFx(activeX);
      setFy(clampPercent(activeY + step));
    }
  }

  async function persist(clear: boolean) {
    if (!editable || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      const body = new URLSearchParams({
        kind: "edit",
        id,
        revision: String(revision),
      });
      if (clear) {
        body.set("clear_focal", "1");
      } else {
        body.set("focal_x", String(activeX));
        body.set("focal_y", String(activeY));
      }
      const response = await fetch("/api/admin/media", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || typeof result.revision !== "number") {
        setError(typeof result.message === "string" ? result.message : "Could not save focal point.");
        return;
      }
      if (clear) {
        setFx(null);
        setFy(null);
        setStatus("Focal point cleared (defaults to 50% 50%).");
      } else {
        setFx(activeX);
        setFy(activeY);
        setStatus(`Focal point saved (${activeX}%, ${activeY}%).`);
      }
      router.refresh();
    } catch {
      setError("Could not save focal point.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className={styles.focalSection} aria-labelledby="focal-heading">
      <div className={styles.focalHeader}>
        <h3 id="focal-heading">Focal point</h3>
        <span className={styles.focalBadge}>
          {fx !== null && fy !== null ? `${fx}% × ${fy}%` : "Default (50% × 50%)"}
        </span>
      </div>
      <p className={editor.description}>
        {editable
          ? "Click the image or use arrow keys to keep the subject visible when cropped in cards and banners."
          : "Only draft media records can edit focal coordinates."}
      </p>
      <div className={styles.focalGrid}>
        <div>
          <div
            className={styles.focalCanvas}
            onClick={handleCanvasClick}
            onKeyDown={handleKeyDown}
            tabIndex={editable ? 0 : undefined}
            role={editable ? "application" : undefined}
            aria-label={editable ? `Focal point selector, currently ${activeX}% horizontal, ${activeY}% vertical` : undefined}
          >
            <img src={url} alt={alt} referrerPolicy="no-referrer" />
            <span
              className={styles.focalMarker}
              style={{ left: `${activeX}%`, top: `${activeY}%` }}
              aria-hidden="true"
            />
          </div>
        </div>
        <div className={styles.focalPreviewWrap}>
          <span className={styles.focalPreviewLabel}>Cropped crop preview (16:9)</span>
          <div className={styles.focalCropBox}>
            <img src={url} alt="" style={{ objectPosition }} referrerPolicy="no-referrer" />
          </div>
          {editable && (
            <div className={styles.focalInputs}>
              <label>
                Horizontal (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={activeX}
                  disabled={busy}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) setFx(clampPercent(n));
                    if (fy === null) setFy(50);
                  }}
                />
              </label>
              <label>
                Vertical (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={activeY}
                  disabled={busy}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) setFy(clampPercent(n));
                    if (fx === null) setFx(50);
                  }}
                />
              </label>
            </div>
          )}
        </div>
      </div>
      {editable && (
        <div className={styles.focalActions}>
          <button type="button" className={editor.button} disabled={busy} onClick={() => void persist(false)}>
            {busy ? "Saving…" : "Save focal point"}
          </button>
          <button
            type="button"
            className={styles.secondaryButton}
            disabled={busy || (fx === null && fy === null)}
            onClick={() => void persist(true)}
          >
            Clear focal point
          </button>
        </div>
      )}
      {status && <p className={editor.empty} role="status">{status}</p>}
      {error && <p className={editor.empty} role="alert">{error}</p>}
    </section>
  );
}
