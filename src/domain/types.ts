export type AirportRegion = 'unknown' | 'central' | 'guanacaste';
export type TripPace = 'relaxed' | 'balanced' | 'active';
export interface TripInput {
  arrival: string;
  departure: string;
  interestIds: string[];
  startRegion: AirportRegion;
  endRegion: AirportRegion;
  pace: TripPace;
  priorityInterestIds?: string[];
  moreRest?: boolean;
  fewerRegions?: boolean;
  freeDates?: string[];
}
export interface Figure {
  image: string;
  alt: string;
  x: number;
  y: number;
  height: number;
}
export interface MapPlace {
  id: string;
  name: string;
  lat: number;
  lon: number;
  pin: { x: number; y: number };
  label: { direction: 'up' | 'down'; stemLength: number };
  figure?: Figure;
  precision: 'region' | 'reference';
  sources: string[];
}
export type DayKind =
  'arrival' | 'departure' | 'arrival-departure' | 'explore' | 'transfer' | 'rest';
export interface TripDay {
  id: string;
  dayNumber: number;
  date: string;
  kind: DayKind;
  region: string;
  regionLabel?: string;
  reason?: string;
  title: string;
  summary: string;
  placeIds: string[];
  interestIds: string[];
  warnings: string[];
}
export interface TripPlan {
  id: string;
  version: string;
  inputs: TripInput;
  durationDays: number;
  nights: number;
  days: TripDay[];
  places: MapPlace[];
  stopOrder: string[];
  coveredInterestIds: string[];
  uncoveredInterestIds: string[];
  warnings: string[];
  status: 'preliminary';
}
export interface Category {
  id: string;
  label: string;
}
