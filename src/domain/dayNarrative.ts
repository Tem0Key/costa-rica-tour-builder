import { INTEREST_LABELS } from './places';

const THEMES: Record<string, { title: string; experience: string; fit: string }> = {
  '1': {
    title: 'Горы и вулканические пейзажи',
    experience: 'горные виды и вулканические пейзажи',
    fit: 'знакомства с горными пейзажами',
  },
  '2': {
    title: 'Лесные прогулки и пейзажи у воды',
    experience: 'лесные прогулки и пейзажи у воды',
    fit: 'лесных прогулок',
  },
  '3': {
    title: 'Наблюдение за животными и птицами',
    experience: 'наблюдение за животными и птицами',
    fit: 'наблюдения за животными и птицами',
  },
  '4': {
    title: 'Побережье без спешки',
    experience: 'спокойный отдых у океана',
    fit: 'пляжного отдыха',
  },
  '5': {
    title: 'Океан и отдых на воде',
    experience: 'отдых у воды и водные занятия',
    fit: 'знакомства с океаном',
  },
  '6': {
    title: 'Активный день на природе',
    experience: 'активные прогулки на природе',
    fit: 'активного отдыха на природе',
  },
  '7': {
    title: 'Кофе, какао и местная кухня',
    experience: 'кофе, какао и местная кухня',
    fit: 'знакомства с кофе и местной кухней',
  },
  '8': {
    title: 'История и городские прогулки',
    experience: 'история и городские прогулки',
    fit: 'знакомства с историей',
  },
  '9': {
    title: 'Знакомство с местной жизнью',
    experience: 'знакомство с местной жизнью',
    fit: 'знакомства с местной жизнью',
  },
  '10': {
    title: 'Отдых у термальных источников',
    experience: 'отдых у термальных источников',
    fit: 'отдыха с термальными источниками',
  },
};

const SETTINGS: Record<string, string> = {
  central: 'Среди гор и городов Центральной долины',
  fortuna: 'У вулканических склонов Ла-Фортуны',
  monteverde: 'В горных лесах Monteverde',
  guanacaste: 'На побережье Гуанакасте',
  rincon: 'В горном районе Rincón de la Vieja',
  bijagua: 'Среди зелени и гор Бихагуа',
  sarapiqui: 'Среди лесов и рек Сарапики',
  tortuguero: 'Среди лесов и водоёмов Tortuguero',
  caribbean: 'На Карибском побережье',
  centralPacific: 'У лесов и побережья Manuel Antonio',
  uvita: 'На тихоокеанском побережье Увиты',
  osa: 'Среди природных пейзажей Оса',
  turrialba: 'В горном районе Турриальбы',
  dota: 'Среди горных пейзажей Дота',
};

const COMBINATIONS: Record<string, string> = {
  '1,2': 'Горные пейзажи и лесные прогулки',
  '1,10': 'Вулканические пейзажи и термальный отдых',
  '2,3': 'Лесной день и наблюдение за животными',
  '4,5': 'День на побережье',
  '7,9': 'Местная жизнь и вкусы региона',
  '8,9': 'История и местная жизнь',
};

export function exploreNarrative(
  regionId: string,
  regionLabel: string,
  interestIds: string[],
  priorityIds: string[],
): { title: string; summary: string; reason: string } {
  const themes = interestIds.map((id) => THEMES[id]).filter((theme) => Boolean(theme));
  const priorityMatches = interestIds.filter((id) => priorityIds.includes(id));
  const pair = interestIds
    .slice(0, 2)
    .sort((a, b) => Number(a) - Number(b))
    .join(',');
  const priorities = priorityMatches.map((id) => INTEREST_LABELS[id].toLocaleLowerCase('ru'));
  return {
    title: COMBINATIONS[pair] || themes[0]?.title || 'Знакомство с районом',
    summary: `${SETTINGS[regionId] || `В районе ${regionLabel}`}: ${themes.map((theme) => theme.experience).join('; ')}. Места уточним вместе.`,
    reason: priorities.length
      ? `Здесь делаем акцент на ${priorities.length === 1 ? 'вашем главном интересе' : 'главных для вас интересах'} — ${priorities.join(' и ')}.`
      : `Этот район подходит для ${themes.map((theme) => theme.fit).join(', ')}.`,
  };
}
