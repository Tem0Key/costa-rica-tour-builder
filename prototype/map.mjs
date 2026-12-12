const NS = 'http://www.w3.org/2000/svg';
const BOUNDS = { west: -86.2, east: -82.5, south: 8.0, north: 11.35 };
const WIDTH = 700;
const HEIGHT = 600;
let boundaryPromise;

function element(name, attributes = {}, text) {
  const node = document.createElementNS(NS, name);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
  if (text !== undefined) node.textContent = text;
  return node;
}

function project(lng, lat) {
  return [
    (lng - BOUNDS.west) / (BOUNDS.east - BOUNDS.west) * WIDTH,
    (BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south) * HEIGHT,
  ];
}

function geometryPath(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  if (!polygons.length) throw new Error('В данных отсутствует граница страны.');
  return polygons.flatMap(polygon => polygon.map(ring => ring.map(([lng, lat], index) => {
    const [x, y] = project(lng, lat);
    return `${index ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(' ') + ' Z')).join(' ');
}

function groupStops(trip) {
  const groups = new Map();
  for (const day of trip?.days || []) {
    for (const stop of day.stops || []) {
      if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) continue;
      const key = stop.placeId || `${stop.lat},${stop.lng}`;
      if (!groups.has(key)) groups.set(key, { ...stop, days: [] });
      const group = groups.get(key);
      if (!group.days.some(existing => existing.id === day.id)) group.days.push(day);
    }
  }
  return [...groups.values()];
}

export async function renderMap(container, trip, activeDayId, onSelectDay) {
  const renderKey = String((Number(container.dataset.renderKey) || 0) + 1);
  container.dataset.renderKey = renderKey;
  try {
    boundaryPromise ||= import('./boundary.mjs');
    const { COUNTRY_GEOJSON } = await boundaryPromise;
    if (container.dataset.renderKey !== renderKey) return;
    const feature = COUNTRY_GEOJSON.type === 'FeatureCollection' ? COUNTRY_GEOJSON.features.find(item => item.geometry) : COUNTRY_GEOJSON;
    const stage = document.createElement('div');
    stage.className = 'map-stage';
    const svg = element('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: 'img', 'aria-labelledby': 'country-map-title country-map-desc' });
    svg.append(element('title', { id: 'country-map-title' }, 'Коста-Рика: примерные районы поездки'));
    svg.append(element('desc', { id: 'country-map-desc' }, 'Схематичная географическая карта по границе Natural Earth. Номера соответствуют дням маршрута. Линии не обозначают автомобильную дорогу.'));
    svg.append(element('path', { d: geometryPath(feature.geometry), class: 'country-outline', 'fill-rule': 'evenodd' }));
    svg.append(element('text', { x: 105, y: 465, class: 'map-ocean-label' }, 'Тихий океан'));
    svg.append(element('text', { x: 455, y: 110, class: 'map-ocean-label' }, 'Карибское море'));
    if (!trip) svg.append(element('text', { x: 265, y: 290, class: 'map-country-label' }, 'Коста-Рика'));
    const points = (trip?.days || []).flatMap(day => day.stops || []).filter(stop => Number.isFinite(stop.lat) && Number.isFinite(stop.lng));
    const consecutive = points.filter((point, index) => !index || point.placeId !== points[index - 1].placeId);
    if (consecutive.length > 1) {
      const coordinates = consecutive.map(stop => project(stop.lng, stop.lat).join(',')).join(' ');
      svg.append(element('polyline', { points: coordinates, class: 'route-line', 'aria-hidden': 'true' }));
    }
    stage.append(svg);
    for (const group of groupStops(trip)) {
      const [x, y] = project(group.lng, group.lat);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'map-marker';
      const currentIndex = group.days.findIndex(day => day.id === activeDayId);
      button.classList.toggle('is-active', currentIndex !== -1);
      button.setAttribute('aria-pressed', String(currentIndex !== -1));
      const numbers = group.days.map(day => day.dayNumber);
      button.setAttribute('aria-label', `${group.label}. ${numbers.length > 1 ? 'Дни' : 'День'} ${numbers.join(', ')}. Нажмите для выбора дня.`);
      button.title = `${group.label}: ${numbers.length > 1 ? 'дни' : 'день'} ${numbers.join(', ')}`;
      button.style.left = `${x / WIDTH * 100}%`;
      button.style.top = `${y / HEIGHT * 100}%`;
      const label = document.createElement('span');
      label.textContent = numbers.length <= 2 ? numbers.join(', ') : `${numbers[0]}+${numbers.length - 1}`;
      button.append(label);
      button.addEventListener('click', () => {
        const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % group.days.length;
        onSelectDay(group.days[nextIndex].id);
      });
      stage.append(button);
    }
    container.replaceChildren(stage);
    container.removeAttribute('data-map-error');
  } catch {
    if (container.dataset.renderKey !== renderKey) return;
    container.dataset.mapError = 'true';
    const message = document.createElement('p');
    message.className = 'notice';
    message.textContent = 'Карта сейчас недоступна. Все места и дни остаются в списке маршрута ниже.';
    container.replaceChildren(message);
  }
}
