import { useEffect, useState } from 'react';
import TourConstructor from './TourConstructor';
import { SiteIntro } from './components/SiteIntro';
import { ReadyTourPage } from './components/ReadyTourPage';
import { StandardTripPlan } from './components/StandardTripPlan';
import { StandardRequestForm } from './components/StandardRequestForm';
import { SiteNavigation, StandardDatesPage } from './components/SitePages';
import { ContinuousHome } from './components/ContinuousHome';
import type { HomeScene } from './components/ContinuousHome';
import { HOME_PHOTOS } from './content/homePhotos';
import { STANDARD_TOURS } from './content/tours';
import { parseSiteRoute, routeTitle } from './domain/siteNavigation';
import { useTourCamera } from './hooks/useTourCamera';
import { usePageTheme } from './hooks/usePageTheme';

const currentRoute = () => parseSiteRoute(window.location.hash);
const go = (hash: string) => {
  window.location.hash = hash;
};

export default function App() {
  const [route, setRoute] = useState(currentRoute);
  const [showIntro, setShowIntro] = useState(() => currentRoute().page === 'home');
  const [bookReading, setBookReading] = useState(false);
  const { view: camera, choose, ready, back, beforeRouteChange } = useTourCamera(go);
  const introActive = showIntro && route.page === 'home';
  const sceneRoute = route.page === 'home' || route.page === 'tours' || route.page === 'booklet';
  const scene: HomeScene = sceneRoute ? (route.page as HomeScene) : 'tours';
  const tourId =
    route.page === 'tour' ? route.tourId : camera?.direction === 'return' ? camera.tourId : null;
  const routeKey = JSON.stringify(route);
  const title = routeTitle(route);
  // The constructor changes its surface without changing the URL.
  usePageTheme(route.page === 'custom' ? null : route.page, introActive, bookReading);

  useEffect(() => {
    const update = () => {
      const next = currentRoute();
      beforeRouteChange(next);
      setRoute(next);
      if (next.page !== 'home') setShowIntro(false);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, [beforeRouteChange]);
  useEffect(() => {
    document.title = title;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [title, routeKey]);

  const content = (() => {
    switch (route.page) {
      case 'home':
      case 'booklet':
      case 'tours':
      case 'tour':
        return null;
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
          <SiteNavigation
            route={route}
            hidden={bookReading && sceneRoute && scene === 'booklet'}
            onAllTours={route.page === 'tour' ? () => back(route.tourId) : undefined}
          />
        )}
        {(sceneRoute || route.page === 'tour' || camera?.direction === 'return') && (
          <ContinuousHome
            scene={scene}
            active={sceneRoute || camera?.phase === 'waiting'}
            restoring={camera?.direction === 'return'}
            introActive={introActive}
            inputBlocked={Boolean(camera)}
            onNavigate={go}
            onChoose={choose}
            onBookReadingChange={setBookReading}
          />
        )}
        {tourId && (
          <div
            className={`tour-route${camera ? ` is-camera-${camera.direction}-${camera.phase}` : ''}`}
            data-camera-direction={camera?.direction ?? 'none'}
            data-camera-phase={camera?.phase ?? 'settled'}
            ref={(node) => {
              if (node) node.inert = Boolean(camera);
            }}
          >
            <ReadyTourPage
              key={tourId}
              tour={STANDARD_TOURS[tourId]}
              cameraEntry={camera?.direction === 'enter'}
              returning={camera?.direction === 'return'}
              onReady={ready}
              onBack={() => back(tourId)}
              onConfirm={() => go(`dates/${tourId}`)}
            />
          </div>
        )}
        {content}
      </div>
      {introActive && (
        <SiteIntro
          images={HOME_PHOTOS.strips}
          preload={HOME_PHOTOS}
          onDone={() => setShowIntro(false)}
        />
      )}
    </>
  );
}
