import { STANDARD_TOUR_IDS } from '../content/tours';
import type { StandardTourId } from '../content/tours';
import { isTravelMonth, STANDARD_PROFILE_LABELS } from './standardTourPlans';
import type { TravelMonth } from './standardTourPlans';

export type SiteRoute =
  | { page: 'home' }
  | { page: 'booklet' }
  | { page: 'tours' }
  | { page: 'custom' }
  | { page: 'tour'; tourId: StandardTourId }
  | { page: 'plan'; tourId: StandardTourId; month?: TravelMonth }
  | { page: 'request'; tourId: StandardTourId; month: TravelMonth };

const constructorAnchors = new Set([
  'custom',
  'constructor',
  'trip-panel',
  'trip-compass',
  'interest-planet',
  'planning-status',
  'organizer-intro-title',
]);

export function parseSiteRoute(hash: string): SiteRoute {
  const [page, id, month] = hash.replace(/^#\/?/, '').split('/');
  if (constructorAnchors.has(page)) return { page: 'custom' };
  if (page === 'booklet' || page === 'book') return { page: 'booklet' };
  if (page === 'tours') return { page: 'tours' };
  if (['tour', 'dates', 'plan', 'request'].includes(page)) {
    if (!STANDARD_TOUR_IDS.includes(id as StandardTourId)) return { page: 'tours' };
    const tourId = id as StandardTourId;
    if (page === 'tour') return { page, tourId };
    if (page === 'dates' || !isTravelMonth(month)) return { page: 'plan', tourId };
    return { page: page === 'request' ? 'request' : 'plan', tourId, month };
  }
  return { page: 'home' };
}

export function standardPlanHash(tourId: StandardTourId, month?: TravelMonth): string {
  return `#plan/${tourId}${month ? `/${month}` : ''}`;
}

export function routeTitle(route: SiteRoute): string {
  if (route.page === 'booklet') return 'Коста-Рика — десять причин поехать | Pura Vida';
  if (route.page === 'custom') return 'Свой маршрут по Коста-Рике — Pura Vida';
  if (route.page === 'home') return 'Коста-Рика — путешествие в вашем ритме | Pura Vida';
  if (route.page === 'tours') return 'Выберите свой ритм поездки — Pura Vida';
  const context =
    route.page === 'plan'
      ? 'Пример маршрута'
      : route.page === 'request'
        ? 'Пожелания к поездке'
        : 'Коста-Рика';
  return `${STANDARD_PROFILE_LABELS[route.tourId]} тур · ${context} | Pura Vida`;
}
