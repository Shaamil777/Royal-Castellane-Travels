import Link from 'next/link';
import PhoneLinks from '@/components/PhoneLinks';
import type { AboutContent } from '@/content/about';

type CtaContent = AboutContent['cta'];

const Arrow = () => (
  <svg width="16" height="12" viewBox="0 0 16 12" fill="none" aria-hidden="true" focusable="false">
    <path fillRule="evenodd" clipRule="evenodd" d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z" fill="currentColor" />
  </svg>
);

/** Closing call to action: one button to the Contact page, and the verified phone number. */
export default function AboutCta({ content }: { content: CtaContent }) {
  return (
    <section className="rc-about-cta" aria-labelledby="rc-about-cta-heading">
      <div className="rc-about-container rc-about-cta__grid">
        <div className="rc-about-cta__text">
          <h2 className="rc-about-heading rc-about-heading--sm" id="rc-about-cta-heading">
            {content.heading}
          </h2>
          <p className="rc-about-body">{content.description}</p>
        </div>
        <div className="rc-about-cta__actions">
          <div className="header-btn">
            <Link href={content.button.href}>
              {content.button.label}
              <Arrow />
            </Link>
          </div>
          {content.phone.show && (
            <p className="rc-about-cta__phone">
              {content.phone.label} <PhoneLinks />
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
