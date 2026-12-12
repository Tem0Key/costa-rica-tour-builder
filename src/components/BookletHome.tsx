import { useEffect, useRef, useState } from 'react';
import { CostaRicaBooklet } from './CostaRicaBooklet';
import {
  BOOKLET_BOOK,
  BOOKLET_CHAPTERS,
  BOOKLET_REFERENCES,
  BOOKLET_SOURCES,
} from '../content/booklet';
import '../styles/booklet-home.css';
import type { BookletElement } from '../integrations/booklet-types';

export function BookletHome({
  active = true,
  embedded = false,
  onReadingChange,
}: {
  active?: boolean;
  embedded?: boolean;
  onReadingChange?: (reading: boolean) => void;
}) {
  const [reading, setReading] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const sourcesButton = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    onReadingChange?.(reading);
  }, [reading, onReadingChange]);
  useEffect(() => () => onReadingChange?.(false), [onReadingChange]);
  useEffect(() => {
    if (active) return;
    if (reading) root.current?.querySelector<BookletElement>('#costa-rica-booklet')?.closeChapter();
    if (sourcesOpen) setSourcesOpen(false);
  }, [active, reading, sourcesOpen]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (sourcesOpen && !element.open) element.showModal();
    if (!sourcesOpen && element.open) {
      element.close();
      if (active) sourcesButton.current?.focus();
    }
  }, [sourcesOpen, active]);

  return (
    <main
      ref={root}
      className={`booklet-home${embedded ? ' is-embedded' : ''}`}
      aria-label="Коста-Рика в фотографиях и историях"
    >
      <div className="booklet-home-stage">
        <CostaRicaBooklet
          chapters={BOOKLET_CHAPTERS}
          book={BOOKLET_BOOK}
          onChapterOpen={() => setReading(true)}
          onChapterClose={() => setReading(false)}
        />
      </div>
      <button
        id="booklet-sources"
        ref={sourcesButton}
        className="booklet-sources-toggle"
        type="button"
        hidden={reading}
        onClick={() => setSourcesOpen(true)}
      >
        Фото · факты
      </button>
      <dialog
        ref={dialog}
        id="booklet-sources-dialog"
        className="booklet-sources-dialog"
        aria-labelledby="booklet-sources-title"
        onCancel={(event) => {
          event.preventDefault();
          setSourcesOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') event.stopPropagation();
        }}
      >
        <div className="booklet-sources-heading">
          <h2 id="booklet-sources-title">Фотографии и источники</h2>
          <button type="button" onClick={() => setSourcesOpen(false)}>
            Закрыть
          </button>
        </div>
        <p className="booklet-sources-intro">Авторы фотографий и источники фактов по главам.</p>
        <ol className="booklet-source-list">
          {BOOKLET_REFERENCES.map((reference) => (
            <li key={reference.id}>
              <h3>{reference.title}</h3>
              <p>
                Фото:{' '}
                <a href={reference.photo.sourceUrl} target="_blank" rel="noreferrer">
                  {reference.photo.credit}
                </a>
                {' · '}
                <a href={reference.photo.licenseUrl} target="_blank" rel="noreferrer">
                  {reference.photo.license}
                </a>
              </p>
              {reference.photo.changes && <p>{reference.photo.changes}</p>}
              <ul>
                {reference.sourceIds.map((id) => {
                  const source = BOOKLET_SOURCES.find((item) => item.id === id);
                  return source ? (
                    <li key={id}>
                      <a href={source.url} target="_blank" rel="noreferrer">
                        {source.publisher}: {source.title}
                      </a>
                    </li>
                  ) : null;
                })}
              </ul>
            </li>
          ))}
        </ol>
      </dialog>
    </main>
  );
}
