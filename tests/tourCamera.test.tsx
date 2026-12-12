import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useTourCamera } from '../src/hooks/useTourCamera';
import { TRIP_STYLES } from '../src/content/tours';
import type { TourImageSource, TourImageTarget } from '../src/integrations/navigation-types';

const mock = vi.hoisted(() => ({ start: vi.fn(), capture: vi.fn(), prepare: vi.fn() }));
vi.mock('../src/integrations/tourImageTransition', () => ({
  startTourImageTransition: mock.start,
}));
vi.mock('../src/integrations/tourReturnTarget', () => ({
  captureVisibleTourPhoto: mock.capture,
  prepareTourReturn: mock.prepare,
}));
const source: TourImageSource = {
  rect: { left: 0, top: 0, width: 900, height: 800 },
  image: '/coast.webp',
  objectPosition: '50% 50%',
  borderRadius: '18px',
};
const target = { ...source, rect: { left: 200, top: 100, width: 400, height: 500 } };
const tour = TRIP_STYLES.find((item) => item.id === 'calm')!;
const navigate = vi.fn();
let camera: ReturnType<typeof useTourCamera>;
function Harness() {
  camera = useTourCamera(navigate);
  return (
    <output data-testid="camera">
      {camera.view
        ? `${camera.view.tourId}/${camera.view.direction}/${camera.view.phase}`
        : 'settled'}
    </output>
  );
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
let flight: ReturnType<typeof deferred<'finished' | 'cancelled'>>;
let destination: ReturnType<typeof deferred<TourImageTarget | null>>;
let cancelFlight: ReturnType<typeof vi.fn>;
let cancelTarget: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.clearAllMocks();
  flight = deferred();
  destination = deferred();
  cancelFlight = vi.fn();
  cancelTarget = vi.fn();
  mock.start.mockReturnValue({ finished: flight.promise, cancel: cancelFlight });
  mock.capture.mockReturnValue(source);
  mock.prepare.mockReturnValue({ target: destination.promise, cancel: cancelTarget });
});
afterEach(cleanup);

it('waits for the target hero and ignores repeated selection until the camera completes', async () => {
  render(<Harness />);
  act(() => {
    camera.choose(tour, source);
    camera.choose(tour, source);
  });
  expect(navigate).toHaveBeenCalledExactlyOnceWith('tour/calm');
  expect(screen.getByTestId('camera')).toHaveTextContent('calm/enter/waiting');
  act(() => camera.ready(target));
  expect(mock.start).toHaveBeenCalledWith(source, target, { duration: 1400, direction: 'enter' });
  expect(screen.getByTestId('camera')).toHaveTextContent('calm/enter/animating');
  await act(async () => flight.resolve('finished'));
  expect(screen.getByTestId('camera')).toHaveTextContent('settled');
});

it('keeps the selected tour during return, cancels on another route and ignores a late target', async () => {
  render(<Harness />);
  act(() => camera.back('calm'));
  expect(navigate).toHaveBeenCalledWith('tours');
  expect(screen.getByTestId('camera')).toHaveTextContent('calm/return/waiting');
  expect(mock.prepare).toHaveBeenCalledWith('calm');
  act(() => camera.beforeRouteChange({ page: 'booklet' }));
  expect(cancelTarget).toHaveBeenCalled();
  await act(async () => destination.resolve(target));
  expect(mock.start).not.toHaveBeenCalled();
  expect(screen.getByTestId('camera')).toHaveTextContent('settled');
});

it('does not let a cancelled flight clear a newer journey', async () => {
  render(<Harness />);
  act(() => camera.choose(tour, source));
  act(() => camera.ready(target));
  act(() => camera.beforeRouteChange({ page: 'booklet' }));
  expect(cancelFlight).toHaveBeenCalledOnce();
  act(() => camera.back('balanced'));
  await act(async () => flight.resolve('cancelled'));
  expect(screen.getByTestId('camera')).toHaveTextContent('balanced/return/waiting');
  expect(mock.prepare).toHaveBeenLastCalledWith('balanced');
});

it('releases both pending geometry and an active animation when unmounted', async () => {
  const mounted = render(<Harness />);
  act(() => camera.back('active'));
  await act(async () => destination.resolve(target));
  expect(screen.getByTestId('camera')).toHaveTextContent('active/return/animating');
  mounted.unmount();
  expect(cancelTarget).toHaveBeenCalled();
  expect(cancelFlight).toHaveBeenCalledOnce();
  await act(async () => flight.resolve('cancelled'));
});

it('falls back to ordinary navigation when the visible photograph is unavailable', () => {
  mock.capture.mockReturnValue(null);
  render(<Harness />);
  act(() => camera.back('active'));
  expect(navigate).toHaveBeenCalledExactlyOnceWith('tours');
  expect(mock.prepare).not.toHaveBeenCalled();
  expect(screen.getByTestId('camera')).toHaveTextContent('settled');
});

it.each(['enter', 'return'] as const)(
  'cancels %s while geometry is still pending if the viewport changes',
  async (direction) => {
    render(<Harness />);
    act(() => {
      if (direction === 'enter') camera.choose(tour, source);
      else camera.back('calm');
    });
    act(() => window.dispatchEvent(new Event('resize')));
    await act(async () => {
      destination.resolve(target);
      camera.ready(target);
    });
    expect(mock.start).not.toHaveBeenCalled();
    expect(screen.getByTestId('camera')).toHaveTextContent('settled');
    if (direction === 'return') expect(cancelTarget).toHaveBeenCalled();
  },
);
