import Link from "next/link";
import { redirect } from "next/navigation";
import { articleFields, type Article, type Category } from "@/lib/cms/blog-editor";
import { ContentError, type ContentRepository } from "@/lib/cms/content";
import type { ContentRow } from "@/lib/cms/content-validation";
import { listEditorRows } from "@/lib/cms/website-editor";
import { DraftForm } from "../content/DraftForm";
import { editorMedia, mediaField } from "@/lib/cms/media-choices";
export { mediaField } from "@/lib/cms/media-choices";
import { EditorFields } from "../content/EditorFields";
import styles from "../content/editor.module.css";

export const blogPath = "/admin/blog";
export type BlogMedia = ContentRow<"media">[];

export function articlePath(id: string, published = false) {
  return blogPath + "/articles/" + id + (published ? "?state=published" : "");
}

export async function blogChoices(repository: ContentRepository, canEdit: boolean) {
  const [published, drafts, media] = await Promise.all([
    listEditorRows(repository, "categories", "published"), canEdit ? listEditorRows(repository, "categories") : [],
    editorMedia(repository, canEdit),
  ]);
  return {
    categories: [...published, ...drafts].sort((a, b) => a.position - b.position),
    media,
  };
}

export function BlogTabs({ current }: { current: "articles" | "categories" }) {
  return (
    <nav aria-label="Blog management" className={styles.tabs}>
      <Link href={blogPath} prefetch={false} aria-current={current === "articles" ? "page" : undefined}>Articles</Link>
      <Link href={blogPath + "/categories"} prefetch={false} aria-current={current === "categories" ? "page" : undefined}>Categories</Link>
    </nav>
  );
}

export function BlogUnavailable({ path }: { path: string }) {
  return <div className={styles.card} role="alert"><h2>Blog content is unavailable</h2><p>Try again in a moment.</p><a href={path}>Reload</a></div>;
}

export function handleBlogLoadError(error: unknown, path: string) {
  if (error instanceof ContentError && error.code === "unauthenticated") redirect("/admin/login?next=" + encodeURIComponent(path));
  if (error instanceof ContentError && error.code === "forbidden") redirect("/admin/access-denied");
}

export function ArticleForm({ article, categories, media }: { article?: Article; categories: Category[]; media: BlogMedia }) {
  const fields = articleFields.map((field) => field.key === "category_id" ? {
    ...field,
    options: categories.map(({ id, label, state }) => ({
      value: id, label: String(label) + (state === "draft" ? " (draft)" : ""),
    })),
  } : mediaField(field, media));
  return (
    <DraftForm endpoint="/api/admin/blog/articles" returnPath={article ? articlePath(article.id) : blogPath}
      kind="save" id={article?.id} revision={article?.revision} openRecordAt={article ? undefined : blogPath + "/articles"}
      label={article ? "Save article draft" : "Create article draft"}>
      <EditorFields fields={fields} row={article} prefix={article?.id ?? "new-article"} />
    </DraftForm>
  );
}
