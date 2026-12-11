"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { EditorArea } from "@/lib/cms/website-editor";
import styles from "./editor.module.css";

export function RefreshDraftsButton({ area, label = "Refresh drafts" }: { area: EditorArea; label?: string }) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function handleRefresh() {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/admin/content/${encodeURIComponent(area)}`, {
        method: "GET",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || data.ok !== true) {
        const message =
          typeof data?.message === "string"
            ? data.message
            : response.status === 401
              ? "Your session expired. Sign in again to refresh drafts."
              : "Could not refresh drafts. Try again in a moment.";
        setFeedback({ tone: "error", text: message });
        return;
      }

      if (data.status === "ready") {
        setFeedback({ tone: "ok", text: "Drafts refreshed." });
      } else if (data.status === "published_only") {
        setFeedback({ tone: "ok", text: "No pending drafts — showing live published content." });
      } else {
        setFeedback({ tone: "ok", text: "No drafts exist yet for this section." });
      }
      router.refresh();
    } catch {
      setFeedback({ tone: "error", text: "Network error while refreshing drafts. Please try again." });
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" }}>
      <button
        type="button"
        onClick={handleRefresh}
        disabled={loading}
        className={styles.secondaryButton ?? undefined}
        style={{
          padding: "0.5rem 0.95rem",
          borderRadius: "0.5rem",
          border: "1px solid var(--cms-border, #d8d4ca)",
          background: "#ffffff",
          color: "#2b3024",
          fontWeight: 600,
          fontSize: "0.875rem",
          cursor: loading ? "wait" : "pointer",
        }}
      >
        {loading ? "Refreshing drafts…" : label}
      </button>
      {feedback && (
        <span
          role={feedback.tone === "error" ? "alert" : "status"}
          style={{
            fontSize: "0.85rem",
            color: feedback.tone === "error" ? "#991b1b" : "#3f4a36",
            fontWeight: 500,
          }}
        >
          {feedback.text}
        </span>
      )}
    </div>
  );
}
