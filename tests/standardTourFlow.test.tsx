import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  buildStandardTourRequest,
  createStandardTourPlan,
  isTravelMonth,
  MONTH_LABELS,
  TRAVEL_MONTHS,
} from '../src/domain/standardTourPlans';
import { routeVisitDays } from '../src/domain/visits';
import { StandardTripPlan } from '../src/components/StandardTripPlan';
import { StandardRequestForm } from '../src/components/StandardRequestForm';
import { useTourCamera } from '../src/hooks/useTourCamera';

function TourExample({ month }: { month?: 'october' | 'november' }) {
  const { mapCamera } = useTourCamera(vi.fn());
  return (
    <StandardTripPlan
      tourId="active"
      month={month}
      onChangeMonth={vi.fn()}
      onRequest={vi.fn()}
      mapCamera={mapCamera}
    />
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('standard tour examples without invented dates', () => {
  it('keeps three distinct stages and mapped places for each profile without calendar days', () => {
    for (const id of ['calm', 'balanced', 'active'] as const) {
      const plan = createStandardTourPlan(id);
      expect(plan.status).toBe('illustrative');
      expect(plan.days).toHaveLength(3);
      expect(plan.days.map((stage) => stage.dayNumber)).toEqual([1, 2, 3]);
      expect(plan.stopOrder).toEqual(plan.days.flatMap((stage) => stage.placeIds));
      expect(plan.places.map((place) => place.id).sort()).toEqual([...plan.stopOrder].sort());
      for (const stage of plan.days) expect(stage).not.toHaveProperty('date');
      expect(plan).not.toHaveProperty('inputs');
      expect(JSON.stringify(plan)).not.toMatch(/\d{4}-\d{2}-\d{2}/);
      expect(routeVisitDays(plan)).toEqual(plan.days);
    }
  });

  it('accepts only the three placeholder months and leaves year and dates unknown in requests', () => {
    expect(TRAVEL_MONTHS.map((month) => MONTH_LABELS[month])).toEqual([
      'Сентябрь',
      'Октябрь',
      'Ноябрь',
    ]);
    for (const month of TRAVEL_MONTHS) expect(isTravelMonth(month)).toBe(true);
    for (const value of ['december', '2027-09-01', '', undefined, null]) {
      expect(isTravelMonth(value)).toBe(false);
    }
    const request = buildStandardTourRequest('calm', 'september', {
      name: '  Анна  ',
      contact: ' anna@example.test ',
      wishes: 'Море и спокойный темп.\nБез спешки.',
    });
    expect(request.preferredMonth).toEqual({ id: 'september', label: 'Сентябрь', year: null });
    expect(request.dates).toBeNull();
    expect(request.traveler).toEqual({
      name: 'Анна',
      contact: 'anna@example.test',
      wishes: 'Море и спокойный темп.\nБез спешки.',
    });
  });

  it('frames a selected stop, highlights its legs and returns to overview on a second click', () => {
    const { container } = render(<TourExample month="october" />);
    const pin = screen.getByRole('button', { name: /Монтеверде\. Этап 2/ });
    const card = screen.getByRole('button', { name: /Этап 2 .*Подняться к кронам/ });
    const map = container.querySelector('.island-map')!;
    const legs = container.querySelectorAll('[data-leg]');
    expect(legs).toHaveLength(2);
    expect(map).toHaveAttribute('data-zoomed', 'false');
    expect(container.querySelectorAll('.drive-time')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /Этап 1 .*Почувствовать/ }));
    expect(legs[0]).toHaveClass('is-highlighted');
    expect(legs[1]).toHaveClass('is-muted');
    fireEvent.click(pin);
    expect(card).toHaveAttribute('aria-pressed', 'true');
    expect(map).toHaveAttribute('data-zoomed', 'true');
    expect(legs[0]).toHaveClass('is-highlighted');
    expect(legs[1]).toHaveClass('is-highlighted');
    fireEvent.click(card);
    expect(pin).toHaveAttribute('aria-pressed', 'false');
    expect(map).toHaveAttribute('data-zoomed', 'false');
    expect(map.querySelector('.is-highlighted')).toBeNull();
    fireEvent.click(pin);
    fireEvent.click(screen.getByRole('button', { name: /Весь маршрут/ }));
    expect(card).toHaveAttribute('aria-pressed', 'false');
  });

  it('draws once in two seconds, stays finished across month changes and allows a replay', () => {
    const frames = new Map<number, FrameRequestCallback>();
    let frameId = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frames.set(++frameId, cb);
      return frameId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    const tick = (now: number) =>
      act(() => {
        const live = Array.from(frames.values());
        frames.clear();
        live.forEach((cb) => cb(now));
      });
    const { container, rerender } = render(<TourExample />);
    const map = container.querySelector('.island-map')!;
    const mask = map.querySelector('mask path')!;
    expect(screen.getByRole('button', { name: 'Добавить пожелания' })).toBeDisabled();
    expect(map).toHaveAttribute('data-animation-state', 'running');
    tick(0);
    tick(1000);
    expect(mask).toHaveAttribute('data-progress', '0.5000');
    rerender(<TourExample month="november" />);
    expect(mask).toHaveAttribute('data-progress', '0.5000');
    expect(screen.getByRole('button', { name: 'Добавить пожелания' })).toBeEnabled();
    tick(2000);
    expect(map).toHaveAttribute('data-animation-state', 'finished');
    expect(mask).toHaveAttribute('data-progress', '1.0000');
    rerender(<TourExample month="october" />);
    fireEvent.click(screen.getByRole('button', { name: 'Другие места' }));
    expect(frames.size).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Повторить маршрут' }));
    expect(map).toHaveAttribute('data-animation-state', 'running');
    tick(3000);
    tick(5000);
    expect(map).toHaveAttribute('data-animation-state', 'finished');
    expect(frames.size).toBe(0);
  });

  it('reveals the complete path immediately on reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const { container } = render(<TourExample />);
    expect(container.querySelector('.island-map')).toHaveAttribute(
      'data-animation-state',
      'reduced',
    );
    expect(container.querySelector('mask path')).toHaveAttribute('data-progress', '1.0000');
  });
});

describe('standard request draft', () => {
  it('prepares profile, month, illustrative route and complete wishes without sending anything', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<StandardRequestForm tourId="balanced" month="november" onBack={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Как к вам обращаться'), { target: { value: 'Мария' } });
    fireEvent.change(screen.getByLabelText('Контакт для ответа'), { target: { value: '@maria' } });
    fireEvent.change(screen.getByLabelText('Ваши пожелания'), {
      target: { value: 'Едем вдвоём.\nХочется увидеть животных и оставить время для моря.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Подготовить пожелания' }));
    const summary = screen.getByLabelText('Подготовленная сводка') as HTMLTextAreaElement;
    expect(summary.readOnly).toBe(true);
    expect(summary.value).toContain('Тип поездки: Сбалансированный');
    expect(summary.value).toContain('Желаемый месяц: Ноябрь');
    expect(summary.value).toContain('Год и точные даты: нужно согласовать');
    expect(summary.value).toContain('Этап 2. Монтеверде');
    expect(summary.value).toContain('Хочется увидеть животных и оставить время для моря.');
    expect(screen.getByRole('status')).toHaveTextContent('Она ещё не отправлена организатору');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('hides stale prepared summaries after editing wishes or changing the profile and month', () => {
    const view = render(<StandardRequestForm tourId="calm" month="september" onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Подготовить пожелания' }));
    expect(screen.getByLabelText('Подготовленная сводка')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Ваши пожелания'), {
      target: { value: 'Больше прогулок' },
    });
    expect(screen.queryByLabelText('Подготовленная сводка')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Подготовить пожелания' }));
    view.rerender(<StandardRequestForm tourId="active" month="october" onBack={vi.fn()} />);
    expect(screen.queryByLabelText('Подготовленная сводка')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Подготовить пожелания' }));
    const summary = screen.getByLabelText('Подготовленная сводка') as HTMLTextAreaElement;
    expect(summary.value).toContain('Тип поездки: Активный');
    expect(summary.value).toContain('Желаемый месяц: Октябрь');
  });

  it('offers a manual copy fallback and keeps a real return to the map', async () => {
    const onBack = vi.fn();
    vi.stubGlobal('navigator', { clipboard: undefined });
    render(<StandardRequestForm tourId="calm" month="september" onBack={onBack} />);
    fireEvent.click(screen.getByRole('button', { name: 'Подготовить пожелания' }));
    fireEvent.click(screen.getByRole('button', { name: 'Скопировать' }));
    expect(await screen.findByText('Выделили сводку: скопируйте её вручную.')).toBeInTheDocument();
    expect(screen.getByLabelText('Подготовленная сводка')).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'К маршруту' }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
