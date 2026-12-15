import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

/**
 * Single-page apps do not move focus on navigation. On each route change (not on first load) move focus
 * to <main> and announce the new page title politely, as WCAG 2.2 guidance for SPAs recommends.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const first = useRef(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    document.getElementById('main')?.focus({ preventScroll: false });
    const h = window.setTimeout(() => setMessage(document.title), 50);
    return () => window.clearTimeout(h);
  }, [pathname]);

  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only" data-testid="route-announcer">
      {message}
    </div>
  );
}
