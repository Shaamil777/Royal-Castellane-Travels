import { agency, homepageGalleryDescriptions, sampleHomeDestinations } from "@/content/agency";
import type { MediaImage } from "@/content/media";

/**
 * Homepage content, typed and separate from the components that render it.
 * Today it is built from local files. A CMS can later return objects of the same
 * shapes and the sections render unchanged.
 */

const asset = (file: string) => `/assets/images/royal-castellane/${file}`;

/** Builds a MediaImage for a file that has an `@2x.webp` copy beside it. */
const photo = (
  file: string,
  size: Readonly<{ width: number; height: number; width2x?: number }>,
  alt: string,
  focal?: MediaImage["focal"],
): MediaImage => ({
  src: asset(file),
  alt,
  width: size.width,
  height: size.height,
  ...(size.width2x ? { src2x: asset(file.replace(/\.webp$/, "@2x.webp")), width2x: size.width2x } : {}),
  ...(focal ? { focal } : {}),
});

export type Cta = Readonly<{ label: string; href: string }>;
export type SectionHeadingContent = Readonly<{ eyebrow: string; lines: readonly string[] }>;
export type DestinationItem = Readonly<{
  name: string;
  /** Optional one-line description. Shown under the name when present. */
  description?: string;
  image: MediaImage;
  href: string;
}>;

const destinationImages: readonly MediaImage[] = [
  photo("kerala-backwaters.webp", { width: 342, height: 320, width2x: 700 }, sampleHomeDestinations[0].alt),
  photo("goa-beach.webp", { width: 342, height: 320, width2x: 700 }, sampleHomeDestinations[1].alt),
  photo("bali-temple.webp", { width: 342, height: 320, width2x: 700 }, sampleHomeDestinations[2].alt),
  photo("swiss-alps.webp", { width: 342, height: 320, width2x: 700 }, sampleHomeDestinations[3].alt, { x: 50, y: 40 }),
  photo("singapore-bay.webp", { width: 346, height: 361, width2x: 700 }, sampleHomeDestinations[4].alt),
];

const galleryFiles = [
  "gallery-indian-mountains.webp",
  "gallery-thailand.webp",
  "gallery-kayak.webp",
  "gallery-alpine-hikers.webp",
  "gallery-coast.webp",
] as const;

const aboutBody = `${agency.name} is based at CD Tower, Arayidathupalam, Kozhikode, and is rated ${agency.googleBusinessProfile.rating.toFixed(1)} out of ${agency.googleBusinessProfile.scale} on Google from ${agency.googleBusinessProfile.reviewCount} reviews.`;

export const homeContent = {
  /** Switch a whole section off without touching code. */
  sections: {
    booking: true,
    destinations: true,
    about: true,
    gallery: true,
    rating: true,
    promo: true,
    leadership: true,
  },

  hero: {
    cta: { label: "Plan your trip", href: "/contact" } as Cta,
  },

  booking: {
    destinationLabel: "Destination",
    destinationPlaceholder: "Where would you like to go?",
    dateLabel: "Travel date",
    submitLabel: "Enquire now",
    note: "Online enquiries are not connected yet, so nothing is sent from this form. To enquire, call",
  },

  destinations: {
    heading: { eyebrow: "destination", lines: ["browse our top", "destinations"] } as SectionHeadingContent,
    items: sampleHomeDestinations.map(
      (destination, index): DestinationItem => ({
        name: destination.name,
        image: destinationImages[index],
        href: "/contact",
      }),
    ),
  },

  about: {
    heading: {
      eyebrow: "About us",
      lines: [agency.category, `in ${agency.location.split(",")[0]}`],
    } as SectionHeadingContent,
    body: aboutBody,
    cta: { label: "more about us", href: "/about" } as Cta,
    /** `back` sits behind and to the left; `front` overlaps it on wide screens. */
    images: {
      back: photo(
        "about-road-expedition.webp",
        { width: 460, height: 575, width2x: 920 },
        "Travellers beside a jeep on a Himalayan mountain road",
        { x: 50, y: 55 },
      ),
      front: photo(
        "about-mountain-viewpoint.webp",
        { width: 453, height: 575, width2x: 906 },
        "A traveller breathing in the view above the clouds",
        { x: 50, y: 30 },
      ),
    },
  },

  gallery: {
    heading: { eyebrow: "Gallery", lines: ["see our travel", "photography"] } as SectionHeadingContent,
    items: galleryFiles.map((file, index) => photo(file, { width: 384, height: 500, width2x: 768 }, homepageGalleryDescriptions[index])),
  },

  rating: {
    eyebrow: "Google reviews",
    title: "Our rating on Google",
    lede: "The score shown here is taken from our Google Business Profile.",
    linkLabel: "Read reviews on Google",
  },

  promo: {
    text: `Plan your next escape with ${agency.shortName}`,
    cta: { label: "Plan your trip", href: "/contact" } as Cta,
  },
};
