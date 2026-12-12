import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '../src/domain/places';
import { generateTrip } from '../src/domain/planner';
import type { TripInput, TripPlan } from '../src/domain/types';

const input = (patch: Partial<TripInput> = {}): TripInput => ({
  arrival: '2027-03-01',
  departure: '2027-03-09',
  interestIds: CATEGORIES.map((category) => category.id),
  startRegion: 'central',
  endRegion: 'central',
  pace: 'balanced',
  ...patch,
});
const rests = (plan: TripPlan) => plan.days.filter((day) => day.kind === 'rest').length;
const regions = (plan: TripPlan) =>
  new Set(plan.days.map((day) => day.region).filter((region) => region !== 'unknown')).size;
const transfers = (plan: TripPlan) => plan.days.filter((day) => day.kind === 'transfer').length;

describe('trip preferences', () => {
  it('places a thermal priority in an inland thermal base rather than at a beach marker', () => {
    const plan = generateTrip(
      input({ startRegion: 'unknown', endRegion: 'unknown', priorityInterestIds: ['10'] }),
    );
    const thermalDays = plan.days.filter((day) => day.interestIds.includes('10'));
    expect(thermalDays.length).toBeGreaterThan(0);
    expect(thermalDays.every((day) => ['fortuna', 'rincon'].includes(day.region))).toBe(true);
  });
  it('normalizes optional preferences and preserves caller-owned arrays', () => {
    const source = input({
      interestIds: ['10', '1', '7'],
      priorityInterestIds: ['10', '7', '10'],
      freeDates: ['2027-03-05', '2027-03-03', '2027-03-05'],
    });
    const snapshot = structuredClone(source);
    const plan = generateTrip(source);
    expect(source).toEqual(snapshot);
    expect(plan.inputs.priorityInterestIds).toEqual(['7', '10']);
    expect(plan.inputs.freeDates).toEqual(['2027-03-03', '2027-03-05']);
    expect(plan.inputs.moreRest).toBe(false);
    expect(plan.inputs.fewerRegions).toBe(false);
    plan.inputs.freeDates!.push('2027-03-04');
    expect(source).toEqual(snapshot);
    expect(generateTrip(source).inputs.freeDates).toEqual(['2027-03-03', '2027-03-05']);
  });

  it('rejects more than two priorities or priorities outside selected interests', () => {
    expect(() => generateTrip(input({ priorityInterestIds: ['1', '2', '3'] }))).toThrow(/двух/);
    expect(() =>
      generateTrip(input({ interestIds: ['1', '2'], priorityInterestIds: ['10'] })),
    ).toThrow(/общем списке/);
    expect(() => generateTrip(input({ priorityInterestIds: ['99'] }))).toThrow(/общем списке/);
  });

  it('keeps one important interest even when this covers fewer generic interests', () => {
    const source = input({ departure: '2027-03-05' });
    const ordinary = generateTrip(source);
    const priority = generateTrip({ ...source, priorityInterestIds: ['10'] });
    expect(ordinary.coveredInterestIds).not.toContain('10');
    expect(priority.coveredInterestIds).toContain('10');
    expect(priority.coveredInterestIds.length).toBeLessThan(ordinary.coveredInterestIds.length);
    expect(priority.days.find((day) => day.kind === 'explore')?.interestIds[0]).toBe('10');
    expect(priority.stopOrder).not.toEqual(ordinary.stopOrder);
  });

  it('adds a rest day when there is space, retaining calendar and flight days', () => {
    const source = input({ departure: '2027-03-14', startRegion: 'unknown', endRegion: 'unknown' });
    const ordinary = generateTrip(source);
    const restful = generateTrip({ ...source, moreRest: true });
    expect(rests(restful)).toBeGreaterThan(rests(ordinary));
    expect(restful.days.map((day) => day.date)).toEqual(ordinary.days.map((day) => day.date));
    expect(restful.nights).toBe(13);
    expect(restful.days[0].kind).toBe('arrival');
    expect(restful.days.at(-1)?.kind).toBe('departure');
  });

  it('can simplify a longer route rather than adding another region', () => {
    const source = input({ departure: '2027-03-14', startRegion: 'unknown', endRegion: 'unknown' });
    const ordinary = generateTrip(source);
    const simpler = generateTrip({ ...source, fewerRegions: true });
    expect(regions(simpler)).toBeLessThan(regions(ordinary));
    expect(transfers(simpler)).toBeLessThanOrEqual(transfers(ordinary));
  });

  it('does not reverse either preference across airports, paces and combined controls', () => {
    for (const departure of ['2027-03-07', '2027-03-10', '2027-03-14']) {
      for (const pace of ['relaxed', 'balanced', 'active'] as const) {
        for (const endRegion of ['unknown', 'central', 'guanacaste'] as const) {
          const source = input({ departure, pace, endRegion, priorityInterestIds: ['3', '10'] });
          const ordinary = generateTrip(source);
          const restful = generateTrip({ ...source, moreRest: true });
          const simpler = generateTrip({ ...source, fewerRegions: true });
          const both = generateTrip({ ...source, moreRest: true, fewerRegions: true });
          expect(rests(restful)).toBeGreaterThanOrEqual(rests(ordinary));
          expect(rests(both)).toBeGreaterThanOrEqual(rests(simpler));
          expect(regions(simpler)).toBeLessThanOrEqual(regions(ordinary));
          expect(regions(both)).toBeLessThanOrEqual(regions(restful));
          expect(transfers(simpler)).toBeLessThanOrEqual(transfers(ordinary));
          expect(transfers(both)).toBeLessThanOrEqual(transfers(restful));
        }
      }
    }
  });

  it('preserves a chosen free date in its known area and fully restores the plan on undo', () => {
    const source = input({ interestIds: ['7'] });
    const ordinary = generateTrip(source);
    const snapshot = structuredClone(ordinary);
    const edited = generateTrip({ ...source, freeDates: ['2027-03-03'] });
    const freeDay = edited.days.find((day) => day.date === '2027-03-03')!;
    expect(freeDay.kind).toBe('rest');
    expect(freeDay.region).toBe('central');
    expect(freeDay.placeIds).toEqual(['san-jose']);
    expect(freeDay.interestIds).toEqual([]);
    expect(freeDay.reason).toMatch(/Вы оставили/);
    expect(ordinary).toEqual(snapshot);
    expect(generateTrip({ ...edited.inputs, freeDates: [] })).toEqual(ordinary);
    const assigned = edited.days.flatMap((day) => day.interestIds);
    expect(edited.coveredInterestIds).toEqual(
      edited.inputs.interestIds.filter((id) => assigned.includes(id)),
    );
  });

  it('keeps exact free dates and monotonic controls together, including near a flight', () => {
    for (const startRegion of ['unknown', 'central', 'guanacaste'] as const) {
      for (const freeDates of [['2027-03-02'], ['2027-03-08'], ['2027-03-02', '2027-03-08']]) {
        const source = input({
          startRegion,
          endRegion: 'unknown',
          freeDates,
          priorityInterestIds: ['4'],
        });
        const ordinary = generateTrip(source);
        const restful = generateTrip({ ...source, moreRest: true });
        const simpler = generateTrip({ ...source, fewerRegions: true });
        const both = generateTrip({ ...source, moreRest: true, fewerRegions: true });
        for (const plan of [ordinary, restful, simpler, both]) {
          for (const date of freeDates) {
            const day = plan.days.find((item) => item.date === date)!;
            expect(day.kind).toBe('rest');
            expect(day.interestIds).toEqual([]);
            expect(day.region).not.toBe('unknown');
          }
        }
        expect(rests(restful)).toBeGreaterThanOrEqual(rests(ordinary));
        expect(rests(both)).toBeGreaterThanOrEqual(rests(simpler));
        expect(regions(simpler)).toBeLessThanOrEqual(regions(ordinary));
        expect(regions(both)).toBeLessThanOrEqual(regions(restful));
        expect(transfers(both)).toBeLessThanOrEqual(transfers(restful));
      }
    }
  });

  it('allows all interior days to be free when no relocation is needed', () => {
    const plan = generateTrip(
      input({
        departure: '2027-03-05',
        interestIds: ['4'],
        freeDates: ['2027-03-02', '2027-03-03', '2027-03-04'],
      }),
    );
    expect(
      plan.days.slice(1, -1).every((day) => day.kind === 'rest' && day.region === 'central'),
    ).toBe(true);
    expect(plan.coveredInterestIds).toEqual([]);
    expect(plan.uncoveredInterestIds).toEqual(['4']);
    expect(plan.stopOrder).toEqual(['san-jose']);
    expect(plan.days[0].kind).toBe('arrival');
    expect(plan.days.at(-1)?.kind).toBe('departure');
  });

  it('rejects free flight days, impossible dates and a free calendar that cannot fit required transfers', () => {
    for (const freeDates of [['2027-03-01'], ['2027-03-09'], ['2027-02-29'], ['2027-04-01']]) {
      expect(() => generateTrip(input({ freeDates }))).toThrow();
    }
    expect(() =>
      generateTrip(
        input({
          endRegion: 'guanacaste',
          freeDates: Array.from({ length: 7 }, (_, index) => `2027-03-0${index + 2}`),
        }),
      ),
    ).toThrow(/переездов/);
  });

  it('gives every day a readable area, a reason and a themed description without booking promises', () => {
    for (const departure of ['2027-03-01', '2027-03-09', '2027-03-14']) {
      const plan = generateTrip(input({ departure, priorityInterestIds: ['3'] }));
      expect(plan.version).toMatch(/^island-planner-2\//);
      for (const day of plan.days) {
        expect(day.regionLabel?.length).toBeGreaterThan(5);
        expect(day.reason?.length).toBeGreaterThan(20);
        if (day.kind === 'explore') {
          expect(day.title).not.toBe(day.regionLabel);
          expect(day.summary).toMatch(/уточним вместе/);
        }
      }
      expect(JSON.stringify(plan)).not.toMatch(/\d+\s*(час|минут|доллар|₡|\$)/);
    }
  });
});
