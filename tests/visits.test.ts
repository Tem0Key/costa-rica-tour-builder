import { describe, expect, it } from 'vitest';
import type { TripDay, TripPlan } from '../src/domain/types';
import { routeVisitDays } from '../src/domain/visits';

function planWithPlaces(dayPlaces: string[][]): TripPlan {
  const days: TripDay[] = dayPlaces.map((placeIds, index) => ({
    id: `day-${index + 1}`,
    dayNumber: index + 1,
    date: `2027-03-${String(index + 1).padStart(2, '0')}`,
    kind: 'explore',
    region: '',
    title: '',
    summary: '',
    placeIds,
    interestIds: [],
    warnings: [],
  }));
  return {
    id: 'test-trip',
    version: 'test',
    inputs: {
      arrival: days[0].date,
      departure: days.at(-1)!.date,
      interestIds: ['2'],
      startRegion: 'central',
      endRegion: 'central',
      pace: 'balanced',
    },
    durationDays: days.length,
    nights: days.length - 1,
    days,
    places: [],
    stopOrder: [],
    coveredInterestIds: [],
    uncoveredInterestIds: [],
    warnings: [],
    status: 'preliminary',
  };
}

describe('route visit days', () => {
  it('maps a return to San José to day 9 rather than the first arrival', () => {
    const plan = planWithPlaces([
      ['san-jose'],
      ['arenal'],
      ['arenal'],
      ['arenal'],
      ['arenal'],
      ['arenal'],
      ['arenal'],
      ['arenal'],
      ['san-jose'],
    ]);
    plan.stopOrder = ['san-jose', 'arenal', 'san-jose'];
    const visits = routeVisitDays(plan);
    expect(visits.map((day) => day.dayNumber)).toEqual([1, 2, 9]);
    expect(visits.at(-1)).toBe(plan.days[8]);
    expect(visits).toHaveLength(plan.stopOrder.length);
  });

  it('collapses consecutive base days, including days with no mapped place', () => {
    const plan = planWithPlaces([
      ['arenal', 'arenal'],
      ['arenal'],
      [],
      ['arenal'],
      ['monteverde'],
      ['monteverde'],
    ]);
    const before = structuredClone(plan);
    expect(routeVisitDays(plan).map((day) => day.dayNumber)).toEqual([1, 5]);
    expect(plan).toEqual(before);
  });

  it('maps two distinct places in one day to that same day', () => {
    const plan = planWithPlaces([['irazu', 'san-jose']]);
    const visits = routeVisitDays(plan);
    expect(visits).toEqual([plan.days[0], plan.days[0]]);
    expect(visits[0]).toBe(visits[1]);
  });
});
