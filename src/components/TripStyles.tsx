import { useEffect, useRef, useState } from 'react';
import type {
  TripStyleChooseDetail,
  TripStyleData,
  TripStylesElement,
  TourImageSource,
} from '../integrations/navigation-types';
import { snapshotTourImage } from '../integrations/tourImageTransition';
import { applyNavigationPresentation } from '../integrations/navigation-presentation';
import { bindTourLayout } from '../integrations/tourSelection';
import '../styles/navigation-widgets.css';

export interface TripStylesProps {
  tours: readonly TripStyleData[];
  onChoose: (tour: TripStyleData, source?: TourImageSource) => void;
}

function copyTours(tours: readonly TripStyleData[]) {
  return tours.map((tour) => ({ ...tour, tags: [...tour.tags] }));
}

function markCards(node: TripStylesElement, tours: readonly TripStyleData[]) {
  node.shadowRoot?.querySelectorAll<HTMLElement>('.card').forEach((card, index) => {
    const tour = tours[index];
    if (!tour) return;
    card.dataset.tourId = tour.id;
    card.dataset.kind = tour.kind ?? 'standard';
    card.setAttribute('aria-label', `${tour.label}. ${tour.title}.`);
    // Keep the native short invitation and its crossfade into the trip type.
    const heading = card.querySelector('.full h3');
    if (heading) {
      heading.textContent = tour.label;
      card.querySelector('.top .lbl')?.remove();
    }
  });
}

export function TripStyles({ tours, onChoose }: TripStylesProps) {
  const mount = useRef<HTMLDivElement>(null);
  const element = useRef<TripStylesElement | null>(null);
  const applied = useRef<string | null>(null);
  const dataKey = JSON.stringify(tours);
  const content = useRef({ tours, key: dataKey });
  const callback = useRef(onChoose);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    callback.current = onChoose;
  }, [onChoose]);

  useEffect(() => {
    content.current = { tours, key: dataKey };
    if (element.current && tours.length && applied.current !== dataKey) {
      element.current.tours = copyTours(tours);
      markCards(element.current, tours);
      applied.current = dataKey;
    }
  }, [tours, dataKey]);

  useEffect(() => {
    const container = mount.current;
    if (!container) return;
    let active = true;
    let node: TripStylesElement | null = null;
    let releaseLayout: (() => void) | undefined;
    const choose = (event: Event) => {
      const id = (event as CustomEvent<TripStyleChooseDetail>).detail?.tour?.id;
      const index = content.current.tours.findIndex((tour) => tour.id === id);
      const chosen = content.current.tours[index];
      if (!chosen) return;
      const card = node?.shadowRoot?.querySelectorAll<HTMLElement>('.card')[index];
      const image = card?.querySelector<HTMLImageElement>('img.bg');
      const source = card && image ? snapshotTourImage(card, image) : null;
      if (source) callback.current(chosen, source);
      else callback.current(chosen);
    };
    const timer = window.setTimeout(() => {
      if (active && !node) setStatus('unavailable');
    }, 5000);

    void customElements.whenDefined('trip-styles').then(() => {
      if (!active || !container.isConnected || !content.current.tours.length) return;
      try {
        node = document.createElement('trip-styles') as TripStylesElement;
        node.setAttribute('no-fonts', '');
        node.setAttribute('aria-label', 'Выбор типа поездки');
        applyNavigationPresentation(node);
        node.tours = copyTours(content.current.tours);
        markCards(node, content.current.tours);
        applied.current = content.current.key;
        node.addEventListener('choose', choose);
        container.append(node);
        releaseLayout = bindTourLayout(node);
        element.current = node;
        window.clearTimeout(timer);
        setStatus('ready');
      } catch {
        releaseLayout?.();
        node?.remove();
        node = null;
        setStatus('unavailable');
      }
    });

    return () => {
      active = false;
      window.clearTimeout(timer);
      releaseLayout?.();
      node?.removeEventListener('choose', choose);
      node?.remove();
      element.current = null;
      applied.current = null;
    };
  }, []);

  return (
    <div className="trip-styles-widget" data-state={status}>
      <div className="trip-styles-mount" ref={mount} />
      {status !== 'ready' && (
        <p className="navigation-widget-status" role="status">
          {status === 'loading' ? 'Открываем туры…' : 'Туры пока недоступны. Обновите страницу.'}
        </p>
      )}
    </div>
  );
}
