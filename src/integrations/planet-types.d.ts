import type { DetailedHTMLProps, HTMLAttributes } from 'react';

export interface PlanetItem {
  id: string | number;
  title?: string;
  category?: string;
  image?: string;
  background?: string;
  description?: string;
  tags?: string[];
  meta?: { label: string; value: string }[];
  [key: string]: unknown;
}

export interface PlanetSelectionDetail {
  ids: string[];
  main: PlanetItem[];
  extra: PlanetItem[];
}

export interface PlanetPlanningRequest {
  id: number;
  start: string;
  end: string;
  nights: number;
}

export interface PlanetPlanningOptions {
  start: string;
  end: string;
  nights?: number;
  duration?: number;
  showResult?: boolean;
}

export interface PlanetPlanningResult extends PlanetSelectionDetail {
  start: string | null;
  end: string | null;
}

export interface PlanetLabels {
  selected: string;
  clear: string;
  main: string;
  extra: string;
  empty: string;
  card: string;
  holdHint: string;
  inMain: string;
  inExtra: string;
  holdRemove: string;
  help: string;
  move: string;
  open: string;
  remove: string;
  stage: string;
  planning?: string;
  planned?: string;
  edit?: string;
  months?: string[];
  nights?: (count: number) => string;
}

export interface PlanetGalleryElement extends HTMLElement {
  items: PlanetItem[];
  selected: string[];
  labels: Partial<PlanetLabels>;
  readonly mainCount: number;
  readonly holdMs: number;
  focusItem(id: string | number): void;
  zoomOut(): void;
  clearSelection(): void;
  plan(options: PlanetPlanningOptions): Promise<PlanetPlanningResult>;
  resetPlanning(): void;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'planet-gallery': DetailedHTMLProps<
        HTMLAttributes<PlanetGalleryElement>,
        PlanetGalleryElement
      > & {
        'main-count'?: string;
        'hold-ms'?: string;
        'no-fonts'?: string;
        'no-idle'?: string;
        'no-repeat'?: string;
      };
    }
  }
}
