import Link from "next/link";
import { defaultHeroImage } from "@/content/pages";
import type { Crumb, InnerHeroContent } from "@/content/pages";
import { objectPositionFor, srcSetFor } from "@/content/media";

/**
 * Banner at the top of every inner page: photograph under an olive tint, the page title,
 * an optional sentence, and the breadcrumb trail. Styling lives in the `.rc-inner-hero`
 * block of agency-brand.css and touches no template class.
 */
export default function InnerHero({
  title,
  description,
  breadcrumbs,
  image = defaultHeroImage,
  overlay = "olive",
}: InnerHeroContent) {
  const trail: readonly Crumb[] | false = breadcrumbs === undefined ? [{ label: "Home", href: "/" }, { label: title }] : breadcrumbs;
  const objectPosition = objectPositionFor(image);

  return (
    <section className={`rc-inner-hero${overlay === "none" ? " rc-inner-hero--plain" : ""}`}>
      <div className="rc-inner-hero__media" aria-hidden="true">
        <img
          src={image.src}
          srcSet={srcSetFor(image)}
          sizes="100vw"
          width={image.width}
          height={image.height}
          alt=""
          fetchPriority="high"
          decoding="async"
          style={objectPosition ? { objectPosition } : undefined}
        />
      </div>
      <div className="rc-inner-hero__inner">
        {trail && trail.length > 0 && (
          <nav className="rc-inner-hero__crumbs" aria-label="Breadcrumb">
            <ol>
              {trail.map((crumb, index) => {
                const isCurrent = index === trail.length - 1;
                return (
                  <li key={`${crumb.label}-${index}`}>
                    {crumb.href && !isCurrent ? (
                      <Link href={crumb.href}>{crumb.label}</Link>
                    ) : (
                      <span aria-current={isCurrent ? "page" : undefined}>{crumb.label}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
        <h1 className="rc-inner-hero__title">{title}</h1>
        {description && <p className="rc-inner-hero__lead">{description}</p>}
      </div>
    </section>
  );
}
