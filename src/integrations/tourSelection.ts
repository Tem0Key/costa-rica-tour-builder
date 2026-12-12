import type { TripStylesElement } from './navigation-types';

// Only the presentation order wraps. Wheel, keyboard and tour IDs keep the catalogue order.
function centerRow(cards: HTMLElement[], index: number, animate: boolean) {
  const middle = Math.floor(cards.length / 2);
  const before = animate ? cards.map((card) => card.getBoundingClientRect().left) : [];
  for (const [i, card] of cards.entries()) {
    card.style.order = String((i - index + middle + cards.length) % cards.length);
  }
  if (!animate) return;
  const after = cards.map((card) => card.getBoundingClientRect().left);
  const width = cards[0].parentElement!.clientWidth;
  cards.forEach((card, i) => {
    const shift = before[i] - after[i];
    if (Math.abs(shift) < 1) return;
    const wraps = Math.abs(shift) > width / 2;
    const start = wraps ? Math.sign(-shift) * 32 : shift;
    card.animate(
      [
        { transform: 'translateX(' + start + 'px)', opacity: wraps ? 0 : 1 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 460, easing: 'cubic-bezier(.2,.72,.24,1)' },
    );
  });
}

/** The native accordion keeps the full photo size fixed while its individual frames spring open. */
export function alignTourCards(node: TripStylesElement, smooth = false) {
  const panel = node.closest<HTMLElement>('.continuous-home__tours');
  const row = node.shadowRoot?.querySelector<HTMLElement>('.row');
  if (!panel || !row) return;
  const vertical = row.classList.contains('v');
  const cards = [...row.querySelectorAll<HTMLElement>('.card')];
  const photo = row.querySelector<HTMLElement>('img.bg');
  const height = vertical ? parseFloat(photo?.style.height ?? '') : row.clientHeight;
  if (!height || !cards.length) return;
  panel.style.setProperty('--tour-photo-height', height + 'px');
  const animate = smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (vertical) {
    cards.forEach((card) => card.style.removeProperty('order'));
    // Use the final spacing, even if the new selection is still a collapsed strip.
    const step = (row.clientHeight - height) / Math.max(1, cards.length - 1);
    if (node.active >= 0) {
      panel.scrollTo({ top: node.active * step, behavior: animate ? 'smooth' : 'instant' });
    }
  } else {
    if (node.active >= 0) centerRow(cards, node.active, animate && !!row.animate);
    panel.scrollTop = 0;
  }
}

export function bindTourLayout(node: TripStylesElement) {
  const panel = node.closest<HTMLElement>('.continuous-home__tours');
  if (!panel) return;
  // One wheel handler for the whole panel, including the margins on either side.
  node.setAttribute('no-wheel', '');
  const resize = () => alignTourCards(node);
  const change = () => alignTourCards(node, true);
  const observer = new ResizeObserver(resize);
  observer.observe(node);
  observer.observe(panel);
  node.addEventListener('change', change);
  return () => {
    observer.disconnect();
    node.removeEventListener('change', change);
  };
}
