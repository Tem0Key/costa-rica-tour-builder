import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CostaRicaBooklet } from '../src/components/CostaRicaBooklet';
import type {
  BookletBook,
  BookletChapter,
  BookletElement,
  BookletLabels,
} from '../src/integrations/booklet-types';

class FixtureBooklet extends HTMLElement implements BookletElement {
  static created: FixtureBooklet[] = [];
  private data: BookletChapter[] = [];
  private cover: Partial<BookletBook> = {};
  private words: Partial<BookletLabels> = {};
  chapterWrites = 0;
  bookWrites = 0;
  labelWrites = 0;
  spread = 0;
  reading = false;
  previousOverflow = '';
  connectedSnapshot: { chapters: string[]; title?: string; noFonts: boolean } | null = null;

  constructor() {
    super();
    FixtureBooklet.created.push(this);
    const shadow = this.attachShadow({ mode: 'open' });
    const dialog = document.createElement('section');
    dialog.setAttribute('role', 'dialog');
    for (const name of ['Previous chapter', 'Next chapter', 'Close chapter']) {
      const button = document.createElement('button');
      button.textContent = name;
      button.getClientRects = () => [{ width: 44, height: 44 }] as unknown as DOMRectList;
      dialog.append(button);
    }
    shadow.append(dialog);
  }

  get chapters() {
    return [...this.data];
  }
  set chapters(value: BookletChapter[]) {
    this.data = value;
    this.chapterWrites += 1;
    this.spread = 0;
  }
  get book() {
    return this.cover;
  }
  set book(value: Partial<BookletBook>) {
    this.cover = value;
    this.bookWrites += 1;
  }
  get labels() {
    return this.words;
  }
  set labels(value: Partial<BookletLabels>) {
    this.words = value;
    this.labelWrites += 1;
  }
  connectedCallback() {
    this.connectedSnapshot = {
      chapters: this.data.map((chapter) => chapter.id),
      title: this.cover.title,
      noFonts: this.hasAttribute('no-fonts'),
    };
  }
  disconnectedCallback() {
    if (this.reading) document.documentElement.style.overflow = this.previousOverflow;
  }
  next() {
    this.spread += 1;
    this.dispatchEvent(
      new CustomEvent('pagechange', { detail: { spread: this.spread, total: 3 } }),
    );
  }
  prev() {
    this.spread -= 1;
  }
  goTo(index: number) {
    this.spread = index + 1;
  }
  openChapter(index: number) {
    this.reading = true;
    this.previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    this.dispatchEvent(
      new CustomEvent('chapteropen', { detail: { chapter: this.data[index], index } }),
    );
  }
  closeChapter() {
    this.reading = false;
    document.documentElement.style.overflow = this.previousOverflow;
    this.dispatchEvent(
      new CustomEvent('chapterclose', { detail: { chapter: this.data[0], index: 0 } }),
    );
  }
}

if (!customElements.get('cr-booklet')) customElements.define('cr-booklet', FixtureBooklet);

const chapters: BookletChapter[] = [
  {
    id: 'nature',
    title: 'Леса и водопады',
    image: '/assets/booklet/forest.webp',
    facts: [{ value: '6%', label: 'Пример факта в тестовой fixture' }],
    body: ['Тестовый текст главы.'],
  },
  { id: 'volcano', title: 'Вулканы', image: '/assets/booklet/volcano.webp' },
];
const book: Partial<BookletBook> = { title: 'Коста-Рика', subtitle: 'Причины приехать' };

beforeEach(() => {
  FixtureBooklet.created = [];
  document.documentElement.style.overflow = '';
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.documentElement.style.overflow = '';
});

async function booklet(container: HTMLElement) {
  await waitFor(() => expect(container.querySelector('cr-booklet')).not.toBeNull());
  return container.querySelector('cr-booklet') as FixtureBooklet;
}

it('configures supplied chapters and no-fonts before connecting, without showing native demo content', async () => {
  const view = render(<CostaRicaBooklet chapters={chapters} book={book} />);
  const node = await booklet(view.container);
  expect(node.connectedSnapshot).toEqual({
    chapters: ['nature', 'volcano'],
    title: 'Коста-Рика',
    noFonts: true,
  });
  expect(node.id).toBe('costa-rica-booklet');
  expect(node.chapterWrites).toBe(1);
  expect(node.bookWrites).toBe(1);
  expect(node.labelWrites).toBe(1);
  expect(node.chapters).toEqual(chapters);
  expect(node.chapters[0]).not.toBe(chapters[0]);
  expect(view.container.querySelector('.booklet-load-status')).toBeNull();
});

it('keeps the same native node and spread across StrictMode and equivalent parent renders', async () => {
  const view = render(
    <StrictMode>
      <CostaRicaBooklet chapters={chapters} book={book} />
    </StrictMode>,
  );
  const node = await booklet(view.container);
  node.goTo(1);
  view.rerender(
    <StrictMode>
      <CostaRicaBooklet chapters={chapters.map((chapter) => ({ ...chapter }))} book={{ ...book }} />
    </StrictMode>,
  );
  expect(view.container.querySelector('cr-booklet')).toBe(node);
  expect(FixtureBooklet.created).toHaveLength(1);
  expect(node.spread).toBe(2);
  expect(node.chapterWrites).toBe(1);
  expect(node.bookWrites).toBe(1);
});

it('applies a real content replacement without recreating the host', async () => {
  const view = render(<CostaRicaBooklet chapters={chapters} book={book} />);
  const node = await booklet(view.container);
  view.rerender(
    <CostaRicaBooklet
      chapters={[...chapters, { id: 'beach', title: 'Пляжи', image: '/beach.webp' }]}
      book={{ title: 'Другая обложка' }}
    />,
  );
  expect(view.container.querySelector('cr-booklet')).toBe(node);
  expect(node.chapters).toHaveLength(3);
  expect(node.book.title).toBe('Другая обложка');
  expect(node.chapterWrites).toBe(2);
});

it('uses current event callbacks and labels the native story dialog by its chapter', async () => {
  const firstOpen = vi.fn();
  const nextOpen = vi.fn();
  const onClose = vi.fn();
  const onPage = vi.fn();
  const view = render(<CostaRicaBooklet chapters={chapters} onChapterOpen={firstOpen} />);
  const node = await booklet(view.container);
  view.rerender(
    <CostaRicaBooklet
      chapters={chapters}
      onChapterOpen={nextOpen}
      onChapterClose={onClose}
      onPageChange={onPage}
    />,
  );
  act(() => {
    node.openChapter(0);
    node.next();
    node.closeChapter();
  });
  expect(firstOpen).not.toHaveBeenCalled();
  expect(nextOpen).toHaveBeenCalledWith({ chapter: chapters[0], index: 0 });
  expect(onClose).toHaveBeenCalledWith({ chapter: chapters[0], index: 0 });
  expect(onPage).toHaveBeenCalledWith({ spread: 1, total: 3 });
  expect(node.shadowRoot!.querySelector('[role="dialog"]')).toHaveAttribute(
    'aria-label',
    'Леса и водопады',
  );
  expect(node.chapterWrites).toBe(1);
});

it('keeps keyboard Tab inside an open native story without changing native controls', async () => {
  const view = render(<CostaRicaBooklet chapters={chapters} />);
  const node = await booklet(view.container);
  const buttons = node.shadowRoot!.querySelectorAll('button');
  act(() => node.openChapter(0));
  buttons[buttons.length - 1].focus();
  fireEvent.keyDown(buttons[buttons.length - 1], { key: 'Tab', composed: true });
  expect(node.shadowRoot!.activeElement).toBe(buttons[0]);
  fireEvent.keyDown(buttons[0], { key: 'Tab', shiftKey: true, composed: true });
  expect(node.shadowRoot!.activeElement).toBe(buttons[buttons.length - 1]);
  act(() => node.closeChapter());
  buttons[0].focus();
  fireEvent.keyDown(buttons[0], { key: 'Tab', shiftKey: true, composed: true });
  expect(node.shadowRoot!.activeElement).toBe(buttons[0]);
});

it('removes native event listeners on unmount and lets native cleanup restore its scroll lock', async () => {
  const onOpen = vi.fn();
  const onClose = vi.fn();
  document.documentElement.style.overflow = 'clip';
  const view = render(
    <CostaRicaBooklet chapters={chapters} onChapterOpen={onOpen} onChapterClose={onClose} />,
  );
  const node = await booklet(view.container);
  act(() => node.openChapter(0));
  expect(document.documentElement.style.overflow).toBe('hidden');
  const closeSpy = vi.spyOn(node, 'closeChapter');
  view.unmount();
  expect(document.documentElement.style.overflow).toBe('clip');
  expect(closeSpy).not.toHaveBeenCalled();
  node.dispatchEvent(
    new CustomEvent('chapteropen', { detail: { chapter: chapters[0], index: 0 } }),
  );
  node.dispatchEvent(
    new CustomEvent('chapterclose', { detail: { chapter: chapters[0], index: 0 } }),
  );
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(onClose).not.toHaveBeenCalled();
});

it('does not create or connect a booklet if registration finishes after unmount', async () => {
  let complete!: (constructor: CustomElementConstructor) => void;
  vi.spyOn(customElements, 'whenDefined').mockReturnValueOnce(
    new Promise((resolve) => {
      complete = resolve;
    }),
  );
  const view = render(<CostaRicaBooklet chapters={chapters} />);
  view.unmount();
  await act(async () => complete(FixtureBooklet));
  expect(FixtureBooklet.created).toHaveLength(0);
});

it('shows a clear unavailable state when the native script never registers', async () => {
  vi.useFakeTimers();
  vi.spyOn(customElements, 'whenDefined').mockReturnValueOnce(new Promise(() => {}));
  const view = render(<CostaRicaBooklet chapters={chapters} />);
  await act(async () => {
    vi.advanceTimersByTime(5001);
  });
  expect(screen.getByRole('status')).toHaveTextContent('Книга пока недоступна');
  expect(view.container.querySelector('cr-booklet')).toBeNull();
});
