import { describe, expect, it } from 'vitest';
import { CATEGORIES, PLACES } from '../src/domain/places';
import { countTripDays, generateTrip } from '../src/domain/planner';
import type { TripInput } from '../src/domain/types';
import handoff from '../design-handoff/data/places.json';

const input = (patch: Partial<TripInput> = {}): TripInput => ({
  arrival: '2027-03-01',
  departure: '2027-03-07',
  interestIds: ['1', '2', '3', '4', '7'],
  startRegion: 'central',
  endRegion: 'central',
  pace: 'balanced',
  ...patch,
});

describe('calendar dates', () => {
  it('counts calendar days inclusively across month, year and leap boundaries', () => {
    expect(countTripDays('2027-03-01', '2027-03-07')).toBe(7);
    expect(countTripDays('2026-12-31', '2027-01-01')).toBe(2);
    expect(countTripDays('2028-02-28', '2028-03-01')).toBe(3);
    expect(countTripDays('2027-02-28', '2027-03-01')).toBe(2);
  });
  it('rejects empty, impossible and reversed dates', () => {
    expect(() => countTripDays('', '2027-03-01')).toThrow();
    expect(() => countTripDays('2027-02-29', '2027-03-01')).toThrow();
    expect(() => countTripDays('2027-03-07', '2027-03-01')).toThrow();
  });
  it('does not change dates with the runtime timezone', () => {
    const previous = process.env.TZ;
    try {
      for (const zone of ['America/Costa_Rica', 'Europe/Moscow', 'Pacific/Auckland']) {
        process.env.TZ = zone;
        expect(countTripDays('2027-03-01', '2027-03-07')).toBe(7);
        expect(generateTrip(input()).days.map((day) => day.date)).toEqual([
          '2027-03-01',
          '2027-03-02',
          '2027-03-03',
          '2027-03-04',
          '2027-03-05',
          '2027-03-06',
          '2027-03-07',
        ]);
      }
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    }
  });
});

describe('individual trip planning', () => {
  it('creates exactly one day per date, reserves flights and computes nights', () => {
    const trip = generateTrip(input());
    expect(trip.durationDays).toBe(7);
    expect(trip.nights).toBe(6);
    expect(trip.days).toHaveLength(7);
    expect(new Set(trip.days.map((day) => day.id)).size).toBe(7);
    expect(trip.days[0].kind).toBe('arrival');
    expect(trip.days.at(-1)?.kind).toBe('departure');
    expect(
      trip.days
        .filter((day) => ['arrival', 'departure', 'transfer'].includes(day.kind))
        .every((day) => day.interestIds.length === 0),
    ).toBe(true);
  });
  it('is deterministic for canonical inputs and does not mutate caller data', () => {
    const source = input({ interestIds: ['7', '2', '1', '2'] });
    const snapshot = structuredClone(source);
    const trip = generateTrip(source);
    expect(source).toEqual(snapshot);
    expect(generateTrip(input({ interestIds: ['1', '2', '7'] }))).toEqual(trip);
    expect(trip.version).toBeTruthy();
    expect(trip.id).toMatch(/^custom-/);
  });
  it('preserves a return to the start in stopOrder instead of globally deduplicating', () => {
    const trip = generateTrip(input({ interestIds: ['3', '4', '5'] }));
    expect(trip.stopOrder[0]).toBe('san-jose');
    expect(trip.stopOrder.at(-1)).toBe('san-jose');
    expect(trip.stopOrder.length).toBeGreaterThan(2);
    expect(trip.stopOrder.every((id, index, all) => index === 0 || id !== all[index - 1])).toBe(
      true,
    );
  });
  it('reports actual assigned interest coverage and honest incomplete coverage', () => {
    const trip = generateTrip(
      input({ departure: '2027-03-05', interestIds: CATEGORIES.map((c) => c.id) }),
    );
    const assigned = new Set(
      trip.days.filter((day) => day.kind === 'explore').flatMap((day) => day.interestIds),
    );
    expect(trip.coveredInterestIds).toEqual(
      trip.inputs.interestIds.filter((id) => assigned.has(id)),
    );
    expect(trip.uncoveredInterestIds.length).toBeGreaterThan(0);
    expect(new Set([...trip.coveredInterestIds, ...trip.uncoveredInterestIds]).size).toBe(10);
    expect(trip.status).toBe('preliminary');
  });
  it('does not invent unknown airport markers and retains warnings', () => {
    const trip = generateTrip(input({ startRegion: 'unknown', endRegion: 'unknown' }));
    expect(trip.days[0].placeIds).toEqual([]);
    expect(trip.days.at(-1)?.placeIds).toEqual([]);
    expect(trip.warnings.join(' ')).toMatch(/прилёта неизвестен/);
    expect(trip.warnings.join(' ')).toMatch(/вылета неизвестен/);
  });
  it('uses the supplied Irazú pin for central-valley volcano days instead of an airport marker', () => {
    const trip = generateTrip(input({ departure: '2027-03-05', interestIds: ['1'] }));
    const volcanoDays = trip.days.filter(
      (day) => day.kind === 'explore' && day.region === 'central',
    );
    expect(volcanoDays.length).toBeGreaterThan(0);
    expect(volcanoDays.every((day) => day.placeIds.includes('irazu'))).toBe(true);
    expect(trip.days[0].placeIds).toEqual(['san-jose']);
  });
  it('reserves a regional return transfer before a flight from Guanacaste', () => {
    const trip = generateTrip(input({ departure: '2027-03-14', endRegion: 'guanacaste' }));
    expect(trip.days.at(-1)?.placeIds).toEqual(['liberia']);
    expect(trip.days.at(-2)?.kind).toBe('transfer');
    expect(trip.days.at(-2)?.placeIds).toEqual(['liberia']);
  });
  it('one- and two-day trips contain no invented full excursion days', () => {
    for (const departure of ['2027-03-01', '2027-03-02']) {
      const trip = generateTrip(input({ departure }));
      expect(trip.days.every((day) => day.interestIds.length === 0)).toBe(true);
      expect(trip.coveredInterestIds).toEqual([]);
      expect(trip.days).toHaveLength(countTripDays('2027-03-01', departure));
    }
  });
  it('rejects empty or unknown interests and explains the technical day guard', () => {
    expect(() => generateTrip(input({ interestIds: [] }))).toThrow(/интерес/);
    expect(() => generateTrip(input({ interestIds: ['99'] }))).toThrow(/неизвестная/);
    expect(() => generateTrip(input({ departure: '2027-05-01' }))).toThrow(/60/);
    expect(countTripDays('2027-03-01', '2027-05-01')).toBe(62);
  });
  it('keeps geographic coordinates and valid day references without duplicate animal figures', () => {
    const trip = generateTrip(input({ departure: '2027-03-14' }));
    const ids = new Set(PLACES.map((place) => place.id));
    expect(trip.days.flatMap((day) => day.placeIds).every((id) => ids.has(id))).toBe(true);
    expect(trip.places.every((place) => place.figure === undefined)).toBe(true);
    for (const original of handoff.places) {
      const place = trip.places.find((item) => item.id === original.id)!;
      expect({ lat: place.lat, lon: place.lon }).toEqual({ lat: original.lat, lon: original.lon });
    }
    expect(trip.places.find((place) => place.id === 'irazu')).toBeDefined();
    trip.places[0].pin.x = 0;
    expect(generateTrip(input()).places[0].pin.x).not.toBe(0);
  });
  it('works for every supported pace and does not include exact driving times', () => {
    for (const pace of ['relaxed', 'balanced', 'active'] as const) {
      const trip = generateTrip(input({ departure: '2027-03-14', pace }));
      expect(trip.days).toHaveLength(14);
      expect(JSON.stringify(trip)).not.toMatch(/\d+\s*(час|минут)/);
      expect(trip.warnings.join(' ')).toMatch(/время переездов неизвестно/);
    }
  });
});
