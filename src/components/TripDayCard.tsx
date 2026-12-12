import type { TripDay } from '../domain/types';

const KIND_NAMES: Record<TripDay['kind'], string> = {
  arrival: 'Прилёт',
  departure: 'Вылет',
  'arrival-departure': 'Перелёты',
  explore: 'Впечатления',
  transfer: 'Переезд',
  rest: 'Свободный день',
};

interface TripDayCardProps {
  day: TripDay;
  selection: 'none' | 'animated' | 'manual';
  freeDates: string[];
  disabled: boolean;
  onSelect: (id: string) => void;
  onFreeDateToggle: (day: TripDay) => void;
}

export function TripDayCard({
  day,
  selection,
  freeDates,
  disabled,
  onSelect,
  onFreeDateToggle,
}: TripDayCardProps) {
  const selected = selection !== 'none';
  const forcedFree = freeDates.includes(day.date);
  const canChange = day.kind === 'explore' || (day.kind === 'rest' && forcedFree);
  const date = new Intl.DateTimeFormat('ru', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${day.date}T12:00:00Z`));
  return (
    <li
      className={`day-card${selected ? ' is-selected' : ''}${selection === 'manual' ? ' is-expanded' : ''}`}
      data-day-kind={day.kind}
    >
      <button
        type="button"
        data-day-id={day.id}
        aria-pressed={selected}
        className={selected ? 'day-item is-active' : 'day-item'}
        onClick={() => onSelect(day.id)}
      >
        <span className="day-index">
          День {day.dayNumber}
          <time dateTime={day.date}>{date}</time>
        </span>
        <span className="day-content">
          <span className={`day-kind desktop-only day-kind-${day.kind}`}>
            {KIND_NAMES[day.kind]}
          </span>
          <strong>{day.title}</strong>
          {day.regionLabel && <span className="day-region desktop-only">{day.regionLabel}</span>}
          <span className="day-summary">{day.summary}</span>
          {day.reason && <span className="day-reason desktop-only">{day.reason}</span>}
        </span>
      </button>
      <div className="day-card-actions desktop-only">
        {canChange ? (
          <button
            type="button"
            className="day-free-action"
            data-free-date={day.date}
            disabled={disabled}
            aria-pressed={forcedFree}
            onClick={() => onFreeDateToggle(day)}
          >
            {forcedFree ? 'Снять отметку свободного дня' : 'Оставить день свободным'}
          </button>
        ) : (
          <span className="day-protected">
            {day.kind === 'rest'
              ? 'В плане уже есть время на отдых'
              : day.kind === 'transfer'
                ? 'Резерв для смены района'
                : 'Резерв для перелёта'}
          </span>
        )}
      </div>
    </li>
  );
}
