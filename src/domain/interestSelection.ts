import { CATEGORIES } from './places';

const knownIds = new Set(CATEGORIES.map((category) => category.id));

export function orderedInterests(
  selected: readonly string[],
  priorities: readonly string[] = [],
  savedOrder?: readonly string[],
): string[] {
  const valid = [...new Set(selected.filter((id) => knownIds.has(id)))];
  const first = (savedOrder ?? priorities).filter((id) => valid.includes(id));
  return [...new Set([...first, ...valid])];
}

export function selectionPreferences(ids: readonly string[]) {
  const interestIds = orderedInterests(ids);
  return { interestIds, priorityInterestIds: interestIds.slice(0, 2) };
}
