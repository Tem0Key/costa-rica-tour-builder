import { useEffect, useMemo, useRef, useState } from 'react';
import type { StandardTourId } from '../content/tours';
import {
  createStandardTourPlan,
  MONTH_LABELS,
  TRAVEL_MONTHS,
  type TravelMonth,
} from '../domain/standardTourPlans';
import type { MapCamera } from '../hooks/useTourCamera';
import { StandardRouteMap } from './StandardRouteMap';
import '../styles/standard-trip.css';

interface StandardTripPlanProps {
  tourId: StandardTourId;
  month: TravelMonth | undefined;
  mapCamera: MapCamera;
  onRequest: () => void;
  onChangeMonth: (month: TravelMonth) => void;
}

export function StandardTripPlan({
  tourId,
  month,
  mapCamera,
  onRequest,
  onChangeMonth,
}: StandardTripPlanProps) {
  const plan = useMemo(() => createStandardTourPlan(tourId), [tourId]);
  const [replay, setReplay] = useState<number | null>(0);
  const [showOtherPlaces, setShowOtherPlaces] = useState(false);
  const [current, setCurrent] = useState(0);
  const rail = useRef<HTMLOListElement>(null);
  const months = useRef<HTMLDivElement>(null);
  const pendingScroll = useRef<number>();
  const selectedId = mapCamera.region?.tourId === tourId ? mapCamera.region.stageId : null;
  const overview = () => {
    setReplay(null);
    mapCamera.focus(null);
  };

  useEffect(() => () => window.clearTimeout(pendingScroll.current), []);
  useEffect(() => {
    const phone = window.matchMedia?.('(width < 760px)');
    const alignCard = () => {
      const list = rail.current;
      if (list && phone?.matches) list.scrollLeft = current * list.clientWidth;
    };
    phone?.addEventListener('change', alignCard);
    return () => phone?.removeEventListener('change', alignCard);
  }, [current]);

  function select(index: number, source: 'card' | 'map' | 'swipe' | 'dot') {
    window.clearTimeout(pendingScroll.current);
    const stageId = plan.days[index].id;
    if (selectedId === stageId && (source === 'card' || source === 'map')) {
      overview();
      return;
    }
    setCurrent(index);
    setReplay(null);
    mapCamera.focus({ tourId, stageId });
    const list = rail.current;
    if (source !== 'swipe' && list && list.scrollWidth > list.clientWidth) {
      list.scrollTo({
        left: index * list.clientWidth,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    }
  }
  function readSwipe() {
    // Wait for the snap to settle so a jump from 1 to 3 never visits 2.
    window.clearTimeout(pendingScroll.current);
    pendingScroll.current = window.setTimeout(() => {
      const list = rail.current;
      if (!list?.clientWidth || list.scrollWidth <= list.clientWidth) return;
      const index = Math.round(list.scrollLeft / list.clientWidth);
      if (index !== current && plan.days[index]) select(index, 'swipe');
    }, 95);
  }
  const editMonth = () => {
    const group = months.current;
    const button =
      group?.querySelector<HTMLButtonElement>('button[aria-pressed=true]') ??
      group?.querySelector('button');
    button?.focus({ preventScroll: true });
    group?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
  };

  return (
    <main className="standard-trip standard-trip-plan" aria-labelledby="standard-plan-title">
      <div className="standard-trip-heading">
        <p className="standard-trip-eyebrow">{plan.label} тур</p>
        <h1 id="standard-plan-title">Пример маршрута</h1>
        <p>Этапы и время в пути предварительные.</p>
      </div>
      <div className="standard-trip-layout">
        <section className="standard-trip-map-panel" aria-label="Карта направлений поездки">
          <div className="standard-trip-map-frame">
            <StandardRouteMap
              plan={plan}
              selectedId={selectedId}
              replay={replay}
              onSelect={(index) => select(index, 'map')}
              showOtherPlaces={showOtherPlaces}
            />
          </div>
          <div className="standard-trip-map-controls">
            <button type="button" onClick={overview}>
              <span aria-hidden="true">⤢</span> Весь маршрут
            </button>
            <button
              type="button"
              onClick={() => {
                mapCamera.focus(null);
                setReplay((n) => (n ?? 0) + 1);
              }}
            >
              <span aria-hidden="true">↻</span> Повторить маршрут
            </button>
            <button
              type="button"
              aria-pressed={showOtherPlaces}
              onClick={() => setShowOtherPlaces((v) => !v)}
            >
              Другие места
            </button>
          </div>
        </section>
        <section className="standard-trip-stages" aria-label="Этапы поездки">
          <ol ref={rail} onScroll={readSwipe}>
            {plan.days.map((stage, i) => (
              <li key={stage.id}>
                <button
                  type="button"
                  className="standard-trip-stage"
                  aria-pressed={selectedId === stage.id}
                  onClick={() => select(i, 'card')}
                  onKeyDown={(e) => {
                    const next =
                      i +
                      (['ArrowRight', 'ArrowDown'].includes(e.key)
                        ? 1
                        : ['ArrowLeft', 'ArrowUp'].includes(e.key)
                          ? -1
                          : 0);
                    if (i === next || !plan.days[next]) return;
                    e.preventDefault();
                    rail.current?.querySelectorAll('button')[next]?.focus({ preventScroll: true });
                    select(next, 'dot');
                  }}
                >
                  <span className="standard-trip-stage-number">Этап {stage.dayNumber}</span>
                  <span className="standard-trip-stage-region">{stage.region}</span>
                  <strong>{stage.title}</strong>
                  <span className="stage-description">{stage.description}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="stage-dots" role="group" aria-label="Перейти к этапу">
            {plan.days.map((stage, i) => (
              <button
                key={stage.id}
                type="button"
                aria-label={'Показать этап ' + stage.dayNumber}
                aria-current={i === current ? 'step' : undefined}
                onClick={() => select(i, 'dot')}
              />
            ))}
          </div>
          <div className="standard-schedule">
            <p id="month-choice">Месяц поездки</p>
            <div
              className="standard-months"
              role="group"
              aria-labelledby="month-choice"
              ref={months}
            >
              {TRAVEL_MONTHS.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === month}
                  onClick={() => onChangeMonth(id)}
                >
                  {MONTH_LABELS[id]}
                </button>
              ))}
            </div>
            <p className="schedule-note" id="schedule-note">
              {month
                ? 'Точные даты согласуем при обсуждении.'
                : 'Выберите месяц, чтобы добавить пожелания.'}
            </p>
          </div>
          <div className="standard-trip-actions">
            <button
              type="button"
              className="standard-trip-primary"
              aria-describedby="schedule-note"
              disabled={!month}
              onClick={onRequest}
            >
              Добавить пожелания
            </button>
            <button type="button" className="month-edit" onClick={editMonth}>
              {month ? 'Изменить месяц' : 'Выбрать месяц'}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
