import referenceRoute from '../../design-handoff/data/route.json';
import referencePlaces from '../../design-handoff/data/places.json';

export interface StagePoint {
  x: number;
  y: number;
}

interface RoutePlace {
  id: string;
  pin: StagePoint;
}

export interface RouteGeometry {
  pathD: string;
  points: StagePoint[];
  distances: number[];
  lengthPx: number;
  stopOrder: string[];
  stopFractions: number[];
  stopPoints: StagePoint[];
  usesReferencePath: boolean;
}

const distance = (a: StagePoint, b: StagePoint) => Math.hypot(b.x - a.x, b.y - a.y);
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const safePoint = (point: StagePoint): StagePoint => ({
  x: clamp(point.x, 0, 1080),
  y: clamp(point.y, 0, 900),
});

function finishGeometry(
  points: StagePoint[],
  stopOrder: string[],
  stopPoints: StagePoint[],
  stopIndices: number[],
  usesReferencePath: boolean,
  referenceFractions?: number[],
): RouteGeometry {
  const distances = [0];
  for (let index = 1; index < points.length; index += 1) {
    distances.push(distances[index - 1] + distance(points[index - 1], points[index]));
  }
  const lengthPx = points.length ? distances[distances.length - 1] : 0;
  return {
    pathD: points.map((point, index) => `${index ? 'L' : 'M'}${point.x},${point.y}`).join(' '),
    points,
    distances: points.length ? distances : [],
    lengthPx,
    stopOrder,
    stopPoints,
    stopFractions:
      referenceFractions ??
      stopIndices.map((index) => (lengthPx ? distances[index] / lengthPx : 0)),
    usesReferencePath,
  };
}

/** A schematic line in the island's stage coordinates, never a road-routing result. */
export function buildRouteGeometry(
  requestedOrder: readonly string[],
  places: readonly RoutePlace[],
): RouteGeometry {
  const byId = new Map(places.map((place) => [place.id, place]));
  const stopOrder: string[] = [];
  for (const id of requestedOrder) {
    const point = byId.get(id)?.pin;
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    if (stopOrder[stopOrder.length - 1] !== id) stopOrder.push(id);
  }
  const stopPoints = stopOrder.map((id) => safePoint(byId.get(id)!.pin));
  if (!stopPoints.length) return finishGeometry([], [], [], [], false);
  if (stopPoints.length === 1)
    return finishGeometry([...stopPoints], stopOrder, stopPoints, [0], false);

  const matchesReference =
    stopOrder.length === referenceRoute.stopOrder.length &&
    stopOrder.every((id, index) => {
      const original = referencePlaces.places.find((place) => place.id === id)?.pin;
      const current = byId.get(id)?.pin;
      return (
        id === referenceRoute.stopOrder[index] &&
        original?.x === current?.x &&
        original?.y === current?.y
      );
    });
  if (matchesReference) {
    const points = referenceRoute.points.map(([x, y]) => ({ x, y }));
    return finishGeometry(points, stopOrder, stopPoints, [], true, [
      ...referenceRoute.stopFractions,
    ]);
  }

  const points: StagePoint[] = [stopPoints[0]];
  const stopIndices = [0];
  const samplesPerSegment = 28;
  for (let index = 0; index < stopPoints.length - 1; index += 1) {
    const a = stopPoints[index];
    const b = stopPoints[index + 1];
    const previous = stopPoints[index - 1] ?? a;
    const next = stopPoints[index + 2] ?? b;
    // Restrict tangents to the segment rectangle: the curve passes through both
    // pins and cannot swing beyond their stage-coordinate envelope.
    const controlA = {
      x: clamp(a.x + (b.x - previous.x) / 6, Math.min(a.x, b.x), Math.max(a.x, b.x)),
      y: clamp(a.y + (b.y - previous.y) / 6, Math.min(a.y, b.y), Math.max(a.y, b.y)),
    };
    const controlB = {
      x: clamp(b.x - (next.x - a.x) / 6, Math.min(a.x, b.x), Math.max(a.x, b.x)),
      y: clamp(b.y - (next.y - a.y) / 6, Math.min(a.y, b.y), Math.max(a.y, b.y)),
    };
    for (let step = 1; step <= samplesPerSegment; step += 1) {
      const t = step / samplesPerSegment;
      const u = 1 - t;
      points.push({
        x: u ** 3 * a.x + 3 * u ** 2 * t * controlA.x + 3 * u * t ** 2 * controlB.x + t ** 3 * b.x,
        y: u ** 3 * a.y + 3 * u ** 2 * t * controlA.y + 3 * u * t ** 2 * controlB.y + t ** 3 * b.y,
      });
    }
    stopIndices.push(points.length - 1);
  }
  return finishGeometry(points, stopOrder, stopPoints, stopIndices, false);
}

export function pointAtProgress(geometry: RouteGeometry, progress: number): StagePoint | null {
  if (!geometry.points.length) return null;
  if (!geometry.lengthPx) return { ...geometry.points[0] };
  const target = clamp(progress, 0, 1) * geometry.lengthPx;
  let low = 0;
  let high = geometry.distances.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (geometry.distances[middle] < target) low = middle + 1;
    else high = middle;
  }
  if (low === 0) return { ...geometry.points[0] };
  const a = geometry.points[low - 1];
  const b = geometry.points[low];
  const segmentLength = geometry.distances[low] - geometry.distances[low - 1];
  const fraction = segmentLength ? (target - geometry.distances[low - 1]) / segmentLength : 0;
  return { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
}
