import type { Metadata } from "next";
import ContactDetails from "@/components/ContactDetails";
import ContactForm from "@/components/ContactForm";
import ContactLocation from "@/components/ContactLocation";
import InnerHero from "@/components/InnerHero";
import RevealOnView from "@/components/RevealOnView";
import { getPublicContactView } from "@/lib/cms/public-content";

export async function generateMetadata(): Promise<Metadata> {
  const { contact, agencyName } = await getPublicContactView();
  const { seo } = contact;
  return {
    title: `${seo.title} | ${agencyName}`,
    description: seo.description,
    openGraph: { title: `${seo.title} | ${agencyName}`, description: seo.description, type: "website" },
  };
}

export default async function ContactPage() {
  const { contact, hero } = await getPublicContactView();
  const { sections, intro, details, form, location } = contact;
  return (
    <main className="rc-contact">
      <InnerHero {...hero} />

      {(sections.details || sections.form) && (
        <section className="rc-contact-main" aria-label={intro.heading}>
          <div className="rc-contact-container rc-contact-main__grid">
            {sections.details && (
              <ContactDetails intro={intro} details={details} />
            )}
            {sections.form && (
              <div className="rc-contact-panel" id="send-enquiry">
                <h2 className="rc-contact-panel__title">{form.heading}</h2>
                <p className="rc-contact-panel__hint">{form.requiredNote}</p>
                <ContactForm content={form} />
              </div>
            )}
          </div>
        </section>
      )}

      {sections.location && (
        <RevealOnView className="rc-contact-reveal">
          <ContactLocation content={location} />
        </RevealOnView>
      )}
    </main>
  );
}
