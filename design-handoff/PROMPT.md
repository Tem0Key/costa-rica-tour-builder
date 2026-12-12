# Codex prompt: "Коста-Рика — парящий остров" trip page (front end)

Copy everything below the line into Codex. It refers to files in this package, so give Codex the whole folder: put it at the root of your new repo as `design-handoff/`.

---

## Role and goal

You are a senior front-end engineer. Build a production-quality, pixel-faithful implementation of the travel page designed in `design-handoff/`. The page shows a 9-day trip through Costa Rica. The left 75% of the screen is a realistic 3D "floating island" map of Costa Rica with an animated route. The right 25% is the trip description and the day-by-day plan.

**Scope: front end only.** I will build the backend myself. Build the UI against a typed data layer that reads mock JSON today and can be switched to my real API by changing one setting (see "Data and API contract"). Do not build a server, database or authentication.

## What is in `design-handoff/`

| Path | What it is | How to use it |
|---|---|---|
| `prototype/index.html` | A working, dependency-free prototype of the final design, with all animation. Open it in a browser. | **This is the source of truth for look and behaviour.** Match it. Read its CSS and JS before you write anything. |
| `reference/reference-full-route.png` | Screenshot at 1440×900, route fully drawn (reduced motion). | Visual target. |
| `reference/reference-animating.png` | Screenshot mid-animation (route drawn to stop 5, day "Дни 6–7" highlighted). | Visual target for the animated state. |
| `reference/zoom-labels.png` | Close-up of the pins and labels. | Detail target. |
| `prototype/assets/island.webp` (+ `island.png`) | The pre-rendered 3D island, 2160×1800 (2× for a 1080×900 stage), transparent background. | Main map image. Do **not** try to re-create the terrain in code. |
| `prototype/assets/animals/*.webp` (+ `.png`) | Transparent cut-outs: toucan, quetzal, howler, capuchin, macaw, turtle, sloth, flowers. | Figures placed on the map. |
| `data/trip.json` | Title, subtitle, description, stats, 7 days, CTA text. | Mock API response. |
| `data/places.json` | 10 places: name, lat/lon, pin position, label direction and stem length, optional figure. | Mock API response. |
| `data/route.json` | The route as 241 points in stage pixels, stop order, stop fractions, animation timings. | Mock API response. |
| `data/projection.json` | How lat/lon was mapped onto the island image. | Only needed if new places are added later. |
| `data/costa-rica-outline.geojson` | Country outline (Natural Earth, public domain). | Reference only. |
| `source/version-7-canvas-source.dc.html` | The original design-tool source. | Reference only. Do not copy its template syntax (`{{…}}`, `<x-dc>`, `<sc-if>`). |
| `tools/` | Python scripts that rendered the island (`relief.py`, `island3.py`, `geo.json`). | Reference only. Not part of the app. |

## Tech stack

- **Vite + React 18 + TypeScript**, strict mode.
- Plain CSS Modules or a single global stylesheet with CSS custom properties. **No Tailwind, no UI kit**: the design is bespoke and the tokens below are the system.
- No map library (no Leaflet, Mapbox or three.js). The map is an image plus an SVG overlay in a fixed coordinate space.
- Animation: one `requestAnimationFrame` loop (a custom hook). No animation library needed.
- Font: **Manrope** (Google Fonts, weights 200–700), preloaded. Fallback `system-ui, sans-serif`.
- Lint and format: ESLint (recommended + react-hooks) and Prettier. Add `npm run dev`, `build`, `preview`, `lint`, `test`.
- Tests: Vitest + React Testing Library for the data layer and the animation maths (pure functions).

## Suggested structure

```
src/
  main.tsx
  App.tsx
  styles/tokens.css          # design tokens below
  styles/global.css
  api/
    types.ts                 # Trip, Place, Route types (see contract)
    client.ts                # fetchTrip(id) etc.: mock or HTTP, chosen by env
    mock/                    # copies of design-handoff/data/*.json
  hooks/
    useRouteAnimation.ts     # rAF loop → { progress, activeStop, pinRadii, travellerPoint, fade, bobY }
    useStageScale.ts         # ResizeObserver → scale factor for the 1080x900 stage
  components/
    Header/
    MapStage/                # island image, SVG route, pins, traveller, figures, labels
    PlaceLabel/
    TripPanel/               # description, stats, day list, CTA
    DayList/
    Stats/
public/assets/               # island + animals copied from design-handoff/prototype/assets
```

## Layout (desktop, 1440×900 reference)

The design is drawn on a **1440×900 frame**. Build it as real responsive layout. **Inside the map**, keep a fixed **1080×900 coordinate space** (the "stage") and scale it as a unit, so pins, the route, labels and figures always stay on the island.

- **Background:** full-bleed `radial-gradient(ellipse 70% 80% at 38% 45%, #2E7096 0%, #154A6E 45%, #0A2438 100%)`.
- **Header** (overlays the top, z-index above the map): height 84px, horizontal padding 40px, three groups spaced apart:
  - **Logo:** a pin icon (inline SVG from the prototype, fill `#8EE3A8` with a `#0A2438` dot) and "Pura Vida", 18px/600, gap 10px.
  - **Nav:** "Маршрут" (current page, `aria-current="page"`, colour `#E6F6D8`), "Регионы", "Сезоны", "Журнал" (`rgba(255,255,255,.6)`). 15px, gap 36px.
  - **Outline pill button** "Начать поездку": padding 12px 22px, 1px border `rgba(230,246,216,.7)`, text `#E6F6D8` 14px, radius 999px.
- **Map area:** left, 1080 wide (75%), full height.
  - **Island:** `island.webp` at stage (0,0), 1080×900, with `filter: drop-shadow(0 50px 50px rgba(3,15,28,.55))`.
  - **Hero subtitle:** "9 дней · от вулканов к двум океанам", 15px, `#CFE3EC`, at left 46px, bottom 166px of the map area.
  - **Hero title:** `<h1>` "Коста-Рика", 112px, weight 300, line-height .95, letter-spacing −0.03em, at left 40px, bottom 44px.
- **Trip panel:** right, 360 wide (25%), padding 104px 40px 36px 8px, a vertical flex column with gap 22px:
  1. **Description:** 15px, line-height 1.55, `#DDEBF1`.
  2. **Stats row:** three items spread apart, 1px top and bottom borders `rgba(255,255,255,.18)`, 14px vertical padding. Number 44px/300, line-height 1. Label 12px `#A9C7D3`, 6px above.
  3. **Day list:** `<ol>`, 2px gap. Each item: flex, gap 12px, padding 7px 10px, radius 10px. Day label 12px `#8FC3D6`, fixed 52px wide. Title 14px/600. Subtitle 12px `#A9C7D3`.
  4. **Primary CTA** "Забронировать маршрут": pushed to the bottom (`margin-top: auto`), padding 14px, radius 999px, background `#E6F6D8`, text `#0A2438` 15px/600, centred.

### Design tokens (put in `tokens.css`)

```css
--bg-center:#2E7096; --bg-mid:#154A6E; --bg-edge:#0A2438;
--ink:#FFFFFF; --ink-soft:#DDEBF1; --ink-muted:#A9C7D3; --ink-day:#8FC3D6; --ink-hero-sub:#CFE3EC;
--accent:#E6F6D8; --accent-ink:#0A2438; --leaf:#8EE3A8;
--route:#FFFFFF; --route-glow:#7FD3E8; --pin-fill:#FFFFFF; --pin-ring:#7FD3E8;
--line:rgba(255,255,255,.18);
--glass:rgba(12,40,62,.55); --glass-border:rgba(255,255,255,.28);
--glass-soft:rgba(12,40,62,.5); --glass-soft-border:rgba(255,255,255,.22);
--radius-pill:999px; --radius-row:10px;
--font: Manrope, system-ui, sans-serif;
```

## The map stage (most important part)

All coordinates in `places.json` and `route.json` are **pixels in the 1080×900 stage**. Render one wrapper `div.stage` sized 1080×900 and scale it with `transform: scale(s)` from `useStageScale`, where `s = min(containerWidth/1080, containerHeight/900)`. Place everything inside it with absolute positioning, in this z-order:

1. The island image.
2. An `<svg viewBox="0 0 1080 900">` containing:
   - **Ghost route:** a path through `route.points`, stroke `rgba(255,255,255,.22)`, width 1.5, dasharray `3 6`, round caps.
   - **Animated route:** the same path, stroke `#fff`, width 2.6, round caps and joins, with a glow filter (feGaussianBlur stdDeviation 3, merged with the source).
   - **Secondary pins** (places with `onRoute: false`): circle r 3.5, fill `rgba(255,255,255,.75)`.
   - **Route pins** in `route.stopOrder`: fill `#fff`, stroke `#7FD3E8` width 3, radius animated (below).
   - **Traveller:** a group with a circle r 14, `#7FD3E8` at .35 opacity, and a circle r 6 white.
3. **Figures:** `<img>` per place with a `figure`, at (`x`,`y`) with the given `height`, width auto, `filter: drop-shadow(0 5px 4px rgba(4,20,30,.45))`, meaningful `alt` (given in the data), `pointer-events: none`.
4. **Labels, for every place:**
   - **Stem:** a 1px-wide vertical line at `pin.x`, `stemLength` long, going up or down from the pin per `label.direction`. Colour `rgba(255,255,255,.7)` for route places and `.4` for secondary places.
   - **Pill:** centred on `pin.x`, sitting at the far end of the stem (`translate(-50%,-100%)` when up, `translate(-50%,0)` when down).
   - **Route place:** padding 6px 12px 6px 6px, background `--glass` with `backdrop-filter: blur(8px)`, 1px `--glass-border`, 13px/500 white, and a 22px white circle holding `stopNumber` (11px/700, colour `#0E3550`) before the name.
   - **Secondary place:** padding 4px 10px, background `--glass-soft` with blur 6px, 1px `--glass-soft-border`, 12px, `rgba(255,255,255,.88)`, no number.

Layers 1–4 sit inside one "island" wrapper that bobs up and down (below), so the figures and labels move with the island.

## Animation spec (must match the prototype exactly)

Drive everything from one `requestAnimationFrame` loop. Timings come from `route.animation`:

- `cycleMs` = 12000, `drawPortion` = 0.72, `fadeOutStartsAt` = 0.97, `pinPopMs` = 360, `pinRadius` = 6.
- `islandBobAmplitudePx` = 6, `islandBobPeriodMs` = 7000.

For time `t`:

1. `p = (t % cycleMs) / cycleMs`.
2. `prog = min(p / drawPortion, 1)`: how far along the route the line has drawn.
3. `fade = p > fadeOutStartsAt ? max(0, 1 - (p - fadeOutStartsAt)/(1 - fadeOutStartsAt)) : 1`.
4. **Route line:** `stroke-dasharray = L+20`, `stroke-dashoffset = (L+20)·(1 − prog·fade)`, where `L = path.getTotalLength()`.
5. **Traveller:** at `path.getPointAtLength(L·prog)`, opacity `fade`.
6. **Pins:** stop `i` appears when `prog ≥ stopFractions[i]`. Let `since = (prog − stopFractions[i])·drawPortion·cycleMs` and `half = pinPopMs/2`. The radius grows linearly from 0 to `1.5·pinRadius` over the first `half` ms, eases back to `pinRadius` by `pinPopMs`, then holds. Multiply it by `fade`.
7. **Day list:** the active day is the last stop reached. It gets background `rgba(255,255,255,.12)` and opacity 1. Days already passed get opacity 1 and no background. Upcoming days get opacity .55. Use a 300ms CSS transition on background and opacity.
8. **Island bob:** `translateY(sin(t/islandBobPeriodMs·2π)·islandBobAmplitudePx)` on the island wrapper.
9. **`prefers-reduced-motion: reduce`:** stop the loop. Show the full route, all pins at `pinRadius`, all days at opacity 1 with none highlighted, hide the traveller, no bob.
10. Pause the loop when the tab is hidden (`visibilitychange`) and when the map is off-screen (IntersectionObserver).

Put steps 1–7 in a **pure function** `computeFrame(t, route)` and unit-test it, for example: at `p = 0.5`, `activeStop` is 4, Tamarindo (`stopFractions[4] = 0.4998`); at `p = 0.99`, `fade < 1`.

## Data and API contract (for my backend)

Create `src/api/types.ts` from the JSON files:

```ts
type Trip = {
  id: string; title: string; subtitle: string; description: string;
  stats: { value: string; label: string }[];
  days: { dayLabel: string; title: string; subtitle: string; placeId: string }[];
  cta: string;
};
type Place = {
  id: string; name: string; lat: number; lon: number;
  stopNumber: string | null; onRoute: boolean;
  pin: { x: number; y: number };                       // stage px (1080x900)
  label: { direction: 'up' | 'down'; stemLength: number };
  figure?: { image: string; alt: string; x: number; y: number; height: number };
};
type Route = {
  coordinateSpace: { width: number; height: number };
  stopOrder: string[]; stopFractions: number[]; lengthPx: number;
  points: [number, number][];
  animation: { cycleMs: number; drawPortion: number; fadeOutStartsAt: number;
    pinPopMs: number; pinRadius: number; islandBobAmplitudePx: number; islandBobPeriodMs: number };
};
```

The client must expose:

- `getTrip(tripId): Promise<Trip>` → `GET {API_BASE}/trips/{tripId}`
- `getPlaces(tripId): Promise<Place[]>` → `GET {API_BASE}/trips/{tripId}/places` (the response body is `{ places: Place[] }`)
- `getRoute(tripId): Promise<Route>` → `GET {API_BASE}/trips/{tripId}/route`
- **"Book" button:** `createBookingIntent(tripId)` → `POST {API_BASE}/trips/{tripId}/booking-intents`. Stub it: log, then show a small toast "Скоро здесь будет бронирование". It is a placeholder for my backend.

Choose mock or HTTP with `VITE_API_MODE=mock|http` and `VITE_API_BASE`. Mock mode returns the JSON copied from `design-handoff/data/` after a 200ms delay. Use `trip.id = "costa-rica-9-days"`. Validate responses at runtime with **zod**, and show friendly loading and error states (a skeleton for the panel; the island can show at once because it is a static asset).

Write a short `API.md` in the repo describing these three GETs and the POST, with the JSON examples, so I can implement the backend to match.

## Responsive behaviour

- **≥ 1280px:** the layout above (map 75%, panel 25%, panel min-width 340px).
- **1024–1279px:** same layout. The map stage scales down. The panel keeps its width, and its padding shrinks to 96px 28px 28px 8px.
- **< 1024px:** stack vertically. Header, then the map (full width, `aspect-ratio: 1080/900`, stage scaled to fit), the hero title and subtitle below the map (title 64px), then the panel full width with 24px padding. The nav collapses into a menu button with `aria-expanded` that opens a simple sheet.
- Never let labels or figures leave the stage: they live inside the scaled 1080×900 box.

## Accessibility

- Semantic landmarks: `header`, `nav[aria-label="Основное меню"]`, `main`, `aside[aria-label="Описание поездки"]`. One `<h1>`.
- The map wrapper gets `role="img"` and an `aria-label` that lists the route in order ("Маршрут: San José → Irazú → Arenal → Monteverde → Tamarindo → Manuel Antonio → Corcovado"). The decorative SVG is `aria-hidden`.
- Real `<a>`/`<button>` elements with visible `:focus-visible` rings (2px `#E6F6D8`, offset 3px).
- Keep text contrast ≥ 4.5:1. The muted greys (`#A9C7D3`, `#8FC3D6`) pass on the dark right side where the panel sits, but not on the lighter centre of the gradient. Don't put small muted text over the bright centre, and check the stacked mobile layout.
- `lang="ru"` on `<html>`. Keep place names as given (Spanish).

## Performance

- Preload `island.webp` (`<link rel="preload" as="image">`) with explicit width and height. Lazy-load the animal figures with `decoding="async"`.
- The rAF loop must not re-render React on every frame. Write to refs: set the path's `strokeDashoffset`, the traveller's `transform`, each pin's `r` and the island's `transform` directly. Only re-render the day list when `activeStop` changes.
- Lighthouse on desktop: Performance ≥ 90, Accessibility ≥ 95.

## Copy (Russian, use exactly)

- **Nav:** Маршрут · Регионы · Сезоны · Журнал. **Header button:** Начать поездку.
- **Title:** Коста-Рика. **Subtitle:** 9 дней · от вулканов к двум океанам.
- **Description, stats, days, CTA:** from `data/trip.json`.
- **Place names, stop numbers and figure alt texts:** from `data/places.json`.

## Acceptance checklist

1. At a 1440×900 viewport, the page matches `reference/reference-full-route.png` (with reduced motion on) to within a few pixels: island position, pins on the same spots, labels and stems, figures, hero text, panel.
2. With motion on, the route draws itself over about 8.6s, the traveller leads it, the pins pop in order, and the matching day highlights. Everything fades and restarts every 12s, and the island bobs gently. Compare with `prototype/index.html` side by side.
3. Reduced motion shows the static full-route state.
4. Resizing never misaligns pins, the route, labels or figures relative to the island.
5. Mock mode works offline. Switching to `VITE_API_MODE=http` calls the documented endpoints.
6. `npm run lint`, `npm test` and `npm run build` all pass with no TypeScript errors.

## Notes

- The island image is a pre-rendered illustration. The coastline is traced from real map data and the relief is stylised from Costa Rica's real mountain ranges. Treat it as an asset, not something to compute.
- The animal figures are AI-generated, so check them before going live. They are 256px-tall previews. For a sharper version, export them at full size from the Figma file "Costa Rica map — animal figures" and replace the files in `public/assets/animals/` (same names, transparent background).
- To add a new place later: use `data/projection.json` to turn lat/lon into stage coordinates. Its elevation term lifts pins in the mountains, so check the pin visually afterwards.
