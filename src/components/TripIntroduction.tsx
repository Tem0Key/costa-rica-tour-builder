import { PlanetInterestPicker } from './PlanetInterestPicker';
import { CompassTripDates } from './CompassTripDates';
import type { CompassDateValue, ConfirmedCompassDates } from './CompassTripDates';
import { PLANET_INTERESTS } from '../content/planetInterests';
import type { PlanetPlanningRequest, PlanetSelectionDetail } from '../integrations/planet-types';
import type { TripInput } from '../domain/types';

interface TripIntroductionProps {
  planningRequest: PlanetPlanningRequest | null;
  onPlanningComplete: (id: number) => void;
  onPlanningError: (id: number) => void;
  input: TripInput;
  orderedIds: string[];
  error: string;
  onSelectionChange: (detail: PlanetSelectionDetail) => void;
  onDateChange: (value: CompassDateValue) => void;
  onDateConfirm: (value: ConfirmedCompassDates) => void;
}

export function TripIntroduction({
  planningRequest,
  onPlanningComplete,
  onPlanningError,
  input,
  orderedIds,
  error,
  onSelectionChange,
  onDateChange,
  onDateConfirm,
}: TripIntroductionProps) {
  return (
    <main
      className={`unified-constructor${planningRequest ? ' is-planning' : ''}`}
      aria-label="Интересы и даты поездки"
    >
      {planningRequest && (
        <p id="planning-status" className="visually-hidden" role="status" tabIndex={-1}>
          Составляем маршрут по выбранным интересам.
        </p>
      )}
      <section
        id="configuration-interests"
        className="interest-step"
        aria-label="Интересы"
        aria-busy={Boolean(planningRequest)}
      >
        <h1 className="visually-hidden">Ваша поездка по Коста-Рике</h1>
        <div className="interest-planet-stage">
          <PlanetInterestPicker
            planningRequest={planningRequest}
            onPlanningComplete={onPlanningComplete}
            onPlanningError={onPlanningError}
            items={PLANET_INTERESTS}
            initialSelectedIds={orderedIds}
            onSelectionChange={onSelectionChange}
          />
        </div>
      </section>
      <section
        id="configuration-dates"
        className="date-step"
        aria-label="Даты поездки"
        hidden={Boolean(planningRequest)}
      >
        <CompassTripDates
          initialArrival={input.arrival}
          initialDeparture={input.departure}
          onChange={onDateChange}
          onConfirm={onDateConfirm}
        />
        {error && (
          <p id="intro-error" className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
