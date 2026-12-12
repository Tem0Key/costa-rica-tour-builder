import type { TripStyleData, TourPageData } from '../integrations/navigation-types';

const ROOT = import.meta.env.BASE_URL;
const BOOKLET = `${ROOT}assets/booklet/`;
const TOURS = `${ROOT}assets/tours/`;

export const STANDARD_TOUR_IDS = ['calm', 'balanced', 'active'] as const;
export type StandardTourId = (typeof STANDARD_TOUR_IDS)[number];

export const LANDING_PHOTO = {
  image: `${TOURS}drake-bay-hero.webp`,
  alt: 'Бирюзовый океан и тропический лес на побережье бухты Дрейка в Коста-Рике',
  caption: 'Бухта Дрейка, Коста-Рика',
  credit: 'Florian Delée / Unsplash',
  sourceUrl:
    'https://unsplash.com/photos/an-aerial-view-of-a-beach-and-a-forested-area-ea8lrXZ3KTM',
  license: 'Unsplash License',
  licenseUrl: 'https://unsplash.com/license',
};

const PHOTOS = {
  calm: {
    image: `${TOURS}uvita-calm.webp`,
    caption: 'Вечернее побережье Увиты, Коста-Рика',
    credit: 'Bernd Dittrich / Unsplash',
  },
  active: {
    image: `${TOURS}rafting-active.webp`,
    caption: 'Рафтинг · фото Outward Bound Costa Rica',
    credit: 'Outward Bound Costa Rica / Unsplash',
  },
  volcano: {
    image: `${BOOKLET}01-volcano.webp`,
    caption: 'Вулкан Ареналь, Коста-Рика',
    credit: 'Fabio Fistarol / Unsplash',
  },
  forest: {
    image: `${BOOKLET}02-forest-waterfall.webp`,
    caption: 'Рио-Селесте, Коста-Рика',
    credit: 'Victor Larracuente / Unsplash',
  },
  wildlife: {
    image: `${BOOKLET}03-wildlife.webp`,
    caption: 'Пуэрто-Вьехо, Коста-Рика',
    credit: 'Aleksandar Popovski / Unsplash',
  },
  beach: {
    image: `${BOOKLET}04-beach.webp`,
    caption: 'Мануэль-Антонио, Коста-Рика',
    credit: 'Atanas Malamov / Unsplash',
  },
  ocean: {
    image: `${BOOKLET}05-ocean.webp`,
    caption: 'Санта-Тереса, Коста-Рика',
    credit: 'Maria Belen Toso / Unsplash',
  },
  bridge: {
    image: `${BOOKLET}06-adventure.webp`,
    caption: 'Подвесные мосты Монтеверде, Коста-Рика',
    credit: 'Angela Erick / Unsplash',
  },
  coffee: {
    image: `${BOOKLET}07-coffee.webp`,
    caption: 'Кофейная плантация, Коста-Рика',
    credit: 'Chalo Garcia / Unsplash',
  },
  thermal: {
    image: `${BOOKLET}10-hot-springs.webp`,
    caption: 'Термальные источники Табакон, Коста-Рика',
    credit: 'tatonomusic / Unsplash',
  },
};

export const INTRO_IMAGES = [
  PHOTOS.volcano.image,
  PHOTOS.forest.image,
  PHOTOS.beach.image,
  PHOTOS.wildlife.image,
  PHOTOS.coffee.image,
  PHOTOS.thermal.image,
  PHOTOS.bridge.image,
  PHOTOS.ocean.image,
];

export const TRIP_STYLES: readonly TripStyleData[] = [
  {
    id: 'calm',
    label: 'Спокойный',
    title: 'В ритме океана',
    pace: 1,
    text: 'Побережье, тёплая вода и время для себя. Больше отдыха и коротких прогулок, меньше спешки.',
    tags: ['Пляжи', 'Термальные воды', 'Неспешно'],
    cta: 'Посмотреть тур',
    image: PHOTOS.calm.image,
    credit: PHOTOS.calm.credit,
  },
  {
    id: 'balanced',
    label: 'Сбалансированный',
    title: 'Всего понемногу',
    pace: 2,
    text: 'Вулканические пейзажи, лесные тропы и дни у океана. Новые впечатления чередуются со спокойными паузами.',
    tags: ['Вулкан', 'Лес', 'Океан'],
    cta: 'Посмотреть тур',
    image: PHOTOS.beach.image,
    credit: PHOTOS.beach.credit,
  },
  {
    id: 'active',
    label: 'Активный',
    title: 'Навстречу приключениям',
    pace: 3,
    text: 'Подвесные мосты, тропы и речные приключения. Для тех, кому интереснее узнавать страну в движении.',
    tags: ['Тропы', 'Мосты', 'Рафтинг'],
    cta: 'Посмотреть тур',
    image: PHOTOS.active.image,
    credit: PHOTOS.active.credit,
  },
  {
    id: 'custom',
    label: 'Свой маршрут',
    title: 'По вашим интересам',
    pace: 0,
    kind: 'custom',
    text: 'Выберите интересы и даты. Соберём индивидуальное направление поездки и обсудим все пожелания.',
    tags: ['Свои даты', 'Свои приоритеты', 'Индивидуально'],
    cta: 'Собрать маршрут',
    image: PHOTOS.forest.image,
    credit: PHOTOS.forest.credit,
  },
  {
    id: 'booklet',
    kind: 'booklet',
    label: 'Узнать страну',
    title: 'Коста-Рика ближе',
    pace: 0,
    text: 'Полистайте книжку о Коста-Рике. Десять тем, фотографии и идеи для будущей поездки.',
    tags: ['Природа', 'Культура', 'Вдохновение'],
    cta: 'Открыть книжку',
    image: PHOTOS.volcano.image,
    credit: PHOTOS.volcano.credit,
  },
];

export const STANDARD_TOURS: Record<StandardTourId, TourPageData> = {
  calm: {
    id: 'calm',
    label: 'Спокойный тур',
    accent: '#337d79',
    hero: {
      type: 'Спокойный',
      ...PHOTOS.calm,
      kicker: 'Предварительная программа',
      title: 'Время никуда не спешить',
      text: [
        'Долго смотреть на океан, гулять у воды и оставлять место для простых удовольствий. Поездка, в которой отдых задаёт ритм.',
        'Этот вариант знакомит с настроением тура. Точные дни, переезды и занятия согласуем после обсуждения ваших пожеланий.',
      ],
      facts: [
        { v: 'Неспешно', k: 'главное — отдых' },
        { v: 'Океан', k: 'больше времени у воды' },
        { v: 'Ваш ритм', k: 'нагрузку обсудим' },
      ],
    },
    sections: [
      {
        kicker: 'Побережье',
        title: 'Дни у океана',
        ...PHOTOS.beach,
        text: 'Мануэль-Антонио — образ отдыха среди зелени и морского воздуха. В предварительном плане оставляем время для берега и спокойных прогулок.',
        facts: [{ v: 'Пауза', k: 'время без плотного расписания' }],
      },
      {
        kicker: 'Увита',
        title: 'Свой ритм у воды',
        ...PHOTOS.calm,
        text: 'Побережье, неспешное утро и вечерний свет над океаном. Здесь хочется задержаться и дать впечатлениям накопиться самим.',
        facts: [{ v: 'Медленнее', k: 'больше времени в одном районе' }],
      },
      {
        kicker: 'Ареналь',
        title: 'Тёплый вечер среди зелени',
        ...PHOTOS.thermal,
        text: 'Термальные воды добавляют поездке спокойную паузу. Конкретное место и время посещения подберём при обсуждении программы.',
        facts: [{ v: 'Тепло', k: 'природа и расслабление' }],
      },
    ],
    cta: {
      kicker: 'Спокойный тур · предварительная программа',
      title: 'Когда хочется поехать?',
      button: 'Выбрать месяц',
      back: 'Выбрать другой тур',
      image: PHOTOS.calm.image,
      credit: PHOTOS.calm.credit,
    },
  },
  balanced: {
    id: 'balanced',
    label: 'Сбалансированный тур',
    accent: '#33745c',
    hero: {
      type: 'Сбалансированный',
      ...PHOTOS.beach,
      kicker: 'Предварительная программа',
      title: 'Лес, вулкан и океан',
      text: [
        'Увидеть разные стороны Коста-Рики: вулканический пейзаж, лес на уровне крон и берег, на котором приятно остаться подольше.',
        'Чередуем открытия и отдых. Порядок мест и продолжительность остановок уточним вместе с вами.',
      ],
      facts: [
        { v: 'Баланс', k: 'открытия и спокойные паузы' },
        { v: 'Природа', k: 'разные пейзажи' },
        { v: 'Океан', k: 'время для отдыха' },
      ],
    },
    sections: [
      {
        kicker: 'Ареналь',
        title: 'Почувствовать масштаб природы',
        ...PHOTOS.volcano,
        text: 'Вулкан над лесом задаёт поездке выразительное начало. Прогулки и свободное время позволяют рассмотреть этот пейзаж без спешки.',
        facts: [{ v: 'Вулкан', k: 'пейзаж как отдельное впечатление' }],
      },
      {
        kicker: 'Монтеверде',
        title: 'Лес с новой точки зрения',
        ...PHOTOS.bridge,
        text: 'Кроны над тропой, влажный воздух и подвесные мосты. Лесной район добавляет к поездке совсем другой свет, звуки и настроение.',
        facts: [{ v: 'Среди крон', k: 'прогулки и наблюдение' }],
      },
      {
        kicker: 'Мануэль-Антонио',
        title: 'Оставить время океану',
        ...PHOTOS.beach,
        text: 'После новых впечатлений хочется простой прогулки у воды. В этой части предварительного плана оставляем место берегу и отдыху.',
        facts: [{ v: 'Побережье', k: 'пауза после открытий' }],
      },
    ],
    cta: {
      kicker: 'Сбалансированный тур · предварительная программа',
      title: 'Когда хочется поехать?',
      button: 'Выбрать месяц',
      back: 'Выбрать другой тур',
      image: PHOTOS.beach.image,
      credit: PHOTOS.beach.credit,
    },
  },
  active: {
    id: 'active',
    label: 'Активный тур',
    accent: '#966847',
    hero: {
      type: 'Активный',
      ...PHOTOS.active,
      kicker: 'Предварительная программа',
      title: 'Узнать страну в движении',
      text: [
        'Пройти по тропе у вулкана, посмотреть на лес с подвесного моста и почувствовать течение реки. Поездка для любопытства и энергии.',
        'Это направление программы. Подходящие активности и нагрузку обсудим с учётом вашего опыта и условий поездки.',
      ],
      facts: [
        { v: 'Движение', k: 'больше активных впечатлений' },
        { v: 'Разный опыт', k: 'тропы, лес и вода' },
        { v: 'Ваш уровень', k: 'нагрузку согласуем' },
      ],
    },
    sections: [
      {
        kicker: 'Ареналь',
        title: 'Выйти навстречу пейзажу',
        ...PHOTOS.volcano,
        text: 'Вулканический район предлагает другой масштаб прогулки. Подберём доступные тропы и темп, которые подходят вашей группе.',
        facts: [{ v: 'Тропы', k: 'характер маршрута обсудим' }],
      },
      {
        kicker: 'Монтеверде',
        title: 'Посмотреть на лес сверху',
        ...PHOTOS.bridge,
        text: 'Подвесные мосты меняют привычную точку обзора. Кроны, глубина леса и движение по тропе становятся частью впечатления.',
        facts: [{ v: 'Над лесом', k: 'новая перспектива' }],
      },
      {
        kicker: 'Речные приключения',
        title: 'Поймать течение',
        ...PHOTOS.active,
        text: 'В предварительном направлении рассматриваем речной район Сарапики. Конкретную активность, реку и допустимую нагрузку подтвердим отдельно.',
        facts: [{ v: 'Вода', k: 'занятия по опыту и условиям' }],
      },
    ],
    cta: {
      kicker: 'Активный тур · предварительная программа',
      title: 'Когда хочется поехать?',
      button: 'Выбрать месяц',
      back: 'Выбрать другой тур',
      image: PHOTOS.bridge.image,
      credit: PHOTOS.bridge.credit,
    },
  },
};

export const NAVIGATION_PHOTO_CREDITS = [
  LANDING_PHOTO,
  {
    ...PHOTOS.calm,
    sourceUrl:
      'https://unsplash.com/photos/an-aerial-view-of-a-beach-and-a-body-of-water-v0Qm7BfQZIs',
    license: 'Unsplash License',
    licenseUrl: 'https://unsplash.com/license',
  },
  {
    ...PHOTOS.active,
    sourceUrl:
      'https://unsplash.com/photos/a-group-of-people-riding-a-raft-down-a-river-a9VTq7HvSdg',
    license: 'Unsplash License',
    licenseUrl: 'https://unsplash.com/license',
  },
];
