import { STANDARD_TOUR_IDS } from '../content/tours';
import type { StandardTourId } from '../content/tours';
import { MONTH_LABELS } from './standardTourPlans';
import type { TravelMonth } from './standardTourPlans';

export type SiteRoute =
  | { page: 'home' }
  | { page: 'booklet' }
  | { page: 'tours' }
  | { page: 'custom' }
  | { page: 'tour' | 'dates'; tourId: StandardTourId }
  | { page: 'plan' | 'request'; tourId: StandardTourId; month: TravelMonth };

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
    if (page === 'tour' || page === 'dates') return { page, tourId };
    if (!Object.prototype.hasOwnProperty.call(MONTH_LABELS, month))
      return { page: 'dates', tourId };
    return { page: page as 'plan' | 'request', tourId, month: month as TravelMonth };
  }
  return { page: 'home' };
}

export function routeTitle(route: SiteRoute): string {
  if (route.page === 'booklet') return 'Коста-Рика — десять причин поехать | Pura Vida';
  if (route.page === 'custom') return 'Свой маршрут по Коста-Рике — Pura Vida';
  if (route.page === 'home') return 'Коста-Рика — путешествие в вашем ритме | Pura Vida';
  if (route.page === 'tours') return 'Выберите свой ритм поездки — Pura Vida';
  const labels = { calm: 'Спокойный', balanced: 'Сбалансированный', active: 'Активный' };
  const context =
    route.page === 'dates'
      ? 'Месяц поездки'
      : route.page === 'plan'
        ? 'Пример маршрута'
        : route.page === 'request'
          ? 'Пожелания к поездке'
          : 'Коста-Рика';
  return `${labels[route.tourId]} тур · ${context} | Pura Vida`;
}
