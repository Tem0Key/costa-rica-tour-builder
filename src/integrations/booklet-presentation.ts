import type { BookletChapter, BookletElement } from './booklet-types';
import storyStyles from '../styles/booklet-story.css?inline';

function photoPosition(chapter: BookletChapter) {
  const { x = 50, y = 50 } = chapter.heroPosition ?? {};
  return `${Math.max(0, Math.min(100, x))}% ${Math.max(0, Math.min(100, y))}%`;
}

export function applyBookletPresentation(
  node: BookletElement,
  chapters: readonly BookletChapter[],
) {
  const shadow = node.shadowRoot;
  if (!shadow) return;
  if (!shadow.querySelector('style[data-booklet-presentation]')) {
    const style = document.createElement('style');
    style.dataset.bookletPresentation = '';
    style.textContent = storyStyles;
    shadow.append(style);
  }
  chapters.forEach((chapter, index) => {
    for (const face of shadow.querySelectorAll<HTMLElement>(`.face[data-ch="${index}"]`)) {
      face.style.setProperty('--booklet-photo-position', photoPosition(chapter));
    }
  });
}

export function presentBookletChapter(node: BookletElement, chapter: BookletChapter) {
  const shadow = node.shadowRoot;
  shadow
    ?.querySelector<HTMLElement>('.hero')
    ?.style.setProperty('--booklet-photo-position', photoPosition(chapter));
  // Native makes every space nonbreaking; restore wrapping between whole words.
  for (const value of shadow?.querySelectorAll<HTMLElement>('.fv') ?? []) {
    value.textContent = value.textContent?.replace(/\u00a0/g, ' ') ?? '';
  }
}
