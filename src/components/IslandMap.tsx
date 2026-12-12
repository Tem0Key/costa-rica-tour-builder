import { useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { MapPlace, TripDay } from '../domain/types';
import { INITIAL_PLACES } from '../domain/places';
import { ILLUSTRATION } from '../domain/illustration';
import { routeVisitDays } from '../domain/visits';
import { useStageScale } from '../hooks/useStageScale';
import { useRouteAnimation } from '../hooks/useRouteAnimation';
import { buildRouteGeometry } from '../map/routeGeometry';
import '../styles/map.css';

export interface IslandMapPlan {
  places: MapPlace[];
  stopOrder: string[];
  days: Pick<TripDay, 'id' | 'dayNumber' | 'placeIds'>[];
}

export interface IslandMapProps {
  plan: IslandMapPlan | null;
  selectedDayId: string | null;
  playing: boolean;
  showOtherPlaces?: boolean;
  unitLabel?: 'day' | 'stage';
  onDaySelect: (id: string) => void;
  onAnimatedPlaceChange?: (placeId: string | null, visitIndex: number) => void;
}

function assetPath(value: string): string {
  return `${import.meta.env.BASE_URL}${value.replace(/^\/+/, '')}`;
}

export function IslandMap({
  plan,
  selectedDayId,
  playing,
  showOtherPlaces = false,
  unitLabel = 'day',
  onDaySelect,
  onAnimatedPlaceChange,
}: IslandMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const islandRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const travellerRef = useRef<SVGGElement>(null);
  const pinRefs = useRef<(SVGCircleElement | null)[]>([]);
  const [animatedPlaceId, setAnimatedPlaceId] = useState<string | null>(null);
  const [animatedVisitIndex, setAnimatedVisitIndex] = useState(-1);
  const scale = useStageScale(containerRef);
  const places = plan?.places ?? INITIAL_PLACES;
  const geometry = useMemo(
    () => buildRouteGeometry(plan?.stopOrder ?? [], places),
    [plan?.stopOrder, places],
  );
  const byId = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);
  const visiblePlaces = useMemo(() => {
    const contextPlaces = !plan || showOtherPlaces ? INITIAL_PLACES : [];
    const visible = new Map(contextPlaces.map((place) => [place.id, byId.get(place.id) ?? place]));
    const visitedIds = new Set([
      ...(plan?.stopOrder ?? []),
      ...(plan?.days.flatMap((day) => day.placeIds) ?? []),
    ]);
    for (const id of visitedIds) {
      const place = byId.get(id);
      if (place) visible.set(id, place);
    }
    return [...visible.values()];
  }, [byId, plan, showOtherPlaces]);
  const routedIds = useMemo(() => new Set(geometry.stopOrder), [geometry]);
  const visitDays = useMemo(() => (plan ? routeVisitDays(plan) : []), [plan]);
  const activeDay = playing
    ? visitDays[animatedVisitIndex]
    : plan?.days.find((day) => day.id === selectedDayId);
  const selectedIds = useMemo(
    () =>
      new Set(
        plan?.days.find((day) => day.id === selectedDayId)?.placeIds ??
          (playing && animatedPlaceId ? [animatedPlaceId] : []),
      ),
    [plan?.days, selectedDayId, playing, animatedPlaceId],
  );
  useRouteAnimation({
    geometry,
    playing,
    containerRef,
    islandRef,
    pathRef,
    travellerRef,
    pinRefs,
    onActiveStopChange: (placeId, visitIndex) => {
      setAnimatedPlaceId(placeId);
      setAnimatedVisitIndex(visitIndex);
      onAnimatedPlaceChange?.(placeId, visitIndex);
    },
  });
  const routeNames = geometry.stopOrder.map((id) => byId.get(id)?.name ?? id);
  return (
    <div
      ref={containerRef}
      className="island-map"
      role="group"
      aria-label="Карта примерных мест поездки по Коста-Рике"
      aria-describedby="island-map-description"
      data-testid="island-map"
    >
      <p className="visually-hidden" id="island-map-description">
        {routeNames.length
          ? `Порядок остановок: ${routeNames.join(', ')}. Линия показывает последовательность, а не автомобильную дорогу. Кнопки мест связаны с ${unitLabel === 'stage' ? 'этапами' : 'днями'} поездки.`
          : 'Карта-остров с примерными ориентирами. Выберите даты и интересы, чтобы составить собственный маршрут.'}
      </p>
      <div
        className="island-stage"
        style={
          {
            transform: `translate(-50%, -50%) scale(${scale})`,
            '--stage-scale': scale,
          } as CSSProperties
        }
      >
        <div className="island-scene" ref={islandRef}>
          <img
            className="island-terrain"
            src={assetPath(ILLUSTRATION.image)}
            alt="Иллюстрированная Коста-Рика: вулканы, леса, водопады, пляжи, города и животные"
            width={ILLUSTRATION.width}
            height={ILLUSTRATION.height}
            style={ILLUSTRATION.frame}
            decoding="async"
          />
          <svg
            className="island-route-overlay"
            width="1080"
            height="900"
            viewBox="0 0 1080 900"
            aria-hidden="true"
          >
            <defs>
              <filter id="island-route-glow" x="-35%" y="-35%" width="170%" height="170%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <path className="island-route-ghost" d={geometry.pathD} />
            <path className="island-route-line" d={geometry.pathD} ref={pathRef} />
            {visiblePlaces
              .filter((place) => !routedIds.has(place.id))
              .map((place) => (
                <circle
                  className="island-secondary-pin"
                  key={place.id}
                  cx={place.pin.x}
                  cy={place.pin.y}
                  r="3.5"
                />
              ))}
            {geometry.stopOrder.map((id, index) => {
              const place = byId.get(id)!;
              return (
                <circle
                  key={`${id}-${index}`}
                  className={`island-route-pin${selectedIds.has(id) ? ' is-selected' : ''}`}
                  cx={place.pin.x}
                  cy={place.pin.y}
                  r="6"
                  ref={(node) => {
                    pinRefs.current[index] = node;
                  }}
                  data-route-visit-index={index}
                  data-place-id={id}
                />
              );
            })}
            <g className="island-traveller" ref={travellerRef} style={{ opacity: 0 }}>
              <circle className="traveller-aura" r="14" />
              <circle className="traveller-core" r="6" />
            </g>
          </svg>
          {visiblePlaces.map((place) => {
            const routed = routedIds.has(place.id);
            const up = place.label.direction === 'up';
            const stem = place.label.stemLength;
            const days = plan?.days.filter((day) => day.placeIds.includes(place.id)) ?? [];
            const firstNumber = days[0]?.dayNumber;
            const labelNumber = activeDay?.placeIds.includes(place.id)
              ? activeDay.dayNumber
              : firstNumber;
            const dayLabel = days.map((day) => day.dayNumber).join(', ');
            const estimatedWidth = Math.min(300, place.name.length * 7.3 + (routed ? 46 : 22));
            const labelX = Math.max(
              estimatedWidth / 2 + 4,
              Math.min(1080 - estimatedWidth / 2 - 4, place.pin.x),
            );
            const labelStyle = {
              '--pin-x': `${labelX}px`,
              left: 'var(--label-x, var(--pin-x))',
              top: up ? place.pin.y - stem : place.pin.y + stem,
              transform: up ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
            } as CSSProperties;
            const className = `island-place-label${routed ? ' is-routed' : ' is-secondary'}${selectedIds.has(place.id) ? ' is-selected' : ''}`;
            const content = (
              <>
                {routed && labelNumber !== undefined && (
                  <span className="island-place-number">
                    {String(labelNumber).padStart(2, '0')}
                  </span>
                )}
                <span className="island-place-name">{place.name}</span>
              </>
            );
            return (
              <div className="island-place" key={place.id}>
                <span
                  className={`island-place-stem${routed ? '' : ' is-secondary'}`}
                  style={{
                    left: place.pin.x,
                    top: up ? place.pin.y - stem : place.pin.y,
                    height: stem,
                  }}
                  aria-hidden="true"
                />
                {days.length ? (
                  <button
                    className={className}
                    style={labelStyle}
                    type="button"
                    aria-label={`${place.name}. ${unitLabel === 'stage' ? (days.length > 1 ? 'Этапы' : 'Этап') : days.length > 1 ? 'Дни' : 'День'} ${dayLabel}. Показать связанный ${unitLabel === 'stage' ? 'этап' : 'день'}.`}
                    aria-pressed={selectedIds.has(place.id)}
                    title={`${place.name}. ${unitLabel === 'stage' ? 'Этапы' : 'Дни'}: ${dayLabel}`}
                    data-place-id={place.id}
                    data-day-ids={days.map((day) => day.id).join(',')}
                    onClick={() => {
                      const selectedIndex = days.findIndex((day) => day.id === selectedDayId);
                      onDaySelect(days[(selectedIndex + 1) % days.length].id);
                    }}
                  >
                    {content}
                  </button>
                ) : (
                  <span className={className} style={labelStyle}>
                    {content}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
