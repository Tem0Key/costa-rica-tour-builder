import type { BookletElement } from './booklet-types';

const MOBILE_TOUCH = '(max-width: 900px) and (pointer: coarse)';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const INTERACTIVE =
  'button, a, input, select, textarea, [role="button"], [contenteditable]:not([contenteditable="false"])';
const CLOSE_DISTANCE = 96;
const DIRECTION_SLOP = 10;
const RETURN_MS = 180;

interface Gesture {
  id: number;
  x: number;
  y: number;
  distance: number;
  dragging: boolean;
}

interface InlineValue {
  value: string;
  priority: string;
}

interface Feedback {
  element: HTMLElement;
  translate: InlineValue;
  transition: InlineValue;
  appliedTranslate: string | null;
  appliedTransition: string | null;
}

function readInline(element: HTMLElement, property: string): InlineValue {
  return {
    value: element.style.getPropertyValue(property),
    priority: element.style.getPropertyPriority(property),
  };
}

function writeInline(element: HTMLElement, property: string, saved: InlineValue) {
  if (saved.value) element.style.setProperty(property, saved.value, saved.priority);
  else element.style.removeProperty(property);
}

/** Adds an intentional pull from the top without changing the supplied component's close animation. */
export function attachBookletTouchClose(node: BookletElement): () => void {
  const story = node.shadowRoot?.querySelector<HTMLElement>('.story');
  const scroll = story?.querySelector<HTMLElement>('.sv');
  if (!story || !scroll || typeof window.matchMedia !== 'function') return () => {};

  const pieces = Array.from(story.children).filter(
    (element): element is HTMLElement =>
      element instanceof HTMLElement && element.matches('.hero, .sv, .cl, .cue'),
  );
  let gesture: Gesture | null = null;
  let feedback: Feedback[] = [];
  let previousPullState: string | null = null;
  let returnTimer: number | undefined;
  let closingRequested = false;

  const resetFeedback = () => {
    window.clearTimeout(returnTimer);
    returnTimer = undefined;
    for (const item of feedback) {
      // A native transition started after our return must keep its own values.
      if (item.element.style.getPropertyValue('translate') === item.appliedTranslate) {
        writeInline(item.element, 'translate', item.translate);
      }
      if (item.element.style.getPropertyValue('transition') === item.appliedTransition) {
        writeInline(item.element, 'transition', item.transition);
      }
    }
    if (feedback.length) {
      if (previousPullState === null) story.removeAttribute('data-booklet-pull');
      else story.setAttribute('data-booklet-pull', previousPullState);
    }
    feedback = [];
  };

  const beginFeedback = () => {
    resetFeedback();
    previousPullState = story.getAttribute('data-booklet-pull');
    feedback = pieces.map((element) => ({
      element,
      translate: readInline(element, 'translate'),
      transition: readInline(element, 'transition'),
      appliedTranslate: null,
      appliedTransition: null,
    }));
    story.setAttribute('data-booklet-pull', 'dragging');
  };

  const paintPull = (distance: number) => {
    const offset = Math.min(140, Math.max(0, distance) * 0.5);
    for (const item of feedback) {
      item.element.style.setProperty('translate', `0 ${offset}px`);
      item.appliedTranslate = item.element.style.getPropertyValue('translate');
    }
  };

  const returnToRest = () => {
    if (!feedback.length) return;
    if (window.matchMedia(REDUCED_MOTION).matches) {
      resetFeedback();
      return;
    }
    story.setAttribute('data-booklet-pull', 'settling');
    for (const item of feedback) {
      item.transition = readInline(item.element, 'transition');
      const base = window.getComputedStyle(item.element).transition;
      const transition = `${base && base !== 'none' ? `${base}, ` : ''}translate ${RETURN_MS}ms ease-out`;
      item.element.style.setProperty('transition', transition);
      item.appliedTransition = item.element.style.getPropertyValue('transition');
    }
    void story.offsetWidth;
    for (const item of feedback) {
      writeInline(item.element, 'translate', item.translate);
      item.appliedTranslate = item.element.style.getPropertyValue('translate');
    }
    returnTimer = window.setTimeout(resetFeedback, RETURN_MS);
  };

  const isReady = () =>
    story.classList.contains('on') &&
    story.classList.contains('open') &&
    !story.classList.contains('closing') &&
    !(node as BookletElement & { busy?: boolean | number }).busy &&
    !closingRequested;

  const start = (event: TouchEvent) => {
    gesture = null;
    resetFeedback();
    if (
      !isReady() ||
      !window.matchMedia(MOBILE_TOUCH).matches ||
      event.touches.length !== 1 ||
      scroll.scrollTop > 1 ||
      event
        .composedPath()
        .some((target) => target instanceof Element && target.matches(INTERACTIVE))
    ) {
      return;
    }
    const touch = event.touches[0];
    gesture = {
      id: touch.identifier,
      x: touch.clientX,
      y: touch.clientY,
      distance: 0,
      dragging: false,
    };
  };

  const cancel = () => {
    gesture = null;
    returnToRest();
  };

  const move = (event: TouchEvent) => {
    const current = gesture;
    if (!current) return;
    if (
      !isReady() ||
      !window.matchMedia(MOBILE_TOUCH).matches ||
      event.touches.length !== 1 ||
      scroll.scrollTop > 1
    ) {
      cancel();
      return;
    }
    const touch = event.touches[0];
    if (touch.identifier !== current.id) {
      cancel();
      return;
    }
    const dx = touch.clientX - current.x;
    const dy = touch.clientY - current.y;
    if (!current.dragging) {
      if (dy < -DIRECTION_SLOP || (Math.abs(dx) > DIRECTION_SLOP && Math.abs(dx) >= Math.abs(dy))) {
        cancel();
        return;
      }
      if (dy < DIRECTION_SLOP || dy < Math.abs(dx) * 1.2) return;
      current.dragging = true;
      beginFeedback();
    }
    if (event.cancelable) event.preventDefault();
    current.distance = Math.max(0, dy);
    paintPull(current.distance);
  };

  const end = (event: TouchEvent) => {
    const current = gesture;
    gesture = null;
    if (!current?.dragging) return;
    if (event.cancelable) event.preventDefault();
    const touch = Array.from(event.changedTouches).find((item) => item.identifier === current.id);
    const dy = touch ? touch.clientY - current.y : current.distance;
    const dx = touch ? touch.clientX - current.x : 0;
    const commit =
      touch !== undefined &&
      event.touches.length === 0 &&
      window.matchMedia(MOBILE_TOUCH).matches &&
      isReady() &&
      scroll.scrollTop <= 1 &&
      dy >= CLOSE_DISTANCE &&
      dy >= Math.abs(dx) * 1.2;
    returnToRest();
    if (commit) {
      closingRequested = true;
      node.closeChapter();
    }
  };

  const resetChapter = () => {
    gesture = null;
    closingRequested = false;
    resetFeedback();
  };

  story.addEventListener('touchstart', start, { capture: true, passive: true });
  story.addEventListener('touchmove', move, { capture: true, passive: false });
  story.addEventListener('touchend', end, { capture: true, passive: false });
  story.addEventListener('touchcancel', cancel, { capture: true, passive: true });
  node.addEventListener('chapteropen', resetChapter);
  node.addEventListener('chapterclose', resetChapter);

  return () => {
    story.removeEventListener('touchstart', start, true);
    story.removeEventListener('touchmove', move, true);
    story.removeEventListener('touchend', end, true);
    story.removeEventListener('touchcancel', cancel, true);
    node.removeEventListener('chapteropen', resetChapter);
    node.removeEventListener('chapterclose', resetChapter);
    gesture = null;
    resetFeedback();
  };
}
