import { CORRIDORS, INTEREST_LABELS, PLACES, REGIONAL_BASES, REGION_TO_PLACE } from './places';
import { ILLUSTRATION } from './illustration';
import { exploreNarrative } from './dayNarrative';
import type { AirportRegion, TripDay, TripInput, TripPace, TripPlan } from './types';

const DAY_MS = 86_400_000;
const VERSION = `island-planner-2/${ILLUSTRATION.version}`;
const BY_ID = new Map(REGIONAL_BASES.map((place) => [place.id, place]));
const ENDPOINTS: Record<AirportRegion, string | null> = {
  unknown: null,
  central: 'central',
  guanacaste: 'liberia',
};
const PACE: Record<
  TripPace,
  { interestsPerDay: number; restEvery: number; transferPenalty: number }
> = {
  relaxed: { interestsPerDay: 1, restEvery: 3, transferPenalty: 90 },
  balanced: { interestsPerDay: 2, restEvery: 5, transferPenalty: 55 },
  active: { interestsPerDay: 3, restEvery: 7, transferPenalty: 35 },
};

interface Slot {
  kind: 'transfer' | 'explore' | 'rest';
  placeId: string | null;
  from?: string;
  interestIds?: string[];
  warnings?: string[];
  chosenFree?: boolean;
}
interface Candidate {
  slots: Slot[];
  score: number;
  key: string;
  baseCount: number;
  transferCount: number;
  regionCount: number;
  restCount: number;
}
type NormalizedInput = TripInput &
  Required<Pick<TripInput, 'priorityInterestIds' | 'moreRest' | 'fewerRegions' | 'freeDates'>>;

function parseCalendarDate(value: string): number {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Укажите даты прилёта и вылета.');
  }
  const stamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== value) {
    throw new Error('Указана несуществующая календарная дата.');
  }
  return stamp;
}

export function countTripDays(arrival: string, departure: string): number {
  const first = parseCalendarDate(arrival);
  const last = parseCalendarDate(departure);
  if (last < first) throw new Error('Дата вылета не может быть раньше даты прилёта.');
  return (last - first) / DAY_MS + 1;
}

function addDays(date: string, offset: number): string {
  return new Date(parseCalendarDate(date) + offset * DAY_MS).toISOString().slice(0, 10);
}

function base(id: string) {
  const place = BY_ID.get(id);
  if (!place) throw new Error('В географическом справочнике нет выбранного района.');
  return place;
}

const NEIGHBOURS = new Map(REGIONAL_BASES.map((place) => [place.id, new Set<string>()]));
for (const corridor of CORRIDORS) {
  for (let index = 1; index < corridor.length; index += 1) {
    NEIGHBOURS.get(corridor[index - 1])?.add(corridor[index]);
    NEIGHBOURS.get(corridor[index])?.add(corridor[index - 1]);
  }
}

function corridorPath(from: string, to: string): string[] | null {
  if (from === to) return [from];
  const queue = [[from]];
  const seen = new Set([from]);
  for (let index = 0; index < queue.length; index += 1) {
    const route = queue[index];
    const tail = route[route.length - 1];
    for (const next of [...(NEIGHBOURS.get(tail) || [])].sort()) {
      if (seen.has(next)) continue;
      const extended = [...route, next];
      if (next === to) return extended;
      queue.push(extended);
      seen.add(next);
    }
  }
  return null;
}

function transferSteps(from: string | null, to: string): Slot[] | null {
  if (!from || from === to) return [];
  const path = corridorPath(from, to);
  return (
    path?.slice(1).map((id, index) => ({ kind: 'transfer', from: path[index], placeId: id })) ??
    null
  );
}

function candidateBases(maxBases: number, interests: string[]): string[][] {
  const candidates = new Map<string, string[]>();
  for (const corridor of CORRIDORS) {
    for (const direction of [corridor, [...corridor].reverse()]) {
      for (let start = 0; start < direction.length; start += 1) {
        for (let count = 1; count <= maxBases && start + count <= direction.length; count += 1) {
          const ids = direction.slice(start, start + count);
          if (ids.some((id) => base(id).role === 'endpoint')) continue;
          if (
            ids.some((id) => !base(id).interestIds.some((interest) => interests.includes(interest)))
          )
            continue;
          candidates.set(ids.join('|'), ids);
        }
      }
    }
  }
  return [...candidates.values()].sort((a, b) => a.join('|').localeCompare(b.join('|'), 'en'));
}

function scheduleCandidate(
  ids: string[],
  inputs: NormalizedInput,
  durationDays: number,
  requestedRests?: number,
): Candidate | null {
  const config = PACE[inputs.pace];
  const entry = transferSteps(ENDPOINTS[inputs.startRegion], ids[0]);
  const endpoint = ENDPOINTS[inputs.endRegion];
  const exit = endpoint ? transferSteps(ids[ids.length - 1], endpoint) : [];
  const between = ids.slice(1).map((id, index) => transferSteps(ids[index], id));
  if (!entry || !exit || between.some((steps) => steps === null)) return null;
  const transferCount =
    entry.length + exit.length + between.reduce((sum, steps) => sum + (steps?.length ?? 0), 0);
  const available = durationDays - 2 - transferCount;
  if (available < ids.length) return null;
  const defaultRests = Math.min(available - ids.length, Math.floor(available / config.restEvery));
  const restCount = requestedRests ?? defaultRests;
  if (restCount < defaultRests || restCount > available - ids.length) return null;
  const exploreCount = available - restCount;
  const allocations = ids.map(() => 1);
  for (let index = ids.length; index < exploreCount; index += 1) {
    const scored = ids
      .map((id, position) => ({
        position,
        score:
          (base(id).interestIds.filter((interest) => inputs.interestIds.includes(interest)).length +
            base(id).interestIds.filter((interest) => inputs.priorityInterestIds.includes(interest))
              .length *
              100) /
          allocations[position],
      }))
      .sort((a, b) => b.score - a.score || a.position - b.position);
    allocations[scored[0].position] += 1;
  }
  const rests = ids.map(() => 0);
  for (let index = 0; index < restCount; index += 1) rests[index % ids.length] += 1;
  const slots: Slot[] = [...entry];
  ids.forEach((id, index) => {
    if (index > 0) slots.push(...(between[index - 1] || []));
    let remainingRests = rests[index];
    for (let day = 0; day < allocations[index]; day += 1) {
      slots.push({ kind: 'explore', placeId: id });
      if (remainingRests > 0 && (day + 1) % 2 === 0) {
        slots.push({ kind: 'rest', placeId: id });
        remainingRests -= 1;
      }
    }
    while (remainingRests > 0) {
      slots.push({ kind: 'rest', placeId: id });
      remainingRests -= 1;
    }
  });
  slots.push(...exit);
  for (let index = 0; index < slots.length; index += 1) {
    if (!inputs.freeDates.includes(addDays(inputs.arrival, index + 1))) continue;
    if (slots[index].kind === 'transfer') return null;
    slots[index] = { kind: 'rest', placeId: slots[index].placeId, chosenFree: true };
  }
  const covered = new Set<string>();
  for (const slot of slots) {
    slot.interestIds = [];
    if (slot.kind !== 'explore' || !slot.placeId) continue;
    const options = inputs.interestIds.filter((id) => base(slot.placeId!).interestIds.includes(id));
    const ranked = [
      ...options.filter((id) => inputs.priorityInterestIds.includes(id) && !covered.has(id)),
      ...options.filter((id) => !inputs.priorityInterestIds.includes(id) && !covered.has(id)),
      ...options.filter((id) => inputs.priorityInterestIds.includes(id) && covered.has(id)),
      ...options.filter((id) => !inputs.priorityInterestIds.includes(id) && covered.has(id)),
    ];
    slot.interestIds = ranked.slice(0, config.interestsPerDay);
    slot.interestIds.forEach((id) => covered.add(id));
  }
  const actualRests = slots.filter((slot) => slot.kind === 'rest').length;
  const regions = new Set(
    [ENDPOINTS[inputs.startRegion], ...slots.map((slot) => slot.placeId), endpoint].filter(
      (id): id is string => id !== null,
    ),
  );
  return {
    slots,
    // One covered priority outweighs all ten generic interests and every transfer penalty.
    score:
      inputs.priorityInterestIds.filter((id) => covered.has(id)).length * 100_000 +
      covered.size * 1000 -
      transferCount * config.transferPenalty -
      ids.length * 10 -
      actualRests,
    key: `${ids.join('|')}:${restCount}`,
    baseCount: ids.length,
    transferCount,
    regionCount: regions.size,
    restCount: actualRests,
  };
}

function bestCandidate(candidates: Candidate[], fewerRegions = false): Candidate | null {
  const score = (candidate: Candidate) =>
    candidate.score -
    (fewerRegions ? candidate.transferCount * 250 + candidate.regionCount * 20 : 0);
  return (
    [...candidates].sort((a, b) => score(b) - score(a) || a.key.localeCompare(b.key, 'en'))[0] ||
    null
  );
}

function selectCandidate(inputs: NormalizedInput, durationDays: number): Candidate | null {
  const maxBases =
    durationDays <= 5
      ? 1
      : durationDays <= 7
        ? 2
        : durationDays <= 10
          ? 3
          : durationDays <= 14
            ? 4
            : 5;
  const bases = candidateBases(maxBases, inputs.interestIds);
  const standard = bases
    .map((ids) => scheduleCandidate(ids, inputs, durationDays))
    .filter((candidate): candidate is Candidate => candidate !== null);
  const baseline = bestCandidate(standard);
  if (!baseline || (!inputs.moreRest && !inputs.fewerRegions)) return baseline;

  const simpler = (candidates: Candidate[], reference: Candidate) =>
    candidates.filter(
      (candidate) =>
        candidate.regionCount <= reference.regionCount &&
        candidate.transferCount <= reference.transferCount,
    );
  const fewerCandidates = simpler(standard, baseline);
  const tighter = fewerCandidates.filter(
    (candidate) => candidate.baseCount <= Math.max(1, maxBases - 1),
  );
  const fewerOnly = bestCandidate(tighter.length ? tighter : fewerCandidates, true) || baseline;
  if (!inputs.moreRest) return fewerOnly;

  // Different distributions can put fixed free dates beside different transfers.
  // Try every feasible rest budget, retaining at least one explore day per base
  // before the explicit free-date overrides are applied.
  const rested: Candidate[] = [];
  for (const ids of bases) {
    for (let rests = 0; rests <= durationDays - 2 - ids.length; rests += 1) {
      const candidate = scheduleCandidate(ids, inputs, durationDays, rests);
      if (candidate) rested.push(candidate);
    }
  }
  const withRestFloor = (candidates: Candidate[], floor: number) => {
    const extra = candidates.filter((candidate) => candidate.restCount > floor);
    return extra.length ? extra : candidates.filter((candidate) => candidate.restCount >= floor);
  };
  const moreOnly = bestCandidate(withRestFloor(rested, baseline.restCount)) || baseline;
  if (!inputs.fewerRegions) return moreOnly;

  const both = simpler(rested, moreOnly).filter(
    (candidate) => candidate.restCount >= fewerOnly.restCount,
  );
  const fewerBases = both.filter((candidate) => candidate.baseCount <= Math.max(1, maxBases - 1));
  const preferred = withRestFloor(fewerBases.length ? fewerBases : both, fewerOnly.restCount);
  // If both constraints cannot retain an activity candidate, the shared-area
  // reserve plan is safer than silently reversing either chosen preference.
  return bestCandidate(preferred, true);
}

function flightDay(
  kind: 'arrival' | 'departure',
  regionId: string | null,
  date: string,
  dayNumber: number,
): TripDay {
  return {
    id: `day-${dayNumber}`,
    dayNumber,
    date,
    kind,
    region: regionId || 'unknown',
    regionLabel: regionId ? base(regionId).label : 'Район аэропорта уточняется',
    reason:
      kind === 'arrival'
        ? 'Оставляем день прилёта свободным от программы, чтобы учесть рейс и восстановиться после дороги.'
        : 'Сохраняем время на сборы и дорогу к аэропорту; точное расписание зависит от рейса.',
    title: kind === 'arrival' ? 'Прилёт и начало поездки' : 'Подготовка к вылету',
    summary:
      kind === 'arrival'
        ? 'Резерв на прилёт, размещение и отдых.'
        : 'Резерв на вылет и трансфер к аэропорту.',
    placeIds: regionId ? [REGION_TO_PLACE[regionId]] : [],
    interestIds: [],
    warnings: [
      regionId
        ? 'Отмечен примерный район; аэропорт и время рейса ещё нужно уточнить.'
        : 'Аэропорт и район трансфера пока неизвестны.',
    ],
  };
}

function regularDay(slot: Slot, date: string, dayNumber: number, inputs: NormalizedInput): TripDay {
  const place = slot.placeId ? base(slot.placeId) : null;
  const common = {
    id: `day-${dayNumber}`,
    dayNumber,
    date,
    region: place?.id || 'unknown',
    regionLabel: place?.label || 'Район уточняется',
    placeIds: place ? [REGION_TO_PLACE[place.id]] : [],
  };
  if (slot.kind === 'transfer')
    return {
      ...common,
      kind: 'transfer',
      title: `Переезд: ${place?.label || 'район уточняется'}`,
      summary: `Оставляем день на смену района${slot.from ? ` из «${base(slot.from).label}»` : ''}, размещение и отдых после дороги. Способ передвижения ещё согласуем.`,
      reason:
        'Этот резерв связывает соседние части маршрута. Активную программу в день перемещения не назначаем.',
      interestIds: [],
      warnings: [
        'Дорога, транспорт и время в пути ещё не проверены. Линия на карте обозначает порядок остановок.',
      ],
    };
  if (slot.kind === 'rest')
    return {
      ...common,
      kind: 'rest',
      title: 'Свободный день',
      summary: place
        ? `Остаёмся в районе ${place.label} без запланированной программы и смены базы. Вы сами выбираете, как провести этот день.`
        : 'Район и распределение времени требуют ручной проработки.',
      reason: slot.chosenFree
        ? 'Вы оставили эту дату свободной. В этот день не добавляем занятия и переезды.'
        : 'Пауза помогает сохранить спокойный ритм и оставляет запас на погоду и ваши желания.',
      interestIds: [],
      warnings: slot.warnings || [],
    };
  const interests = slot.interestIds || [];
  const placeIds =
    place?.id === 'central' && interests.includes('1')
      ? interests.some((id) => id !== '1')
        ? ['irazu', 'san-jose']
        : ['irazu']
      : common.placeIds;
  return {
    ...common,
    placeIds,
    kind: 'explore',
    ...exploreNarrative(
      place?.id || '',
      place?.label || 'Район уточняется',
      interests,
      inputs.priorityInterestIds,
    ),
    interestIds: [...interests],
    warnings: [
      'Примерные направления дня. Сезонность и доступность конкретных занятий ещё не проверены.',
    ],
  };
}

function fallbackSlots(inputs: NormalizedInput, durationDays: number): Slot[] {
  const available = durationDays - 2;
  const start = ENDPOINTS[inputs.startRegion];
  const end = ENDPOINTS[inputs.endRegion];
  const transfers = start && end ? transferSteps(start, end) : [];
  const openDays = Array.from({ length: available }, (_, index) => index).filter(
    (index) => !inputs.freeDates.includes(addDays(inputs.arrival, index + 1)),
  );
  if (transfers && transfers.length <= openDays.length) {
    const slots: Slot[] = [];
    let regionId = start || end;
    let nextTransfer = 0;
    for (let index = 0; index < available; index += 1) {
      const chosenFree = inputs.freeDates.includes(addDays(inputs.arrival, index + 1));
      if (!chosenFree && nextTransfer < transfers.length) {
        const transfer = transfers[nextTransfer++];
        slots.push(transfer);
        regionId = transfer.placeId;
      } else {
        slots.push({ kind: 'rest', placeId: regionId, chosenFree });
      }
    }
    return slots;
  }
  if (inputs.freeDates.length)
    throw new Error(
      'Для переездов между выбранными аэропортами не осталось подходящих дней. Освободите одну из дат или измените район прилёта/вылета. Предыдущий маршрут можно сохранить.',
    );
  return Array.from({ length: available }, (): Slot => ({
    kind: 'rest',
    placeId: null,
    warnings: ['Для выбранных районов и дат нужна ручная проработка.'],
  }));
}

function finish(
  inputs: TripInput,
  durationDays: number,
  days: TripDay[],
  warnings: string[],
): TripPlan {
  const coveredInterestIds = inputs.interestIds.filter((id) =>
    days.some((day) => day.kind === 'explore' && day.interestIds.includes(id)),
  );
  const uncoveredInterestIds = inputs.interestIds.filter((id) => !coveredInterestIds.includes(id));
  if (uncoveredInterestIds.length)
    warnings.push(
      'Часть интересов не вошла в этот вариант; передадим их организатору как пожелания.',
    );
  const stopOrder = days
    .flatMap((day) => day.placeIds)
    .filter((id, index, all) => index === 0 || id !== all[index - 1]);
  const hash = JSON.stringify(inputs)
    .split('')
    .reduce((value, char) => Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261)
    .toString(36);
  return {
    id: `custom-${inputs.arrival}-${inputs.departure}-${hash}`,
    version: VERSION,
    inputs,
    durationDays,
    nights: durationDays - 1,
    days,
    places: PLACES.map((place) => ({
      ...place,
      pin: { ...place.pin },
      label: { ...place.label },
      ...(place.figure ? { figure: { ...place.figure } } : {}),
      sources: [...place.sources],
    })),
    stopOrder,
    coveredInterestIds,
    uncoveredInterestIds,
    warnings,
    status: 'preliminary',
  };
}

export function generateTrip(options: TripInput): TripPlan {
  const durationDays = countTripDays(options.arrival, options.departure);
  if (durationDays > 60)
    throw new Error('В этой версии доступны поездки до 60 дней. Это технический предел прототипа.');
  if (!Array.isArray(options.interestIds) || options.interestIds.length === 0)
    throw new Error('Выберите хотя бы один интерес.');
  if (
    options.interestIds.some((id) => typeof id !== 'string' || !Object.hasOwn(INTEREST_LABELS, id))
  )
    throw new Error('В списке интересов есть неизвестная категория.');
  const priorities = options.priorityInterestIds ?? [];
  if (!Array.isArray(priorities) || priorities.some((id) => typeof id !== 'string'))
    throw new Error('Проверьте список самых важных интересов.');
  const uniquePriorities = [...new Set(priorities)];
  if (uniquePriorities.length > 2)
    throw new Error('Отметьте не больше двух самых важных интересов.');
  if (uniquePriorities.some((id) => !options.interestIds.includes(id)))
    throw new Error('Самые важные интересы должны быть выбраны в общем списке.');
  if (
    (options.moreRest !== undefined && typeof options.moreRest !== 'boolean') ||
    (options.fewerRegions !== undefined && typeof options.fewerRegions !== 'boolean')
  )
    throw new Error('Проверьте настройки отдыха и количества регионов.');
  const freeDates = options.freeDates ?? [];
  if (!Array.isArray(freeDates)) throw new Error('Проверьте список свободных дат.');
  for (const date of freeDates) {
    parseCalendarDate(date);
    if (date <= options.arrival || date >= options.departure)
      throw new Error('Свободными можно сделать только дни между прилётом и вылетом.');
  }
  const inputs: NormalizedInput = {
    arrival: options.arrival,
    departure: options.departure,
    interestIds: [...new Set(options.interestIds)].sort((a, b) => Number(a) - Number(b)),
    startRegion: options.startRegion ?? 'unknown',
    endRegion: options.endRegion ?? 'unknown',
    pace: options.pace ?? 'balanced',
    priorityInterestIds: uniquePriorities.sort((a, b) => Number(a) - Number(b)),
    moreRest: options.moreRest ?? false,
    fewerRegions: options.fewerRegions ?? false,
    freeDates: [...new Set(freeDates)].sort(),
  };
  if (!Object.hasOwn(ENDPOINTS, inputs.startRegion) || !Object.hasOwn(ENDPOINTS, inputs.endRegion))
    throw new Error('Выберите район прилёта и вылета или «Уточню позже».');
  if (!Object.hasOwn(PACE, inputs.pace)) throw new Error('Укажите допустимый темп поездки.');
  const start = ENDPOINTS[inputs.startRegion];
  const end = ENDPOINTS[inputs.endRegion];
  const warnings = [
    'Предварительный маршрут для обсуждения. Доступность программ не подтверждена.',
    'Точки показывают примерные места. Линия — последовательность, а не автомобильная дорога; время переездов неизвестно.',
    'Сезонность, погода, транспорт и доступность занятий требуют проверки.',
  ];
  if (!start) warnings.push('Район прилёта неизвестен: начальный трансфер нужно уточнить.');
  if (!end) warnings.push('Район вылета неизвестен: возвращение к аэропорту нужно уточнить.');
  if (durationDays === 1) {
    warnings.push('Один день и ноль ночей: возможность такой поездки требует отдельной проверки.');
    if (start && end && start !== end)
      warnings.push('Перемещение между разными районами в день прилёта/вылета не подтверждено.');
    const ids = [...new Set([start, end].filter((id): id is string => id !== null))];
    return finish(
      inputs,
      durationDays,
      [
        {
          id: 'day-1',
          dayNumber: 1,
          date: inputs.arrival,
          kind: 'arrival-departure',
          region: start || end || 'unknown',
          regionLabel: ids.length
            ? ids.map((id) => base(id).label).join(' / ')
            : 'Район аэропорта уточняется',
          reason:
            'Прилёт и вылет приходятся на одну дату, поэтому экскурсионную программу не назначаем.',
          title: 'Прилёт и вылет',
          summary: 'Полного экскурсионного дня нет; время рейсов нужно уточнить.',
          placeIds: ids.map((id) => REGION_TO_PLACE[id]),
          interestIds: [],
          warnings: ['Занятия автоматически не назначаются.'],
        },
      ],
      warnings,
    );
  }
  const selected = durationDays > 2 ? selectCandidate(inputs, durationDays) : null;
  const interior = durationDays === 2 ? [] : selected?.slots || fallbackSlots(inputs, durationDays);
  if (!selected)
    warnings.push(
      'Полноценный план занятий на эти даты не помещается; оставлен резерв для ручной проработки.',
    );
  const days = [flightDay('arrival', start, inputs.arrival, 1)];
  interior.forEach((slot, index) =>
    days.push(regularDay(slot, addDays(inputs.arrival, index + 1), index + 2, inputs)),
  );
  days.push(flightDay('departure', end, inputs.departure, durationDays));
  return finish(inputs, durationDays, days, warnings);
}
