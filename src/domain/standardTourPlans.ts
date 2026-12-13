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

export interface StandardTourLeg {
  from: string;
  to: string;
  mode: 'car';
  hours?: number;
}

export interface StandardTourPlan {
  tourId: StandardTourId;
  label: string;
  status: 'illustrative';
  days: StandardTourStage[];
  places: MapPlace[];
  stopOrder: string[];
  legs: StandardTourLeg[];
}

// Estimates for these directions only. See docs/24-STANDARD-LEGS.md.
const DRIVE_HOURS: Partial<Record<string, number>> = {
  'manuel-antonio/uvita': 1.5,
  'uvita/arenal': 6,
  'arenal/monteverde': 4,
  'monteverde/manuel-antonio': 3.5,
  'monteverde/sarapiqui': 4.5,
};

export function formatLegTime(hours?: number): string {
  if (hours === undefined || !Number.isFinite(hours) || hours <= 0) return '';
  const total = Math.round(hours * 60);
  if (!total) return '';
  const whole = Math.floor(total / 60);
  const minutes = total % 60;
  if (!whole) return `≈${minutes} мин`;
  return minutes ? `≈${whole} ч ${minutes} мин` : `≈${whole} ч`;
}

type StageDraft = Omit<StandardTourStage, 'id' | 'dayNumber'>;

const EXAMPLE_STAGES: Record<StandardTourId, readonly StageDraft[]> = {
  calm: [
    {
      title: 'Остановиться у океана',
      region: 'Мануэль-Антонио и Кепос',
      description: 'Пройти по тропе в тени деревьев и провести остаток дня у воды.',
      placeIds: ['manuel-antonio'],
    },
    {
      title: 'Оставить время для себя',
      region: 'Увита',
      description: 'Прогуляться по длинному пляжу или просто послушать прибой.',
      placeIds: ['uvita'],
    },
    {
      title: 'Тёплый вечер у вулкана',
      region: 'Ла-Фортуна и Ареналь',
      description: 'После долгой дороги к Ареналю можно отдохнуть в горячих источниках.',
      placeIds: ['arenal'],
    },
  ],
  balanced: [
    {
      title: 'У подножия вулкана',
      region: 'Ла-Фортуна и Ареналь',
      description: 'Пройти по лесной тропе с видом на Ареналь и провести вечер в Ла-Фортуне.',
      placeIds: ['arenal'],
    },
    {
      title: 'Увидеть лес с другой высоты',
      region: 'Монтеверде',
      description: 'В облачном лесу остановиться на подвесном мосту, чтобы рассмотреть кроны.',
      placeIds: ['monteverde'],
    },
    {
      title: 'Из леса к океану',
      region: 'Мануэль-Антонио и Кепос',
      description: 'Понаблюдать за животными на тропе и спуститься к тихоокеанскому пляжу.',
      placeIds: ['manuel-antonio'],
    },
  ],
  active: [
    {
      title: 'Почувствовать масштаб Ареналя',
      region: 'Ла-Фортуна и Ареналь',
      description: 'Пройти по тропам у вулкана. Длину прогулки подберём под ваш темп.',
      placeIds: ['arenal'],
    },
    {
      title: 'Подняться к кронам',
      region: 'Монтеверде',
      description: 'Пройти по подвесным мостам и увидеть облачный лес с высоты.',
      placeIds: ['monteverde'],
    },
    {
      title: 'Поймать течение',
      region: 'Сарапики',
      description: 'Для сплава подберём участок реки с учётом погоды и опыта группы.',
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
  const legs = stopOrder.slice(1).map<StandardTourLeg>((to, index) => {
    const from = stopOrder[index];
    return { from, to, mode: 'car', hours: DRIVE_HOURS[`${from}/${to}`] };
  });
  return {
    tourId,
    label: STANDARD_PROFILE_LABELS[tourId],
    status: 'illustrative',
    days,
    places: PLACES.filter((place) => stopOrder.includes(place.id)),
    stopOrder,
    legs,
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
