import type { DetailedHTMLProps, HTMLAttributes } from 'react';

export interface TripStyleData {
  id: string;
  label: string;
  title: string;
  pace: 0 | 1 | 2 | 3;
  text: string;
  tags: readonly string[];
  cta: string;
  image: string;
  credit?: string;
  kind?: 'custom' | 'booklet';
}

export interface TourImageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TourImageSource {
  rect: TourImageRect;
  imageRect?: TourImageRect;
  image: string;
  objectPosition: string;
  borderRadius: string;
}

export type TourImageTarget = TourImageSource;

export interface TourFact {
  v: string | number;
  k: string;
}

export interface TourPagePhoto {
  image: string;
  caption?: string;
  credit?: string;
}

export interface TourPageData {
  id: string;
  label: string;
  accent?: string;
  hero: TourPagePhoto & {
    type: string;
    kicker?: string;
    title: string;
    text: readonly string[];
    facts?: readonly TourFact[];
  };
  sections: readonly (TourPagePhoto & {
    kicker?: string;
    title: string;
    text: string;
    facts?: readonly TourFact[];
  })[];
  cta: TourPagePhoto & {
    kicker?: string;
    title: string;
    button: string;
    back: string;
  };
}

export interface IntroElement extends HTMLElement {
  images: string[];
  play(): void | Promise<void>;
  skip(): void;
}

export interface TripStylesElement extends HTMLElement {
  tours: TripStyleData[];
  active: number;
}

export interface ReadyTourElement extends HTMLElement {
  tour: TourPageData;
  readonly index: number;
  readonly total: number;
  next(): void;
  prev(): void;
  go(index: number): void;
}

export interface TripStyleChooseDetail {
  index: number;
  tour: TripStyleData | null;
}

export interface TourConfirmDetail {
  id: string;
  tour: TourPageData;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'cr-intro': DetailedHTMLProps<HTMLAttributes<IntroElement>, IntroElement> & {
        'no-fonts'?: string;
        once?: string;
      };
      'trip-styles': DetailedHTMLProps<HTMLAttributes<TripStylesElement>, TripStylesElement> & {
        'no-fonts'?: string;
      };
      'tour-page': DetailedHTMLProps<HTMLAttributes<ReadyTourElement>, ReadyTourElement> & {
        'no-fonts'?: string;
      };
    }
  }
}
