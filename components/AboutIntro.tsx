import MediaImg from '@/components/MediaImg';
import type { AboutContent } from '@/content/about';

type IntroContent = AboutContent['intro'];

/** Editorial introduction: the brand line and two short paragraphs beside a single photograph. */
export default function AboutIntro({ content }: { content: IntroContent }) {
  return (
    <section className="rc-about-intro" aria-labelledby="rc-about-intro-heading">
      <div className="rc-about-container rc-about-intro__grid">
        <div className="rc-about-intro__text">
          <p className="rc-about-eyebrow">{content.eyebrow}</p>
          <h2 className="rc-about-heading" id="rc-about-intro-heading">
            {content.heading}
          </h2>
          {content.paragraphs.map((paragraph) => (
            <p key={paragraph} className="rc-about-body">
              {paragraph}
            </p>
          ))}
          <dl className="rc-about-intro__detail">
            <dt>{content.detail.label}</dt>
            <dd>
              <address>{content.detail.value}</address>
            </dd>
          </dl>
          <div className="rc-about-accreditation rc-about-accreditation--page">
            <div className="rc-iata-badge rc-iata-badge--inline">
              <img
                src="/assets/images/badges/iata-accredited-agent.png"
                alt="IATA Accredited Agent"
                width={186}
                height={63}
                loading="lazy"
              />
            </div>
            <span className="rc-about-accreditation__label">
              Official IATA Accredited Travel Agency
            </span>
          </div>
        </div>
        <figure className="rc-about-intro__figure">
          <MediaImg image={content.image} sizes="(min-width: 768px) 460px, 92vw" priority />
        </figure>
      </div>
    </section>
  );
}
