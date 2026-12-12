# Иллюстрированная карта — v0.6, 2026-12-11

По новому референсу владельца подготовлена цельная иллюстрация Коста-Рики: вулканы, леса, мост, водопады, пляжи, городские здания, плантация и животные. Она заменяет рабочую основу v7; архив `design-handoff/` и старые изображения сохранены.

## Файлы и происхождение

- [PNG-оригинал](../public/assets/costa-rica-illustrated-v8.png): 1536 × 1024, прозрачный RGBA, 2 681 484 байта.
- [WebP для интерфейса](../public/assets/costa-rica-illustrated-v8.webp): те же размеры, альфа сохранена, 509 272 байта. Только перекодирование в WebP с качеством 0.92, без изменения композиции.
- Режим: встроенный `image_gen`, с предоставленной владельцем иллюстрацией как референсом. CLI/API с пользовательским ключом не применялся.
- Размер сцены 1080 × 900 сохранён. Прямоугольник изображения: left 12, top 94, width 1056, height 704 — без растяжения.
- Точки привязаны вручную к рисунку в `src/domain/illustration.ts`; реальные lat/lon и источники географии не меняются. Иллюстрация и её привязки не являются геодезической картой, подтверждением текущих природных явлений или автомобильным маршрутом.
- Животные входят в сам рисунок; прежние накладные фигуры не отображаются.

## Промпт генерации

```text
Use case: style-transfer / stylized-concept.
Asset type: final transparent terrain illustration for an interactive Costa Rica travel-planner website.
Input image 1 is the user's visual reference and the base composition to refine. Create a polished, faithful illustrated version of this Costa Rica miniature landscape with the same diagonal northwest-upper-left to southeast-lower-right silhouette, the same camera angle and geographic arrangement of its landmark motifs. Keep the detailed lush rainforest, northwestern dry tropical landscape, turquoise Pacific coves and surf beach at left, steaming crater at upper left, cone volcano and lake in upper-middle, suspended forest bridge, central crater lakes, the central city landmark pair and coffee plantation, northeastern river/canals with a turtle, southeastern Caribbean colorful wooden houses, southern Pacific monkey, macaw and tapir. Natural rich green/gold foliage, realistic miniature diorama detail, crisp legible regional landmarks at website scale, soft warm daylight, sculpted earthen coastline with a narrow turquoise water rim. Keep animal and building scale coherent, make shoreline edges clean.
Composition: landscape 3:2 image. Entire terrain silhouette fully visible and comfortably inside the frame, with a small transparent margin on all four sides. Image should be one integrated continuous miniature landscape, with no separate floating animal cutouts around it.
Critical output: genuinely transparent alpha background outside the terrain and narrow coastal water rim, no black background, no opaque colored backdrop, no checkerboard baked into pixels, no colored fringe, no cast shadow extending far outside the silhouette.
No text, labels, numbers, route lines, pins, interface, logos or watermark; these are rendered interactively by the website. Keep the composition and recognizable regional motifs close to the reference.
```

## Проверка

Пройдены `npm test` (42 теста, 7 файлов), production build со строгим TypeScript, ESLint и Prettier. В локальной production-сборке выполнена 71 браузерная проверка в headless Edge: прозрачность WebP, пропорции и вписывание карты, отсутствие накладных животных, стабильность точек до/после генерации, дневной план, повторные посещения и номера меток, анимация/reduced motion, клавиатура, мобильный диалог, сохранение пожеланий и отсутствие реальных отправок.

Ширины: 320, 360, 390, 720, 768, 1023, 1024, 1280, 1440 и 1920 CSS px. Физические устройства, Safari/Firefox, screen reader и фактический browser zoom не проверялись. Иллюстративная точность не означает географическую; реальные дороги и доступность программ этой проверкой не подтверждаются.

[Все браузерные проверки](validation/map-v8/qa-results.json) · [Исходный референс владельца](validation/map-v8/reference.png) · [Параметры](validation/map-v8/desktop-settings.png) · [Маршрут](validation/map-v8/desktop-route.png) · [Телефон](validation/map-v8/mobile-route.png)

[Отчёт v7](09-V7-VALIDATION.md) относится к предыдущей версии. Старая иллюстрация и архивные данные не изменены.

