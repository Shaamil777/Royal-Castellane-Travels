'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * Preloader overlay.
 *
 * The overlay has z-index:999999 and covers the entire viewport. Getting
 * pointer-events wrong here blocks ALL touch interactions on the page.
 *
 * pointer-events strategy (CSS-first, JS as belt-and-suspenders):
 *   agency-brand.css sets .preloader:not(.preloader--out) { pointer-events: none }
 *   as a base rule, then the @keyframes animation overrides it to auto only
 *   while the spinner is visible (0–87% of 4.6 s). After the animation ends,
 *   animation-fill-mode:forwards holds opacity:0 + pointer-events:none.
 *   This works on all browsers including iOS Safari without any JS dependency.
 *
 * JS dismissal (fast path for good connections):
 *   On fast connections React hydrates quickly and dismisses via window.load
 *   or a 2 s hard cap, adding .preloader--out (which also sets pointer-events:none)
 *   then removing the DOM node entirely after the 0.5 s fade.
 */
export default function Preloader() {
  const [hidden, setHidden] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const removeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let dismissed = false;

    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      setFadingOut(true);
      removeTimer.current = setTimeout(() => setHidden(true), 600);
    };

    if (document.readyState === 'complete') {
      dismiss();
      return () => { if (removeTimer.current) clearTimeout(removeTimer.current); };
    }

    window.addEventListener('load', dismiss, { once: true });
    const cap = setTimeout(dismiss, 2000);

    return () => {
      window.removeEventListener('load', dismiss);
      clearTimeout(cap);
      if (removeTimer.current) clearTimeout(removeTimer.current);
    };
  }, []);

  if (hidden) return null;
  return (
    <div className={`preloader${fadingOut ? ' preloader--out' : ''}`}>
      <div className="loader"></div>
    </div>
  );
}
