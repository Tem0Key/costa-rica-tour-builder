import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { CompassTripDates } from '../src/components/CompassTripDates';
import type { CompassDateValue } from '../src/integrations/compass-types';

const initialNativeValue: CompassDateValue = {
  start: '2027-03-01',
  end: null,
  nights: null,
  step: 'A',
};

class FixtureCompassElement extends HTMLElement {
  nativeValue: CompassDateValue = { ...initialNativeValue };
  resetCount = 0;
  get value() {
    return this.nativeValue;
  }
  connectedCallback() {
    this.reset();
  }
  reset() {
    this.resetCount += 1;
  }
}

if (!customElements.get('compass-date-picker')) {
  customElements.define('compass-date-picker', FixtureCompassElement);
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it('synchronizes the native initial state once in StrictMode without confirming default dates', async () => {
  const onChange = vi.fn();
  const onConfirm = vi.fn();
  const { container } = render(
    <StrictMode>
      <CompassTripDates
        initialArrival=""
        initialDeparture=""
        onChange={onChange}
        onConfirm={onConfirm}
      />
    </StrictMode>,
  );
  await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
  expect(onChange).toHaveBeenLastCalledWith(initialNativeValue);
  expect(onConfirm).not.toHaveBeenCalled();
  const element = container.querySelector('compass-date-picker')!;
  expect(element.hasAttribute('no-fonts')).toBe(true);
  expect(element.hasAttribute('start')).toBe(false);
  expect(element.hasAttribute('end')).toBe(false);
  expect(container.textContent).not.toContain('Загружаем выбор дат');
});

it('passes actual changes and requires the second native confirmation for complete dates', async () => {
  const onChange = vi.fn();
  const onConfirm = vi.fn();
  const { container } = render(
    <CompassTripDates
      initialArrival="2027-03-01"
      initialDeparture="2027-03-07"
      onChange={onChange}
      onConfirm={onConfirm}
    />,
  );
  await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
  const element = container.querySelector('compass-date-picker')!;
  const chosen: CompassDateValue = { start: '2027-03-01', end: '2027-03-07', nights: 6, step: 'B' };
  fireEvent(element, new CustomEvent('change', { detail: chosen }));
  expect(onChange).toHaveBeenLastCalledWith(chosen);
  expect(onConfirm).not.toHaveBeenCalled();
  chosen.end = '2027-03-08';
  expect(onChange.mock.calls.at(-1)![0].end).toBe('2027-03-07');
  const confirmed = { start: '2027-03-01', end: '2027-03-07', nights: 6, step: 'done' };
  fireEvent(element, new CustomEvent('confirm', { detail: confirmed }));
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith(confirmed);
  expect(onChange).toHaveBeenCalledTimes(2);
});

it('keeps native interaction state during rerenders, updates callbacks, and removes listeners on unmount', async () => {
  const firstChange = vi.fn();
  const nextChange = vi.fn();
  const onConfirm = vi.fn();
  const { container, rerender, unmount } = render(
    <CompassTripDates
      initialArrival="2027-03-01"
      initialDeparture="2027-03-07"
      onChange={firstChange}
      onConfirm={onConfirm}
    />,
  );
  await waitFor(() => expect(firstChange).toHaveBeenCalledTimes(1));
  const element = container.querySelector('compass-date-picker') as FixtureCompassElement;
  element.nativeValue = { start: '2027-04-01', end: '2027-04-10', nights: 9, step: 'B' };
  rerender(
    <CompassTripDates
      initialArrival="2028-05-01"
      initialDeparture="2028-05-08"
      onChange={nextChange}
      onConfirm={onConfirm}
    />,
  );
  expect(element.getAttribute('start')).toBe('2027-03-01');
  expect(element.getAttribute('end')).toBe('2027-03-07');
  expect(element.resetCount).toBe(1);
  expect(element.value.start).toBe('2027-04-01');
  fireEvent(element, new CustomEvent('change', { detail: element.value }));
  expect(nextChange).toHaveBeenCalledExactlyOnceWith(element.value);
  expect(firstChange).toHaveBeenCalledTimes(1);
  unmount();
  fireEvent(element, new CustomEvent('change', { detail: element.value }));
  fireEvent(element, new CustomEvent('confirm', { detail: { ...element.value, step: 'done' } }));
  expect(nextChange).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
});

it('ignores malformed date payloads and incomplete confirmation events', async () => {
  const onChange = vi.fn();
  const onConfirm = vi.fn();
  const { container } = render(
    <CompassTripDates
      initialArrival="2027-02-30"
      initialDeparture="invalid"
      onChange={onChange}
      onConfirm={onConfirm}
    />,
  );
  await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
  const element = container.querySelector('compass-date-picker')!;
  expect(element.hasAttribute('start')).toBe(false);
  expect(element.hasAttribute('end')).toBe(false);
  for (const detail of [
    null,
    { start: '2027-02-30', end: null, nights: null, step: 'A' },
    { start: '2027-03-01', end: '2027-03-07', nights: 2, step: 'B' },
  ]) {
    fireEvent(element, new CustomEvent('change', { detail }));
  }
  for (const detail of [
    { ...initialNativeValue, step: 'done' },
    { start: '2027-03-01', end: '2027-03-07', nights: 6, step: 'B' },
  ]) {
    fireEvent(element, new CustomEvent('confirm', { detail }));
  }
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
});
