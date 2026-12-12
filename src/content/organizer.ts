export interface OrganizerProfile {
  name: string;
  role: string;
  introduction: string;
  photo?: { src: string; alt: string; width: number; height: number };
}

// Fill only with the organizer's approved public information.
export const ORGANIZER: OrganizerProfile = {
  name: 'Артем Шувалов',
  role: 'Организатор и сопровождающий в поездке',
  introduction: 'Постоянно живу в Коста-Рике в коста-риканской семье. Знаком с местной культурой.',
  photo: {
    src: 'assets/organizer/artem-shuvalov.webp',
    alt: 'Артем Шувалов — организатор и сопровождающий',
    width: 960,
    height: 1280,
  },
};

export const ORGANIZER_STEPS = [
  {
    title: 'Намечаем поездку',
    description:
      'Вы выбираете даты, главные интересы и удобный ритм. К предварительному плану добавляете свои пожелания.',
  },
  {
    title: 'Обсуждаем детали',
    description:
      'С организатором уточняете районы, переезды и занятия. Здесь можно рассказать о том, что конструктор ещё не учёл.',
  },
  {
    title: 'Согласуем маршрут',
    description:
      'После обсуждения уточняются дни, места и условия поездки. Предварительный план становится основой индивидуальной программы.',
  },
] as const;
