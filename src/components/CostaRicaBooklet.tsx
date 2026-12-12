import { useEffect, useRef, useState } from 'react';
import type {
  BookletBook,
  BookletChapter,
  BookletChapterDetail,
  BookletElement,
  BookletLabels,
  BookletPageDetail,
} from '../integrations/booklet-types';
import '../styles/booklet.css';
import {
  applyBookletPresentation,
  presentBookletChapter,
} from '../integrations/booklet-presentation';
import { attachBookletTouchClose } from '../integrations/booklet-touch-close';

interface BookletContent {
  chapters: readonly BookletChapter[];
  book?: Partial<BookletBook>;
  labels?: Partial<BookletLabels>;
  key: string;
}

export interface CostaRicaBookletProps {
  chapters: readonly BookletChapter[];
  book?: Partial<BookletBook>;
  labels?: Partial<BookletLabels>;
  onChapterOpen?: (detail: BookletChapterDetail) => void;
  onChapterClose?: (detail: BookletChapterDetail) => void;
  onPageChange?: (detail: BookletPageDetail) => void;
}

function applyContent(node: BookletElement, content: BookletContent) {
  node.chapters = content.chapters.map((chapter) => ({
    ...chapter,
    facts: chapter.facts?.map((fact) => ({ ...fact })),
    body: chapter.body ? [...chapter.body] : undefined,
  }));
  node.book = { ...content.book };
  node.labels = { ...content.labels };
  applyBookletPresentation(node, content.chapters);
}

function trapStoryTab(node: BookletElement, event: KeyboardEvent) {
  if (event.key !== 'Tab') return;
  const dialog = node.shadowRoot?.querySelector<HTMLElement>('[role="dialog"]');
  if (!dialog) return;
  const controls = Array.from(
    dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]):not([hidden]), a[href], [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((control) => control.getClientRects().length > 0);
  if (!controls.length) return;
  const first = controls[0];
  const last = controls[controls.length - 1];
  const active = node.shadowRoot?.activeElement;
  if (!active || !dialog.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

/** Configures the supplied element before connection, so demo photos never start loading. */
export function CostaRicaBooklet({
  chapters,
  book,
  labels,
  onChapterOpen,
  onChapterClose,
  onPageChange,
}: CostaRicaBookletProps) {
  const mount = useRef<HTMLDivElement>(null);
  const element = useRef<BookletElement | null>(null);
  const appliedKey = useRef<string | null>(null);
  const contentKey = JSON.stringify({ chapters, book, labels });
  const content = useRef<BookletContent>({ chapters, book, labels, key: contentKey });
  const callbacks = useRef({ onChapterOpen, onChapterClose, onPageChange });
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    callbacks.current = { onChapterOpen, onChapterClose, onPageChange };
  }, [onChapterOpen, onChapterClose, onPageChange]);

  useEffect(() => {
    content.current = { chapters, book, labels, key: contentKey };
    const node = element.current;
    if (node && appliedKey.current !== contentKey) {
      applyContent(node, content.current);
      appliedKey.current = contentKey;
    }
  }, [chapters, book, labels, contentKey]);

  useEffect(() => {
    const container = mount.current;
    if (!container) return;
    let active = true;
    let node: BookletElement | null = null;
    let reading = false;
    let detachTouchClose: (() => void) | undefined;
    const open = (event: Event) => {
      const detail = (event as CustomEvent<BookletChapterDetail>).detail;
      reading = true;
      if (node) presentBookletChapter(node, detail.chapter);
      node?.shadowRoot
        ?.querySelector('[role="dialog"]')
        ?.setAttribute('aria-label', detail.chapter.title);
      callbacks.current.onChapterOpen?.(detail);
    };
    const close = (event: Event) => {
      reading = false;
      callbacks.current.onChapterClose?.((event as CustomEvent<BookletChapterDetail>).detail);
    };
    const page = (event: Event) => {
      callbacks.current.onPageChange?.((event as CustomEvent<BookletPageDetail>).detail);
    };
    const keydown = (event: KeyboardEvent) => {
      if (reading && node) trapStoryTab(node, event);
    };
    const timer = window.setTimeout(() => {
      if (active && !node) setStatus('unavailable');
    }, 5000);

    void customElements.whenDefined('cr-booklet').then(() => {
      if (!active || !container.isConnected) return;
      try {
        node = document.createElement('cr-booklet') as BookletElement;
        node.id = 'costa-rica-booklet';
        node.setAttribute('no-fonts', '');
        node.setAttribute('aria-label', 'Книга о путешествии по Коста-Рике');
        applyContent(node, content.current);
        appliedKey.current = content.current.key;
        node.addEventListener('chapteropen', open);
        node.addEventListener('chapterclose', close);
        node.addEventListener('pagechange', page);
        node.addEventListener('keydown', keydown, true);
        container.append(node);
        detachTouchClose = attachBookletTouchClose(node);
        element.current = node;
        window.clearTimeout(timer);
        setStatus('ready');
      } catch {
        detachTouchClose?.();
        node?.remove();
        node = null;
        if (active) setStatus('unavailable');
      }
    });

    return () => {
      active = false;
      window.clearTimeout(timer);
      detachTouchClose?.();
      if (node) {
        node.removeEventListener('chapteropen', open);
        node.removeEventListener('chapterclose', close);
        node.removeEventListener('pagechange', page);
        node.removeEventListener('keydown', keydown, true);
        // Native disconnectedCallback restores its own document scroll lock.
        // Calling closeChapter here would schedule delayed native focus/unlock work.
        node.remove();
      }
      element.current = null;
      appliedKey.current = null;
    };
  }, []);

  return (
    <div className="costa-rica-booklet" data-state={status}>
      <div className="booklet-canvas" ref={mount} />
      {status !== 'ready' && (
        <p className="booklet-load-status" role="status">
          {status === 'loading'
            ? 'Открываем книгу…'
            : 'Книга пока недоступна. Попробуйте обновить страницу.'}
        </p>
      )}
    </div>
  );
}
