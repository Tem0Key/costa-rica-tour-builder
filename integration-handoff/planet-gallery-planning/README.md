# planet-gallery — инструкция по интеграции (для разработчика или ИИ-агента)

`<planet-gallery>` — 3D-«планета» из карточек. Её можно вращать с инерцией в любом направлении, приближать к карточке кликом или колесом и выбирать несколько карточек долгим нажатием. У выбранных карточек есть приоритет: первые N — «основной выбор», остальные — «дополнительно».

Это **один файл `planet-gallery.js`**: стандартный Web Component на чистом JS, без зависимостей, сборки, WebGL и сетевых запросов, кроме необязательной загрузки Google Fonts. Работает в любом фреймворке и на обычном HTML. Только для браузера (SSR не поддерживается).

---

## 1. Минимальное подключение

```html
<script src="/static/planet-gallery.js" defer></script>

<planet-gallery id="planet" style="height: 100vh"></planet-gallery>

<script>
  customElements.whenDefined('planet-gallery').then(() => {
    const planet = document.getElementById('planet');
    planet.items = [
      { id: 'p1', title: 'Закат на пирсе', category: 'ЗАКАТ', image: '/img/p1.jpg', description: 'Текст…' },
      { id: 'p2', title: 'Обсерватория',   category: 'КОСМОС', image: '/img/p2.jpg' }
      // …
    ];
    planet.addEventListener('selectionchange', (e) => {
      console.log(e.detail.ids, e.detail.main, e.detail.extra);
    });
  });
</script>
```

**Важно:**
- **Компоненту нужна высота.** По умолчанию она 640 px. Задайте свою через CSS (`height: 100vh`, `height: 700px`, или пусть он растягивается во flex/grid-контейнере). Ширина берётся из контейнера.
- `items` задаётся **JS-свойством**, а не атрибутом.
- Компонент сам подстраивается под размер: на ширине **меньше 820 px** включается мобильная раскладка. Выбранные карточки становятся лентой сверху, описание — шторкой снизу.

---

## 2. Формат данных `items`

```ts
type PlanetItem = {
  id: string | number;          // обязателен, уникален
  title?: string;               // заголовок (панель описания, подпись, список выбранных)
  category?: string;            // короткая метка, например 'КОСМОС'
  image?: string;               // URL картинки (лучше квадратная, 300–600 px). Можно data: URL
  background?: string;          // CSS-фон, если картинки нет (иначе цвет подбирается по id)
  description?: string;         // текст; абзацы разделяются пустой строкой "\n\n"
  tags?: string[];              // чипы под заголовком
  meta?: { label: string; value: string }[];   // сетка «ключ — значение» в описании
  [key: string]: any;           // любые ваши поля — вернутся в событиях как есть
};
```

- Весь текст выводится через `textContent`, поэтому HTML в данных не исполняется (защита от XSS).
- Картинки грузятся лениво (`loading="lazy"`).
- Если карточек меньше, чем мест на планете, они **повторяются**, чтобы планета была заполнена. Выбор привязан к `id`, поэтому все копии подсвечиваются вместе. Чтобы отключить повторы, добавьте атрибут `no-repeat`. Если карточек много, радиус планеты растёт автоматически. Комфортный объём — до ~300 карточек.

---

## 3. API

| Что | Тип | Описание |
|---|---|---|
| `el.items` | get/set | массив карточек (см. выше); установка пересобирает планету, выбор фильтруется по существующим id |
| `el.selected` | get/set | массив id в порядке приоритета; установка **не** вызывает `selectionchange` |
| `el.labels` | get/set | тексты интерфейса (см. §6) |
| `el.focusItem(id)` | метод | повернуть планету к карточке и приблизить |
| `el.zoomOut()` | метод | отдалить |
| `el.clearSelection()` | метод | очистить выбор (вызывает `selectionchange`) |
| `el.plan(opts)` | метод → `Promise` | запустить анимацию «проектировки отпуска» на месте планеты (см. §4а) |
| `el.resetPlanning()` | метод | убрать итог проектировки и вернуть планету |

### Атрибуты
| Атрибут | По умолчанию | Описание |
|---|---|---|
| `main-count="2"` | 2 | сколько первых выбранных считаются «основным выбором» |
| `hold-ms="900"` | 900 | длительность удержания для выбора, мс |
| `no-idle` | — | отключить медленный дрейф планеты в покое |
| `no-repeat` | — | не повторять карточки |
| `no-fonts` | — | не подгружать Google Fonts (Inter, JetBrains Mono, Cormorant Garamond) |

### События (всплывают, `composed: true`)
```js
el.addEventListener('selectionchange', (e) => {
  e.detail.ids;    // ['p3','p1','p7']      — порядок = приоритет
  e.detail.main;   // [item, item]          — первые main-count (объекты из items)
  e.detail.extra;  // [item, ...]           — остальные
});
el.addEventListener('focuschange', (e) => {
  e.detail.item;   // карточка в фокусе (приближена) или null
});
el.addEventListener('planningdone', (e) => {
  e.detail;        // { start, end, ids, main, extra } — проектировка завершена
});
el.addEventListener('planningreset', () => {
  // пользователь нажал «Изменить выбор» на итоговом экране — планета вернулась
});
```
`selectionchange` срабатывает, когда карточку выбрали или убрали, при перестановке, очистке и удалении крестиком.

---

## 4. Взаимодействие (уже реализовано)

- **Тянуть** — вращение по любой оси с инерцией. В покое планета медленно дрейфует.
- **Клик по карточке** — планета поворачивается и приближает её. Карточка плавно выдвигается и увеличивается, а при переходе к другой быстрее опускается обратно.
- **В приближении** клик по соседней карточке (или в зазор рядом с ней) переводит фокус. Клик далеко от карточек отдаляет.
- **Колесо вверх** — приблизить, **вниз** — отдалить. Прокрутка страницы над планетой при этом блокируется.
- **Зажать карточку в фокусе на ~1 с** — кольцо загрузки, затем карточка выбрана: она светится, а её копия улетает в панель. Повторное удержание убирает карточку (кольцо красное).
- **Панель «Выбрано»** — перетаскивание за ручку ⋮⋮ меняет приоритет. Первые `main-count` — «Основной выбор», остальные — «Дополнительно». Клик по карточке в панели — показать её на планете, × — убрать.
- **Клавиатура** (сцена в фокусе через Tab): стрелки вращают планету, а в приближении переходят к соседней карточке; Enter/Space приближает или выбирает; Esc отдаляет. На ручке в панели ↑↓ (←→ на мобильном) меняют порядок.

---

## 4а. Проектировка отпуска (анимация после подтверждения)

Когда пользователь выбрал карточки и подтвердил даты, вызовите `el.plan(...)`. На месте планеты проиграется анимация:

1. **~0,5 с** — планета растворяется (размытие, увеличение, исчезновение), панели скрываются. Выбранные карточки вылетают из панели «Выбрано» на орбиту.
2. **`duration` (по умолчанию 1,5 с)** — каркасный глобус вращается, по нему проходит сканирующая полоса. От каждой карточки к точке на глобусе тянется луч-проекция: у основных сплошной, у дополнительных пунктирный. Кольцо прогресса заполняется, в центре проценты считают от 0 до 100 и показаны даты.
3. **~0,6 с** — кольцо вспыхивает, карточки стягиваются в центр, глобус схлопывается. Появляется итог-заглушка: рисующаяся галочка, «Отпуск спроектирован», даты, миниатюры выбора и кнопка «Изменить выбор».

```js
const result = await planet.plan({
  start: '2026-12-12',        // ISO-даты (например, из compass-date-picker: picker.value.start)
  end:   '2026-12-19',
  nights: 7,                  // необязательно — посчитается из дат
  duration: 1500,             // длительность основной фазы, мс (минимум 600)
  showResult: true            // false — не показывать итог-заглушку (покажете свой экран сами)
});
// result = { start, end, ids, main: [item], extra: [item] }
```

- Во время анимации ввод на планете заблокирован. Повторный вызов `plan()` возвращает тот же Promise.
- `prefers-reduced-motion` укорачивает анимацию вдвое.
- Сейчас итог — это заглушка. Чтобы показать свой следующий экран, вызовите `plan({ showResult: false })`, дождитесь Promise или события `planningdone` и выполните переход.

### Связка с `compass-date-picker` (см. `demo.html`)
```js
let datesOk = false;
const sync = () => { goBtn.disabled = !(datesOk && planet.selected.length > 0); };
picker.addEventListener('confirm', () => { datesOk = true; sync(); });
picker.addEventListener('change', (e) => { datesOk = e.detail.step === 'done'; sync(); });
planet.addEventListener('selectionchange', sync);

goBtn.addEventListener('click', async () => {
  const v = picker.value;                     // { start, end, nights }
  dock.classList.add('hidden');               // спрятать пикер и кнопку на время анимации
  const res = await planet.plan({ start: v.start, end: v.end, nights: v.nights });
  // → сохранить на бэкенде / перейти дальше
});
planet.addEventListener('planningreset', () => dock.classList.remove('hidden'));
```

---

## 5. Интеграция во фреймворки

### React / Next.js
```jsx
'use client';
import { useEffect, useRef } from 'react';
import './planet-gallery.js'; // или <Script src="/planet-gallery.js" /> в Next.js

export default function Planet({ items, selected, onSelectionChange }) {
  const ref = useRef(null);

  useEffect(() => { if (ref.current) ref.current.items = items; }, [items]);
  useEffect(() => { if (ref.current && selected) ref.current.selected = selected; }, [selected]);

  useEffect(() => {
    const el = ref.current;
    const h = (e) => onSelectionChange?.(e.detail);
    el.addEventListener('selectionchange', h);
    return () => el.removeEventListener('selectionchange', h);
  }, [onSelectionChange]);

  return <planet-gallery ref={ref} main-count="2" style={{ display: 'block', height: '100vh' }} />;
}
```
- В Next.js компонент должен быть клиентским (`'use client'`), иначе файл может выполниться на сервере. Можно также подключить через `dynamic(() => import(...), { ssr: false })`.
- В TypeScript добавьте объявление JSX:
  `declare global { namespace JSX { interface IntrinsicElements { 'planet-gallery': any } } }`.
- **Не передавайте `selected` при каждом рендере заново.** Это перезапишет то, что пользователь только что переставил. Задавайте `selected` только при загрузке сохранённого выбора.

### Vue 3
```vue
<template>
  <planet-gallery ref="planet" main-count="2" style="height:100vh" @selectionchange="onSel" />
</template>
<script setup>
import { ref, onMounted, watch } from 'vue';
import './planet-gallery.js';
const props = defineProps({ items: Array });
const planet = ref(null);
onMounted(() => { planet.value.items = props.items; });
watch(() => props.items, (v) => { planet.value.items = v; });
const onSel = (e) => { /* e.detail.ids, e.detail.main, e.detail.extra */ };
</script>
```
`vite.config.js`: `vue({ template: { compilerOptions: { isCustomElement: (t) => t === 'planet-gallery' } } })`.

### Svelte / Angular / прочее
Подключите скрипт, задайте `el.items = …` после монтирования и слушайте `selectionchange`. Для Angular добавьте `CUSTOM_ELEMENTS_SCHEMA`.

---

## 6. Тексты и оформление

### Тексты (`el.labels`, можно передать часть ключей)
```js
planet.labels = {
  selected: 'ВЫБРАНО', clear: 'Очистить', main: 'ОСНОВНОЙ ВЫБОР', extra: 'ДОПОЛНИТЕЛЬНО',
  empty: 'Приблизьте карточку и зажмите её ~1 секунду, чтобы добавить сюда',
  card: 'КАРТОЧКА', holdHint: 'Зажмите карточку ~1 секунду, чтобы выбрать',
  inMain: 'Основной выбор', inExtra: 'Дополнительно', holdRemove: 'Зажмите снова, чтобы убрать',
  help: 'ТЯНИТЕ — ВРАЩАТЬ · КЛИК — ПРИБЛИЗИТЬ · КОЛЕСО ↑ / ↓ — ЗУМ · ЗАЖМИТЕ — ВЫБРАТЬ',
  move: 'Переместить', open: 'Открыть', remove: 'Убрать', stage: 'Галерея карточек',
  planning: 'ПРОЕКТИРУЕМ ОТПУСК', planned: 'Отпуск спроектирован', edit: 'Изменить выбор',
  months: ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'],
  nights: (n) => n + ' ночей'   // функция склонения
};
```

### Цвета и шрифты (CSS-переменные на элементе)
```css
planet-gallery {
  --pg-accent: #F2B544;              /* свечение выбранных, кольцо, «основной выбор» */
  --pg-danger: #FF6B6B;              /* кольцо при снятии выбора */
  --pg-bg: #07090D; --pg-bg2: #121826;
  --pg-panel: rgba(16,20,30,.78); --pg-border: #1E2532; --pg-line: #2A3344;
  --pg-text: #E8ECF2; --pg-muted: #9AA3B4; --pg-dim: #6B7487;
  --pg-font: Inter, sans-serif; --pg-mono: 'JetBrains Mono', monospace; --pg-serif: 'Cormorant Garamond', serif;
  --pg-card-radius: 10px;
}
```

---

## 7. Связь с бэкендом (пример)

```js
// загрузить карточки и сохранённый выбор
const [items, saved] = await Promise.all([
  fetch('/api/cards').then(r => r.json()),
  fetch('/api/selection').then(r => r.json())        // { ids: ['p3','p1'] }
]);
planet.items = items;
planet.selected = saved.ids;

// сохранять выбор (с небольшой задержкой, чтобы не слать запрос на каждое перетаскивание)
let t;
planet.addEventListener('selectionchange', (e) => {
  clearTimeout(t);
  t = setTimeout(() => fetch('/api/selection', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      main:  e.detail.main.map(x => x.id),    // приоритетные
      extra: e.detail.extra.map(x => x.id)    // дополнительные
    })
  }), 400);
});
```

---

## 8. Технические заметки для агента

- Планета сделана на **CSS 3D** (`perspective` + `matrix3d`), без WebGL. Ориентация хранится кватернионом, перелёт к карточке — `slerp`.
- **Определение карточки под курсором делается расчётом** (проекция центра каждой карточки), а не через hit-test браузера: в 3D с перспективой браузер ненадёжно определяет элемент под курсором. У карточек стоит `pointer-events: none`, все события ловит слой `.stage`. Не меняйте это.
- Всё живёт в Shadow DOM: стили сайта не протекают внутрь и наоборот. Настройка — только через CSS-переменные и `labels`.
- Один цикл `requestAnimationFrame` перерисовывает только то, что изменилось. При удалении элемента со страницы цикл останавливается.
- `prefers-reduced-motion` отключает CSS-переходы панели. Вращение остаётся, потому что им управляет пользователь.

## 9. Файлы

- `planet-gallery.js` — компонент планеты (включая анимацию проектировки).
- `compass-date-picker.js` — пикер дат «компас» (отдельный компонент, его README был выдан ранее; API: события `change`/`confirm`, свойство `value`).
- `demo.html` — рабочий пример всей связки: планета на 40 карточек, пикер дат, кнопка «Подтвердить», анимация проектировки. Откройте в браузере рядом с JS-файлами.
- `README.md` — этот файл.

---

## 10. Готовая задача для ИИ-агента (скопируйте)

> Интегрируй веб-компонент `planet-gallery.js` (во вложении, инструкция — README.md) в наш проект.
> 1. Положи `planet-gallery.js` в папку статики и подключи его на странице выбора, только на клиенте.
> 2. Отрисуй `<planet-gallery main-count="2">` на всю высоту экрана (или в контейнере, который я укажу).
> 3. Возьми карточки из нашего API/БД и приведи их к формату `{ id, title, category, image, description, tags, meta }` (README §2). Передай массив в `el.items`.
> 4. При загрузке восстанови сохранённый выбор пользователя через `el.selected = [ids]`.
> 5. На событие `selectionchange` сохраняй выбор на бэкенде: `main` — основной (первые 2), `extra` — дополнительный, порядок важен. Используй задержку ~400 мс (README §7).
> 6. Подключи также `compass-date-picker.js`. Кнопка «Подтвердить» должна быть активна, только когда выбрана хотя бы одна карточка и подтверждены обе даты. По нажатию спрячь пикер и вызови `planet.plan({ start, end, nights })` (README §4а). Результат Promise сохрани на бэкенде. Итоговый экран пока оставь встроенной заглушкой. На событие `planningreset` верни пикер.
> 7. Подгони цвета под наш дизайн через CSS-переменные `--pg-*` и переведи тексты через `el.labels`, если нужно.
> 8. Ничего не меняй внутри `planet-gallery.js` и `compass-date-picker.js`. Если чего-то не хватает, сначала спроси.
