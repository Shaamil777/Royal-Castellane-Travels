"use client";

import { useRef, useState } from "react";
import type { DraftSummaryItem, PublicSnapshotSummary, SnapshotStatus } from "@/lib/cms/publish";
import { computePendingSummary, notifyDraftsChanged } from "@/lib/cms/publish-awareness";
import { ConfirmDialog } from "../ConfirmDialog";
import styles from "./publish.module.css";

const RESOURCE_LABELS: Record<string, string> = {
  pages: "Website Page",
  settings: "Website Settings",
  sections: "Page Section",
  section_items: "Section Item",
  destinations: "Destination",
  leaders: "Leadership",
  articles: "Blog Article",
  article_blocks: "Article Block",
  categories: "Blog Category",
  media: "Media Asset",
  phones: "Phone Number",
  navigation: "Navigation Link",
};

const STATUS_LABELS: Record<SnapshotStatus, string> = {
  active: "Live now",
  superseded: "Previous version",
  rolled_back: "Rolled back",
  unpublished: "Unpublished",
  in_progress: "Publishing",
  failed: "Failed",
};

const ERROR_MESSAGES: Record<string, string> = {
  unauthenticated: "Your session expired. Sign in again to continue.",
  forbidden: "Your account does not have permission to perform publishing actions.",
  invalid: "Check your release note or draft selection and try again.",
  missing: "The selected snapshot or its storage artifact could not be found. Refresh and choose another snapshot.",
  conflict: "Another publish or rollback completed first, or the active snapshot changed. Refresh status and try again.",
  unavailable: "The publishing service is temporarily unavailable. Try again in a moment.",
};

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

function formatTimestamp(iso: string | null): string {
  if (!iso) return "—";
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? dateFormatter.format(new Date(parsed)) : iso;
}

function shortHash(hash: string): string {
  return hash.length > 16 ? `${hash.slice(0, 12)}…${hash.slice(-4)}` : hash;
}

export function PublishWorkspace({
  initialActive,
  initialHistory,
  initialDrafts = [],
  initialError,
  canPublish,
}: {
  initialActive: PublicSnapshotSummary | null;
  initialHistory: PublicSnapshotSummary[];
  initialDrafts?: DraftSummaryItem[];
  initialError: string | null;
  canPublish: boolean;
}) {
  const [activeSnapshot, setActiveSnapshot] = useState<PublicSnapshotSummary | null>(initialActive);
  const [history, setHistory] = useState<PublicSnapshotSummary[]>(initialHistory);
  const [drafts, setDrafts] = useState<DraftSummaryItem[]>(initialDrafts);
  const [selectedDraftIds, setSelectedDraftIds] = useState<Set<string>>(() => new Set());
  const [changeSummary, setChangeSummary] = useState("");
  const [confirmingPublish, setConfirmingPublish] = useState(false);
  const [rollbackTargetId, setRollbackTargetId] = useState<string | null>(null);
  const [rollbackSummary, setRollbackSummary] = useState("");
  const [confirmingUnpublish, setConfirmingUnpublish] = useState(false);
  const [unpublishSummary, setUnpublishSummary] = useState("");
  const [pendingAction, setPendingAction] = useState<"publish" | "rollback" | "unpublish" | "refresh" | "preview" | null>(null);
  const [actionStage, setActionStage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(
    initialError ? { tone: "error", text: initialError } : null,
  );
  const inFlight = useRef(false);

  const selectedDraftList = drafts.filter((d) => selectedDraftIds.has(`${d.resource}:${d.id}`));
  const pendingBreakdown = computePendingSummary(drafts);

  async function refreshState(): Promise<DraftSummaryItem[] | null> {
    const res = await fetch("/api/admin/publish", {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || typeof data !== "object") {
      const code = typeof data?.code === "string" ? data.code : "unavailable";
      throw new Error(ERROR_MESSAGES[code] ?? ERROR_MESSAGES.unavailable);
    }
    setActiveSnapshot(data.activeSnapshot ?? null);
    if (Array.isArray(data.history)) {
      setHistory(data.history);
    }
    if (Array.isArray(data.drafts)) {
      const nextDrafts = data.drafts as DraftSummaryItem[];
      setDrafts(nextDrafts);
      setSelectedDraftIds((prev) => {
        const validKeys = new Set(nextDrafts.map((d) => `${d.resource}:${d.id}`));
        return new Set([...prev].filter((k) => validKeys.has(k)));
      });
      return nextDrafts;
    }
    return null;
  }

  async function handleManualRefresh() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPendingAction("refresh");
    setFeedback(null);
    try {
      const nextDrafts = await refreshState();
      if (nextDrafts) notifyDraftsChanged(nextDrafts);
      setFeedback({ tone: "info", text: "Publishing status and draft queue refreshed." });
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : ERROR_MESSAGES.unavailable,
      });
    } finally {
      inFlight.current = false;
      setPendingAction(null);
    }
  }

  async function confirmPublish() {
    if (inFlight.current || !canPublish) return;
    inFlight.current = true;
    setPendingAction("publish");
    setActionStage("Validating & publishing snapshot…");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/publish", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          kind: "publish",
          changeSummary,
          expectedActiveSnapshotId: activeSnapshot?.id ?? "",
          ...(selectedDraftList.length > 0
            ? {
                selectedDrafts: selectedDraftList.map((d) => ({ resource: d.resource, id: d.id })),
                expectedRevisions: Object.fromEntries(selectedDraftList.map((d) => [d.id, d.revision])),
              }
            : {}),
        }),
      });
      const outcome = await res.json().catch(() => null);
      if (!res.ok) {
        const code = typeof outcome?.code === "string" ? outcome.code : "unavailable";
        const msg =
          (code === "invalid" || code === "conflict") && typeof outcome?.message === "string"
            ? outcome.message
            : (ERROR_MESSAGES[code] ?? ERROR_MESSAGES.unavailable);
        setFeedback({ tone: "error", text: `Publishing failed: ${msg}` });
        return;
      }

      const submittedSummary = changeSummary.trim();
      const publishedAt =
        typeof outcome?.publishedAt === "string" ? outcome.publishedAt : new Date().toISOString();
      const confirmedSnapshot: PublicSnapshotSummary | null =
        typeof outcome?.snapshotId === "string" && typeof outcome?.snapshotKey === "string"
          ? {
              id: outcome.snapshotId,
              snapshotKey: outcome.snapshotKey,
              snapshotHash: typeof outcome.snapshotHash === "string" ? outcome.snapshotHash : "",
              schemaVersion: typeof outcome.schemaVersion === "number" ? outcome.schemaVersion : 1,
              status: "active",
              changeSummary: submittedSummary,
              publishedAt,
              activatedAt: publishedAt,
              deactivatedAt: null,
              cacheArtifactWritten: Boolean(outcome.cacheArtifactWritten),
            }
          : null;

      if (confirmedSnapshot) {
        setActiveSnapshot(confirmedSnapshot);
        setHistory((prev) => [
          confirmedSnapshot,
          ...prev
            .filter((item) => item.id !== confirmedSnapshot.id)
            .map((item) =>
              item.status === "active"
                ? { ...item, status: "superseded" as const, deactivatedAt: publishedAt }
                : item,
            ),
        ]);
      }

      const promotedKeys = new Set<string>(
        Array.isArray(outcome?.promotedDrafts)
          ? (outcome.promotedDrafts as Array<{ resource?: string; id?: string }>)
              .filter((p) => typeof p?.resource === "string" && typeof p?.id === "string")
              .map((p) => `${p.resource}:${p.id!.toLowerCase()}`)
          : selectedDraftList.map((d) => `${d.resource}:${d.id.toLowerCase()}`),
      );
      const remainingDrafts =
        promotedKeys.size > 0
          ? drafts.filter((d) => !promotedKeys.has(`${d.resource}:${d.id.toLowerCase()}`))
          : drafts;

      setDrafts(remainingDrafts);
      setSelectedDraftIds(new Set());
      setConfirmingPublish(false);
      setChangeSummary("");
      notifyDraftsChanged(remainingDrafts);
      setFeedback({
        tone: "success",
        text:
          outcome?.revalidated === false
            ? "Snapshot published to the database. Public website cache refresh will complete within 60 seconds."
            : "Your changes are now live on the public website.",
      });
    } catch {
      setFeedback({ tone: "error", text: ERROR_MESSAGES.unavailable });
    } finally {
      inFlight.current = false;
      setPendingAction(null);
      setActionStage(null);
    }
  }

  async function confirmRollback(targetId: string) {
    if (inFlight.current || !canPublish) return;
    inFlight.current = true;
    setPendingAction("rollback");
    setActionStage("Restoring snapshot…");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/publish/rollback", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          targetSnapshotId: targetId,
          changeSummary: rollbackSummary,
          expectedActiveSnapshotId: activeSnapshot?.id ?? "",
        }),
      });
      const outcome = await res.json().catch(() => null);
      if (!res.ok) {
        const code = typeof outcome?.code === "string" ? outcome.code : "unavailable";
        const msg =
          (code === "invalid" || code === "conflict" || code === "missing") && typeof outcome?.message === "string"
            ? outcome.message
            : (ERROR_MESSAGES[code] ?? ERROR_MESSAGES.unavailable);
        setFeedback({ tone: "error", text: msg });
        return;
      }

      const activatedAt =
        typeof outcome?.activatedAt === "string" ? outcome.activatedAt : new Date().toISOString();
      const restoredId = typeof outcome?.restoredSnapshotId === "string" ? outcome.restoredSnapshotId : targetId;
      const existingTarget = history.find((item) => item.id === restoredId);
      const restoredSummary: PublicSnapshotSummary = existingTarget
        ? {
            ...existingTarget,
            status: "active",
            activatedAt,
            deactivatedAt: null,
            cacheArtifactWritten: Boolean(outcome?.cacheArtifactWritten ?? existingTarget.cacheArtifactWritten),
          }
        : {
            id: restoredId,
            snapshotKey: typeof outcome?.snapshotKey === "string" ? outcome.snapshotKey : "",
            snapshotHash: typeof outcome?.snapshotHash === "string" ? outcome.snapshotHash : "",
            schemaVersion: typeof outcome?.schemaVersion === "number" ? outcome.schemaVersion : 1,
            status: "active",
            changeSummary: rollbackSummary.trim(),
            publishedAt: activatedAt,
            activatedAt,
            deactivatedAt: null,
            cacheArtifactWritten: Boolean(outcome?.cacheArtifactWritten),
          };

      setActiveSnapshot(restoredSummary);
      setHistory((prev) =>
        prev.map((item) => {
          if (item.id === restoredSummary.id) return restoredSummary;
          if (item.status === "active") {
            return { ...item, status: "rolled_back" as const, deactivatedAt: activatedAt };
          }
          return item;
        }),
      );
      setRollbackTargetId(null);
      setRollbackSummary("");
      setFeedback({
        tone: "success",
        text:
          outcome?.revalidated === false
            ? "Previous snapshot restored. Public website cache will refresh within 60 seconds."
            : "Previous website version restored and live now.",
      });
    } catch {
      setFeedback({ tone: "error", text: ERROR_MESSAGES.unavailable });
    } finally {
      inFlight.current = false;
      setPendingAction(null);
      setActionStage(null);
    }
  }

  async function confirmUnpublish() {
    if (inFlight.current || !canPublish || !activeSnapshot) return;
    inFlight.current = true;
    setPendingAction("unpublish");
    setActionStage("Unpublishing live content…");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/publish/unpublish", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          changeSummary: unpublishSummary,
          expectedActiveSnapshotId: activeSnapshot.id,
        }),
      });
      const outcome = await res.json().catch(() => null);
      if (!res.ok) {
        const code = typeof outcome?.code === "string" ? outcome.code : "unavailable";
        const msg =
          (code === "invalid" || code === "conflict" || code === "missing") && typeof outcome?.message === "string"
            ? outcome.message
            : (ERROR_MESSAGES[code] ?? ERROR_MESSAGES.unavailable);
        setFeedback({ tone: "error", text: msg });
        return;
      }

      const deactivatedAt =
        typeof outcome?.deactivatedAt === "string" ? outcome.deactivatedAt : new Date().toISOString();
      const unpublishedId =
        typeof outcome?.unpublishedSnapshotId === "string" ? outcome.unpublishedSnapshotId : activeSnapshot.id;
      setActiveSnapshot(null);
      setHistory((prev) =>
        prev.map((item) =>
          item.id === unpublishedId || item.status === "active"
            ? { ...item, status: "unpublished" as const, deactivatedAt }
            : item,
        ),
      );
      setConfirmingUnpublish(false);
      setUnpublishSummary("");
      setFeedback({
        tone: "success",
        text:
          outcome?.revalidated === false
            ? "Live snapshot unpublished (drafts preserved). Public cache refresh will complete within 60 seconds."
            : "Live snapshot unpublished. Public website now serves the static baseline while all drafts remain intact.",
      });
    } catch {
      setFeedback({ tone: "error", text: ERROR_MESSAGES.unavailable });
    } finally {
      inFlight.current = false;
      setPendingAction(null);
      setActionStage(null);
    }
  }

  const busy = pendingAction !== null;
  const hasUnpublishedHistory = !activeSnapshot && history.some((item) => item.status === "unpublished");
  const isRolledBackActive = Boolean(
    activeSnapshot?.activatedAt &&
      activeSnapshot.publishedAt &&
      Date.parse(activeSnapshot.activatedAt) > Date.parse(activeSnapshot.publishedAt) + 100,
  );

  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>Release Management</span>
          <h1>Publishing Centre</h1>
          <p>
            {canPublish
              ? "Review private drafts, publish verified updates to your live website, or safely restore any previous release."
              : "Inspect the currently active published website snapshot."}
          </p>
        </div>
        <button
          type="button"
          className={styles.secondary}
          onClick={handleManualRefresh}
          disabled={busy}
        >
          {pendingAction === "refresh" ? "Refreshing…" : "Refresh status"}
        </button>
      </header>

      {feedback && (
        <div
          className={styles.banner}
          data-tone={feedback.tone}
          role={feedback.tone === "error" ? "alert" : "status"}
          aria-live={feedback.tone === "error" ? "assertive" : "polite"}
        >
          {feedback.text}
        </div>
      )}

      {/* Stage 1: Pending Changes & Publish Release */}
      {canPublish && (
        <section className={styles.releaseCard} aria-labelledby="publish-controls-heading">
          <div className={styles.cardHeader}>
            <div>
              <span className={styles.stepTag}>Step 1 · Review &amp; Release</span>
              <h2 id="publish-controls-heading">Pending Website Changes</h2>
            </div>
            <span
              className={styles.statusBadge}
              data-status={
                pendingAction === "publish"
                  ? "in_progress"
                  : drafts.length > 0
                    ? "pending"
                    : activeSnapshot
                      ? "active"
                      : "none"
              }
            >
              {pendingAction === "publish"
                ? (actionStage ?? "Publishing…")
                : selectedDraftList.length > 0
                  ? `${selectedDraftList.length} selected for release`
                  : drafts.length > 0
                    ? `${drafts.length} unpublished ${drafts.length === 1 ? "draft" : "drafts"}`
                    : activeSnapshot
                      ? "All changes published"
                      : "No snapshot yet"}
            </span>
          </div>

          <p className={styles.description}>
            Saving a draft in the studio never changes your public website. Review the pending items below, select the
            updates you want to release, and publish when ready.
          </p>

          {drafts.length > 0 ? (
            <div className={styles.manifestBox}>
              <div className={styles.metricRow} aria-label="Pending changes breakdown">
                <div className={styles.metricTile} data-tone={pendingBreakdown.additions > 0 ? "addition" : undefined}>
                  <strong>{pendingBreakdown.additions}</strong>
                  <span>Additions</span>
                </div>
                <div className={styles.metricTile} data-tone={pendingBreakdown.updates > 0 ? "update" : undefined}>
                  <strong>{pendingBreakdown.updates}</strong>
                  <span>Updates</span>
                </div>
                <div className={styles.metricTile} data-tone={pendingBreakdown.removals > 0 ? "removal" : undefined}>
                  <strong>{pendingBreakdown.removals}</strong>
                  <span>Removals</span>
                </div>
              </div>

              {pendingBreakdown.affectedSections.length > 0 && (
                <div className={styles.affectedBar}>
                  <span className={styles.affectedLabel}>Affected areas:</span>
                  <div className={styles.affectedChips}>
                    {pendingBreakdown.affectedSections.map((sec) => (
                      <span key={sec} className={styles.affectedChip}>
                        {sec}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className={styles.draftHeaderRow}>
                <strong>Select drafts to include in this release ({drafts.length})</strong>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  disabled={busy}
                  onClick={() => {
                    if (selectedDraftIds.size === drafts.length) setSelectedDraftIds(new Set());
                    else setSelectedDraftIds(new Set(drafts.map((d) => `${d.resource}:${d.id}`)));
                  }}
                >
                  {selectedDraftIds.size === drafts.length ? "Clear selection" : "Select all drafts"}
                </button>
              </div>

              <ul className={styles.draftList}>
                {drafts.map((draft) => {
                  const key = `${draft.resource}:${draft.id}`;
                  const checked = selectedDraftIds.has(key);
                  const kind = draft.changeType ?? (draft.hasPublishedCounterpart ? "update" : "addition");
                  const pillLabel =
                    kind === "removal" ? "Removal" : kind === "update" ? "Update" : "Addition";
                  return (
                    <li key={key} className={styles.draftRow} data-selected={checked ? "true" : undefined}>
                      <label className={styles.draftLabel}>
                        <input
                          type="checkbox"
                          className={styles.draftCheckbox}
                          checked={checked}
                          disabled={busy || confirmingPublish}
                          onChange={(e) => {
                            const next = new Set(selectedDraftIds);
                            if (e.target.checked) next.add(key);
                            else next.delete(key);
                            setSelectedDraftIds(next);
                          }}
                        />
                        <span className={styles.draftText}>
                          <span className={styles.draftResource}>{RESOURCE_LABELS[draft.resource] ?? draft.resource}</span>
                          <span className={styles.draftTitle}>{draft.label}</span>
                        </span>
                      </label>
                      <span className={styles.changePill} data-kind={kind}>
                        {pillLabel}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className={styles.emptyDrafts}>
              <strong>Your website is up to date.</strong>
              <p>There are no unpublished drafts waiting. You can still publish a fresh snapshot of current live records if needed.</p>
            </div>
          )}

          <label className={styles.field}>
            <span>Release note (optional)</span>
            <input
              type="text"
              name="changeSummary"
              maxLength={500}
              value={changeSummary}
              disabled={busy || confirmingPublish}
              onChange={(event) => setChangeSummary(event.target.value)}
              placeholder="e.g. Updated winter Kerala destinations and refreshed homepage hero"
            />
            <small>Saved in Revision History so your team knows what changed in this release.</small>
          </label>

          <div className={styles.publishActionBar}>
            <div className={styles.publishHint}>
              Publishing immediately updates your public website and creates a restorable snapshot.
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={busy}
                onClick={async () => {
                  if (inFlight.current) return;
                  inFlight.current = true;
                  setPendingAction("preview");
                  setFeedback(null);
                  try {
                    const res = await fetch("/api/admin/preview", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "enable", redirectTo: "/" }),
                    });
                    if (!res.ok) {
                      setFeedback({ tone: "error", text: "Unable to enable draft preview." });
                      return;
                    }
                    window.open("/", "_blank", "noopener,noreferrer");
                    setFeedback({
                      tone: "info",
                      text: "Draft preview opened in a new tab. Public visitors still see the published site.",
                    });
                  } catch {
                    setFeedback({ tone: "error", text: "Unable to enable draft preview." });
                  } finally {
                    inFlight.current = false;
                    setPendingAction(null);
                  }
                }}
              >
                {pendingAction === "preview" ? "Opening preview…" : "Preview drafts"}
              </button>
              <button
                type="button"
                className={styles.button}
                disabled={busy}
                onClick={() => {
                  setFeedback(null);
                  setRollbackTargetId(null);
                  setConfirmingPublish(true);
                }}
              >
                {selectedDraftList.length > 0
                  ? `Publish ${selectedDraftList.length} Selected ${selectedDraftList.length === 1 ? "Change" : "Changes"}`
                  : "Publish Snapshot to Live Website"}
              </button>
            </div>
          </div>

          <ConfirmDialog
            open={confirmingPublish}
            title="Publish changes to live website?"
            description={
              selectedDraftList.length > 0
                ? `${selectedDraftList.length} selected draft${selectedDraftList.length === 1 ? "" : "s"} will be merged with existing live content and become visible to website visitors immediately.${drafts.length > selectedDraftList.length ? ` The remaining ${drafts.length - selectedDraftList.length} unselected draft(s) will stay private.` : ""}`
                : "No private drafts are selected. Publishing now will create a fresh live snapshot from the currently published records."
            }
            confirmLabel={pendingAction === "publish" ? (actionStage ?? "Publishing snapshot…") : "Confirm & Publish Live"}
            tone="primary"
            busy={busy}
            onConfirm={confirmPublish}
            onCancel={() => setConfirmingPublish(false)}
          >
            {selectedDraftList.length > 0 && (
              <ul className={styles.confirmList}>
                {selectedDraftList.map((draft) => (
                  <li key={`${draft.resource}:${draft.id}`}>
                    <strong>{RESOURCE_LABELS[draft.resource] ?? draft.resource}</strong>: {draft.label} (
                    {draft.changeType === "removal"
                      ? "Removal"
                      : draft.hasPublishedCounterpart
                        ? "Update"
                        : "Addition"}
                    )
                  </li>
                ))}
              </ul>
            )}
          </ConfirmDialog>
        </section>
      )}

      {/* Stage 2: Current Live Website State */}
      <section className={styles.card} aria-labelledby="active-snapshot-heading">
        <div className={styles.cardHeader}>
          <div>
            <span className={styles.stepTag}>Current Public Site</span>
            <h2 id="active-snapshot-heading">Live Website Status</h2>
          </div>
          <span
            className={styles.statusBadge}
            data-status={activeSnapshot ? activeSnapshot.status : hasUnpublishedHistory ? "unpublished" : "none"}
          >
            {activeSnapshot ? STATUS_LABELS[activeSnapshot.status] : hasUnpublishedHistory ? "Unpublished" : "Static baseline"}
          </span>
        </div>

        {activeSnapshot ? (
          <>
            {isRolledBackActive && (
              <div className={styles.banner} data-tone="info" role="status">
                A restored previous version is currently live on the public website. Review pending drafts above before publishing new updates.
              </div>
            )}
            <dl className={styles.details}>
              <div>
                <dt>Last Published</dt>
                <dd>{formatTimestamp(activeSnapshot.publishedAt)}</dd>
              </div>
              <div>
                <dt>Live Since</dt>
                <dd>{formatTimestamp(activeSnapshot.activatedAt)}</dd>
              </div>
              <div>
                <dt>Release Note</dt>
                <dd>{activeSnapshot.changeSummary || "No release note recorded"}</dd>
              </div>
            </dl>
            <details className={styles.techDetails}>
              <summary>Technical verification details (SHA-256 &amp; snapshot key)</summary>
              <dl className={styles.details}>
                <div>
                  <dt>Snapshot Key</dt>
                  <dd className={styles.mono}>{activeSnapshot.snapshotKey}</dd>
                </div>
                <div>
                  <dt>Content Hash (SHA-256)</dt>
                  <dd className={styles.mono} title={activeSnapshot.snapshotHash}>
                    {shortHash(activeSnapshot.snapshotHash)}
                  </dd>
                </div>
                <div>
                  <dt>Schema Version</dt>
                  <dd>v{activeSnapshot.schemaVersion}</dd>
                </div>
              </dl>
            </details>
            {canPublish && (
              <div className={styles.unpublishRow}>
                <span>Need to temporarily revert to the default static site?</span>
                <button
                  type="button"
                  className={styles.dangerOutline}
                  disabled={busy}
                  onClick={() => {
                    setFeedback(null);
                    setConfirmingPublish(false);
                    setRollbackTargetId(null);
                    setUnpublishSummary("");
                    setConfirmingUnpublish(true);
                  }}
                >
                  Unpublish live content
                </button>
              </div>
            )}
            <ConfirmDialog
              open={canPublish && confirmingUnpublish}
              title="Unpublish live website content?"
              description="The public website will immediately revert to the static baseline while all CMS drafts and revision history remain safely preserved."
              confirmLabel={pendingAction === "unpublish" ? (actionStage ?? "Unpublishing…") : "Confirm Unpublish"}
              tone="danger"
              busy={busy}
              onConfirm={confirmUnpublish}
              onCancel={() => {
                setConfirmingUnpublish(false);
                setUnpublishSummary("");
              }}
            >
              <label className={styles.field}>
                <span>Unpublish reason (optional)</span>
                <input
                  type="text"
                  name="unpublishSummary"
                  maxLength={500}
                  value={unpublishSummary}
                  disabled={busy}
                  onChange={(event) => setUnpublishSummary(event.target.value)}
                  placeholder="e.g. Temporarily reverting to static baseline"
                />
              </label>
            </ConfirmDialog>
          </>
        ) : (
          <p className={styles.description}>
            {hasUnpublishedHistory
              ? "Published CMS content is currently unpublished. Your public website is serving the static baseline while all drafts remain intact."
              : "No CMS snapshot has been published yet. Your public website is currently serving the built-in static content."}
          </p>
        )}

        {!canPublish && (
          <div className={styles.banner} data-tone="info">
            Read-only access. Editors and Super Admins can publish new snapshots or restore previous releases.
          </div>
        )}
      </section>

      {/* Stage 3: Snapshot History & Rollback */}
      {canPublish && (
        <section className={styles.card} aria-labelledby="revision-history-heading">
          <div className={styles.cardHeader}>
            <div>
              <span className={styles.stepTag}>Safe Recovery</span>
              <h2 id="revision-history-heading">Snapshot History &amp; Rollback</h2>
            </div>
            <span className={styles.historyCount}>
              {history.length} {history.length === 1 ? "release" : "releases"}
            </span>
          </div>
          {history.length === 0 ? (
            <p className={styles.description}>No snapshot releases recorded yet.</p>
          ) : (
            <ul className={styles.historyList}>
              {history.map((item) => {
                const canRestore =
                  item.status === "superseded" || item.status === "rolled_back" || item.status === "unpublished";
                const isConfirming = rollbackTargetId === item.id;
                return (
                  <li key={item.id} className={styles.historyItem} data-active={item.status === "active" ? "true" : undefined}>
                    <div className={styles.historyTop}>
                      <div>
                        <p className={styles.historySummary}>
                          {item.changeSummary || "Website snapshot release"}
                        </p>
                        <div className={styles.historyMeta}>
                          <span>Published {formatTimestamp(item.publishedAt)}</span>
                          {item.activatedAt && <span>Live since {formatTimestamp(item.activatedAt)}</span>}
                          <span className={styles.mono} title={item.snapshotHash}>
                            {shortHash(item.snapshotHash)}
                          </span>
                        </div>
                      </div>
                      <div className={styles.historyRight}>
                        <span className={styles.statusBadge} data-status={item.status}>
                          {STATUS_LABELS[item.status]}
                        </span>
                        {canRestore && (
                          <button
                            type="button"
                            className={styles.secondary}
                            disabled={busy}
                            onClick={() => {
                              setFeedback(null);
                              setConfirmingPublish(false);
                              setRollbackSummary("");
                              setRollbackTargetId(item.id);
                            }}
                          >
                            Restore version
                          </button>
                        )}
                      </div>
                    </div>

                    <ConfirmDialog
                      open={canRestore && isConfirming}
                      title="Restore this previous version?"
                      description={`Restore the snapshot published on ${formatTimestamp(item.publishedAt)} as the active live website version? Your current CMS drafts will remain untouched.`}
                      confirmLabel={pendingAction === "rollback" ? (actionStage ?? "Restoring snapshot…") : "Confirm Restore"}
                      tone="primary"
                      busy={busy}
                      onConfirm={() => confirmRollback(item.id)}
                      onCancel={() => {
                        setRollbackTargetId(null);
                        setRollbackSummary("");
                      }}
                    >
                      <label className={styles.field}>
                        <span>Rollback note (optional)</span>
                        <input
                          type="text"
                          name="rollbackSummary"
                          maxLength={500}
                          value={rollbackSummary}
                          disabled={busy}
                          onChange={(event) => setRollbackSummary(event.target.value)}
                          placeholder="e.g. Restoring previous stable release"
                        />
                      </label>
                    </ConfirmDialog>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
