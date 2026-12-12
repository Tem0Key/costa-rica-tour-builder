import type { TripPlan } from '../domain/types';

export interface TouristWishes {
  name: string;
  contact: string;
  wishes: string;
}

export interface TripRequestPayload {
  schemaVersion: '1';
  requestId: string;
  createdAt: string;
  tourist: TouristWishes;
  trip: TripPlan;
}

export type TripRequestResult =
  | { status: 'not-configured'; message: string }
  | { status: 'accepted'; id: string; message: string }
  | { status: 'error'; message: string };

export interface RequestApiConfig {
  mode: 'mock' | 'http';
  baseUrl: string;
  timeoutMs?: number;
  fetcher?: typeof fetch;
}

export interface RequestMetadata {
  requestId?: string;
  createdAt?: string;
}
