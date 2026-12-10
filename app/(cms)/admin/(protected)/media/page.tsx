import Link from "next/link";
import { Suspense } from "react";
import type { ContentRepository } from "@/lib/cms/content";
import { uuid } from "@/lib/cms/content-validation";
import { isVideoMedia, mediaList, mediaPageSize, mediaPath, mediaUsage, type MediaItem, type MediaUsage } from "@/lib/cms/media";
import { mediaServer } from "@/lib/cms/media-server";
import { cloudinaryStorage } from "@/lib/cms/media-storage";
import { requireAdminPage } from "@/lib/cms/server";
import { DraftForm } from "../content/DraftForm";
import editor from "../content/editor.module.css";
import { MediaGridSkeleton } from "../Skeletons";
import { FocalPointEditor } from "./FocalPointEditor";
import { CopyUrlButton, DeleteMediaButton } from "./MediaCardActions";
import { UploadForm } from "./UploadForm";
import styles from "./media.module.css";

type Search = Record<string, string | string[] | undefined>;
type MediaTab = "images" | "videos";
const imageFormats = { jpg: "JPEG", png: "PNG", webp: "WebP", other: "Other existing formats" };
const videoFormats = { mp4: "MP4 Video", webm: "WebM Video" };
const formats = { ...imageFormats, ...videoFormats };
const states = { draft: "Draft", published: "Published" };

function videoPosterUrl(url: string) {
  if (/^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/video\/upload\//i.test(url)) {
    return url.replace(/\.(mp4|webm)(\?.*)?$/i, ".jpg");
  }
  return undefined;
}
const resources: Record<string, string> = {
  settings: "Website settings", pages: "Website page", section_items: "Section item",
  destinations: "Destination", leaders: "Leadership", articles: "Article", article_blocks: "Article image block",
};
const slots: Record<string, string> = { hero_media_id: "Hero", hero_video_media_id: "Hero video", social_media_id: "Social sharing", featured_media_id: "Cover" };
const endpoint = "/api/admin/media";

function formatName(format: string) {
  return format === "jpeg" ? formats.jpg : Object.hasOwn(formats, format) && format !== "other" ? formats[format as keyof typeof formats] : "Other";
}

function formatFileSize(bytes: number | null) {
  if (bytes === null) return "Built-in asset";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isProfilePictureAsset(item: MediaItem, currentAdminAvatarId: string | null) {
  return item.id === currentAdminAvatarId || /\bprofile picture\b/i.test(item.alt);
}

function Details({ item, references, canEdit, canDelete, configured, serverReady, back, currentAdminAvatarId, currentAdminName }: {
  item: MediaItem; references: MediaUsage[]; canEdit: boolean; canDelete: boolean; configured: boolean; serverReady: boolean; back: string;
  currentAdminAvatarId: string | null; currentAdminName: string;
}) {
  const hasFocal = typeof item.focal_x === "number" && typeof item.focal_y === "number";
  const objectPosition = hasFocal ? `${item.focal_x}% ${item.focal_y}%` : undefined;
  const isProfileAsset = isProfilePictureAsset(item, currentAdminAvatarId);
  const isCurrentAdminAvatar = item.id === currentAdminAvatarId;
  const isProtectedFromDelete = item.state !== "draft" || references.length > 0 || isCurrentAdminAvatar;
  const isVideo = isVideoMedia(item);
  return (
    <section id="media-details" className={editor.card} aria-labelledby="details-heading">
      <div className={styles.detailHeading}>
        <div className={styles.detailTitleRow}>
          <h2 id="details-heading">{item.filename}</h2>
          <span className={item.state === "published" ? styles.badgePublished : styles.badgeDraft}>
            {item.state === "published" ? "Published" : "Draft"}
          </span>
          {isVideo && <span className={styles.badgeProfile}>Video</span>}
          {isProfileAsset && <span className={styles.badgeProfile}>Profile Picture</span>}
        </div>
        <Link href={back} prefetch={false}>Close details</Link>
      </div>
      <div className={styles.detail}>
        {item.deleting ? <p className={editor.empty} role="status">Deletion is pending. This asset cannot be selected for new content.</p> :
          isVideo ? (
            <video className={styles.full} src={item.url} poster={videoPosterUrl(item.url)} muted loop playsInline controls preload="metadata" style={{ background: "#24291f" }} />
          ) : (
            <img className={styles.full} src={item.url} alt={item.alt} style={objectPosition ? { objectPosition } : undefined} referrerPolicy="no-referrer" />
          )}
        <div>
          <dl className={styles.metadata}>
            <div><dt>Status</dt><dd>{item.state === "published" ? "Published" : "Draft"}</dd></div>
            <div><dt>Dimensions</dt><dd>{item.width} × {item.height} px</dd></div>
            <div><dt>Format</dt><dd>{formatName(item.format)}</dd></div>
            <div><dt>Size</dt><dd>{formatFileSize(item.byte_size)}</dd></div>
            <div><dt>Added</dt><dd><time dateTime={item.created_at}>{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(item.created_at))}</time></dd></div>
            <div><dt>Focal point</dt><dd>{hasFocal ? `${item.focal_x}% × ${item.focal_y}%` : "Default (50% × 50%)"}</dd></div>
            <div>
              <dt>Responsive</dt>
              <dd>
                {item.responsive_url && item.responsive_width
                  ? `${item.responsive_width}w variant registered`
                  : "Single asset (no 2x responsive variant registered)"}
              </dd>
            </div>
            <div><dt>Alt text</dt><dd>{item.alt}</dd></div>
          </dl>
          <h3>{canEdit ? "Used by" : "Published usage"}</h3>
          {isCurrentAdminAvatar && (
            <p className={editor.description}>
              <strong>Administrator profile:</strong> Active profile picture for {currentAdminName}.
            </p>
          )}
          {references.length ? <ul className={styles.usage}>{references.map((ref) => (
            <li key={ref.record_id + ref.slot}>
              <strong>{ref.label}</strong><span>{resources[ref.resource] ?? ref.resource} · {ref.state}{slots[ref.slot] ? " · " + slots[ref.slot] : ""}</span>
            </li>
          ))}</ul> : !isCurrentAdminAvatar && <p className={editor.description}>No {canEdit ? "" : "published "}references.</p>}
        </div>
      </div>
      {canEdit && item.state === "draft" && !item.deleting && (
        <DraftForm endpoint={endpoint} returnPath={mediaPath} kind="edit" id={item.id} revision={item.revision} label="Save alt text">
          <div className={editor.fields}><label>Alt text<input name="alt" required maxLength={1000} defaultValue={item.alt} /></label></div>
        </DraftForm>
      )}
      {!item.deleting && !isVideo && (
        <FocalPointEditor
          key={`${item.id}-${item.revision}`}
          id={item.id}
          revision={item.revision}
          url={item.url}
          alt={item.alt}
          initialFocalX={item.focal_x ?? null}
          initialFocalY={item.focal_y ?? null}
          editable={canEdit && item.state === "draft"}
        />
      )}
      <div className={editor.actions}>
        <CopyUrlButton url={item.url} />
        {canDelete && !isProtectedFromDelete && serverReady && (item.byte_size === null || configured) && (
          <DeleteMediaButton
            id={item.id}
            revision={item.revision}
            filename={item.filename}
            hasStorageFile={item.byte_size !== null}
            deletingPending={item.deleting}
            returnPath={mediaPath}
          />
        )}
      </div>
      {canDelete && (isProtectedFromDelete ? (
        <p className={editor.empty}>
          {isCurrentAdminAvatar
            ? "This image is currently used as your administrator profile picture and is protected from deletion. Remove it from My Profile first."
            : item.state !== "draft"
              ? "Published images and images listed as in use are protected from deletion."
              : `This draft image is currently in use (${references.length} reference${references.length === 1 ? "" : "s"}) and is protected from deletion. Remove it from those items first.`}
        </p>
      ) : !serverReady ? (
        <p className={editor.empty}>Media server authorization must be configured before this image can be deleted.</p>
      ) : item.byte_size !== null && !configured ? (
        <p className={editor.empty}>Image storage must be configured before this image can be deleted.</p>
      ) : null)}
    </section>
  );
}

async function Library({ search, tab, repository, canEdit, canDelete, configured, serverReady, currentAdminAvatarId, currentAdminName }: {
  search: Search; tab: MediaTab; repository: ContentRepository; canEdit: boolean; canDelete: boolean; configured: boolean; serverReady: boolean;
  currentAdminAvatarId: string | null; currentAdminName: string;
}) {
  const isVideosTab = tab === "videos";
  const tabFormats = isVideosTab ? videoFormats : imageFormats;
  const nounPlural = isVideosTab ? "videos" : "images";
  const q = typeof search.q === "string" ? search.q.trim().slice(0, 120) : "";
  const format = typeof search.format === "string" && Object.hasOwn(tabFormats, search.format) ? search.format : "";
  const usage = search.usage === "used" || search.usage === "unused" ? search.usage : "";
  const state = canEdit && typeof search.state === "string" && Object.hasOwn(states, search.state) ? search.state : "";
  const page = typeof search.page === "string" && /^\d{1,3}$/.test(search.page) ? Math.min(626, Math.max(1, Number(search.page))) : 1;
  const asset = typeof search.asset === "string" && uuid(search.asset) ? search.asset.toLowerCase() : undefined;
  function link(page: number, id?: string) {
    const params = new URLSearchParams();
    if (isVideosTab) params.set("tab", "videos");
    if (q) params.set("q", q);
    if (format) params.set("format", format);
    if (usage) params.set("usage", usage);
    if (state) params.set("state", state);
    if (page > 1) params.set("page", String(page));
    if (id) params.set("asset", id);
    return mediaPath + (params.size ? "?" + params.toString() : "") + (id ? "#media-details" : "");
  }
  let rows, selected, usageRows;
  try {
    [rows, selected, usageRows] = await Promise.all([
      mediaList(repository, { q, format, usage, state, offset: (page - 1) * mediaPageSize }),
      asset ? mediaList(repository, {}, asset) : [],
      asset ? mediaUsage(repository, asset) : [],
    ]);
  } catch {
    return <section className={editor.card} role="alert"><h2>Media library unavailable</h2><p>Try reloading the library.</p><Link href={mediaPath}>Reload library</Link></section>;
  }

  function filterLink(overrides: { state?: string; usage?: string }) {
    const params = new URLSearchParams();
    if (isVideosTab) params.set("tab", "videos");
    if (q) params.set("q", q);
    if (format) params.set("format", format);
    const nextState = overrides.state !== undefined ? overrides.state : state;
    const nextUsage = overrides.usage !== undefined ? overrides.usage : usage;
    if (nextUsage) params.set("usage", nextUsage);
    if (canEdit && nextState) params.set("state", nextState);
    return mediaPath + (params.size ? "?" + params.toString() : "");
  }
  const tabFilteredRows = rows.filter((item) => (isVideosTab ? isVideoMedia(item) : !isVideoMedia(item)));
  const visibleRows = tabFilteredRows.slice(0, mediaPageSize);
  const filenameCounts = new Map<string, number>();
  for (const item of visibleRows) {
    const key = item.filename.toLowerCase();
    filenameCounts.set(key, (filenameCounts.get(key) ?? 0) + 1);
  }

  return (
    <>
      {selected[0] ? <Details item={selected[0]} references={usageRows} canEdit={canEdit} canDelete={canDelete} configured={configured} serverReady={serverReady} back={link(page)} currentAdminAvatarId={currentAdminAvatarId} currentAdminName={currentAdminName} /> :
        asset && <p className={editor.empty} role="status">This media asset is unavailable.</p>}
      <section className={editor.card} aria-labelledby="library-heading">
        <div className={editor.sectionTop}>
          <h2 id="library-heading">{isVideosTab ? "Videos" : "Images"}</h2>
          {isVideosTab && canEdit && (
            <Link href="/admin/content/home" className={editor.secondary}>
              Assign to Homepage Hero →
            </Link>
          )}
        </div>
        <nav className={styles.quickFilters} aria-label="Quick media filters">
          <Link href={filterLink({ state: "", usage: "" })} prefetch={false} className={styles.filterPill} data-filter-pill="true" aria-current={!state && !usage ? "true" : undefined}>All</Link>
          {canEdit && (
            <>
              <Link href={filterLink({ state: "published", usage: "" })} prefetch={false} className={styles.filterPill} data-filter-pill="true" aria-current={state === "published" && !usage ? "true" : undefined}>Published</Link>
              <Link href={filterLink({ state: "draft", usage: "" })} prefetch={false} className={styles.filterPill} data-filter-pill="true" aria-current={state === "draft" && !usage ? "true" : undefined}>Draft</Link>
            </>
          )}
          <Link href={filterLink({ state: "", usage: "used" })} prefetch={false} className={styles.filterPill} data-filter-pill="true" aria-current={usage === "used" ? "true" : undefined}>In use</Link>
          <Link href={filterLink({ state: "", usage: "unused" })} prefetch={false} className={styles.filterPill} data-filter-pill="true" aria-current={usage === "unused" ? "true" : undefined}>Unused</Link>
        </nav>
        <form className={styles.filters} action={mediaPath} method="get">
          {isVideosTab && <input type="hidden" name="tab" value="videos" />}
          <label>Search {nounPlural}<input type="search" name="q" maxLength={120} defaultValue={q} placeholder="Filename or alt text" /></label>
          <label>Format<select name="format" defaultValue={format}><option value="">All formats</option>
            {Object.entries(tabFormats).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
          <label>{canEdit ? "Usage" : "Published usage"}<select name="usage" defaultValue={usage}><option value="">All {nounPlural}</option>
            <option value="used">In use</option><option value="unused">Unused</option>
          </select></label>
          {canEdit && (
            <label>Status<select name="state" defaultValue={state}><option value="">All states</option>
              {Object.entries(states).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select></label>
          )}
          <button className={editor.button} type="submit">Apply filters</button>
        </form>
        {!visibleRows.length && (
          <p className={editor.empty}>
            {q || format || usage || state
              ? `No ${nounPlural} match these filters.`
              : isVideosTab
                ? "No videos uploaded yet. Upload an MP4 or WebM clip above to use it in the Homepage Hero."
                : "No images are available on this page."}
          </p>
        )}
        <ul className={styles.grid}>
          {visibleRows.map((item) => {
            const tilePos = typeof item.focal_x === "number" && typeof item.focal_y === "number"
              ? `${item.focal_x}% ${item.focal_y}%`
              : undefined;
            const isProfileAsset = isProfilePictureAsset(item, currentAdminAvatarId);
            const isCurrentAdminAvatar = item.id === currentAdminAvatarId;
            const isUsedOrAvatar = item.used || isCurrentAdminAvatar;
            const canDeleteCard =
              canDelete &&
              item.state === "draft" &&
              !isUsedOrAvatar &&
              serverReady &&
              (item.byte_size === null || configured);
            const hasSameFilenameSibling = (filenameCounts.get(item.filename.toLowerCase()) ?? 0) > 1;
            const isVideo = isVideoMedia(item);
            return (
              <li key={item.id} className={styles.mediaCard} data-selected={item.id === asset ? "true" : undefined}>
                <Link href={link(page, item.id)} prefetch={false} className={styles.cardLink} aria-current={item.id === asset ? "true" : undefined}>
                  {item.deleting ? <span className={styles.tileEmpty}>Deletion pending</span> :
                    isVideo ? (
                      <video src={item.url} poster={videoPosterUrl(item.url)} muted playsInline preload="metadata" style={{ width: "100%", aspectRatio: "16 / 10", objectFit: "cover", background: "#24291f" }} />
                    ) : (
                      <img src={item.url} alt="" loading="lazy" style={tilePos ? { objectPosition: tilePos } : undefined} referrerPolicy="no-referrer" />
                    )}
                  <span className={styles.tileText}>
                    <strong>{item.filename}</strong>
                    <span className={styles.badgeRow}>
                      <span className={item.state === "published" ? styles.badgePublished : styles.badgeDraft}>
                        {item.state === "published" ? "Published" : "Draft"}
                      </span>
                      <span className={isUsedOrAvatar ? styles.badgeUsed : styles.badgeUnused}>
                        {isUsedOrAvatar ? "In use" : "Unused"}
                      </span>
                      {isVideo && <span className={styles.badgeProfile}>Video</span>}
                      {isProfileAsset && <span className={styles.badgeProfile}>Profile Picture</span>}
                    </span>
                    <small>{formatName(item.format)} · {item.width}×{item.height} · {formatFileSize(item.byte_size)}</small>
                    {hasSameFilenameSibling && item.state === "draft" && !item.used && (
                      <span className={styles.duplicateNote}>Separate unused draft copy</span>
                    )}
                  </span>
                </Link>
                <div className={styles.cardActions}>
                  <Link href={link(page, item.id)} prefetch={false} className={styles.cardAction}>
                    Details
                  </Link>
                  <CopyUrlButton url={item.url} />
                  {canDeleteCard && (
                    <DeleteMediaButton
                      id={item.id}
                      revision={item.revision}
                      filename={item.filename}
                      hasStorageFile={item.byte_size !== null}
                      deletingPending={item.deleting}
                      compact
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {(page > 1 || rows.length > mediaPageSize) && <nav className={styles.pagination} aria-label="Media pages">
          {page > 1 && <Link href={link(page - 1)} prefetch={false}>Previous</Link>}
          <span>Page {page}</span>
          {rows.length > mediaPageSize && page < 626 && <Link href={link(page + 1)} prefetch={false}>Next</Link>}
        </nav>}
      </section>
    </>
  );
}

export default async function MediaPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { admin, directory } = await requireAdminPage("cms:read", mediaPath);
  const search = await searchParams;
  const tab: MediaTab = search.tab === "videos" ? "videos" : "images";
  const isVideosTab = tab === "videos";
  const canEdit = admin.permissions.includes("content:write");
  const canDelete = admin.permissions.includes("content:delete");
  const configured = !!cloudinaryStorage();
  const serverReady = !!mediaServer();

  return (
    <main className={editor.editor}>
      <nav aria-label="Media Library sections" className={editor.tabs}>
        <Link href={mediaPath} prefetch={false} aria-current={!isVideosTab ? "page" : undefined}>Images</Link>
        <Link href={`${mediaPath}?tab=videos`} prefetch={false} aria-current={isVideosTab ? "page" : undefined}>Videos</Link>
      </nav>
      <header className={editor.heading}>
        <h1>Media Library</h1>
        <p>{isVideosTab ? "Upload and manage MP4 or WebM videos for the homepage hero background." : "Browse images and choose assets for website drafts."}</p>
      </header>
      {search.result === "deleted" && canDelete && <p className={editor.empty} role="status">Draft media deleted.</p>}
      {search.result === "uploaded" && canEdit && <p className={editor.empty} role="status">Draft media uploaded.</p>}
      {canEdit && <section className={editor.card} aria-labelledby="upload-heading">
        <h2 id="upload-heading">{isVideosTab ? "Upload video" : "Upload image"}</h2>
        <p id="upload-limits" className={editor.description}>
          {isVideosTab
            ? "Upload MP4 or WebM hero background videos up to 50 MiB. Uploaded videos stay as drafts until assigned and published."
            : "Upload JPEG, PNG, or WebP images up to 4 MiB. Uploaded images stay as drafts until assigned and published."}
        </p>
        {configured && serverReady ? <UploadForm acceptKind={isVideosTab ? "video" : "image"} /> : <p className={editor.empty} role="status">
          {configured ? "Media server authorization is not configured." : "Media storage is not configured."} Existing assets are available to browse.
        </p>}
      </section>}
      <Suspense fallback={<MediaGridSkeleton />}>
        <Library tab={tab} repository={directory.content} search={search} canEdit={canEdit} canDelete={canDelete} configured={configured} serverReady={serverReady} currentAdminAvatarId={admin.avatarMediaId} currentAdminName={admin.displayName} />
      </Suspense>
    </main>
  );
}
