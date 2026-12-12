import { useEffect, useMemo, useRef, useState } from 'react';
import { countTripDays, generateTrip } from './domain/planner';
import { CATEGORIES } from './domain/places';
import { routeVisitDays } from './domain/visits';
import type { TripDay, TripInput, TripPlan } from './domain/types';
import { IslandMap } from './components/IslandMap';
import { RequestForm } from './components/RequestForm';
import { TripIntroduction } from './components/TripIntroduction';
import { SelectionSummary } from './components/SelectionSummary';
import { AirportPreferences } from './components/AirportPreferences';
import type { CompassDateValue, ConfirmedCompassDates } from './components/CompassTripDates';
import type { PlanetPlanningRequest, PlanetSelectionDetail } from './integrations/planet-types';
import { orderedInterests, selectionPreferences } from './domain/interestSelection';
import { canBuildItinerary } from './domain/tripReadiness';
import { TripDayCard } from './components/TripDayCard';
import { OrganizerIntro } from './components/OrganizerIntro';
import { usePageTheme } from './hooks/usePageTheme';

const EMPTY: TripInput = {
  arrival: '',
  departure: '',
  interestIds: [],
  priorityInterestIds: [],
  moreRest: false,
  fewerRegions: false,
  freeDates: [],
  startRegion: 'unknown',
  endRegion: 'unknown',
  pace: 'balanced',
};
const DRAFT_KEY = 'pura-vida-constructor-v7';

function restoreDraft(): TripInput {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return EMPTY;
    const item = saved as Record<string, unknown>;
    if (item.version !== 1 && item.version !== 2 && item.version !== 3) return EMPTY;
    const interests = Array.isArray(item.interestIds)
      ? [
          ...new Set(
            item.interestIds.filter(
              (id): id is string => typeof id === 'string' && CATEGORIES.some((c) => c.id === id),
            ),
          ),
        ]
      : [];
    return {
      arrival: typeof item.arrival === 'string' ? item.arrival : '',
      departure: typeof item.departure === 'string' ? item.departure : '',
      interestIds: interests,
      priorityInterestIds: Array.isArray(item.priorityInterestIds)
        ? [
            ...new Set(
              item.priorityInterestIds.filter(
                (id): id is string => typeof id === 'string' && interests.includes(id),
              ),
            ),
          ].slice(0, 2)
        : [],
      moreRest: item.moreRest === true,
      fewerRegions: item.fewerRegions === true,
      freeDates: Array.isArray(item.freeDates)
        ? [
            ...new Set(
              item.freeDates.filter(
                (date): date is string =>
                  typeof date === 'string' &&
                  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
                  typeof item.arrival === 'string' &&
                  typeof item.departure === 'string' &&
                  date > item.arrival &&
                  date < item.departure,
              ),
            ),
          ].sort()
        : [],
      startRegion:
        item.startRegion === 'central' || item.startRegion === 'guanacaste'
          ? item.startRegion
          : 'unknown',
      endRegion:
        item.endRegion === 'central' || item.endRegion === 'guanacaste'
          ? item.endRegion
          : 'unknown',
      pace: item.pace === 'relaxed' || item.pace === 'active' ? item.pace : 'balanced',
    };
  } catch {
    return EMPTY;
  }
}

function restoreInterestOrder(input: TripInput): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      const order = (saved as Record<string, unknown>).interestOrder;
      if (Array.isArray(order))
        return orderedInterests(
          input.interestIds,
          input.priorityInterestIds,
          order.filter((id): id is string => typeof id === 'string'),
        );
    }
  } catch {
    /* The active choice still works when draft storage is unavailable. */
  }
  return orderedInterests(input.interestIds, input.priorityInterestIds);
}

function inputKey(input: TripInput) {
  return JSON.stringify({
    ...input,
    interestIds: [...input.interestIds].sort(),
    priorityInterestIds: [...(input.priorityInterestIds || [])].sort(),
    moreRest: input.moreRest || false,
    fewerRegions: input.fewerRegions || false,
    freeDates: [...(input.freeDates || [])].sort(),
  });
}

function numberLabel(value: number, forms: [string, string, string]) {
  const last = value % 10;
  const teen = value % 100;
  return `${value} ${teen >= 11 && teen <= 14 ? forms[2] : last === 1 ? forms[0] : last >= 2 && last <= 4 ? forms[1] : forms[2]}`;
}

interface TourConstructorProps {
  onHome?: () => void;
  onBrowseTours?: () => void;
}

export default function TourConstructor({ onHome, onBrowseTours }: TourConstructorProps) {
  const [input, setInput] = useState<TripInput>(restoreDraft);
  const [interestOrder, setInterestOrder] = useState<string[]>(() => restoreInterestOrder(input));
  const [phase, setPhase] = useState<'configure' | 'planning' | 'route'>('configure');
  usePageTheme(phase === 'route' ? 'plan' : 'custom');
  const [planningRequest, setPlanningRequest] = useState<PlanetPlanningRequest | null>(null);
  const [constructorKey, setConstructorKey] = useState(0);
  const planningSequence = useRef(0);
  const pendingTrip = useRef<{ id: number; plan: TripPlan } | null>(null);
  const [activeSection, setActiveSection] = useState<'interests' | 'dates'>('interests');
  const [datesConfirmed, setDatesConfirmed] = useState(false);
  const [confirmedDateKey, setConfirmedDateKey] = useState('');
  const [plan, setPlan] = useState<TripPlan | null>(null);
  const [tab, setTab] = useState<'settings' | 'days'>('settings');
  const [error, setError] = useState('');
  const [planningError, setPlanningError] = useState('');
  const [adjustmentError, setAdjustmentError] = useState('');
  const [adjustmentNotice, setAdjustmentNotice] = useState('');
  const [showOtherPlaces, setShowOtherPlaces] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [animatedVisitIndex, setAnimatedVisitIndex] = useState(-1);
  const [requestOpen, setRequestOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const requestButton = useRef<HTMLButtonElement>(null);
  const dirty = Boolean(plan && inputKey(input) !== inputKey(plan.inputs));
  const canBuild = canBuildItinerary(
    { ...input, interestIds: interestOrder },
    { datesConfirmed, confirmedDateKey },
  );

  useEffect(
    () => () => {
      pendingTrip.current = null;
    },
    [],
  );

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 3, ...input, interestOrder }));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [input, interestOrder]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (requestOpen && !element.open) element.showModal();
    if (!requestOpen && element.open) {
      element.close();
      requestButton.current?.focus();
    }
  }, [requestOpen]);

  const duration = useMemo(() => {
    if (!input.arrival || !input.departure) return '';
    try {
      const days = countTripDays(input.arrival, input.departure);
      return `${numberLabel(days, ['день', 'дня', 'дней'])} и ${numberLabel(days - 1, ['ночь', 'ночи', 'ночей'])}`;
    } catch {
      return 'Проверьте даты поездки';
    }
  }, [input.arrival, input.departure]);

  const activeDay = useMemo(() => {
    if (!plan) return null;
    if (selectedDayId) return plan.days.find((day) => day.id === selectedDayId) || null;
    if (reducedMotion || !playing) return null;
    return routeVisitDays(plan)[animatedVisitIndex] || null;
  }, [plan, selectedDayId, reducedMotion, playing, animatedVisitIndex]);

  function showSettings() {
    setPhase('route');
    setTab('settings');
    setMenuOpen(false);
    requestAnimationFrame(() => document.getElementById('settings-tab')?.focus());
  }

  function createPlan(
    next = { ...input, ...selectionPreferences(interestOrder) },
    confirmation = { datesConfirmed, confirmedDateKey },
  ) {
    if (pendingTrip.current) return;
    setError('');
    setPlanningError('');
    if (!canBuildItinerary(next, confirmation)) {
      const interestsMissing = new Set(next.interestIds).size < 2;
      setError(
        interestsMissing
          ? 'Выберите минимум два разных интереса на планете.'
          : 'Подтвердите прилёт и вылет галочками в компасе.',
      );
      setPhase('configure');
      setActiveSection(interestsMissing ? 'interests' : 'dates');
      requestAnimationFrame(() =>
        document
          .getElementById(interestsMissing ? 'configuration-interests' : 'configuration-dates')
          ?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
      );
      return;
    }
    try {
      const generated = generateTrip(next);
      if (phase === 'configure') {
        const id = ++planningSequence.current;
        pendingTrip.current = { id, plan: generated };
        setPlanningRequest({
          id,
          start: generated.inputs.arrival,
          end: generated.inputs.departure,
          nights: generated.nights,
        });
        setPhase('planning');
        setMenuOpen(false);
        requestAnimationFrame(() => {
          window.scrollTo({ top: 0, behavior: 'instant' });
          document.getElementById('planning-status')?.focus({ preventScroll: true });
        });
      } else {
        showPlan(generated);
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось составить маршрут. Проверьте выбор.',
      );
      setTab('settings');
    }
  }

  function showPlan(generated: TripPlan) {
    pendingTrip.current = null;
    setPlanningRequest(null);
    setInput(generated.inputs);
    setPlan(generated);
    setPhase('route');
    setTab('days');
    setSelectedDayId(null);
    setAnimatedVisitIndex(-1);
    setPlaying(true);
    setMenuOpen(false);
    setAdjustmentError('');
    setAdjustmentNotice('');
    requestAnimationFrame(() => {
      const list = document.getElementById('day-list');
      const panel = document.getElementById('trip-panel');
      if (list) list.scrollTop = 0;
      if (panel) panel.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.getElementById('days-tab')?.focus({ preventScroll: true });
    });
  }

  function completePlanning(id: number) {
    const pending = pendingTrip.current;
    if (!pending || pending.id !== id) return;
    showPlan(pending.plan);
  }

  function failPlanning(id: number) {
    if (pendingTrip.current?.id !== id) return;
    pendingTrip.current = null;
    setPlanningRequest(null);
    setPhase('configure');
    setDatesConfirmed(false);
    setConstructorKey((value) => value + 1);
    setPlanningError('Не удалось показать анимацию. Подтвердите даты ещё раз.');
  }

  function openInterests() {
    if (pendingTrip.current) return;
    if (phase === 'route') setDatesConfirmed(false);
    setPhase('configure');
    setActiveSection('interests');
    setMenuOpen(false);
    setError('');
    setRequestOpen(false);
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  function openDates() {
    if (pendingTrip.current) return;
    if (phase === 'route') setDatesConfirmed(false);
    setInput((current) => ({ ...current, ...selectionPreferences(interestOrder) }));
    setPhase('configure');
    setActiveSection('dates');
    setMenuOpen(false);
    setError('');
    requestAnimationFrame(() =>
      document
        .getElementById('configuration-dates')
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    );
  }

  function changeSelection(detail: PlanetSelectionDetail) {
    if (pendingTrip.current) return;
    setPlanningError('');
    const selected = orderedInterests(detail.ids);
    const next = { ...input, ...selectionPreferences(selected) };
    setInterestOrder(selected);
    setInput(next);
    setError('');
    if (canBuildItinerary(next, { datesConfirmed, confirmedDateKey })) {
      createPlan(next);
    } else if (datesConfirmed) {
      setError('Выберите минимум 2 интереса.');
    }
  }

  function changeCompass(value: CompassDateValue) {
    if (pendingTrip.current) return;
    setDatesConfirmed(false);
    setError('');
    setInput((current) => ({ ...current, arrival: value.start, departure: value.end || '' }));
  }

  function confirmCompass(value: ConfirmedCompassDates) {
    if (pendingTrip.current) return;
    setPlanningError('');
    try {
      const days = countTripDays(value.start, value.end);
      if (days > 60)
        throw new Error('В этой версии доступны поездки до 60 дней. Уменьшите период в компасе.');
      const next = {
        ...input,
        ...selectionPreferences(interestOrder),
        arrival: value.start,
        departure: value.end,
        freeDates: (input.freeDates || []).filter((date) => date > value.start && date < value.end),
      };
      const confirmation = {
        datesConfirmed: true,
        confirmedDateKey: `${value.start}|${value.end}`,
      };
      setInput(next);
      setConfirmedDateKey(confirmation.confirmedDateKey);
      setDatesConfirmed(true);
      if (canBuildItinerary(next, confirmation)) {
        createPlan(next, confirmation);
      } else {
        setError('Выберите минимум 2 интереса.');
      }
    } catch (cause) {
      setDatesConfirmed(false);
      setError(cause instanceof Error ? cause.message : 'Проверьте даты поездки.');
    }
  }

  function adjustPlan(patch: Partial<TripInput>, selectedId = selectedDayId) {
    if (!plan || dirty || !canBuild) return;
    try {
      const generated = generateTrip({ ...plan.inputs, ...patch });
      setPlan(generated);
      setInput(generated.inputs);
      setSelectedDayId(selectedId);
      setAnimatedVisitIndex(-1);
      setPlaying(false);
      setAdjustmentError('');
      setAdjustmentNotice('План и карта обновлены с учётом ваших пожеланий.');
      if (selectedId)
        requestAnimationFrame(() =>
          document
            .querySelector(`[data-day-id="${selectedId}"]`)
            ?.scrollIntoView({ block: 'nearest', behavior: 'instant' }),
        );
    } catch (cause) {
      setAdjustmentError(
        cause instanceof Error
          ? cause.message
          : 'Не удалось применить изменение. Предыдущий маршрут сохранён.',
      );
      setAdjustmentNotice('');
    }
  }

  function toggleFreeDate(day: TripDay) {
    if (!plan || dirty || !canBuild) return;
    const dates = plan.inputs.freeDates || [];
    if (day.kind !== 'explore' && !(day.kind === 'rest' && dates.includes(day.date))) return;
    adjustPlan(
      {
        freeDates: dates.includes(day.date)
          ? dates.filter((date) => date !== day.date)
          : [...dates, day.date].sort(),
      },
      day.id,
    );
  }

  function chooseDay(id: string) {
    setSelectedDayId(id);
    setPlaying(false);
    requestAnimationFrame(() =>
      document
        .querySelector(`[data-day-id="${id}"]`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'instant' }),
    );
  }

  const subtitle = plan
    ? `${numberLabel(plan.durationDays, ['день', 'дня', 'дней'])} по вашим интересам`
    : 'От ваших интересов — к вашей поездке';

  return (
    <div className={`experience${phase !== 'route' ? ' is-introduction' : ''}`}>
      <a
        className="skip-link"
        href={
          phase === 'route'
            ? '#trip-panel'
            : phase === 'planning'
              ? '#planning-status'
              : activeSection === 'dates'
                ? '#trip-compass'
                : '#interest-planet'
        }
      >
        Перейти к конструктору
      </a>
      <header className={`site-header${phase !== 'route' ? ' onboarding-header' : ''}`}>
        <a
          className="brand"
          href="#"
          aria-label="Pura Vida, конструктор путешествия"
          onClick={(event) => {
            event.preventDefault();
            if (pendingTrip.current) return;
            if (onHome) onHome();
            else openInterests();
          }}
        >
          <svg viewBox="0 0 24 32" aria-hidden="true">
            <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0Z" />
            <circle cx="12" cy="11" r="4" />
          </svg>
          <span>Pura Vida</span>
        </a>
        {onBrowseTours && (
          <button
            type="button"
            className="constructor-exit"
            disabled={phase === 'planning'}
            onClick={() => {
              if (!pendingTrip.current) onBrowseTours();
            }}
          >
            ← К турам
          </button>
        )}
        {phase === 'route' && (
          <button
            className="menu-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? 'Закрыть меню' : 'Меню'}
          </button>
        )}
        {phase === 'route' && (
          <nav
            id="main-navigation"
            className={menuOpen ? 'main-navigation is-open' : 'main-navigation'}
            aria-label="Основное меню"
          >
            <button
              type="button"
              aria-current={tab === 'settings' ? 'page' : undefined}
              onClick={openInterests}
            >
              Конструктор
            </button>
            <button
              type="button"
              disabled={!plan}
              aria-current={tab === 'days' ? 'page' : undefined}
              onClick={() => {
                setPhase('route');
                setTab('days');
                setMenuOpen(false);
              }}
            >
              Мой маршрут
            </button>
            <button
              type="button"
              disabled={!plan || dirty}
              onClick={() => {
                setRequestOpen(true);
                setMenuOpen(false);
              }}
            >
              Пожелания
            </button>
            <a className="desktop-only" href="#organizer-intro-title">
              Организатор
            </a>
          </nav>
        )}
        {phase === 'route' && (
          <button className="header-action" type="button" onClick={openInterests}>
            Собрать тур
          </button>
        )}
      </header>

      {phase !== 'route' && (
        <TripIntroduction
          key={constructorKey}
          planningRequest={planningRequest}
          onPlanningComplete={completePlanning}
          onPlanningError={failPlanning}
          input={input}
          orderedIds={interestOrder}
          error={error || planningError}
          onSelectionChange={changeSelection}
          onDateChange={changeCompass}
          onDateConfirm={confirmCompass}
        />
      )}
      {phase === 'route' && (
        <>
          <main className="workspace">
            <section className="map-column" aria-labelledby="trip-title">
              <div className="map-canvas">
                <IslandMap
                  plan={plan}
                  selectedDayId={selectedDayId}
                  playing={playing && !dirty}
                  onDaySelect={chooseDay}
                  onAnimatedPlaceChange={(_placeId, visitIndex) =>
                    setAnimatedVisitIndex(visitIndex)
                  }
                  showOtherPlaces={showOtherPlaces}
                />
              </div>
              {plan && (
                <div className="map-controls">
                  <button
                    type="button"
                    className="animation-control"
                    disabled={reducedMotion || dirty}
                    aria-pressed={playing && !reducedMotion}
                    onClick={() => {
                      setPlaying(!playing);
                      setSelectedDayId(null);
                    }}
                  >
                    {reducedMotion
                      ? 'Без анимации'
                      : playing
                        ? 'Приостановить'
                        : 'Воспроизвести маршрут'}
                  </button>
                  <span>Схема посещения мест</span>
                  <button
                    id="other-places"
                    type="button"
                    className="animation-control other-places-control desktop-only"
                    aria-pressed={showOtherPlaces}
                    onClick={() => setShowOtherPlaces(!showOtherPlaces)}
                  >
                    {showOtherPlaces ? 'Скрыть другие места' : 'Другие места'}
                  </button>
                </div>
              )}
              <div className="map-hero">
                <p>{subtitle}</p>
                <h1 id="trip-title">Коста-Рика</h1>
              </div>
            </section>

            <aside
              className="trip-panel"
              id="trip-panel"
              aria-label="Конструктор и описание поездки"
            >
              <div
                className="panel-tabs"
                role="tablist"
                aria-label="Конструктор поездки"
                onKeyDown={(event) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                  event.preventDefault();
                  const next =
                    !plan || event.key === 'Home'
                      ? 'settings'
                      : event.key === 'End'
                        ? 'days'
                        : tab === 'settings'
                          ? 'days'
                          : 'settings';
                  setTab(next);
                  document.getElementById(`${next}-tab`)?.focus();
                }}
              >
                <button
                  id="settings-tab"
                  type="button"
                  role="tab"
                  aria-selected={tab === 'settings'}
                  aria-controls="settings-panel"
                  tabIndex={tab === 'settings' ? 0 : -1}
                  onClick={() => setTab('settings')}
                >
                  Параметры
                </button>
                <button
                  id="days-tab"
                  type="button"
                  role="tab"
                  disabled={!plan}
                  aria-selected={tab === 'days'}
                  aria-controls="days-panel"
                  tabIndex={tab === 'days' ? 0 : -1}
                  onClick={() => setTab('days')}
                >
                  По дням
                </button>
              </div>

              <div
                id="settings-panel"
                role="tabpanel"
                aria-labelledby="settings-tab"
                hidden={tab !== 'settings'}
              >
                <h2>Параметры вашей поездки</h2>
                <p className="panel-description">
                  Интересы выбраны на планете, даты — в компасе. Здесь можно уточнить аэропорты и
                  темп.
                </p>
                <form
                  id="trip-form"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    createPlan();
                  }}
                >
                  <div className="trip-choice-summary">
                    <p className="duration-preview">{duration || 'Даты пока не выбраны'}</p>
                    <p className="technical-note">
                      {input.arrival} — {input.departure}
                    </p>
                    <SelectionSummary ids={interestOrder} />
                    <div className="trip-choice-actions">
                      <button type="button" className="text-button" onClick={openInterests}>
                        Изменить интересы
                      </button>
                      <button type="button" className="text-button" onClick={openDates}>
                        Изменить даты
                      </button>
                    </div>
                  </div>
                  <AirportPreferences
                    input={input}
                    onChange={(patch) => setInput({ ...input, ...patch })}
                  />
                  {error && (
                    <p id="form-error" className="form-error" role="alert">
                      {error}
                    </p>
                  )}
                  {dirty && (
                    <p className="status-note">
                      Параметры изменены. Пересоздайте маршрут, чтобы обновить карту.
                    </p>
                  )}
                  <button
                    id="generate"
                    className="button button-primary"
                    type="submit"
                    disabled={!canBuild}
                  >
                    {plan ? 'Обновить маршрут' : 'Составить мой маршрут'}
                  </button>
                  <p className="technical-note">
                    {storageError
                      ? 'Черновик не сохранился. В этой вкладке всё работает.'
                      : 'Выбор сохранится в этом браузере.'}{' '}
                    В этой версии — до 60 дней.
                  </p>
                </form>
              </div>

              <div
                id="days-panel"
                role="tabpanel"
                aria-labelledby="days-tab"
                hidden={tab !== 'days'}
              >
                {plan && (
                  <>
                    <div className="plan-intro">
                      <h2>Ваш маршрут</h2>
                      <button type="button" className="text-button" onClick={showSettings}>
                        Изменить
                      </button>
                    </div>
                    <div className="plan-personalization desktop-only">
                      {(plan.inputs.priorityInterestIds || []).some((id) =>
                        plan.uncoveredInterestIds.includes(id),
                      ) && (
                        <p className="priority-missing" role="status">
                          Не вошли главные пожелания:{' '}
                          {(plan.inputs.priorityInterestIds || [])
                            .filter((id) => plan.uncoveredInterestIds.includes(id))
                            .map((id) => CATEGORIES.find((category) => category.id === id)?.label)
                            .join(', ')}
                          . Эти интересы оставим для обсуждения с Артемом.
                        </p>
                      )}
                      {(plan.inputs.priorityInterestIds || []).length > 0 && (
                        <p className="priority-summary">
                          <span aria-hidden="true">★</span> Главное:{' '}
                          {(plan.inputs.priorityInterestIds || [])
                            .map((id) => CATEGORIES.find((category) => category.id === id)?.label)
                            .join(' · ')}
                        </p>
                      )}
                      <p className="plan-balance" id="plan-balance">
                        {numberLabel(plan.days.filter((day) => day.kind === 'transfer').length, [
                          'день переездов',
                          'дня переездов',
                          'дней переездов',
                        ])}{' '}
                        ·{' '}
                        {numberLabel(plan.days.filter((day) => day.kind === 'rest').length, [
                          'свободный день',
                          'свободных дня',
                          'свободных дней',
                        ])}
                      </p>
                      <div
                        className="plan-adjustments"
                        role="group"
                        aria-label="Подстроить маршрут"
                      >
                        <button
                          id="more-rest"
                          type="button"
                          aria-pressed={Boolean(plan.inputs.moreRest)}
                          disabled={dirty || !canBuild || plan.durationDays < 3}
                          onClick={() => adjustPlan({ moreRest: !plan.inputs.moreRest })}
                        >
                          Больше отдыха
                        </button>
                        <button
                          id="fewer-regions"
                          type="button"
                          aria-pressed={Boolean(plan.inputs.fewerRegions)}
                          disabled={dirty || !canBuild || plan.durationDays < 3}
                          onClick={() => adjustPlan({ fewerRegions: !plan.inputs.fewerRegions })}
                        >
                          Меньше смен районов
                        </button>
                      </div>
                      {((plan.inputs.freeDates || []).length > 0 ||
                        plan.inputs.moreRest ||
                        plan.inputs.fewerRegions) && (
                        <button
                          id="reset-adjustments"
                          className="text-button"
                          type="button"
                          disabled={dirty || !canBuild}
                          onClick={() =>
                            adjustPlan({ moreRest: false, fewerRegions: false, freeDates: [] })
                          }
                        >
                          Сбросить корректировки
                        </button>
                      )}
                      <p
                        id="adjustment-feedback"
                        className={adjustmentError ? 'form-error' : 'adjustment-notice'}
                        role={adjustmentError ? 'alert' : 'status'}
                      >
                        {adjustmentError || adjustmentNotice}
                      </p>
                    </div>
                    <p className="panel-description">
                      Предварительный план по вашим интересам. Места, переезды и доступность уточним
                      при обсуждении.
                    </p>
                    <div className="stats" aria-label="Продолжительность и места">
                      <div>
                        <span className="stat-value">{plan.durationDays}</span>
                        <span className="stat-label">
                          {numberLabel(plan.durationDays, ['день', 'дня', 'дней']).split(' ')[1]}
                        </span>
                      </div>
                      <div>
                        <span className="stat-value">{plan.nights}</span>
                        <span className="stat-label">
                          {numberLabel(plan.nights, ['ночь', 'ночи', 'ночей']).split(' ')[1]}
                        </span>
                      </div>
                      <div>
                        <span className="stat-value">{new Set(plan.stopOrder).size}</span>
                        <span className="stat-label">
                          {
                            numberLabel(new Set(plan.stopOrder).size, [
                              'место',
                              'места',
                              'мест',
                            ]).split(' ')[1]
                          }
                        </span>
                      </div>
                    </div>
                    {dirty && (
                      <p className="status-note" role="status">
                        Параметры изменены. Карта показывает предыдущий вариант.
                      </p>
                    )}
                    <ol id="day-list" className="day-list" aria-label="План по дням">
                      {plan.days.map((day) => (
                        <TripDayCard
                          key={day.id}
                          day={day}
                          selection={
                            selectedDayId === day.id
                              ? 'manual'
                              : activeDay?.id === day.id
                                ? 'animated'
                                : 'none'
                          }
                          freeDates={plan.inputs.freeDates || []}
                          disabled={dirty || !canBuild}
                          onSelect={chooseDay}
                          onFreeDateToggle={toggleFreeDate}
                        />
                      ))}
                    </ol>
                    <details className="route-notes">
                      <summary>
                        Что ещё уточнить
                        {plan.uncoveredInterestIds.length
                          ? ` (${plan.uncoveredInterestIds.length} интереса вне плана)`
                          : ''}
                      </summary>
                      {plan.uncoveredInterestIds.length > 0 && (
                        <p>
                          Не вошли:{' '}
                          {plan.uncoveredInterestIds
                            .map((id) => CATEGORIES.find((c) => c.id === id)?.label || id)
                            .join(', ')}
                          .
                        </p>
                      )}
                      <ul>
                        {plan.warnings.map((warning) => (
                          <li key={warning}>{warning}</li>
                        ))}
                      </ul>
                    </details>
                    <div className="plan-request-footer">
                      <button
                        id="open-request"
                        ref={requestButton}
                        type="button"
                        className="button button-primary request-action"
                        disabled={dirty || !canBuild}
                        onClick={() => setRequestOpen(true)}
                      >
                        Маршрут и пожелания организатору
                      </button>
                      <p className="technical-note">Форма пока работает без отправки.</p>
                    </div>
                  </>
                )}
              </div>
            </aside>
          </main>
          <div className="desktop-only organizer-slot">
            <OrganizerIntro />
          </div>
        </>
      )}
      <dialog
        ref={dialog}
        id="request-dialog"
        className="request-dialog"
        aria-labelledby="request-title"
        onCancel={(event) => {
          event.preventDefault();
          setRequestOpen(false);
        }}
      >
        <RequestForm plan={plan} disabled={dirty} onClose={() => setRequestOpen(false)} />
      </dialog>
    </div>
  );
}
