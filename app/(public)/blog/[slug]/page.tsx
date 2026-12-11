import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import InnerHero from "@/components/InnerHero";
import ResilientImage from "@/components/ResilientImage";
import RevealOnView from "@/components/RevealOnView";
import {
  blogCategories,
  type BlogPost,
  type ContentBlock,
} from "@/content/blog";
import { objectPositionFor } from "@/content/media";
import { getPublicBlogPostView, getPublicBlogSlugs } from "@/lib/cms/public-content";

export const dynamicParams = true;

// ---------------------------------------------------------------------------
// Static params
// ---------------------------------------------------------------------------

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return getPublicBlogSlugs();
}

// ---------------------------------------------------------------------------
// SEO metadata
// ---------------------------------------------------------------------------

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const view = await getPublicBlogPostView(slug);

  if (!view) {
    return {};
  }

  const { post } = view;
  const title = post.seoTitle ?? post.title;
  const description = post.seoDescription ?? post.excerpt;

  return {
    title,
    description,
    openGraph: { title, description, type: "article" },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function categoryLabel(
  slug: BlogPost["category"],
  categories: ReadonlyArray<{ slug: string; label: string }> = blogCategories,
): string {
  return categories.find((c) => c.slug === slug)?.label ?? slug;
}

// ---------------------------------------------------------------------------
// Content block renderer
// ---------------------------------------------------------------------------

function renderBlock(block: ContentBlock, index: number): React.ReactNode {
  switch (block.type) {
    case "paragraph":
      return <p key={index}>{block.text}</p>;

    case "heading": {
      const Tag = `h${block.level}` as "h2" | "h3" | "h4";
      return <Tag key={index}>{block.text}</Tag>;
    }

    case "image":
      return (
        <figure key={index}>
          <ResilientImage
            src={block.src}
            alt={block.alt}
            width={block.width}
            height={block.height}
            loading="lazy"
            decoding="async"
          />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );

    case "list": {
      const Tag = block.style === "numbered" ? "ol" : "ul";
      return (
        <Tag key={index}>
          {block.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </Tag>
      );
    }

    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Related articles card
// ---------------------------------------------------------------------------

function RelatedCard({
  post,
  categories,
}: {
  post: BlogPost;
  categories: ReadonlyArray<{ slug: string; label: string }>;
}) {
  const label = categoryLabel(post.category, categories);
  return (
    <article className="rc-blog-card">
      <div className="rc-blog-card__image-wrap">
        <Link href={`/blog/${post.slug}`} tabIndex={-1} aria-hidden="true">
          <ResilientImage
            src={post.featuredImage.src}
            alt={post.featuredImage.alt}
            width={post.featuredImage.width}
            height={post.featuredImage.height}
            loading="lazy"
            decoding="async"
            objectPosition={objectPositionFor(post.featuredImage)}
          />
        </Link>
      </div>
      <div className="rc-blog-card__body">
        <span className="rc-blog-chip">{label}</span>
        <h3 className="rc-blog-card__title">
          <Link href={`/blog/${post.slug}`}>{post.title}</Link>
        </h3>
        <p className="rc-blog-card__excerpt">{post.excerpt}</p>
        <div className="rc-blog-card__meta">
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          {post.readingTime && (
            <>
              <span aria-hidden="true" className="rc-blog-meta-sep">·</span>
              <span>{post.readingTime} min read</span>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const view = await getPublicBlogPostView(slug);

  if (!view) {
    notFound();
  }

  const { post, allPublished: publishedPosts, categories, heroImage } = view;

  // Related articles: same category first, then supplement from others
  const allPublished = publishedPosts.filter((p) => p.slug !== slug);
  const sameCategory = allPublished.filter((p) => p.category === post.category);
  const otherCategory = allPublished.filter((p) => p.category !== post.category);

  let related = sameCategory.slice(0, 3);
  if (related.length < 3) {
    related = [...related, ...otherCategory].slice(0, 3);
  }

  const objectPosition = objectPositionFor(post.featuredImage);

  return (
    <main className="rc-article">
      {/* ------------------------------------------------------------------ */}
      {/* Hero                                                                */}
      {/* ------------------------------------------------------------------ */}
      <InnerHero
        title={post.title}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
          { label: post.title },
        ]}
        image={heroImage}
        overlay="olive"
      />

      {/* ------------------------------------------------------------------ */}
      {/* Back link + article header                                          */}
      {/* ------------------------------------------------------------------ */}
      <div className="rc-article__container">
        <nav className="rc-article__back" aria-label="Back to blog">
          <Link href="/blog">
            <svg
              width="16"
              height="12"
              viewBox="0 0 16 12"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M1.04 6.8608C3.1854 6.8608 5.1408 8.8144 5.1408 10.9616V11.8416H6.9008V10.9616C6.9008 9.4005 6.2162 7.9362 5.1417 6.8608H16V5.1008H5.1417C6.2162 4.0254 6.9008 2.5611 6.9008 1V0.1200H5.1408V1C5.1408 3.1464 3.1854 5.1008 1.04 5.1008H0.16V6.8608H1.04Z"
                fill="currentColor"
              />
            </svg>
            Back to Blog
          </Link>
        </nav>

        <header className="rc-article__header">
          <span className="rc-blog-chip">{categoryLabel(post.category, categories)}</span>
          <time className="rc-article__date" dateTime={post.publishedAt}>
            {formatDate(post.publishedAt)}
          </time>
          {post.readingTime && (
            <>
              <span aria-hidden="true" className="rc-blog-meta-sep">·</span>
              <span className="rc-article__reading-time">{post.readingTime} min read</span>
            </>
          )}
          {post.author && (
            <>
              <span aria-hidden="true" className="rc-blog-meta-sep">·</span>
              <span className="rc-article__author">{post.author.name}</span>
            </>
          )}
        </header>

        {/* ---------------------------------------------------------------- */}
        {/* Featured image                                                    */}
        {/* ---------------------------------------------------------------- */}
        <div className="rc-article__featured-image">
          <ResilientImage
            src={post.featuredImage.src}
            alt={post.featuredImage.alt}
            width={post.featuredImage.width}
            height={post.featuredImage.height}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            objectPosition={objectPosition}
          />
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Article body                                                      */}
        {/* ---------------------------------------------------------------- */}
        <div className="rc-article__body">
          {post.content.map((block, i) => renderBlock(block, i))}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Related articles                                                    */}
      {/* ------------------------------------------------------------------ */}
      {related.length > 0 && (
        <section
          className="rc-article__related"
          aria-labelledby="rc-article-related-heading"
        >
          <div className="rc-article__wide-container">
            <RevealOnView>
              <h2 className="rc-article__related-heading" id="rc-article-related-heading">
                More to Explore
              </h2>
              <ul className="rc-article__related-grid rc-blog-grid" role="list">
                {related.map((p) => (
                  <li key={p.slug}>
                    <RelatedCard post={p} categories={categories} />
                  </li>
                ))}
              </ul>
            </RevealOnView>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* CTA                                                                 */}
      {/* ------------------------------------------------------------------ */}
      <section className="rc-article-cta" aria-labelledby="rc-article-cta-heading">
        <RevealOnView className="rc-article-cta__inner">
          <h2 className="rc-article-cta__heading" id="rc-article-cta-heading">
            Ready to plan your journey?
          </h2>
          <p className="rc-article-cta__body">
            Speak with our team to begin putting together the trip that is right for you.
          </p>
          <Link href="/contact" className="rc-article-cta__btn">
            Get in touch
          </Link>
        </RevealOnView>
      </section>
    </main>
  );
}
