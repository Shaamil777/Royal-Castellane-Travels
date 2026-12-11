"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type FormEvent } from "react";
import type { GalleryItemStatus, GalleryWorkspaceData, GalleryWorkspaceItem } from "@/lib/cms/gallery-editor";
import type { MediaChoice } from "@/lib/cms/media-choices";
import { notifyDraftsChanged } from "@/lib/cms/publish-awareness";
import { ConfirmDialog } from "../ConfirmDialog";
import { DraftSavedNotice } from "../DraftSavedNotice";
import editorStyles from "../content/editor.module.css";
import { MediaPicker } from "../media/MediaPicker";
import styles from "./gallery.module.css";

const STATUS_META: Record<GalleryItemStatus, { label: string; bg: string; color: string }> = {
  published: { label: "Published — live on website", bg: "#eef3ea", color: "#2f3d26" },
  draft_new: { label: "Pending addition (draft)", bg: "#fff4df", color: "#6b4700" },
  draft_modified: { label: "Pending update (draft)", bg: "#fff4df", color: "#6b4700" },
  draft_removed: { label: "Pending removal (draft)", bg: "#fdecec", color: "#991b1b" },
};

export function GalleryWorkspace({
  initialItems,
  initialMediaOptions,
  initialCounts,
  initialError,
}: {
  initialItems: GalleryWorkspaceItem[];
  initialMediaOptions: MediaChoice[];
  initialCounts: GalleryWorkspaceData["counts"];
  initialError: string | null;
}) {
  const router = useRouter();
  const inFlight = useRef(false);
  const addFormRef = useRef<HTMLFormElement>(null);

  const [items, setItems] = useState<GalleryWorkspaceItem[]>(initialItems);
  const [mediaOptions, setMediaOptions] = useState<MediaChoice[]>(initialMediaOptions);
  const [counts, setCounts] = useState(initialCounts);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string } | null>(
    initialError ? { tone: "error", text: initialError } : null,
  );
  const [showAdd, setShowAdd] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<GalleryWorkspaceItem | null>(null);
  const [draggedKey, setDraggedKey] = useState<string | null>(null);

  const totalPending = counts.draftNew + counts.draftModified + counts.draftRemoved;

  function applyWorkspace(data: Partial<GalleryWorkspaceData>) {
    if (Array.isArray(data.items)) setItems(data.items);
    if (Array.isArray(data.mediaOptions)) setMediaOptions(data.mediaOptions);
    if (data.counts) setCounts(data.counts);
  }

  async function refreshGallery() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/gallery", { method: "GET", cache: "no-store", headers: { Accept: "application/json" } });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setFeedback({ tone: "error", text: data?.message ?? "Could not refresh Travel Gallery." });
        return;
      }
      applyWorkspace(data);
      setFeedback({ tone: "ok", text: "Travel Gallery refreshed." });
      router.refresh();
    } catch {
      setFeedback({ tone: "error", text: "Network error while refreshing Travel Gallery." });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function sendMutation(payload: Record<string, unknown>, successText: string) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        cache: "no-store",
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setFeedback({
          tone: "error",
          text:
            typeof data?.message === "string"
              ? data.message
              : data?.code === "conflict"
                ? "The gallery changed in another tab. Refresh and try again."
                : "Could not save gallery draft change.",
        });
        return false;
      }
      applyWorkspace(data);
      setFeedback({ tone: "ok", text: successText });
      notifyDraftsChanged();
      router.refresh();
      return true;
    } catch {
      setFeedback({ tone: "error", text: "Network error while saving gallery change." });
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const mediaId = String(form.get("media_id") ?? "").trim();
    const label = String(form.get("label") ?? "").trim();
    const caption = String(form.get("caption") ?? "").trim();
    if (!mediaId) {
      setFeedback({ tone: "error", text: "Choose or upload an image before adding to the gallery." });
      return;
    }
    const ok = await sendMutation(
      { action: "add", mediaId, label, caption },
      "Image appended to the draft Travel Gallery. Existing live images remain unchanged until you publish.",
    );
    if (ok) {
      addFormRef.current?.reset();
      setShowAdd(false);
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>, item: GalleryWorkspaceItem) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const mediaId = String(form.get("media_id") ?? "").trim();
    const label = String(form.get("label") ?? "").trim();
    const caption = String(form.get("caption") ?? "").trim();
    const ok = await sendMutation(
      {
        action: "update",
        itemKey: item.itemKey,
        mediaId,
        label,
        caption,
        revision: item.draftRevision,
      },
      `Updated "${label || item.label}" in the draft gallery.`,
    );
    if (ok) setEditingKey(null);
  }

  async function commitOrder(nextList: GalleryWorkspaceItem[]) {
    setItems(nextList);
    await sendMutation(
      { action: "reorder", orderedKeys: nextList.map((i) => i.itemKey) },
      "Gallery display order saved to draft.",
    );
  }

  async function moveItem(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await commitOrder(next);
  }

  function handleDragStart(itemKey: string) {
    setDraggedKey(itemKey);
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
  }

  async function handleDrop(targetKey: string) {
    if (!draggedKey || draggedKey === targetKey) {
      setDraggedKey(null);
      return;
    }
    const fromIndex = items.findIndex((i) => i.itemKey === draggedKey);
    const toIndex = items.findIndex((i) => i.itemKey === targetKey);
    setDraggedKey(null);
    if (fromIndex < 0 || toIndex < 0) return;
    const next = [...items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    await commitOrder(next);
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    const target = removeTarget;
    setRemoveTarget(null);
    await sendMutation(
      { action: "remove", itemKey: target.itemKey, revision: target.draftRevision },
      target.publishedId
        ? `"${target.label}" marked for removal in draft. It stays live on the website until you publish, and the Media Library image is preserved.`
        : `Removed draft "${target.label}" from the gallery. The Media Library image is preserved.`,
    );
  }

  return (
    <main className={editorStyles.editor}>
      <header className={editorStyles.heading}>
        <div className={styles.headerRow}>
          <div>
            <h1>Travel Gallery</h1>
            <p>
              Manage the photographs displayed in the homepage Travel Photography strip. Additions, edits, reordering, and removals are saved privately as drafts until published.
            </p>
          </div>
          <div className={styles.headerActions}>
            <button type="button" onClick={refreshGallery} disabled={busy} className={editorStyles.secondary}>
              {busy ? "Updating…" : "Refresh gallery"}
            </button>
            <button type="button" onClick={() => setShowAdd((v) => !v)} disabled={busy} className={editorStyles.button}>
              {showAdd ? "Close add form" : "+ Add gallery image"}
            </button>
            <Link
              href="/admin/publish"
              className={totalPending > 0 ? editorStyles.publishButton : editorStyles.secondary}
            >
              {totalPending > 0 ? `Review & publish (${totalPending})` : "Publishing"}
            </Link>
          </div>
        </div>
      </header>

      <section className={editorStyles.card} aria-label="Gallery status summary">
        <div className={styles.summaryStrip}>
          <div className={styles.metricCard}>
            <strong className={styles.metricValue}>{counts.published + counts.draftModified + counts.draftRemoved}</strong>
            <span className={styles.metricLabel}>Published live</span>
          </div>
          <div className={styles.metricCard}>
            <strong className={styles.metricValue} data-tone="draft">{counts.draftNew}</strong>
            <span className={styles.metricLabel}>Pending additions</span>
          </div>
          <div className={styles.metricCard}>
            <strong className={styles.metricValue} data-tone="draft">{counts.draftModified}</strong>
            <span className={styles.metricLabel}>Pending updates</span>
          </div>
          <div className={styles.metricCard}>
            <strong className={styles.metricValue} data-tone="danger">{counts.draftRemoved}</strong>
            <span className={styles.metricLabel}>Pending removals</span>
          </div>
        </div>
      </section>

      {feedback && feedback.tone === "error" && (
        <div
          role="alert"
          className={editorStyles.card}
          style={{
            borderColor: "#fca5a5",
            background: "#fef2f2",
            color: "#991b1b",
            fontWeight: 500,
          }}
        >
          {feedback.text}
        </div>
      )}
      {feedback && feedback.tone === "ok" && <DraftSavedNotice message={feedback.text} />}

      {showAdd && (
        <section className={editorStyles.card} aria-labelledby="add-gallery-heading">
          <h2 id="add-gallery-heading">Add gallery image</h2>
          <p className={editorStyles.description}>
            Upload a new photograph to Cloudinary or choose an existing image from the Media Library. New images are appended to the end of the gallery as a draft without overwriting existing entries.
          </p>
          <form ref={addFormRef} onSubmit={handleAdd} className={editorStyles.form}>
            <div className={editorStyles.fields}>
              <div className={editorStyles.wide}>
                <span>Gallery photograph <span className={editorStyles.required}>Required</span></span>
                <MediaPicker name="media_id" defaultValue="" required options={mediaOptions} mediaKind="image" />
              </div>
              <label>
                <span>Title / Alternative text</span>
                <input name="label" type="text" maxLength={180} placeholder="e.g. Sunset over Kerala backwaters" />
                <small>Describes the photograph for accessibility and gallery identification.</small>
              </label>
              <label>
                <span>Optional caption</span>
                <input name="caption" type="text" maxLength={1000} placeholder="Optional note or location caption" />
              </label>
            </div>
            <div className={editorStyles.actions}>
              <button type="submit" disabled={busy} className={editorStyles.button}>
                {busy ? "Adding…" : "Add to draft gallery"}
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className={editorStyles.secondary}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className={editorStyles.card} aria-labelledby="gallery-list-heading">
        <div className={editorStyles.sectionTop}>
          <div>
            <h2 id="gallery-list-heading">Gallery photographs ({items.length})</h2>
            <p className={editorStyles.description}>
              Drag cards or use the Up/Down controls to set the exact order shown on the public homepage.
            </p>
          </div>
        </div>

        {items.length === 0 ? (
          <div style={{ padding: "1.5rem 0" }}>
            <p className={editorStyles.empty}>
              No CMS gallery photographs saved yet. The public homepage is currently showing its built-in fallback photographs.
            </p>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              style={{
                marginTop: "0.75rem",
                padding: "0.55rem 1.05rem",
                borderRadius: "0.5rem",
                border: "none",
                background: "#5B634F",
                color: "#FFFFFF",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              + Add first gallery image
            </button>
          </div>
        ) : (
          <div className={styles.itemGrid}>
            {items.map((item, idx) => {
              const badge = STATUS_META[item.status];
              const isEditing = editingKey === item.itemKey;
              return (
                <article
                  key={item.itemKey}
                  draggable={!busy && !isEditing}
                  onDragStart={() => handleDragStart(item.itemKey)}
                  onDragOver={handleDragOver}
                  onDrop={() => handleDrop(item.itemKey)}
                  className={styles.itemCard}
                  data-dragging={draggedKey === item.itemKey ? "true" : undefined}
                  data-removed={item.status === "draft_removed" ? "true" : undefined}
                >
                  <div className={styles.itemRow}>
                    <div className={styles.itemLead}>
                      <span aria-label={`Position ${idx + 1}`} className={styles.positionBadge}>
                        #{idx + 1}
                      </span>
                      <div className={styles.thumb}>
                        {item.previewUrl ? (
                          <img src={item.previewUrl} alt={item.label} referrerPolicy="no-referrer" />
                        ) : (
                          <div className={styles.thumbEmpty}>No preview</div>
                        )}
                      </div>
                      <div className={styles.itemMeta}>
                        <div className={styles.itemTitleRow}>
                          <strong className={styles.itemTitle}>{item.label}</strong>
                          <span
                            className={styles.statusPill}
                            style={{ background: badge.bg, color: badge.color }}
                          >
                            {badge.label}
                          </span>
                        </div>
                        {item.caption && <p className={styles.caption}>{item.caption}</p>}
                        <small className={styles.itemKey}>Key: {item.itemKey}</small>
                      </div>
                    </div>

                    <div className={styles.itemActions}>
                      <button
                        type="button"
                        disabled={busy || idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        aria-label={`Move ${item.label} up`}
                        className={styles.orderBtn}
                      >
                        ↑ Up
                      </button>
                      <button
                        type="button"
                        disabled={busy || idx === items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        aria-label={`Move ${item.label} down`}
                        className={styles.orderBtn}
                      >
                        ↓ Down
                      </button>
                      {item.status === "draft_removed" ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            sendMutation({ action: "restore", itemKey: item.itemKey }, `Restored "${item.label}" in draft gallery.`)
                          }
                          className={styles.restoreBtn}
                        >
                          Undo removal
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setEditingKey(isEditing ? null : item.itemKey)}
                            className={styles.editBtn}
                          >
                            {isEditing ? "Close" : "Edit"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setRemoveTarget(item)}
                            className={styles.removeBtn}
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <form onSubmit={(e) => handleUpdate(e, item)} className={styles.editPanel}>
                      <div className={editorStyles.fields}>
                        <div className={editorStyles.wide}>
                          <span>Replace image</span>
                          <MediaPicker name="media_id" defaultValue={item.mediaId} options={mediaOptions} mediaKind="image" />
                        </div>
                        <label>
                          <span>Title / Alternative text <span className={editorStyles.required}>Required</span></span>
                          <input name="label" type="text" required maxLength={180} defaultValue={item.label} />
                        </label>
                        <label>
                          <span>Optional caption</span>
                          <input name="caption" type="text" maxLength={1000} defaultValue={item.caption} />
                        </label>
                      </div>
                      <div className={editorStyles.actions}>
                        <button type="submit" disabled={busy} className={editorStyles.button}>
                          {busy ? "Saving…" : "Save draft changes"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingKey(null)}
                          className={editorStyles.secondary}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove gallery image from draft?"
        description={
          removeTarget?.publishedId
            ? `"${removeTarget.label}" will be marked for removal in your draft. The live homepage gallery will remain unchanged until you publish, and the underlying Cloudinary image will NOT be deleted.`
            : `"${removeTarget?.label ?? "This image"}" will be removed from the draft gallery. The underlying Cloudinary image will NOT be deleted.`
        }
        confirmLabel="Remove from draft"
        tone="danger"
        busy={busy}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
      />
    </main>
  );
}
