import handoff from '../../design-handoff/data/places.json';
import projection from '../../design-handoff/data/projection.json';
import { ILLUSTRATION, illustrationPin } from './illustration';

export interface ProjectedPin {
  x: number;
  y: number;
  estimated: boolean;
  clamped: boolean;
}

function flatProjection(lat: number, lon: number) {
  const map = projection.mapSpace;
  const stage = projection.stage;
  const mx = (lon - map.lon0) * map.cosLat * map.scale + map.offsetX;
  const my = (map.lat1 - lat) * map.scale + map.offsetY;
  return { x: (mx - 95) * stage.SC + stage.OX, y: my * stage.TY * stage.SC + stage.OY };
}

/** Authored pins describe the artwork only; estimated=true identifies the legacy fallback. */
export function projectPlace(lat: number, lon: number, referenceId?: string): ProjectedPin {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    throw new Error('Некорректные координаты места.');
  }
  const known =
    illustrationPin(referenceId ?? '') ??
    illustrationPin(
      handoff.places.find((place) => place.lat === lat && place.lon === lon)?.id ?? '',
    );
  if (known) return { ...known, estimated: false, clamped: false };

  const base = flatProjection(lat, lon);
  const anchors = handoff.places
    .map((place) => {
      const flat = flatProjection(place.lat, place.lon);
      const distance = Math.hypot((lon - place.lon) * projection.mapSpace.cosLat, lat - place.lat);
      return { distance, lift: flat.y - place.pin.y };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3);
  const weight = anchors.reduce((sum, anchor) => sum + 1 / Math.max(anchor.distance, 0.03) ** 2, 0);
  const lift =
    anchors.reduce((sum, anchor) => sum + anchor.lift / Math.max(anchor.distance, 0.03) ** 2, 0) /
    weight;
  const boundedLift = Math.max(0, Math.min(projection.stage.HK * 1.25, lift));
  const rawY = base.y - boundedLift;
  const x = Math.max(42, Math.min(1038, base.x));
  const y = Math.max(50, Math.min(800, rawY));
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    estimated: true,
    clamped: x !== base.x || y !== rawY,
  };
}

export const STAGE_SIZE = ILLUSTRATION.stage;
