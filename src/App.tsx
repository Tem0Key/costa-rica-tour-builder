import { useEffect, useState } from 'react';
import TourConstructor from './TourConstructor';
import { BookletHome } from './components/BookletHome';
import { SiteIntro } from './components/SiteIntro';
import { ReadyTourPage } from './components/ReadyTourPage';
import { StandardTripPlan } from './components/StandardTripPlan';
import { StandardRequestForm } from './components/StandardRequestForm';
import {
  LandingPage,
  SiteNavigation,
  StandardDatesPage,
  TourSelectionPage,
} from './components/SitePages';
import { INTRO_IMAGES, STANDARD_TOURS } from './content/tours';
import { parseSiteRoute, routeTitle } from './domain/siteNavigation';

const currentRoute = () => parseSiteRoute(window.location.hash);
const go = (hash: string) => {
  window.location.hash = hash;
};

export default function App() {
  const [route, setRoute] = useState(currentRoute);
  const [showIntro, setShowIntro] = useState(() => currentRoute().page === 'home');
  const introActive = showIntro && route.page === 'home';
  const routeKey = JSON.stringify(route);
  const title = routeTitle(route);

  useEffect(() => {
    const update = () => {
      const next = currentRoute();
      setRoute(next);
      if (next.page !== 'home') setShowIntro(false);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
    document.title = title;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [title, routeKey]);

  const content = (() => {
    switch (route.page) {
      case 'home':
        return <LandingPage />;
      case 'booklet':
        return <BookletHome />;
      case 'tours':
        return <TourSelectionPage />;
      case 'tour':
        return (
          <ReadyTourPage
            key={route.tourId}
            tour={STANDARD_TOURS[route.tourId]}
            onBack={() => go('tours')}
            onConfirm={() => go(`dates/${route.tourId}`)}
          />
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
          if (node) node.inert = introActive;
        }}
      >
        {route.page !== 'custom' && <SiteNavigation route={route} />}
        {content}
      </div>
      {introActive && <SiteIntro images={INTRO_IMAGES} onDone={() => setShowIntro(false)} />}
    </>
  );
}
