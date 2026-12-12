import { useEffect, useRef, useState } from 'react';
import { bindPlanetPresentation } from '../integrations/planetPresentation';
import type {
  PlanetGalleryElement,
  PlanetItem,
  PlanetLabels,
  PlanetPlanningRequest,
  PlanetPlanningResult,
  PlanetSelectionDetail,
} from '../integrations/planet-types';
import '../styles/planet.css';

const LABELS: PlanetLabels = {
  selected: 'ВЫБРАНО',
  clear: 'Очистить',
  main: 'ГЛАВНЫЕ ИНТЕРЕСЫ',
  extra: 'ПО ВОЗМОЖНОСТИ',
  empty: 'Выберите минимум 2 интереса',
  card: 'ИНТЕРЕС',
  holdHint: 'Выбрать',
  inMain: 'Главный интерес',
  inExtra: 'По возможности',
  holdRemove: 'Убрать',
  help: '',
  move: 'Изменить приоритет',
  open: 'Читать об интересе',
  remove: 'Убрать',
  stage: 'Планета интересов для поездки по Коста-Рике',
  planning: 'СОСТАВЛЯЕМ МАРШРУТ',
};

export interface PlanetInterestPickerProps {
  items: readonly PlanetItem[];
  initialSelectedIds: readonly string[];
  onSelectionChange: (detail: PlanetSelectionDetail) => void;
  /** Change only for an intentional external reset; normal renders preserve native reordering. */
  selectionResetKey?: string | number;
  planningRequest?: PlanetPlanningRequest | null;
  onPlanningComplete?: (id: number) => void;
  onPlanningError?: (id: number) => void;
}

export function PlanetInterestPicker({
  items,
  initialSelectedIds,
  onSelectionChange,
  selectionResetKey,
  planningRequest,
  onPlanningComplete,
  onPlanningError,
}: PlanetInterestPickerProps) {
  const element = useRef<PlanetGalleryElement>(null);
  const initialized = useRef<PlanetGalleryElement | null>(null);
  const callback = useRef(onSelectionChange);
  const restoredSelection = useRef(initialSelectedIds);
  const resetKey = useRef(selectionResetKey);
  const planningCallbacks = useRef({ onPlanningComplete, onPlanningError });
  const planningRun = useRef<{
    id: number;
    node: PlanetGalleryElement;
    promise: Promise<PlanetPlanningResult>;
  } | null>(null);
  const planningId = planningRequest?.id;
  const planningStart = planningRequest?.start;
  const planningEnd = planningRequest?.end;
  const planningNights = planningRequest?.nights;
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    callback.current = onSelectionChange;
  }, [onSelectionChange]);

  useEffect(() => {
    planningCallbacks.current = { onPlanningComplete, onPlanningError };
  }, [onPlanningComplete, onPlanningError]);

  useEffect(() => {
    restoredSelection.current = initialSelectedIds;
  }, [initialSelectedIds]);

  useEffect(() => {
    const node = element.current;
    if (!node) return;
    let cancelled = false;
    let listening = false;
    let releasePresentation: (() => void) | undefined;
    const onChange = (event: Event) => {
      callback.current((event as CustomEvent<PlanetSelectionDetail>).detail);
    };
    const timer = window.setTimeout(() => {
      if (!cancelled && initialized.current !== node) setStatus('unavailable');
    }, 5000);

    void customElements.whenDefined('planet-gallery').then(() => {
      if (cancelled || !node.isConnected) return;
      node.labels = LABELS;
      node.items = [...items];
      if (initialized.current !== node) {
        node.selected = [...restoredSelection.current];
        initialized.current = node;
      }
      releasePresentation = bindPlanetPresentation(node);
      node.addEventListener('selectionchange', onChange);
      listening = true;
      window.clearTimeout(timer);
      setStatus('ready');
    });

    return () => {
      cancelled = true;
      releasePresentation?.();
      window.clearTimeout(timer);
      if (listening) node.removeEventListener('selectionchange', onChange);
    };
  }, [items]);

  useEffect(() => {
    if (resetKey.current === selectionResetKey) return;
    resetKey.current = selectionResetKey;
    const node = element.current;
    if (node && initialized.current === node) node.selected = [...restoredSelection.current];
  }, [selectionResetKey]);

  useEffect(() => {
    const node = element.current;
    if (
      status !== 'ready' ||
      !node ||
      planningId === undefined ||
      planningStart === undefined ||
      planningEnd === undefined ||
      planningNights === undefined
    ) {
      return;
    }
    let active = true;
    node.inert = true;
    const isCurrent = () => active && node.isConnected;
    try {
      let run = planningRun.current;
      if (run && run.node === node && run.id !== planningId) {
        // The native element coalesces plan() calls and cannot cancel its Promise.
        // A different run must use a fresh host rather than reuse an old result.
        throw new Error('A new planning request requires a fresh planet element.');
      }
      if (!run || run.node !== node) {
        run = {
          id: planningId,
          node,
          promise: node.plan({
            start: planningStart,
            end: planningEnd,
            nights: planningNights,
            duration: 1500,
            showResult: false,
          }),
        };
        planningRun.current = run;
      }
      const currentRun = run;
      void currentRun.promise.then(
        () => {
          if (isCurrent() && planningRun.current === currentRun)
            planningCallbacks.current.onPlanningComplete?.(planningId);
        },
        () => {
          if (isCurrent() && planningRun.current === currentRun) {
            node.inert = false;
            planningCallbacks.current.onPlanningError?.(planningId);
          }
        },
      );
    } catch {
      node.inert = false;
      planningCallbacks.current.onPlanningError?.(planningId);
    }
    return () => {
      active = false;
      node.inert = false;
    };
  }, [planningId, planningStart, planningEnd, planningNights, status]);

  return (
    <div className="planet-interest-picker" data-state={status}>
      <planet-gallery id="interest-planet" ref={element} main-count="2" hold-ms="900" no-fonts="" />
      {status !== 'ready' && (
        <p className="planet-load-status" role="status">
          {status === 'loading'
            ? 'Загружаем планету интересов…'
            : 'Планета интересов пока недоступна. Обновите страницу.'}
        </p>
      )}
    </div>
  );
}
