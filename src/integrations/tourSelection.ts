import type { TripStylesElement } from './navigation-types';

export const CARD_CHANGE_MS = 600;
const cardTiming = { duration: CARD_CHANGE_MS, easing: 'cubic-bezier(.28,.7,.26,1)' };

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
  const height = vertical
    ? parseFloat(row.querySelector<HTMLImageElement>('img.bg')?.style.height ?? '')
    : row.clientHeight;
  if (!height) return;
  panel.style.setProperty('--tour-photo-height', height + 'px');
  if (!vertical) {
    // The desktop accordion opens each card in place, in catalogue order.
    panel.scrollTop = 0;
    return;
  }
  // Use the final spacing, even if the new selection is still a collapsed strip.
  const count = row.querySelectorAll('.card').length;
  const step = (row.clientHeight - height) / Math.max(1, count - 1);
  row.style.setProperty('--tour-step', step + 'px');
  const animate = smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (node.active >= 0) centerStack(panel, node.active * step, animate);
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
