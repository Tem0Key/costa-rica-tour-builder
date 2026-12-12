import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from '../src/TourConstructor';
import type { CompassDateValue, ConfirmedCompassDates } from '../src/components/CompassTripDates';
import type {
  PlanetPlanningRequest,
  PlanetSelectionDetail,
} from '../src/integrations/planet-types';
import type { TripPlan } from '../src/domain/types';

// These fixtures expose only the supplied adapters' public callbacks. The App,
// readiness guard and itinerary generator remain real throughout these tests.
vi.mock('../src/components/PlanetInterestPicker', () => ({
  PlanetInterestPicker: ({
    initialSelectedIds,
    onSelectionChange,
    planningRequest,
    onPlanningComplete,
    onPlanningError,
  }: {
    initialSelectedIds: string[];
    onSelectionChange: (detail: PlanetSelectionDetail) => void;
    planningRequest: PlanetPlanningRequest | null;
    onPlanningComplete: (id: number) => void;
    onPlanningError: (id: number) => void;
  }) => {
    const select = (ids: string[]) =>
      onSelectionChange({
        ids,
        main: ids.slice(0, 2).map((id) => ({ id })),
        extra: ids.slice(2).map((id) => ({ id })),
      });
    return (
      <div
        data-testid="planet-fixture"
        ref={(node) => {
          if (node)
            Object.assign(node, {
              completePlanning: onPlanningComplete,
              failPlanning: onPlanningError,
            });
        }}
      >
        <output data-testid="selected-interest-ids">{initialSelectedIds.join(',')}</output>
        <output data-testid="planning-request">
          {planningRequest ? JSON.stringify(planningRequest) : ''}
        </output>
        <button type="button" onClick={() => select([])}>
          Select no interests
        </button>
        <button type="button" onClick={() => select(['2'])}>
          Select one interest
        </button>
        <button type="button" onClick={() => select(['2', '3'])}>
          Select two interests
        </button>
        <button type="button" onClick={() => select(['1', '10'])}>
          Select different interests
        </button>
        <button
          type="button"
          data-testid="complete-animation"
          disabled={!planningRequest}
          onClick={() => {
            if (planningRequest) onPlanningComplete(planningRequest.id);
          }}
        >
          Complete animation
        </button>
        <button
          type="button"
          data-testid="fail-animation"
          disabled={!planningRequest}
          onClick={() => {
            if (planningRequest) onPlanningError(planningRequest.id);
          }}
        >
          Fail animation
        </button>
      </div>
    );
  },
}));

vi.mock('../src/components/CompassTripDates', () => ({
  CompassTripDates: ({
    initialArrival,
    initialDeparture,
    onChange,
    onConfirm,
  }: {
    initialArrival: string;
    initialDeparture: string;
    onChange: (value: CompassDateValue) => void;
    onConfirm: (value: ConfirmedCompassDates) => void;
  }) => (
    <div data-testid="compass-fixture">
      <output data-testid="current-date-pair">
        {initialArrival}|{initialDeparture}
      </output>
      <button
        type="button"
        onClick={() => onChange({ start: '2027-03-10', end: '2027-03-12', nights: 2, step: 'B' })}
      >
        Confirm arrival only
      </button>
      <button
        type="button"
        data-testid="confirm-complete-dates"
        onClick={() =>
          onConfirm({ start: '2027-03-01', end: '2027-03-07', nights: 6, step: 'done' })
        }
      >
        Confirm complete date pair
      </button>
      <button
        type="button"
        data-testid="confirm-different-dates"
        onClick={() =>
          onConfirm({ start: '2027-04-01', end: '2027-04-04', nights: 3, step: 'done' })
        }
      >
        Confirm a different date pair
      </button>
      <button
        type="button"
        data-testid="edit-dates"
        onClick={() => onChange({ start: '2027-04-01', end: '2027-04-04', nights: 3, step: 'B' })}
      >
        Edit dates without confirming
      </button>
      <button
        type="button"
        onClick={() =>
          onChange({
            start: initialArrival || '2027-03-01',
            end: initialDeparture || null,
            nights: initialDeparture ? 6 : null,
            step: 'A',
          })
        }
      >
        Read native initial dates
      </button>
    </div>
  ),
}));

vi.mock('../src/components/IslandMap', () => ({
  IslandMap: ({ plan }: { plan: TripPlan | null }) => (
    <div data-testid="itinerary-map">
      <output>{plan ? `${plan.durationDays} days / ${plan.nights} nights` : 'No itinerary'}</output>
      <output data-testid="itinerary-interests">{plan?.inputs.interestIds.join(',')}</output>
      <output data-testid="itinerary-pace">{plan?.inputs.pace}</output>
    </div>
  ),
}));
vi.mock('../src/components/RequestForm', () => ({ RequestForm: () => null }));
vi.mock('../src/components/OrganizerIntro', () => ({ OrganizerIntro: () => null }));

const DRAFT_KEY = 'pura-vida-constructor-v7';
const originalScrollIntoView = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'scrollIntoView',
);

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  if (originalScrollIntoView)
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

function selectTwoInterests() {
  fireEvent.click(screen.getByRole('button', { name: 'Select two interests' }));
}

function confirmBothDates() {
  fireEvent.click(screen.getByRole('button', { name: 'Confirm complete date pair' }));
}

interface PlanningFixtureNode extends HTMLDivElement {
  completePlanning: (id: number) => void;
  failPlanning: (id: number) => void;
}

function expectPendingSevenDayPlan(): PlanetPlanningRequest {
  expect(screen.queryByTestId('itinerary-map')).not.toBeInTheDocument();
  expect(screen.getByTestId('planet-fixture')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Интересы' })).toHaveAttribute('aria-busy', 'true');
  const request = JSON.parse(
    screen.getByTestId('planning-request').textContent || '{}',
  ) as PlanetPlanningRequest;
  expect(request).toEqual({
    id: expect.any(Number),
    start: '2027-03-01',
    end: '2027-03-07',
    nights: 6,
  });
  return request;
}

function completeAnimation() {
  fireEvent.click(screen.getByTestId('complete-animation'));
}

function expectSevenDayRoute(container: HTMLElement) {
  expect(screen.getByTestId('itinerary-map')).toHaveTextContent('7 days / 6 nights');
  expect(screen.queryByTestId('planet-fixture')).not.toBeInTheDocument();
  const dates = Array.from(container.querySelectorAll<HTMLTimeElement>('#day-list time')).map(
    (time) => time.dateTime,
  );
  expect(dates).toHaveLength(7);
  expect(dates[0]).toBe('2027-03-01');
  expect(dates.at(-1)).toBe('2027-03-07');
}

describe('automatic constructor flow', () => {
  it('keeps paper-colored page edges until the route opens and restores the theme on exit', () => {
    const palette = document.createElement('style');
    palette.textContent = readFileSync('src/styles/tokens.css', 'utf8');
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#f2ecdf';
    document.head.append(palette, meta);
    const expectTheme = (color: string) => {
      expect(meta.content).toBe(color);
      expect(document.documentElement.style.getPropertyValue('--page-background')).toBe(color);
    };
    try {
      const { unmount } = render(<App />);
      expectTheme('#f2efe8');
      selectTwoInterests();
      confirmBothDates();
      expectPendingSevenDayPlan();
      expectTheme('#f2efe8');
      completeAnimation();
      expectTheme('#0a2438');
      unmount();
      expect(meta.content).toBe('#f2ecdf');
      expect(document.documentElement.style.getPropertyValue('--page-background')).toBe('');
    } finally {
      palette.remove();
      meta.remove();
    }
  });

  it('waits for the second confirmation, then builds from its fresh dates despite batched old state', () => {
    const { container } = render(<App />);
    selectTwoInterests();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm arrival only' }));
    expect(screen.queryByTestId('itinerary-map')).not.toBeInTheDocument();
    expect(screen.getByTestId('current-date-pair')).toHaveTextContent('2027-03-10|2027-03-12');
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Edit dates without confirming' }));
      confirmBothDates();
    });
    expectPendingSevenDayPlan();
    completeAnimation();
    expectSevenDayRoute(container);
  });

  it.each([0, 1])(
    'keeps a confirmed pair pending with %i interests, then builds after the second interest',
    (count) => {
      const { container } = render(<App />);
      if (count === 1) fireEvent.click(screen.getByRole('button', { name: 'Select one interest' }));
      confirmBothDates();
      expect(screen.queryByTestId('itinerary-map')).not.toBeInTheDocument();
      expect(screen.getByTestId('compass-fixture')).toBeInTheDocument();
      selectTwoInterests();
      expectPendingSevenDayPlan();
      completeAnimation();
      expectSevenDayRoute(container);
    },
  );

  it('restores draft interests and dates without treating them as a new native confirmation', () => {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        version: 3,
        arrival: '2027-03-01',
        departure: '2027-03-07',
        interestIds: ['2', '3'],
        priorityInterestIds: ['2', '3'],
        interestOrder: ['2', '3'],
        startRegion: 'unknown',
        endRegion: 'unknown',
        pace: 'balanced',
        datesConfirmed: true,
        confirmedDateKey: '2027-03-01|2027-03-07',
      }),
    );
    const { container } = render(<App />);
    expect(screen.getByTestId('selected-interest-ids')).toHaveTextContent('2,3');
    expect(screen.getByTestId('current-date-pair')).toHaveTextContent('2027-03-01|2027-03-07');
    expect(screen.queryByTestId('itinerary-map')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Read native initial dates' }));
    expect(screen.queryByTestId('itinerary-map')).not.toBeInTheDocument();
    confirmBothDates();
    expectPendingSevenDayPlan();
    completeAnimation();
    expectSevenDayRoute(container);
  });

  it('invalidates a pending confirmation after dates change, requiring a new second checkmark', () => {
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Select one interest' }));
    confirmBothDates();
    expect(screen.queryByTestId('itinerary-map')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit dates without confirming' }));
    selectTwoInterests();
    expect(screen.queryByTestId('itinerary-map')).not.toBeInTheDocument();
    expect(screen.getByTestId('current-date-pair')).toHaveTextContent('2027-04-01|2027-04-04');
    confirmBothDates();
    expectPendingSevenDayPlan();
    completeAnimation();
    expectSevenDayRoute(container);
  });

  it('keeps one captured plan while duplicate confirmation, brand, interests and dates arrive during planning', () => {
    const { container } = render(<App />);
    selectTwoInterests();
    confirmBothDates();
    const first = expectPendingSevenDayPlan();
    const planet = screen.getByTestId('planet-fixture');
    act(() => {
      fireEvent.click(screen.getByTestId('confirm-complete-dates'));
      fireEvent.click(screen.getByTestId('confirm-different-dates'));
      fireEvent.click(screen.getByTestId('edit-dates'));
      fireEvent.click(screen.getByRole('button', { name: 'Select different interests' }));
      fireEvent.click(screen.getByRole('button', { name: 'Select no interests' }));
      fireEvent.click(container.querySelector<HTMLAnchorElement>('.brand')!);
    });
    expect(expectPendingSevenDayPlan()).toEqual(first);
    expect(screen.getByTestId('planet-fixture')).toBe(planet);
    expect(screen.getByTestId('selected-interest-ids')).toHaveTextContent('2,3');
    expect(screen.getByTestId('current-date-pair')).toHaveTextContent('2027-03-01|2027-03-07');
    completeAnimation();
    expectSevenDayRoute(container);
    expect(screen.getByTestId('itinerary-interests')).toHaveTextContent('2,3');
  });

  it('returns to configuration after animation failure and requires a new confirmation to retry', () => {
    const { container } = render(<App />);
    selectTwoInterests();
    confirmBothDates();
    const first = expectPendingSevenDayPlan();
    const oldPlanet = screen.getByTestId('planet-fixture');
    fireEvent.click(screen.getByTestId('fail-animation'));
    expect(screen.queryByTestId('itinerary-map')).not.toBeInTheDocument();
    expect(screen.getByTestId('planet-fixture')).not.toBe(oldPlanet);
    expect(screen.getByTestId('selected-interest-ids')).toHaveTextContent('2,3');
    expect(screen.getByRole('alert')).toHaveTextContent('Подтвердите даты ещё раз');
    expect(screen.getByTestId('planning-request')).toBeEmptyDOMElement();
    selectTwoInterests();
    expect(screen.getByTestId('planning-request')).toBeEmptyDOMElement();
    confirmBothDates();
    expect(expectPendingSevenDayPlan().id).toBeGreaterThan(first.id);
    completeAnimation();
    expectSevenDayRoute(container);
  });

  it('ignores stale completion or failure callbacks after cancellation and during a newer animation', () => {
    const { container } = render(<App />);
    selectTwoInterests();
    confirmBothDates();
    const first = expectPendingSevenDayPlan();
    const oldPlanet = screen.getByTestId('planet-fixture') as PlanningFixtureNode;
    const oldComplete = oldPlanet.completePlanning;
    const oldFail = oldPlanet.failPlanning;
    fireEvent.click(screen.getByTestId('fail-animation'));
    act(() => oldComplete(first.id));
    expect(screen.queryByTestId('itinerary-map')).not.toBeInTheDocument();
    expect(screen.getByTestId('planning-request')).toBeEmptyDOMElement();
    confirmBothDates();
    const current = expectPendingSevenDayPlan();
    expect(current.id).toBeGreaterThan(first.id);
    act(() => {
      oldComplete(first.id);
      oldFail(first.id);
    });
    expect(expectPendingSevenDayPlan()).toEqual(current);
    completeAnimation();
    expectSevenDayRoute(container);
  });

  it('updates parameters of an existing route without replaying the introductory animation', () => {
    const { container } = render(<App />);
    selectTwoInterests();
    confirmBothDates();
    expectPendingSevenDayPlan();
    completeAnimation();
    expectSevenDayRoute(container);
    fireEvent.click(screen.getByRole('tab', { name: 'Параметры' }));
    fireEvent.change(screen.getByLabelText('Темп'), { target: { value: 'relaxed' } });
    fireEvent.click(container.querySelector<HTMLButtonElement>('#generate')!);
    expectSevenDayRoute(container);
    expect(screen.getByTestId('itinerary-pace')).toHaveTextContent('relaxed');
    expect(screen.queryByTestId('planning-request')).not.toBeInTheDocument();
  });
});
