import { PLACES, CORRIDORS, INTEREST_LABELS } from './places.mjs';

const DAY_MS = 86_400_000;
const BY_ID = new Map(PLACES.map(place => [place.id, place]));
const ENDPOINTS = { unknown: null, central: 'central', guanacaste: 'liberia' };
const PACE = {
  relaxed: { interestsPerDay: 1, restEvery: 3, transferPenalty: 90 },
  balanced: { interestsPerDay: 2, restEvery: 5, transferPenalty: 55 },
  active: { interestsPerDay: 3, restEvery: 7, transferPenalty: 35 },
};

function parseCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Укажите даты прилёта и вылета в формате ГГГГ-ММ-ДД.');
  }
  const stamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== value) {
    throw new Error('Указана несуществующая календарная дата.');
  }
  return stamp;
}

export function countTripDays(arrival, departure) {
  const first = parseCalendarDate(arrival);
  const last = parseCalendarDate(departure);
  if (last < first) throw new Error('Дата вылета не может быть раньше даты прилёта.');
  return (last - first) / DAY_MS + 1;
}

function addDays(date, offset) {
  return new Date(parseCalendarDate(date) + offset * DAY_MS).toISOString().slice(0, 10);
}

const NEIGHBOURS = new Map(PLACES.map(place => [place.id, new Set()]));
for (const corridor of CORRIDORS) {
  for (let index = 1; index < corridor.length; index += 1) {
    NEIGHBOURS.get(corridor[index - 1]).add(corridor[index]);
    NEIGHBOURS.get(corridor[index]).add(corridor[index - 1]);
  }
}

function corridorPath(from, to) {
  if (from === to) return [from];
  const queue = [[from]];
  const seen = new Set([from]);
  for (let index = 0; index < queue.length; index += 1) {
    const route = queue[index];
    const tail = route.at(-1);
    for (const next of [...NEIGHBOURS.get(tail)].sort()) {
      if (seen.has(next)) continue;
      const extended = [...route, next];
      if (next === to) return extended;
      queue.push(extended);
      seen.add(next);
    }
  }
  return null;
}

function candidateBases(maxBases, interests) {
  const candidates = new Map();
  for (const corridor of CORRIDORS) {
    for (const direction of [corridor, [...corridor].reverse()]) {
      for (let start = 0; start < direction.length; start += 1) {
        for (let count = 1; count <= maxBases && start + count <= direction.length; count += 1) {
          const ids = direction.slice(start, start + count);
          if (ids.some(id => BY_ID.get(id).role === 'endpoint')) continue;
          if (ids.some(id => !BY_ID.get(id).interestIds.some(interest => interests.includes(interest)))) continue;
          candidates.set(ids.join('|'), ids);
        }
      }
    }
  }
  return [...candidates.values()].sort((a, b) => a.join('|').localeCompare(b.join('|'), 'en'));
}

function marker(placeId, interestIds = []) {
  const place = BY_ID.get(placeId);
  return {
    placeId, label: place.label, lat: place.lat, lng: place.lng,
    precision: 'region', interestIds: [...interestIds],
    notes: ['Точка обозначает примерный район, а не вход на экскурсию или точное место услуги.'],
  };
}

function transferSteps(from, to) {
  if (!from || from === to) return [];
  const path = corridorPath(from, to);
  if (!path) return null;
  return path.slice(1).map((id, index) => ({ kind: 'transfer', from: path[index], placeId: id }));
}

function scheduleCandidate(baseIds, inputs, durationDays) {
  const config = PACE[inputs.pace];
  const start = ENDPOINTS[inputs.startRegion];
  const end = ENDPOINTS[inputs.endRegion];
  const entry = transferSteps(start, baseIds[0]);
  const exit = end ? transferSteps(baseIds.at(-1), end) : [];
  const between = baseIds.slice(1).map((id, index) => transferSteps(baseIds[index], id));
  if (entry === null || exit === null || between.some(steps => steps === null)) return null;
  const transferCount = entry.length + exit.length + between.reduce((sum, steps) => sum + steps.length, 0);
  const available = durationDays - 2 - transferCount;
  if (available < baseIds.length) return null;
  const restCount = Math.min(available - baseIds.length, Math.floor(available / config.restEvery));
  const exploreCount = available - restCount;
  const allocations = baseIds.map(() => 1);
  for (let index = baseIds.length; index < exploreCount; index += 1) {
    const scored = baseIds.map((id, position) => {
      const matchCount = BY_ID.get(id).interestIds.filter(interest => inputs.interestIds.includes(interest)).length;
      return { position, score: matchCount / allocations[position] };
    }).sort((a, b) => b.score - a.score || a.position - b.position);
    allocations[scored[0].position] += 1;
  }
  const rests = baseIds.map(() => 0);
  for (let index = 0; index < restCount; index += 1) rests[index % baseIds.length] += 1;
  const slots = [...entry];
  for (let index = 0; index < baseIds.length; index += 1) {
    if (index > 0) slots.push(...between[index - 1]);
    let remainingRests = rests[index];
    for (let day = 0; day < allocations[index]; day += 1) {
      slots.push({ kind: 'explore', placeId: baseIds[index] });
      if (remainingRests > 0 && (day + 1) % 2 === 0) {
        slots.push({ kind: 'rest', placeId: baseIds[index] });
        remainingRests -= 1;
      }
    }
    while (remainingRests > 0) {
      slots.push({ kind: 'rest', placeId: baseIds[index] });
      remainingRests -= 1;
    }
  }
  slots.push(...exit);
  const covered = new Set();
  for (const slot of slots) {
    slot.interestIds = [];
    if (slot.kind !== 'explore') continue;
    const options = inputs.interestIds.filter(id => BY_ID.get(slot.placeId).interestIds.includes(id));
    const ranked = [...options.filter(id => !covered.has(id)), ...options.filter(id => covered.has(id))];
    slot.interestIds = ranked.slice(0, config.interestsPerDay);
    slot.interestIds.forEach(id => covered.add(id));
  }
  const score = covered.size * 1000 - transferCount * config.transferPenalty - baseIds.length * 10;
  return { slots, covered, score, key: baseIds.join('|') };
}

function flightDay(kind, placeId, date, dayNumber) {
  const arrival = kind === 'arrival';
  return {
    id: `day-${dayNumber}`, dayNumber, date, kind, region: placeId || 'unknown',
    title: arrival ? 'Прилёт и спокойное начало поездки' : 'Подготовка к вылету и вылет',
    summary: arrival
      ? 'День оставлен для прилёта, размещения и отдыха. Аэропорт и время рейса нужно уточнить.'
      : 'День оставлен для вылета. Точные аэропорт, время и трансфер нужно уточнить.',
    stops: placeId ? [marker(placeId)] : [], interestIds: [],
    warnings: placeId
      ? ['Отмечен район начала или окончания поездки, а не конкретный аэропорт.']
      : ['Аэропорт и район трансфера пока неизвестны.'],
  };
}

function regularDay(slot, date, dayNumber) {
  const place = slot.placeId ? BY_ID.get(slot.placeId) : null;
  if (slot.kind === 'transfer') {
    return {
      id: `day-${dayNumber}`, dayNumber, date, kind: 'transfer', region: slot.placeId,
      title: `Смена района: ${place.label}`,
      summary: `Резерв на переезд из района «${BY_ID.get(slot.from).label}». Дорога, транспорт и время в пути ещё не проверены.`,
      stops: [marker(slot.placeId)], interestIds: [],
      warnings: ['Соединение районов показывает последовательность, а не рассчитанную автомобильную дорогу.'],
    };
  }
  if (slot.kind === 'rest') {
    return {
      id: `day-${dayNumber}`, dayNumber, date, kind: 'rest', region: place?.id || 'unknown',
      title: 'Свободный день и резерв',
      summary: place ? `Спокойный день в районе «${place.label}» без обязательных занятий.` : 'Свободное время; распределение по районам требует ручной проработки.',
      stops: place ? [marker(place.id)] : [], interestIds: [], warnings: slot.warnings || [],
    };
  }
  return {
    id: `day-${dayNumber}`, dayNumber, date, kind: 'explore', region: place.id,
    title: place.label,
    summary: `Примерные направления дня: ${slot.interestIds.map(id => INTEREST_LABELS[id].toLowerCase()).join('; ')}. Конкретные места и занятия выбираются позднее.`,
    stops: [marker(place.id, slot.interestIds)], interestIds: [...slot.interestIds],
    warnings: ['Это тематический план по району; часы, сезонность и доступность занятий ещё не подтверждены.'],
  };
}

function fallbackSlots(inputs, durationDays) {
  const available = durationDays - 2;
  const start = ENDPOINTS[inputs.startRegion];
  const end = ENDPOINTS[inputs.endRegion];
  const transfers = start && end ? transferSteps(start, end) : [];
  if (transfers && transfers.length <= available) {
    return [
      ...Array.from({ length: available - transfers.length }, () => ({ kind: 'rest', placeId: start })),
      ...transfers,
    ];
  }
  return Array.from({ length: available }, () => ({
    kind: 'rest', placeId: null,
    warnings: ['Для выбранных районов и дат не удалось составить связную схему в рамках правил прототипа. Нужна ручная проработка.'],
  }));
}

export function generateTrip(options = {}) {
  const durationDays = countTripDays(options.arrival, options.departure);
  if (durationDays > 60) throw new Error('В этом прототипе можно построить маршрут максимум на 60 дней. Это технический предел демонстрации, а не ограничение ваших туров.');
  if (!Array.isArray(options.interestIds) || options.interestIds.length === 0) {
    throw new Error('Выберите хотя бы одну сферу интересов.');
  }
  if (options.interestIds.some(id => typeof id !== 'string' || !Object.hasOwn(INTEREST_LABELS, id))) {
    throw new Error('В списке интересов есть неизвестная категория.');
  }
  const inputs = {
    arrival: options.arrival, departure: options.departure,
    interestIds: [...new Set(options.interestIds)].sort((a, b) => Number(a) - Number(b)),
    startRegion: options.startRegion ?? 'unknown', endRegion: options.endRegion ?? 'unknown',
    pace: options.pace ?? 'balanced',
  };
  if (!Object.hasOwn(ENDPOINTS, inputs.startRegion) || !Object.hasOwn(ENDPOINTS, inputs.endRegion)) {
    throw new Error('Выберите известный район прилёта и вылета или вариант «Пока не знаю».');
  }
  if (!Object.hasOwn(PACE, inputs.pace)) throw new Error('Выберите спокойный, сбалансированный или активный темп.');
  const warnings = [
    'Это предварительная схема по интересам, а не подтверждённый тур или бронирование.',
    'Точки — ориентиры районов. Последовательность не является рассчитанным дорожным маршрутом; время переездов неизвестно.',
    'Сезонность, погода, транспорт и доступность конкретных занятий требуют проверки.',
  ];
  const start = ENDPOINTS[inputs.startRegion];
  const end = ENDPOINTS[inputs.endRegion];
  if (!start) warnings.push('Район прилёта неизвестен: начальный трансфер пока не включён в схему.');
  if (!end) warnings.push('Район вылета неизвестен: возвращение к аэропорту пока не включено в схему.');

  if (durationDays === 1) {
    warnings.push('Одинаковые даты дают 1 день и 0 ночей; возможность такой поездки требует отдельной проверки.');
    if (start && end && start !== end) warnings.push('Прилёт и вылет в разных районах в один день требуют ручной проверки; время на перемещение не подтверждено.');
    const stops = [...new Set([start, end].filter(Boolean))].map(id => marker(id));
    return {
      durationDays, nights: 0, status: 'preliminary', inputs,
      days: [{ id: 'day-1', dayNumber: 1, date: inputs.arrival, kind: 'arrival-departure', region: start || end || 'unknown',
        title: 'Прилёт и вылет', summary: 'Свободного полноценного экскурсионного дня нет. Время рейсов и возможность перемещения нужно уточнить.',
        stops, interestIds: [], warnings: ['Занятия в день прилёта и вылета автоматически не назначаются.'] }],
      coveredInterestIds: [], uncoveredInterestIds: [...inputs.interestIds], warnings,
    };
  }
  let selected = null;
  if (durationDays > 2) {
    const maxBases = durationDays <= 5 ? 1 : durationDays <= 7 ? 2 : durationDays <= 10 ? 3 : durationDays <= 14 ? 4 : 5;
    for (const bases of candidateBases(maxBases, inputs.interestIds)) {
      const candidate = scheduleCandidate(bases, inputs, durationDays);
      if (!candidate) continue;
      if (!selected || candidate.score > selected.score || (candidate.score === selected.score && candidate.key < selected.key)) selected = candidate;
    }
  }
  const interior = durationDays === 2 ? [] : selected?.slots || fallbackSlots(inputs, durationDays);
  if (!selected) warnings.push('На эти даты и районы полноценный план занятий не помещается; оставлен резерв и нужна ручная проработка.');
  const days = [flightDay('arrival', start, inputs.arrival, 1)];
  interior.forEach((slot, index) => days.push(regularDay(slot, addDays(inputs.arrival, index + 1), index + 2)));
  days.push(flightDay('departure', end, inputs.departure, durationDays));
  const coveredInterestIds = inputs.interestIds.filter(id => days.some(day => day.kind === 'explore' && day.interestIds.includes(id)));
  const uncoveredInterestIds = inputs.interestIds.filter(id => !coveredInterestIds.includes(id));
  if (uncoveredInterestIds.length) warnings.push('Часть интересов не вошла в этот вариант. Их можно передать организатору для ручной проработки.');
  return { durationDays, nights: durationDays - 1, days, coveredInterestIds, uncoveredInterestIds, warnings, status: 'preliminary', inputs };
}
