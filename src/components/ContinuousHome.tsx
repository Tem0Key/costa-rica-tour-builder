import { useEffect, useRef, useState } from 'react';
import { LandingPage, TourSelectionPage } from './SitePages';
import { BookletHome } from './BookletHome';
import { LANDING_PHOTO } from '../content/tours';
import type {
  TripStyleData,
  TourImageSource,
  TripStylesElement,
} from '../integrations/navigation-types';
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
  const wheel = useRef({ value: 0, time: 0 });
  const [moving, setMoving] = useState(false);
  const [reading, setReading] = useState(false);
  const reduce =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    onBookReadingChange(reading);
  }, [reading, onBookReadingChange]);

  useEffect(() => {
    const changed = previous.current !== scene || (active && !previousActive.current);
    previous.current = scene;
    previousActive.current = active;
    wheel.current = { value: 0, time: 0 };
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
    const panel = () => root.current?.querySelector<HTMLElement>('.continuous-home__tours');
    const atPanelEnd = () => {
      const current = panel();
      return !!current && current.scrollTop + current.clientHeight >= current.scrollHeight - 2;
    };
    const widgetIn = (event: Event) =>
      event
        .composedPath()
        .find(
          (target): target is TripStylesElement =>
            target instanceof HTMLElement && target.matches('trip-styles'),
        );
    const lastCard = (widget: TripStylesElement) =>
      widget.tours.length > 0 && widget.active === widget.tours.length - 1;
    let lastWheel: number | undefined;
    let continueGesture = false;
    const navigate = (direction: number) => {
      if (scene === 'home' && direction > 0) onNavigate('tours');
      if (scene === 'tours' && direction < 0) onNavigate('home');
      if (scene === 'tours' && direction > 0) onNavigate('booklet');
    };
    const onWheel = (event: WheelEvent) => {
      const now = performance.now();
      const fresh = lastWheel === undefined || now - lastWheel > 350;
      lastWheel = now;
      const widget = widgetIn(event);
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ) {
        continueGesture = false;
        return;
      }
      if (scene === 'tours') {
        if (event.deltaY > 0) {
          const canContinue = atPanelEnd() && (!widget || lastCard(widget));
          if (fresh) continueGesture = canContinue;
          if (!canContinue || !continueGesture) return;
        } else if (widget || (panel()?.scrollTop ?? 0) > 1) return;
      }
      const delta =
        event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
      if (now - wheel.current.time > 350 || Math.sign(delta) !== Math.sign(wheel.current.value))
        wheel.current.value = 0;
      wheel.current.value += delta;
      wheel.current.time = now;
      event.preventDefault();
      if (Math.abs(wheel.current.value) >= 48) navigate(Math.sign(wheel.current.value));
    };
    const onKey = (event: KeyboardEvent) => {
      if (
        scene !== 'home' ||
        event.defaultPrevented ||
        !['ArrowDown', 'PageDown', ' '].includes(event.key)
      )
        return;
      if (event.target instanceof Element && event.target.closest('a,button,input,textarea,select'))
        return;
      event.preventDefault();
      onNavigate('tours');
    };
    let touchStart: { x: number; y: number; atEnd: boolean } | null = null;
    const startTouch = (event: TouchEvent) => {
      touchStart =
        event.touches.length === 1
          ? {
              x: event.touches[0].clientX,
              y: event.touches[0].clientY,
              atEnd: scene === 'home' || atPanelEnd(),
            }
          : null;
    };
    const moveTouch = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        touchStart = null;
        return;
      }
      if (!touchStart?.atEnd || event.defaultPrevented) return;
      const dy = touchStart.y - event.touches[0].clientY;
      const dx = Math.abs(touchStart.x - event.touches[0].clientX);
      if (dy > 8 && dy > dx && event.cancelable) event.preventDefault();
      if (dy >= 48 && dy > dx * 1.2) {
        touchStart = null;
        onNavigate(scene === 'home' ? 'tours' : 'booklet');
      }
    };
    const endTouch = () => {
      touchStart = null;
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
      <div className="continuous-home__dark" />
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
        <BookletHome active={active && scene === 'booklet'} embedded onReadingChange={setReading} />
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
