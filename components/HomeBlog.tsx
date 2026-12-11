'use client';

import Link from 'next/link';
import type { BlogPost } from '@/content/agency';
import ResilientImage from './ResilientImage';

const calendarIcon = (
  <svg width="16" height="15" viewBox="0 0 16 15" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M0.468054 11.2505H12.7186C12.8285 11.2505 12.9347 11.2121 13.0189 11.142C13.1366 11.0435 15.8207 8.73446 15.9843 3.75017H2.82747C2.66443 8.27456 0.19251 10.4012 0.166821 10.4224C0.0162208 10.5496 -0.039188 10.7575 0.0285651 10.9424C0.0958494 11.1269 0.271201 11.2505 0.468054 11.2505ZM15.5312 0.937542H13.1874V0.468771C13.1874 0.206259 12.9811 0 12.7186 0C12.4561 0 12.2498 0.206259 12.2498 0.468771V0.937542H9.8747V0.468771C9.8747 0.206259 9.66844 0 9.40593 0C9.14342 0 8.93716 0.206259 8.93716 0.468771V0.937542H6.5933V0.468771C6.5933 0.206259 6.38704 0 6.12453 0C5.86202 0 5.65576 0.206259 5.65576 0.468771V0.937542H3.3119C3.04939 0.937542 2.84313 1.1438 2.84313 1.40631V2.81263H16V1.40631C16 1.1438 15.7937 0.937542 15.5312 0.937542Z"
      fill="var(--color-gold)"
    />
    <path
      d="M13.621 11.861C13.3665 12.073 13.0469 12.1883 12.7187 12.1883H2.84326V13.5946C2.84326 13.8538 3.05293 14.0634 3.31203 14.0634H15.5313C15.7904 14.0634 16.0001 13.8538 16.0001 13.5946V8.33984C15.0963 10.5572 13.8351 11.6818 13.621 11.861Z"
      fill="var(--color-gold)"
    />
  </svg>
);

const commentIcon = (
  <svg width="17" height="16" viewBox="0 0 17 16" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M15.1875 0H1.6875C0.757125 0 0 0.757125 0 1.6875V10.6875C0 11.6179 0.757125 12.375 1.6875 12.375H3.375V15.1875C3.37518 15.2934 3.40522 15.3971 3.46167 15.4867C3.51813 15.5763 3.59871 15.6482 3.69415 15.694C3.7896 15.7399 3.89605 15.7579 4.00128 15.746C4.10651 15.7342 4.20626 15.6928 4.28906 15.6268L8.35369 12.375H15.1875C16.1179 12.375 16.875 11.6179 16.875 10.6875V1.6875C16.875 0.757125 16.1179 0 15.1875 0ZM8.4375 7.875H3.9375C3.78832 7.875 3.64524 7.81574 3.53975 7.71025C3.43426 7.60476 3.375 7.46168 3.375 7.3125C3.375 7.16332 3.43426 7.02024 3.53975 6.91475C3.64524 6.80926 3.78832 6.75 3.9375 6.75H8.4375C8.58668 6.75 8.72976 6.80926 8.83525 6.91475C8.94074 7.02024 9 7.16332 9 7.3125C9 7.46168 8.94074 7.60476 8.83525 7.71025C8.72976 7.81574 8.58668 7.875 8.4375 7.875ZM12.9375 5.625H3.9375C3.78832 5.625 3.64524 5.56574 3.53975 5.46025C3.43426 5.35476 3.375 5.21168 3.375 5.0625C3.375 4.91332 3.43426 4.77024 3.53975 4.66475C3.64524 4.55926 3.78832 4.5 3.9375 4.5H12.9375C13.0867 4.5 13.2298 4.55926 13.3352 4.66475C13.4407 4.77024 13.5 4.91332 13.5 5.0625C13.5 5.21168 13.4407 5.35476 13.3352 5.46025C13.2298 5.56574 13.0867 5.625 12.9375 5.625Z"
      fill="var(--color-gold)"
    />
  </svg>
);

const arrowIcon = (fill: string) => (
  <svg width="16" height="12" viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
      fill={fill}
    />
  </svg>
);

function BlogMeta({ post }: { post: BlogPost }) {
  const hasComments = typeof post.commentCount === 'number';
  if (!post.date && !hasComments) return null;
  return (
    <div className="blog-meta">
      {post.date && (
        <Link href={post.href}>
          {calendarIcon}
          {post.date}
        </Link>
      )}
      {hasComments && (
        <p>
          {commentIcon}
          {String(post.commentCount).padStart(2, '0')} Comments
        </p>
      )}
    </div>
  );
}

/** Homepage blog section. Renders nothing until there are real posts. First post is the featured card. */
export default function HomeBlog({ posts }: { posts: readonly BlogPost[] }) {
  if (posts.length === 0) return null;
  const [featured, ...rest] = posts.slice(0, 4);

  return (
    <div className="latest-blog-section">
      <div className="auto-container">
        <div className="row">
          <div className="col-lg-12">
            <div className="section-main-title text-center">
              <div className="section-title">
                <h1 className="text-effect text-white"><span>BLOG</span> read latest blog</h1>
                <h1 className="text-effect text-white">from our recent insights</h1>
              </div>
            </div>
          </div>
        </div>
        <div className="row fade-wrapper">
          <div className="col-xl-6 col-lg-6 col-md-12">
            <div className="single-blog-box wow fadeInUp">
              <div className="blog-thumb reveal">
                <ResilientImage src={featured.image} alt={featured.imageAlt} />
              </div>
              <div className="blog-content">
                <h1 className="blog-title"><Link href={featured.href} data-cursor-text="View">{featured.title}</Link></h1>
                <BlogMeta post={featured} />
                <div className="blog-btn defult-btn">
                  <Link href={featured.href}>explore more{arrowIcon('white')}</Link>
                </div>
              </div>
            </div>
          </div>
          {rest.length > 0 && (
            <div className="col-xl-6 col-lg-6 col-md-12">
              {rest.map((post, index) => (
                <div
                  key={post.href + post.title}
                  className={index === 0 ? 'blog-single-box fadeInUp' : 'blog-single-box wow fadeInUp'}
                  data-wow-delay={index > 0 ? `${index * 300}ms` : undefined}
                >
                  <div className="blog-content">
                    <h1 className="blog-title"><Link href={post.href} data-cursor-text="View">{post.title}</Link></h1>
                    <BlogMeta post={post} />
                    <div className="blog-btn-right">
                      <Link href={post.href}>explore more{arrowIcon('var(--color-gold)')}</Link>
                    </div>
                  </div>
                  <div className="blog-thumb reveal">
                    <ResilientImage src={post.image} alt={post.imageAlt} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
