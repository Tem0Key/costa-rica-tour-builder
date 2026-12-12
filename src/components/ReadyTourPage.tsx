import { useEffect, useRef, useState } from 'react';
import type {
  ReadyTourElement,
  TourConfirmDetail,
  TourPageData,
} from '../integrations/navigation-types';
import '../styles/navigation-widgets.css';
import { applyNavigationPresentation } from '../integrations/navigation-presentation';

export interface ReadyTourPageProps {
  tour: TourPageData;
  onConfirm: () => void;
  onBack: () => void;
}

function copyTour(tour: TourPageData): TourPageData {
  return {
    ...tour,
    hero: {
      ...tour.hero,
      text: [...tour.hero.text],
      facts: tour.hero.facts?.map((fact) => ({ ...fact })),
    },
    sections: tour.sections.map((section) => ({
      ...section,
      facts: section.facts?.map((fact) => ({ ...fact })),
    })),
    cta: { ...tour.cta },
  };
}

export function ReadyTourPage({ tour, onConfirm, onBack }: ReadyTourPageProps) {
  const mount = useRef<HTMLDivElement>(null);
  const element = useRef<ReadyTourElement | null>(null);
  const applied = useRef<string | null>(null);
  const dataKey = JSON.stringify(tour);
  const content = useRef({ tour, key: dataKey });
  const callbacks = useRef({ onConfirm, onBack });
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    callbacks.current = { onConfirm, onBack };
  }, [onConfirm, onBack]);

  useEffect(() => {
    content.current = { tour, key: dataKey };
    if (element.current && applied.current !== dataKey) {
      element.current.tour = copyTour(tour);
      applied.current = dataKey;
    }
  }, [tour, dataKey]);

  useEffect(() => {
    const container = mount.current;
    if (!container) return;
    let active = true;
    let node: ReadyTourElement | null = null;
    const confirm = (event: Event) => {
      const detail = (event as CustomEvent<TourConfirmDetail>).detail;
      if (detail?.id === content.current.tour.id) callbacks.current.onConfirm();
    };
    const back = (event: Event) => {
      const detail = (event as CustomEvent<{ id: string }>).detail;
      if (detail?.id === content.current.tour.id) callbacks.current.onBack();
    };
    const timer = window.setTimeout(() => {
      if (active && !node) setStatus('unavailable');
    }, 5000);

    void customElements.whenDefined('tour-page').then(() => {
      if (!active || !container.isConnected) return;
      try {
        node = document.createElement('tour-page') as ReadyTourElement;
        node.setAttribute('no-fonts', '');
        node.setAttribute('aria-label', content.current.tour.label);
        applyNavigationPresentation(node);
        node.tour = copyTour(content.current.tour);
        applied.current = content.current.key;
        node.addEventListener('confirm', confirm);
        node.addEventListener('back', back);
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
      node?.removeEventListener('confirm', confirm);
      node?.removeEventListener('back', back);
      node?.remove();
      element.current = null;
      applied.current = null;
    };
  }, []);

  return (
    <main className="ready-tour-widget" data-state={status} aria-label={tour.label}>
      <div className="ready-tour-mount" ref={mount} />
      {status !== 'ready' && (
        <p className="navigation-widget-status" role="status">
          {status === 'loading'
            ? 'Открываем поездку…'
            : 'Поездка пока недоступна. Обновите страницу.'}
        </p>
      )}
    </main>
  );
}
