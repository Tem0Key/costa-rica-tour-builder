import { useEffect, useRef, useState } from 'react';
import type {
  ReadyTourElement,
  TourConfirmDetail,
  TourPageData,
  TourImageTarget,
} from '../integrations/navigation-types';
import '../styles/navigation-widgets.css';
import { applyNavigationPresentation } from '../integrations/navigation-presentation';
import {
  holdFirstTourHero,
  snapshotTourImage,
  TOUR_STACK_WIDTH,
} from '../integrations/tourImageTransition';

export interface ReadyTourPageProps {
  tour: TourPageData;
  onConfirm: () => void;
  onBack: () => void;
  cameraEntry?: boolean;
  returning?: boolean;
  onReady?: (target: TourImageTarget | null) => void;
}

const CAMERA_PRESENTATION = `
.sec .tx, .sec .cap { transition: opacity .45s ease, transform .65s ease; }
:host([data-camera-return]) .tx { opacity: 0; transform: translateX(32px); }
:host([data-camera-return]) .cap,
:host([data-camera-return]) .cta > :not(.bg) { opacity: 0 !important; }
.sec:first-of-type .tx { transition: opacity .65s ease, transform .85s cubic-bezier(.22,.75,.2,1); }
.sec:first-of-type .cap { transition: opacity .45s ease; }
:host([data-camera-entry]) .sec:first-of-type,
:host([data-camera-layout-hold]) .sec:first-of-type { visibility: visible !important; }
:host([data-camera-entry]) .sec:first-of-type .ph,
:host([data-camera-entry]) .sec:first-of-type .ph img,
:host([data-camera-layout-hold]) .sec:first-of-type .ph,
:host([data-camera-layout-hold]) .sec:first-of-type .ph img,
:host([data-camera-layout-hold]) .sec:first-of-type .tx > * { transform: none !important; opacity: 1 !important; }
:host([data-camera-entry]) .sec:first-of-type .tx { opacity: 0; transform: translateX(32px); }
:host([data-camera-entry]) .sec:first-of-type .cap { opacity: 0; }
:host([data-camera-layout-hold]) .narrow .sec:not(:first-of-type) { visibility: hidden !important; }
:host([data-camera-entry]) .narrow .sec:first-of-type .tx { transform: translateY(12px); }
@media (prefers-reduced-motion: reduce) { .sec .tx, .sec .cap { transition: none; } }
`;

function awaitHero(node: ReadyTourElement, done: (target: TourImageTarget | null) => void) {
  const frame = node.shadowRoot?.querySelector<HTMLElement>('.sec .ph');
  const image = frame?.querySelector<HTMLImageElement>('img');
  if (!frame || !image) {
    done(null);
    return () => {};
  }
  let complete = false;
  let animationFrame = 0;
  let observer: ResizeObserver | undefined;
  const finish = (target: TourImageTarget | null) => {
    if (complete) return;
    complete = true;
    clearTimeout(timeout);
    cancelAnimationFrame(animationFrame);
    observer?.disconnect();
    image.removeEventListener('load', probe);
    image.removeEventListener('error', fail);
    done(target);
  };
  const probe = () => {
    const target = snapshotTourImage(frame, image);
    if (target) finish(target);
  };
  const fail = () => finish(null);
  const timeout = window.setTimeout(fail, 5000);
  image.addEventListener('load', probe);
  image.addEventListener('error', fail);
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(probe);
    observer.observe(frame);
  }
  animationFrame = requestAnimationFrame(probe);
  return () => {
    complete = true;
    clearTimeout(timeout);
    cancelAnimationFrame(animationFrame);
    observer?.disconnect();
    image.removeEventListener('load', probe);
    image.removeEventListener('error', fail);
  };
}

function copyTour(tour: TourPageData): TourPageData {
  return {
    ...tour,
    hero: {
      ...tour.hero,
      text: [...tour.hero.text],
      facts: tour.hero.facts?.map((fact) => ({ ...fact })),
    },
    sections: tour.sections.map((section) => ({
      ...section,
      facts: section.facts?.map((fact) => ({ ...fact })),
    })),
    cta: { ...tour.cta },
  };
}

export function ReadyTourPage({
  tour,
  onConfirm,
  onBack,
  cameraEntry = false,
  returning = false,
  onReady,
}: ReadyTourPageProps) {
  const mount = useRef<HTMLDivElement>(null);
  const element = useRef<ReadyTourElement | null>(null);
  const applied = useRef<string | null>(null);
  const dataKey = JSON.stringify(tour);
  const content = useRef({ tour, key: dataKey });
  const callbacks = useRef({ onConfirm, onBack, onReady });
  const cameraMode = useRef(cameraEntry);
  const returnMode = useRef(returning);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    callbacks.current = { onConfirm, onBack, onReady };
  }, [onConfirm, onBack, onReady]);

  useEffect(() => {
    cameraMode.current = cameraEntry;
    element.current?.toggleAttribute('data-camera-entry', cameraEntry);
  }, [cameraEntry]);

  useEffect(() => {
    returnMode.current = returning;
    element.current?.toggleAttribute('data-camera-return', returning);
  }, [returning]);

  useEffect(() => {
    if (!cameraEntry && !returning) return;
    // The supplied runtime listens on window, outside the inert subtree.
    const guard = (event: KeyboardEvent) => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' '].includes(event.key))
        event.preventDefault();
    };
    window.addEventListener('keydown', guard, true);
    return () => window.removeEventListener('keydown', guard, true);
  }, [cameraEntry, returning]);

  useEffect(() => {
    content.current = { tour, key: dataKey };
    if (element.current && applied.current !== dataKey) {
      element.current.tour = copyTour(tour);
      applied.current = dataKey;
    }
  }, [tour, dataKey]);

  useEffect(() => {
    const container = mount.current;
    if (!container) return;
    let active = true;
    let node: ReadyTourElement | null = null;
    let stopAwaitingHero: (() => void) | undefined;
    let releaseHero: (() => void) | undefined;
    const confirm = (event: Event) => {
      const detail = (event as CustomEvent<TourConfirmDetail>).detail;
      if (detail?.id === content.current.tour.id) callbacks.current.onConfirm();
    };
    const back = (event: Event) => {
      const detail = (event as CustomEvent<{ id: string }>).detail;
      if (detail?.id === content.current.tour.id) callbacks.current.onBack();
    };
    const timer = window.setTimeout(() => {
      if (active && !node) setStatus('unavailable');
      if (active && !node) callbacks.current.onReady?.(null);
    }, 5000);

    void customElements.whenDefined('tour-page').then(() => {
      if (!active || !container.isConnected) return;
      try {
        node = document.createElement('tour-page') as ReadyTourElement;
        node.setAttribute('no-fonts', '');
        node.setAttribute('aria-label', content.current.tour.label);
        applyNavigationPresentation(node);
        const style = document.createElement('style');
        style.dataset.cameraPresentation = '';
        style.textContent = CAMERA_PRESENTATION;
        node.shadowRoot?.append(style);
        node.toggleAttribute('data-camera-return', returnMode.current);
        // Match tour-page's stacked layout even on direct links or if the camera was cancelled.
        // Only a positive start suppresses the widget's separate slide-in from the left.
        const skipSlideIn =
          cameraMode.current || (container.clientWidth || window.innerWidth) < TOUR_STACK_WIDTH;
        if (skipSlideIn) node.setAttribute('start', '1');
        node.toggleAttribute('data-camera-entry', cameraMode.current);
        node.tour = copyTour(content.current.tour);
        applied.current = content.current.key;
        node.addEventListener('confirm', confirm);
        node.addEventListener('back', back);
        container.append(node);
        if (skipSlideIn) {
          node.go(0);
          releaseHero = holdFirstTourHero(node);
        }
        element.current = node;
        if (callbacks.current.onReady) {
          stopAwaitingHero = awaitHero(node, (target) => {
            if (active) callbacks.current.onReady?.(target);
          });
        }
        window.clearTimeout(timer);
        setStatus('ready');
      } catch {
        releaseHero?.();
        stopAwaitingHero?.();
        node?.remove();
        node = null;
        setStatus('unavailable');
        callbacks.current.onReady?.(null);
      }
    });

    return () => {
      active = false;
      window.clearTimeout(timer);
      stopAwaitingHero?.();
      releaseHero?.();
      node?.removeEventListener('confirm', confirm);
      node?.removeEventListener('back', back);
      node?.remove();
      element.current = null;
      applied.current = null;
    };
  }, []);

  return (
    <main className="ready-tour-widget" data-state={status} aria-label={tour.label}>
      <div className="ready-tour-mount" ref={mount} />
      {status !== 'ready' && (
        <p className="navigation-widget-status" role="status">
          {status === 'loading'
            ? 'Открываем поездку…'
            : 'Поездка пока недоступна. Обновите страницу.'}
        </p>
      )}
    </main>
  );
}
