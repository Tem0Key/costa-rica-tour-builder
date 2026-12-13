import type { StagePoint, RouteGeometry } from './routeGeometry';
import { pointAtProgress } from './routeGeometry';

interface Size {
  width: number;
  height: number;
}
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Project the authored pins, the terrain and all stroke layers through one camera. */
export function frameRoute({ width, height }: Size, stops: StagePoint[], focus?: StagePoint) {
  const xs = stops.map((p) => p.x);
  const ys = stops.map((p) => p.y);
  const left = Math.min(...xs),
    right = Math.max(...xs);
  const top = Math.min(...ys),
    bottom = Math.max(...ys);
  const cx = (left + right) / 2,
    cy = (top + bottom) / 2;
  const marginX = width < 480 ? 45 : 90;
  // On short screens move captions to the sides, keeping room between adjacent pins.
  const marginY = height < 420 ? clamp((height - 176) / 2, 24, 64) : 85;
  const fit = Math.min(
    2.5,
    (width - 2 * marginX) / Math.max(right - left, 1),
    (height - 2 * marginY) / Math.max(bottom - top, 1),
  );
  const scale = Math.max(0.36, fit) * (focus ? 1.55 : 1);
  const x = width / 2 - (focus?.x ?? cx) * scale;
  const y = height / 2 - (focus?.y ?? cy) * scale;
  const project = (p: StagePoint) => ({ x: x + p.x * scale, y: y + p.y * scale });
  return { x, y, scale, project };
}

/** Keep the heading of each arrow on the curve, including at a tight bend. */
export function routeLegs(geometry: RouteGeometry) {
  return geometry.stopOrder.slice(1).map((_, i) => {
    const start = geometry.stopFractions[i],
      end = geometry.stopFractions[i + 1];
    const slice = geometry.points.filter((_, j) => {
      const fraction = geometry.distances[j] / geometry.lengthPx;
      return fraction >= start && fraction <= end;
    });
    const at = (n: number) => pointAtProgress(geometry, start + (end - start) * n)!;
    const a = at(0.46),
      b = at(0.54);
    return {
      path: slice.map((p, k) => (k ? 'L' : 'M') + p.x + ',' + p.y).join(' '),
      middle: at(0.5),
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  });
}

interface LabelBox extends StagePoint {
  w: number;
  h: number;
}

/** Labels keep their screen size as the terrain moves. Reserve pins and arrows first,
 * then try nearby free positions for names and driving times, in that order. */
export function mapLabels(
  size: Size,
  points: StagePoint[],
  route: StagePoint[],
  arrows: StagePoint[],
) {
  const { width, height } = size;
  const inside = (point: StagePoint, margin: number) =>
    point.x >= margin &&
    point.y >= margin &&
    point.x <= width - margin &&
    point.y <= height - margin;
  const pins = points.map((p) => ({
    x: clamp(p.x, 24, width - 24),
    y: clamp(p.y, 24, height - 24),
    edge: !inside(p, 20),
  }));
  // Two stops outside a zoomed frame can project to the same edge.
  for (const [index, pin] of pins.entries()) {
    if (!pin.edge) continue;
    const free = (p: StagePoint) =>
      pins.every(
        (other, i) => i === index || Math.abs(p.x - other.x) >= 44 || Math.abs(p.y - other.y) >= 44,
      );
    if (free(pin)) continue;
    const offsets = [48, -48, 96, -96];
    const alternative = offsets
      .flatMap((d) => [
        { x: pin.x + d, y: pin.y },
        { x: pin.x, y: pin.y + d },
      ])
      .find((p) => inside(p, 23) && free(p));
    if (alternative) Object.assign(pin, alternative);
  }
  const occupied: LabelBox[] = [
    ...pins.map((p) => ({ ...p, w: 38, h: 38 })),
    ...arrows.map((p) => ({ ...p, w: 24, h: 24 })),
  ];
  const fits = (box: LabelBox) =>
    occupied.every(
      (b) =>
        Math.abs(b.x - box.x) >= (b.w + box.w) / 2 + 2 ||
        Math.abs(b.y - box.y) >= (b.h + box.h) / 2 + 2,
    );
  const clearOfLine = (box: LabelBox) =>
    route.every(
      (p) => Math.abs(p.x - box.x) > box.w / 2 + 6 || Math.abs(p.y - box.y) > box.h / 2 + 6,
    );
  function place(anchor: StagePoint, w: number, h: number, offsets: number[][]) {
    const candidates = offsets
      .map(([dx, dy]) => ({
        x: clamp(anchor.x + dx, w / 2 + 5, width - w / 2 - 5),
        y: clamp(anchor.y + dy, h / 2 + 5, height - h / 2 - 5),
        w,
        h,
      }))
      .filter(fits);
    const best = candidates.find(clearOfLine) ?? candidates[0];
    if (best) occupied.push(best);
    return best;
  }
  function name(index: number, text: string, up: boolean) {
    const p = pins[index];
    if (p.edge) return;
    const w = 24 + text.length * 7;
    const x = w / 2 + 24,
      y = up ? -38 : 38;
    return place(p, w, 26, [
      [0, y],
      [-x, 0],
      [x, 0],
      [0, -y],
      [-x, y],
      [x, y],
      [-x, -y],
      [x, -y],
    ]);
  }
  function drive(index: number, time: string) {
    const p = arrows[index];
    if (!time || !inside(p, 12)) return;
    const w = time.length > 6 ? 108 : 68;
    const x = w / 2 + 34;
    const direction = points[index + 1].x < points[index].x ? -1 : 1;
    return place(p, w, 30, [
      [direction * x, 0],
      [-direction * x, 0],
      [0, 39],
      [0, -39],
      [x, 39],
      [-x, 39],
      [-x, -39],
      [x, -39],
      [0, 68],
      [0, -68],
    ]);
  }
  function context(point: StagePoint, text: string) {
    const box = { ...point, w: text.length * 6 + 18, h: 20 };
    const visible =
      inside(point, 18) &&
      point.x > box.w / 2 &&
      point.x < width - box.w / 2 &&
      fits(box) &&
      clearOfLine(box);
    if (visible) occupied.push(box);
    return visible;
  }
  return { pins, name, drive, context };
}
