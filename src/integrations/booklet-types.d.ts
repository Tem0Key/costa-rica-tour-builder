import type { DetailedHTMLProps, HTMLAttributes } from 'react';

export interface BookletFact {
  value: string | number;
  label: string;
}

export interface BookletChapter {
  id: string;
  title: string;
  image: string;
  heroPosition?: { x: number; y: number };
  kicker?: string;
  credit?: string;
  place?: string;
  accent?: string;
  lead?: string;
  facts?: readonly BookletFact[];
  body?: readonly string[];
}

export interface BookletBook {
  eyebrow: string;
  title: string;
  subtitle: string;
  introTitle: string;
  introText: string;
  endTitle: string;
  backQuote: string;
}

export interface BookletLabels {
  chapter: string;
  cover: string;
  end: string;
  back: string;
  contents: string;
  prev: string;
  next: string;
  close: string;
  open: string;
  hint: string;
  tapCover: string;
  tapBack: string;
  photo: string;
  place: string;
  scroll: string;
  nextCh: string;
  prevCh: string;
}

export interface BookletChapterDetail {
  chapter: BookletChapter;
  index: number;
}

export interface BookletPageDetail {
  spread: number;
  total: number;
}

export interface BookletElement extends HTMLElement {
  chapters: BookletChapter[];
  book: Partial<BookletBook>;
  labels: Partial<BookletLabels>;
  next(): void;
  prev(): void;
  goTo(chapterIndex: number): void;
  openChapter(chapterIndex: number): void;
  closeChapter(): void;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'cr-booklet': DetailedHTMLProps<HTMLAttributes<BookletElement>, BookletElement> & {
        'no-fonts'?: string;
      };
    }
  }
}
