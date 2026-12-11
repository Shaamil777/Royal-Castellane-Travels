'use client';

/**
 * Floating WhatsApp contact button — bottom-right corner.
 *
 * Visibility: listens for scroll events and toggles body[data-scrolled="true"]
 * at 250 px. The CSS in agency-brand.css shows the button when that attribute
 * is present. No dependency on the (removed) scroll-to-top indicator.
 *
 * Also hidden when the mobile menu is open (CSS :has rules in agency-brand.css).
 */

import { useEffect } from 'react';

export default function WhatsAppButton({ href }: { href?: string }) {
  const waUrl =
    href ??
    'https://wa.me/917994186444?text=Hi%20Royal%20Castellane%20Holidays%2C%20I%27m%20interested%20in%20planning%20a%20trip.';

  useEffect(() => {
    const THRESHOLD = 250;

    function update() {
      if (window.scrollY > THRESHOLD) {
        document.body.setAttribute('data-scrolled', 'true');
      } else {
        document.body.removeAttribute('data-scrolled');
      }
    }

    update(); // set initial state without waiting for a scroll event
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  return (
    <a
      href={waUrl}
      className="rc-wa-btn"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
    >
      {/*
        Official WhatsApp phone-in-speech-bubble logo.
        Source: WhatsApp Brand Resources (https://about.meta.com/brand/resources/whatsapp/whatsapp-brand/)
        Rendered white on transparent — the green #25D366 background comes from .rc-wa-btn in CSS.
        viewBox matches the canonical 175.2×175.2 brand asset, scaled via width/height on the element.
      */}
      <svg
        viewBox="0 0 175.216 175.552"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
        className="rc-wa-btn__icon"
      >
        <path
          d="M87.6 0C39.3 0 0 39.3 0 87.6c0 15.5 4.1 30.2 11.2 42.9L0 175.6l46.4-11C58.6 171.1 72.8 175.6 88 175.6c48.3 0 87.6-39.3 87.6-87.6C175.2 39.3 135.9 0 87.6 0z"
          fill="#fff"
        />
        <path
          d="M87.6 160.4c-13.4 0-26.1-3.6-37.1-9.9l-2.6-1.6-27.5 6.6 7-26.7-1.7-2.7c-6.9-11.3-10.6-24.4-10.6-37.9C15.1 46.7 46.7 15.1 87.6 15.1c20.1 0 39 7.8 53.2 22 14.2 14.2 22 33.1 22 53.2-.1 41-31.7 70.1-75.2 70.1z"
          fill="#25D366"
        />
        <path
          d="M127.3 107.9c-2.2-1.1-13.1-6.5-15.1-7.2-2-.7-3.5-1.1-4.9 1.1-1.5 2.2-5.7 7.2-7 8.7-1.3 1.5-2.6 1.7-4.8.6-2.2-1.1-9.3-3.4-17.7-11-6.5-5.9-10.9-13.1-12.2-15.3-1.3-2.2-.1-3.4 1-4.5 1-1 2.2-2.6 3.3-3.9 1.1-1.3 1.5-2.2 2.2-3.7.7-1.5.4-2.8-.2-3.9-.6-1.1-4.9-11.8-6.7-16.2-1.8-4.3-3.6-3.7-4.9-3.7-1.3 0-2.8-.2-4.2-.2-1.5 0-3.9.6-5.9 2.8-2 2.2-7.7 7.5-7.7 18.3s7.9 21.2 9 22.7c1.1 1.5 15.5 23.7 37.6 33.2 5.3 2.3 9.4 3.6 12.6 4.6 5.3 1.7 10.1 1.4 13.9.9 4.2-.6 13.1-5.4 14.9-10.5 1.9-5.1 1.9-9.5 1.3-10.5-.5-1-2-1.6-4.2-2.7z"
          fill="#fff"
        />
      </svg>
    </a>
  );
}
