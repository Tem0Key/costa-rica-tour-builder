import type { StandardTourId } from '../content/tours';
import { PLACES } from './places';
import type { MapPlace } from './types';

export const TRAVEL_MONTHS = ['september', 'october', 'november'] as const;
export type TravelMonth = (typeof TRAVEL_MONTHS)[number];
export const MONTH_LABELS: Record<TravelMonth, string> = {
  september: 'Сентябрь',
  october: 'Октябрь',
  november: 'Ноябрь',
};

export const STANDARD_PROFILE_LABELS: Record<StandardTourId, string> = {
  calm: 'Спокойный',
  balanced: 'Сбалансированный',
  active: 'Активный',
};

export interface StandardTourStage {
  id: string;
  dayNumber: number;
  title: string;
  region: string;
  description: string;
  placeIds: string[];
}

export interface StandardTourPlan {
  tourId: StandardTourId;
  label: string;
  status: 'illustrative';
  days: StandardTourStage[];
  places: MapPlace[];
  stopOrder: string[];
}

type StageDraft = Omit<StandardTourStage, 'id' | 'dayNumber'>;

const EXAMPLE_STAGES: Record<StandardTourId, readonly StageDraft[]> = {
  calm: [
    {
      title: 'Остановиться у океана',
      region: 'Мануэль-Антонио и Кепос',
      description: 'Побережье и зелень рядом: время для моря и неспешных прогулок.',
      placeIds: ['manuel-antonio'],
    },
    {
      title: 'Оставить время для себя',
      region: 'Увита',
      description: 'Ещё одна сторона тихоокеанского берега — без плотного списка занятий.',
      placeIds: ['uvita'],
    },
    {
      title: 'Тёплый вечер у вулкана',
      region: 'Ла-Фортуна и Ареналь',
      description: 'Зелёные пейзажи и возможность обсудить отдых в термальных водах.',
      placeIds: ['arenal'],
    },
  ],
  balanced: [
    {
      title: 'Познакомиться с вулканической страной',
      region: 'Ла-Фортуна и Ареналь',
      description: 'Виды на вулкан, лесные тропы и время для спокойного вечера.',
      placeIds: ['arenal'],
    },
    {
      title: 'Увидеть лес с другой высоты',
      region: 'Монтеверде',
      description: 'Облачный лес и наблюдения за природой в комфортном для вас темпе.',
      placeIds: ['monteverde'],
    },
    {
      title: 'Завершить впечатления у моря',
      region: 'Мануэль-Антонио и Кепос',
      description: 'Сочетание тихоокеанского побережья, леса и отдыха.',
      placeIds: ['manuel-antonio'],
    },
  ],
  active: [
    {
      title: 'Почувствовать масштаб Ареналя',
      region: 'Ла-Фортуна и Ареналь',
      description: 'Прогулки среди вулканических пейзажей и интерес к активному дню.',
      placeIds: ['arenal'],
    },
    {
      title: 'Подняться к кронам',
      region: 'Монтеверде',
      description: 'Лесные маршруты и впечатления на высоте; конкретные занятия выберем вместе.',
      placeIds: ['monteverde'],
    },
    {
      title: 'Добавить реку и движение',
      region: 'Сарапики',
      description: 'Речной район как направление для обсуждения водных приключений.',
      placeIds: ['sarapiqui'],
    },
  ],
};

export function isTravelMonth(value: unknown): value is TravelMonth {
  return TRAVEL_MONTHS.some((month) => month === value);
}

/** An undated editorial example; stages are not scheduled calendar days. */
export function createStandardTourPlan(tourId: StandardTourId): StandardTourPlan {
  const days = EXAMPLE_STAGES[tourId].map((stage, index) => ({
    ...stage,
    placeIds: [...stage.placeIds],
    id: `${tourId}-stage-${index + 1}`,
    dayNumber: index + 1,
  }));
  const stopOrder = days.flatMap((stage) => stage.placeIds);
  return {
    tourId,
    label: STANDARD_PROFILE_LABELS[tourId],
    status: 'illustrative',
    days,
    places: PLACES.filter((place) => stopOrder.includes(place.id)),
    stopOrder,
  };
}

export interface StandardTravelerWishes {
  name: string;
  contact: string;
  wishes: string;
}

export function buildStandardTourRequest(
  tourId: StandardTourId,
  month: TravelMonth,
  traveler: StandardTravelerWishes,
) {
  return {
    version: 'standard-tour-request-v1',
    status: 'draft' as const,
    tour: { id: tourId, label: STANDARD_PROFILE_LABELS[tourId] },
    preferredMonth: { id: month, label: MONTH_LABELS[month], year: null },
    dates: null,
    route: createStandardTourPlan(tourId),
    traveler: {
      name: traveler.name.trim(),
      contact: traveler.contact.trim(),
      wishes: traveler.wishes,
    },
  };
}

export function formatStandardTourRequest(request: ReturnType<typeof buildStandardTourRequest>) {
  return [
    `Тип поездки: ${request.tour.label}`,
    `Желаемый месяц: ${request.preferredMonth.label}`,
    'Год и точные даты: нужно согласовать',
    'Пример маршрута; этапы не являются расписанием по дням.',
    ...request.route.days.map(
      (stage) => `Этап ${stage.dayNumber}. ${stage.region}: ${stage.title}`,
    ),
    '',
    `Имя: ${request.traveler.name || 'не указано'}`,
    `Контакт: ${request.traveler.contact || 'не указан'}`,
    `Пожелания: ${request.traveler.wishes || 'не указаны'}`,
    '',
    'Отправка пока не подключена. Эта сводка подготовлена только в вашем браузере.',
  ].join('\n');
}
