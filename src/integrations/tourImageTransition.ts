import type {
  ReadyTourElement,
  TourImageRect,
  TourImageSource,
  TourImageTarget,
} from './navigation-types';

// The supplied tour-page stacks the photo above its copy below this width.
export const TOUR_STACK_WIDTH = 760;

/** Public go(0) settles after the camera: preserve the visible hero until native index catches up. */
export function holdFirstTourHero(node: ReadyTourElement): () => void {
  if (node.index === 0) return () => {};
  let active = true;
  const originalNext = node.next;
  const originalPrevious = node.prev;
  const nextDescriptor = Object.getOwnPropertyDescriptor(node, 'next');
  const previousDescriptor = Object.getOwnPropertyDescriptor(node, 'prev');
  const next = () => {
    if (!active) {
      originalNext.call(node);
      return;
    }
    release();
    node.go(1);
  };
  const previous = () => {
    if (!active) originalPrevious.call(node);
  };
  function release() {
    if (!active) return;
    active = false;
    node.removeAttribute('data-camera-layout-hold');
    node.removeEventListener('stepchange', release);
    if (node.next === next) {
      if (nextDescriptor) Object.defineProperty(node, 'next', nextDescriptor);
      else Reflect.deleteProperty(node, 'next');
    }
    if (node.prev === previous) {
      if (previousDescriptor) Object.defineProperty(node, 'prev', previousDescriptor);
      else Reflect.deleteProperty(node, 'prev');
    }
  }
  node.setAttribute('data-camera-layout-hold', '');
  node.next = next;
  node.prev = previous;
  node.addEventListener('stepchange', release);
  return release;
}

function rectangle(rect: DOMRect): TourImageRect {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

export function snapshotTourImage(
  frame: HTMLElement,
  image: HTMLImageElement,
): TourImageSource | null {
  const rect = frame.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0 || !image.complete || !image.naturalWidth) return null;
  return {
    rect: rectangle(rect),
    imageRect: rectangle(image.getBoundingClientRect()),
    image: image.currentSrc || image.src,
    objectPosition: getComputedStyle(image).objectPosition || '50% 50%',
    borderRadius: getComputedStyle(frame).borderRadius || '0px',
  };
}

export interface TourImageTransitionOptions {
  duration?: number;
  direction?: 'enter' | 'return';
  onFinish?: () => void;
}

export interface TourImageTransition {
  finished: Promise<'finished' | 'cancelled'>;
  cancel: () => void;
}

function frameStyles(snapshot: TourImageSource) {
  return {
    left: `${snapshot.rect.left}px`,
    top: `${snapshot.rect.top}px`,
    width: `${snapshot.rect.width}px`,
    height: `${snapshot.rect.height}px`,
    borderRadius: snapshot.borderRadius,
  };
}

function imageStyles(snapshot: TourImageSource) {
  const imageRect = snapshot.imageRect ?? snapshot.rect;
  return {
    left: `${imageRect.left - snapshot.rect.left}px`,
    top: `${imageRect.top - snapshot.rect.top}px`,
    width: `${imageRect.width}px`,
    height: `${imageRect.height}px`,
    objectPosition: snapshot.objectPosition,
  };
}

/** A viewport overlay preserves the selected card's crop while its photo becomes the tour hero. */
export function startTourImageTransition(
  source: TourImageSource,
  target: TourImageTarget,
  options: TourImageTransitionOptions = {},
): TourImageTransition {
  let resolve: (result: 'finished' | 'cancelled') => void = () => {};
  const finished = new Promise<'finished' | 'cancelled'>((done) => {
    resolve = done;
  });
  let settled = false;
  let overlay: HTMLDivElement | undefined;
  let animations: Animation[] = [];
  let decodeTimer: number | undefined;
  const settle = (result: 'finished' | 'cancelled') => {
    if (settled) return;
    settled = true;
    window.clearTimeout(decodeTimer);
    decodeTimer = undefined;
    window.removeEventListener('resize', cancel);
    for (const animation of animations) animation.cancel();
    animations = [];
    overlay?.remove();
    overlay = undefined;
    resolve(result);
    if (result === 'finished') options.onFinish?.();
  };
  const cancel = () => settle('cancelled');
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const duration = Math.max(0, options.duration ?? 1400);
  if (reduced || !duration || !HTMLElement.prototype.animate) {
    queueMicrotask(() => settle('finished'));
    return { finished, cancel };
  }

  overlay = document.createElement('div');
  overlay.dataset.tourImageTransition = '';
  overlay.dataset.direction = options.direction ?? 'enter';
  overlay.setAttribute('aria-hidden', 'true');
  Object.assign(overlay.style, {
    position: 'fixed',
    zIndex: '2147483200',
    overflow: 'hidden',
    pointerEvents: 'none',
    margin: '0',
    visibility: 'hidden',
    ...frameStyles(source),
  });
  const image = document.createElement('img');
  image.alt = '';
  image.draggable = false;
  Object.assign(image.style, {
    position: 'absolute',
    maxWidth: 'none',
    objectFit: 'cover',
    ...imageStyles(source),
  });
  image.src = source.image;
  overlay.append(image);
  const replacement =
    new URL(source.image, location.href).href !== new URL(target.image, location.href).href
      ? (image.cloneNode(false) as HTMLImageElement)
      : null;
  if (replacement) {
    replacement.src = target.image;
    replacement.style.opacity = '0';
    overlay.append(replacement);
  }
  document.body.append(overlay);
  window.addEventListener('resize', cancel, { once: true });
  decodeTimer = window.setTimeout(cancel, 5000);
  const ready = Promise.all(
    [image, ...(replacement ? [replacement] : [])].map((photo) =>
      photo.decode ? photo.decode() : Promise.resolve(),
    ),
  );
  void ready.then(() => {
    if (settled || !overlay) return;
    window.clearTimeout(decodeTimer);
    overlay.style.visibility = 'visible';
    const timing: KeyframeAnimationOptions = {
      duration,
      easing: 'cubic-bezier(.22,.75,.2,1)',
      fill: 'forwards',
    };
    try {
      animations.push(overlay.animate([frameStyles(source), frameStyles(target)], timing));
      animations.push(image.animate([imageStyles(source), imageStyles(target)], timing));
      if (replacement) {
        animations.push(replacement.animate([imageStyles(source), imageStyles(target)], timing));
        const fade = { ...timing, delay: duration * 0.2, duration: duration * 0.7 };
        animations.push(image.animate([{ opacity: 1 }, { opacity: 0 }], fade));
        animations.push(replacement.animate([{ opacity: 0 }, { opacity: 1 }], fade));
      }
      // On phones the full-width photo must blend into the same photo's native shading.
      if (options.direction === 'return' || window.innerWidth < TOUR_STACK_WIDTH) {
        animations.push(
          overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
            ...timing,
            duration: Math.min(180, duration),
            delay: Math.max(0, duration - 180),
          }),
        );
      }
    } catch {
      settle('cancelled');
      return;
    }
    void Promise.all(animations.map((animation) => animation.finished)).then(
      () => settle('finished'),
      () => settle('cancelled'),
    );
  }, cancel);
  return { finished, cancel };
}
