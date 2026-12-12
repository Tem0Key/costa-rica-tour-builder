import type { TripDay, TripPlan } from './types';

/**
 * Matches each route visit to the day that introduced it. The planner builds
 * stopOrder from this same chronological sequence, collapsing only consecutive
 * identical places; a later return therefore keeps its own day.
 */
export function routeVisitDays(plan: TripPlan): TripDay[] {
  const visits: TripDay[] = [];
  let previousPlaceId: string | undefined;
  for (const day of plan.days) {
    for (const placeId of day.placeIds) {
      if (placeId !== previousPlaceId) visits.push(day);
      previousPlaceId = placeId;
    }
  }
  return visits;
}
