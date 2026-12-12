import { describe, expect, it } from 'vitest';
import originalPlaces from '../design-handoff/data/places.json';
import originalRoute from '../design-handoff/data/route.json';
import { buildRouteGeometry, pointAtProgress } from '../src/map/routeGeometry';
import { PLACES } from '../src/domain/places';

describe('dynamic island route', () => {
  it('keeps the exact source polyline for the original reference stop sequence', () => {
    const route = buildRouteGeometry(originalRoute.stopOrder, originalPlaces.places);
    expect(route.usesReferencePath).toBe(true);
    expect(route.points).toHaveLength(241);
    expect(route.points[0]).toEqual({
      x: originalRoute.points[0][0],
      y: originalRoute.points[0][1],
    });
    expect(route.stopFractions).toEqual(originalRoute.stopFractions);
  });
  it('handles empty, unknown, and single-point routes without invalid geometry', () => {
    expect(buildRouteGeometry(['missing'], originalPlaces.places).pathD).toBe('');
    const route = buildRouteGeometry(['arenal'], originalPlaces.places);
    expect(route.lengthPx).toBe(0);
    expect(route.stopFractions).toEqual([0]);
    expect(pointAtProgress(route, 0.5)).toEqual(route.stopPoints[0]);
  });
  it('rebuilds the reference stop sequence when its authored illustration pins have moved', () => {
    const route = buildRouteGeometry(originalRoute.stopOrder, PLACES);
    expect(route.usesReferencePath).toBe(false);
    for (let index = 0; index < route.stopOrder.length; index += 1) {
      const place = PLACES.find((item) => item.id === route.stopOrder[index])!;
      const point = pointAtProgress(route, route.stopFractions[index])!;
      expect(point.x).toBeCloseTo(place.pin.x, 5);
      expect(point.y).toBeCloseTo(place.pin.y, 5);
    }
  });
  it('keeps return visits and only collapses consecutive duplicates', () => {
    const route = buildRouteGeometry(
      ['arenal', 'arenal', 'tamarindo', 'arenal'],
      originalPlaces.places,
    );
    expect(route.stopOrder).toEqual(['arenal', 'tamarindo', 'arenal']);
    expect(route.stopFractions[0]).toBe(0);
    expect(route.stopFractions[2]).toBe(1);
    expect(route.stopFractions[1]).toBeGreaterThan(0);
    expect(route.stopFractions[1]).toBeLessThan(1);
  });
  it('passes through the selected pins and does not overshoot the segment envelope', () => {
    const places = [
      { id: 'a', pin: { x: 100, y: 100 } },
      { id: 'b', pin: { x: 600, y: 150 } },
      { id: 'c', pin: { x: 300, y: 550 } },
    ];
    const route = buildRouteGeometry(['a', 'b', 'c'], places);
    route.stopFractions.forEach((fraction, index) => {
      const point = pointAtProgress(route, fraction)!;
      expect(point.x).toBeCloseTo(places[index].pin.x, 5);
      expect(point.y).toBeCloseTo(places[index].pin.y, 5);
    });
    expect(
      route.points.every(
        (point) => point.x >= 100 && point.x <= 600 && point.y >= 100 && point.y <= 550,
      ),
    ).toBe(true);
  });
  it('returns bounded start/end points for out-of-range progress', () => {
    const route = buildRouteGeometry(['san-jose', 'arenal'], originalPlaces.places);
    expect(pointAtProgress(route, -1)).toEqual(route.points[0]);
    expect(pointAtProgress(route, 5)).toEqual(route.points[route.points.length - 1]);
  });
});
