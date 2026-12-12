import { useLayoutEffect } from 'react';
import type { SiteRoute } from '../domain/siteNavigation';

const backgrounds = {
  home: '--journey-coast',
  tours: '--journey-paper',
  booklet: '--journey-paper',
  tour: '--tour-paper',
  dates: '--journey-paper',
  custom: '--bg-edge',
  plan: '--bg-edge',
  request: '--bg-edge',
} satisfies Record<SiteRoute['page'], string>;

/** The browser toolbar and the exposed page edges must follow the visible scene. */
export function usePageTheme(page: SiteRoute['page'], intro: boolean, reading: boolean) {
  const token = intro
    ? '--tour-paper'
    : page === 'booklet' && reading
      ? '--chapter-background'
      : backgrounds[page];

  useLayoutEffect(() => {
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
