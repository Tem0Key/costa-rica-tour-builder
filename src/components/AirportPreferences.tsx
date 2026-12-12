import type { TripInput } from '../domain/types';

interface AirportPreferencesProps {
  input: TripInput;
  onChange: (patch: Partial<TripInput>) => void;
  idPrefix?: string;
}
export function AirportPreferences({ input, onChange, idPrefix = '' }: AirportPreferencesProps) {
  return (
    <details className="optional-fields">
      <summary>Аэропорты и темп поездки</summary>
      <label className="field" htmlFor={`${idPrefix}start-region`}>
        Район прилёта
        <select
          id={`${idPrefix}start-region`}
          value={input.startRegion}
          onChange={(e) => onChange({ startRegion: e.target.value as TripInput['startRegion'] })}
        >
          <option value="unknown">Уточню позже</option>
          <option value="central">Район Сан-Хосе</option>
          <option value="guanacaste">Гуанакасте</option>
        </select>
      </label>
      <label className="field" htmlFor={`${idPrefix}end-region`}>
        Район вылета
        <select
          id={`${idPrefix}end-region`}
          value={input.endRegion}
          onChange={(e) => onChange({ endRegion: e.target.value as TripInput['endRegion'] })}
        >
          <option value="unknown">Уточню позже</option>
          <option value="central">Район Сан-Хосе</option>
          <option value="guanacaste">Гуанакасте</option>
        </select>
      </label>
      <label className="field" htmlFor={`${idPrefix}pace`}>
        Темп
        <select
          id={`${idPrefix}pace`}
          value={input.pace}
          onChange={(e) => onChange({ pace: e.target.value as TripInput['pace'] })}
        >
          <option value="relaxed">Спокойный</option>
          <option value="balanced">Сбалансированный</option>
          <option value="active">Больше впечатлений</option>
        </select>
      </label>
    </details>
  );
}
