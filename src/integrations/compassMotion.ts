import type { CompassDatePickerElement } from './compass-types';

// Match the supplied dial's tick spacing. Its own release handler still rounds
// the position, applies the date limits and emits the single committed change.
const DAY_PX = 22;
const MONTH_PX = 34;
type Offset = 'animOff' | 'drag';

interface AnimatedCompass extends CompassDatePickerElement {
  st: { zoom: boolean; drag: number; animOff: number };
  tw: Partial<Record<Offset, number>>;
  target(): number;
  dateAt(day: number): Date;
  monthIdx(date: Date): number;
  render(): void;
  tween(key: Offset, from: number, to: number, duration: number): void;
}

function coast(samples: PointerEvent[], release: PointerEvent, distance: number, spacing: number) {
  const first = samples[0];
  const last = samples.at(-1);
  if (!last || last.pointerId !== release.pointerId || release.timeStamp - last.timeStamp > 80)
    return 0;
  if (Math.abs(distance) < spacing * 1.5) return 0;
  const velocity =
    (last.clientX - first.clientX) / Math.max(16, release.timeStamp - first.timeStamp);
  if (Math.sign(velocity) !== Math.sign(distance)) return 0;
  // Project only speed above the precision range using d = v² / (2a).
  const speed = Math.max(0, Math.abs(velocity) - 0.3);
  const limit = spacing === DAY_PX ? 2 * DAY_PX : MONTH_PX;
  return Math.sign(velocity) * Math.min(limit, speed ** 2 / 0.014);
}

export function bindCompassMotion(element: CompassDatePickerElement) {
  const shadow = element.shadowRoot;
  const dial = shadow?.querySelector<HTMLElement>('.dial');
  const node = element as AnimatedCompass;
  if (!shadow || !dial || !node.st || !node.tw || typeof node.tween !== 'function') return;

  const controller = new AbortController();
  const { signal } = controller;
  const capture = { capture: true, signal };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const position = () => (node.st.zoom ? node.monthIdx(node.dateAt(node.target())) : node.target());
  let offset: Offset | undefined;
  let from: number | undefined;
  const samples: PointerEvent[] = [];

  // Tick marks are replaced on every frame. Keep the touch target stable so
  // the browser doesn't consume the next tap on OK to stop a horizontal fling.
  const ticks = dial.querySelector<HTMLElement>('.ticks');
  const pointerEvents = ticks?.style.pointerEvents;
  if (ticks) ticks.style.pointerEvents = 'none';
  let touchStart: Touch | undefined;
  dial.addEventListener(
    'touchstart',
    (event) => {
      touchStart = event.touches.length === 1 ? event.touches[0] : undefined;
    },
    { passive: true, signal },
  );
  dial.addEventListener(
    'touchmove',
    (event) => {
      if (!touchStart || !event.cancelable || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - touchStart.clientX;
      const dy = touch.clientY - touchStart.clientY;
      if (Math.abs(dx) > Math.abs(dy)) event.preventDefault();
    },
    { passive: false, signal },
  );

  function stop() {
    samples.length = 0;
    from = undefined;
    if (!offset) return;
    const frame = node.tw[offset];
    if (frame !== undefined) cancelAnimationFrame(frame);
    node.st[offset] = 0;
    offset = undefined;
    node.render();
  }

  function glide() {
    if (from === undefined) return;
    const delta = from - position();
    from = undefined;
    const spacing = node.st.zoom ? MONTH_PX : DAY_PX;
    const pixels = Math.abs(delta) * spacing;
    // A quick reversal can land exactly where the last animation started.
    if (pixels < 0.1) return stop();
    // Move only the ticks. The date and OK action already use the final value.
    offset = node.st.zoom ? 'drag' : 'animOff';
    node.tween(offset, node.st.zoom ? -delta * spacing : delta, 0, Math.min(280, 120 + 3 * pixels));
  }

  shadow.addEventListener('pointerdown', stop, capture);
  shadow.addEventListener(
    'click',
    (event) => {
      if (!event.composedPath().includes(dial)) stop();
    },
    capture,
  );
  shadow.addEventListener('keydown', stop, capture);
  reduced.addEventListener('change', stop, { signal });
  dial.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button === 0 && !reduced.matches) samples.push(event);
    },
    { signal },
  );
  dial.addEventListener(
    'pointermove',
    (event) => {
      if (!samples.length || samples[0].pointerId !== event.pointerId) return;
      samples.push(event);
      while (samples.length > 2 && event.timeStamp - samples[0].timeStamp > 80) samples.shift();
    },
    { signal },
  );
  dial.addEventListener('pointercancel', stop, capture);
  dial.addEventListener(
    'pointerup',
    (event) => {
      if (!samples.length) return;
      const spacing = node.st.zoom ? MONTH_PX : DAY_PX;
      from = position() - node.st.drag / spacing;
      node.st.drag += coast(samples, event, node.st.drag, spacing);
      samples.length = 0;
    },
    capture,
  );
  dial.addEventListener('pointerup', glide, { signal });

  // Wheel and trackpad input already include momentum. Carry over only the
  // unfinished visual offset, without adding extra calendar steps.
  let wheelStart = 0;
  dial.addEventListener(
    'wheel',
    () => {
      if (reduced.matches || samples.length) return;
      wheelStart = position();
      from = wheelStart + (node.st.zoom ? -node.st.drag / MONTH_PX : node.st.animOff);
    },
    capture,
  );
  dial.addEventListener(
    'wheel',
    () => {
      if (wheelStart === position()) from = undefined;
      else glide();
    },
    { signal },
  );

  return () => {
    controller.abort();
    if (ticks) ticks.style.pointerEvents = pointerEvents ?? '';
    stop();
  };
}
