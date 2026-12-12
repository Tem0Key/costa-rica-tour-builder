import type {
  ReadyTourElement,
  TripStylesElement,
  TourImageSource,
  TourImageTarget,
} from './navigation-types';
import { snapshotTourImage } from './tourImageTransition';
import { alignTourCards } from './tourSelection';

function visibleFrame(frame: HTMLElement): boolean {
  const style = getComputedStyle(frame);
  const rect = frame.getBoundingClientRect();
  return (
    style.visibility !== 'hidden' &&
    style.display !== 'none' &&
    Number(style.opacity || 1) > 0.01 &&
    rect.width > 0 &&
    rect.height > 0 &&
    rect.right > 0 &&
    rect.bottom > 0 &&
    rect.left < innerWidth &&
    rect.top < innerHeight
  );
}

function capture(frame: HTMLElement | null): TourImageSource | null {
  if (!frame || !visibleFrame(frame)) return null;
  const image = frame.querySelector<HTMLImageElement>('img');
  return image ? snapshotTourImage(frame, image) : null;
}

/** Captures what is actually visible, including a later section or the final full-screen photo. */
export function captureVisibleTourPhoto(): TourImageSource | null {
  const node = document.querySelector<ReadyTourElement>('tour-page');
  const shadow = node?.shadowRoot;
  if (!node || !shadow) return null;
  const finalPhoto = shadow.querySelector<HTMLElement>('.cta .bg');
  if (node.index === node.total - 1) {
    const final = capture(finalPhoto);
    if (final) return final;
  }
  for (const frame of shadow.querySelectorAll<HTMLElement>('.sec[aria-hidden="false"] .ph')) {
    const snapshot = capture(frame);
    if (snapshot) return snapshot;
  }
  return (
    capture(finalPhoto) ??
    [...shadow.querySelectorAll<HTMLElement>('.sec .ph')]
      .map(capture)
      .find((snapshot) => snapshot !== null) ??
    null
  );
}

function sameGeometry(before: TourImageTarget, after: TourImageTarget): boolean {
  if (before.image !== after.image) return false;
  const rectangles = [
    [before.rect, after.rect],
    [before.imageRect ?? before.rect, after.imageRect ?? after.rect],
  ];
  return rectangles.every(([a, b]) =>
    (['left', 'top', 'width', 'height'] as const).every((key) => Math.abs(a[key] - b[key]) <= 0.5),
  );
}

/** Finds and opens the destination card without relying on a previous entry snapshot. */
export function prepareTourReturn(tourId: string): {
  target: Promise<TourImageTarget | null>;
  cancel: () => void;
} {
  let resolve: (target: TourImageTarget | null) => void = () => {};
  const target = new Promise<TourImageTarget | null>((done) => {
    resolve = done;
  });
  let settled = false;
  let animationFrame = 0;
  let previous: TourImageTarget | null = null;
  let stableFrames = 0;
  const finish = (snapshot: TourImageTarget | null) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    cancelAnimationFrame(animationFrame);
    resolve(snapshot);
  };
  const timeout = window.setTimeout(() => finish(null), 1500);
  const probe = () => {
    if (settled) return;
    const node = document.querySelector<TripStylesElement>('trip-styles');
    if (node?.shadowRoot && Array.isArray(node.tours)) {
      const index = node.tours.findIndex((tour) => tour.id === tourId);
      if (index < 0) {
        finish(null);
        return;
      }
      if (node.active !== index) {
        node.active = index;
        alignTourCards(node);
      }
      const card = [...node.shadowRoot.querySelectorAll<HTMLElement>('.card')].find(
        (candidate) => candidate.dataset.tourId === tourId,
      );
      const image = card?.querySelector<HTMLImageElement>('img.bg');
      if (card && image) {
        const snapshot = snapshotTourImage(card, image);
        if (snapshot) {
          stableFrames = previous && sameGeometry(previous, snapshot) ? stableFrames + 1 : 0;
          previous = snapshot;
          if (stableFrames >= 3) {
            finish(snapshot);
            return;
          }
        } else {
          previous = null;
          stableFrames = 0;
        }
      }
    }
    animationFrame = requestAnimationFrame(probe);
  };
  animationFrame = requestAnimationFrame(probe);
  return { target, cancel: () => finish(null) };
}
