import { useEffect, useRef, useState } from 'react';
import { bindCompassMotion } from '../integrations/compassMotion';
import type {
  CompassDatePickerElement,
  CompassDateValue,
  ConfirmedCompassDates,
} from '../integrations/compass-types';
import '../styles/compass.css';

export type { CompassDateValue, ConfirmedCompassDates } from '../integrations/compass-types';

interface CompassTripDatesProps {
  initialArrival: string;
  initialDeparture: string;
  onChange: (value: CompassDateValue) => void;
  onConfirm: (value: ConfirmedCompassDates) => void;
  id?: string;
  className?: string;
}

function validCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function readValue(value: unknown): CompassDateValue | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  if (!validCalendarDate(item.start) || !['A', 'B', 'done'].includes(String(item.step)))
    return null;
  if (item.end === null && item.nights === null) {
    return {
      start: item.start,
      end: null,
      nights: null,
      step: item.step as CompassDateValue['step'],
    };
  }
  if (
    !validCalendarDate(item.end) ||
    typeof item.nights !== 'number' ||
    !Number.isInteger(item.nights)
  )
    return null;
  const difference =
    (Date.parse(`${item.end}T00:00:00Z`) - Date.parse(`${item.start}T00:00:00Z`)) / 86_400_000;
  if (difference < 1 || difference !== item.nights) return null;
  return {
    start: item.start,
    end: item.end,
    nights: item.nights,
    step: item.step as CompassDateValue['step'],
  };
}

/** Adapts the supplied element's events without controlling its wheel or confirmation state. */
export function CompassTripDates({
  initialArrival,
  initialDeparture,
  onChange,
  onConfirm,
  id = 'trip-compass',
  className = '',
}: CompassTripDatesProps) {
  const elementRef = useRef<CompassDatePickerElement>(null);
  const callbacks = useRef({ onChange, onConfirm });
  const initialDates = useRef({
    start: validCalendarDate(initialArrival) ? initialArrival : undefined,
    end: validCalendarDate(initialDeparture) ? initialDeparture : undefined,
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    callbacks.current = { onChange, onConfirm };
  }, [onChange, onConfirm]);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    let active = true;
    let attached = false;
    let releaseMotion: (() => void) | undefined;
    const change = (event: Event) => {
      const value = readValue((event as CustomEvent<unknown>).detail);
      if (value) callbacks.current.onChange(value);
    };
    const confirm = (event: Event) => {
      const value = readValue((event as CustomEvent<unknown>).detail);
      if (value?.step === 'done' && value.end !== null && value.nights !== null) {
        callbacks.current.onConfirm({
          ...value,
          end: value.end,
          nights: value.nights,
          step: 'done',
        });
      }
    };
    void customElements.whenDefined('compass-date-picker').then(() => {
      if (!active || !element.isConnected) return;
      element.addEventListener('change', change);
      element.addEventListener('confirm', confirm);
      releaseMotion = bindCompassMotion(element);
      attached = true;
      setReady(true);
      // reset() emits no event. Read the actual native value, including its unset end.
      const value = readValue(element.value);
      if (value) callbacks.current.onChange(value);
    });
    return () => {
      active = false;
      releaseMotion?.();
      if (attached) {
        element.removeEventListener('change', change);
        element.removeEventListener('confirm', confirm);
      }
    };
  }, []);

  return (
    <div className={`compass-trip-dates ${className}`.trim()}>
      <p className="visually-hidden" id={`${id}-help`}>
        Выберите день прилёта и подтвердите галочкой. Затем выберите день вылета и подтвердите.
        После выбора двух интересов и подтверждения дат откроется маршрут.
      </p>
      <compass-date-picker
        id={id}
        ref={elementRef}
        start={initialDates.current.start}
        end={initialDates.current.end}
        no-fonts=""
        aria-label="Даты прилёта и вылета"
        aria-describedby={`${id}-help ${id}-controls`}
      />
      {!ready && (
        <p className="compass-loading" role="status">
          Загружаем выбор дат…
        </p>
      )}
      <p className="visually-hidden" id={`${id}-controls`}>
        Тяните шкалу или прокручивайте колесо. Нажмите на активную дату, чтобы листать месяцы.
      </p>
    </div>
  );
}
