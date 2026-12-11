import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Article } from "@/lib/cms/blog-editor";
import type { ContentRepository } from "@/lib/cms/content";
import { uuid } from "@/lib/cms/content-validation";
import { requireAdminPage } from "@/lib/cms/server";
import { listEditorRows } from "@/lib/cms/website-editor";
import { DraftForm } from "../../../content/DraftForm";
import { ContentEditorSkeleton } from "../../../Skeletons";
import { DraftBlocks, PublishedBlocks } from "../../BlogBlocks";
import { ArticleForm, articlePath, blogChoices, blogPath, BlogUnavailable, handleBlogLoadError } from "../../BlogForms";
import { DeleteArticleButton } from "./DeleteArticleButton";
import styles from "../../../content/editor.module.css";
import journal from "../../journal.module.css";

function PublishedDetails({ article, category, media }: { article: Article; category: string; media?: string }) {
  const entries = [
    ["Slug", article.slug], ["Excerpt", article.excerpt], ["Category", category],
    ["Author", article.author_name], ["Author role", article.author_role], ["Reading time", article.reading_time ? String(article.reading_time) + " minutes" : null],
    ["Publication date", article.published_on], ["Last updated", article.updated_on], ["Featured image", media],
    ["Featured status", article.featured ? "Featured" : "Standard"],
    ["SEO title", article.seo_title], ["SEO description", article.seo_description],
  ];
  return (
    <dl className={journal.readout}>
      {entries.filter(([, value]) => value != null).map(([name, value]) => (
        <Readout key={String(name)} label={String(name)} value={String(value)} />
      ))}
    </dl>
  );
}

function Readout({ label, value }: { label: string; value: string }) {
  return <><dt>{label}</dt><dd>{value}</dd></>;
}

async function Details({ repository, id, published, canEdit, canDelete, removed }: {
  repository: ContentRepository; id: string; published: boolean; canEdit: boolean; canDelete: boolean; removed: boolean;
}) {
  const path = articlePath(id, published);
  const state = published ? "published" : "draft";
  let article: Article | undefined;
  let data;
  let blocks;
  try {
    [article] = await repository.list("articles", state, { id, limit: 1 });
    if (article) {
      [data, blocks] = await Promise.all([
        blogChoices(repository, !published && canEdit),
        listEditorRows(repository, "article_blocks", state).then((rows) => rows.filter((row) => row.article_id === article?.id)),
      ]);
    }
  } catch (error) {
    handleBlogLoadError(error, path);
    return <BlogUnavailable path={path} />;
  }
  if (!article || !data || !blocks) notFound();

  return (
    <>
      <header className={styles.heading}>
        <h1>{article.title}</h1>
        <p>{published ? "Published article · Read-only" : "Article draft"}</p>
      </header>
      <section className={styles.card} aria-labelledby="article-details">
        <h2 id="article-details">Article details</h2>
        {published ? (
          <>
            <PublishedDetails article={article} category={String(data.categories.find(({ id: categoryId }) => categoryId === article.category_id)?.label ?? "Unavailable")}
              media={String(data.media.find(({ id: mediaId }) => mediaId === article.featured_media_id)?.asset_key ?? "None")} />
            {canEdit && (
              <DraftForm endpoint="/api/admin/blog/articles" returnPath={path} kind="clone"
                id={id} revision={article.revision} openRecordAt={blogPath + "/articles"} label="Create draft copy">
                <p className={styles.description}>Copy this article and its body blocks into an editable draft.</p>
              </DraftForm>
            )}
          </>
        ) : <ArticleForm article={article} categories={data.categories} media={data.media} />}
      </section>

      {published ? <PublishedBlocks blocks={blocks} media={data.media} /> :
        <DraftBlocks articleId={id} blocks={blocks} media={data.media} canDelete={canDelete} removed={removed} />}
      {canDelete && !published && (
        <DeleteArticleButton
          key={article.revision + ":" + blocks.map(({ id: blockId, revision }) => blockId + ":" + revision).join(",")}
          id={id}
          revision={article.revision}
          title={String(article.title ?? "Untitled draft")}
          blockCount={blocks.length}
          blockSnapshot={JSON.stringify(Object.fromEntries(blocks.map((block) => [block.id, block.revision])))}
        />
      )}
    </>
  );
}

export default async function ArticlePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  if (!uuid(id)) notFound();
  const search = await searchParams;
  if (search.state !== undefined && search.state !== "published") notFound();
  const published = search.state === "published";
  const { admin, directory } = await requireAdminPage(published ? "cms:read" : "content:write", articlePath(id, published));
  return (
    <main className={styles.editor}>
      <Link href={blogPath} className={journal.headingLink} prefetch={false}>Back to articles</Link>
      <Suspense fallback={<ContentEditorSkeleton label="Loading article…" showTabs={false} />}>
        <Details repository={directory.content} id={id} published={published}
          canEdit={admin.permissions.includes("content:write")} canDelete={admin.permissions.includes("content:delete")}
          removed={search.result === "deleted"} />
      </Suspense>
    </main>
  );
}
