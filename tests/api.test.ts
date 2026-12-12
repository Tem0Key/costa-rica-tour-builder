import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildRequestPayload, submitTripRequest } from '../src/api/client';
import { formatTripRequest } from '../src/api/format';
import type { TripPlan } from '../src/domain/types';

const plan = (): TripPlan => ({
  id: 'custom-example',
  version: 'test-1',
  status: 'preliminary',
  inputs: {
    arrival: '2027-03-01',
    departure: '2027-03-02',
    interestIds: ['2'],
    startRegion: 'central',
    endRegion: 'unknown',
    pace: 'relaxed',
  },
  durationDays: 2,
  nights: 1,
  days: [
    {
      id: 'day-1',
      dayNumber: 1,
      date: '2027-03-01',
      kind: 'arrival',
      region: 'central',
      title: 'Прилёт',
      summary: 'Резерв после прилёта.',
      placeIds: ['san-jose'],
      interestIds: [],
      warnings: ['Рейс уточнить.'],
    },
    {
      id: 'day-2',
      dayNumber: 2,
      date: '2027-03-02',
      kind: 'departure',
      region: 'unknown',
      title: 'Вылет',
      summary: 'Резерв до вылета.',
      placeIds: [],
      interestIds: [],
      warnings: [],
    },
  ],
  places: [
    {
      id: 'san-jose',
      name: 'San José',
      lat: 9.933,
      lon: -84.08,
      pin: { x: 548.6, y: 333.7 },
      label: { direction: 'down', stemLength: 34 },
      precision: 'reference',
      sources: ['design-handoff/data/places.json'],
    },
  ],
  stopOrder: ['san-jose'],
  coveredInterestIds: [],
  uncoveredInterestIds: ['2'],
  warnings: ['Доступность нужно уточнить.'],
});
const tourist = {
  name: 'Тестовый турист',
  contact: 'test@example.invalid',
  wishes: 'Свободное утро.\nВесь исходный текст без сокращения.',
};
const payload = () =>
  buildRequestPayload(plan(), tourist, {
    requestId: 'test-request-0001',
    createdAt: '2026-12-10T12:00:00.000Z',
  });

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('request preparation', () => {
  it('keeps original inputs, coordinates, every day, warnings and full wishes in an independent snapshot', () => {
    const source = plan();
    const request = buildRequestPayload(source, tourist);
    source.days[0].title = 'Изменённый план';
    source.inputs.interestIds.push('3');
    expect(request.trip.days[0].title).toBe('Прилёт');
    expect(request.trip.inputs.interestIds).toEqual(['2']);
    expect(request.trip.places[0].lat).toBe(9.933);
    const text = formatTripRequest(request);
    expect(text).toContain(tourist.wishes);
    expect(text).toContain('2027-03-02');
    expect(text).toContain('9.933, -84.08');
    expect(text).toContain('Рейс уточнить.');
    expect(text).toContain('test@example.invalid');
  });

  it('rejects invalid coordinates and unknown day references instead of preparing false route data', () => {
    const source = plan();
    source.places[0].lat = Number.NaN;
    expect(() => buildRequestPayload(source, tourist)).toThrow(/подготовить заявку/i);
    const other = plan();
    other.days[0].placeIds = ['unknown-place'];
    expect(() => buildRequestPayload(other, tourist)).toThrow(/подготовить заявку/i);
  });

  it('rejects contradictory dates and lengths, and does not silently truncate wishes', () => {
    const source = plan();
    source.days.pop();
    expect(() => buildRequestPayload(source, tourist)).toThrow();
    expect(() => buildRequestPayload(plan(), { ...tourist, wishes: 'x'.repeat(10_001) })).toThrow(
      /не был обрезан/i,
    );
  });
});

describe('request adapter', () => {
  it('does not fetch or log personal data in the default stub path', async () => {
    const fetcher = vi.fn<typeof fetch>();
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const result = await submitTripRequest(payload(), {
      mode: 'mock',
      baseUrl: 'https://example.invalid',
      fetcher,
    });
    expect(result.status).toBe('not-configured');
    expect(result.message).toContain('организатор её не получил');
    expect(fetcher).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('only calls the documented endpoint in explicit http mode, with a stable idempotency key and JSON body', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify({ id: 'saved-123', status: 'accepted' }), { status: 202 }),
      );
    const request = payload();
    const result = await submitTripRequest(request, { mode: 'http', baseUrl: '/api/', fetcher });
    expect(result.status).toBe('accepted');
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('/api/tour-requests');
    expect(String(url)).not.toContain(tourist.contact);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      'Content-Type': 'application/json',
      'Idempotency-Key': request.requestId,
    });
    expect(JSON.parse(String(init?.body)).tourist.wishes).toBe(tourist.wishes);
  });

  it('does not treat a successful HTTP code without an accepted receipt as a successful request', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }));
    const result = await submitTripRequest(payload(), {
      mode: 'http',
      baseUrl: 'https://example.invalid/api',
      fetcher,
    });
    expect(result.status).toBe('error');
    expect(result.message).toContain('не отмечена отправленной');
  });

  it('handles HTTP failures, invalid configuration and a timeout without claiming receipt', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 503 }));
    expect(
      (await submitTripRequest(payload(), { mode: 'http', baseUrl: '/api', fetcher })).status,
    ).toBe('error');
    fetcher.mockClear();
    expect(
      (
        await submitTripRequest(payload(), {
          mode: 'http',
          baseUrl: 'javascript:alert(1)',
          fetcher,
        })
      ).status,
    ).toBe('error');
    expect(fetcher).not.toHaveBeenCalled();
    vi.useFakeTimers();
    const waitingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      });
    const pending = submitTripRequest(payload(), {
      mode: 'http',
      baseUrl: '/api',
      fetcher: waitingFetch,
      timeoutMs: 100,
    });
    await vi.advanceTimersByTimeAsync(101);
    const result = await pending;
    expect(result.status).toBe('error');
    expect(result.message).toContain('не ответил вовремя');
  });
});
