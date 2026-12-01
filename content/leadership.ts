import type { MediaImage } from "@/content/media";

/**
 * Leadership profiles, shared by the homepage and the About page. Both render this one list, so a
 * CMS or database can later return the same shape without any UI change.
 *
 * Only the name and designation are confirmed. `shortDescription` and `biography` are optional and
 * stay unset until the agency supplies approved text. Do not add qualifications, experience or
 * achievements here unless they come from the directors.
 */
const asset = (file: string) => `/assets/images/royal-castellane/leadership/${file}`;

export type LeadershipMember = Readonly<{
  id: string;
  name: string;
  designation: string;
  image: MediaImage;
  shortDescription?: string;
  biography?: string;
  displayOrder: number;
}>;

/**
 * 640x800 portraits (4:5) with a 1280x1600 copy for high-density screens, cropped from the supplied
 * photographs without retouching. The focal point keeps the face in frame when CSS crops further.
 */
const portrait = (slug: string, alt: string): MediaImage => ({
  src: asset(`${slug}.webp`),
  width: 640,
  height: 800,
  src2x: asset(`${slug}@2x.webp`),
  width2x: 1280,
  alt,
  focal: { x: 50, y: 25 },
});

export const leadershipMembers: readonly LeadershipMember[] = [
  {
    id: "sudheesh-kumar-valappil",
    name: "Sudheesh Kumar Valappil",
    designation: "Director",
    image: portrait("sudheesh-kumar-valappil", "Portrait of Sudheesh Kumar Valappil, Director"),
    displayOrder: 1,
  },
  {
    id: "abdul-samad-muthassikavu",
    name: "Abdul Samad Muthassikavu",
    designation: "Director",
    image: portrait("abdul-samad-muthassikavu", "Portrait of Abdul Samad Muthassikavu, Director"),
    displayOrder: 2,
  },
];

export const leadershipContent = {
  eyebrow: "THE PEOPLE BEHIND THE JOURNEY",
  heading: "Meet Our Leadership",
  intro: "The directors behind Royal Castellane Holidays.",
  members: [...leadershipMembers].sort((a, b) => a.displayOrder - b.displayOrder),
};

export type LeadershipContent = typeof leadershipContent;
