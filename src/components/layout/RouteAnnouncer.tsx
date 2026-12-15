import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

/**
 * Single-page apps do not move focus on navigation. On each route change (not on first load) move focus
 * to <main> and announce the new page title politely, as WCAG 2.2 guidance for SPAs recommends.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  // Compare with the previously seen path (not a "first render" flag, which React's development
  // double-invoked effects would flip, stealing focus on page load).
  const previous = useRef(pathname);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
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
