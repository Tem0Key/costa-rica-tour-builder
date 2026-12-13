import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../src/App';
import { parseSiteRoute } from '../src/domain/siteNavigation';
import { readFileSync } from 'node:fs';
import type { TripStyleData, TourPageData } from '../src/integrations/navigation-types';

vi.mock('../src/components/BookletHome', () => ({
  BookletHome: ({ onReadingChange }: { onReadingChange: (reading: boolean) => void }) => (
    <main data-testid="booklet-home">
      Книжка о Коста-Рике
      <button onClick={() => onReadingChange(true)}>Открыть главу</button>
      <button onClick={() => onReadingChange(false)}>Закрыть главу</button>
    </main>
  ),
}));
vi.mock('../src/components/SiteIntro', () => ({
  SiteIntro: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Skip intro</button>,
}));
vi.mock('../src/components/TripStyles', () => ({
  TripStyles: ({
    tours,
    onChoose,
  }: {
    tours: TripStyleData[];
    onChoose: (tour: TripStyleData) => void;
  }) => (
    <div>
      {tours.map((tour) => (
        <button key={tour.id} onClick={() => onChoose(tour)}>
          {tour.label}
        </button>
      ))}
    </div>
  ),
}));
vi.mock('../src/components/ReadyTourPage', () => ({
  ReadyTourPage: ({
    tour,
    onConfirm,
    onBack,
  }: {
    tour: TourPageData;
    onConfirm: () => void;
    onBack: () => void;
  }) => (
    <main data-testid="ready-tour">
      <h1>{tour.label}</h1>
      <button onClick={onConfirm}>Выбрать месяц</button>
      <button onClick={onBack}>Другой тур</button>
    </main>
  ),
}));
vi.mock('../src/components/StandardTripPlan', () => ({
  StandardTripPlan: ({
    tourId,
    month,
    onRequest,
    onChangeMonth,
  }: {
    tourId: string;
    month: string;
    onRequest: () => void;
    onChangeMonth: () => void;
  }) => (
    <main data-testid="standard-plan">
      {tourId}:{month}
      <button onClick={onRequest}>К пожеланиям</button>
      <button onClick={onChangeMonth}>Другой месяц</button>
    </main>
  ),
}));
vi.mock('../src/components/StandardRequestForm', () => ({
  StandardRequestForm: ({
    tourId,
    month,
    onBack,
  }: {
    tourId: string;
    month: string;
    onBack: () => void;
  }) => (
    <main data-testid="standard-request">
      {tourId}:{month}
      <button onClick={onBack}>К карте</button>
    </main>
  ),
}));
vi.mock('../src/TourConstructor', () => ({
  default: ({ onHome, onBrowseTours }: { onHome?: () => void; onBrowseTours?: () => void }) => (
    <main data-testid="custom-constructor">
      <label>
        Constructor draft
        <input defaultValue="" />
      </label>
      <button onClick={onHome}>Return to home</button>
      <button onClick={onBrowseTours}>Return to tours</button>
    </main>
  ),
}));

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});
function navigate(hash: string) {
  window.history.replaceState(null, '', hash ? `/${hash}` : '/');
  fireEvent(window, new HashChangeEvent('hashchange'));
}
function skipIntro() {
  fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
}

it('matches the browser and page edges to each scene, including reading and closing a chapter', () => {
  const palette = document.createElement('style');
  palette.textContent = readFileSync('src/styles/tokens.css', 'utf8');
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = '#f2ecdf';
  document.head.append(palette, meta);
  const check = (color: string) => {
    expect(meta.content).toBe(color);
    expect(document.documentElement.style.getPropertyValue('--page-background')).toBe(color);
  };
  try {
    const view = render(<App />);
    check('#f2ecdf');
    skipIntro();
    check('#0b3439');
    navigate('#tours');
    check('#f2efe8');
    navigate('#booklet');
    check('#f2efe8');
    expect(document.querySelector('.journey-navigation')).not.toHaveClass('is-light');
    fireEvent.click(screen.getByText('Открыть главу'));
    check('#0e1114');
    fireEvent.click(screen.getByText('Закрыть главу'));
    check('#f2efe8');
    navigate('#tour/calm');
    check('#f2ecdf');
    navigate('#dates/calm');
    check('#f2efe8');
    navigate('#plan/calm/september');
    check('#ffffff');
    expect(document.querySelector('.journey-navigation')).toHaveClass('is-plan');
    navigate('#request/calm/september');
    check('#ffffff');
    expect(document.querySelector('.journey-navigation')).not.toHaveClass('is-light');
    view.unmount();
    expect(meta.content).toBe('#f2ecdf');
    expect(document.documentElement.style.getPropertyValue('--page-background')).toBe('');
  } finally {
    meta.remove();
    palette.remove();
  }
});

it('opens tours from the single landing action and keeps book access in the header', async () => {
  render(<App />);
  expect(document.querySelector('.journey-shell')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.queryByTestId('custom-constructor')).not.toBeInTheDocument();
  skipIntro();
  expect(screen.getByRole('heading', { name: /Жизнь/ })).toBeInTheDocument();
  expect(document.querySelector('.journey-shell')).not.toHaveAttribute('aria-hidden');
  expect(screen.queryByRole('link', { name: 'Полистать Коста-Рику' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Выбрать тур' }));
  await waitFor(() =>
    expect(screen.getByRole('heading', { name: 'Какой будет поездка?' })).toBeInTheDocument(),
  );
  expect(screen.queryByText(/Сначала познакомиться/)).not.toBeInTheDocument();
  expect(screen.queryByText('Фотографии')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Книжка' }));
  await waitFor(() =>
    expect(screen.getByTestId('booklet-home').closest('[data-scene-panel]')).toHaveAttribute(
      'aria-hidden',
      'false',
    ),
  );
  fireEvent.click(screen.getByRole('link', { name: 'Туры' }));
  await waitFor(() =>
    expect(screen.getByRole('heading', { name: 'Какой будет поездка?' })).toBeInTheDocument(),
  );
});

it.each(['calm', 'balanced', 'active'])(
  'preserves %s through tour, month, map, request and return links',
  async (tourId) => {
    window.history.replaceState(null, '', `/#tour/${tourId}`);
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Skip intro' })).not.toBeInTheDocument();
    expect(screen.getByTestId('ready-tour')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать месяц' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Когда отправимся?' })).toBeInTheDocument(),
    );
    expect(
      screen.getAllByRole('link').filter((link) => link.getAttribute('href')?.startsWith('#plan/')),
    ).toHaveLength(3);
    fireEvent.click(screen.getByRole('link', { name: /Октябрь/ }));
    await waitFor(() =>
      expect(screen.getByTestId('standard-plan')).toHaveTextContent(`${tourId}:october`),
    );
    fireEvent.click(screen.getByRole('button', { name: 'К пожеланиям' }));
    await waitFor(() =>
      expect(screen.getByTestId('standard-request')).toHaveTextContent(`${tourId}:october`),
    );
    fireEvent.click(screen.getByRole('button', { name: 'К карте' }));
    await waitFor(() =>
      expect(screen.getByTestId('standard-plan')).toHaveTextContent(`${tourId}:october`),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Другой месяц' }));
    await waitFor(() => expect(window.location.hash).toBe(`#dates/${tourId}`));
    fireEvent.click(screen.getByRole('link', { name: '← К описанию тура' }));
    await waitFor(() => expect(screen.getByTestId('ready-tour')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Другой тур' }));
    await waitFor(() => expect(window.location.hash).toBe('#tours'));
  },
);

it('the fourth card goes to the existing planet constructor and returns to selection', async () => {
  navigate('#tours');
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /Свой/ }));
  await waitFor(() => expect(screen.getByTestId('custom-constructor')).toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Return to tours' }));
  await waitFor(() =>
    expect(screen.getByRole('heading', { name: 'Какой будет поездка?' })).toBeInTheDocument(),
  );
});

it.each(['#custom', '#constructor'])(
  'keeps %s and returns to the new home without replaying intro',
  async (hash) => {
    navigate(hash);
    render(<App />);
    const oldTitle = document.title;
    fireEvent.click(screen.getByRole('button', { name: 'Return to home' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: /Жизнь/ })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Skip intro' })).not.toBeInTheDocument();
    expect(document.title).not.toBe(oldTitle);
  },
);

it('preserves the mounted custom draft across aliases, organizer and skip-link anchors', () => {
  navigate('#custom');
  render(<App />);
  const input = screen.getByRole('textbox', { name: 'Constructor draft' });
  fireEvent.change(input, { target: { value: 'Keep this route and wishes' } });
  for (const hash of ['#constructor', '#organizer-intro-title', '#trip-panel', '#trip-compass']) {
    navigate(hash);
    expect(screen.getByRole('textbox', { name: 'Constructor draft' })).toBe(input);
    expect(input).toHaveValue('Keep this route and wishes');
  }
});

it('supports direct reload of a standard plan and guards invalid tour IDs or missing months', () => {
  expect(parseSiteRoute('#plan/active/november')).toEqual({
    page: 'plan',
    tourId: 'active',
    month: 'november',
  });
  expect(parseSiteRoute('#request/calm/september')).toEqual({
    page: 'request',
    tourId: 'calm',
    month: 'september',
  });
  expect(parseSiteRoute('#plan/balanced')).toEqual({ page: 'dates', tourId: 'balanced' });
  expect(parseSiteRoute('#plan/active/toString')).toEqual({ page: 'dates', tourId: 'active' });
  expect(parseSiteRoute('#tour/does-not-exist')).toEqual({ page: 'tours' });
  navigate('#plan/active/november');
  render(<App />);
  expect(screen.getByTestId('standard-plan')).toHaveTextContent('active:november');
  navigate('#request/active/november');
  expect(screen.getByTestId('standard-request')).toHaveTextContent('active:november');
  navigate('#booklet');
  expect(screen.getByTestId('booklet-home')).toBeInTheDocument();
  navigate('#plan/active/november');
  expect(screen.getByTestId('standard-plan')).toBeInTheDocument();
});

it('scrolls the persistent home into five choices and opens the book from the fifth card', async () => {
  render(<App />);
  skipIntro();
  const scene = document.querySelector('.continuous-home');
  const photograph = document.querySelector('.continuous-home__photo');
  const book = screen.getByTestId('booklet-home');
  fireEvent.wheel(document, { deltaY: 140 });
  await waitFor(() => expect(scene).toHaveAttribute('data-scene', 'tours'));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Узнать страну' })).toBeInTheDocument(),
  );
  expect(document.querySelector('.continuous-home')).toBe(scene);
  expect(document.querySelector('.continuous-home__photo')).toBe(photograph);
  fireEvent.click(screen.getByRole('button', { name: 'Узнать страну' }));
  await waitFor(() => expect(scene).toHaveAttribute('data-scene', 'booklet'));
  expect(screen.getByTestId('booklet-home')).toBe(book);
  expect(document.querySelector('.continuous-home__photo')).toBe(photograph);
  navigate('#home');
  await waitFor(() => expect(screen.getByRole('heading', { name: /Жизнь/ })).toBeInTheDocument());
  expect(document.querySelector('.continuous-home')).toBe(scene);
});
