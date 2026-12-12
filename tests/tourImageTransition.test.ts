import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import {
  snapshotTourImage,
  startTourImageTransition,
  holdFirstTourHero,
} from '../src/integrations/tourImageTransition';
import type { ReadyTourElement, TourImageSource } from '../src/integrations/navigation-types';

const source: TourImageSource = {
  rect: { left: 120, top: 250, width: 420, height: 460 },
  imageRect: { left: 110, top: 250, width: 440, height: 460 },
  image: '/coast.webp',
  objectPosition: '50% 65%',
  borderRadius: '18px',
};
const target: TourImageSource = {
  rect: { left: 16, top: 16, width: 1064, height: 868 },
  image: '/coast.webp',
  objectPosition: '50% 50%',
  borderRadius: '18px',
};
const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
const originalDecode = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'decode');
const players: { finish: () => void; cancel: ReturnType<typeof vi.fn> }[] = [];
const animate = vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => {
  void _frames;
  void _options;
  let finish: () => void = () => {};
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const cancel = vi.fn();
  players.push({ finish, cancel });
  return { finished, cancel } as unknown as Animation;
});
const decode = vi.fn(() => Promise.resolve());

beforeEach(() => {
  players.length = 0;
  animate.mockClear();
  decode.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
  Object.defineProperty(HTMLImageElement.prototype, 'decode', {
    configurable: true,
    value: decode,
  });
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false })),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (originalAnimate) Object.defineProperty(HTMLElement.prototype, 'animate', originalAnimate);
  else Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  if (originalDecode) Object.defineProperty(HTMLImageElement.prototype, 'decode', originalDecode);
  else Reflect.deleteProperty(HTMLImageElement.prototype, 'decode');
  document.querySelectorAll('[data-tour-image-transition]').forEach((node) => node.remove());
});

describe('tour photo camera transition', () => {
  it('treats the held first photo as hero zero for immediate keyboard next/previous', () => {
    const node = document.createElement('div') as unknown as ReadyTourElement;
    Object.defineProperty(node, 'index', { value: 1 });
    const originalNext = vi.fn();
    const originalPrevious = vi.fn();
    node.next = originalNext;
    node.prev = originalPrevious;
    node.go = vi.fn();
    holdFirstTourHero(node);
    expect(node).toHaveAttribute('data-camera-layout-hold');
    node.prev();
    expect(originalPrevious).not.toHaveBeenCalled();
    node.next();
    expect(node.go).toHaveBeenCalledExactlyOnceWith(1);
    expect(originalNext).not.toHaveBeenCalled();
    expect(node.next).toBe(originalNext);
    expect(node.prev).toBe(originalPrevious);
    expect(node).not.toHaveAttribute('data-camera-layout-hold');
  });

  it('releases the presentation hold on native settlement or cleanup without replacing newer controls', () => {
    const node = document.createElement('div') as unknown as ReadyTourElement;
    Object.defineProperty(node, 'index', { value: 1 });
    const original = vi.fn();
    node.next = original;
    node.prev = original;
    node.go = vi.fn();
    const release = holdFirstTourHero(node);
    const newer = vi.fn();
    node.next = newer;
    node.dispatchEvent(new CustomEvent('stepchange', { detail: { index: 0 } }));
    release();
    expect(node.next).toBe(newer);
    expect(node.prev).toBe(original);
    expect(node).not.toHaveAttribute('data-camera-layout-hold');
  });

  it('captures a serializable visible card crop and rejects undecoded or zero-size images', () => {
    const frame = document.createElement('div');
    const image = document.createElement('img');
    image.src = source.image;
    frame.style.borderRadius = '18px';
    image.style.objectPosition = '50% 65%';
    frame.getBoundingClientRect = () => ({ ...source.rect }) as DOMRect;
    image.getBoundingClientRect = () => ({ ...source.imageRect! }) as DOMRect;
    Object.defineProperty(image, 'complete', { value: true });
    Object.defineProperty(image, 'naturalWidth', { configurable: true, value: 1600 });
    expect(snapshotTourImage(frame, image)).toEqual({ ...source, image: image.src });
    Object.defineProperty(image, 'naturalWidth', { value: 0 });
    expect(snapshotTourImage(frame, image)).toBeNull();
  });

  it('morphs from the actual card crop to the tour geometry, then removes all overlay work', async () => {
    const done = vi.fn();
    const transition = startTourImageTransition(source, target, { onFinish: done });
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(2));
    expect(animate.mock.calls[0][0]).toEqual([
      { left: '120px', top: '250px', width: '420px', height: '460px', borderRadius: '18px' },
      { left: '16px', top: '16px', width: '1064px', height: '868px', borderRadius: '18px' },
    ]);
    expect(animate.mock.calls[1][0][0]).toMatchObject({ left: '-10px', width: '440px' });
    expect(animate.mock.calls[0][1]).toMatchObject({ duration: 1400, fill: 'forwards' });
    players.forEach((player) => player.finish());
    await expect(transition.finished).resolves.toBe('finished');
    expect(done).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-tour-image-transition]')).toBeNull();
  });

  it('hands the mobile photo to the shaded hero without any lateral excursion', async () => {
    vi.stubGlobal('innerWidth', 393);
    const card = { left: 20, top: 182, width: 353, height: 406 };
    const hero = { left: 12, top: 12, width: 369, height: 349 };
    const transition = startTourImageTransition(
      { ...source, rect: card, imageRect: card },
      { ...target, rect: hero },
      { direction: 'enter' },
    );
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(3));
    expect(animate.mock.calls[0][0]).toMatchObject([
      { left: '20px', top: '182px', width: '353px' },
      { left: '12px', top: '12px', width: '369px' },
    ]);
    expect(animate.mock.calls[2][0]).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(animate.mock.calls[2][1]).toMatchObject({ delay: 1220, duration: 180 });
    players.forEach((player) => player.finish());
    await expect(transition.finished).resolves.toBe('finished');
    expect(document.querySelector('[data-tour-image-transition]')).toBeNull();
  });

  it('cancels before decode without a late overlay, animation or successful callback', async () => {
    let resolveDecode: () => void = () => {};
    decode.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveDecode = resolve;
        }),
    );
    const done = vi.fn();
    const transition = startTourImageTransition(source, target, { onFinish: done });
    transition.cancel();
    resolveDecode();
    await expect(transition.finished).resolves.toBe('cancelled');
    await Promise.resolve();
    expect(animate).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
    expect(document.querySelector('[data-tour-image-transition]')).toBeNull();
  });

  it('returns a later photo to its card with a crossfade and a final handoff', async () => {
    const transition = startTourImageTransition({ ...target, image: '/river.webp' }, source, {
      direction: 'return',
    });
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(6));
    const overlay = document.querySelector<HTMLElement>('[data-tour-image-transition]');
    expect(overlay).toHaveAttribute('data-direction', 'return');
    expect([...overlay!.querySelectorAll('img')].map((image) => image.getAttribute('src'))).toEqual(
      ['/river.webp', '/coast.webp'],
    );
    expect(animate.mock.calls[0][0]).toEqual([
      { left: '16px', top: '16px', width: '1064px', height: '868px', borderRadius: '18px' },
      { left: '120px', top: '250px', width: '420px', height: '460px', borderRadius: '18px' },
    ]);
    expect(animate.mock.calls.at(-1)?.[1]).toMatchObject({ delay: 1220, duration: 180 });
    players.forEach((player) => player.finish());
    await expect(transition.finished).resolves.toBe('finished');
    expect(document.querySelector('[data-tour-image-transition]')).toBeNull();
  });

  it('cancels on viewport changes rather than landing at stale hero coordinates', async () => {
    const transition = startTourImageTransition(source, target);
    await Promise.resolve();
    window.dispatchEvent(new Event('resize'));
    await expect(transition.finished).resolves.toBe('cancelled');
    expect(players.every((player) => player.cancel.mock.calls.length === 1)).toBe(true);
    expect(document.querySelector('[data-tour-image-transition]')).toBeNull();
  });

  it('finishes instantly for reduced motion without starting a camera animation', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true })),
    );
    const done = vi.fn();
    const transition = startTourImageTransition(source, target, { onFinish: done });
    await expect(transition.finished).resolves.toBe('finished');
    expect(animate).not.toHaveBeenCalled();
    expect(decode).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('releases a stalled decoder after a bounded wait', async () => {
    vi.useFakeTimers();
    decode.mockImplementationOnce(() => new Promise(() => {}));
    const transition = startTourImageTransition(source, target);
    vi.advanceTimersByTime(5000);
    await expect(transition.finished).resolves.toBe('cancelled');
    expect(document.querySelector('[data-tour-image-transition]')).toBeNull();
  });

  it('cleans up when a browser rejects a camera animation', async () => {
    animate.mockImplementationOnce(() => {
      throw new Error('Animation unavailable');
    });
    const transition = startTourImageTransition(source, target);
    await expect(transition.finished).resolves.toBe('cancelled');
    expect(document.querySelector('[data-tour-image-transition]')).toBeNull();
  });
});
