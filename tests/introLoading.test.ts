import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOME_PHOTOS } from '../src/content/homePhotos';
import { BOOKLET_CHAPTERS } from '../src/content/booklet';
import { LANDING_PHOTO, STANDARD_TOURS, TRIP_STYLES } from '../src/content/tours';
import {
  bindIntroLoading,
  warmRemainingPhotos,
  type IntroTimeline,
} from '../src/integrations/introLoading';

it('covers the landing, all five cards and the tour pages within the first 75% of unique photos', () => {
  const { initial, later, strips } = HOME_PHOTOS;
  const entries = [LANDING_PHOTO, ...TRIP_STYLES];
  const programs = Object.values(STANDARD_TOURS).flatMap((tour) => [
    tour.hero,
    ...tour.sections,
    tour.cta,
  ]);
  const all = new Set([...entries, ...programs, ...BOOKLET_CHAPTERS].map((photo) => photo.image));
  expect(new Set([...initial, ...later])).toEqual(all);
  expect(initial.length + later.length).toBe(all.size);
  expect(initial.length).toBe(Math.ceil(all.size * 0.75));
  expect(initial[0]).toBe(LANDING_PHOTO.image);
  for (const photo of [...entries, ...programs]) expect(initial).toContain(photo.image);
  for (const url of strips) expect(initial).toContain(url);
});

function fixture() {
  vi.useFakeTimers();
  const requests: ControlledImage[] = [];
  class ControlledImage {
    src = '';
    fetchPriority = 'auto';
    ready!: () => void;
    fail!: () => void;
    constructor() {
      requests.push(this);
    }
    decode() {
      return new Promise<void>((resolve, reject) => {
        this.ready = resolve;
        this.fail = reject;
      });
    }
  }
  vi.stubGlobal('Image', ControlledImage);
  const node = document.createElement('div') as unknown as IntroTimeline;
  const shadow = node.attachShadow({ mode: 'open' });
  shadow.innerHTML =
    '<div class="logo"><i>PURA VIDA</i></div><div class="strip"><div class="card"><img src="/sea"></div></div>';
  const updateTiming = vi.fn();
  Object.assign(shadow.querySelector('.strip')!, {
    getAnimations: () => [{ effect: { updateTiming } }],
  });
  const reveal = vi.fn();
  node.reveal = reveal;
  document.body.append(node);
  const photos = { initial: ['/hero', '/sea'], later: ['/coffee'] };
  const release = bindIntroLoading(node, photos)!;
  const progress = shadow.querySelector('[role="progressbar"]')!;
  return { node, reveal, updateTiming, requests, progress, release, photos };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('loading in the moving intro', () => {
  it('holds the curtains while the strips keep moving and counts decoded images, not time', async () => {
    const { node, reveal, updateTiming, requests, progress, photos } = fixture();
    expect(requests.map((image) => image.src)).toEqual(photos.initial);
    expect(requests[0].fetchPriority).toBe('high');
    node.reveal(1050);
    expect(updateTiming).toHaveBeenCalledWith({ iterations: Infinity });
    await vi.advanceTimersByTimeAsync(6000);
    expect(progress).toHaveTextContent('0%');
    requests[1].ready();
    await Promise.resolve();
    expect(progress).toHaveTextContent('50%');
    expect(node.shadowRoot!.querySelector('img')).toHaveClass('ready');
    expect(reveal).not.toHaveBeenCalled();
    requests[0].ready();
    await Promise.resolve();
    expect(progress).toHaveTextContent('100%');
    expect(progress).toHaveAttribute('aria-valuenow', '100');
    expect(reveal).toHaveBeenCalledExactlyOnceWith(1050);
    warmRemainingPhotos(photos.later);
    expect(requests[2]).toMatchObject({ src: '/coffee', fetchPriority: 'low' });
  });

  it('allows a fast cache hit to finish the normal animation on its own', async () => {
    const { node, reveal, requests, updateTiming } = fixture();
    requests.forEach((image) => image.ready());
    await Promise.resolve();
    expect(reveal).not.toHaveBeenCalled();
    node.reveal(400);
    expect(reveal).toHaveBeenCalledExactlyOnceWith(400);
    expect(updateTiming).not.toHaveBeenCalled();
  });

  it('lets the visitor through after a failed photo without declaring it loaded', async () => {
    const { node, reveal, requests, progress } = fixture();
    node.reveal(400);
    requests[0].ready();
    requests[1].fail();
    await Promise.resolve();
    expect(progress).toHaveTextContent('50%');
    expect(reveal).toHaveBeenCalledOnce();
  });

  it('releases a stalled intro once and ignores a late decode', async () => {
    const { node, reveal, requests } = fixture();
    node.reveal(1050);
    await vi.advanceTimersByTimeAsync(15000);
    expect(reveal).toHaveBeenCalledOnce();
    requests.forEach((image) => image.ready());
    await Promise.resolve();
    expect(reveal).toHaveBeenCalledOnce();
  });

  it('restores the immediate skip path and detaches pending work', async () => {
    const { node, release, reveal, requests } = fixture();
    node.reveal(1050);
    release();
    node.reveal(650);
    node.remove();
    requests.forEach((image) => image.ready());
    await vi.runAllTimersAsync();
    expect(reveal).toHaveBeenCalledExactlyOnceWith(650);
  });
});
