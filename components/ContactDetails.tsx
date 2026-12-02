import type { ContactContent, ContactDetail } from '@/content/contact';

type IntroContent = ContactContent['intro'];

const PinIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="12" cy="10" r="2.4" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

const PhoneIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M6.6 3.5h2.7l1.3 3.6-1.7 1.3a11 11 0 0 0 5.7 5.7l1.3-1.7 3.6 1.3v2.7a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

const MailIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <rect x="2" y="4" width="20" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M2 7l10 7 10-7" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

/** Verified contact details beside the enquiry form: an introduction, then one row per detail. */
export default function ContactDetails({ intro, details }: { intro: IntroContent; details: readonly ContactDetail[] }) {
  return (
    <div className="rc-contact-details">
      <p className="rc-contact-eyebrow">{intro.eyebrow}</p>
      <h2 className="rc-contact-heading">{intro.heading}</h2>
      <p className="rc-contact-lead">{intro.lead}</p>
      <ul className="rc-contact-details__list">
        {details.map((detail) => (
          <li key={detail.id} className="rc-contact-details__item">
            <span className="rc-contact-details__icon">
              {detail.kind === 'phone' ? <PhoneIcon /> : detail.kind === 'email' ? <MailIcon /> : <PinIcon />}
            </span>
            <div>
              <h3 className="rc-contact-details__label">{detail.label}</h3>
              {detail.kind === 'address' ? (
                <address className="rc-contact-details__value">{detail.value}</address>
              ) : detail.href ? (
                <>
                  <a className="rc-contact-details__value rc-contact-details__phone" href={detail.href}>
                    {detail.value}
                  </a>
                  {detail.more?.map((extra) => (
                    <div key={extra.href}>
                      <a className="rc-contact-details__value rc-contact-details__phone" href={extra.href}>
                        {extra.value}
                      </a>
                    </div>
                  ))}
                </>
              ) : (
                <p className="rc-contact-details__value">{detail.value}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
