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
import { useRouteAnimation } from '../src/hooks/useRouteAnimation';

vi.mock('../src/hooks/useStageScale', () => ({ useStageScale: () => 0.8 }));
vi.mock('../src/hooks/useRouteAnimation', () => ({ useRouteAnimation: vi.fn() }));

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

  it('links stage selection to existing map pins while retaining month and navigation callbacks', () => {
    const onRequest = vi.fn();
    const onChangeMonth = vi.fn();
    const view = render(
      <StandardTripPlan
        tourId="active"
        month="october"
        onRequest={onRequest}
        onChangeMonth={onChangeMonth}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Пример маршрута' })).toBeInTheDocument();
    expect(screen.getByText('Активный · Октябрь')).toBeInTheDocument();
    expect(screen.queryByText(/202\d/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Этап 2 Подняться к кронам/ }));
    expect(
      view.container.querySelector('.island-place-label[data-place-id="monteverde"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Монтеверде\. Этап 2/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Монтеверде\. День/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Показать маршрут' }));
    const animation = vi.mocked(useRouteAnimation).mock.calls.at(-1)![0];
    act(() => animation.onActiveStopChange?.('sarapiqui', 2));
    expect(screen.getByRole('button', { name: /Этап 3 Добавить реку и движение/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Добавить пожелания' }));
    fireEvent.click(screen.getByRole('button', { name: 'Изменить месяц' }));
    expect(onRequest).toHaveBeenCalledOnce();
    expect(onChangeMonth).toHaveBeenCalledOnce();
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
