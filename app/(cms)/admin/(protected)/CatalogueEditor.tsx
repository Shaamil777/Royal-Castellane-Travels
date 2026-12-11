import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { homeContent } from "@/content/home";
import { leadershipContent } from "@/content/leadership";
import { approvedDirector, catalogues, type Catalogue } from "@/lib/cms/catalogue-editor";
import { ContentError, type ContentRepository } from "@/lib/cms/content";
import type { ContentRow } from "@/lib/cms/content-validation";
import { editorMedia, mediaField } from "@/lib/cms/media-choices";
import { buildPositionChoices, formatOrdinal, normalizedSlotPosition, type PositionChoice } from "@/lib/cms/position";
import { requireAdminPage } from "@/lib/cms/server";
import { listEditorRows, type EditorField } from "@/lib/cms/website-editor";
import { CatalogueLifecycleActions, RestoreOriginalDirectorsButton } from "./CatalogueActions";
import { CatalogueInnerSkeleton } from "./Skeletons";
import { DraftForm } from "./content/DraftForm";
import { EditorFields } from "./content/EditorFields";
import styles from "./content/editor.module.css";

type RecordRow = ContentRow<"leaders" | "destinations">;

type MergedItem = {
  key: string;
  slug: string;
  draft: RecordRow | null;
  published: RecordRow | null;
  active: RecordRow;
  thumbUrl: string | null;
  displayPosition: number;
};

function resolveThumbUrl(
  catalogue: Catalogue,
  row: RecordRow,
  mediaMap: Map<string, ContentRow<"media">>,
): string | null {
  const mediaId = catalogue === "destinations"
    ? ("media_id" in row ? row.media_id : null)
    : ("image_id" in row ? row.image_id : null);
  if (typeof mediaId === "string") {
    const m = mediaMap.get(mediaId);
    if (m && typeof m.url === "string" && m.url) return m.url;
  }
  if (catalogue === "destinations") {
    const match = homeContent.destinations.items.find(
      (item) => item.name.toLowerCase() === String(row.name).toLowerCase(),
    );
    if (match?.image.src) return match.image.src;
  } else {
    const match = leadershipContent.members.find(
      (m) => m.id === row.slug || m.name.toLowerCase() === String(row.name).toLowerCase(),
    );
    if (match?.image.src) return match.image.src;
  }
  return null;
}

function RecordForm({
  catalogue,
  media,
  row,
  draftId,
  draftRevision,
  position,
  positionOptions,
  label,
}: {
  catalogue: Catalogue;
  media: ContentRow<"media">[];
  row?: RecordRow;
  draftId?: string;
  draftRevision?: number;
  position?: number;
  positionOptions?: readonly PositionChoice[];
  label: string;
}) {
  const config = catalogues[catalogue];
  const director = catalogue === "leadership" && row && approvedDirector(row.slug, row.name);
  const fields: EditorField[] = config.fields
    .filter(({ key }) => !(director && director.name === row?.name && key === "name"))
    .map((field) => mediaField(field, media));
  return (
    <DraftForm
      endpoint={"/api/admin/catalogue/" + catalogue}
      returnPath={"/admin/" + catalogue}
      kind="save"
      id={draftId}
      revision={draftRevision}
      label={label}
    >
      {director && <p className={styles.description}>Approved director name: {director.name}.</p>}
      <EditorFields
        fields={fields}
        row={row}
        prefix={draftId ?? row?.id ?? catalogue}
        position={position}
        positionOptions={positionOptions}
      />
    </DraftForm>
  );
}

async function CatalogueCollection({
  catalogue,
  repository,
  canDelete,
}: {
  catalogue: Catalogue;
  repository: ContentRepository;
  canDelete: boolean;
}) {
  const config = catalogues[catalogue];
  const path = "/admin/" + catalogue;
  let drafts: RecordRow[];
  let published: RecordRow[];
  let assets: ContentRow<"media">[];
  try {
    [drafts, published, assets] = await Promise.all([
      listEditorRows(repository, config.resource, "draft"),
      listEditorRows(repository, config.resource, "published"),
      editorMedia(repository),
    ]);
  } catch (error) {
    if (error instanceof ContentError && error.code === "unauthenticated") {
      redirect("/admin/login?next=" + encodeURIComponent(path));
    }
    if (error instanceof ContentError && error.code === "forbidden") {
      redirect("/admin/access-denied");
    }
    return (
      <div className={styles.card} role="alert">
        <h2>Content is unavailable</h2>
        <p>Try again in a moment.</p>
        <a href={path}>Reload</a>
      </div>
    );
  }

  const mediaMap = new Map(assets.map((m) => [m.id, m]));
  const bySlug = new Map<string, { draft: RecordRow | null; published: RecordRow | null }>();

  for (const row of published) {
    const slug = String(row.slug);
    bySlug.set(slug, { draft: null, published: row });
  }
  for (const row of drafts) {
    const slug = String(row.slug);
    const existing = bySlug.get(slug);
    if (existing) existing.draft = row;
    else bySlug.set(slug, { draft: row, published: null });
  }

  const merged: MergedItem[] = Array.from(bySlug.entries())
    .map(([slug, pair]) => {
      const active = pair.draft ?? pair.published!;
      return {
        key: active.id,
        slug,
        draft: pair.draft,
        published: pair.published,
        active,
        thumbUrl: resolveThumbUrl(catalogue, active, mediaMap),
        displayPosition: active.position,
      };
    })
    .sort((a, b) => a.displayPosition - b.displayPosition || a.slug.localeCompare(b.slug));

  const visibleLive = merged.filter((item) => item.published && item.published.visible);
  const editPosChoices = buildPositionChoices(merged.length, "edit");
  const createPosChoices = buildPositionChoices(merged.length, "create");
  const missingOriginalDirectors =
    catalogue === "leadership"
      ? leadershipContent.members
          .filter(
            (m) =>
              !merged.some(
                (item) =>
                  item.slug === m.id ||
                  String(item.active.name).trim().toLowerCase() === m.name.trim().toLowerCase(),
              ),
          )
          .map((m, i) => ({
            name: m.name,
            designation: m.designation,
            position: (i + 1) * 10,
          }))
      : [];

  return (
    <>
      <section className={styles.card} aria-labelledby="catalogue-preview-heading">
        <div className={styles.sectionTop}>
          <div>
            <h2 id="catalogue-preview-heading">Currently Live on Website ({visibleLive.length})</h2>
            <p className={styles.description}>
              Visual preview of the {config.title.toLowerCase()} visitors see right now. Adding or editing one item never removes the others.
            </p>
          </div>
          <Link href="/admin/publish" prefetch={false} className={styles.publishLink}>
            Review &amp; Publish Changes →
          </Link>
        </div>
        {visibleLive.length === 0 ? (
          <div>
            <p className={styles.empty}>
              No published {config.singular} records in the CMS yet — the public website is displaying the original built-in {config.title.toLowerCase()}.
            </p>
            {catalogue === "leadership" && (
              <RestoreOriginalDirectorsButton missingDirectors={missingOriginalDirectors} />
            )}
          </div>
        ) : (
          <div className={styles.previewStrip}>
            {visibleLive.map((item, idx) => (
              <div key={item.slug} className={styles.previewCard}>
                <div className={styles.previewThumb}>
                  {item.thumbUrl ? (
                    <img src={item.thumbUrl} alt={String(item.active.name)} />
                  ) : (
                    <span className={styles.noThumb}>No image</span>
                  )}
                </div>
                <div className={styles.previewInfo}>
                  <strong>{String(item.published?.name ?? item.active.name)}</strong>
                  <span>{formatOrdinal(idx + 1)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={styles.card} aria-labelledby="catalogue-items-heading">
        <h2 id="catalogue-items-heading">Manage {config.title} ({merged.length})</h2>
        <p className={styles.description}>
          Select any item below to edit its image, title, description, or display order. Saving creates a private draft until you publish.
        </p>

        {merged.length === 0 && (
          <p className={styles.empty}>No {config.singular} records yet. Add one below.</p>
        )}

        <div className={styles.records}>
          {merged.map((item, idx) => {
            const slotPosition = normalizedSlotPosition(idx);
            const row = item.active;
            const statusLabel = item.draft && item.published
              ? (item.draft.visible ? "Draft update pending" : "Unpublish pending")
              : item.draft
                ? "New draft"
                : item.published?.visible
                  ? "Published"
                  : "Hidden (Unpublished)";
            const statusTone = item.draft
              ? "draft"
              : item.published?.visible
                ? "live"
                : "hidden";
            const summaryText =
              catalogue === "destinations"
                ? ("description" in row && typeof row.description === "string" ? row.description : "")
                : ("designation" in row && typeof row.designation === "string" ? row.designation : "");

            return (
              <details key={item.slug} className={styles.record}>
                <summary className={styles.visualSummary}>
                  <span className={styles.visualLead}>
                    <span className={styles.visualThumb}>
                      {item.thumbUrl ? (
                        <img src={item.thumbUrl} alt="" />
                      ) : (
                        <span className={styles.noThumb}>—</span>
                      )}
                    </span>
                    <span className={styles.visualText}>
                      <strong>{String(row.name)}</strong>
                      {summaryText && <small>{summaryText}</small>}
                    </span>
                  </span>
                  <span className={styles.meta}>
                    <span className={styles.orderTag}>{formatOrdinal(idx + 1)}</span>
                    <span className={styles.statusBadge} data-tone={statusTone}>{statusLabel}</span>
                  </span>
                </summary>
                <div className={styles.recordBody}>
                  <RecordForm
                    catalogue={catalogue}
                    media={assets}
                    row={row}
                    draftId={item.draft?.id}
                    draftRevision={item.draft?.revision}
                    position={slotPosition}
                    positionOptions={editPosChoices.options}
                    label={item.draft ? "Save draft changes" : "Save as draft update"}
                  />

                  <CatalogueLifecycleActions
                    catalogue={catalogue}
                    itemName={String(row.name)}
                    draftId={item.draft?.id}
                    draftRevision={item.draft?.revision}
                    hasPublished={Boolean(item.published)}
                    canUnpublish={Boolean(item.published && item.published.visible && (!item.draft || item.draft.visible))}
                    canDeleteDraft={Boolean(canDelete && item.draft && catalogue === "destinations")}
                    unpublishFields={{
                      name: String(row.name),
                      visible: "false",
                      position: String(slotPosition),
                      ...(catalogue === "destinations"
                        ? {
                            href: "href" in row && typeof row.href === "string" ? row.href : "/contact",
                            featured: "featured" in row && row.featured === true ? "true" : "false",
                          }
                        : {}),
                      ...(catalogue === "leadership" && "designation" in row && typeof row.designation === "string"
                        ? { designation: row.designation }
                        : {}),
                    }}
                  />
                </div>
              </details>
            );
          })}
        </div>

        <details className={styles.add} open={merged.length === 0 ? true : undefined}>
          <summary>+ Add new {config.singular}</summary>
          <div className={styles.recordBody}>
            <RecordForm
              catalogue={catalogue}
              media={assets}
              position={createPosChoices.defaultPosition}
              positionOptions={createPosChoices.options}
              label={"Add " + config.singular + " draft"}
            />
          </div>
        </details>
      </section>
    </>
  );
}

export async function CatalogueEditor({
  catalogue,
  searchParams,
}: {
  catalogue: Catalogue;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { admin, directory } = await requireAdminPage("content:write", "/admin/" + catalogue);
  const { result } = await searchParams;
  const config = catalogues[catalogue];
  return (
    <main className={styles.editor}>
      <header className={styles.heading}>
        <h1>{config.title}</h1>
        <p>
          {catalogue === "leadership"
            ? "Manage directors displayed on the Homepage and About Us page. Individual updates never replace other team members."
            : "Manage destination cards, images, and display order. Adding or editing one destination preserves all other destinations."}
        </p>
      </header>
      {result === "deleted" && catalogue === "destinations" && admin.permissions.includes("content:delete") && (
        <p className={styles.empty} role="status">Draft deleted.</p>
      )}
      <Suspense
        fallback={
          <CatalogueInnerSkeleton
            label={`Loading ${config.title.toLowerCase()}…`}
            previewCount={catalogue === "leadership" ? 2 : 5}
            rowCount={catalogue === "leadership" ? 2 : 5}
          />
        }
      >
        <CatalogueCollection
          catalogue={catalogue}
          repository={directory.content}
          canDelete={admin.permissions.includes("content:delete")}
        />
      </Suspense>
    </main>
  );
}
