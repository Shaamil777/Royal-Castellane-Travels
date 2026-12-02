type BrandImage = Readonly<{ src: string; width: number; height: number; srcSmall?: string; widthSmall?: number }>;

type PhoneNumber = Readonly<{ display: string; href: `tel:${string}` }>;

type AgencyProfile = Readonly<{
  name: string;
  shortName: string;
  tagline: string;
  category: string;
  location: string;
  address: string;
  /** The main number (first in `phones`). */
  phone: PhoneNumber;
  /** Every number the agency answers on, main number first. Show them together wherever a phone number appears. */
  phones: readonly PhoneNumber[];
  googleBusinessProfile: Readonly<{ rating: number; scale: number; reviewCount: number; url?: string }>;
  socialLinks: readonly Readonly<{ label: string; href: string; iconClass: string }>[];
}>;

const primaryPhone: PhoneNumber = { display: "+91 79941 86444", href: "tel:+917994186444" };
const secondaryPhone: PhoneNumber = { display: "+91 79941 15444", href: "tel:+917994115444" };

export const agency: AgencyProfile = {
  name: "Royal Castellane Holidays",
  shortName: "Royal Castellane",
  tagline: "Where Every Journey Becomes Royal",
  category: "Travel agency",
  location: "Kozhikode, Kerala, India",
  address: "2nd Floor, CD Tower, 4, Mini Bypass Road, Arayidathupalam, Kozhikode, Kerala 673004, India",
  phone: primaryPhone,
  phones: [primaryPhone, secondaryPhone],
  googleBusinessProfile: { rating: 5, scale: 5, reviewCount: 22 },
  socialLinks: [],
};

const asset = (file: string) => `/assets/images/royal-castellane/${file}`;
const officialLogo: BrandImage = { src: asset("logo.webp"), width: 1995, height: 788, srcSmall: asset("logo-640.webp"), widthSmall: 640 };

export const agencyAssets = {
  logos: {
    header: officialLogo,
    sticky: officialLogo,
    mobile: officialLogo,
    sidebar: officialLogo,
    footerHome: officialLogo,
    footerInner: officialLogo,
  },
  newsletter: asset("newsletter-traveler.webp"),
  favicon: asset("favicon.png"),
  breadcrumb: asset("inner-page-coast.webp"),
  footerGallery: [
    { src: asset("footer-backwaters.webp"), alt: "Houseboat on the Kerala backwaters" },
    { src: asset("footer-goa.webp"), alt: "Goa coastline at sunset" },
    { src: asset("footer-bali.webp"), alt: "Balinese temple gates" },
    { src: asset("footer-maldives.webp"), alt: "Overwater bungalows in the Maldives" },
    { src: asset("footer-hikers.webp"), alt: "Hikers in an alpine valley" },
    { src: asset("footer-ridge.webp"), alt: "Winding road across a mountain ridge" },
  ],
} as const;

export const homepageHeroIntro = "Discover memorable journeys, beautiful destinations and travel experiences designed around you.";

/**
 * Hero background. The poster is always shown and is the only visual on mobile,
 * with reduced motion, or with data saver. To add the licensed video, put the
 * files in /public/assets/video/ and set `sources`, e.g.
 *   sources: [
 *     { src: "/assets/video/hero.webm", type: "video/webm" },
 *     { src: "/assets/video/hero.mp4", type: "video/mp4" },
 *   ]
 * Keep it muted, roughly 8-15 seconds, 1280px wide and under about 3 MB.
 * No licensed video has been supplied yet, so `sources` is empty.
 */
/** Homepage sections that stay hidden until real content exists. */
export const homepageFlags = {
  // Sample packages are invented placeholders. Turn on only with real packages.
  showSamplePackages: false,
} as const;
export const homepageHeroVideo: Readonly<{ poster: string; sources: readonly Readonly<{ src: string; type: string }>[] }> = {
  poster: "/assets/images/royal-castellane/forest-coast.webp",
  sources: [],
};
/** srcSet for an image that has a @2x.webp copy next to it. Widths are the real pixel widths of each file. */
export const hiRes = (src: string, width: number, width2x: number) =>
  `${src} ${width}w, ${src.replace(/\.webp$/, "@2x.webp")} ${width2x}w`;
export const homepageMedia = {
  aboutExpedition: asset("about-road-expedition.webp"),
  aboutViewpoint: asset("about-mountain-viewpoint.webp"),
  testimonialQuote: asset("quote-mark.webp"),
  destination1: asset("kerala-backwaters.webp"),
  destination2: asset("goa-beach.webp"),
  destination3: asset("bali-temple.webp"),
  destination4: asset("swiss-alps.webp"),
  destination5: asset("singapore-bay.webp"),
  package1: asset("kerala-tea-estate.webp"),
  package2: asset("bali-temple-package.webp"),
  package3: asset("dubai-skyline.webp"),
  package4: asset("maldives-resort.webp"),
  gallery1: asset("gallery-indian-mountains.webp"),
  gallery2: asset("gallery-thailand.webp"),
  gallery3: asset("gallery-kayak.webp"),
  gallery4: asset("gallery-alpine-hikers.webp"),
  gallery5: asset("gallery-coast.webp"),
} as const;

export const homepageGalleryDescriptions = [
  "Mountain road in India",
  "Longtail boat beside limestone islands",
  "Kayaker on a forest lake",
  "Hikers in an alpine valley",
  "Traveler on a rocky coast at dawn",
] as const;

export const sampleHomeDestinations = [
  { name: "Kerala", alt: "A houseboat on the Kerala backwaters" },
  { name: "Goa", alt: "A golden beach in Goa" },
  { name: "Bali", alt: "Temple gateway in Bali" },
  { name: "Switzerland", alt: "Hiker in the Swiss Alps" },
  { name: "Singapore", alt: "Singapore skyline at dusk" },
] as const;

export const sampleHomePackages = [
  { location: "Kerala", region: "Kerala, India", name: "Kerala Getaway" },
  { location: "Bali", region: "Bali, Indonesia", name: "Bali Escape" },
  { location: "Dubai", region: "Dubai, UAE", name: "Dubai Discovery" },
  { location: "Maldives", region: "Maldives, Indian Ocean", name: "Maldives Retreat" },
] as const;

// ---------------------------------------------------------------------------
// Content collections. Empty means "nothing verified yet": the matching homepage
// section is hidden or shows its empty state. Fill these in (or load them from a CMS
// later) and the sections render without further code changes.
// ---------------------------------------------------------------------------

/** Where enquiry and newsletter forms are sent. Leave empty until the agency has its own form service. */
export const enquiryEndpoint = "";

export type BlogPost = Readonly<{
  title: string;
  href: string;
  image: string;
  imageAlt: string;
  /** Display date, e.g. "12 Jan, 2026". Omit when unknown. */
  date?: string;
  /** Only set when a real comment system exists. */
  commentCount?: number;
}>;

export type TeamMember = Readonly<{
  name: string;
  role: string;
  image: string;
  imageAlt: string;
  /** Only real, verified profiles. Omit when there are none. */
  socialLinks?: readonly Readonly<{ label: string; href: string; iconClass: string }>[];
}>;

export type Testimonial = Readonly<{
  /** Optional short heading for the card. */
  title?: string;
  quote: string;
  author: string;
  /** Reviewer's descriptor, e.g. trip taken. Omit when unknown. */
  detail?: string;
  /** 1 to 5. Omit when the review has no star rating. */
  rating?: number;
}>;

export const homepageBlogPosts: readonly BlogPost[] = [];
export const homepageTeam: readonly TeamMember[] = [];
export const homepageTestimonials: readonly Testimonial[] = [];
