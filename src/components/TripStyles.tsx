import { useEffect, useRef, useState } from 'react';
import type {
  TripStyleChooseDetail,
  TripStyleData,
  TripStylesElement,
} from '../integrations/navigation-types';
import '../styles/navigation-widgets.css';

export interface TripStylesProps {
  tours: readonly TripStyleData[];
  onChoose: (tour: TripStyleData) => void;
}

function copyTours(tours: readonly TripStyleData[]) {
  return tours.map((tour) => ({ ...tour, tags: [...tour.tags] }));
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
      applied.current = dataKey;
    }
  }, [tours, dataKey]);

  useEffect(() => {
    const container = mount.current;
    if (!container) return;
    let active = true;
    let node: TripStylesElement | null = null;
    const choose = (event: Event) => {
      const id = (event as CustomEvent<TripStyleChooseDetail>).detail?.tour?.id;
      const chosen = content.current.tours.find((tour) => tour.id === id);
      if (chosen) callback.current(chosen);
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
        node.tours = copyTours(content.current.tours);
        applied.current = content.current.key;
        node.addEventListener('choose', choose);
        container.append(node);
        element.current = node;
        window.clearTimeout(timer);
        setStatus('ready');
      } catch {
        node?.remove();
        node = null;
        setStatus('unavailable');
      }
    });

    return () => {
      active = false;
      window.clearTimeout(timer);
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
