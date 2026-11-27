'use client';

import { useEffect, useRef, useState } from 'react';

export default function Preloader() {
  const [hidden, setHidden] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let dismissed = false;

    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      // Apply fade-out class first; remove the DOM node after the CSS transition.
      setFadingOut(true);
      hideTimerRef.current = setTimeout(() => setHidden(true), 520);
    };

    // Primary trigger: all resources have loaded.
    window.addEventListener('load', dismiss);

    // Hard cap: never block the site for more than 4 seconds regardless of what stalls
    // (slow network on mobile IP, failed video, timer throttling, etc.).
    const cap = setTimeout(dismiss, 4000);

    return () => {
      window.removeEventListener('load', dismiss);
      clearTimeout(cap);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  if (hidden) return null;

  return (
    <div className={`preloader${fadingOut ? ' preloader--out' : ''}`}>
      <div className="loader"></div>
    </div>
  );
}
