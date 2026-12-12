import { useEffect, useRef, useState } from 'react';
import TourConstructor from './TourConstructor';
import { SiteIntro } from './components/SiteIntro';
import { ReadyTourPage } from './components/ReadyTourPage';
import { StandardTripPlan } from './components/StandardTripPlan';
import { StandardRequestForm } from './components/StandardRequestForm';
import { SiteNavigation, StandardDatesPage } from './components/SitePages';
import { ContinuousHome } from './components/ContinuousHome';
import type { HomeScene } from './components/ContinuousHome';
import { INTRO_IMAGES, STANDARD_TOUR_IDS, STANDARD_TOURS } from './content/tours';
import type { StandardTourId } from './content/tours';
import { parseSiteRoute, routeTitle } from './domain/siteNavigation';
import type {
  TourImageSource,
  TourImageTarget,
  TripStyleData,
} from './integrations/navigation-types';
import { startTourImageTransition } from './integrations/tourImageTransition';

const currentRoute = () => parseSiteRoute(window.location.hash);
const go = (hash: string) => {
  window.location.hash = hash;
};
interface CameraEntry {
  tourId: StandardTourId;
  source: TourImageSource;
  token: number;
  phase: 'waiting' | 'animating';
}

export default function App() {
  const [route, setRoute] = useState(currentRoute);
  const [showIntro, setShowIntro] = useState(() => currentRoute().page === 'home');
  const [bookReading, setBookReading] = useState(false);
  const [entry, setEntry] = useState<CameraEntry | null>(null);
  const entryRef = useRef<CameraEntry | null>(null);
  const flight = useRef<ReturnType<typeof startTourImageTransition> | null>(null);
  const sequence = useRef(0);
  const introActive = showIntro && route.page === 'home';
  const sceneRoute = route.page === 'home' || route.page === 'tours' || route.page === 'booklet';
  const scene: HomeScene = sceneRoute ? (route.page as HomeScene) : 'tours';
  const camera = entry && route.page === 'tour' && route.tourId === entry.tourId ? entry : null;
  const routeKey = JSON.stringify(route);
  const title = routeTitle(route);

  useEffect(() => {
    const update = () => {
      const next = currentRoute();
      if (entryRef.current && (next.page !== 'tour' || next.tourId !== entryRef.current.tourId)) {
        entryRef.current = null;
        flight.current?.cancel();
        flight.current = null;
        setEntry(null);
      }
      setRoute(next);
      if (next.page !== 'home') setShowIntro(false);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(
    () => () => {
      entryRef.current = null;
      flight.current?.cancel();
    },
    [],
  );
  useEffect(() => {
    document.title = title;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [title, routeKey]);

  function chooseTour(tour: TripStyleData, source?: TourImageSource) {
    if (entryRef.current) return;
    if (tour.kind === 'booklet') {
      go('booklet');
      return;
    }
    if (tour.kind === 'custom') {
      go('custom');
      return;
    }
    if (!STANDARD_TOUR_IDS.includes(tour.id as StandardTourId)) return;
    const tourId = tour.id as StandardTourId;
    if (source) {
      const pending: CameraEntry = { tourId, source, token: ++sequence.current, phase: 'waiting' };
      entryRef.current = pending;
      setEntry(pending);
    }
    go(`tour/${tourId}`);
  }

  function tourReady(target: TourImageTarget | null) {
    const pending = entryRef.current;
    if (!pending || pending.phase !== 'waiting') return;
    const finish = () => {
      if (entryRef.current?.token !== pending.token) return;
      entryRef.current = null;
      flight.current = null;
      setEntry(null);
    };
    if (!target) {
      finish();
      return;
    }
    const running = { ...pending, phase: 'animating' as const };
    entryRef.current = running;
    setEntry(running);
    const animation = startTourImageTransition(pending.source, target, { duration: 1400 });
    flight.current = animation;
    void animation.finished.then(finish);
  }

  const content = (() => {
    switch (route.page) {
      case 'home':
      case 'booklet':
      case 'tours':
        return null;
      case 'tour':
        return (
          <div
            className={`tour-route${camera ? ` is-camera-${camera.phase}` : ''}`}
            data-camera-phase={camera?.phase ?? 'settled'}
            ref={(node) => {
              if (node) node.inert = Boolean(camera);
            }}
          >
            <ReadyTourPage
              key={route.tourId}
              tour={STANDARD_TOURS[route.tourId]}
              cameraEntry={Boolean(camera)}
              onReady={tourReady}
              onBack={() => go('tours')}
              onConfirm={() => go(`dates/${route.tourId}`)}
            />
          </div>
        );
      case 'dates':
        return <StandardDatesPage tourId={route.tourId} />;
      case 'plan':
        return (
          <StandardTripPlan
            key={`${route.tourId}/${route.month}`}
            tourId={route.tourId}
            month={route.month}
            onChangeMonth={() => go(`dates/${route.tourId}`)}
            onRequest={() => go(`request/${route.tourId}/${route.month}`)}
          />
        );
      case 'request':
        return (
          <StandardRequestForm
            key={`${route.tourId}/${route.month}`}
            tourId={route.tourId}
            month={route.month}
            onBack={() => go(`plan/${route.tourId}/${route.month}`)}
          />
        );
      case 'custom':
        return <TourConstructor onHome={() => go('home')} onBrowseTours={() => go('tours')} />;
    }
  })();

  return (
    <>
      <div
        className="journey-shell"
        aria-hidden={introActive || undefined}
        ref={(node) => {
          if (node) node.inert = introActive || Boolean(camera);
        }}
      >
        {route.page !== 'custom' && (
          <SiteNavigation route={route} hidden={bookReading && sceneRoute && scene === 'booklet'} />
        )}
        {(sceneRoute || route.page === 'tour') && (
          <ContinuousHome
            scene={scene}
            active={sceneRoute || camera?.phase === 'waiting'}
            introActive={introActive}
            inputBlocked={Boolean(camera)}
            onNavigate={go}
            onChoose={chooseTour}
            onBookReadingChange={setBookReading}
          />
        )}
        {content}
      </div>
      {introActive && <SiteIntro images={INTRO_IMAGES} onDone={() => setShowIntro(false)} />}
    </>
  );
}
