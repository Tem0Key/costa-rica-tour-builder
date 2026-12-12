import { useMemo, useState } from 'react';
import type { StandardTourId } from '../content/tours';
import {
  createStandardTourPlan,
  MONTH_LABELS,
  type TravelMonth,
} from '../domain/standardTourPlans';
import { IslandMap } from './IslandMap';
import '../styles/standard-trip.css';

interface StandardTripPlanProps {
  tourId: StandardTourId;
  month: TravelMonth;
  onRequest: () => void;
  onChangeMonth: () => void;
}

export function StandardTripPlan({
  tourId,
  month,
  onRequest,
  onChangeMonth,
}: StandardTripPlanProps) {
  const plan = useMemo(() => createStandardTourPlan(tourId), [tourId]);
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [showOtherPlaces, setShowOtherPlaces] = useState(false);
  const currentStageId = plan.days.some((stage) => stage.id === selectedStageId)
    ? selectedStageId
    : plan.days[0].id;

  return (
    <main className="standard-trip standard-trip-plan" aria-labelledby="standard-plan-title">
      <div className="standard-trip-heading">
        <p className="standard-trip-eyebrow">
          {plan.label} · {MONTH_LABELS[month]}
        </p>
        <h1 id="standard-plan-title">Пример маршрута</h1>
        <p>
          Так может выглядеть ваша поездка. Точные даты и программу согласуем; этапы на карте
          показывают направления, а не расписание по дням.
        </p>
      </div>
      <div className="standard-trip-layout">
        <section className="standard-trip-map-panel" aria-label="Карта направлений поездки">
          <div className="standard-trip-map-controls">
            <button type="button" onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? 'Пауза' : 'Показать маршрут'}
            </button>
            <label>
              <input
                type="checkbox"
                checked={showOtherPlaces}
                onChange={(event) => setShowOtherPlaces(event.target.checked)}
              />
              Другие места
            </label>
          </div>
          <div className="standard-trip-map-frame">
            <IslandMap
              plan={plan}
              selectedDayId={playing ? null : currentStageId}
              playing={playing}
              showOtherPlaces={showOtherPlaces}
              unitLabel="stage"
              onDaySelect={(id) => {
                setSelectedStageId(id);
                setPlaying(false);
              }}
              onAnimatedPlaceChange={(placeId) => {
                if (!playing || !placeId) return;
                const stage = plan.days.find((item) => item.placeIds.includes(placeId));
                if (stage) setSelectedStageId(stage.id);
              }}
            />
          </div>
          <p className="standard-trip-map-caption">
            Линия связывает примерные места. Порядок остановок уточним с учётом ваших рейсов.
          </p>
        </section>
        <section className="standard-trip-stages" aria-label="Этапы поездки">
          <ol>
            {plan.days.map((stage) => (
              <li key={stage.id}>
                <button
                  type="button"
                  className="standard-trip-stage"
                  aria-pressed={stage.id === currentStageId}
                  onClick={() => {
                    setSelectedStageId(stage.id);
                    setPlaying(false);
                  }}
                >
                  <span className="standard-trip-stage-number">Этап {stage.dayNumber}</span>
                  <strong>{stage.title}</strong>
                  <span className="standard-trip-stage-region">{stage.region}</span>
                  <span>{stage.description}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="standard-trip-actions">
            <button type="button" className="standard-trip-primary" onClick={onRequest}>
              Добавить пожелания
            </button>
            <button type="button" className="standard-trip-secondary" onClick={onChangeMonth}>
              Изменить месяц
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
