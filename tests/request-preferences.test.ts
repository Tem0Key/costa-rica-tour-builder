import { describe, expect, it, vi } from 'vitest';
import { buildRequestPayload, submitTripRequest } from '../src/api/client';
import { formatTripRequest } from '../src/api/format';
import { tripPlanSchema } from '../src/api/schemas';
import type { TripDay, TripPlan } from '../src/domain/types';

const tourist = { name: '', contact: '', wishes: 'Свободный день оставить без программы.' };

function plan(): TripPlan {
  const kinds: TripDay['kind'][] = ['arrival', 'explore', 'rest', 'departure'];
  return {
    id: 'preferences-fixture',
    version: 'test-preferences',
    status: 'preliminary',
    inputs: {
      arrival: '2027-03-01',
      departure: '2027-03-04',
      interestIds: ['2', '3', '4'],
      priorityInterestIds: ['2', '3'],
      moreRest: true,
      fewerRegions: true,
      freeDates: ['2027-03-03'],
      startRegion: 'central',
      endRegion: 'central',
      pace: 'balanced',
    },
    durationDays: 4,
    nights: 3,
    days: kinds.map((kind, index) => ({
      id: `day-${index + 1}`,
      dayNumber: index + 1,
      date: `2027-03-0${index + 1}`,
      kind,
      region: 'central',
      regionLabel: 'Центральная долина',
      title: kind === 'rest' ? 'День без программы' : 'Примерный день поездки',
      summary: 'Детали уточняются при обсуждении.',
      reason: 'Этот район предложен ради лесов и наблюдения за животными.',
      placeIds: ['san-jose'],
      interestIds: kind === 'explore' ? ['2', '3'] : [],
      warnings: [],
    })),
    places: [
      {
        id: 'san-jose',
        name: 'Сан-Хосе',
        lat: 9.933,
        lon: -84.08,
        pin: { x: 541.375, y: 364.875 },
        label: { direction: 'down', stemLength: 32 },
        precision: 'reference',
        sources: ['test-fixture'],
      },
    ],
    stopOrder: ['san-jose'],
    coveredInterestIds: ['2', '3'],
    uncoveredInterestIds: ['4'],
    warnings: ['Предварительный маршрут.'],
  };
}

describe('preferences in prepared requests', () => {
  it('keeps priorities, route adjustments and day explanations in a detached snapshot', () => {
    const source = plan();
    const request = buildRequestPayload(source, tourist);
    expect(request.trip.inputs.priorityInterestIds).toEqual(['2', '3']);
    expect(request.trip.inputs.moreRest).toBe(true);
    expect(request.trip.inputs.fewerRegions).toBe(true);
    expect(request.trip.inputs.freeDates).toEqual(['2027-03-03']);
    expect(request.trip.days[1].regionLabel).toBe('Центральная долина');
    expect(request.trip.days[1].reason).toContain('ради лесов');
    source.inputs.priorityInterestIds?.pop();
    source.inputs.freeDates?.pop();
    source.days[1].reason = 'Изменено после подготовки';
    expect(request.trip.inputs.priorityInterestIds).toEqual(['2', '3']);
    expect(request.trip.inputs.freeDates).toEqual(['2027-03-03']);
    expect(request.trip.days[1].reason).toContain('ради лесов');
  });

  it('includes human-readable priorities, adjustments and full explanations in the text', () => {
    const text = formatTripRequest(buildRequestPayload(plan(), tourist));
    expect(text).toContain('Главные интересы: Леса и водопады, Животные и птицы.');
    expect(text).toContain('Больше отдыха: да.');
    expect(text).toContain('Меньше смен районов: да.');
    expect(text).toContain('Оставить свободными: 2027-03-03.');
    expect(text).toContain('Примерный район: Центральная долина.');
    expect(text).toContain('Почему этот день в плане: Этот район предложен ради лесов');
    expect(text).toContain(tourist.wishes);
  });

  it('preserves the preferences through validation again when serializing a future HTTP request', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ id: 'preferences-accepted', status: 'accepted' }), {
        status: 202,
      }),
    );
    const request = buildRequestPayload(plan(), tourist);
    const result = await submitTripRequest(request, { mode: 'http', baseUrl: '/api', fetcher });
    expect(result.status).toBe('accepted');
    const sent = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(sent.trip.inputs.priorityInterestIds).toEqual(['2', '3']);
    expect(sent.trip.inputs.moreRest).toBe(true);
    expect(sent.trip.inputs.fewerRegions).toBe(true);
    expect(sent.trip.inputs.freeDates).toEqual(['2027-03-03']);
    expect(sent.trip.days[1].reason).toContain('ради лесов');
  });

  it('accepts a legacy plan without optional preferences and explanation fields', () => {
    const legacy = plan();
    delete legacy.inputs.priorityInterestIds;
    delete legacy.inputs.moreRest;
    delete legacy.inputs.fewerRegions;
    delete legacy.inputs.freeDates;
    legacy.days.forEach((day) => {
      delete day.reason;
      delete day.regionLabel;
    });
    const request = buildRequestPayload(legacy, tourist);
    expect(request.trip.inputs.priorityInterestIds).toBeUndefined();
    expect(formatTripRequest(request)).toContain('Главные интересы: не выделены.');
  });

  it('rejects duplicate, unselected, unknown or more than two main interests', () => {
    for (const priorityInterestIds of [['2', '2'], ['5'], ['99'], ['2', '3', '4']]) {
      const source = plan();
      source.inputs.priorityInterestIds = priorityInterestIds;
      expect(tripPlanSchema.safeParse(source).success).toBe(false);
    }
  });

  it('rejects invalid, duplicate, flight-day or non-rest free dates', () => {
    for (const freeDates of [
      ['2027-03-03', '2027-03-03'],
      ['2027-02-30'],
      ['2027-03-01'],
      ['2027-03-04'],
      ['2027-03-05'],
      ['2027-03-02'],
    ]) {
      const source = plan();
      source.inputs.freeDates = freeDates;
      expect(tripPlanSchema.safeParse(source).success).toBe(false);
    }
    const source = plan();
    expect(
      tripPlanSchema.safeParse({
        ...source,
        inputs: { ...source.inputs, moreRest: 'yes', fewerRegions: 1 },
      }).success,
    ).toBe(false);
  });
});
