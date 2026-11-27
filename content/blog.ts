/**
 * Blog content model and data for Royal Castellane Holidays.
 *
 * Everything the blog pages need is defined here: types, category metadata,
 * helper functions, and the posts collection. Pages and components render these
 * objects and hard-code no text or image paths, so a CMS can later return the
 * same shape without requiring any component changes.
 */

// ---------------------------------------------------------------------------
// Category
// ---------------------------------------------------------------------------

/** Union of all valid blog category slugs. */
export type BlogCategory =
  | "destinations"
  | "kerala"
  | "travel-tips"
  | "experiences"
  | "planning"
  | "sustainability";

/** Display labels paired with each category slug. */
export const blogCategories: readonly { slug: BlogCategory; label: string }[] = [
  { slug: "destinations", label: "Destinations" },
  { slug: "kerala", label: "Kerala" },
  { slug: "travel-tips", label: "Travel Tips" },
  { slug: "experiences", label: "Experiences" },
  { slug: "planning", label: "Planning" },
  { slug: "sustainability", label: "Sustainability" },
] as const;

// ---------------------------------------------------------------------------
// Content blocks
// ---------------------------------------------------------------------------

/**
 * Discriminated union for structured article body content. Using typed blocks
 * instead of raw HTML keeps content portable and CMS-friendly.
 */
export type ContentBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: 2 | 3 | 4; text: string }
  | {
      type: "image";
      src: string;
      alt: string;
      width: number;
      height: number;
      /** Optional caption displayed beneath the image. */
      caption?: string;
    }
  | { type: "list"; style: "bullet" | "numbered"; items: readonly string[] };

// ---------------------------------------------------------------------------
// BlogPost
// ---------------------------------------------------------------------------

/** A single blog article. All required fields must come from real, verified content. */
export type BlogPost = Readonly<{
  /** URL-safe identifier used to build the article's path, e.g. "kerala-backwaters-guide". */
  slug: string;

  /** Article title as it appears in headings and browser tabs. */
  title: string;

  /** Short summary used in listing cards and meta description fallback. */
  excerpt: string;

  /**
   * Hero image for the article. The optional `focal` property follows the
   * FocalPoint pattern from content/media.ts: percentages of the image
   * ({ x: 50, y: 50 } is the centre).
   */
  featuredImage: Readonly<{
    src: string;
    alt: string;
    width: number;
    height: number;
    focal?: Readonly<{ x: number; y: number }>;
  }>;

  /** Category this post belongs to. */
  category: BlogCategory;

  /** Publication date as an ISO 8601 date string, e.g. "2025-01-15". */
  publishedAt: string;

  /** Last-updated date as an ISO 8601 date string. Only set when the article has genuinely been revised. */
  updatedAt?: string;

  /**
   * Article author.
   * @warning Only add when the person is real and verified.
   */
  author?: Readonly<{
    name: string;
    /** Job title or descriptor, e.g. "Travel Writer". */
    role?: string;
  }>;

  /**
   * Estimated reading time in minutes.
   * @remarks Only set when calculated from real body content.
   */
  readingTime?: number;

  /** Structured article body. Render each block according to its `type` discriminant. */
  content: readonly ContentBlock[];

  /** Overrides `title` in the `<title>` tag and OpenGraph title when set. */
  seoTitle?: string;

  /** Overrides `excerpt` in the meta description and OpenGraph description when set. */
  seoDescription?: string;

  /** "published" posts are publicly visible; "draft" posts are excluded from all public routes. */
  status: "published" | "draft";

  /** Mark as true to surface the post in featured/highlighted contexts. */
  featured?: boolean;
}>;

// ---------------------------------------------------------------------------
// Posts collection
// ---------------------------------------------------------------------------

export const blogPosts: readonly BlogPost[] = [
  // ---------------------------------------------------------------------------
  // 1. Kerala Backwaters — featured
  // ---------------------------------------------------------------------------
  {
    slug: "life-on-the-kerala-backwaters",
    title: "Life on the Kerala Backwaters",
    excerpt:
      "A slow journey through Kerala's interconnected waterways reveals a quieter side of India — palm-fringed canals, village life at the water's edge, and nights on a houseboat rocking gently under open skies.",
    featuredImage: {
      src: "/assets/images/royal-castellane/blog-lagoon.webp",
      alt: "A houseboat drifting through palm-lined backwater canals in Kerala",
      width: 1200,
      height: 800,
      focal: { x: 50, y: 55 },
    },
    category: "kerala",
    publishedAt: "2025-03-12",
    author: { name: "Royal Castellane Editorial" },
    readingTime: 6,
    featured: true,
    status: "published",
    seoTitle: "Life on the Kerala Backwaters — A Guide to Houseboat Travel",
    seoDescription:
      "Explore Kerala's backwaters by houseboat: what to expect, the best stretches of water to cruise, and how to make the most of a slow journey through one of India's most distinctive landscapes.",
    content: [
      {
        type: "paragraph",
        text: "Kerala's backwaters are not a single body of water. They are a network of roughly 900 kilometres of interconnected lakes, rivers, estuaries and lagoons running parallel to the Arabian Sea coast. Villages sit at the water's edge; children walk to school along narrow earthen bunds; fishermen cast their nets in the grey hours before sunrise. Travel here slows down in a way that is hard to manufacture anywhere else.",
      },
      {
        type: "heading",
        level: 2,
        text: "Alleppey: the starting point most travellers choose",
      },
      {
        type: "paragraph",
        text: "Alappuzha — still widely called Alleppey — is the most common place to board a houseboat. The town sits at the junction of several canals and is well connected by rail from Kochi and Thiruvananthapuram. Most houseboat itineraries depart in the late morning and return the following day, drifting south through the Vembanad Lake and into the quieter channels beyond Kuttanad.",
      },
      {
        type: "paragraph",
        text: "The kettuvallam — the traditional rice barge converted into a floating guesthouse — typically carries one to three bedrooms, a sitting area, and a small kitchen at the stern where a cook prepares meals using whatever the local markets supplied that morning. Coconut-based curries, fresh karimeen (pearl spot fish), steamed rice and ripe plantains appear at mealtimes with reliable consistency.",
      },
      {
        type: "heading",
        level: 2,
        text: "What the journey actually feels like",
      },
      {
        type: "paragraph",
        text: "The pace is the point. There is no schedule beyond meals and sunrise. You watch the light change on the water, spot kingfishers on low-hanging branches, and drift past small churches whose bells carry clearly across the stillness of the late afternoon. Kumarakom, further north on the eastern edge of Vembanad Lake, offers a quieter alternative embarkation point with less boat traffic in the channels.",
      },
      {
        type: "heading",
        level: 3,
        text: "Practical considerations before you go",
      },
      {
        type: "list",
        style: "bullet",
        items: [
          "November to February is the most comfortable period — dry, with manageable temperatures around 28–32°C.",
          "Monsoon (June to August) transforms the landscape dramatically but brings choppy conditions on open stretches of Vembanad Lake.",
          "Premium houseboats have air conditioning; budget options use ceiling fans — both are adequate in winter.",
          "Confirm that your houseboat holds a valid Kerala Tourism certification before booking.",
          "Plastic disposal regulations are enforced on the waterways; pack light and carry reusables.",
        ],
      },
      {
        type: "paragraph",
        text: "Beyond the houseboat itself, the backwaters reward those who leave the main channels. A local country boat — a narrow dugout — can take you into the smallest canals where houseboats cannot go. These stretches, shaded by coconut palms meeting overhead, have a stillness that the wider lake cannot match.",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 2. Planning your first international journey
  // ---------------------------------------------------------------------------
  {
    slug: "planning-your-first-international-journey",
    title: "Planning Your First International Journey",
    excerpt:
      "The first overseas trip carries a particular weight — equal parts excitement and uncertainty. A clear preparation sequence makes the difference between a smooth departure and a stressful one.",
    featuredImage: {
      src: "/assets/images/royal-castellane/blog-airport.webp",
      alt: "Traveller's luggage and coffee in an airport departure lounge",
      width: 1200,
      height: 800,
      focal: { x: 50, y: 50 },
    },
    category: "planning",
    publishedAt: "2025-01-20",
    author: { name: "Royal Castellane Editorial" },
    readingTime: 5,
    status: "published",
    seoTitle: "Planning Your First International Journey — A Practical Guide",
    seoDescription:
      "From passport and visa timelines to travel insurance and packing, here is a step-by-step preparation guide for first-time international travellers.",
    content: [
      {
        type: "paragraph",
        text: "International travel involves more moving parts than a domestic trip, but the complexity is manageable once you work through it in the right order. The biggest mistakes first-time travellers make are not logistical — they are timing mistakes: leaving passport renewal too late, applying for a visa after booking flights, or skipping travel insurance until it is too late to claim on a pre-departure issue.",
      },
      {
        type: "heading",
        level: 2,
        text: "Start with documents, not destinations",
      },
      {
        type: "paragraph",
        text: "Check your passport's expiry date before you book anything. Many countries require at least six months of validity beyond your intended return date, and some require two or more blank pages for stamps. If renewal is needed, begin at least three months before your planned travel date — longer during peak demand periods.",
      },
      {
        type: "paragraph",
        text: "Visa requirements depend on both your passport and your destination. Some countries offer visa-on-arrival or e-visa facilities that can be processed within days; others require an in-person appointment at a consulate that may need to be booked weeks in advance. Check the official embassy or consulate website for the destination country — not a third-party aggregator — for current requirements.",
      },
      {
        type: "heading",
        level: 2,
        text: "Travel insurance is not optional",
      },
      {
        type: "paragraph",
        text: "Medical evacuation from a remote location can cost more than a year's salary. Trip cancellation cover protects you if illness or a family emergency prevents you from travelling after you have paid for flights and accommodation. Read the policy exclusions carefully — adventure activities, pre-existing conditions and alcohol-related incidents are commonly excluded. Buy insurance at the same time you book your first paid component of the trip.",
      },
      {
        type: "heading",
        level: 2,
        text: "A preparation checklist",
      },
      {
        type: "list",
        style: "numbered",
        items: [
          "Confirm passport validity (6+ months beyond return date).",
          "Research visa requirements and apply with adequate lead time.",
          "Purchase comprehensive travel insurance immediately after first booking.",
          "Notify your bank of travel dates to prevent card blocks abroad.",
          "Register with your country's embassy or foreign ministry travel advisory service.",
          "Make digital and physical copies of passport, visa, insurance policy and hotel confirmations.",
          "Pack a small first-aid kit with any prescription medications in original labelled packaging.",
          "Download offline maps and translation tools before you leave home.",
        ],
      },
      {
        type: "paragraph",
        text: "The most experienced travellers are not the ones who have memorised every trick — they are the ones who have learned, usually from a single mishap, to build buffer time and backup copies into every trip. Starting that habit on your first journey pays dividends for every one that follows.",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 3. Mountain escapes
  // ---------------------------------------------------------------------------
  {
    slug: "mountain-escapes-for-those-who-need-altitude",
    title: "Mountain Escapes for Those Who Need Altitude",
    excerpt:
      "There is a specific kind of quiet you find only above the treeline — where the air thins, distances compress oddly, and the ordinary noise of daily life simply does not reach. These are places worth seeking out.",
    featuredImage: {
      src: "/assets/images/royal-castellane/blog-mountain-viewpoint.webp",
      alt: "Hiker standing at a mountain viewpoint above the clouds",
      width: 1200,
      height: 820,
      focal: { x: 50, y: 40 },
    },
    category: "destinations",
    publishedAt: "2024-11-05",
    author: { name: "Royal Castellane Editorial" },
    readingTime: 5,
    status: "published",
    seoTitle: "Mountain Escapes for Those Who Need Altitude",
    seoDescription:
      "From the Western Ghats to the high passes of the Alps, a look at mountain destinations that reward travellers willing to put in the climb.",
    content: [
      {
        type: "paragraph",
        text: "Mountains attract a particular kind of traveller — one who is comfortable with the idea that the best view is behind one more ridge. They are destinations that ask something of you in return for what they offer: a reasonable fitness level, a willingness to adjust to altitude, and the patience to let weather decide what a day looks like.",
      },
      {
        type: "heading",
        level: 2,
        text: "The Western Ghats: accessible altitude in South India",
      },
      {
        type: "paragraph",
        text: "Kerala and Tamil Nadu share the Western Ghats — a range of hills running nearly the full length of the subcontinent's south-western coast. Munnar, at around 1,600 metres, sits in a landscape of tea estates where the rows of carefully tended bushes follow the contours of every slope. Mornings here are genuinely cold by Kerala standards — jacket weather in December and January. The peaks above Eravikulam National Park hold the last significant population of the Nilgiri tahr, an endangered mountain goat found nowhere else on earth.",
      },
      {
        type: "paragraph",
        text: "Further south, the Anamalai hills straddle the state border. The road up from Pollachi climbs through evergreen forest and occasional clearings where the horizon opens suddenly to reveal a corrugated landscape of peaks disappearing into haze. This is terrain that rewards slow travel on foot rather than hurried movement by vehicle.",
      },
      {
        type: "heading",
        level: 2,
        text: "The Alps: scale that resets perspective",
      },
      {
        type: "paragraph",
        text: "The Swiss and Austrian Alps offer a different kind of mountain experience — one supported by an infrastructure that makes remote high country surprisingly accessible. Cable cars reach elevations that would otherwise require two days of walking. The trails between them are well-marked, hut accommodation is available at regular intervals, and the summer hiking season runs from roughly mid-June to mid-October.",
      },
      {
        type: "list",
        style: "bullet",
        items: [
          "Zermatt (Switzerland): car-free village below the Matterhorn; excellent year-round access via rail.",
          "Grindelwald (Switzerland): gateway to the Jungfrau region, with trails suitable for most fitness levels.",
          "Innsbruck (Austria): a city with immediate access to high trails directly from the urban centre.",
          "Hallstatt (Austria): dramatic lake-and-cliff setting, though very busy in summer — visit on weekdays.",
        ],
      },
      {
        type: "paragraph",
        text: "The common thread across all of these destinations is that the mountain environment demands respect — proper footwear, layered clothing, and an honest assessment of fitness before committing to anything ambitious. The elevation that makes these places extraordinary is also what makes preparation non-negotiable.",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 4. Slow travel / outdoor camping
  // ---------------------------------------------------------------------------
  {
    slug: "the-case-for-slow-travel",
    title: "The Case for Slow Travel",
    excerpt:
      "Moving through fewer places with more time in each changes the texture of a journey. You notice things that the itinerary-optimiser misses — the way a town functions at noon, the conversation that takes an hour to arrive at something real.",
    featuredImage: {
      src: "/assets/images/royal-castellane/blog-lake-camping.webp",
      alt: "Solo traveller sitting beside a tent at a lakeside campsite in the mountains",
      width: 1200,
      height: 800,
      focal: { x: 50, y: 45 },
    },
    category: "experiences",
    publishedAt: "2024-09-18",
    author: { name: "Royal Castellane Editorial" },
    readingTime: 4,
    status: "published",
    seoTitle: "The Case for Slow Travel — Why Fewer Places Means More",
    seoDescription:
      "Slow travel is not a constraint — it is a choice to trade quantity of destinations for depth of experience. Here is why it consistently produces better journeys.",
    content: [
      {
        type: "paragraph",
        text: "The standard travel aspiration used to be a list: seven countries in ten days, every monument ticked, every sunset photographed. The itinerary was the proof. What has shifted is the growing recognition that this model delivers something that resembles travel more than it delivers the thing itself.",
      },
      {
        type: "heading",
        level: 2,
        text: "What slow travel actually means in practice",
      },
      {
        type: "paragraph",
        text: "Slow travel is not about moving reluctantly. It is about choosing depth over breadth — staying in one place long enough for it to feel slightly familiar, long enough to have a preferred café and a known shortcut and an opinion on where the locals actually eat. It means resisting the pull of the next destination while something worth understanding is still happening in the current one.",
      },
      {
        type: "paragraph",
        text: "In practical terms it usually means: fewer flights, more surface travel, accommodation outside city-centre hotel districts, and days with no fixed programme beyond a general direction. The traveller who spends four nights in a small town instead of one night in four different cities comes home with more specific memories, not fewer.",
      },
      {
        type: "heading",
        level: 2,
        text: "The camping version",
      },
      {
        type: "paragraph",
        text: "Camping in the mountains takes slow travel to its logical conclusion. Without electricity, reliable connectivity or a lobby to drift back to, the rhythm of the day is set by light and weather. You wake early because the tent warms up fast after sunrise. You move when you are ready and stop when you find water or a view worth staying for. The lake at the base of a slope that looked unremarkable on a map turns out, at 6am with mist still on the water, to be somewhere you would have missed entirely if you had been trying to reach somewhere else.",
      },
      {
        type: "list",
        style: "bullet",
        items: [
          "Start with two nights rather than one — the second night is always better than the first.",
          "Pack less than you think you need; the weight is a constant conversation about priorities.",
          "Choose campsites with water access and avoid those adjacent to vehicle roads.",
          "The hours between 5am and 8am and between 5pm and dusk are when most of what makes a place worth visiting actually happens.",
        ],
      },
      {
        type: "paragraph",
        text: "The argument for slow travel is not sentimental. It is practical: more time in fewer places consistently produces richer experiences, better local knowledge, and the kind of specific detail — a name, a dish, a direction, a view — that transforms a trip from a sequence of locations into something that actually happened to you.",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 5. Essential travel tips
  // ---------------------------------------------------------------------------
  {
    slug: "ten-habits-of-travellers-who-stay-calm",
    title: "Ten Habits of Travellers Who Stay Calm",
    excerpt:
      "Some people move through airports, delays and unfamiliar cities without visible stress. It is rarely luck. It is usually a set of small, practiced habits that reduce friction before it becomes a problem.",
    featuredImage: {
      src: "/assets/images/royal-castellane/kerala-backwaters.webp",
      alt: "Traditional houseboat moored on a quiet Kerala backwater canal",
      width: 1200,
      height: 800,
      focal: { x: 50, y: 50 },
    },
    category: "travel-tips",
    publishedAt: "2024-07-30",
    author: { name: "Royal Castellane Editorial" },
    readingTime: 4,
    status: "published",
    seoTitle: "Ten Habits of Travellers Who Stay Calm",
    seoDescription:
      "From packing strategy to managing delays, these ten habits reduce travel stress and make every journey run more smoothly.",
    content: [
      {
        type: "paragraph",
        text: "Travel stress is almost always disproportionate to the actual problem. A delayed flight becomes catastrophic when there is no buffer; a missed connection is manageable when documents are organised and alternatives have been mentally rehearsed. The habits below are not complex — they are simply things that experienced travellers have already automated.",
      },
      {
        type: "list",
        style: "numbered",
        items: [
          "Pack your bag the day before, not the morning of departure — tired packing produces forgotten items.",
          "Keep all travel documents in a single, always-the-same location in your bag.",
          "Screenshot hotel confirmations, boarding passes and maps — do not rely on connectivity.",
          "Build a minimum two-hour buffer for international connections; three hours in unfamiliar large airports.",
          "Carry one day's worth of essentials in your hand luggage in case checked baggage is delayed.",
          "Learn five phrases in the local language: hello, thank you, sorry, how much, and where is the bathroom.",
          "Notify your bank before you travel to prevent fraud blocks on your cards.",
          "Carry a small amount of local cash — card machines fail, and not every vendor accepts them.",
          "Eat before you are hungry and drink water before you are thirsty; both degrade decision-making.",
          "Accept that one thing will go wrong on any trip of more than three days. Having decided this in advance makes it easier to handle when it happens.",
        ],
      },
      {
        type: "heading",
        level: 2,
        text: "On the subject of delays",
      },
      {
        type: "paragraph",
        text: "Airlines and airports are better at communication than they were a decade ago, but information still arrives slowly and incompletely when things go wrong. The traveller who has already identified the next possible flight option, has the airline's customer service number saved, and knows roughly what their rights are under local aviation law is in a considerably better position than the one waiting for an announcement that may not come.",
      },
      {
        type: "paragraph",
        text: "None of this requires unusual discipline. It requires doing a few things at the planning stage — not the crisis stage — that most people know they should do but skip because the journey looks straightforward on paper. Most journeys are. The ones that are not reward precisely the kind of preparation that felt unnecessary at the time.",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 6. Sustainable travel
  // ---------------------------------------------------------------------------
  {
    slug: "travelling-with-less-impact",
    title: "Travelling with Less Impact",
    excerpt:
      "Every journey has an environmental footprint. Understanding where the significant costs actually fall — and the choices that reduce them without sacrificing the experience — is more useful than guilt.",
    featuredImage: {
      src: "/assets/images/royal-castellane/swiss-alps.webp",
      alt: "Hiker on an alpine trail with mountain peaks and wildflowers in the background",
      width: 1200,
      height: 800,
      focal: { x: 50, y: 45 },
    },
    category: "sustainability",
    publishedAt: "2024-05-14",
    author: { name: "Royal Castellane Editorial" },
    readingTime: 5,
    status: "published",
    seoTitle: "Travelling with Less Impact — A Practical Guide to Sustainable Travel",
    seoDescription:
      "Where the real environmental costs of travel fall, and the practical choices that reduce them — without pretending the problem does not exist.",
    content: [
      {
        type: "paragraph",
        text: "Sustainable travel has accumulated enough marketing language around it to make the actual substance hard to find. Phrases like 'eco-friendly' and 'carbon neutral' appear on everything from long-haul flights to plastic-bottled water. Getting past the language to the real choices requires understanding where a journey's environmental impact is actually concentrated.",
      },
      {
        type: "heading",
        level: 2,
        text: "Where the significant impacts fall",
      },
      {
        type: "paragraph",
        text: "Aviation dominates. A single long-haul return flight typically produces more carbon per passenger than several months of average daily life in many countries. This does not mean flying is always wrong — it means that the flight is where the meaningful decisions are concentrated, not in the choice between a paper straw and a plastic one at your destination.",
      },
      {
        type: "paragraph",
        text: "Within a destination, ground transport, accommodation energy use, food sourcing and waste handling are the next most significant factors. These are also the factors most responsive to traveller choices.",
      },
      {
        type: "heading",
        level: 2,
        text: "Choices that make a measurable difference",
      },
      {
        type: "list",
        style: "bullet",
        items: [
          "Fly less often but stay longer — the environmental cost per day falls as the trip extends.",
          "Choose direct flights over connecting routes when possible; takeoff and landing produce a disproportionate share of emissions.",
          "Use rail for journeys under four hours where the connection is practical.",
          "Choose accommodation that purchases local food and employs local staff — this keeps economic benefit in the destination community.",
          "Avoid single-use plastics actively, particularly in areas with limited waste infrastructure.",
          "Support local guides, local transport and local restaurants rather than international chains.",
        ],
      },
      {
        type: "heading",
        level: 2,
        text: "On carbon offsetting",
      },
      {
        type: "paragraph",
        text: "Carbon offset programmes vary significantly in quality and verification. The most credible schemes invest in permanently protected forests or clean cookstove projects with independently audited outcomes. Offsetting does not undo emissions, but a well-chosen programme is better than nothing and better than the feeling that the question has been resolved by purchasing one.",
      },
      {
        type: "paragraph",
        text: "The most honest position on sustainable travel is that there is no frictionless version of it. Flying to a mountain range produces a carbon cost that a week of careful waste management will not offset. Acknowledging this — and making the choices that actually matter, rather than the ones that feel virtuous — is where the useful thinking starts.",
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

/**
 * Returns all published posts sorted newest-first by `publishedAt`.
 * Draft posts are never included.
 */
export function getPublishedPosts(): readonly BlogPost[] {
  return blogPosts
    .filter((post) => post.status === "published")
    .slice()
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
}

/**
 * Looks up a single published post by its slug.
 * Returns `undefined` when no published post matches — callers should invoke
 * `notFound()` in that case.
 */
export function getPostBySlug(slug: string): BlogPost | undefined {
  return getPublishedPosts().find((post) => post.slug === slug);
}
