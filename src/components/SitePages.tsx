import {
  LANDING_PHOTO,
  NAVIGATION_PHOTO_CREDITS,
  STANDARD_TOURS,
  TRIP_STYLES,
} from '../content/tours';
import type { StandardTourId } from '../content/tours';
import { MONTH_LABELS } from '../domain/standardTourPlans';
import type { TravelMonth } from '../domain/standardTourPlans';
import type { SiteRoute } from '../domain/siteNavigation';
import type { TripStyleData, TourImageSource } from '../integrations/navigation-types';
import { TripStyles } from './TripStyles';
import '../styles/site-pages.css';

export function SiteNavigation({
  route,
  hidden = false,
  onAllTours,
}: {
  route: SiteRoute;
  hidden?: boolean;
  onAllTours?: () => void;
}) {
  const onPhoto = route.page === 'home' || route.page === 'booklet';
  const isTour = route.page === 'tour';
  const isPlan = route.page === 'plan' || route.page === 'request';
  return (
    <header
      hidden={hidden}
      className={`journey-navigation${onPhoto || isPlan ? ' is-light' : ''}${isTour ? ' is-tour-overlay' : ''}`}
    >
      <a className="journey-brand" href="#home" aria-label="Коста-Рика — главная">
        Коста-Рика <span>Pura Vida</span>
      </a>
      <nav aria-label="Разделы сайта">
        {isTour ? (
          <a
            href="#tours"
            onClick={(event) => {
              if (onAllTours) {
                event.preventDefault();
                onAllTours();
              }
            }}
          >
            ← Все туры
          </a>
        ) : (
          <>
            <a href="#tours" aria-current={route.page === 'tours' ? 'page' : undefined}>
              Туры
            </a>
            <a href="#booklet" aria-current={route.page === 'booklet' ? 'page' : undefined}>
              Книжка
            </a>
            <a href="#custom">Свой маршрут</a>
          </>
        )}
      </nav>
    </header>
  );
}

export function LandingPage({ embedded = false }: { embedded?: boolean }) {
  return (
    <main className={`journey-landing${embedded ? ' is-embedded' : ''}`}>
      {!embedded && (
        <>
          <img
            className="journey-landing-image"
            src={LANDING_PHOTO.image}
            alt={LANDING_PHOTO.alt}
          />
          <div className="journey-landing-shade" />
        </>
      )}
      <div className="journey-landing-copy">
        <p className="journey-eyebrow">Океан · леса · вулканы</p>
        <h1>
          Жизнь
          <br />
          <em>в чистом виде.</em>
        </h1>
        <p className="journey-landing-lead">Откройте Коста-Рику в своём ритме.</p>
        <div className="journey-landing-actions">
          <a className="journey-primary" href="#tours" data-intro-focus>
            Выбрать тур <span aria-hidden="true">↗</span>
          </a>
          <a className="journey-secondary" href="#booklet">
            Полистать Коста-Рику
          </a>
        </div>
      </div>
      {!embedded && (
        <a
          className="journey-photo-credit"
          href={LANDING_PHOTO.sourceUrl}
          target="_blank"
          rel="noreferrer"
        >
          Фото: {LANDING_PHOTO.credit}
        </a>
      )}
    </main>
  );
}

export function TourSelectionPage({
  embedded = false,
  onChoose,
}: {
  embedded?: boolean;
  onChoose?: (tour: TripStyleData, source?: TourImageSource) => void;
}) {
  return (
    <main className={`journey-selection${embedded ? ' is-embedded' : ''}`}>
      <div className="journey-section-heading">
        <p className="journey-eyebrow">Коста-Рика в вашем ритме</p>
        <h1>Какой будет поездка?</h1>
        <p>Три направления, свой маршрут или знакомство со страной.</p>
      </div>
      <TripStyles
        tours={TRIP_STYLES}
        onChoose={(tour, source) => {
          if (onChoose) {
            onChoose(tour, source);
            return;
          }
          window.location.hash =
            tour.kind === 'booklet'
              ? 'booklet'
              : tour.kind === 'custom'
                ? 'custom'
                : `tour/${tour.id}`;
        }}
      />
      <a className="journey-text-link" href="#booklet">
        Сначала познакомиться с Коста-Рикой →
      </a>
      <details className="journey-photo-sources">
        <summary>Фотографии</summary>
        <ul>
          {NAVIGATION_PHOTO_CREDITS.map((photo) => (
            <li key={photo.sourceUrl}>
              <a href={photo.sourceUrl} target="_blank" rel="noreferrer">
                {photo.credit}
              </a>{' '}
              ·{' '}
              <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
                {photo.license}
              </a>
            </li>
          ))}
        </ul>
        <a href="#booklet">Источники фотографий из книжки →</a>
      </details>
    </main>
  );
}

export function StandardDatesPage({ tourId }: { tourId: StandardTourId }) {
  const tour = STANDARD_TOURS[tourId];
  return (
    <main className="journey-dates">
      <a className="journey-back" href={`#tour/${tourId}`}>
        ← К описанию тура
      </a>
      <p className="journey-eyebrow">{tour.label}</p>
      <h1>Когда отправимся?</h1>
      <p className="journey-date-note">
        Пока выберите месяц. Точные даты согласуем при обсуждении поездки.
      </p>
      <div className="journey-months" aria-label="Предпочтительный месяц поездки">
        {(Object.keys(MONTH_LABELS) as TravelMonth[]).map((month) => (
          <a key={month} href={`#plan/${tourId}/${month}`}>
            <span>{MONTH_LABELS[month]}</span>
            <span aria-hidden="true">↗</span>
          </a>
        ))}
      </div>
      <p className="journey-date-caption">
        Это пожелание по месяцу, без привязки к году и подтверждения наличия мест.
      </p>
    </main>
  );
}
