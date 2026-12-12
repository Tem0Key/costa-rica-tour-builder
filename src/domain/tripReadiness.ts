import { CATEGORIES } from './places';
import { countTripDays } from './planner';
import type { TripInput } from './types';

const KNOWN_INTEREST_IDS = new Set(CATEGORIES.map((category) => category.id));

interface DateConfirmation {
  datesConfirmed: boolean;
  confirmedDateKey: string;
}

/** UI readiness is stricter than the planner's legacy technical input support. */
export function canBuildItinerary(
  input: Pick<TripInput, 'arrival' | 'departure' | 'interestIds'>,
  confirmation: DateConfirmation,
): boolean {
  if (
    !Array.isArray(input.interestIds) ||
    input.interestIds.some((id) => !KNOWN_INTEREST_IDS.has(id)) ||
    new Set(input.interestIds).size < 2 ||
    confirmation.datesConfirmed !== true ||
    confirmation.confirmedDateKey !== `${input.arrival}|${input.departure}`
  ) {
    return false;
  }
  try {
    const days = countTripDays(input.arrival, input.departure);
    return days >= 2 && days <= 60;
  } catch {
    return false;
  }
}
