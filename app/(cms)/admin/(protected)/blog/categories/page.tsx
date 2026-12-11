import { Suspense } from "react";
import { categoryFields } from "@/lib/cms/blog-editor";
import type { ContentRepository } from "@/lib/cms/content";
import { requireAdminPage } from "@/lib/cms/server";
import { listEditorRows } from "@/lib/cms/website-editor";
import { DraftForm } from "../../content/DraftForm";
import { EditorFields } from "../../content/EditorFields";
import styles from "../../content/editor.module.css";
import { blogPath, BlogTabs, BlogUnavailable, handleBlogLoadError } from "../BlogForms";
import journal from "../journal.module.css";

const path = blogPath + "/categories";
const endpoint = "/api/admin/blog/categories";

async function Categories({ repository, canEdit, canDelete }: {
  repository: ContentRepository; canEdit: boolean; canDelete: boolean;
}) {
  let published;
  let drafts;
  let articles;
  try {
    [published, drafts, articles] = await Promise.all([
      listEditorRows(repository, "categories", "published"),
      canEdit ? listEditorRows(repository, "categories") : [],
      canDelete ? Promise.all([listEditorRows(repository, "articles"), listEditorRows(repository, "articles", "published")]) : [],
    ]);
  } catch (error) {
    handleBlogLoadError(error, path);
    return <BlogUnavailable path={path} />;
  }
  const inUse = new Set(articles.flat().map(({ category_id }) => category_id));
  return (
    <>
      <section className={styles.card}>
        <h2>Published categories</h2>
        {!published.length && <p className={styles.empty}>No published categories yet.</p>}
        <ul className={journal.articleList}>
          {published.map((row) => <li key={row.id}><strong>{row.label}</strong><span className={journal.meta}>{row.slug} · Position {row.position}</span></li>)}
        </ul>
      </section>
      {canEdit && (
        <section className={styles.card}>
          <h2>Category drafts</h2>
          {!drafts.length && <p className={styles.empty}>No category drafts yet.</p>}
          <div className={styles.records}>
            {drafts.map((row) => (
              <details className={styles.record} key={row.id}>
                <summary><span>{row.label}</span><span className={styles.meta}>Position {row.position}</span></summary>
                <div className={styles.recordBody}>
                  <DraftForm endpoint={endpoint} returnPath={path} kind="save" id={row.id} revision={row.revision} label="Save category">
                    <EditorFields fields={categoryFields} row={row} prefix={row.id} />
                  </DraftForm>
                  {canDelete && (inUse.has(row.id) ?
                    <p className={styles.description}>This category is in use by an article.</p> : (
                      <details className={styles.add} key={row.revision}>
                        <summary>Delete category</summary>
                        <div className={styles.recordBody}>
                          <DraftForm endpoint={endpoint} returnPath={path} kind="delete" id={row.id} revision={row.revision}
                            deleteDraft label="Confirm category deletion">
                            <p className={styles.description}>Remove this unused category draft.</p>
                          </DraftForm>
                        </div>
                      </details>
                    ))}
                </div>
              </details>
            ))}
          </div>
          <details className={styles.add} open={drafts.length ? undefined : true}>
            <summary>Add a category</summary>
            <div className={styles.recordBody}>
              <DraftForm endpoint={endpoint} returnPath={path} kind="save" label="Create category draft">
                <EditorFields fields={categoryFields} prefix="new-category" position={Math.min(1000000, (drafts.at(-1)?.position ?? 0) + 10)} />
              </DraftForm>
            </div>
          </details>
        </section>
      )}
    </>
  );
}

export default async function BlogCategories({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { admin, directory } = await requireAdminPage("cms:read", path);
  const canEdit = admin.permissions.includes("content:write");
  const canDelete = admin.permissions.includes("content:delete");
  const { result } = await searchParams;
  return (
    <main className={styles.editor}>
      <BlogTabs current="categories" />
      <header className={styles.heading}>
        <h1>Blog categories</h1>
        <p>{canEdit ? "Organise journal categories by label and position." : "Browse the published journal categories."}</p>
      </header>
      {result === "deleted" && canDelete && <p className={styles.empty} role="status">Category draft deleted.</p>}
      <Suspense fallback={<p className={styles.empty} role="status">Loading categories…</p>}>
        <Categories repository={directory.content} canEdit={canEdit} canDelete={canDelete} />
      </Suspense>
    </main>
  );
}
