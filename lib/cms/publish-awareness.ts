export type DraftChangeKind = "addition" | "update" | "removal";

export type PendingDraftLike = {
  resource: string;
  id: string;
  naturalKey: string;
  hasPublishedCounterpart: boolean;
  changeType?: DraftChangeKind;
};

export type PendingSummary = {
  total: number;
  additions: number;
  updates: number;
  removals: number;
  affectedSections: string[];
};

const RESOURCE_TO_SECTION: Record<string, string> = {
  pages: "Website Pages",
  settings: "Website Settings",
  phones: "Website Settings",
  navigation: "Website Settings",
  sections: "Website Content",
  section_items: "Travel Gallery & Sections",
  destinations: "Destinations",
  leaders: "Leadership",
  categories: "Blog",
  articles: "Blog",
  article_blocks: "Blog",
  media: "Media Library",
};

export const CMS_DRAFTS_CHANGED_EVENT = "rc:cms-drafts-changed";
const CMS_DRAFTS_CHANNEL = "rc-cms-drafts-changed";

export function notifyDraftsChanged(drafts?: readonly PendingDraftLike[] | null): void {
  if (typeof window === "undefined") return;
  const detail = Array.isArray(drafts) ? drafts : null;
  window.dispatchEvent(new CustomEvent<readonly PendingDraftLike[] | null>(CMS_DRAFTS_CHANGED_EVENT, { detail }));
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(CMS_DRAFTS_CHANNEL);
      channel.postMessage({ type: "drafts-changed", drafts: detail });
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel errors in restricted contexts.
  }
}

export function subscribeDraftsChanged(
  listener: (drafts: readonly PendingDraftLike[] | null) => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const onEvent = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    listener(Array.isArray(detail) ? (detail as PendingDraftLike[]) : null);
  };
  window.addEventListener(CMS_DRAFTS_CHANGED_EVENT, onEvent);

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CMS_DRAFTS_CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as { type?: unknown; drafts?: unknown } | null;
        if (data?.type === "drafts-changed") {
          listener(Array.isArray(data.drafts) ? (data.drafts as PendingDraftLike[]) : null);
        }
      };
    }
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener(CMS_DRAFTS_CHANGED_EVENT, onEvent);
    try {
      channel?.close();
    } catch {
      // Ignore close errors.
    }
  };
}

/**
 * Computes real pending publication counts for the global banner, Publishing nav
 * badge, and Publishing workspace breakdown. Excludes unassigned uploaded media
 * drafts and avoids double-counting article_blocks when their parent article draft
 * is already counted.
 */
export function computePendingSummary(drafts: readonly PendingDraftLike[]): PendingSummary {
  const draftArticleIds = new Set(
    drafts.filter((d) => d.resource === "articles").map((d) => d.id.toLowerCase()),
  );
  let additions = 0;
  let updates = 0;
  let removals = 0;
  const sections = new Set<string>();

  for (const draft of drafts) {
    if (draft.resource === "media") continue;
    if (draft.resource === "article_blocks") {
      const parentArticleId = draft.naturalKey.split(":")[0]?.toLowerCase() ?? "";
      if (parentArticleId && draftArticleIds.has(parentArticleId)) continue;
    }

    const kind: DraftChangeKind =
      draft.changeType ?? (draft.hasPublishedCounterpart ? "update" : "addition");
    if (kind === "removal") removals += 1;
    else if (kind === "update") updates += 1;
    else additions += 1;

    if (draft.resource === "section_items" && draft.naturalKey.includes(":gallery:")) {
      sections.add("Travel Gallery");
    } else if (draft.resource === "pages" && draft.naturalKey === "home") {
      sections.add("Homepage");
    } else {
      sections.add(RESOURCE_TO_SECTION[draft.resource] ?? draft.resource);
    }
  }

  return {
    total: additions + updates + removals,
    additions,
    updates,
    removals,
    affectedSections: [...sections],
  };
}

export function formatPendingBreakdown(summary: PendingSummary): string {
  const parts: string[] = [];
  if (summary.additions > 0) parts.push(`${summary.additions} addition${summary.additions === 1 ? "" : "s"}`);
  if (summary.updates > 0) parts.push(`${summary.updates} update${summary.updates === 1 ? "" : "s"}`);
  if (summary.removals > 0) parts.push(`${summary.removals} removal${summary.removals === 1 ? "" : "s"}`);
  return parts.join(", ");
}
