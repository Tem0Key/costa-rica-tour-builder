import { useEffect, useState } from 'react';
import TourConstructor from './TourConstructor';
import { BookletHome } from './components/BookletHome';

function currentPage(): 'booklet' | 'custom' {
  const constructorAnchors = [
    '#custom',
    '#constructor',
    '#trip-panel',
    '#trip-compass',
    '#interest-planet',
    '#planning-status',
    '#organizer-intro-title',
  ];
  return constructorAnchors.includes(window.location.hash) ? 'custom' : 'booklet';
}

export default function App() {
  const [page, setPage] = useState(currentPage);

  useEffect(() => {
    const update = () => setPage(currentPage());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
    document.title =
      page === 'custom'
        ? 'Свой маршрут по Коста-Рике — Pura Vida'
        : 'Коста-Рика — десять причин поехать | Pura Vida';
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page]);

  return page === 'custom' ? (
    <TourConstructor
      onHome={() => {
        window.location.hash = 'home';
      }}
    />
  ) : (
    <BookletHome />
  );
}
