import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { IslandMap } from '../src/components/IslandMap';
import { INITIAL_PLACES, PLACES } from '../src/domain/places';
import type { TripPlan } from '../src/domain/types';
import { useRouteAnimation } from '../src/hooks/useRouteAnimation';

vi.mock('../src/hooks/useStageScale', () => ({ useStageScale: () => 0.8 }));
vi.mock('../src/hooks/useRouteAnimation', () => ({ useRouteAnimation: vi.fn() }));

const plan: TripPlan = {
  id: 'focus-test',
  version: 'test-1',
  status: 'preliminary',
  inputs: {
    arrival: '2027-03-01',
    departure: '2027-03-09',
    interestIds: ['2'],
    startRegion: 'central',
    endRegion: 'central',
    pace: 'balanced',
  },
  durationDays: 9,
  nights: 8,
  days: Array.from({ length: 9 }, (_, index) => ({
    id: `day-${index + 1}`,
    dayNumber: index + 1,
    date: `2027-03-0${index + 1}`,
    kind: index === 0 ? 'arrival' : index === 8 ? 'departure' : 'explore',
    region: index === 0 || index === 8 ? 'central' : 'bijagua',
    title: `День ${index + 1}`,
    summary: 'Предварительный день маршрута.',
    placeIds: [index === 0 || index === 8 ? 'san-jose' : 'bijagua'],
    interestIds: [],
    warnings: [],
  })),
  places: PLACES,
  stopOrder: ['san-jose', 'bijagua', 'san-jose'],
  coveredInterestIds: ['2'],
  uncoveredInterestIds: [],
  warnings: [],
};

const placeName = (id: string) => PLACES.find((place) => place.id === id)!.name;
const animationOptions = () => vi.mocked(useRouteAnimation).mock.calls.at(-1)![0];

afterEach(cleanup);

it('keeps the ten shared illustration landmarks before a plan exists', () => {
  const view = render(
    <IslandMap plan={null} selectedDayId={null} playing={false} onDaySelect={vi.fn()} />,
  );
  expect(view.container.querySelectorAll('.island-place-label')).toHaveLength(10);
  expect(view.container.querySelectorAll('.island-secondary-pin')).toHaveLength(10);
  for (const place of INITIAL_PLACES) expect(screen.getByText(place.name)).toBeInTheDocument();
  expect(view.container.querySelector('.island-route-pin')).toBeNull();
});

it('renders only planned places by default, including a routed regional anchor', () => {
  const view = render(
    <IslandMap plan={plan} selectedDayId={null} playing={false} onDaySelect={vi.fn()} />,
  );
  expect(view.container.querySelectorAll('.island-place-label')).toHaveLength(2);
  expect(view.container.querySelector('.island-secondary-pin')).toBeNull();
  expect(view.container.querySelector('.island-place-label.is-secondary')).toBeNull();
  expect(
    screen.getByRole('button', { name: new RegExp(placeName('bijagua')) }),
  ).toBeInTheDocument();
  expect(screen.queryByText(placeName('arenal'))).toBeNull();
  expect(screen.queryByText(placeName('liberia'))).toBeNull();
  expect(view.container.querySelectorAll('.island-route-pin')).toHaveLength(3);
});

it('toggles context landmarks without changing the route, animation visit or scale', () => {
  const onDaySelect = vi.fn();
  const onAnimatedPlaceChange = vi.fn();
  const props = {
    plan,
    selectedDayId: null,
    playing: true,
    onDaySelect,
    onAnimatedPlaceChange,
  };
  const view = render(<IslandMap {...props} />);
  const geometry = animationOptions().geometry;
  const route = view.container.querySelector('.island-route-line')!;
  const path = route.getAttribute('d');
  const stage = view.container.querySelector('.island-stage') as HTMLDivElement;
  const transform = stage.style.transform;
  act(() => animationOptions().onActiveStopChange?.('san-jose', 2));
  expect(onAnimatedPlaceChange).toHaveBeenLastCalledWith('san-jose', 2);

  for (const showOtherPlaces of [true, false]) {
    view.rerender(<IslandMap {...props} showOtherPlaces={showOtherPlaces} />);
    expect(view.container.querySelectorAll('.island-place-label')).toHaveLength(
      showOtherPlaces ? INITIAL_PLACES.length + 1 : 2,
    );
    expect(view.container.querySelectorAll('.island-secondary-pin')).toHaveLength(
      showOtherPlaces ? INITIAL_PLACES.length - 1 : 0,
    );
    expect(screen.queryByText(placeName('liberia'))).toBeNull();
    expect(view.container.querySelector('.island-route-line')).toBe(route);
    expect(route.getAttribute('d')).toBe(path);
    expect(animationOptions().geometry).toBe(geometry);
    expect(animationOptions().playing).toBe(true);
    expect(stage.style.transform).toBe(transform);
    const selected = screen.getByRole('button', {
      name: new RegExp(placeName('san-jose')),
      pressed: true,
    });
    expect(selected.querySelector('.island-place-number')).toHaveTextContent('09');
  }
  expect(onDaySelect).not.toHaveBeenCalled();
  expect(onAnimatedPlaceChange).toHaveBeenCalledTimes(1);
});

it('preserves the manually selected day number while showing other landmarks', () => {
  const props = { plan, selectedDayId: 'day-4', playing: false, onDaySelect: vi.fn() };
  const view = render(<IslandMap {...props} />);
  view.rerender(<IslandMap {...props} showOtherPlaces />);
  const selected = screen.getByRole('button', {
    name: new RegExp(placeName('bijagua')),
    pressed: true,
  });
  expect(selected.querySelector('.island-place-number')).toHaveTextContent('04');
  expect(animationOptions().playing).toBe(false);
});
