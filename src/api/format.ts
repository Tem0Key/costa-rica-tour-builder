import type { TripRequestPayload } from './types';
import { INTEREST_LABELS } from '../domain/places';

const regionNames = {
  unknown: 'Уточню позже',
  central: 'Район Сан-Хосе',
  guanacaste: 'Гуанакасте',
};
const paceNames = {
  relaxed: 'Спокойный',
  balanced: 'Сбалансированный',
  active: 'Больше впечатлений',
};

function interestNames(ids: readonly string[]): string {
  return ids.map((id) => INTEREST_LABELS[id] ?? id).join(', ');
}

export function formatTripRequest(payload: TripRequestPayload): string {
  const { trip, tourist } = payload;
  const byId = new Map(trip.places.map((place) => [place.id, place]));
  const lines = [
    'Предварительный маршрут по Коста-Рике и пожелания туриста',
    `Идентификатор заявки: ${payload.requestId}`,
    `Подготовлено: ${payload.createdAt}`,
    `Прилёт: ${trip.inputs.arrival}. Вылет: ${trip.inputs.departure}.`,
    `Продолжительность: ${trip.durationDays} дней / ${trip.nights} ночей.`,
    `Район прилёта: ${regionNames[trip.inputs.startRegion]}.`,
    `Район вылета: ${regionNames[trip.inputs.endRegion]}.`,
    `Темп: ${paceNames[trip.inputs.pace]}.`,
    `Выбранные интересы: ${interestNames(trip.inputs.interestIds)}.`,
    `Главные интересы: ${trip.inputs.priorityInterestIds?.length ? interestNames(trip.inputs.priorityInterestIds) : 'не выделены'}.`,
    `Больше отдыха: ${trip.inputs.moreRest ? 'да' : 'нет'}.`,
    `Меньше смен районов: ${trip.inputs.fewerRegions ? 'да' : 'нет'}.`,
    `Оставить свободными: ${trip.inputs.freeDates?.length ? trip.inputs.freeDates.join(', ') : 'даты не выбраны'}.`,
    `Версия планировщика: ${trip.version}.`,
    '',
  ];
  trip.days.forEach((day) => {
    lines.push(`День ${day.dayNumber}, ${day.date}: ${day.title}`, day.summary);
    if (day.regionLabel) lines.push(`Примерный район: ${day.regionLabel}.`);
    if (day.reason) lines.push(`Почему этот день в плане: ${day.reason}`);
    day.placeIds.forEach((id) => {
      const place = byId.get(id);
      if (place)
        lines.push(
          `Место: ${place.name}; координаты ${place.lat}, ${place.lon}; точность: ${place.precision === 'region' ? 'примерный район' : 'опорная точка иллюстрации'}.`,
        );
    });
    if (day.warnings.length) lines.push('Уточнить:', ...day.warnings);
    lines.push('');
  });
  if (trip.uncoveredInterestIds.length)
    lines.push(`Не вошли в вариант: ${interestNames(trip.uncoveredInterestIds)}.`, '');
  if (trip.warnings.length)
    lines.push('Ограничения предварительного маршрута:', ...trip.warnings, '');
  lines.push(
    `Имя: ${tourist.name || 'Не указано'}`,
    `Контакт для ответа: ${tourist.contact || 'Не указан'}`,
    'Все пожелания туриста:',
    tourist.wishes || 'Пока не добавлены.',
    '',
    'Подготовленный текст не означает отправку организатору, бронирование или подтверждение доступности.',
  );
  return lines.join('\n');
}
