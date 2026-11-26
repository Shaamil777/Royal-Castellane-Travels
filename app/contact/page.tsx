import type { Metadata } from "next";
import ContactDetails from "@/components/ContactDetails";
import ContactForm from "@/components/ContactForm";
import ContactLocation from "@/components/ContactLocation";
import InnerHero from "@/components/InnerHero";
import RevealOnView from "@/components/RevealOnView";
import { agency } from "@/content/agency";
import { contactContent } from "@/content/contact";
import { innerPages } from "@/content/pages";

const { seo } = contactContent;

export const metadata: Metadata = {
  title: `${seo.title} | ${agency.name}`,
  description: seo.description,
  openGraph: { title: `${seo.title} | ${agency.name}`, description: seo.description, type: "website" },
};

export default function ContactPage() {
  const { sections, intro, details, form, location } = contactContent;
  return (
    <main className="rc-contact">
      <InnerHero {...innerPages.contact} />

      {(sections.details || sections.form) && (
        <section className="rc-contact-main" aria-label={intro.heading}>
          <div className="rc-contact-container rc-contact-main__grid">
            {sections.details && (
              <ContactDetails intro={intro} details={details} />
            )}
            {sections.form && (
              <div className="rc-contact-panel">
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
