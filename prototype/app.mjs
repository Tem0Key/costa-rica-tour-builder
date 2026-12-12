import { generateTrip, countTripDays } from './planner.mjs';
import { renderMap } from './map.mjs';

const CATEGORY_NAMES = {
  '1': 'Вулканы и горы', '2': 'Леса и водопады', '3': 'Животные и птицы',
  '4': 'Пляжи и отдых', '5': 'Океан и вода', '6': 'Приключения',
  '7': 'Кофе, какао и кухня', '8': 'История и города', '9': 'Местная жизнь', '10': 'Термы и расслабление',
};
const STORAGE_KEY = 'cr-trip-prototype-v1';
const form = document.getElementById('trip-form');
const arrival = document.getElementById('arrival');
const departure = document.getElementById('departure');
const dateSummary = document.getElementById('date-summary');
const formError = document.getElementById('form-error');
const dayList = document.getElementById('day-list');
const map = document.getElementById('route-map');
const activeDay = document.getElementById('active-day');
const notes = document.getElementById('trip-notes');
const copyButton = document.getElementById('copy-route');
const downloadButton = document.getElementById('download-route');
const copyStatus = document.getElementById('copy-status');
const draftStatus = document.getElementById('draft-status');
let currentTrip = null;
let activeDayId = null;
let dirty = false;
const REGION_NAMES = { unknown: 'Уточню позже', central: 'Район Сан-Хосе', guanacaste: 'Гуанакасте' };
const PACE_NAMES = { relaxed: 'Спокойный', balanced: 'Сбалансированный', active: 'Больше впечатлений' };

function russianNumber(value, forms) {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 14) return `${value} ${forms[2]}`;
  const mod10 = value % 10;
  return `${value} ${forms[mod10 === 1 ? 0 : mod10 >= 2 && mod10 <= 4 ? 1 : 2]}`;
}
function durationLabel(days, nights) {
  return `${russianNumber(days, ['день', 'дня', 'дней'])} / ${russianNumber(nights, ['ночь', 'ночи', 'ночей'])}`;
}
function formatDate(value) {
  return new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
}
function readInputs() {
  return {
    arrival: arrival.value,
    departure: departure.value,
    interestIds: [...form.querySelectorAll('input[name="interest"]:checked')].map(input => input.value),
    startRegion: document.getElementById('start-region').value,
    endRegion: document.getElementById('end-region').value,
    pace: document.getElementById('pace').value,
  };
}
function updateDuration() {
  if (!arrival.value || !departure.value) {
    dateSummary.textContent = 'Дни прилёта и вылета входят в поездку.';
    return;
  }
  try {
    const result = countTripDays(arrival.value, departure.value);
    const days = typeof result === 'number' ? result : result.durationDays ?? result.days;
    const nights = typeof result === 'number' ? result - 1 : result.nights ?? days - 1;
    dateSummary.textContent = durationLabel(days, nights);
  } catch (error) {
    dateSummary.textContent = error.message;
  }
}
function remember() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ...readInputs() }));
    draftStatus.textContent = 'Выбор сохраняется в этом браузере. В прототипе — до 60 дней.';
  } catch {
    draftStatus.textContent = 'Браузер не сохранил выбор. В этой вкладке всё продолжает работать.';
  }
}
function restore() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!value || value.version !== 1) return;
    if (typeof value.arrival === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.arrival)) arrival.value = value.arrival;
    if (typeof value.departure === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.departure)) departure.value = value.departure;
    if (Array.isArray(value.interestIds)) form.querySelectorAll('[name="interest"]').forEach(input => { input.checked = value.interestIds.includes(input.value); });
    for (const [id, key, allowed] of [
      ['start-region', 'startRegion', ['unknown', 'central', 'guanacaste']],
      ['end-region', 'endRegion', ['unknown', 'central', 'guanacaste']],
      ['pace', 'pace', ['relaxed', 'balanced', 'active']],
    ]) if (allowed.includes(value[key])) document.getElementById(id).value = value[key];
    draftStatus.textContent = 'Восстановлен ваш выбор. Пожелания в браузере не сохраняются.';
  } catch {
    draftStatus.textContent = 'Сохранённый выбор недоступен. Можно составить новый маршрут.';
  }
}
function showError(message) {
  formError.textContent = message;
  formError.hidden = false;
}
function clearError() {
  formError.hidden = true;
  formError.textContent = '';
}
function create(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function warningList(warnings) {
  const list = document.createElement('ul');
  [...new Set(warnings)].forEach(warning => list.append(create('li', '', String(warning))));
  return list;
}
function chooseDay(id) {
  if (!currentTrip) return;
  const day = currentTrip.days.find(candidate => candidate.id === id);
  if (!day) return;
  activeDayId = id;
  dayList.querySelectorAll('.day-row').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.dayId === id)));
  activeDay.replaceChildren();
  activeDay.append(create('h3', '', `День ${day.dayNumber}. ${day.title}`));
  activeDay.append(create('p', '', `${formatDate(day.date)}. ${day.summary || ''}`));
  if (day.stops?.length) activeDay.append(create('p', 'day-location', `Примерные места: ${[...new Set(day.stops.map(stop => stop.label))].join(', ')}.`));
  if (day.warnings?.length) activeDay.append(warningList(day.warnings));
  renderMap(map, currentTrip, activeDayId, chooseDay);
}
function renderTrip(trip) {
  currentTrip = trip;
  dirty = false;
  document.getElementById('empty-itinerary').hidden = true;
  document.getElementById('trip-duration').textContent = durationLabel(trip.durationDays, trip.nights);
  document.getElementById('plan-status').textContent = 'Предварительный план';
  document.getElementById('map-state').textContent = 'Выберите день или точку на карте, чтобы посмотреть детали.';
  const coverage = document.getElementById('coverage');
  const uncovered = trip.uncoveredInterestIds || [];
  coverage.hidden = false;
  coverage.textContent = uncovered.length
    ? `В этот вариант не вошли: ${uncovered.map(id => CATEGORY_NAMES[id] || id).join(', ')}. Можно изменить интересы или увеличить поездку.`
    : 'В маршруте представлены все выбранные интересы.';
  dayList.replaceChildren();
  for (const day of trip.days) {
    const button = create('button', 'day-row');
    button.type = 'button';
    button.dataset.dayId = day.id;
    button.setAttribute('aria-pressed', 'false');
    button.append(create('span', 'day-number', day.dayNumber));
    const text = create('span', 'day-text');
    text.append(create('span', 'day-meta', formatDate(day.date)));
    text.append(create('span', 'day-title', day.title));
    text.append(create('span', 'day-summary', day.summary));
    button.append(text);
    button.addEventListener('click', () => chooseDay(day.id));
    dayList.append(button);
  }
  const warnings = document.getElementById('plan-warnings');
  warnings.replaceChildren();
  warnings.hidden = !(trip.warnings?.length);
  if (trip.warnings?.length) {
    warnings.append(create('h3', '', 'Что ещё уточнить'));
    warnings.append(warningList(trip.warnings));
  }
  copyButton.disabled = false;
  downloadButton.disabled = false;
  document.getElementById('copy-fallback').hidden = true;
  copyStatus.textContent = 'Скопируйте маршрут с пожеланиями для обсуждения. Автоматическая отправка пока не подключена.';
  chooseDay(trip.days.find(day => day.stops?.length)?.id || trip.days[0]?.id);
}
function generate() {
  clearError();
  const inputs = readInputs();
  try {
    const result = countTripDays(inputs.arrival, inputs.departure);
    const days = typeof result === 'number' ? result : result.durationDays ?? result.days;
    if (days > 60) throw new Error('В прототипе доступно до 60 дней. Это технический предел этой версии, а не ограничение туров.');
    if (!inputs.interestIds.length) throw new Error('Выберите хотя бы один интерес.');
    renderTrip(generateTrip(inputs));
    remember();
  } catch (error) {
    showError(error.message || 'Не получилось составить маршрут. Проверьте даты и выбранные интересы.');
  }
}
function routeText() {
  if (!currentTrip || dirty) return '';
  const inputs = currentTrip.inputs || readInputs();
  const names = (inputs.interestIds || readInputs().interestIds).map(id => CATEGORY_NAMES[id] || id);
  const text = [
    'Предварительный тур по Коста-Рике',
    `Прилёт: ${inputs.arrival}. Вылет: ${inputs.departure}.`,
    `Продолжительность: ${durationLabel(currentTrip.durationDays, currentTrip.nights)}.`,
    `Интересы: ${names.join(', ')}.`,
    `Район прилёта: ${REGION_NAMES[inputs.startRegion] || 'Уточню позже'}.`,
    `Район вылета: ${REGION_NAMES[inputs.endRegion] || 'Уточню позже'}.`,
    `Темп поездки: ${PACE_NAMES[inputs.pace] || 'Сбалансированный'}.`,
    '',
  ];
  currentTrip.days.forEach(day => {
    text.push(`День ${day.dayNumber}, ${day.date}: ${day.title}`, day.summary || '');
    if (day.stops?.length) text.push('Примерные места: ' + day.stops.map(stop => `${stop.label} (${stop.lat}, ${stop.lng}; ориентир района)`).join('; '));
    if (day.warnings?.length) text.push('Уточнить: ' + day.warnings.join('; '));
    text.push('');
  });
  if (currentTrip.uncoveredInterestIds?.length) text.push('Не вошли в этот вариант: ' + currentTrip.uncoveredInterestIds.map(id => CATEGORY_NAMES[id] || id).join(', '), '');
  if (currentTrip.warnings?.length) text.push('Открытые вопросы:', ...currentTrip.warnings, '');
  text.push('Пожелания туриста:', notes.value || 'Пока не добавлены.', '', 'Это примерный маршрут для обсуждения. Доступность программ и услуг не подтверждена.');
  return text.join('\n');
}
form.addEventListener('submit', event => { event.preventDefault(); generate(); });
form.addEventListener('change', () => {
  clearError();
  updateDuration();
  remember();
  if (currentTrip) {
    dirty = true;
    document.getElementById('plan-status').textContent = 'Выбор изменён — составьте маршрут заново';
    copyButton.disabled = true;
    downloadButton.disabled = true;
    document.getElementById('copy-fallback').hidden = true;
    copyStatus.textContent = 'Сначала обновите маршрут: даты или интересы изменились. Ваши пожелания сохранены в этой вкладке.';
  }
});
document.getElementById('load-example').addEventListener('click', () => {
  arrival.value = '2027-03-01';
  departure.value = '2027-03-07';
  form.querySelectorAll('[name="interest"]').forEach(input => { input.checked = ['1', '2', '3', '4', '7'].includes(input.value); });
  document.getElementById('start-region').value = 'central';
  document.getElementById('end-region').value = 'central';
  updateDuration();
  generate();
});
copyButton.addEventListener('click', async () => {
  const text = routeText();
  if (!text) return;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
    copyStatus.textContent = 'Маршрут и все пожелания скопированы. Ничего не отправлено.';
    document.getElementById('copy-fallback').hidden = true;
  } catch {
    document.getElementById('copy-text').value = text;
    document.getElementById('copy-fallback').hidden = false;
    copyStatus.textContent = 'Браузер не разрешил копирование. Выделите текст в поле ниже и скопируйте вручную.';
  }
});
downloadButton.addEventListener('click', () => {
  const text = routeText();
  if (!text) return;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'costa-rica-route.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  copyStatus.textContent = 'Текст маршрута и пожеланий подготовлен для скачивания.';
});
restore();
updateDuration();
renderMap(map, null, null, chooseDay);
