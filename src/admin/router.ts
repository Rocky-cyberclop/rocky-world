import { useEffect, useState } from 'react';

/**
 * Tiny hash router: #/ (list), #/new, #/app/12, #/app/12/edit, #/settings
 * Hash routes work on any static host without server rewrites.
 */
export type Route =
  | { name: 'list' }
  | { name: 'new' }
  | { name: 'detail'; id: number }
  | { name: 'edit'; id: number }
  | { name: 'settings' };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/';
  let m: RegExpMatchArray | null;
  if (path === '/new') return { name: 'new' };
  if (path === '/settings') return { name: 'settings' };
  if ((m = path.match(/^\/app\/(\d+)\/edit$/))) return { name: 'edit', id: Number(m[1]) };
  if ((m = path.match(/^\/app\/(\d+)$/))) return { name: 'detail', id: Number(m[1]) };
  return { name: 'list' };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseRoute(location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export const go = (path: string) => {
  location.hash = path;
};
