// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RequestForm } from '../src/components/RequestForm';
import type { TripPlan } from '../src/domain/types';

const plan: TripPlan = {
  id: 'test-plan',
  version: 'test-1',
  status: 'preliminary',
  inputs: {
    arrival: '2027-03-01',
    departure: '2027-03-01',
    interestIds: ['2'],
    startRegion: 'unknown',
    endRegion: 'unknown',
    pace: 'balanced',
  },
  durationDays: 1,
  nights: 0,
  days: [
    {
      id: 'day-1',
      dayNumber: 1,
      date: '2027-03-01',
      kind: 'arrival-departure',
      region: 'unknown',
      title: 'Прилёт и вылет',
      summary: 'Резерв на перелёты.',
      placeIds: [],
      interestIds: [],
      warnings: [],
    },
  ],
  places: [],
  stopOrder: [],
  coveredInterestIds: [],
  uncoveredInterestIds: ['2'],
  warnings: ['Это предварительный план.'],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('prepares a complete stub request without any network call or fake sent state', async () => {
  vi.stubEnv('VITE_API_MODE', 'mock');
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetcher);
  const storage = vi.spyOn(Storage.prototype, 'setItem');
  render(<RequestForm plan={plan} />);
  fireEvent.change(screen.getByLabelText('Пожелания к поездке'), {
    target: { value: 'Нужен спокойный темп.\nВсё пожелание целиком.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Подготовить заявку' }));
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toContain('организатор её не получил'),
  );
  const summary = screen.getByLabelText('Текст заявки для проверки') as HTMLTextAreaElement;
  expect(summary.value).toContain('Нужен спокойный темп.\nВсё пожелание целиком.');
  expect(fetcher).not.toHaveBeenCalled();
  expect(storage).not.toHaveBeenCalled();
});

it('keeps wishes across plan changes while suppressing stale preview and export', async () => {
  vi.stubEnv('VITE_API_MODE', 'mock');
  const view = render(<RequestForm plan={plan} />);
  fireEvent.change(screen.getByLabelText('Пожелания к поездке'), {
    target: { value: 'Больше свободных дней.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Подготовить заявку' }));
  await screen.findByLabelText('Текст заявки для проверки');
  view.rerender(<RequestForm plan={{ ...plan, id: 'changed-plan' }} disabled />);
  expect((screen.getByLabelText('Пожелания к поездке') as HTMLTextAreaElement).value).toBe(
    'Больше свободных дней.',
  );
  expect(screen.queryByLabelText('Текст заявки для проверки')).toBeNull();
  expect(
    (screen.getByRole('button', { name: 'Подготовить заявку' }) as HTMLButtonElement).disabled,
  ).toBe(true);
});

it('shows a manual copy path when clipboard permission is unavailable', async () => {
  vi.stubEnv('VITE_API_MODE', 'mock');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async () => {
        throw new Error('denied');
      },
    },
  });
  render(<RequestForm plan={plan} />);
  fireEvent.click(screen.getByRole('button', { name: 'Подготовить заявку' }));
  await screen.findByLabelText('Текст заявки для проверки');
  fireEvent.click(screen.getByRole('button', { name: 'Скопировать заявку' }));
  await screen.findByText(/Копирование недоступно/);
  expect((screen.getByLabelText('Текст заявки для проверки') as HTMLTextAreaElement).readOnly).toBe(
    true,
  );
});
