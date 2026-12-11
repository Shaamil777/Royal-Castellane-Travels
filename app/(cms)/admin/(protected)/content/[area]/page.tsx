import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ContentError, type ContentRepository } from "@/lib/cms/content";
import type { ContentResource, ContentRow } from "@/lib/cms/content-validation";
import { editorMedia, mediaField } from "@/lib/cms/media-choices";
import { buildPositionChoices, formatOrdinal, normalizedSlotPosition, type PositionChoice } from "@/lib/cms/position";
import { requireAdminPage } from "@/lib/cms/server";
import {
  contactFields, defaultSeoFields, editorAreas, editorFields, editorPageKey, identityFields, isEditorArea,
  listEditorRows, pageSections, placements, ratingFields, socialImage, type EditorArea, type EditorField, type EditorKind,
} from "@/lib/cms/website-editor";
import { DraftForm } from "../DraftForm";
import { EditorFields } from "../EditorFields";
import { HeroMediaPanel } from "../HeroMediaPanel";
import { RefreshDraftsButton } from "../RefreshDraftsButton";
import styles from "../editor.module.css";

function nextPosition(rows: readonly { position: number }[]) {
  return Math.min(1000000, (rows.at(-1)?.position ?? 0) + (rows.length ? 10 : 0));
}

function RecordForm({ area, kind, row, draftId, draftRevision, parent, label, fields, fixedFields, position, positionOptions, media = [] }: {
  area: EditorArea; kind: EditorKind; row?: ContentRow<ContentResource>; draftId?: string; draftRevision?: number; parent?: string;
  label: string; fields?: readonly EditorField[]; fixedFields?: Readonly<Record<string, string>>; position?: number; positionOptions?: readonly PositionChoice[]; media?: ContentRow<"media">[];
}) {
  const effectiveId = draftId ?? (row?.state === "draft" ? row.id : undefined);
  const effectiveRevision = draftId !== undefined ? draftRevision : (row?.state === "draft" ? row.revision : undefined);
  const keepValuesOnCreate = !effectiveId && row?.state === "published";
  return (
    <DraftForm
      area={area}
      kind={kind}
      id={effectiveId}
      revision={effectiveRevision}
      parent={parent}
      fixedFields={fixedFields}
      label={label}
      keepValuesOnCreate={keepValuesOnCreate}
    >
      <EditorFields fields={(fields ?? editorFields(kind, area, !(effectiveId ?? row))).map((field) => mediaField(field, media))} row={row} prefix={effectiveId ?? row?.id ?? kind + (parent ?? area)} position={position} positionOptions={positionOptions} />
    </DraftForm>
  );
}

function SectionList({ area, page, sections, items, media, canDelete }: {
  area: EditorArea; page: ContentRow<"pages">; sections: ContentRow<"sections">[]; items: ContentRow<"section_items">[]; media: ContentRow<"media">[]; canDelete: boolean;
}) {
  const labels: Record<string, string> = pageSections[area];
  const keysInUse = new Set(sections.map(({ section_key }) => section_key));
  const options = Object.entries(labels).filter(([key]) => !keysInUse.has(key)).map(([value, label]) => ({ value, label }));
  const createFields = editorFields("section", area, true).map((field) =>
    field.key === "section_key" ? { ...field, options } : field);
  const sectionPosEdit = buildPositionChoices(sections.length, "edit");
  const sectionPosCreate = buildPositionChoices(sections.length, "create");
  return (
    <section className={styles.card} aria-labelledby="sections-heading">
      <h2 id="sections-heading">{area === "settings" ? "Footer sections" : "Page sections"}</h2>
      <p className={styles.description}>Edit sections individually and choose their display order.</p>
      {sections.length === 0 && <p className={styles.empty}>No section drafts yet. Choose a section below to start.</p>}
      <div className={styles.records}>
        {sections.map((section, sIdx) => {
          const key = String(section.section_key);
          const heading = Object.hasOwn(labels, key) ? labels[key] : key;
          const sectionItems = items.filter(({ section_id }) => section_id === section.id);
          const itemPosEdit = buildPositionChoices(sectionItems.length, "edit");
          const itemPosCreate = buildPositionChoices(sectionItems.length, "create");
          return (
            <details className={styles.record} key={section.id}>
              <summary><span>{heading}</span><span className={styles.meta}>
                <span className={styles.orderTag}>{formatOrdinal(sIdx + 1)}</span>
                <span className={styles.statusBadge} data-tone={section.visible ? "live" : "hidden"}>{section.visible ? "Visible" : "Hidden"}</span>
              </span></summary>
              <div className={styles.recordBody}>
                {area === "home" && key === "gallery" && (
                  <p className={styles.description}>
                    Add gallery photographs below, reorder them using Display order, and edit alt text in Label.
                  </p>
                )}
                <RecordForm area={area} kind="section" row={section} position={normalizedSlotPosition(sIdx)} positionOptions={sectionPosEdit.options} label="Save section" />
                <div className={styles.items}>
                  <h3>{area === "home" && key === "gallery" ? "Gallery photographs" : "Section items"}</h3>
                  {sectionItems.length === 0 && <p className={styles.description}>No items in this section.</p>}
                  {sectionItems.map((item, iIdx) => (
                    <details className={styles.record} key={item.id}>
                      <summary><span>{item.label || `${formatOrdinal(iIdx + 1)} item`}</span>
                        <span className={styles.meta}>
                          <span className={styles.orderTag}>{formatOrdinal(iIdx + 1)}</span>
                          <span className={styles.statusBadge} data-tone={item.visible ? "live" : "hidden"}>{item.visible ? "Visible" : "Hidden"}</span>
                        </span></summary>
                      <div className={styles.recordBody}>
                        <RecordForm area={area} kind="item" media={media} row={item} position={normalizedSlotPosition(iIdx)} positionOptions={itemPosEdit.options} label="Save item" />
                        {canDelete && (
                          <details className={styles.add} key={item.revision}>
                            <summary>Remove draft item</summary>
                            <div className={styles.recordBody}>
                              <DraftForm area={area} kind="delete" id={item.id} revision={item.revision} label="Confirm removal" deleteDraft>
                                <p className={styles.description}>Permanently remove this draft item from the section.</p>
                              </DraftForm>
                            </div>
                          </details>
                        )}
                      </div>
                    </details>
                  ))}
                  <details className={styles.add}>
                    <summary>+ Add {area === "home" && key === "gallery" ? "gallery photograph" : "section item"}</summary>
                    <div className={styles.recordBody}>
                      <RecordForm area={area} kind="item" media={media} parent={section.id} label="Create item draft" position={itemPosCreate.defaultPosition} positionOptions={itemPosCreate.options} />
                    </div>
                  </details>
                </div>
              </div>
            </details>
          );
        })}
      </div>
      {options.length > 0 && (
        <details className={styles.add} open={sections.length ? undefined : true}>
          <summary>+ Add a section</summary>
          <div className={styles.recordBody}>
            <RecordForm area={area} kind="section" fields={createFields} parent={page.id} label="Create section draft" position={sectionPosCreate.defaultPosition} positionOptions={sectionPosCreate.options} />
          </div>
        </details>
      )}
    </section>
  );
}

function SharedContact({ data }: { data: ContentRow<"settings"> | undefined }) {
  return (
    <section className={styles.card} aria-labelledby="shared-heading">
      <h2 id="shared-heading">Shared contact details</h2>
      <p className={styles.description}>
        Office address, email, and WhatsApp use the same draft as Website settings. Manage phone numbers in <Link href="/admin/content/settings#phones">Website settings</Link>.
      </p>
      {data ? <RecordForm area="contact" kind="contact" row={data} label="Save contact details" /> : (
        <p className={styles.empty}>No website settings draft yet. <Link href="/admin/content/settings">Create website settings</Link> to add shared contact details.</p>
      )}
    </section>
  );
}

function SettingsForm({ draft, published, media }: {
  draft: ContentRow<"settings"> | undefined;
  published: ContentRow<"settings"> | undefined;
  media: ContentRow<"media">[];
}) {
  const row = draft ?? published;
  const prefix = draft?.id ?? published?.id ?? "settings";
  return (
    <section className={styles.card} aria-labelledby="settings-heading">
      <div className={styles.sectionTop}>
        <div>
          <h2 id="settings-heading">Website identity &amp; contact</h2>
          <p className={styles.description}>
            {draft
              ? "Editing your private draft. Publish on the Publishing page to update the live website."
              : published
                ? "Showing the values currently live on the website. Saving creates a private draft update."
                : "No settings saved yet. Enter the website details below to create a draft."}
          </p>
        </div>
        <span className={styles.statusBadge} data-tone={draft ? "draft" : published ? "live" : "hidden"}>
          {draft ? "Draft update pending" : published ? "Live on website" : "Not configured"}
        </span>
      </div>
      <DraftForm area="settings" kind="settings" id={draft?.id} revision={draft?.revision} keepValuesOnCreate={!draft && !!published} label={draft ? "Save draft changes" : published ? "Save as draft update" : "Create settings draft"}>
        <EditorFields fields={identityFields} prefix={prefix} row={row} />
        <div className={styles.group} id="shared-contact">
          <h3>Contact and WhatsApp</h3>
          <EditorFields fields={contactFields} prefix={prefix} row={row} />
        </div>
        <div className={styles.group} id="google-rating">
          <h3>Google rating</h3>
          <EditorFields fields={ratingFields} prefix={prefix} row={row} />
        </div>
        <div className={styles.group}>
          <h3>Default SEO</h3>
          <EditorFields fields={[...defaultSeoFields, mediaField(socialImage, media)]} prefix={prefix} row={row} />
        </div>
      </DraftForm>
    </section>
  );
}

function SiteLinks({ rows, kind }: {
  rows: Array<ContentRow<"phones"> | ContentRow<"navigation">>;
  kind: "phone" | "navigation";
}) {
  const isPhone = kind === "phone";
  const heading = isPhone ? "Phone numbers" : "Navigation";
  const fields = editorFields(kind, "settings", true).map((field) => field.key === "placement" ?
    { ...field, options: placements.filter(({ value }) => value !== "header-cta" || !rows.some((row) => "placement" in row && row.placement === value)) } : field);
  const socialCreateFields = fields
    .filter((field) => field.key !== "placement")
    .map((field) => (field.key === "href" ? { ...field, type: undefined, maxLength: 2048, hint: "Full HTTPS profile URL (e.g. https://instagram.com/...)." } : field));
  return (
    <section className={styles.card} id={isPhone ? "phones" : "navigation"}>
      <h2>{heading}</h2>
      <p className={styles.description}>{isPhone ?
        "One number can be primary. Before switching, set the current primary number to Additional." :
        "Manage main navigation, footer links, header button, and social links. Lower positions appear first within each placement."}</p>
      {rows.length === 0 && <p className={styles.empty}>{isPhone ? "No phone number drafts yet." : "No navigation drafts yet."}</p>}
      <div className={styles.records}>
        {rows.map((row) => {
          const rowFields = "placement" in row && row.placement === "social"
            ? editorFields("navigation", "settings", false).map((field) =>
                field.key === "href" ? { ...field, type: undefined, maxLength: 2048 } : field)
            : undefined;
          return (
            <details className={styles.record} key={row.id}>
              <summary><span>{row.label || ("display" in row ? row.display : "Navigation link")}</span><span className={styles.meta}>
                {"placement" in row ? (placements.find(({ value }) => value === row.placement)?.label ?? "Social link") :
                  (row.is_primary ? "Primary" : "Additional")} · Position {row.position}
              </span></summary>
              <div className={styles.recordBody}><RecordForm area="settings" kind={kind} row={row} fields={rowFields} label={isPhone ? "Save number" : "Save link"} /></div>
            </details>
          );
        })}
      </div>
      <details className={styles.add}>
        <summary>{isPhone ? "Add a phone number" : "Add a navigation link"}</summary>
        <div className={styles.recordBody}>
          <RecordForm area="settings" kind={kind} label={isPhone ? "Create phone draft" : "Create link draft"}
            fields={isPhone ? fields : fields.map((f) => f.key === "placement" ? { ...f, options: (f.options ?? []).filter((o) => o.value !== "social") } : f)}
            position={nextPosition(rows)} />
        </div>
      </details>
      {!isPhone && (
        <details className={styles.add}>
          <summary>Add a social link</summary>
          <div className={styles.recordBody}>
            <RecordForm area="settings" kind="navigation" label="Create social link draft"
              fields={socialCreateFields} fixedFields={{ placement: "social" }} position={nextPosition(rows)} />
          </div>
        </details>
      )}
    </section>
  );
}

async function readArea(repository: ContentRepository, area: EditorArea) {
  const [pagesDraft, pagesPublished, settingsDraft, settingsPublished, phones, navigation, media] = await Promise.all([
    listEditorRows(repository, "pages", "draft"),
    listEditorRows(repository, "pages", "published"),
    area === "contact" || area === "settings" ? repository.list("settings", "draft", { limit: 1 }) : [],
    area === "contact" || area === "settings" ? repository.list("settings", "published", { limit: 1 }) : [],
    area === "settings" ? listEditorRows(repository, "phones") : [],
    area === "settings" ? listEditorRows(repository, "navigation") : [],
    editorMedia(repository),
  ]);
  const targetKey = editorPageKey(area);
  const pageDraft = pagesDraft.find(({ page_key }) => page_key === targetKey);
  const pagePublished = pagesPublished.find(({ page_key }) => page_key === targetKey);
  const page = pageDraft ?? pagePublished;
  const sections = pageDraft ? (await listEditorRows(repository, "sections")).filter(({ page_id }) => page_id === pageDraft.id) : [];
  const keys = new Set(sections.map(({ id }) => id));
  const items = sections.length ? (await listEditorRows(repository, "section_items")).filter(({ section_id }) => keys.has(String(section_id))) : [];
  return {
    pageDraft,
    pagePublished,
    page,
    sections,
    items,
    settingsDraft: settingsDraft[0],
    settingsPublished: settingsPublished[0],
    settings: settingsDraft[0] ?? settingsPublished[0],
    phones,
    navigation,
    media,
  };
}

export default async function EditorPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  if (!isEditorArea(area)) notFound();
  const path = "/admin/content/" + area;
  const { admin, directory } = await requireAdminPage("content:write", path);
  const canDelete = admin.permissions.includes("content:delete");
  const data = await readArea(directory.content, area).catch((error: unknown) => {
    if (error instanceof ContentError && error.code === "unauthenticated") redirect("/admin/login?next=" + encodeURIComponent(path));
    if (error instanceof ContentError && error.code === "forbidden") redirect("/admin/access-denied");
    return null;
  });

  return (
    <main className={styles.editor}>
      <nav aria-label="Website editors" className={styles.tabs}>
        {Object.entries(editorAreas).map(([key, label]) => (
          <Link key={key} href={"/admin/content/" + key} prefetch={false} aria-current={key === area ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      <header className={styles.heading}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem" }}>
          <div>
            <h1>{editorAreas[area]}</h1>
            <p>Changes are saved as CMS drafts. The public website still uses its current content until published.</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" }}>
            <RefreshDraftsButton area={area} />
            {area === "home" && (
              <Link
                href="/admin/gallery"
                style={{
                  padding: "0.5rem 0.95rem",
                  borderRadius: "0.5rem",
                  background: "#5B634F",
                  color: "#FFFFFF",
                  fontWeight: 600,
                  fontSize: "0.875rem",
                  textDecoration: "none",
                }}
              >
                Manage Travel Gallery →
              </Link>
            )}
          </div>
        </div>
      </header>
      {!data ? <div className={styles.card} role="alert">
        <h2>Drafts are unavailable</h2>
        <p>The CMS could not retrieve draft records right now. Click Refresh drafts to retry the backend request.</p>
        <RefreshDraftsButton area={area} label="Refresh drafts" />
      </div> : (
        <>
          {area === "home" && (
            <HeroMediaPanel
              draftId={data.pageDraft?.id}
              draftRevision={data.pageDraft?.revision}
              pageTitle={typeof data.page?.title === "string" ? data.page.title : "Royal Castellane Holidays"}
              initialHeroMediaId={typeof data.page?.hero_media_id === "string" ? data.page.hero_media_id : ""}
              initialHeroVideoMediaId={typeof data.page?.hero_video_media_id === "string" ? data.page.hero_video_media_id : ""}
              initialHeroVideoEnabled={data.page?.hero_video_enabled === true}
              isDraft={Boolean(data.pageDraft)}
              hasPublished={Boolean(data.pagePublished)}
              imageOptions={mediaField({ key: "hero_media_id", label: "Hero image", type: "media", mediaKind: "image" }, data.media).options ?? []}
              videoOptions={mediaField({ key: "hero_video_media_id", label: "Hero video", type: "media", mediaKind: "video" }, data.media).options ?? []}
            />
          )}
          {area === "settings" && <>
            <SettingsForm media={data.media} draft={data.settingsDraft} published={data.settingsPublished} />
            <SiteLinks rows={data.phones} kind="phone" />
            <SiteLinks rows={data.navigation} kind="navigation" />
          </>}
          <section className={styles.card} aria-labelledby="page-heading">
            <div className={styles.sectionTop}>
              <div>
                <h2 id="page-heading">{area === "settings" ? "Footer content" : "Page details and SEO"}</h2>
                <p className={styles.description}>
                  {data.pageDraft
                    ? "Editing your private page draft. Publish on the Publishing page to update the live website."
                    : data.pagePublished
                      ? "Showing the values currently live on the website. Saving creates a private draft update."
                      : area === "settings"
                        ? "No footer content saved yet. Create a draft to manage footer sections."
                        : "No page draft yet. Save below to manage its title, hero image, SEO, and sections."}
                </p>
              </div>
              <span className={styles.statusBadge} data-tone={data.pageDraft ? "draft" : data.pagePublished ? "live" : "hidden"}>
                {data.pageDraft ? "Draft update pending" : data.pagePublished ? "Live on website" : "Not configured"}
              </span>
            </div>
            <RecordForm
              area={area}
              kind="page"
              media={data.media}
              row={data.page}
              draftId={data.pageDraft?.id}
              draftRevision={data.pageDraft?.revision}
              fields={
                area === "home"
                  ? editorFields("page", "home", !(data.pageDraft ?? data.page)).filter(
                      (field) =>
                        field.key !== "hero_media_id" &&
                        field.key !== "hero_video_media_id" &&
                        field.key !== "hero_video_enabled",
                    )
                  : undefined
              }
              label={data.pageDraft ? "Save page details" : data.pagePublished ? "Save as draft update" : "Create draft"}
            />
          </section>
          {area === "contact" && <SharedContact data={data.settingsDraft} />}
          {data.pageDraft && <SectionList media={data.media} area={area} page={data.pageDraft} sections={data.sections} items={data.items} canDelete={canDelete} />}
        </>
      )}
    </main>
  );
}
