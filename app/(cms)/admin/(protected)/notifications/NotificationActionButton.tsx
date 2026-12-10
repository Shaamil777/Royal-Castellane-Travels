"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { notifyBadgeCountsChanged } from "@/lib/cms/badge-sync";
import styles from "../workspace.module.css";

export function NotificationActionButton({
  action,
  notificationId,
  label,
  busyLabel,
}: {
  action: "mark_read" | "mark_unread" | "mark_all_read";
  notificationId?: string;
  label: string;
  busyLabel: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleClick() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const body = new URLSearchParams({ action });
      if (notificationId) body.set("notificationId", notificationId);
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        body,
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        unreadEnquiries?: number;
        unreadNotifications?: number;
      } | null;

      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "Unable to update notification status.");
        return;
      }

      if (typeof data.unreadEnquiries === "number" && typeof data.unreadNotifications === "number") {
        notifyBadgeCountsChanged({
          unreadEnquiries: data.unreadEnquiries,
          unreadNotifications: data.unreadNotifications,
        });
      } else {
        notifyBadgeCountsChanged();
      }
      router.refresh();
    } catch {
      setError("Unable to update notification status.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "0.3rem", justifyItems: "end" }}>
      <button
        type="button"
        className={styles.secondaryBtn}
        disabled={pending}
        onClick={() => void handleClick()}
      >
        {pending ? busyLabel : label}
      </button>
      {error && (
        <span role="alert" style={{ fontSize: "0.78rem", color: "#c0392b", fontWeight: 600 }}>
          {error}
        </span>
      )}
    </div>
  );
}
