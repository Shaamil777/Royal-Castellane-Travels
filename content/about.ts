import { agency } from "@/content/agency";
import type { MediaImage } from "@/content/media";

/**
 * Everything the About page shows. The page and its components render these objects and hard-code
 * no text, links or image paths, so a CMS can later return the same shape. Facts come from `agency`
 * (content/agency.ts), the single source for the verified name, address, phone and Google rating.
 *
 * Add a section here only when the agency has confirmed its content. Founder, team, history,
 * years of experience, services, awards and customer numbers are NOT confirmed, so nothing about
 * them appears on this page.
 */

const asset = (file: string) => `/assets/images/royal-castellane/${file}`;

const { rating, scale, reviewCount } = agency.googleBusinessProfile;

export const aboutContent = {
  seo: {
    title: "About Us",
    description: `${agency.name} is a travel agency in ${agency.location}. ${agency.tagline}.`,
  },

  /** Turn a section off by setting its flag to false. */
  sections: { intro: true, rating: true, leadership: true, cta: true },

  intro: {
    eyebrow: "About Royal Castellane",
    heading: agency.tagline,
    paragraphs: [
      `${agency.name} is a travel agency based in Kozhikode, Kerala, India.`,
      "We invite travellers to discover memorable journeys, beautiful destinations and travel experiences designed around them.",
    ] as readonly string[],
    detail: { label: "Our office", value: agency.address },
    /**
     * 460px file with a 920px copy for high-density screens. The page never shows it wider than 460px,
     * so it stays sharp. Replace with agency photography when available.
     */
    image: {
      src: asset("about-road-expedition.webp"),
      width: 960,
      height: 1200,
      src2x: asset("about-road-expedition@2x.webp"),
      width2x: 1600,
      alt: "A white jeep parked on a mountain road while two travellers look out over snow-capped peaks",
      focal: { x: 50, y: 45 },
    } as MediaImage,
  },

  rating: {
    eyebrow: "Google reviews",
    title: "Our rating on Google",
    lede: "The score shown here is taken from our Google Business Profile.",
    linkLabel: "Read reviews on Google",
  },

  cta: {
    heading: "Plan Your Next Journey",
    description: "Start planning your next travel experience.",
    button: { label: "Plan Your Trip", href: "/contact" },
    phone: { show: true, label: "Or call us" },
  },
};

export type AboutContent = typeof aboutContent;
