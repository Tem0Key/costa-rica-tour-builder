import { describe, expect, it } from 'vitest';
import { canBuildItinerary } from '../src/domain/tripReadiness';

const input = {
  arrival: '2027-03-01',
  departure: '2027-03-07',
  interestIds: ['2', '3'],
};
const confirmed = {
  datesConfirmed: true,
  confirmedDateKey: '2027-03-01|2027-03-07',
};

describe('itinerary readiness', () => {
  it('requires two different selected interests rather than two copies of one card', () => {
    for (const interestIds of [[], ['2'], ['2', '2']]) {
      expect(canBuildItinerary({ ...input, interestIds }, confirmed)).toBe(false);
    }
    expect(canBuildItinerary(input, confirmed)).toBe(true);
    expect(canBuildItinerary({ ...input, interestIds: ['2', '2', '3'] }, confirmed)).toBe(true);
  });

  it('rejects unknown interests even when two known interests are also selected', () => {
    expect(canBuildItinerary({ ...input, interestIds: ['2', '99'] }, confirmed)).toBe(false);
    expect(canBuildItinerary({ ...input, interestIds: ['2', '3', '99'] }, confirmed)).toBe(false);
  });

  it('requires an explicit confirmation of the exact current date pair', () => {
    expect(canBuildItinerary(input, { ...confirmed, datesConfirmed: false })).toBe(false);
    expect(canBuildItinerary(input, { ...confirmed, confirmedDateKey: '' })).toBe(false);
    expect(
      canBuildItinerary(input, { ...confirmed, confirmedDateKey: '2027-03-01|2027-03-08' }),
    ).toBe(false);
    expect(canBuildItinerary({ ...input, departure: '2027-03-08' }, confirmed)).toBe(false);
    expect(canBuildItinerary({ ...input, arrival: '2027-03-02' }, confirmed)).toBe(false);
  });

  it('rejects missing, impossible, reversed, one-day and overlong date ranges', () => {
    for (const [arrival, departure] of [
      ['', '2027-03-07'],
      ['2027-03-01', ''],
      ['2027-02-29', '2027-03-07'],
      ['2027-03-07', '2027-03-01'],
      ['2027-03-01', '2027-03-01'],
      ['2027-03-01', '2027-04-30'],
    ]) {
      expect(
        canBuildItinerary(
          { ...input, arrival, departure },
          {
            datesConfirmed: true,
            confirmedDateKey: `${arrival}|${departure}`,
          },
        ),
      ).toBe(false);
    }
  });

  it('accepts the native minimum of one night and the technical limit of sixty days', () => {
    for (const [arrival, departure] of [
      ['2027-03-01', '2027-03-02'],
      ['2027-03-01', '2027-04-29'],
      ['2028-02-28', '2028-03-01'],
    ]) {
      expect(
        canBuildItinerary(
          { ...input, arrival, departure },
          {
            datesConfirmed: true,
            confirmedDateKey: `${arrival}|${departure}`,
          },
        ),
      ).toBe(true);
    }
  });
});
