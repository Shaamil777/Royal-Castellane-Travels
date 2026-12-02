import MapEmbed from '@/components/MapEmbed';
import { directionsUrlFor } from '@/content/contact';
import type { ContactContent } from '@/content/contact';

type LocationContent = ContactContent['location'];

/**
 * Location band: address, a directions link and a visual. Shows a configured map only when a verified
 * embed URL exists (see `location.embedUrl` in content/contact.ts).
 */
export default function ContactLocation({ content }: { content: LocationContent }) {
  const directionsUrl = content.directionsUrl || directionsUrlFor(content.address);
  return (
    <section className="rc-contact-location" aria-labelledby="rc-contact-location-heading">
      <div className="rc-contact-location__inner">
        <div className="rc-contact-location__text">
          <p className="rc-contact-eyebrow">{content.eyebrow}</p>
          <h2 className="rc-contact-heading" id="rc-contact-location-heading">
            {content.heading}
          </h2>
          <address className="rc-contact-location__address">{content.address}</address>
          <div className="header-btn">
            <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
              {content.directionsLabel}
              <span className="rc-visually-hidden"> (opens in a new tab)</span>
              <svg width="16" height="12" viewBox="0 0 16 12" fill="none" aria-hidden="true" focusable="false">
                <path fillRule="evenodd" clipRule="evenodd" d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z" fill="currentColor" />
              </svg>
            </a>
          </div>
          {!content.directionsUrl && <p className="rc-contact-location__note">{content.directionsNote}</p>}
        </div>
        <MapEmbed content={content} />
      </div>
    </section>
  );
}
