import type { PlanetGalleryElement, PlanetItem, PlanetSelectionDetail } from './planet-types';
import styles from '../styles/planet-content.css?inline';

// The widget owns the sphere, its projection and the priority list. Only gestures
// that start on the enlarged sphere should close the preview.
function bindDismissal(
  planet: PlanetGalleryElement,
  stage: HTMLElement,
  hasPreview: () => boolean,
  signal: AbortSignal,
) {
  let start: PointerEvent | null = null;
  const reset = () => {
    start = null;
  };
  stage.addEventListener(
    'pointerdown',
    (event) => {
      start = hasPreview() && event.button === 0 ? event : null;
    },
    { signal },
  );
  stage.addEventListener(
    'pointermove',
    (event) => {
      if (!start || start.pointerId !== event.pointerId || !hasPreview()) return;
      if (Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) <= 6) return;
      reset();
      planet.zoomOut();
    },
    { signal },
  );
  stage.addEventListener('pointerup', reset, { signal });
  stage.addEventListener('pointercancel', reset, { signal });

  // A trackpad's remaining momentum must not immediately zoom back in.
  let lastDismissal = -Infinity;
  stage.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey) {
        event.stopImmediatePropagation();
        return;
      }
      const now = performance.now();
      if (!hasPreview() && now - lastDismissal > 300) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      if (Math.max(Math.abs(event.deltaY), Math.abs(event.deltaX)) < 1) return;
      lastDismissal = now;
      if (hasPreview()) planet.zoomOut();
    },
    { capture: true, passive: false, signal },
  );
}

export function bindPlanetPresentation(planet: PlanetGalleryElement) {
  const shadow = planet.shadowRoot;
  const stage = shadow?.querySelector<HTMLElement>('.stage');
  const panel = shadow?.querySelector<HTMLElement>('.desc');
  const title = panel?.querySelector('h2');
  const tags = panel?.querySelector<HTMLElement>('.tags');
  const meta = panel?.querySelector<HTMLElement>('.metas');
  if (!shadow || !stage || !panel || !title || !tags || !meta) return;

  const controller = new AbortController();
  const { signal } = controller;
  const style = document.createElement('style');
  style.textContent = styles;
  shadow.append(style);

  // Keep the original nodes. The gallery fills them again on focus and after every flight.
  const original = [...panel.childNodes];
  const reader = document.createElement('div');
  reader.className = 'interest-reader';
  const head = document.createElement('div');
  head.className = 'interest-head';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'interest-title';
  toggle.setAttribute('aria-controls', 'interest-copy');
  const copy = document.createElement('div');
  copy.id = 'interest-copy';
  const pick = document.createElement('button');
  pick.type = 'button';
  pick.className = 'interest-pick';
  const description = tags.nextElementSibling;
  head.append(title, toggle);
  copy.append(tags);
  if (description) copy.append(description);
  copy.append(meta);
  reader.append(head, copy);
  panel.replaceChildren(reader, pick);
  panel.inert = true;

  let focusedId: string | null = null;
  let selected = false;
  const expand = (open: boolean) => {
    panel.classList.toggle('reading', open);
    toggle.setAttribute('aria-expanded', String(open));
    copy.setAttribute('aria-hidden', String(!open));
    copy.tabIndex = open ? 0 : -1;
    // The first swipe opens the reader. Only subsequent swipes scroll the text.
    reader.scrollTop = 0;
    copy.scrollTop = 0;
  };
  const dismiss = () => {
    const restoreFocus = panel.contains(shadow.activeElement);
    planet.zoomOut();
    if (restoreFocus) stage.focus({ preventScroll: true });
  };
  const focus = (event: Event) => {
    const { item } = (event as CustomEvent<{ item: PlanetItem | null }>).detail;
    focusedId = item ? String(item.id) : null;
    selected = focusedId !== null && planet.selected.includes(focusedId);
    panel.inert = !item;
    stage.classList.toggle('inspecting', !!item);
    expand(false);
    if (!item) return;
    toggle.setAttribute('aria-label', 'Подробнее об интересе «' + item.title + '»');
    pick.textContent = selected ? 'Убрать' : 'Выбрать';
  };
  const changed = (event: Event) => {
    if (focusedId === null) return;
    const { ids } = (event as CustomEvent<PlanetSelectionDetail>).detail;
    if (ids.includes(focusedId) === selected) return;
    // Reveal the destination before the native flight measures a newly appended thumbnail.
    if (!selected) {
      const strip = shadow.querySelector<HTMLElement>('.selp .scroll');
      if (strip) {
        strip.scrollLeft = strip.scrollWidth;
        strip.scrollTop = strip.scrollHeight;
      }
    }
    dismiss();
  };

  planet.addEventListener('focuschange', focus, { signal });
  planet.addEventListener('selectionchange', changed, { signal });
  bindDismissal(planet, stage, () => focusedId !== null, signal);
  toggle.addEventListener('click', () => expand(!panel.classList.contains('reading')), { signal });
  reader.addEventListener(
    'scroll',
    () => {
      if (reader.scrollTop > 0 && !panel.classList.contains('reading')) expand(true);
    },
    { signal },
  );
  panel.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') dismiss();
    },
    { signal },
  );
  pick.addEventListener(
    'click',
    () => {
      if (planet.inert || focusedId === null) return;
      // The native Enter action toggles the focused card, emits its ordered selection
      // and flies the thumbnail into place. Assigning .selected would skip both effects.
      stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    },
    { signal },
  );
  return () => {
    controller.abort();
    stage.classList.remove('inspecting');
    panel.inert = false;
    panel.classList.remove('reading');
    panel.replaceChildren(...original);
    style.remove();
  };
}
