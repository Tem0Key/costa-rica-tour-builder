import type { DetailedHTMLProps, HTMLAttributes } from 'react';

export interface CompassDateValue {
  start: string;
  end: string | null;
  nights: number | null;
  step: 'A' | 'B' | 'done';
}

export interface ConfirmedCompassDates extends CompassDateValue {
  end: string;
  nights: number;
  step: 'done';
}

export interface CompassDatePickerElement extends HTMLElement {
  readonly value: CompassDateValue;
  reset(): void;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'compass-date-picker': DetailedHTMLProps<
        HTMLAttributes<CompassDatePickerElement>,
        CompassDatePickerElement
      > & {
        start?: string;
        end?: string;
        min?: string;
        'no-fonts'?: string;
      };
    }
  }
}
