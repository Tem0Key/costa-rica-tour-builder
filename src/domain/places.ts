import handoff from '../../design-handoff/data/places.json';
import { projectPlace } from './projection';
import { ILLUSTRATION_ANCHORS } from './illustration';
import type { Category, MapPlace } from './types';

export const CATEGORIES: Category[] = [
  { id: '1', label: 'Вулканы и горные пейзажи' },
  { id: '2', label: 'Леса и водопады' },
  { id: '3', label: 'Животные и птицы' },
  { id: '4', label: 'Пляжи и спокойный отдых' },
  { id: '5', label: 'Океан и водные занятия' },
  { id: '6', label: 'Приключения' },
  { id: '7', label: 'Кофе, какао и кухня' },
  { id: '8', label: 'История и города' },
  { id: '9', label: 'Местная жизнь и культура' },
  { id: '10', label: 'Термальные источники' },
];

export const INTEREST_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORIES.map(({ id, label }) => [id, label]),
);

export interface RegionalBase {
  id: string;
  label: string;
  lat: number;
  lon: number;
  interestIds: string[];
  geonameId: number;
  role: 'candidate' | 'endpoint';
}

function region(
  id: string,
  label: string,
  lat: number,
  lon: number,
  interestIds: string[],
  geonameId: number,
  role: RegionalBase['role'] = 'candidate',
): RegionalBase {
  return { id, label, lat, lon, interestIds, geonameId, role };
}

export const REGIONAL_BASES: RegionalBase[] = [
  region('central', 'Центральная долина', 9.93388, -84.08489, ['1', '7', '8', '9'], 3621849),
  region(
    'fortuna',
    'Ла-Фортуна и Arenal',
    10.47089,
    -84.64535,
    ['1', '2', '3', '6', '7', '10'],
    3623716,
  ),
  region('monteverde', 'Monteverde', 10.30766, -84.81059, ['2', '3', '6', '7', '9'], 3622811),
  region(
    'guanacaste',
    'Побережье Гуанакасте, Tamarindo',
    10.29913,
    -85.84107,
    ['4', '5', '6', '9'],
    6619864,
  ),
  region('rincon', 'Rincón de la Vieja', 10.82683, -85.32658, ['1', '2', '3', '6', '10'], 3622131),
  region('bijagua', 'Бихагуа и Тенорио', 10.73243, -85.05721, ['1', '2', '3', '9'], 3624702),
  region('sarapiqui', 'Сарапики', 10.46089, -84.00524, ['2', '3', '6', '7', '9'], 3622238),
  region('tortuguero', 'Tortuguero', 10.54143, -83.50211, ['2', '3', '9'], 3621241),
  region(
    'caribbean',
    'Карибское побережье, Cahuita',
    9.65685,
    -82.75449,
    ['2', '3', '4', '5', '7', '9'],
    7870493,
  ),
  region(
    'centralPacific',
    'Manuel Antonio и Кепос',
    9.43063,
    -84.16231,
    ['2', '3', '4', '5', '6'],
    3622193,
  ),
  region('uvita', 'Увита', 9.17039, -83.7395, ['2', '3', '4', '5'], 3621138),
  region('osa', 'Оса и Corcovado', 8.85997, -83.47235, ['2', '3', '4', '8'], 3621457),
  region('turrialba', 'Турриальба', 9.90371, -83.68361, ['1', '2', '6', '7', '8', '9'], 3621184),
  region('dota', 'Дота', 9.6523, -83.96937, ['2', '3', '7', '9'], 3621571),
  region(
    'liberia',
    'Либерия: район аэропорта уточняется',
    10.63517,
    -85.43779,
    [],
    3623076,
    'endpoint',
  ),
];

export const REGION_TO_PLACE: Record<string, string> = {
  central: 'san-jose',
  fortuna: 'arenal',
  monteverde: 'monteverde',
  guanacaste: 'tamarindo',
  rincon: 'rincon-de-la-vieja',
  tortuguero: 'tortuguero',
  caribbean: 'cahuita',
  centralPacific: 'manuel-antonio',
  osa: 'corcovado',
  bijagua: 'bijagua',
  sarapiqui: 'sarapiqui',
  uvita: 'uvita',
  turrialba: 'turrialba',
  dota: 'dota',
  liberia: 'liberia',
};

const referencePlaces: MapPlace[] = handoff.places.map((place) => {
  const projected = projectPlace(place.lat, place.lon, place.id);
  return {
    id: place.id,
    name: ILLUSTRATION_ANCHORS[place.id].name,
    lat: place.lat,
    lon: place.lon,
    pin: { x: projected.x, y: projected.y },
    label: { ...ILLUSTRATION_ANCHORS[place.id].label },
    precision: 'reference',
    sources: [
      'design-handoff/data/places.json',
      'design-handoff/data/projection.json',
      'src/domain/illustration.ts (авторская привязка к иллюстрации, не географическая проекция)',
    ],
  };
});

const referenceIds = new Set(referencePlaces.map((place) => place.id));
const extraPlaces: MapPlace[] = REGIONAL_BASES.filter(
  (base) => !referenceIds.has(REGION_TO_PLACE[base.id]),
).map((base) => {
  const id = REGION_TO_PLACE[base.id];
  const projected = projectPlace(base.lat, base.lon, id);
  return {
    id,
    name: ILLUSTRATION_ANCHORS[id].name,
    lat: base.lat,
    lon: base.lon,
    pin: { x: projected.x, y: projected.y },
    label: { ...ILLUSTRATION_ANCHORS[id].label },
    precision: 'region',
    sources: [
      `https://www.geonames.org/${base.geonameId}`,
      'design-handoff/data/projection.json (приближённая поправка рельефа)',
      'src/domain/illustration.ts (авторская привязка к иллюстрации, не географическая проекция)',
    ],
  };
});

/** The initial ten landmarks share the exact same artwork anchors as generated plans. */
export const INITIAL_PLACES: MapPlace[] = referencePlaces;

/** Animals are part of the illustration; route membership is generated independently. */
export const PLACES: MapPlace[] = [...referencePlaces, ...extraPlaces];

// Editorial adjacency for a preliminary regional sequence, not verified roads or travel times.
export const CORRIDORS: string[][] = [
  ['central', 'fortuna', 'monteverde', 'guanacaste'],
  ['central', 'fortuna', 'bijagua', 'rincon', 'liberia', 'guanacaste'],
  ['central', 'sarapiqui', 'tortuguero', 'caribbean'],
  ['central', 'turrialba', 'caribbean'],
  ['central', 'dota', 'centralPacific', 'uvita', 'osa'],
  ['central', 'centralPacific', 'uvita', 'osa'],
  ['turrialba', 'dota', 'centralPacific'],
  ['sarapiqui', 'fortuna', 'bijagua', 'monteverde', 'guanacaste', 'liberia'],
];
