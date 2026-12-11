"use client";

import Link from "next/link";

export function DraftSavedNotice({
  message = "Draft saved — this change is private and will not appear on your public website until you publish.",
}: {
  message?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-draft-saved-notice="true"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.75rem 1.1rem",
        marginTop: "1rem",
        padding: "0.9rem 1.15rem",
        borderRadius: "0.85rem",
        border: "1px solid #f0d7a8",
        background: "#fffbf2",
        color: "#4d330c",
        fontSize: "0.875rem",
        lineHeight: 1.5,
      }}
    >
      <span style={{ fontWeight: 500, flex: "1 1 260px" }}>{message}</span>
      <Link
        href="/admin/publish"
        prefetch={false}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.42rem",
          padding: "0.5rem 1.05rem",
          borderRadius: "0.55rem",
          border: "1px solid #dfa85c",
          background: "#ffd69f",
          color: "#1e241b",
          fontWeight: 700,
          fontSize: "0.825rem",
          textDecoration: "none",
          whiteSpace: "nowrap",
        }}
      >
        <span>Review &amp; Publish</span>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </Link>
    </div>
  );
}
