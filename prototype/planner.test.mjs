import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateTrip, countTripDays } from './planner.mjs';
import { PLACES, CORRIDORS } from './places.mjs';

const ALL = Array.from({ length: 10 }, (_, index) => String(index + 1));
const BASE = { arrival: '2027-03-01', departure: '2027-03-07', interestIds: ['1', '2', '3'], startRegion: 'unknown', endRegion: 'unknown', pace: 'balanced' };
const byId = new Map(PLACES.map(place => [place.id, place]));

test('calendar count is inclusive and handles month/year/leap boundaries', () => {
  assert.equal(countTripDays('2027-03-01', '2027-03-07'), 7);
  assert.equal(countTripDays('2026-12-31', '2027-01-01'), 2);
  assert.equal(countTripDays('2027-02-28', '2027-03-01'), 2);
  assert.equal(countTripDays('2028-02-28', '2028-03-01'), 3);
  assert.equal(countTripDays('2027-03-01', '2027-03-01'), 1);
});

test('invalid, empty, and reversed calendar dates are rejected', () => {
  for (const date of ['', undefined, '01.03.2027', '2027-2-01', '2027-02-29', '2028-02-30', '2027-13-01']) {
    assert.throws(() => countTripDays(date, '2027-03-07'), Error);
  }
  assert.throws(() => countTripDays('2027-03-08', '2027-03-07'), /раньше/);
});

test('calendar dates do not depend on the runtime timezone', () => {
  const source = `import { countTripDays } from ${JSON.stringify(new URL('./planner.mjs', import.meta.url).href)}; console.log(countTripDays('2027-03-13', '2027-03-15'));`;
  for (const TZ of ['America/Los_Angeles', 'Europe/Moscow', 'Pacific/Auckland']) {
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', source], { encoding: 'utf8', env: { ...process.env, TZ } });
    assert.equal(output.trim(), '3');
  }
});

test('a week produces seven distinct consecutive days and six nights', () => {
  const trip = generateTrip(BASE);
  assert.equal(trip.durationDays, 7);
  assert.equal(trip.nights, 6);
  assert.deepEqual(trip.days.map(day => day.date), ['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06', '2027-03-07']);
  assert.deepEqual(trip.days.map(day => day.id), Array.from({ length: 7 }, (_, i) => `day-${i + 1}`));
  assert.equal(trip.days[0].kind, 'arrival');
  assert.equal(trip.days.at(-1).kind, 'departure');
});

test('one-day and two-day trips contain no invented excursion days', () => {
  const one = generateTrip({ ...BASE, departure: BASE.arrival });
  assert.equal(one.days.length, 1);
  assert.equal(one.days[0].kind, 'arrival-departure');
  assert.equal(one.nights, 0);
  assert.deepEqual(one.coveredInterestIds, []);
  const two = generateTrip({ ...BASE, departure: '2027-03-02' });
  assert.deepEqual(two.days.map(day => day.kind), ['arrival', 'departure']);
  assert.deepEqual(two.coveredInterestIds, []);
  assert.deepEqual(two.uncoveredInterestIds, BASE.interestIds);
});

test('single-day endpoint markers are deduplicated without covering interests', () => {
  const same = generateTrip({ ...BASE, departure: BASE.arrival, startRegion: 'central', endRegion: 'central' });
  assert.equal(same.days[0].stops.length, 1);
  const different = generateTrip({ ...BASE, departure: BASE.arrival, startRegion: 'central', endRegion: 'guanacaste' });
  assert.equal(different.days[0].stops.length, 2);
  assert.ok(different.warnings.some(value => value.includes('разных районах')));
});

test('same canonical inputs and catalogue produce deterministic output', () => {
  assert.deepEqual(generateTrip(BASE), generateTrip(BASE));
  assert.deepEqual(generateTrip({ ...BASE, interestIds: ['3', '1', '2', '1'] }), generateTrip(BASE));
});

test('interests are mandatory and unknown categories/controls are rejected', () => {
  assert.throws(() => generateTrip({ ...BASE, interestIds: [] }), /хотя бы/);
  assert.throws(() => generateTrip({ ...BASE, interestIds: ['99'] }), /неизвестная/);
  assert.throws(() => generateTrip({ ...BASE, interestIds: [1] }), /неизвестная/);
  assert.throws(() => generateTrip({ ...BASE, startRegion: 'tamarindo' }), /район/);
  assert.throws(() => generateTrip({ ...BASE, pace: 'fastest' }), /темп/);
});

test('the prototype day limit is explicit and separate from date counting', () => {
  assert.equal(countTripDays('2027-01-01', '2027-03-02'), 61);
  assert.throws(() => generateTrip({ ...BASE, arrival: '2027-01-01', departure: '2027-03-02' }), /технический предел/);
});

test('unknown endpoints never silently choose an airport or add airport markers', () => {
  const trip = generateTrip(BASE);
  assert.equal(trip.days[0].region, 'unknown');
  assert.equal(trip.days.at(-1).region, 'unknown');
  assert.deepEqual(trip.days[0].stops, []);
  assert.deepEqual(trip.days.at(-1).stops, []);
  assert.ok(trip.warnings.some(value => value.includes('Район прилёта неизвестен')));
  assert.ok(trip.warnings.some(value => value.includes('Район вылета неизвестен')));
});

test('Guanacaste endpoint points to Liberia region, separately from coast', () => {
  const trip = generateTrip({ ...BASE, startRegion: 'guanacaste', endRegion: 'guanacaste' });
  assert.equal(trip.days[0].stops[0].placeId, 'liberia');
  assert.equal(trip.days.at(-1).stops[0].placeId, 'liberia');
  assert.notEqual(byId.get('liberia').lng, byId.get('guanacaste').lng);
});

test('coverage is exactly the union of assigned exploration interests', () => {
  const trip = generateTrip({ ...BASE, departure: '2027-03-14', interestIds: ALL });
  const actual = new Set(trip.days.filter(day => day.kind === 'explore').flatMap(day => day.interestIds));
  assert.deepEqual(new Set(trip.coveredInterestIds), actual);
  assert.deepEqual(new Set([...trip.coveredInterestIds, ...trip.uncoveredInterestIds]), new Set(ALL));
  assert.ok(trip.coveredInterestIds.every(id => !trip.uncoveredInterestIds.includes(id)));
  for (const day of trip.days) {
    if (day.kind !== 'explore') assert.deepEqual(day.interestIds, []);
    for (const stop of day.stops) {
      assert.ok(stop.interestIds.every(id => ALL.includes(id) && byId.get(stop.placeId).interestIds.includes(id)));
      assert.deepEqual(stop.interestIds, day.interestIds);
    }
  }
});

test('five-day trip with all interests reports incomplete coverage honestly', () => {
  const trip = generateTrip({ ...BASE, departure: '2027-03-05', interestIds: ALL });
  assert.ok(trip.uncoveredInterestIds.length > 0);
  assert.ok(trip.coveredInterestIds.length < 10);
  assert.ok(trip.warnings.some(value => value.includes('Часть интересов')));
});

test('different known departure region receives a transfer reserve before flight', () => {
  const trip = generateTrip({ ...BASE, interestIds: ['4', '5'], startRegion: 'unknown', endRegion: 'central' });
  assert.ok(trip.days.some(day => day.kind === 'explore' && day.region !== 'central'));
  assert.equal(trip.days.at(-2).kind, 'transfer');
  assert.equal(trip.days.at(-2).region, 'central');
  assert.equal(trip.days.at(-1).kind, 'departure');
});

test('arrival/departure and transfers do not claim any selected interests', () => {
  const trip = generateTrip({ ...BASE, interestIds: ALL, startRegion: 'central', endRegion: 'guanacaste', departure: '2027-03-10' });
  for (const day of trip.days.filter(value => value.kind !== 'explore')) {
    assert.deepEqual(day.interestIds, []);
    assert.ok(day.stops.every(stop => stop.interestIds.length === 0));
  }
});

test('all transfer legs use explicit prototype corridor neighbours', () => {
  const edges = new Set(CORRIDORS.flatMap(c => c.slice(1).flatMap((id, index) => [`${c[index]}|${id}`, `${id}|${c[index]}`])));
  const trip = generateTrip({ ...BASE, startRegion: 'central', endRegion: 'guanacaste', interestIds: ALL, departure: '2027-03-14' });
  let previous = null;
  for (const day of trip.days) {
    assert.equal(day.stops.length, new Set(day.stops.map(stop => stop.placeId)).size);
    if (day.kind === 'transfer' && previous) {
      assert.notEqual(day.region, previous);
      assert.ok(edges.has(`${previous}|${day.region}`));
    }
    if (day.stops.length) previous = day.stops.at(-1).placeId;
  }
});

test('no itinerary contains exact road times, and all markers have source provenance', () => {
  const trip = generateTrip({ ...BASE, interestIds: ALL });
  assert.equal(trip.status, 'preliminary');
  assert.ok(!/\d+\s*(?:час|минут)/i.test(JSON.stringify(trip)));
  for (const place of PLACES) {
    assert.equal(place.precision, 'region');
    assert.ok(place.sources.some(source => source === `https://www.geonames.org/${place.provenance.geonameId}`));
    assert.equal(place.provenance.needsVerification.roads, true);
    assert.equal(place.provenance.needsVerification.services, true);
  }
});

test('every supported pace and trip length keeps the exact date/marker contract', () => {
  for (const length of [3, 5, 7, 10, 14, 30, 60]) {
    for (const pace of ['relaxed', 'balanced', 'active']) {
      const departure = new Date(Date.parse('2027-01-01T00:00:00Z') + (length - 1) * 86_400_000).toISOString().slice(0, 10);
      const trip = generateTrip({ ...BASE, arrival: '2027-01-01', departure, pace, interestIds: ALL, startRegion: 'central', endRegion: 'guanacaste' });
      assert.equal(trip.days.length, length);
      assert.equal(trip.days.at(-1).date, departure);
      assert.equal(trip.nights, length - 1);
      for (const day of trip.days) for (const stop of day.stops) {
        assert.ok(Number.isFinite(stop.lat) && Number.isFinite(stop.lng));
        assert.equal(stop.precision, 'region');
        assert.ok(byId.has(stop.placeId));
      }
    }
  }
});
