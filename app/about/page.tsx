import type { Metadata } from "next";
import AboutCta from "@/components/AboutCta";
import AboutIntro from "@/components/AboutIntro";
import AboutRating from "@/components/AboutRating";
import Leadership from "@/components/Leadership";
import InnerHero from "@/components/InnerHero";
import RevealOnView from "@/components/RevealOnView";
import { agency } from "@/content/agency";
import { aboutContent } from "@/content/about";
import { leadershipContent } from "@/content/leadership";
import { innerPages } from "@/content/pages";

const { seo } = aboutContent;

export const metadata: Metadata = {
  title: `${seo.title} | ${agency.name}`,
  description: seo.description,
  openGraph: { title: `${seo.title} | ${agency.name}`, description: seo.description, type: "website" },
};

export default function AboutPage() {
  const { sections, intro, rating, cta } = aboutContent;
  return (
    <main className="rc-about">
      <InnerHero {...innerPages.about} />
      {sections.intro && <AboutIntro content={intro} />}
      {sections.rating && (
        <RevealOnView className="rc-about-reveal">
          <AboutRating content={rating} />
        </RevealOnView>
      )}
      {sections.leadership && <Leadership content={leadershipContent} variant="about" />}
      {sections.cta && (
        <RevealOnView className="rc-about-reveal">
          <AboutCta content={cta} />
        </RevealOnView>
      )}
    </main>
  );
}
