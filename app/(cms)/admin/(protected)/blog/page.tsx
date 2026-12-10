import Link from "next/link";
import { Suspense } from "react";
import { filteredArticles } from "@/lib/cms/blog-editor";
import type { ContentRepository } from "@/lib/cms/content";
import { requireAdminPage } from "@/lib/cms/server";
import { CollectionSkeleton } from "../Skeletons";
import { listEditorRows } from "@/lib/cms/website-editor";
import { ArticleForm, articlePath, blogChoices, blogPath, BlogTabs, BlogUnavailable, handleBlogLoadError } from "./BlogForms";
import styles from "../content/editor.module.css";
import journal from "./journal.module.css";

type Search = Record<string, string | string[] | undefined>;
const pageSize = 12;

async function ArticleList({ repository, search, canEdit }: { repository: ContentRepository; search: Search; canEdit: boolean }) {
  let data;
  try {
    const [published, drafts, choices] = await Promise.all([
      listEditorRows(repository, "articles", "published"), canEdit ? listEditorRows(repository, "articles") : [],
      blogChoices(repository, canEdit),
    ]);
    data = { published, drafts, ...choices };
  } catch (error) {
    handleBlogLoadError(error, blogPath);
    return <BlogUnavailable path={blogPath} />;
  }
  const q = typeof search.q === "string" ? search.q.trim().slice(0, 120) : "";
  const state = !canEdit ? "published" : search.state === "published" || search.state === "draft" ? search.state : "";
  const category = typeof search.category === "string" && data.categories.some(({ id }) => id === search.category) ? search.category : "";
  const candidates = [...data.drafts, ...data.published].sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at) || a.position - b.position || a.id.localeCompare(b.id));
  const articles = filteredArticles(candidates, q, state, category);
  const pages = Math.max(1, Math.ceil(articles.length / pageSize));
  const selected = typeof search.page === "string" && /^\d{1,5}$/.test(search.page) ? Number(search.page) : 1;
  const page = Math.min(pages, Math.max(1, selected));
  const link = (index: number) => blogPath + "?" + new URLSearchParams({
    ...(q ? { q } : {}), ...(state && canEdit ? { state } : {}), ...(category ? { category } : {}), page: String(index),
  }).toString();
  return (
    <>
      <section className={styles.card} aria-labelledby="article-list">
        <h2 id="article-list">Articles</h2>
        <form method="get" action={blogPath} className={journal.filters}>
          <label>Search articles<input type="search" name="q" maxLength={120} defaultValue={q} /></label>
          {canEdit && <label>Status<select name="state" defaultValue={state}>
            <option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option>
          </select></label>}
          <label>Category<select name="category" defaultValue={category}>
            <option value="">All categories</option>
            {data.categories.map(({ id, label, state: categoryState }) => (
              <option value={id} key={id}>{label}{categoryState === "draft" ? " (draft)" : ""}</option>
            ))}
          </select></label>
          <button type="submit" className={styles.button}>Apply filters</button>
        </form>
        <p className={styles.description}>{articles.length} {articles.length === 1 ? "article" : "articles"}</p>
        {!articles.length && <p className={styles.empty}>{q || category || (state && canEdit) ? "No articles match these filters." : "No articles are available."}</p>}
        <ul className={journal.articleList}>
          {articles.slice((page - 1) * pageSize, page * pageSize).map((article) => (
            <li key={article.id}>
              <Link prefetch={false} href={articlePath(article.id, article.state === "published")}>{article.title}</Link>
              <div className={journal.meta}>
                <span className={journal.status} data-published={article.state === "published"}>{article.state === "published" ? "Published" : "Draft"}</span>
                <span>{data.categories.find(({ id }) => id === article.category_id)?.label ?? "Category unavailable"}</span>
                {article.published_on && <time dateTime={String(article.published_on)}>{article.published_on}</time>}
              </div>
            </li>
          ))}
        </ul>
        {pages > 1 && <nav className={journal.pagination} aria-label="Article pages">
          {page > 1 && <Link href={link(page - 1)} prefetch={false}>Previous page</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={link(page + 1)} prefetch={false}>Next page</Link>}
        </nav>}
      </section>
      {canEdit && (
        <section id="new-article" className={styles.card} aria-labelledby="new-article-heading">
          <h2 id="new-article-heading">New article draft</h2>
          {data.categories.length ? <ArticleForm categories={data.categories} media={data.media} /> :
            <p className={styles.empty}><Link href={blogPath + "/categories"}>Create a category</Link> before adding an article.</p>}
        </section>
      )}
    </>
  );
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { admin, directory } = await requireAdminPage("cms:read", blogPath);
  const search = await searchParams;
  const canEdit = admin.permissions.includes("content:write");
  return (
    <main className={styles.editor}>
      <BlogTabs current="articles" />
      <header className={styles.heading}>
        <div className={styles.sectionTop} style={{ marginBottom: 0 }}>
          <div>
            <h1>Blog &amp; Journal</h1>
            <p>{canEdit ? "Find published articles, prepare drafts, and organise journal categories." : "Browse the published journal and its categories."}</p>
          </div>
          {canEdit && (
            <a className={styles.publishLink} href="#new-article">
              Create an article draft
            </a>
          )}
        </div>
      </header>
      {search.result === "deleted" && admin.permissions.includes("content:delete") && <p className={styles.empty} role="status">Article draft deleted.</p>}
      <Suspense fallback={<CollectionSkeleton label="Loading blog articles…" rows={5} showFilters={false} />}>
        <ArticleList repository={directory.content} search={search} canEdit={canEdit} />
      </Suspense>
    </main>
  );
}
