export const CMS_COUNTS_CHANGED_EVENT = "rc:cms-counts-changed";
const CMS_COUNTS_CHANNEL = "rc-cms-badge-counts";

export interface CmsBadgeCounts {
  unreadEnquiries: number;
  unreadNotifications: number;
}

function normalizeCounts(value: unknown): CmsBadgeCounts | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.unreadEnquiries === "number" &&
    Number.isFinite(candidate.unreadEnquiries) &&
    typeof candidate.unreadNotifications === "number" &&
    Number.isFinite(candidate.unreadNotifications)
  ) {
    return {
      unreadEnquiries: Math.max(0, Math.floor(candidate.unreadEnquiries)),
      unreadNotifications: Math.max(0, Math.floor(candidate.unreadNotifications)),
    };
  }
  return null;
}

/**
 * Notifies WorkspaceShell (and any other open CMS tabs via BroadcastChannel)
 * that enquiry/notification badge counts changed after a confirmed server mutation.
 * When authoritative server counts are passed, listeners apply them immediately;
 * otherwise listeners re-fetch from GET /api/admin/notifications.
 */
export function notifyBadgeCountsChanged(counts?: CmsBadgeCounts | null): void {
  if (typeof window === "undefined") return;
  const normalized = normalizeCounts(counts);
  window.dispatchEvent(new CustomEvent<CmsBadgeCounts | null>(CMS_COUNTS_CHANGED_EVENT, { detail: normalized }));
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(CMS_COUNTS_CHANNEL);
      channel.postMessage({ type: "counts-changed", counts: normalized });
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel errors in restricted contexts.
  }
}

export function subscribeBadgeCountsChanged(
  listener: (counts: CmsBadgeCounts | null) => void,
): () => void {
  if (typeof window === "undefined") return () => {};

  const onWindowEvent = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    listener(normalizeCounts(detail));
  };
  window.addEventListener(CMS_COUNTS_CHANGED_EVENT, onWindowEvent);

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CMS_COUNTS_CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as { type?: unknown; counts?: unknown } | null;
        if (data?.type === "counts-changed") {
          listener(normalizeCounts(data.counts));
        }
      };
    }
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener(CMS_COUNTS_CHANGED_EVENT, onWindowEvent);
    try {
      channel?.close();
    } catch {
      // Ignore close errors.
    }
  };
}
