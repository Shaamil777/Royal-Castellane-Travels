import type { Metadata } from "next";
import AboutCta from "@/components/AboutCta";
import AboutIntro from "@/components/AboutIntro";
import AboutRating from "@/components/AboutRating";
import Leadership from "@/components/Leadership";
import InnerHero from "@/components/InnerHero";
import RevealOnView from "@/components/RevealOnView";
import { getPublicAboutView } from "@/lib/cms/public-content";

export async function generateMetadata(): Promise<Metadata> {
  const { about, agencyName } = await getPublicAboutView();
  const { seo } = about;
  return {
    title: `${seo.title} | ${agencyName}`,
    description: seo.description,
    openGraph: { title: `${seo.title} | ${agencyName}`, description: seo.description, type: "website" },
  };
}

export default async function AboutPage() {
  const { about, hero, leadership } = await getPublicAboutView();
  const { sections, intro, rating, cta } = about;
  return (
    <main className="rc-about">
      <InnerHero {...hero} />
      {sections.intro && <AboutIntro content={intro} />}
      {sections.rating && (
        <RevealOnView className="rc-about-reveal">
          <AboutRating content={rating} />
        </RevealOnView>
      )}
      {sections.leadership && <Leadership content={leadership} variant="about" />}
      {sections.cta && (
        <RevealOnView className="rc-about-reveal">
          <AboutCta content={cta} />
        </RevealOnView>
      )}
    </main>
  );
}
