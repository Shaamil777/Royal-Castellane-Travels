"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { MediaChoice } from "@/lib/cms/media-choices";
import { notifyDraftsChanged } from "@/lib/cms/publish-awareness";
import { DraftSavedNotice } from "../DraftSavedNotice";
import { MediaPicker } from "../media/MediaPicker";
import styles from "./editor.module.css";

export function HeroMediaPanel({
  draftId,
  draftRevision,
  pageTitle,
  initialHeroMediaId,
  initialHeroVideoMediaId,
  initialHeroVideoEnabled,
  isDraft,
  hasPublished,
  imageOptions,
  videoOptions,
}: {
  draftId?: string;
  draftRevision?: number;
  pageTitle: string;
  initialHeroMediaId: string;
  initialHeroVideoMediaId: string;
  initialHeroVideoEnabled: boolean;
  isDraft: boolean;
  hasPublished: boolean;
  imageOptions: readonly MediaChoice[];
  videoOptions: readonly MediaChoice[];
}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const activeIdRef = useRef<string | undefined>(draftId);
  const latestRevRef = useRef<number>(draftRevision ?? 0);

  const [mode, setMode] = useState<"image" | "video">(initialHeroVideoEnabled ? "video" : "image");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "saved" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (draftId !== undefined) activeIdRef.current = draftId;
    if (draftRevision !== undefined) latestRevRef.current = draftRevision;
  }, [draftId, draftRevision]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;

    const formData = new FormData(event.currentTarget);
    const heroMediaId = String(formData.get("hero_media_id") ?? "").trim();
    const heroVideoMediaId = String(formData.get("hero_video_media_id") ?? "").trim();

    if (mode === "video" && !heroVideoMediaId) {
      setFeedback({ tone: "error", text: "Select or upload an MP4 or WebM video before enabling Video mode." });
      return;
    }

    const params = new URLSearchParams({ kind: "page" });
    if (activeIdRef.current) {
      params.set("id", activeIdRef.current);
      params.set("revision", String(latestRevRef.current));
    } else {
      params.set("title", pageTitle || "Royal Castellane Holidays");
      params.set("visible", "true");
    }

    params.set("hero_media_id", heroMediaId);
    params.set("hero_video_enabled", mode === "video" ? "true" : "false");
    if (mode === "video") {
      params.set("hero_video_media_id", heroVideoMediaId);
    } else if (heroVideoMediaId) {
      params.set("hero_video_media_id", heroVideoMediaId);
    }

    inFlight.current = true;
    setPending(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/admin/content/home", {
        method: "POST",
        body: params,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const outcome = await response.json().catch(() => null);
      if (!response.ok || !outcome || !Number.isInteger(outcome.revision)) {
        const message =
          typeof outcome?.message === "string"
            ? outcome.message
            : outcome?.code === "invalid" && mode === "video"
              ? "Hero video settings require applying pending database migration 20261208120000_cms_hero_video_and_media.sql. Static Image mode can be saved immediately."
              : outcome?.code === "conflict"
                ? "The homepage draft changed in another tab. Refresh drafts and try again."
                : "Could not save hero media draft. Try again in a moment.";
        setFeedback({ tone: "error", text: message });
        return;
      }

      const createdId = response.headers.get("X-CMS-Draft-Id");
      if (!activeIdRef.current && createdId) activeIdRef.current = createdId;
      latestRevRef.current = outcome.revision;
      setFeedback({
        tone: "saved",
        text:
          mode === "video"
            ? "Hero video draft saved successfully. This change is not live on your website yet. Go to Publishing to review and publish your pending changes."
            : "Hero image draft saved successfully. This change is not live on your website yet. Go to Publishing to review and publish your pending changes.",
      });
      notifyDraftsChanged();
      router.refresh();
    } catch {
      setFeedback({ tone: "error", text: "Network error while saving hero media draft." });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <section id="hero-media" className={styles.card} aria-labelledby="hero-media-heading">
      <div className={styles.sectionTop}>
        <div>
          <h2 id="hero-media-heading">Hero Media</h2>
          <p className={styles.description}>
            Choose whether the homepage hero displays a static photograph or a muted, looping background video. The hero headline, tagline, Google rating, and CTA layout remain untouched.
          </p>
        </div>
        <span className={styles.statusBadge} data-tone={isDraft ? "draft" : hasPublished ? "live" : "hidden"}>
          {isDraft ? "Draft update pending" : hasPublished ? "Live on website" : "Not configured"}
        </span>
      </div>

      <form onSubmit={handleSubmit} className={styles.form}>
        <div role="radiogroup" aria-label="Hero media mode" style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginBottom: "1rem" }}>
          <button
            type="button"
            role="radio"
            aria-checked={mode === "image"}
            onClick={() => setMode("image")}
            style={{
              padding: "0.55rem 1.05rem",
              borderRadius: "0.5rem",
              border: mode === "image" ? "2px solid #5B634F" : "1px solid #d8d4ca",
              background: mode === "image" ? "#5B634F" : "#ffffff",
              color: mode === "image" ? "#ffffff" : "#2b3024",
              fontWeight: 600,
              fontSize: "0.875rem",
              cursor: "pointer",
            }}
          >
            Static Image Mode
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === "video"}
            onClick={() => setMode("video")}
            style={{
              padding: "0.55rem 1.05rem",
              borderRadius: "0.5rem",
              border: mode === "video" ? "2px solid #5B634F" : "1px solid #d8d4ca",
              background: mode === "video" ? "#5B634F" : "#ffffff",
              color: mode === "video" ? "#ffffff" : "#2b3024",
              fontWeight: 600,
              fontSize: "0.875rem",
              cursor: "pointer",
            }}
          >
            Background Video Mode
          </button>
        </div>

        <div className={styles.fields}>
          <div className={styles.wide}>
            <span>{mode === "video" ? "Poster & Fallback Image" : "Hero Background Image"}</span>
            <MediaPicker
              name="hero_media_id"
              defaultValue={initialHeroMediaId}
              options={imageOptions}
              mediaKind="image"
            />
            <small>
              {mode === "video"
                ? "Displayed immediately while the video loads, and automatically used as a fallback for reduced motion, Data Saver, or unsupported playback."
                : "Full-bleed background photograph shown behind the homepage hero text."}
            </small>
          </div>

          <div className={styles.wide} style={{ display: mode === "video" ? undefined : "none" }}>
            <span>Hero Background Video (MP4 / WebM)</span>
            <MediaPicker
              name="hero_video_media_id"
              defaultValue={initialHeroVideoMediaId}
              options={videoOptions}
              mediaKind="video"
            />
            <small>
              Upload a muted MP4 or WebM travel clip (up to 50 MiB) or choose one from the Media Library. Plays muted, looped, and inline behind the hero foreground.
            </small>
          </div>
        </div>

        <div className={styles.actions}>
          <button type="submit" disabled={pending} className={styles.button}>
            {pending ? "Saving hero draft…" : "Save hero media draft"}
          </button>
          <Link href={mode === "video" ? "/admin/media?tab=videos" : "/admin/media"} className={styles.secondary}>
            {mode === "video" ? "Open Video Library" : "Open Image Library"}
          </Link>
          <Link href="/admin/publish" className={styles.secondary}>
            <span>Go to Publishing</span>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
          {feedback && feedback.tone === "error" && (
            <div className={styles.feedback}>
              <p role="alert">{feedback.text}</p>
            </div>
          )}
        </div>
        {feedback && feedback.tone === "saved" && <DraftSavedNotice message={feedback.text} />}
      </form>
    </section>
  );
}
