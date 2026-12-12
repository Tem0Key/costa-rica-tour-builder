import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LandingPage, TourSelectionPage } from './SitePages';
import { BookletHome } from './BookletHome';
import { LANDING_PHOTO } from '../content/tours';
import type {
  TripStyleData,
  TourImageSource,
  TripStylesElement,
} from '../integrations/navigation-types';
import { alignTourCards, CARD_CHANGE_MS } from '../integrations/tourSelection';
import '../styles/continuous-home.css';

export type HomeScene = 'home' | 'tours' | 'booklet';
const SCENE_MS = 1400;

interface ContinuousHomeProps {
  scene: HomeScene;
  active: boolean;
  introActive: boolean;
  inputBlocked?: boolean;
  restoring?: boolean;
  onNavigate: (scene: HomeScene) => void;
  onChoose: (tour: TripStyleData, source?: TourImageSource) => void;
  onBookReadingChange: (reading: boolean) => void;
}

export function ContinuousHome({
  scene,
  active,
  introActive,
  inputBlocked = false,
  restoring = false,
  onNavigate,
  onChoose,
  onBookReadingChange,
}: ContinuousHomeProps) {
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef(scene);
  const previousActive = useRef(active);
  const [moving, setMoving] = useState(false);
  const [reading, setReading] = useState(false);
  const reduce =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    onBookReadingChange(reading);
  }, [reading, onBookReadingChange]);

  useLayoutEffect(() => {
    const changed = previous.current !== scene || (active && !previousActive.current);
    previous.current = scene;
    previousActive.current = active;
    setMoving(changed && !reduce);
    if (!active || introActive || inputBlocked) return;
    let frame: number | undefined;
    const focus = () => {
      setMoving(false);
      frame = requestAnimationFrame(() => {
        const panel = root.current?.querySelector<HTMLElement>(`[data-scene-panel="${scene}"]`);
        const host = panel?.querySelector(scene === 'booklet' ? 'cr-booklet' : 'trip-styles');
        const target =
          host?.shadowRoot?.querySelector<HTMLElement>(
            scene === 'booklet' ? '.stage' : '.card[tabindex="0"]',
          ) ?? panel?.querySelector<HTMLElement>('a,button');
        if (target && !panel?.hasAttribute('inert')) target.focus({ preventScroll: true });
      });
    };
    const timer = window.setTimeout(focus, changed && !reduce ? SCENE_MS : 0);
    return () => {
      window.clearTimeout(timer);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [scene, active, introActive, inputBlocked, reduce]);

  useEffect(() => {
    if (!active || introActive || inputBlocked || moving || scene === 'booklet') return;
    const step = (direction: number, stayInPanel = false) => {
      if (scene === 'home') {
        if (direction > 0 && !stayInPanel) onNavigate('tours');
        return;
      }
      const node = root.current?.querySelector<TripStylesElement>('trip-styles');
      if (!node?.tours.length) return;
      const last = node.tours.length - 1;
      const next = node.active < 0 ? (direction > 0 ? 0 : last) : node.active + direction;
      if (next < 0 || next > last) {
        if (!stayInPanel) onNavigate(next < 0 ? 'home' : 'booklet');
        return;
      }
      node.active = next;
      alignTourCards(node, true);
      if (document.activeElement === node) {
        node.shadowRoot?.querySelector<HTMLElement>('.card.on')?.focus({ preventScroll: true });
      }
    };

    // A trackpad's inertial tail must not advance to another card or into the book.
    let total = 0;
    let lastWheel = -Infinity;
    let lastStep: number | undefined;
    const onWheel = (event: WheelEvent) => {
      if (event.defaultPrevented || event.ctrlKey) return;
      const lateral = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (lateral && scene !== 'tours') return;
      const delta =
        (lateral ? event.deltaX : event.deltaY) *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
      if (!delta) return;
      if (event.cancelable) event.preventDefault();
      const now = performance.now();
      if (now - lastWheel > 300 || Math.sign(delta) !== Math.sign(total)) {
        total = 0;
        lastStep = undefined;
      }
      lastWheel = now;
      // Sustained wheel turns can keep browsing, but only a fresh gesture leaves the panel.
      if (lastStep !== undefined && (now - lastStep < CARD_CHANGE_MS || Math.abs(delta) < 40))
        return;
      total += delta;
      if (Math.abs(total) >= 40) {
        step(Math.sign(total), lateral || lastStep !== undefined);
        lastStep = now;
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.composedPath()[0];
      if (target instanceof Element && target.closest('a,button,input,textarea,select')) return;
      const forward = ['ArrowDown', 'PageDown', ' '].includes(event.key);
      if (!forward && !['ArrowUp', 'PageUp'].includes(event.key)) return;
      if (event.repeat) return;
      event.preventDefault();
      step(forward ? 1 : -1);
    };
    let touchStart: Touch | undefined;
    const startTouch = (event: TouchEvent) => {
      touchStart = event.touches.length === 1 ? event.touches[0] : undefined;
    };
    const moveTouch = (event: TouchEvent) => {
      if (!touchStart || event.defaultPrevented) return;
      if (event.touches.length !== 1) {
        touchStart = undefined;
        return;
      }
      const dy = touchStart.clientY - event.touches[0].clientY;
      const dx = Math.abs(touchStart.clientX - event.touches[0].clientX);
      if (dx > 10 && dx > Math.abs(dy)) {
        touchStart = undefined;
        return;
      }
      if (Math.abs(dy) < 8 || Math.abs(dy) <= dx * 1.2) return;
      if (event.cancelable) event.preventDefault();
      if (Math.abs(dy) >= 42) {
        touchStart = undefined;
        step(Math.sign(dy));
      }
    };
    const endTouch = () => {
      touchStart = undefined;
    };
    document.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('keydown', onKey);
    document.addEventListener('touchstart', startTouch, { passive: true });
    document.addEventListener('touchmove', moveTouch, { passive: false });
    document.addEventListener('touchend', endTouch);
    document.addEventListener('touchcancel', endTouch);
    return () => {
      document.removeEventListener('wheel', onWheel);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('touchstart', startTouch);
      document.removeEventListener('touchmove', moveTouch);
      document.removeEventListener('touchend', endTouch);
      document.removeEventListener('touchcancel', endTouch);
    };
  }, [active, introActive, inputBlocked, moving, scene, onNavigate]);

  const inert = (name: HomeScene) => !active || inputBlocked || moving || scene !== name;
  return (
    <div
      ref={root}
      className="continuous-home"
      data-scene={scene}
      data-active={active}
      data-moving={moving}
      data-restoring={restoring}
    >
      <img className="continuous-home__photo" src={LANDING_PHOTO.image} alt={LANDING_PHOTO.alt} />
      <div className="journey-landing-shade continuous-home__shade" />
      <div className="continuous-home__light" />
      <div
        className="continuous-home__hero"
        data-scene-panel="home"
        aria-hidden={inert('home')}
        ref={(node) => {
          if (node) node.inert = inert('home');
        }}
      >
        <LandingPage embedded />
      </div>
      <div
        className="continuous-home__tours"
        data-scene-panel="tours"
        aria-hidden={inert('tours')}
        ref={(node) => {
          if (node) node.inert = inert('tours');
        }}
      >
        <TourSelectionPage embedded onChoose={onChoose} />
      </div>
      <div
        className="continuous-home__booklet"
        data-scene-panel="booklet"
        aria-hidden={inert('booklet')}
        ref={(node) => {
          if (node) node.inert = inert('booklet');
        }}
      >
        {!introActive && (
          <BookletHome
            active={active && scene === 'booklet'}
            embedded
            onReadingChange={setReading}
          />
        )}
      </div>
      <a
        className="journey-photo-credit continuous-home__credit"
        href={LANDING_PHOTO.sourceUrl}
        target="_blank"
        rel="noreferrer"
        tabIndex={scene === 'home' ? 0 : -1}
        aria-hidden={scene !== 'home'}
      >
        Фото: {LANDING_PHOTO.credit}
      </a>
    </div>
  );
}
