import { useEffect, useRef } from 'react';
import type { MutableRefObject, RefObject } from 'react';
import { computeFrame, DEFAULT_ANIMATION } from '../map/animation';
import type { RouteGeometry } from '../map/routeGeometry';

interface AnimationOptions {
  geometry: RouteGeometry;
  playing: boolean;
  containerRef: RefObject<HTMLElement>;
  islandRef?: RefObject<HTMLDivElement>;
  pathRef: RefObject<SVGPathElement>;
  travellerRef?: RefObject<SVGGElement>;
  pinRefs?: MutableRefObject<(SVGCircleElement | null)[]>;
  /** A normalized reveal mask on the standard tour, restarted only by explicit replay. */
  replay?: number;
  onActiveStopChange?: (placeId: string | null, visitIndex: number) => void;
}

export function useRouteAnimation({
  geometry,
  playing,
  containerRef,
  islandRef,
  pathRef,
  travellerRef,
  pinRefs,
  replay,
  onActiveStopChange,
}: AnimationOptions): void {
  const callbackRef = useRef(onActiveStopChange);
  useEffect(() => {
    callbackRef.current = onActiveStopChange;
  }, [onActiveStopChange]);

  useEffect(() => {
    const container = containerRef.current;
    const island = islandRef?.current;
    const path = pathRef.current;
    const traveller = travellerRef?.current;
    if (!container || !path) return;
    const once = replay !== undefined;
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let frameId: number | null = null;
    let elapsedMs = 0;
    let lastTimestamp: number | null = null;
    let inView = true;
    let lastActiveStop: number | null = null;
    let disposed = false;
    const length = once ? geometry.lengthPx : geometry.lengthPx ? path.getTotalLength() : 0;
    if (!once) path.style.strokeDasharray = `${length + 20} ${length + 20}`;
    let finished = false;

    const draw = (staticFrame: boolean) => {
      if (once) {
        const progress = staticFrame ? 1 : Math.min(1, elapsedMs / 2000);
        path.style.strokeDashoffset = String(1 - progress);
        path.dataset.progress = progress.toFixed(4);
        finished = progress === 1;
        if (finished) container.dataset.animationState = media?.matches ? 'reduced' : 'finished';
        return;
      }
      if (!island || !traveller || !pinRefs) return;
      const frame = computeFrame(elapsedMs, DEFAULT_ANIMATION, geometry.stopFractions, staticFrame);
      path.style.strokeDashoffset = String((length + 20) * (1 - frame.progress * frame.fade));
      path.dataset.progress = frame.progress.toFixed(4);
      if (length) {
        const point = path.getPointAtLength(length * frame.progress);
        traveller.setAttribute('transform', `translate(${point.x},${point.y})`);
      }
      traveller.style.opacity = frame.travellerVisible && length ? String(frame.fade) : '0';
      island.style.transform = `translateY(${frame.bobY.toFixed(2)}px)`;
      pinRefs.current.forEach((pin, index) => {
        pin?.setAttribute('r', String(frame.pinRadii[index] ?? 0));
      });
      if (playing && lastActiveStop !== frame.activeStop) {
        lastActiveStop = frame.activeStop;
        callbackRef.current?.(
          frame.activeStop < 0 ? null : geometry.stopOrder[frame.activeStop],
          frame.activeStop,
        );
      }
    };
    const cancel = () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = null;
      lastTimestamp = null;
    };
    const tick = (now: number) => {
      frameId = null;
      if (disposed) return;
      if (lastTimestamp !== null) elapsedMs += Math.max(0, now - lastTimestamp);
      lastTimestamp = now;
      draw(false);
      if (!finished) frameId = window.requestAnimationFrame(tick);
    };
    const reconcile = () => {
      cancel();
      if (disposed || finished) return;
      const shouldAnimate = playing && !media?.matches && inView && !document.hidden && length > 0;
      if (shouldAnimate) {
        container.dataset.animationState = 'running';
        draw(false);
        frameId = window.requestAnimationFrame(tick);
      } else {
        container.dataset.animationState = media?.matches
          ? 'reduced'
          : playing
            ? 'hidden'
            : 'paused';
        if (!playing || media?.matches || !length) draw(true);
      }
    };
    const visibilityChanged = () => reconcile();
    const motionChanged = () => {
      lastActiveStop = null;
      reconcile();
    };
    document.addEventListener('visibilitychange', visibilityChanged);
    media?.addEventListener('change', motionChanged);
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              const visible = entries.some((entry) => entry.isIntersecting);
              if (visible !== inView) {
                inView = visible;
                reconcile();
              }
            },
            { threshold: 0.01 },
          );
    observer?.observe(container);
    reconcile();
    return () => {
      disposed = true;
      cancel();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', visibilityChanged);
      media?.removeEventListener('change', motionChanged);
      if (island) island.style.transform = '';
    };
  }, [geometry, playing, containerRef, islandRef, pathRef, travellerRef, pinRefs, replay]);
}
