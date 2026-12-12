import { CATEGORIES } from '../domain/places';

export function SelectionSummary({ ids }: { ids: readonly string[] }) {
  const name = (id: string) => CATEGORIES.find((category) => category.id === id)?.label || id;
  return (
    <div className="selection-summary">
      <p className="selection-caption">Главное в вашей поездке</p>
      <ul className="selection-main">
        {ids.slice(0, 2).map((id) => (
          <li key={id}>
            <span aria-hidden="true">★</span> {name(id)}
          </li>
        ))}
      </ul>
      {ids.length > 2 && (
        <>
          <p className="selection-caption selection-extra-caption">По возможности</p>
          <ul className="selection-extra">
            {ids.slice(2).map((id) => (
              <li key={id}>{name(id)}</li>
            ))}
          </ul>
        </>
      )}
      {ids.length === 0 && <p className="technical-note">Интересы пока не выбраны.</p>}
    </div>
  );
}
