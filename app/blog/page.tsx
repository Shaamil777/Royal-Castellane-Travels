import type { Metadata } from "next";
import InnerHero from "@/components/InnerHero";
import BlogFilter from "@/components/BlogFilter";
import { getPublishedPosts } from "@/content/blog";
import { agency } from "@/content/agency";
import { innerPages } from "@/content/pages";

const seoTitle = `Travel Journal | ${agency.name}`;
const seoDescription =
  "Destination guides, travel planning insights and journey stories from the Royal Castellane editorial team. Inspiration for your next trip.";

export const metadata: Metadata = {
  title: seoTitle,
  description: seoDescription,
  openGraph: {
    title: seoTitle,
    description: seoDescription,
    type: "website",
  },
};

export default function BlogPage() {
  const posts = getPublishedPosts();

  return (
    <main className="rc-blog">
      <InnerHero {...innerPages.blog} />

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
        <BlogFilter posts={posts} />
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
