import { useCallback, useEffect, useRef, useState } from 'react';
import { STANDARD_TOUR_IDS } from '../content/tours';
import type { StandardTourId } from '../content/tours';
import type { SiteRoute } from '../domain/siteNavigation';
import type {
  TourImageSource,
  TourImageTarget,
  TripStyleData,
} from '../integrations/navigation-types';
import { startTourImageTransition } from '../integrations/tourImageTransition';
import { captureVisibleTourPhoto, prepareTourReturn } from '../integrations/tourReturnTarget';

interface CameraView {
  tourId: StandardTourId;
  direction: 'enter' | 'return';
  phase: 'waiting' | 'animating';
}
interface Motion extends CameraView {
  source: TourImageSource;
  token: number;
}

interface Region {
  tourId: StandardTourId;
  stageId: string;
}

export interface MapCamera {
  region: Region | null;
  focus: (region: Region | null) => void;
}

/** Keeps route rendering independent of photo geometry, waiting and cancellation. */
export function useTourCamera(navigate: (hash: string) => void) {
  const [view, setView] = useState<CameraView | null>(null);
  const [region, focus] = useState<Region | null>(null);
  const pending = useRef<Motion | null>(null);
  const sequence = useRef(0);
  const flight = useRef<ReturnType<typeof startTourImageTransition> | null>(null);
  const preparation = useRef<ReturnType<typeof prepareTourReturn> | null>(null);

  const publish = useCallback((motion: Motion | null) => {
    pending.current = motion;
    setView(
      motion ? { tourId: motion.tourId, direction: motion.direction, phase: motion.phase } : null,
    );
  }, []);
  const finish = useCallback(
    (token: number) => {
      if (pending.current?.token !== token) return;
      flight.current = null;
      preparation.current = null;
      publish(null);
    },
    [publish],
  );
  const cancel = useCallback(() => {
    pending.current = null;
    preparation.current?.cancel();
    preparation.current = null;
    flight.current?.cancel();
    flight.current = null;
    publish(null);
  }, [publish]);
  const animate = useCallback(
    (motion: Motion, target: TourImageTarget | null) => {
      if (pending.current?.token !== motion.token || pending.current.phase !== 'waiting') return;
      if (!target) {
        finish(motion.token);
        return;
      }
      publish({ ...motion, phase: 'animating' });
      const animation = startTourImageTransition(motion.source, target, {
        duration: 1400,
        direction: motion.direction,
      });
      flight.current = animation;
      void animation.finished.then(() => finish(motion.token));
    },
    [finish, publish],
  );

  const choose = useCallback(
    (tour: TripStyleData, source?: TourImageSource) => {
      if (pending.current) return;
      if (tour.kind === 'booklet') {
        navigate('booklet');
        return;
      }
      if (tour.kind === 'custom') {
        navigate('custom');
        return;
      }
      if (!STANDARD_TOUR_IDS.includes(tour.id as StandardTourId)) return;
      const tourId = tour.id as StandardTourId;
      if (source)
        publish({
          tourId,
          source,
          token: ++sequence.current,
          direction: 'enter',
          phase: 'waiting',
        });
      navigate(`tour/${tourId}`);
    },
    [navigate, publish],
  );
  const ready = useCallback(
    (target: TourImageTarget | null) => {
      const motion = pending.current;
      if (motion?.direction === 'enter') animate(motion, target);
    },
    [animate],
  );
  const back = useCallback(
    (tourId: StandardTourId, changeRoute = true) => {
      if (pending.current) return;
      const source = captureVisibleTourPhoto();
      if (source)
        publish({
          tourId,
          source,
          token: ++sequence.current,
          direction: 'return',
          phase: 'waiting',
        });
      if (changeRoute) navigate('tours');
    },
    [navigate, publish],
  );

  const beforeRouteChange = useCallback(
    (next: SiteRoute) => {
      // Keep the framing when only the month changes. A new tour opens in overview.
      focus((current) =>
        next.page === 'plan' && current?.tourId === next.tourId ? current : null,
      );
      const motion = pending.current;
      if (motion) {
        const expected =
          motion.direction === 'enter'
            ? next.page === 'tour' && next.tourId === motion.tourId
            : next.page === 'tours';
        if (!expected) cancel();
        return;
      }
      if (next.page === 'tours') {
        const node = document.querySelector<HTMLElement & { tour?: { id?: string } }>('tour-page');
        const id = node?.tour?.id;
        if (STANDARD_TOUR_IDS.includes(id as StandardTourId)) back(id as StandardTourId, false);
      }
    },
    [back, cancel],
  );

  useEffect(() => {
    const motion = pending.current;
    if (!motion || view?.direction !== 'return' || view.phase !== 'waiting') return;
    const task = prepareTourReturn(motion.tourId);
    preparation.current = task;
    void task.target.then((target) => animate(motion, target));
    return task.cancel;
  }, [view, animate]);
  useEffect(() => {
    const resize = () => {
      if (pending.current) cancel();
    };
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      pending.current = null;
      preparation.current?.cancel();
      flight.current?.cancel();
    };
  }, [cancel]);

  return { view, choose, ready, back, beforeRouteChange, mapCamera: { region, focus } };
}
