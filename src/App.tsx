import { useEffect, useState } from 'react';
import TourConstructor from './TourConstructor';
import { SiteIntro } from './components/SiteIntro';
import { ReadyTourPage } from './components/ReadyTourPage';
import { StandardTripPlan } from './components/StandardTripPlan';
import { StandardRequestForm } from './components/StandardRequestForm';
import { SiteNavigation } from './components/SitePages';
import { ContinuousHome } from './components/ContinuousHome';
import type { HomeScene } from './components/ContinuousHome';
import { HOME_PHOTOS } from './content/homePhotos';
import { STANDARD_TOURS } from './content/tours';
import { parseSiteRoute, routeTitle, standardPlanHash } from './domain/siteNavigation';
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
  const { view: camera, choose, ready, back, beforeRouteChange, mapCamera } = useTourCamera(go);
  const introActive = showIntro && route.page === 'home';
  const sceneRoute = route.page === 'home' || route.page === 'tours' || route.page === 'booklet';
  const scene: HomeScene = sceneRoute ? (route.page as HomeScene) : 'tours';
  const tourId =
    route.page === 'tour' ? route.tourId : camera?.direction === 'return' ? camera.tourId : null;
  // Month changes update the URL in place without remounting or scrolling the plan.
  const routeKey = route.page === 'plan' ? standardPlanHash(route.tourId) : JSON.stringify(route);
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
    if (route.page !== 'plan') return;
    // Retire old #dates links and invalid months without adding a Back-button loop.
    const hash = standardPlanHash(route.tourId, route.month);
    if (window.location.hash !== hash) window.history.replaceState(window.history.state, '', hash);
  }, [route]);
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
      case 'plan':
        return (
          <StandardTripPlan
            key={route.tourId}
            tourId={route.tourId}
            month={route.month}
            mapCamera={mapCamera}
            onChangeMonth={(month) => go(standardPlanHash(route.tourId, month))}
            onRequest={() => {
              if (route.month) go(`request/${route.tourId}/${route.month}`);
            }}
          />
        );
      case 'request':
        return (
          <StandardRequestForm
            key={`${route.tourId}/${route.month}`}
            tourId={route.tourId}
            month={route.month}
            onBack={() => go(standardPlanHash(route.tourId, route.month))}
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
              onConfirm={() => go(standardPlanHash(tourId))}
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
