import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { captureVisibleTourPhoto, prepareTourReturn } from '../src/integrations/tourReturnTarget';
import type { ReadyTourElement, TripStylesElement } from '../src/integrations/navigation-types';

let frames: Map<number, FrameRequestCallback>;
let frameId: number;

function rect(left = 20, width = 320, top = 120, height = 460): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

function photograph(frame: HTMLElement, src: string, bounds = () => rect()) {
  const image = document.createElement('img');
  image.className = 'bg';
  image.src = src;
  Object.defineProperties(image, {
    complete: { value: true, configurable: true },
    naturalWidth: { value: 1600, configurable: true },
  });
  frame.getBoundingClientRect = bounds;
  image.getBoundingClientRect = bounds;
  frame.append(image);
  return image;
}

function flushFrame() {
  const frame = frames.entries().next().value as [number, FrameRequestCallback] | undefined;
  if (!frame) return;
  frames.delete(frame[0]);
  frame[1](performance.now());
}

function selection(bounds = () => rect()) {
  const node = document.createElement('trip-styles') as TripStylesElement;
  const shadow = node.attachShadow({ mode: 'open' });
  node.tours = ['calm', 'balanced', 'active'].map((id) => ({
    id,
    label: id,
    title: id,
    pace: 1,
    text: '',
    tags: [],
    cta: 'Tour',
    image: `/${id}.webp`,
  }));
  let active = 0;
  const writes = vi.fn((next: number) => {
    active = next;
  });
  Object.defineProperty(node, 'active', { configurable: true, get: () => active, set: writes });
  for (const tour of node.tours) {
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.tourId = tour.id;
    card.scrollIntoView = vi.fn();
    photograph(card, tour.image, bounds);
    shadow.append(card);
  }
  document.body.append(node);
  return { node, writes };
}

beforeEach(() => {
  vi.useFakeTimers();
  frameId = 0;
  frames = new Map();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++frameId, callback);
    return frameId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id);
  });
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('opens the correct persistent card and waits for three stable animation-frame intervals', async () => {
  const { writes } = selection();
  const prepared = prepareTourReturn('active');
  for (let i = 0; i < 3; i++) flushFrame();
  expect(frames.size).toBe(1);
  flushFrame();
  expect((await prepared.target)?.image).toContain('/active.webp');
  expect(writes).toHaveBeenCalledTimes(1);
  expect(writes).toHaveBeenCalledWith(2);
  expect(frames.size).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});

it('does not accept a moving or resizing card as the final destination', async () => {
  let left = 10;
  selection(() => rect(left));
  const prepared = prepareTourReturn('balanced');
  for (let i = 0; i < 3; i++) {
    left += 10;
    flushFrame();
  }
  expect(frames.size).toBe(1);
  for (let i = 0; i < 3; i++) flushFrame();
  expect((await prepared.target)?.rect.left).toBe(40);
});

it('rejects an unknown ID without interpolating it into a selector or altering the selection', async () => {
  const { writes } = selection();
  const prepared = prepareTourReturn('active"] *');
  flushFrame();
  expect(await prepared.target).toBeNull();
  expect(writes).not.toHaveBeenCalled();
  expect(frames.size).toBe(0);
});

it('cancels pending preparation and removes its frame and deadline', async () => {
  selection();
  const prepared = prepareTourReturn('calm');
  flushFrame();
  prepared.cancel();
  prepared.cancel();
  expect(await prepared.target).toBeNull();
  expect(frames.size).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});

it('returns a bounded fallback when the persistent widget or photo is unavailable', async () => {
  const prepared = prepareTourReturn('calm');
  flushFrame();
  vi.advanceTimersByTime(1500);
  expect(await prepared.target).toBeNull();
  expect(frames.size).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});

it('captures the currently visible section and prefers the final CTA at the final public index', () => {
  const node = document.createElement('tour-page') as ReadyTourElement;
  const shadow = node.attachShadow({ mode: 'open' });
  Object.defineProperties(node, { index: { value: 2, configurable: true }, total: { value: 5 } });
  const section = document.createElement('section');
  section.className = 'sec';
  section.setAttribute('aria-hidden', 'false');
  const frame = document.createElement('div');
  frame.className = 'ph';
  photograph(frame, '/later-section.webp', () => rect(16, 1000, 16, 800));
  section.append(frame);
  shadow.append(section);
  const cta = document.createElement('div');
  cta.className = 'cta';
  const background = document.createElement('div');
  background.className = 'bg';
  photograph(background, '/final.webp', () => rect(0, 1024, 0, 768));
  cta.append(background);
  shadow.append(cta);
  document.body.append(node);
  expect(captureVisibleTourPhoto()?.image).toContain('/later-section.webp');
  Object.defineProperty(node, 'index', { value: 4, configurable: true });
  expect(captureVisibleTourPhoto()?.image).toContain('/final.webp');
});

it('does not capture a hidden or unloaded photograph as a visible return source', () => {
  const node = document.createElement('tour-page') as ReadyTourElement;
  const shadow = node.attachShadow({ mode: 'open' });
  const section = document.createElement('section');
  section.className = 'sec';
  section.setAttribute('aria-hidden', 'false');
  const frame = document.createElement('div');
  frame.className = 'ph';
  const image = photograph(frame, '/missing.webp');
  Object.defineProperty(image, 'naturalWidth', { value: 0 });
  section.append(frame);
  shadow.append(section);
  document.body.append(node);
  expect(captureVisibleTourPhoto()).toBeNull();
  frame.remove();
  const hiddenFrame = document.createElement('div');
  hiddenFrame.className = 'ph';
  hiddenFrame.style.visibility = 'hidden';
  photograph(hiddenFrame, '/hidden.webp');
  section.append(hiddenFrame);
  expect(captureVisibleTourPhoto()).toBeNull();
});
