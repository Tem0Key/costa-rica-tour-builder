import type { TripStylesElement } from './navigation-types';

export const CARD_CHANGE_MS = 600;
const cardTiming = { duration: CARD_CHANGE_MS, easing: 'cubic-bezier(.28,.7,.26,1)' };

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
      cardTiming,
    );
  });
}

// Move the stack at the same pace as the two changing frames. A browser's smooth
// scroll duration depends on distance and can finish before the photo opens.
function centerStack(panel: HTMLElement, top: number, animate: boolean) {
  const stack = panel.firstElementChild;
  if (!animate || !stack?.animate) {
    panel.scrollTop = top;
    return;
  }
  const from = stack.getBoundingClientRect().top;
  panel.scrollTop = top;
  const offset = from - panel.getBoundingClientRect().top + panel.scrollTop;
  if (Math.abs(offset) < 1) return;
  stack.animate([{ transform: `translateY(${offset}px)` }, { transform: 'none' }], cardTiming);
}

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
    row.style.setProperty('--tour-step', step + 'px');
    if (node.active >= 0) centerStack(panel, node.active * step, animate);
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
  node.style.setProperty('--tour-duration', CARD_CHANGE_MS + 'ms');
  node.style.setProperty('--tour-easing', cardTiming.easing);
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
