import { agency } from "@/content/agency";
import type { MediaImage } from "@/content/media";
import type { EnquiryField } from "@/lib/enquiry";

/**
 * Everything the Contact page shows. The page and its components render these objects and hard-code
 * no text, links or image paths, so a CMS can later return the same shape. Contact details come from
 * `agency` (content/agency.ts), the single source for the verified name, address and phone number.
 * Add a field here only when the agency has confirmed it (email, WhatsApp, opening hours, social profiles).
 */

const asset = (file: string) => `/assets/images/royal-castellane/${file}`;

/** Embed hosts accepted for `location.embedUrl`. Anything else is ignored rather than loaded. */
const EMBED_PREFIXES = ["https://www.google.com/maps/embed", "https://www.openstreetmap.org/export/embed.html"] as const;

export const isEmbeddableMapUrl = (url: string | undefined): url is string =>
  Boolean(url) && EMBED_PREFIXES.some((prefix) => (url as string).startsWith(prefix));

/** Google Maps directions to a street address. A keyless link, not the agency's verified Business Profile pin. */
export const directionsUrlFor = (address: string): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;

export type ContactDetail = Readonly<{
  id: string;
  kind: "address" | "phone" | "email";
  label: string;
  value: string;
  /** Link target, for example `tel:+91…`. Leave out for plain text such as the address. */
  href?: string;
  /** Further numbers or addresses shown under the main value, each as its own link. */
  more?: readonly Readonly<{ value: string; href: string }>[];
}>;

const enquiryFields: readonly EnquiryField[] = [
  { name: "name", label: "Your name", type: "text", required: true, autoComplete: "name", width: "half", maxLength: 100, messages: { required: "Please enter your name." } },
  {
    name: "phone",
    label: "WhatsApp mobile number",
    type: "tel",
    required: true,
    autoComplete: "tel",
    inputMode: "tel",
    placeholder: "+91 98765 43210",
    helper: "Include your country code (for example +91). Our team will contact you on WhatsApp using this number.",
    width: "half",
    messages: {
      required: "Please enter your WhatsApp mobile number so our team can reach you.",
      invalid: "Please enter a valid WhatsApp mobile number with country code (7 to 15 digits).",
    },
  },
  { name: "email", label: "Email", type: "email", autoComplete: "email", inputMode: "email", maxLength: 120 },
  { name: "destination", label: "Travel destination", type: "text", placeholder: "Where would you like to travel?", autoComplete: "off", maxLength: 120 },
  { name: "travelDate", label: "Travel date", type: "date", autoComplete: "off", width: "half" },
  { name: "travellers", label: "Number of travellers", type: "number", inputMode: "numeric", min: 1, max: 50, autoComplete: "off", width: "half" },
  { name: "message", label: "Message", type: "textarea", rows: 4, maxLength: 1000, autoComplete: "off" },
];

export const contactContent = {
  seo: {
    title: "Contact Us",
    description: `Contact ${agency.name}, a travel agency in ${agency.location}. Call ${agency.phones.map((phone) => phone.display).join(" / ")} or send a travel enquiry.`,
  },

  /** Turn a section off by setting its flag to false. */
  sections: { details: true, form: true, location: true },

  intro: {
    eyebrow: "Contact",
    heading: "Plan your journey",
    lead: "Call us, visit our office in Kozhikode, or send an enquiry and tell us where you would like to travel.",
  },

  details: [
    { id: "office", kind: "address", label: "Visit our office", value: agency.address },
    {
      id: "phone",
      kind: "phone",
      label: "Call us",
      value: agency.phone.display,
      href: agency.phone.href,
      more: agency.phones.slice(1).map((phone) => ({ value: phone.display, href: phone.href })),
    },
    { id: "email", kind: "email", label: "Email us", value: "info@royalcastellane.com", href: "mailto:info@royalcastellane.com" },
  ] as readonly ContactDetail[],

  form: {
    heading: "Send an enquiry",
    submitLabel: "Send enquiry",
    sendingLabel: "Sending",
    requiredNote: "Fields without “optional” are required.",
    status: {
      invalid: "Please check the highlighted fields and try again.",
      unavailableTitle: "Your enquiry has not been sent",
      unavailableText: "Online enquiries are not connected yet, so nothing was sent or saved. To enquire, please call",
      sentTitle: "Thank you",
      sentText: "Your enquiry has been sent.",
      failedTitle: "Your enquiry could not be sent",
      failedText: "Please try again, or call",
    },
    fields: enquiryFields,
  },

  location: {
    eyebrow: "Find us",
    heading: "Our office in Kozhikode",
    address: agency.address,
    /**
     * Verified embed URL from Google Maps (Share > Embed a map), once the agency confirms its location.
     * Leave empty until then: the section shows the address, a directions link and a photograph instead.
     */
    embedUrl: "",
    embedTitle: `Map showing the ${agency.name} office in Kozhikode`,
    /** true: the map loads only after the visitor chooses to show it (no Google requests before that). */
    loadOnClick: true,
    showMapLabel: "Show map",
    mapPrivacyNote: "Showing the map loads content from Google.",
    /** Verified Google Business Profile or Maps link. Leave empty to link to the street address. */
    directionsUrl: "",
    directionsLabel: "Get directions",
    directionsNote: "Directions open Google Maps and use our street address.",
    image: {
      src: asset("kerala-backwaters.webp"),
      width: 342,
      height: 320,
      src2x: asset("kerala-backwaters@2x.webp"),
      width2x: 700,
      alt: "",
      focal: { x: 50, y: 55 },
    } as MediaImage,
  },
};

export type ContactContent = typeof contactContent;
