import { describe, expect, it } from 'vitest';
import { createStandardTourPlan, formatLegTime } from '../src/domain/standardTourPlans';
import { buildRouteGeometry } from '../src/map/routeGeometry';
import { frameRoute, mapLabels, routeLegs } from '../src/map/standardFraming';

describe('standard tour transfers', () => {
  it.each([
    ['calm', ['manuel-antonio', 'uvita', 'arenal'], [1.5, 6]],
    ['balanced', ['arenal', 'monteverde', 'manuel-antonio'], [4, 3.5]],
    ['active', ['arenal', 'monteverde', 'sarapiqui'], [4, 4.5]],
  ] as const)(
    'connects the stops of %s in the order shown on the tour page',
    (id, stops, times) => {
      const plan = createStandardTourPlan(id);
      expect(plan.stopOrder).toEqual(stops);
      expect(plan.days.flatMap((stage) => stage.placeIds)).toEqual(stops);
      expect(plan.legs).toEqual([
        { from: stops[0], to: stops[1], mode: 'car', hours: times[0] },
        { from: stops[1], to: stops[2], mode: 'car', hours: times[1] },
      ]);
    },
  );

  it('formats the time badge without implying an exact schedule', () => {
    expect(formatLegTime(1)).toBe('≈1 ч');
    expect(formatLegTime(3.5)).toBe('≈3 ч 30 мин');
    expect(formatLegTime(0.75)).toBe('≈45 мин');
    expect(formatLegTime(1.999)).toBe('≈2 ч');
  });

  it('omits the badge for unknown or invalid driving times', () => {
    for (const hours of [undefined, 0, -1, NaN, Infinity]) expect(formatLegTime(hours)).toBe('');
  });
});

describe('standard route overview', () => {
  it.each(['calm', 'balanced', 'active'] as const)(
    'leaves room for every stop and transfer on a small phone for %s',
    (id) => {
      const plan = createStandardTourPlan(id);
      const geometry = buildRouteGeometry(plan.stopOrder, plan.places);
      const size = { width: 290, height: 206 };
      const camera = frameRoute(size, geometry.stopPoints);
      const arrows = routeLegs(geometry).map((leg) => camera.project(leg.middle));
      const labels = mapLabels(
        size,
        geometry.stopPoints.map(camera.project),
        geometry.points.map(camera.project),
        arrows,
      );
      plan.stopOrder.forEach((placeId, i) => {
        const stop = plan.places.find((p) => p.id === placeId)!;
        expect(labels.pins[i].edge).toBe(false);
        expect(labels.name(i, stop.name, stop.label.direction === 'up')).toBeDefined();
        const zoom = frameRoute(size, geometry.stopPoints, stop.pin);
        expect(zoom.scale).toBeGreaterThan(camera.scale);
        expect(zoom.project(stop.pin).x).toBeCloseTo(size.width / 2);
        expect(zoom.project(stop.pin).y).toBeCloseTo(size.height / 2);
      });
      expect(labels.drive(0, '')).toBeUndefined();
      plan.legs.forEach((leg, i) => {
        expect(labels.drive(i, formatLegTime(leg.hours))).toBeDefined();
      });
    },
  );
});
