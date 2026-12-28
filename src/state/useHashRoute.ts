import { useCallback, useEffect, useState } from 'react';

export type SiteRoute = '/' | '/split-lab' | '/features' | '/architecture' | '/account';

const VALID_ROUTES: readonly SiteRoute[] = [
  '/',
  '/split-lab',
  '/features',
  '/architecture',
  '/account',
];

function readHashRoute(): SiteRoute {
  const raw = window.location.hash.replace(/^#/, '');
  const normalized = raw === '' ? '/' : raw.startsWith('/') ? raw : `/${raw}`;
  const clean = normalized.split('?')[0].replace(/\/+$/, '') || '/';
  return (VALID_ROUTES as readonly string[]).includes(clean)
    ? (clean as SiteRoute)
    : '/';
}

export function useHashRoute(): { route: SiteRoute; navigate: (next: SiteRoute) => void } {
  const [route, setRoute] = useState<SiteRoute>(() =>
    typeof window === 'undefined' ? '/' : readHashRoute()
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readHashRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: SiteRoute) => {
    const targetHash = next === '/' ? '#/' : `#${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  return { route, navigate };
}
