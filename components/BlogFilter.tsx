'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { BlogPost, BlogCategory } from '@/content/blog';
import { blogCategories } from '@/content/blog';
import { objectPositionFor } from '@/content/media';
import ResilientImage from './ResilientImage';

type Props = {
  posts: readonly BlogPost[];
  categories?: ReadonlyArray<{ slug: string; label: string }>;
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function CategoryChip({ label }: { label: string }) {
  return <span className="rc-blog-chip">{label}</span>;
}

function FeaturedCard({
  post,
  categories = blogCategories,
}: {
  post: BlogPost;
  categories?: ReadonlyArray<{ slug: string; label: string }>;
}) {
  const categoryLabel =
    categories.find((c) => c.slug === post.category)?.label ?? post.category;
  return (
    <article className="rc-blog-featured__card" aria-label={`Featured article: ${post.title}`}>
      <div className="rc-blog-featured__image-wrap">
        <ResilientImage
          src={post.featuredImage.src}
          alt={post.featuredImage.alt}
          width={post.featuredImage.width}
          height={post.featuredImage.height}
          loading="lazy"
          decoding="async"
          objectPosition={objectPositionFor(post.featuredImage)}
        />
      </div>
      <div className="rc-blog-featured__body">
        <CategoryChip label={categoryLabel} />
        <h2 className="rc-blog-featured__title">
          <Link href={`/blog/${post.slug}`}>{post.title}</Link>
        </h2>
        <p className="rc-blog-featured__excerpt">{post.excerpt}</p>
        <div className="rc-blog-featured__meta">
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          {post.readingTime && (
            <>
              <span aria-hidden="true" className="rc-blog-meta-sep">·</span>
              <span>{post.readingTime} min read</span>
            </>
          )}
        </div>
        <div className="rc-blog-featured__cta header-btn">
          <Link href={`/blog/${post.slug}`} aria-label={`Read: ${post.title}`}>
            Read Article
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" aria-hidden="true" focusable="false">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
                fill="currentColor"
              />
            </svg>
          </Link>
        </div>
      </div>
    </article>
  );
}

function ArticleCard({
  post,
  categories = blogCategories,
}: {
  post: BlogPost;
  categories?: ReadonlyArray<{ slug: string; label: string }>;
}) {
  const categoryLabel =
    categories.find((c) => c.slug === post.category)?.label ?? post.category;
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
        <CategoryChip label={categoryLabel} />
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

export default function BlogFilter({ posts, categories = blogCategories }: Props) {
  const [activeCategory, setActiveCategory] = useState<string>('all');

  // Derive categories that actually have published posts
  const usedCategories = categories.filter((cat) =>
    posts.some((p) => p.category === cat.slug),
  );

  const featuredPost = posts.find((p) => p.featured);

  const filteredPosts =
    activeCategory === 'all'
      ? posts
      : posts.filter((p) => p.category === activeCategory);

  // When a category filter is active, suppress the featured card from the grid too
  const gridPosts =
    activeCategory === 'all' && featuredPost
      ? filteredPosts.filter((p) => p.slug !== featuredPost.slug)
      : filteredPosts;

  const showFeatured = activeCategory === 'all' && Boolean(featuredPost);

  return (
    <>
      {/* Category filter */}
      {usedCategories.length > 0 && (
        <section className="rc-blog-filter" aria-label="Filter articles by category">
          <div className="rc-blog-container">
            <ul className="rc-blog-filter__chips" role="list">
              <li>
                <button
                  type="button"
                  className={`rc-blog-filter__chip${activeCategory === 'all' ? ' rc-blog-filter__chip--active' : ''}`}
                  aria-pressed={activeCategory === 'all'}
                  onClick={() => setActiveCategory('all')}
                >
                  All
                </button>
              </li>
              {usedCategories.map((cat) => (
                <li key={cat.slug}>
                  <button
                    type="button"
                    className={`rc-blog-filter__chip${activeCategory === cat.slug ? ' rc-blog-filter__chip--active' : ''}`}
                    aria-pressed={activeCategory === cat.slug}
                    onClick={() => setActiveCategory(cat.slug)}
                  >
                    {cat.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Featured article */}
      {showFeatured && featuredPost && (
        <section className="rc-blog-featured" aria-labelledby="rc-blog-featured-heading">
          <div className="rc-blog-container">
            <p className="rc-blog-eyebrow" id="rc-blog-featured-heading">Featured</p>
            <FeaturedCard post={featuredPost} categories={categories} />
          </div>
        </section>
      )}

      {/* Article grid */}
      <section className="rc-blog-grid-section" aria-label="Articles">
        <div className="rc-blog-container">
          {gridPosts.length > 0 ? (
            <ul className="rc-blog-grid" role="list">
              {gridPosts.map((post) => (
                <li key={post.slug}>
                  <ArticleCard post={post} categories={categories} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="rc-blog-empty" role="status">
              <p>No articles in this category yet.</p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
