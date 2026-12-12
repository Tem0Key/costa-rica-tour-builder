import type { BookletBook, BookletChapter } from '../integrations/booklet-types';

const BOOKLET_IMAGE_ROOT = `${import.meta.env.BASE_URL}assets/booklet/`;

export interface BookletSource {
  id: string;
  title: string;
  publisher: string;
  url: string;
  published: string | null;
}
export interface BookletReference {
  id: string;
  title: string;
  interestId: string;
  photo: {
    image: string;
    credit: string;
    place: string;
    sourceUrl: string;
    license: string;
    licenseUrl: string;
    changes?: string;
  };
  sourceIds: string[];
}

export const BOOKLET_VERIFIED_AT = '2026-12-12';

export const BOOKLET_BOOK: BookletBook = {
  eyebrow: 'PURA VIDA · COSTA RICA',
  title: 'Коста-Рика',
  subtitle: 'Десять причин однажды оказаться здесь',
  introTitle: 'Сначала — любопытство',
  introText:
    'Увидеть вулкан над джунглями. Услышать лес до рассвета. Выйти к океану. Листайте эту книгу: каждая фотография открывает ещё одну сторону Коста-Рики.',
  endTitle: 'Авторы фотографий',
  backQuote: 'Pura vida.',
};

export const BOOKLET_CHAPTERS: readonly BookletChapter[] = [
  {
    id: 'volcanoes',
    title: 'Вулканы',
    kicker: 'Пейзажи, в которых виден характер Земли.',
    lead: 'Силуэт Ареналя над лесом, кратер в облаках, тёплый пар над водой. Вулканическая Коста-Рика даёт почувствовать масштаб природы — даже во время спокойной прогулки по тропе.',
    body: [
      'У Ареналя лес соседствует с озером и вулканическими породами. Один район показывает сразу несколько совершенно разных пейзажей.',
      'Красота здесь не требует покорения вершины: впечатление создают сам конус, его масштаб и виды с разрешённых троп.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}01-volcano.webp`,
    heroPosition: { x: 50, y: 80 },
    credit: 'Fabio Fistarol / Unsplash',
    place: 'Вулкан Ареналь, Коста-Рика',
    accent: '#d99566',
    facts: [
      {
        value: 'Огненное кольцо',
        label: 'страна лежит вдоль Тихоокеанского вулканического пояса',
      },
      {
        value: 'Лава',
        label: 'ландшафты Ареналя хранят следы прежних потоков лавы',
      },
      {
        value: 'Термальные воды',
        label: 'один из следов вулканической энергии',
      },
    ],
  },
  {
    id: 'forests-waterfalls',
    title: 'Леса и водопады',
    kicker: 'Тысяча оттенков зелени и вода небесного цвета.',
    lead: 'Влажный воздух, кроны над тропой и гул водопада ещё до того, как вы его увидели. В лесах Коста-Рики приятно замедлиться: самые интересные детали обнаруживаются, когда никуда не спешишь.',
    body: [
      'Облачный лес, тропическая чаща и речные долины дают разный свет, звуки и настроение. Подвесные мосты позволяют увидеть зелень на уровне крон.',
      'У Рио-Селесте даже цвет воды становится историей: его необычный оттенок связан с оптическим эффектом.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}02-forest-waterfall.webp`,
    heroPosition: { x: 75, y: 65 },
    credit: 'Victor Larracuente / Unsplash',
    place: 'Рио-Селесте, национальный парк Тенорио',
    accent: '#7ba277',
    facts: [
      {
        value: '≈6%',
        label: 'известных видов планеты — оценка OECD 2023',
      },
      {
        value: '≈25%',
        label: 'охраняемой суши по SINAC за 2022 год в обзоре OECD',
      },
      {
        value: 'Рио-Селесте',
        label: 'голубой оттенок объясняется рассеянием света на минеральных частицах',
      },
    ],
  },
  {
    id: 'wildlife',
    title: 'Животные и птицы',
    kicker: 'Живая природа, за которой хочется наблюдать часами.',
    lead: 'Разглядеть птицу среди листьев, заметить движение в кроне, услышать лес до пробуждения города. Здесь наблюдение превращается в увлекательный поиск: каждый взгляд вверх может открыть новую деталь.',
    body: [
      'Разнообразие местообитаний объясняет богатство наблюдений: мангры, реки, побережья и горные леса привлекают разных птиц.',
      'Наблюдать за животными хочется не спеша: останавливаться, прислушиваться, искать движение среди листвы. Встреча в естественной среде становится личным открытием.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}03-wildlife.webp`,
    heroPosition: { x: 80, y: 55 },
    credit: 'Aleksandar Popovski / Unsplash',
    place: 'Пуэрто-Вьехо, Коста-Рика',
    accent: '#b6a35e',
    facts: [
      {
        value: '900+',
        label: 'видов птиц упоминает туристическое ведомство ICT',
      },
      {
        value: 'Кетцаль',
        label: 'одна из характерных птиц облачных лесов',
      },
      {
        value: 'Красный ара',
        label: 'наблюдения связаны, в частности, с Осой и районом Карары',
      },
    ],
  },
  {
    id: 'beaches',
    title: 'Пляжи',
    kicker: 'Выбрать свой берег и никуда не торопиться.',
    lead: 'Широкий песчаный берег, тень пальм, длинный горизонт. После насыщенных впечатлений пляж возвращает простое удовольствие: гулять босиком, слушать воду и оставлять время без обязательной программы.',
    body: [
      'Гуанакасте, центральный Тихий океан и Карибская сторона предлагают разные пейзажи и атмосферу.',
      'Здесь легко найти причину замедлиться: утренний берег, прогулка вдоль воды или вечер, который хочется целиком оставить океану.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}04-beach.webp`,
    heroPosition: { x: 75, y: 65 },
    credit: 'Atanas Malamov / Unsplash',
    place: 'Мануэль-Антонио, Коста-Рика',
    accent: '#68bdb6',
    facts: [
      {
        value: '2 побережья',
        label: 'Тихий океан и Карибское море в одной стране',
      },
      {
        value: 'Бухты',
        label: 'тихоокеанские бухты и карибские берега дают разные впечатления',
      },
      {
        value: 'Лес у воды',
        label: 'пляжи соседствуют с тропической растительностью',
      },
    ],
  },
  {
    id: 'ocean',
    title: 'Океан',
    kicker: 'Волны, солёный ветер и простор до горизонта.',
    lead: 'Выйти с доской навстречу волне, увидеть берег с лодки, заглянуть в подводный мир. У океана открывается ещё одна Коста-Рика — с рифами, солнечными бликами и совсем другим ритмом.',
    body: [
      'На тихоокеанском и карибском побережьях морской мир выглядит по-разному. Остров Каньо и карибские рифы показывают две его стороны.',
      'Даже обычная прогулка по воде меняет перспективу: лес, скалы и линия берега складываются в новый пейзаж.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}05-ocean.webp`,
    heroPosition: { x: 100, y: 50 },
    credit: 'Maria Belen Toso / Unsplash',
    place: 'Санта-Тереса, Коста-Рика',
    accent: '#74adc3',
    facts: [
      {
        value: 'Каньо',
        label: 'биологический резерват и известное место погружений',
      },
      {
        value: 'Рифы',
        label: 'экосистемы у Кауиты и Гандока-Мансанильо',
      },
      {
        value: 'Киты',
        label: 'миграции связаны с районом Марино-Бальена',
      },
    ],
  },
  {
    id: 'adventure',
    title: 'Приключения',
    kicker: 'Посмотреть на джунгли с неожиданного ракурса.',
    lead: 'Пролететь над зелёным пологом, почувствовать течение реки или пройти между кронами. Коста-Рика превращает активный отдых в способ увидеть природу, которую с обычной тропы легко не заметить.',
    body: [
      'У Монтеверде приключение начинается на высоте лесного полога. На реке главным становится движение воды и зелёные берега.',
      'Впечатления можно выбирать по своему темпераменту: больше скорости или больше времени, чтобы рассмотреть окружающий мир.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}06-adventure.webp`,
    heroPosition: { x: 50, y: 100 },
    credit: 'Angela Erick / Unsplash',
    place: 'Подвесные мосты Монтеверде, Коста-Рика',
    accent: '#96ab79',
    facts: [
      {
        value: 'Над лесом',
        label: 'зиплайны и подвесные мосты меняют точку обзора',
      },
      {
        value: 'Пакуаре',
        label: 'одна из рек страны для рафтинга',
      },
      {
        value: 'Свой ритм',
        label: 'от прогулок верхом до спусков по бурной воде',
      },
    ],
  },
  {
    id: 'coffee-cacao-cuisine',
    title: 'Вкус Коста-Рики',
    kicker: 'От кофейной ягоды до чашки, которую запомнишь.',
    lead: 'Аромат свежего кофе, сочные тропические фрукты и знакомство с местной кухней. Вкус помогает понять страну через простые вещи: землю, труд на ферме и гостеприимный стол.',
    body: [
      'У кофейных регионов свой характер. Знакомство с ягодой и обработкой зерна делает привычную чашку гораздо интереснее.',
      'Местная кухня продолжает эту историю: продукты, семейные привычки и способы приготовления рассказывают о повседневной жизни страны.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}07-coffee.webp`,
    heroPosition: { x: 40, y: 50 },
    credit: 'Chalo Garcia / Unsplash',
    place: 'Кофейная плантация, Коста-Рика',
    accent: '#b48a62',
    facts: [
      {
        value: '8 регионов',
        label: 'кофейные зоны, выделяемые институтом ICAFE',
      },
      {
        value: 'Спелая ягода',
        label: 'её отбор — часть соглашений о качестве кофейных регионов',
      },
      {
        value: 'Местный стол',
        label: 'кухня и сельскохозяйственные традиции входят в культуру сельской жизни',
      },
    ],
  },
  {
    id: 'history-cities',
    title: 'История и города',
    kicker: 'Театральный зал в столице и загадка каменных сфер.',
    lead: 'Театральный зал, городской квартал, древний каменный шар. Культурная Коста-Рика помогает связать сегодняшнюю жизнь с прошлым и увидеть за красивыми пейзажами людей, которые создавали эту страну.',
    body: [
      'В Сан-Хосе Национальный театр стал частью культурной жизни ещё в конце XIX века. Его архитектура приглашает задержаться и рассмотреть детали.',
      'На юге каменные сферы Дикиса открывают другую эпоху — историю доколумбовых обществ.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}08-history.jpg`,
    heroPosition: { x: 50, y: 50 },
    credit: 'AndSalx95 / Wikimedia Commons · CC BY-SA 4.0',
    place: 'Национальный театр, Сан-Хосе',
    accent: '#bc976c',
    facts: [
      {
        value: '1897',
        label: 'год открытия Национального театра в Сан-Хосе',
      },
      {
        value: '2014',
        label: 'каменные сферы Дикиса внесены в список Всемирного наследия',
      },
      {
        value: '4 памятника',
        label: 'археологические участки составляют объект наследия Дикиса',
      },
    ],
  },
  {
    id: 'local-life',
    title: 'Местная жизнь',
    kicker: 'Страна становится ближе за общим столом.',
    lead: 'Расписные повозки, небольшие фермы, ремесло и домашняя еда. За пределами открыточных видов начинается повседневная Коста-Рика — тёплая, разнообразная и интересная своими привычками и традициями.',
    body: [
      'Расписная повозка — узнаваемый образ сельского прошлого страны. В ремесленных деталях сохраняются навыки и истории нескольких поколений.',
      'Знакомство с фермами, кухней и местными традициями добавляет к впечатлениям от природы живой человеческий контекст.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}09-local-life.jpg`,
    heroPosition: { x: 40, y: 60 },
    credit: 'The LEAF Project / Wikimedia Commons · CC0',
    place: 'Сарчи, Коста-Рика',
    accent: '#b98565',
    facts: [
      {
        value: 'Carreta',
        label: 'традиция воловьих повозок признана наследием ЮНЕСКО',
      },
      {
        value: 'Ремесло',
        label: 'ручное производство и местная кухня — часть сельской культуры',
      },
      {
        value: 'Сообщества',
        label: 'знакомят гостей с собственными традициями и занятиями',
      },
    ],
  },
  {
    id: 'hot-springs',
    title: 'Термальные воды',
    kicker: 'Тёплая пауза среди тропической зелени.',
    lead: 'После лесной прогулки приятно просто остаться в тёплой воде и смотреть на зелень вокруг. У вулканов Коста-Рики расслабление становится частью пейзажа — спокойным завершением насыщенного дня.',
    body: [
      'Тепло воды напоминает о силах, которые сформировали эту землю. Здесь вулканическая история ощущается совсем иначе — без спешки и подъёмов.',
      'Такой вечер ценен сам по себе: тёплая вода, свежий воздух и время, которое не нужно заполнять делами.',
    ],
    image: `${BOOKLET_IMAGE_ROOT}10-hot-springs.webp`,
    heroPosition: { x: 50, y: 65 },
    credit: 'tatonomusic / Unsplash',
    place: 'Термальные источники Табакон, Коста-Рика',
    accent: '#8eb7a2',
    facts: [
      {
        value: 'Тепло Земли',
        label: 'горячие источники связаны с вулканической природой страны',
      },
      {
        value: 'Ареналь',
        label: 'один из районов, где ICT отмечает термальные источники',
      },
      {
        value: 'Медленный ритм',
        label: 'природа, термальные воды и спокойный отдых сочетаются в одной поездке',
      },
    ],
  },
];

export const BOOKLET_SOURCES: readonly BookletSource[] = [
  {
    id: 'oecd-biodiversity-2023',
    title:
      'Biodiversity conservation and sustainable use — Environmental Performance Reviews: Costa Rica 2023',
    publisher: 'OECD',
    url: 'https://www.oecd.org/en/publications/2023/10/oecd-environmental-performance-reviews-costa-rica-2023_b60596af/full-report/component-8.html',
    published: '2023-10-06',
  },
  {
    id: 'ict-volcanoes',
    title: 'Volcanoes in Costa Rica',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/volcanoes',
    published: null,
  },
  {
    id: 'ucr-rio-celeste-2013',
    title: 'Científicos de la UCR revelan misterio de río',
    publisher: 'Universidad de Costa Rica',
    url: 'https://www.ucr.ac.cr/noticias/2013/9/10/cientificos-de-la-ucr-revelan-misterio-de-rio.html',
    published: '2013-09-10',
  },
  {
    id: 'ict-birds-institutional',
    title: 'Desarrollo Turístico',
    publisher: 'Instituto Costarricense de Turismo',
    url: 'https://ict.go.cr/es/informacion-institucional/desarrollo-turistico.html',
    published: null,
  },
  {
    id: 'ict-birdwatching',
    title: 'Birdwatching',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/birdwatching',
    published: null,
  },
  {
    id: 'ict-beaches',
    title: 'Beaches and relaxation',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/beaches-and-relaxation',
    published: null,
  },
  {
    id: 'ict-beach-selection',
    title: 'The best beaches across Costa Rica',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/beaches-and-relaxation/best-beaches',
    published: null,
  },
  {
    id: 'ict-diving',
    title: 'Diving in Costa Rica',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/adventure/diving',
    published: null,
  },
  {
    id: 'ict-canopy',
    title: 'Ziplines, cable cars, and walkways',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/adventure/zipline-cable-car-and-walkways',
    published: null,
  },
  {
    id: 'ict-rafting',
    title: 'Whitewater Rafting in Costa Rica',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/adventure/rafting',
    published: null,
  },
  {
    id: 'ict-adventure',
    title: 'Adventure',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/adventure',
    published: null,
  },
  {
    id: 'icafe-regions',
    title: 'Las 8 Regiones Cafetaleras',
    publisher: 'Instituto del Café de Costa Rica',
    url: 'https://www.icafe.cr/nuestro-cafe/regiones-cafetaleras/las-8-regiones-cafetaleras/',
    published: null,
  },
  {
    id: 'national-theatre',
    title: 'Antecedentes',
    publisher: 'Teatro Nacional de Costa Rica',
    url: 'https://www.teatronacional.go.cr/Seccion/101/',
    published: null,
  },
  {
    id: 'unesco-diquis',
    title: 'Decision — Precolumbian Chiefdom Settlements with Stone Spheres of the Diquís (2014)',
    publisher: 'UNESCO World Heritage Committee',
    url: 'https://whc.unesco.org/en/decisions/6130/',
    published: '2014',
  },
  {
    id: 'ict-rural',
    title: 'Rural Tourism',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/rural-tourism',
    published: null,
  },
  {
    id: 'unesco-oxcart',
    title: 'Oxherding and Oxcart Traditions in Costa Rica',
    publisher: 'UNESCO Intangible Cultural Heritage',
    url: 'https://ich.unesco.org/en/RL/oxherding-and-oxcart-traditions-in-costa-rica-00103',
    published: '2008',
  },
  {
    id: 'ict-wellness',
    title: 'Wellness in Costa Rica',
    publisher: 'Instituto Costarricense de Turismo / Visit Costa Rica',
    url: 'https://www.visitcostarica.com/things-to-do/wellness-in-costa-rica',
    published: null,
  },
];

export const BOOKLET_REFERENCES: readonly BookletReference[] = [
  {
    id: 'volcanoes',
    title: 'Вулканы',
    interestId: '1',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}01-volcano.webp`,
      credit: 'Fabio Fistarol / Unsplash',
      place: 'Вулкан Ареналь, Коста-Рика',
      sourceUrl: 'https://images.unsplash.com/photo-1611223156134-07ade11dfe6a',
      license: 'Unsplash License',
      licenseUrl: 'https://unsplash.com/license',
    },
    sourceIds: ['ict-volcanoes'],
  },
  {
    id: 'forests-waterfalls',
    title: 'Леса и водопады',
    interestId: '2',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}02-forest-waterfall.webp`,
      credit: 'Victor Larracuente / Unsplash',
      place: 'Рио-Селесте, национальный парк Тенорио',
      sourceUrl: 'https://images.unsplash.com/photo-1668544732944-ac3f384f8e5f',
      license: 'Unsplash License',
      licenseUrl: 'https://unsplash.com/license',
    },
    sourceIds: ['oecd-biodiversity-2023', 'ucr-rio-celeste-2013', 'ict-canopy'],
  },
  {
    id: 'wildlife',
    title: 'Животные и птицы',
    interestId: '3',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}03-wildlife.webp`,
      credit: 'Aleksandar Popovski / Unsplash',
      place: 'Пуэрто-Вьехо, Коста-Рика',
      sourceUrl: 'https://unsplash.com/photos/a-sloth-is-hanging-on-a-tree-branch-PGteJuNIrBc',
      license: 'Unsplash License',
      licenseUrl: 'https://unsplash.com/license',
    },
    sourceIds: ['ict-birds-institutional', 'ict-birdwatching'],
  },
  {
    id: 'beaches',
    title: 'Пляжи',
    interestId: '4',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}04-beach.webp`,
      credit: 'Atanas Malamov / Unsplash',
      place: 'Мануэль-Антонио, Коста-Рика',
      sourceUrl: 'https://images.unsplash.com/photo-1536709017021-ce8f99c17e38',
      license: 'Unsplash License',
      licenseUrl: 'https://unsplash.com/license',
    },
    sourceIds: ['ict-beaches', 'ict-beach-selection'],
  },
  {
    id: 'ocean',
    title: 'Океан',
    interestId: '5',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}05-ocean.webp`,
      credit: 'Maria Belen Toso / Unsplash',
      place: 'Санта-Тереса, Коста-Рика',
      sourceUrl: 'https://images.unsplash.com/photo-1685816743223-25081c377e82',
      license: 'Unsplash License',
      licenseUrl: 'https://unsplash.com/license',
    },
    sourceIds: ['ict-diving'],
  },
  {
    id: 'adventure',
    title: 'Приключения',
    interestId: '6',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}06-adventure.webp`,
      credit: 'Angela Erick / Unsplash',
      place: 'Подвесные мосты Монтеверде, Коста-Рика',
      sourceUrl: 'https://unsplash.com/photos/people-walking-on-hanging-bridge-cWHAW_tjk7Q',
      license: 'Unsplash License',
      licenseUrl: 'https://unsplash.com/license',
    },
    sourceIds: ['ict-canopy', 'ict-rafting', 'ict-adventure'],
  },
  {
    id: 'coffee-cacao-cuisine',
    title: 'Вкус Коста-Рики',
    interestId: '7',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}07-coffee.webp`,
      credit: 'Chalo Garcia / Unsplash',
      place: 'Кофейная плантация, Коста-Рика',
      sourceUrl: 'https://images.unsplash.com/photo-1576758597367-2840b9dc1a2b',
      license: 'Unsplash License',
      licenseUrl: 'https://unsplash.com/license',
    },
    sourceIds: ['icafe-regions', 'ict-rural'],
  },
  {
    id: 'history-cities',
    title: 'История и города',
    interestId: '8',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}08-history.jpg`,
      credit: 'AndSalx95 / Wikimedia Commons · CC BY-SA 4.0',
      place: 'Национальный театр, Сан-Хосе',
      sourceUrl:
        'https://commons.wikimedia.org/wiki/File:National_Theatre_of_Costa_Rica_-_October_2023.jpg',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      changes: 'Масштабирование и кадрирование при отображении в интерфейсе.',
    },
    sourceIds: ['national-theatre', 'unesco-diquis'],
  },
  {
    id: 'local-life',
    title: 'Местная жизнь',
    interestId: '9',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}09-local-life.jpg`,
      credit: 'The LEAF Project / Wikimedia Commons · CC0',
      place: 'Сарчи, Коста-Рика',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Costa_Rica_Sarchi_ox_drawn_cart.jpg',
      license: 'CC0 1.0',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    },
    sourceIds: ['unesco-oxcart', 'ict-rural'],
  },
  {
    id: 'hot-springs',
    title: 'Термальные воды',
    interestId: '10',
    photo: {
      image: `${BOOKLET_IMAGE_ROOT}10-hot-springs.webp`,
      credit: 'tatonomusic / Unsplash',
      place: 'Термальные источники Табакон, Коста-Рика',
      sourceUrl: 'https://unsplash.com/photos/a-waterfall-in-a-tropical-area-EXAv35A0nPw',
      license: 'Unsplash License',
      licenseUrl: 'https://unsplash.com/license',
    },
    sourceIds: ['ict-volcanoes', 'ict-wellness'],
  },
];
