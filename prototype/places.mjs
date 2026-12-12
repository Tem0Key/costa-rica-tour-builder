const GEONAMES_LICENSE = 'https://creativecommons.org/licenses/by/4.0/';

function place(id, label, lat, lng, interestIds, geonameId, sources, role = 'candidate') {
  return {
    id, label, region: id, lat, lng, precision: 'region', interestIds, role,
    sources: [`https://www.geonames.org/${geonameId}`, ...sources],
    provenance: {
      coordinateSource: 'GeoNames', geonameId, fetchedAt: '2026-12-10',
      license: GEONAMES_LICENSE,
      coordinateMeaning: 'Ориентир населённого пункта или района, а не вход на экскурсию или аэропорт.',
      needsVerification: { roads: true, services: true, seasonality: true },
    },
  };
}

const ICT = 'https://www.visitcostarica.com';

export const PLACES = [
  place('central', 'Центральная долина', 9.93388, -84.08489, ['1', '7', '8', '9'], 3621849,
    [`${ICT}/where-to-go/central-valley`]),
  place('fortuna', 'Район Ла-Фортуны и Ареналя', 10.47089, -84.64535, ['1', '2', '3', '6', '7', '10'], 3623716,
    [`${ICT}/planning-your-trip/itineraries/adventure-8-days`]),
  place('monteverde', 'Район Монтеверде', 10.30766, -84.81059, ['2', '3', '6', '7', '9'], 3622811,
    [`${ICT}/planning-your-trip/itineraries/adventure-8-days`]),
  place('guanacaste', 'Побережье Гуанакасте, район Тамариндо', 10.29913, -85.84107, ['4', '5', '6', '9', '10'], 6619864,
    [`${ICT}/planning-your-trip/climate`]),
  place('rincon', 'Район Ринкон-де-ла-Вьеха', 10.82683, -85.32658, ['1', '2', '3', '6', '10'], 3622131,
    [`${ICT}/things-to-do/volcanoes`]),
  place('bijagua', 'Район Бихагуа и Тенорио', 10.73243, -85.05721, ['1', '2', '3', '9'], 3624702,
    [`${ICT}/things-to-do/waterfalls`]),
  place('sarapiqui', 'Район Сарапики', 10.46089, -84.00524, ['2', '3', '6', '7', '9'], 3622238,
    [`${ICT}/planning-your-trip/climate`]),
  place('tortuguero', 'Район Тортугеро', 10.54143, -83.50211, ['2', '3', '9'], 3621241,
    [`${ICT}/planning-your-trip/itineraries/adventure-15-days`]),
  place('caribbean', 'Карибское побережье, район Пуэрто-Вьехо', 9.65685, -82.75449, ['2', '3', '4', '5', '7', '9'], 7870493,
    [`${ICT}/planning-your-trip/climate`, `${ICT}/things-to-do/culture`]),
  place('centralPacific', 'Центральное тихоокеанское побережье, район Кепоса', 9.43063, -84.16231, ['2', '3', '4', '5', '6'], 3622193,
    [`${ICT}/planning-your-trip/climate`]),
  place('uvita', 'Район Увиты', 9.17039, -83.73950, ['2', '3', '4', '5'], 3621138,
    [`${ICT}/planning-your-trip/climate`]),
  place('osa', 'Район Сьерпе и Оса', 8.85997, -83.47235, ['2', '3', '4', '8'], 3621457,
    [`${ICT}/planning-your-trip/itineraries/adventure-15-days`, 'https://www.museocostarica.go.cr/visitar/?Itemid=110']),
  place('turrialba', 'Район Турриальбы', 9.90371, -83.68361, ['1', '2', '6', '7', '8', '9'], 3621184,
    [`${ICT}/where-to-go/central-valley`, 'https://sinac.go.cr/ES/ac/accvc/mng/Paginas/default.aspx']),
  place('dota', 'Район Дота', 9.65230, -83.96937, ['2', '3', '7', '9'], 3621571,
    [`${ICT}/where-to-go/central-valley`]),
  place('liberia', 'Район Либерии — аэропорт уточняется', 10.63517, -85.43779, [], 3623076,
    [`${ICT}/planning-your-trip/climate`], 'endpoint'),
];

export const INTEREST_LABELS = {
  '1': 'Вулканы и горные пейзажи',
  '2': 'Леса, водопады и природные парки',
  '3': 'Животные и птицы',
  '4': 'Пляжи и спокойный отдых',
  '5': 'Океан и водные занятия',
  '6': 'Приключения и активный отдых',
  '7': 'Кофе, какао и местная кухня',
  '8': 'История, культура и города',
  '9': 'Сельская жизнь и местные сообщества',
  '10': 'Термальные источники и расслабление',
};

// These corridors only order illustrative regional bases. They are not verified
// roads, transit timetables, driving directions, or estimates of travel time.
export const CORRIDORS = [
  ['central', 'fortuna', 'monteverde', 'guanacaste'],
  ['central', 'fortuna', 'bijagua', 'rincon', 'liberia', 'guanacaste'],
  ['central', 'sarapiqui', 'tortuguero', 'caribbean'],
  ['central', 'turrialba', 'caribbean'],
  ['central', 'dota', 'centralPacific', 'uvita', 'osa'],
  ['central', 'centralPacific', 'uvita', 'osa'],
  ['turrialba', 'dota', 'centralPacific'],
  ['sarapiqui', 'fortuna', 'bijagua', 'monteverde', 'guanacaste', 'liberia'],
];
