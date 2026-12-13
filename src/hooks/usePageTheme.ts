import { useLayoutEffect } from 'react';
import type { SiteRoute } from '../domain/siteNavigation';

const backgrounds = {
  home: '--journey-coast',
  tours: '--journey-paper',
  booklet: '--journey-paper',
  tour: '--tour-paper',
  dates: '--journey-paper',
  custom: '--journey-paper',
  plan: '--route-paper',
  request: '--route-paper',
} satisfies Record<SiteRoute['page'], string>;

/** The browser toolbar and the exposed page edges must follow the visible scene. */
export function usePageTheme(page: SiteRoute['page'] | null, intro = false, reading = false) {
  const token = intro
    ? '--tour-paper'
    : page === 'booklet' && reading
      ? '--chapter-background'
      : page && backgrounds[page];

  useLayoutEffect(() => {
    if (!token) return;
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const color = getComputedStyle(root).getPropertyValue(token).trim();
    if (!color) return;
    const initial = meta?.content;
    root.style.setProperty('--page-background', color);
    if (meta) meta.content = color;
    return () => {
      root.style.removeProperty('--page-background');
      if (meta && initial !== undefined) meta.content = initial;
    };
  }, [token]);
}
