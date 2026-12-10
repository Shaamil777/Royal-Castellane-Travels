"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function DraftPreviewBanner() {
  const router = useRouter();
  const [exiting, setExiting] = useState(false);

  async function exitPreview() {
    setExiting(true);
    try {
      await fetch("/api/admin/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disable" }),
      });
    } finally {
      router.refresh();
      window.location.reload();
    }
  }

  return (
    <div
      role="region"
      aria-label="Draft preview notice"
      style={{
        position: "sticky",
        top: 0,
        zIndex: 9999,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.75rem",
        padding: "0.65rem 1.25rem",
        background: "#24291F",
        color: "#FFD69F",
        borderBottom: "2px solid #FFD69F",
        fontSize: "0.9rem",
      }}
    >
      <span>
        <strong>Draft Preview Active:</strong> You are viewing unpublished CMS drafts. Public visitors still see the published site.
      </span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.75rem" }}>
        <Link href="/admin/publish" style={{ color: "#FFFFFF", textDecoration: "underline" }}>
          Back to Publishing
        </Link>
        <button
          type="button"
          onClick={exitPreview}
          disabled={exiting}
          style={{
            padding: "0.35rem 0.85rem",
            borderRadius: "999px",
            border: "1px solid #FFD69F",
            background: "#FFD69F",
            color: "#24291F",
            fontWeight: 600,
            cursor: exiting ? "wait" : "pointer",
          }}
        >
          {exiting ? "Exiting..." : "Exit Preview"}
        </button>
      </span>
    </div>
  );
}
