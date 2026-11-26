'use client';

import { useState } from 'react';
import MediaImg from '@/components/MediaImg';
import { isEmbeddableMapUrl } from '@/content/contact';
import type { ContactContent } from '@/content/contact';

type LocationContent = ContactContent['location'];

/**
 * Right-hand visual of the location section. With a verified `embedUrl` it shows the map (after one
 * click when `loadOnClick` is set, so Google is not contacted until the visitor asks). With no embed
 * it shows a photograph, never an empty frame or an unverified map.
 */
export default function MapEmbed({ content }: { content: LocationContent }) {
  const [shown, setShown] = useState(!content.loadOnClick);
  const embedUrl = isEmbeddableMapUrl(content.embedUrl) ? content.embedUrl : null;

  if (!embedUrl) {
    return (
      <figure className="rc-contact-location__figure">
        <MediaImg image={content.image} sizes="(min-width: 1440px) 660px, (min-width: 992px) 46vw, 100vw" />
      </figure>
    );
  }

  return (
    <div className="rc-contact-location__figure rc-contact-location__map">
      {shown ? (
        <iframe src={embedUrl} title={content.embedTitle} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
      ) : (
        <div className="rc-contact-location__facade">
          <MediaImg image={content.image} sizes="(min-width: 1440px) 660px, (min-width: 992px) 46vw, 100vw" />
          <div className="rc-contact-location__facade-panel">
            <button type="button" className="rc-contact-submit" onClick={() => setShown(true)}>
              {content.showMapLabel}
            </button>
            <p>{content.mapPrivacyNote}</p>
          </div>
        </div>
      )}
    </div>
  );
}
