import type { Metadata } from "next";
import InnerHero from "@/components/InnerHero";
import BlogFilter from "@/components/BlogFilter";
import { getPublicBlogIndexView } from "@/lib/cms/public-content";

export async function generateMetadata(): Promise<Metadata> {
  const { seoTitle, seoDescription } = await getPublicBlogIndexView();
  return {
    title: seoTitle,
    description: seoDescription,
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      type: "website",
    },
  };
}

export default async function BlogPage() {
  const { posts, categories, hero } = await getPublicBlogIndexView();

  return (
    <main className="rc-blog">
      <InnerHero {...hero} />

      {/* Editorial introduction */}
      <section className="rc-blog-intro" aria-labelledby="rc-blog-intro-heading">
        <div className="rc-blog-container">
          <h2 className="rc-blog-intro__heading" id="rc-blog-intro-heading">
            Stories for the Journey
          </h2>
          <p className="rc-blog-intro__body">
            Travel is not only about where you go — it is about what you notice when you get there.
            This journal covers destinations worth knowing, the planning that makes a trip work, and
            the quieter experiences that stay with you long after you are home. Whether you are drawn
            to the backwaters of Kerala, the high passes of the Alps, or somewhere you have not yet
            imagined, there is something here to start you thinking.
          </p>
        </div>
      </section>

      {/* Filter, featured card, and article grid — client component owns interaction state */}
      {posts.length > 0 ? (
        <BlogFilter posts={posts} categories={categories} />
      ) : (
        <section className="rc-blog-grid-section">
          <div className="rc-blog-container">
            <div className="rc-blog-empty" role="status">
              <p>No articles have been published yet. Check back soon.</p>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
