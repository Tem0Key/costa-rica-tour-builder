import { CATEGORIES } from '../domain/places';

interface InterestChoicesProps {
  selectedIds: string[];
  priorityIds: string[];
  hint: string;
  onToggle: (id: string) => void;
  onPriorityToggle: (id: string) => void;
}

export function InterestChoices({
  selectedIds,
  priorityIds,
  hint,
  onToggle,
  onPriorityToggle,
}: InterestChoicesProps) {
  return (
    <fieldset className="interest-fieldset">
      <legend>Что хочется увидеть?</legend>
      <div className="interest-choices">
        {CATEGORIES.map((category) => {
          const selected = selectedIds.includes(category.id);
          const priority = priorityIds.includes(category.id);
          return (
            <div className={`interest-option${priority ? ' is-priority' : ''}`} key={category.id}>
              <label className="interest-choice">
                <input
                  name="interest"
                  type="checkbox"
                  value={category.id}
                  checked={selected}
                  onChange={() => onToggle(category.id)}
                />
                <span>{category.label}</span>
              </label>
              <button
                className="priority-star desktop-only"
                type="button"
                data-priority-id={category.id}
                aria-pressed={priority}
                aria-label={`${priority ? 'Убрать из главных' : 'Сделать главным'}: ${category.label}`}
                aria-describedby="priority-guide"
                disabled={!selected}
                title={
                  selected
                    ? priority
                      ? 'Главный интерес'
                      : 'Отметить главным'
                    : 'Сначала выберите интерес'
                }
                onClick={() => onPriorityToggle(category.id)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m12 3 2.78 5.64L21 9.55l-4.5 4.39 1.06 6.2L12 17.21l-5.56 2.93 1.06-6.2L3 9.55l6.22-.91L12 3Z" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>
      <div className="priority-guide desktop-only" id="priority-guide">
        <p>
          <span aria-hidden="true">★</span> Отметьте до двух главных интересов{' '}
          <strong>{priorityIds.length}/2</strong>
        </p>
        <span id="priority-feedback" role="status">
          {hint || 'Остальные учтём по возможности.'}
        </span>
      </div>
    </fieldset>
  );
}
