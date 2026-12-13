import { afterEach, describe, expect, it, vi } from 'vitest';
import '../public/integrations/compass-date-picker.js';
import { bindCompassMotion } from '../src/integrations/compassMotion';
import type { CompassDatePickerElement } from '../src/integrations/compass-types';

function fixture(reduce = false) {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: reduce, addEventListener: vi.fn() }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  const compass = document.createElement('compass-date-picker') as CompassDatePickerElement;
  compass.setAttribute('no-fonts', '');
  compass.setAttribute('min', '2027-03-01');
  compass.setAttribute('start', '2027-03-01');
  document.body.append(compass);
  const release = bindCompassMotion(compass)!;
  const get = (selector: string) => compass.shadowRoot!.querySelector<HTMLElement>(selector)!;
  const dial = get('.dial');
  dial.setPointerCapture = vi.fn();
  const pointer = (type: string, x: number, time: number) => {
    const event = new MouseEvent(type, { clientX: x, bubbles: true });
    Object.defineProperties(event, { timeStamp: { value: time }, pointerId: { value: 1 } });
    dial.dispatchEvent(event);
  };
  const drag = (distance: number, duration: number, pause = 0) => {
    pointer('pointerdown', 200, 0);
    pointer('pointermove', 200 - distance / 2, duration / 2);
    pointer('pointermove', 200 - distance, duration);
    pointer('pointerup', 200 - distance, duration + pause);
    dial.click();
  };
  const wheel = (deltaY: number) => dial.dispatchEvent(new WheelEvent('wheel', { deltaY }));
  const ticks = () => get('.ticks').innerHTML;
  const confirm = vi.fn();
  compass.addEventListener('confirm', confirm);
  return { compass, get, drag, wheel, ticks, release, confirm };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('compass momentum with the original dial', () => {
  it('keeps a stable swipe target and leaves vertical scrolling to the browser', () => {
    const { get, release } = fixture();
    const dial = get('.dial');
    const touch = (type: string, clientX: number, clientY: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'touches', { value: [{ clientX, clientY }] });
      dial.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(get('.ticks').style.pointerEvents).toBe('none');
    touch('touchstart', 100, 100);
    expect(touch('touchmove', 103, 130)).toBe(false);
    touch('touchstart', 100, 100);
    expect(touch('touchmove', 70, 102)).toBe(true);
    release();
    expect(get('.ticks').style.pointerEvents).toBe('');
    expect(touch('touchmove', 70, 102)).toBe(false);
  });

  it('coasts by at most two days and snaps the dial onto the committed date', () => {
    const { compass, drag, ticks } = fixture();
    drag(88, 50);
    expect(compass.value.start).toBe('2027-03-07');
    const atRelease = ticks();
    vi.advanceTimersByTime(80);
    const moving = ticks();
    expect(moving).not.toBe(atRelease);
    vi.advanceTimersByTime(260);
    expect(ticks()).not.toBe(moving);
    expect(compass.value.start).toBe('2027-03-07');
    expect(vi.getTimerCount()).toBe(0);
    drag(-220, 50);
    expect(compass.value.start).toBe('2027-03-01');
  });

  it('keeps short, slow and paused drags precise', () => {
    const { compass, drag } = fixture();
    drag(22, 12);
    expect(compass.value.start).toBe('2027-03-02');
    drag(88, 500);
    expect(compass.value.start).toBe('2027-03-06');
    drag(88, 50, 100);
    expect(compass.value.start).toBe('2027-03-10');
  });

  it('cancels unfinished motion on a quick reversal and on cleanup', () => {
    const { wheel, ticks, release } = fixture();
    const initial = ticks();
    wheel(40);
    wheel(-40);
    expect(ticks()).toBe(initial);
    expect(vi.getTimerCount()).toBe(0);
    wheel(40);
    release();
    expect(vi.getTimerCount()).toBe(0);
    const settled = ticks();
    vi.advanceTimersByTime(350);
    expect(ticks()).toBe(settled);
  });

  it('smooths wheel input without multiplying trackpad ticks and stops before confirmation', () => {
    const { compass, get, wheel, confirm, ticks } = fixture();
    wheel(40);
    const start = ticks();
    vi.advanceTimersByTime(48);
    expect(ticks()).not.toBe(start);
    wheel(40);
    expect(compass.value.start).toBe('2027-03-03');
    get('.ok').click();
    wheel(80);
    expect(confirm).not.toHaveBeenCalled();
    get('.ok').click();
    vi.advanceTimersByTime(600);
    expect(confirm).toHaveBeenCalledOnce();
    expect(compass.value).toEqual({
      start: '2027-03-03',
      end: '2027-03-06',
      nights: 3,
      step: 'done',
    });
  });

  it('bounds a month flick to one extra month and clears its offset on zoom change', () => {
    const { compass, get, drag } = fixture();
    get('.tab.active').click();
    drag(68, 40);
    expect(compass.value.start).toBe('2027-06-01');
    get('.ok').click();
    vi.advanceTimersByTime(400);
    expect(get('.tab.active .date')).toHaveTextContent('1 июн');
    expect(compass.value.step).toBe('A');
  });

  it('preserves normal steps with reduced motion and after detaching', () => {
    const { compass, drag, wheel, release } = fixture(true);
    drag(88, 40);
    wheel(40);
    expect(compass.value.start).toBe('2027-03-06');
    expect(vi.getTimerCount()).toBe(0);
    release();
    drag(88, 40);
    expect(compass.value.start).toBe('2027-03-10');
  });
});
