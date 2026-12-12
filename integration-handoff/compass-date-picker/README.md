# compass-date-picker — выбор дат «компасом»

Один файл `compass-date-picker.js`, без зависимостей и сборки. Это стандартный веб-компонент `<compass-date-picker>`, поэтому он работает на обычном HTML, в React, Vue, Svelte, Next.js и т. д.

## 1. Подключение (обычный сайт)

1. Положите `compass-date-picker.js` в папку со статикой сайта (например, `/js/`).
2. В `<head>`:
   ```html
   <script src="/js/compass-date-picker.js" defer></script>
   ```
3. В нужном месте страницы:
   ```html
   <compass-date-picker id="dates"></compass-date-picker>
   ```

Ширина резиновая: компонент занимает ширину контейнера (минимум 280 px), высота ≈ 128 px.

## 2. Получение дат

```js
const picker = document.getElementById('dates');

// после каждого изменения
picker.addEventListener('change', (e) => {
  console.log(e.detail); // { start: '2026-12-17', end: '2026-12-25', nights: 8, step: 'B' }
});

// когда обе даты подтверждены галочкой
picker.addEventListener('confirm', (e) => {
  const { start, end, nights } = e.detail;
  // например: fetch('/api/availability?from=' + start + '&to=' + end)
});

// в любой момент
picker.value;   // { start, end, nights, step }
picker.reset(); // вернуть к начальному состоянию
```

Даты всегда в формате `YYYY-MM-DD` — удобно для бэкенда и БД. Пока выезд не выбран, `end` и `nights` равны `null`.

Для обычной HTML-формы — скрытые поля (см. `demo.html`):
```html
<input type="hidden" name="check_in" id="check_in">
<input type="hidden" name="check_out" id="check_out">
<script>
  document.getElementById('dates').addEventListener('change', (e) => {
    check_in.value  = e.detail.start || '';
    check_out.value = e.detail.end || '';
  });
</script>
```

## 3. Атрибуты

| Атрибут | Что делает | По умолчанию |
|---|---|---|
| `start="2027-01-12"` | начальная дата заезда | завтра |
| `end="2027-01-19"` | начальная дата выезда | заезд + 1 день |
| `min="2026-12-20"` | самая ранняя дата заезда | сегодня |
| `no-fonts` | не подгружать Google Fonts (Inter, JetBrains Mono, Russo One) | шрифты подгружаются |

## 4. Цвета и шрифты под ваш сайт

Переопределите CSS-переменные в своём CSS:
```css
compass-date-picker {
  --cdp-a: #F2B544;        /* акцент заезда */
  --cdp-b: #5FD3C6;        /* акцент выезда */
  --cdp-bg: #0B0E13;       /* фон */
  --cdp-surface: #121722;  /* вкладки, кнопка */
  --cdp-border: #222A38;
  --cdp-line: #2A3344;
  --cdp-text: #E8ECF2;
  --cdp-muted: #8A94A6;
  --cdp-tick: #5B6578;
  --cdp-weekend: #C98B8B;  /* сб/вс */
  --cdp-radius: 10px;
  --cdp-font: Inter, sans-serif;
  --cdp-mono: 'JetBrains Mono', monospace;
  --cdp-display: 'Russo One', sans-serif;
}
```

## 5. React / Next.js

Подключите скрипт один раз (например, `import './compass-date-picker.js'` в клиентском компоненте или `<Script src="/js/compass-date-picker.js" />` в Next.js), затем:

```jsx
'use client';
import { useEffect, useRef } from 'react';
import './compass-date-picker.js';

export default function DatePicker({ onChange, onConfirm }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const ch = (e) => onChange?.(e.detail);
    const cf = (e) => onConfirm?.(e.detail);
    el.addEventListener('change', ch);
    el.addEventListener('confirm', cf);
    return () => { el.removeEventListener('change', ch); el.removeEventListener('confirm', cf); };
  }, [onChange, onConfirm]);
  return <compass-date-picker ref={ref} />;
}
```
В Next.js файл должен быть клиентским (`'use client'`), так как компонент работает только в браузере.

## 6. Vue

```vue
<template>
  <compass-date-picker @change="onChange" @confirm="onConfirm" />
</template>
```
В `vite.config.js` укажите, что это нативный элемент:
```js
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'compass-date-picker' } } })
```

## 7. Управление

- **Мышь / палец:** тянуть шкалу влево-вправо.
- **Колесо / трекпад:** прокрутка по дням (или по месяцам в режиме «МЕС»).
- **Клавиатура** (шкала в фокусе): ← → — день, PageUp / PageDown — неделя, Enter — подтвердить, M — режим месяцев.
- **Галочка:** шаг 1 подтверждает заезд и плавно переводит шкалу на выезд (заезд +1 день); шаг 2 подтверждает выезд (событие `confirm`).
- **Нажатие на активную вкладку** включает или выключает режим «МЕС»: шкала из месяцев, над январём стоит год. Число месяца сохраняется.
- **Нажатие на неактивную вкладку** возвращает к этой дате. При правке заезда число ночей сохраняется.

## 8. Файлы

- `compass-date-picker.js` — сам компонент (единственное, что нужно на сайте).
- `demo.html` — пример с формой и скрытыми полями; откройте рядом с JS-файлом в браузере.
