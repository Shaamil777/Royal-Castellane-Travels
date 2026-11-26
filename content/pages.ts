import type { MediaImage } from "@/content/media";

/**
 * Content for the shared inner-page hero. Pages render these objects and never hard-code a title,
 * a breadcrumb trail or an image path, so a CMS can later supply the same shape.
 */

export type Crumb = Readonly<{ label: string; /** Leave out for the current page. */ href?: string }>;

export type InnerHeroContent = Readonly<{
  title: string;
  /** One short sentence under the title. Only add text the agency has confirmed. */
  description?: string;
  /** Defaults to Home > title. Pass `false` to hide the trail. */
  breadcrumbs?: readonly Crumb[] | false;
  /** Defaults to `defaultHeroImage`. */
  image?: MediaImage;
  /** "olive" (default) darkens the photo with the brand olive; "none" shows it untinted. */
  overlay?: "olive" | "none";
}>;

const asset = (file: string) => `/assets/images/royal-castellane/${file}`;

/**
 * Banner photograph used until the agency supplies its own. `src` is the 1280px copy and `src2x` the
 * 1920px original, so the browser downloads only what the screen needs. Alt is empty because the
 * photograph is decorative.
 */
export const defaultHeroImage: MediaImage = {
  src: asset("bg-coast-1280.webp"),
  width: 1280,
  height: 427,
  src2x: asset("inner-page-coast.webp"),
  width2x: 1920,
  alt: "",
  focal: { x: 50, y: 45 },
};

export const innerPages = {
  about: { title: "About Us" },
  contact: { title: "Contact Us" },
  blog: { title: "Blog" },
} as const satisfies Record<string, InnerHeroContent>;
