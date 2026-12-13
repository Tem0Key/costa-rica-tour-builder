import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ILLUSTRATION } from '../domain/illustration';
import { INITIAL_PLACES } from '../domain/places';
import { formatLegTime, type StandardTourPlan } from '../domain/standardTourPlans';
import { useRouteAnimation } from '../hooks/useRouteAnimation';
import { buildRouteGeometry, type StagePoint } from '../map/routeGeometry';
import { mapLabels, frameRoute, routeLegs } from '../map/standardFraming';
import '../styles/map.css';
import '../styles/standard-map.css';

interface Props {
  plan: StandardTourPlan;
  selectedId: string | null;
  onSelect: (index: number) => void;
  replay: number | null;
  showOtherPlaces: boolean;
}

function Car() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m4 10 2-5h12l2 5m-16 0h16l1 3v5H3v-5zM5 18v2m14-2v2M6 14h2m8 0h2" />
    </svg>
  );
}

function translate(p: StagePoint) {
  return 'translate(' + p.x + 'px,' + p.y + 'px)';
}

export function StandardRouteMap({ plan, selectedId, onSelect, replay, showOtherPlaces }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const maskId = useId().replaceAll(':', '') + '-reveal';
  const [size, setSize] = useState({ width: 640, height: 440 });
  useLayoutEffect(() => {
    const node = containerRef.current!;
    const measure = () => {
      const { width, height } = node.getBoundingClientRect();
      if (width && height)
        setSize((prev) =>
          prev.width === width && prev.height === height ? prev : { width, height },
        );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const geometry = useMemo(() => buildRouteGeometry(plan.stopOrder, plan.places), [plan]);
  const segments = useMemo(() => routeLegs(geometry), [geometry]);
  useRouteAnimation({
    geometry,
    playing: replay !== null,
    replay: replay ?? 0,
    containerRef,
    pathRef,
  });
  const selected = plan.days.find((s) => s.id === selectedId);
  const activeStops = selected?.placeIds ?? [];
  const focus = geometry.stopPoints[plan.stopOrder.indexOf(activeStops[0])];
  const camera = frameRoute(size, geometry.stopPoints, focus);
  const transform = translate(camera) + ' scale(' + camera.scale + ')';
  const stops = plan.stopOrder.map((id) => plan.places.find((p) => p.id === id)!);
  const names = stops.map((p) => p.name);
  const arrows = segments.map((s) => camera.project(s.middle));
  const labels = mapLabels(
    size,
    geometry.stopPoints.map(camera.project),
    geometry.points.map(camera.project),
    arrows,
  );
  const stopNames = stops.map((p, i) => labels.name(i, p.name, p.label.direction === 'up'));
  const times = plan.legs.map((leg) => formatLegTime(leg.hours));
  const badges = times.map((time, i) => labels.drive(i, time));
  return (
    <div
      ref={containerRef}
      className="island-map standard-map"
      role="group"
      aria-label={'Порядок остановок: ' + names.join(', ')}
      data-zoomed={!!focus}
    >
      <div className="standard-terrain" style={{ transform }}>
        <img
          className="island-terrain"
          src={import.meta.env.BASE_URL + ILLUSTRATION.image}
          style={ILLUSTRATION.frame}
          alt="Коста-Рика. Иллюстрация с вулканами, лесами и побережьем"
          draggable={false}
        />
      </div>
      <svg className="standard-overlay" aria-hidden="true" width="100%" height="100%">
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="900">
            <path
              ref={pathRef}
              d={geometry.pathD}
              pathLength="1"
              fill="none"
              stroke="white"
              strokeWidth="36"
              strokeDasharray="1 1"
              strokeDashoffset="1"
            />
          </mask>
        </defs>
        <g className="standard-path" style={{ transform }}>
          <g mask={'url(#' + maskId + ')'}>
            {segments.map(({ path }, i) => {
              const leg = plan.legs[i];
              const highlighted = activeStops.includes(leg.from) || activeStops.includes(leg.to);
              return (
                <g
                  key={leg.from}
                  data-leg={leg.from + '-' + leg.to}
                  className={
                    'map-leg' + (highlighted ? ' is-highlighted' : selected ? ' is-muted' : '')
                  }
                >
                  <path className="leg-halo" d={path} vectorEffect="non-scaling-stroke" />
                  <path className="island-route-line" d={path} vectorEffect="non-scaling-stroke" />
                  <path className="leg-flow" d={path} vectorEffect="non-scaling-stroke" />
                </g>
              );
            })}
          </g>
        </g>
      </svg>
      {showOtherPlaces &&
        INITIAL_PLACES.filter((p) => !plan.stopOrder.includes(p.id)).map((p) => {
          const pt = camera.project(p.pin);
          if (!labels.context(pt, p.name)) return null;
          return (
            <span key={p.id} className="context-place" style={{ transform: translate(pt) }}>
              {p.name}
            </span>
          );
        })}
      {segments.map(({ angle }, i) => {
        const leg = plan.legs[i];
        const time = times[i],
          badge = badges[i];
        const mid = arrows[i];
        const active = activeStops.includes(leg.from) || activeStops.includes(leg.to);
        return (
          <div
            className={'leg-details' + (active ? ' is-highlighted' : selected ? ' is-muted' : '')}
            key={leg.from}
          >
            <span
              className="leg-arrow"
              style={{ transform: translate(mid) + ' rotate(' + angle + 'rad)' }}
              aria-hidden="true"
            >
              <svg width="20" height="20" viewBox="0 0 20 20">
                <path d="M2 2 18 10 2 18 6 10Z" strokeLinejoin="round" strokeWidth="2" />
              </svg>
            </span>
            {badge && (
              <span
                className="drive-time"
                role="img"
                style={{ transform: translate(badge) }}
                aria-label={names[i] + ' — ' + names[i + 1] + ', на машине ' + time}
              >
                <Car />
                {time}
              </span>
            )}
          </div>
        );
      })}
      {labels.pins.map((position, i) => {
        const id = plan.stopOrder[i];
        const index = plan.days.findIndex((day) => day.placeIds.includes(id));
        const stage = plan.days[index],
          chosen = activeStops.includes(id);
        const label = stopNames[i];
        return (
          <button
            type="button"
            key={id}
            data-place-id={id}
            data-day-ids={stage.id}
            className={
              'island-place-label' +
              (chosen ? ' is-selected' : '') +
              (position.edge ? ' at-edge' : '')
            }
            style={{ transform: translate(position) }}
            aria-label={
              names[i] +
              '. Этап ' +
              stage.dayNumber +
              '. ' +
              (chosen ? 'Вернуться к обзору' : 'Приблизить')
            }
            aria-pressed={chosen}
            onClick={() => onSelect(index)}
          >
            <span className="stop-number">{stage.dayNumber}</span>
            {label && (
              <span
                className="stop-name"
                style={{
                  transform: translate({ x: label.x - position.x, y: label.y - position.y }),
                }}
              >
                {names[i]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
