import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TripStyles } from '../src/components/TripStyles';
import { ReadyTourPage } from '../src/components/ReadyTourPage';
import { SiteIntro } from '../src/components/SiteIntro';
import { TRIP_STYLES } from '../src/content/tours';
import type {
  IntroElement,
  ReadyTourElement,
  TourPageData,
  TripStyleData,
  TripStylesElement,
} from '../src/integrations/navigation-types';

class FixtureStyles extends HTMLElement implements TripStylesElement {
  data: TripStyleData[] = [];
  active = 0;
  writes = 0;
  disconnected = false;
  snapshot: { tours: string[]; noFonts: boolean } | null = null;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }
  get tours() {
    return this.data;
  }
  set tours(value: TripStyleData[]) {
    this.data = value;
    this.writes += 1;
    this.active = 0;
    const cards = value.map((tour) => {
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML =
        '<div class="top"><span class="lbl"></span><button class="btn"></button></div><div class="short"></div><div class="full"><h3></h3></div>';
      card.querySelector('.lbl')!.textContent = tour.label;
      card.querySelector('.short')!.textContent = tour.title + '.';
      card.querySelector('h3')!.textContent = tour.title + '.';
      return card;
    });
    this.shadowRoot!.querySelectorAll('.card').forEach((card) => card.remove());
    this.shadowRoot!.append(...cards);
  }
  connectedCallback() {
    this.snapshot = {
      tours: this.data.map((tour) => tour.id),
      noFonts: this.hasAttribute('no-fonts'),
    };
  }
  disconnectedCallback() {
    this.disconnected = true;
  }
}

class FixtureTour extends HTMLElement implements ReadyTourElement {
  data!: TourPageData;
  index = 0;
  total = 5;
  writes = 0;
  disconnected = false;
  snapshot: { id: string; noFonts: boolean } | null = null;
  get tour() {
    return this.data;
  }
  set tour(value: TourPageData) {
    this.data = value;
    this.writes += 1;
    this.index = 0;
  }
  connectedCallback() {
    this.snapshot = { id: this.data.id, noFonts: this.hasAttribute('no-fonts') };
  }
  disconnectedCallback() {
    this.disconnected = true;
  }
  next() {
    this.index += 1;
  }
  prev() {
    this.index -= 1;
  }
  go(index: number) {
    this.index = index;
  }
}

class FixtureIntro extends HTMLElement implements IntroElement {
  static created: FixtureIntro[] = [];
  images: string[] = [];
  plays = 0;
  skips = 0;
  finishes = 0;
  previousOverflow = '';
  snapshot: { images: string[]; noFonts: boolean; once: boolean } | null = null;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    FixtureIntro.created.push(this);
  }
  connectedCallback() {
    this.snapshot = {
      images: [...this.images],
      noFonts: this.hasAttribute('no-fonts'),
      once: this.hasAttribute('once'),
    };
    sessionStorage.setItem('cr-intro-seen', '1');
    this.previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
  }
  play() {
    this.plays += 1;
    const button = document.createElement('button');
    button.className = 'skip';
    this.shadowRoot!.append(button);
  }
  skip() {
    this.skips += 1;
  }
  finish(silent: boolean) {
    this.finishes += 1;
    document.documentElement.style.overflow = this.previousOverflow;
    if (!silent) this.dispatchEvent(new CustomEvent('introdone'));
    this.remove();
  }
}

if (!customElements.get('trip-styles')) customElements.define('trip-styles', FixtureStyles);
if (!customElements.get('tour-page')) customElements.define('tour-page', FixtureTour);
if (!customElements.get('cr-intro')) customElements.define('cr-intro', FixtureIntro);

const tours: TripStyleData[] = [
  {
    id: 'calm',
    label: 'Отдых',
    title: 'Спокойный',
    pace: 1,
    text: 'Тестовый текст.',
    tags: ['Пляж'],
    cta: 'Подробнее',
    image: '/calm.webp',
  },
  {
    id: 'custom',
    label: 'Конструктор',
    title: 'Свой маршрут',
    pace: 0,
    text: 'Тестовый текст.',
    tags: [],
    cta: 'Собрать',
    image: '/forest.webp',
    kind: 'custom',
  },
];
const readyTour: TourPageData = {
  id: 'calm',
  label: 'Спокойный тур',
  hero: {
    type: 'Спокойный',
    image: '/beach.webp',
    title: 'Отдых',
    text: ['Тестовый текст.'],
    facts: [{ v: 'Ваш', k: 'темп' }],
  },
  sections: [{ title: 'Океан', text: 'Тестовый текст.', image: '/ocean.webp' }],
  cta: { title: 'Продолжим?', button: 'К месяцам', back: 'Другой тур', image: '/forest.webp' },
};

beforeEach(() => {
  sessionStorage.removeItem('cr-intro-seen');
  document.documentElement.style.overflow = '';
  document.documentElement.classList.remove('intro-revealed');
  FixtureIntro.created = [];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.style.overflow = '';
});

async function native<T extends HTMLElement>(container: HTMLElement, selector: string) {
  await waitFor(() => expect(container.querySelector(selector)).not.toBeNull());
  return container.querySelector(selector) as T;
}

describe('navigation widget adapters', () => {
  it.each([
    { width: 393, cameraEntry: true, skip: true },
    { width: 393, cameraEntry: false, skip: true },
    { width: 760, cameraEntry: false, skip: false },
    { width: 1366, cameraEntry: true, skip: true },
  ])(
    'handles the first photo at $width px with camera=$cameraEntry',
    async ({ width, cameraEntry, skip }) => {
      vi.stubGlobal('innerWidth', width);
      const go = vi.spyOn(FixtureTour.prototype, 'go');
      const props = { tour: readyTour, onConfirm: () => {}, onBack: () => {} };
      const view = render(<ReadyTourPage {...props} cameraEntry={cameraEntry} />);
      const node = await native<FixtureTour>(view.container, 'tour-page');
      expect(node.hasAttribute('data-camera-entry')).toBe(cameraEntry);
      expect(node.getAttribute('start')).toBe(skip ? '1' : null);
      view.rerender(<ReadyTourPage {...props} />);
      expect(view.container.querySelector('tour-page')).toBe(node);
      expect(node).not.toHaveAttribute('data-camera-entry');
      if (skip) expect(go).toHaveBeenCalledExactlyOnceWith(0);
      else expect(go).not.toHaveBeenCalled();
      expect(node.index).toBe(0);
      node.next();
      expect(node.index).toBe(1);
    },
  );

  it.each(['enter', 'return'] as const)(
    'blocks window-level tour navigation during camera %s and releases it afterwards',
    async (direction) => {
      const view = render(
        <ReadyTourPage
          tour={readyTour}
          onConfirm={() => {}}
          onBack={() => {}}
          cameraEntry={direction === 'enter'}
          returning={direction === 'return'}
        />,
      );
      await native<FixtureTour>(view.container, 'tour-page');
      for (const key of ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ']) {
        expect(fireEvent.keyDown(window, { key, cancelable: true })).toBe(false);
      }
      view.rerender(<ReadyTourPage tour={readyTour} onConfirm={() => {}} onBack={() => {}} />);
      expect(fireEvent.keyDown(window, { key: 'ArrowDown', cancelable: true })).toBe(true);
      view.rerender(
        <ReadyTourPage tour={readyTour} onConfirm={() => {}} onBack={() => {}} returning />,
      );
      view.unmount();
      expect(fireEvent.keyDown(window, { key: 'PageDown', cancelable: true })).toBe(true);
    },
  );

  it('configures trip cards before connection and keeps their expansion across equivalent renders', async () => {
    const choose = vi.fn();
    const view = render(
      <StrictMode>
        <TripStyles tours={tours} onChoose={choose} />
      </StrictMode>,
    );
    const node = await native<FixtureStyles>(view.container, 'trip-styles');
    expect(node.snapshot).toEqual({ tours: ['calm', 'custom'], noFonts: true });
    expect(node.tours).toEqual(tours);
    expect(node.tours[0]).not.toBe(tours[0]);
    node.active = 1;
    view.rerender(
      <StrictMode>
        <TripStyles tours={tours.map((tour) => ({ ...tour }))} onChoose={choose} />
      </StrictMode>,
    );
    expect(view.container.querySelector('trip-styles')).toBe(node);
    expect(node.active).toBe(1);
    expect(node.writes).toBe(1);
  });

  it('keeps the invitation on folded cards and names the trip once on expanded cards', async () => {
    const view = render(<TripStyles tours={TRIP_STYLES} onChoose={vi.fn()} />);
    const node = await native<FixtureStyles>(view.container, 'trip-styles');
    const cards = node.shadowRoot!.querySelectorAll('.card');
    expect(cards).toHaveLength(5);
    cards.forEach((card, index) => {
      const { title, label } = TRIP_STYLES[index];
      expect(card.querySelector('.short')?.textContent).toBe(title + '.');
      expect(card.querySelector('.full h3')?.textContent).toBe(label);
      expect(card.querySelector('.top .lbl')).toBeNull();
      expect(card.querySelector('.top .btn')).not.toBeNull();
      expect(card).toHaveAttribute('aria-label', label + '. ' + title + '.');
    });
  });

  it('uses the latest choose callback and only passes a known configured tour', async () => {
    const first = vi.fn();
    const latest = vi.fn();
    const view = render(<TripStyles tours={tours} onChoose={first} />);
    const node = await native<FixtureStyles>(view.container, 'trip-styles');
    view.rerender(<TripStyles tours={tours} onChoose={latest} />);
    fireEvent(node, new CustomEvent('choose', { detail: { index: 1, tour: { id: 'custom' } } }));
    fireEvent(node, new CustomEvent('choose', { detail: { index: 99, tour: { id: 'unknown' } } }));
    fireEvent(node, new CustomEvent('choose', { detail: { index: -1, tour: null } }));
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledExactlyOnceWith(tours[1]);
  });

  it('applies actual card data changes and removes choose listeners during native cleanup', async () => {
    const choose = vi.fn();
    const view = render(<TripStyles tours={tours} onChoose={choose} />);
    const node = await native<FixtureStyles>(view.container, 'trip-styles');
    view.rerender(
      <TripStyles tours={[{ ...tours[0], title: 'Новый заголовок' }]} onChoose={choose} />,
    );
    expect(node.tours[0].title).toBe('Новый заголовок');
    expect(node.writes).toBe(2);
    view.unmount();
    fireEvent(node, new CustomEvent('choose', { detail: { index: 0, tour: tours[0] } }));
    expect(choose).not.toHaveBeenCalled();
    expect(node.disconnected).toBe(true);
  });

  it('sets the ready tour before connection and does not reset its native step on parent renders', async () => {
    const view = render(<ReadyTourPage tour={readyTour} onConfirm={() => {}} onBack={() => {}} />);
    const node = await native<FixtureTour>(view.container, 'tour-page');
    expect(node.snapshot).toEqual({ id: 'calm', noFonts: true });
    expect(node.tour).toEqual(readyTour);
    expect(node.tour.hero.text).not.toBe(readyTour.hero.text);
    node.go(3);
    view.rerender(<ReadyTourPage tour={{ ...readyTour }} onConfirm={() => {}} onBack={() => {}} />);
    expect(view.container.querySelector('tour-page')).toBe(node);
    expect(node.index).toBe(3);
    expect(node.writes).toBe(1);
  });

  it('routes confirm and back only for the current tour and uses the latest callbacks', async () => {
    const first = vi.fn();
    const confirm = vi.fn();
    const back = vi.fn();
    const view = render(<ReadyTourPage tour={readyTour} onConfirm={first} onBack={first} />);
    const node = await native<FixtureTour>(view.container, 'tour-page');
    view.rerender(<ReadyTourPage tour={readyTour} onConfirm={confirm} onBack={back} />);
    fireEvent(node, new CustomEvent('confirm', { detail: { id: 'calm', tour: readyTour } }));
    fireEvent(node, new CustomEvent('back', { detail: { id: 'calm' } }));
    fireEvent(node, new CustomEvent('confirm', { detail: { id: 'other' } }));
    expect(first).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(back).toHaveBeenCalledTimes(1);
    view.unmount();
    fireEvent(node, new CustomEvent('back', { detail: { id: 'calm' } }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(node.disconnected).toBe(true);
  });

  it('replaces a tour without recreating its host', async () => {
    const view = render(<ReadyTourPage tour={readyTour} onConfirm={() => {}} onBack={() => {}} />);
    const node = await native<FixtureTour>(view.container, 'tour-page');
    const changed = { ...readyTour, id: 'active', label: 'Активный тур' };
    view.rerender(<ReadyTourPage tour={changed} onConfirm={() => {}} onBack={() => {}} />);
    expect(view.container.querySelector('tour-page')).toBe(node);
    expect(node.tour.id).toBe('active');
    expect(node.writes).toBe(2);
  });

  it('releases an intro loading cover after timeout instead of trapping the landing', async () => {
    vi.useFakeTimers();
    vi.spyOn(customElements, 'whenDefined').mockReturnValue(new Promise(() => {}));
    const done = vi.fn();
    const view = render(<SiteIntro images={['/forest.webp']} onDone={done} />);
    expect(view.container.firstChild).toHaveAttribute('data-state', 'loading');
    act(() => vi.advanceTimersByTime(5000));
    expect(done).toHaveBeenCalledTimes(1);
    expect(view.container.firstChild).toHaveAttribute('data-state', 'revealed');
    expect(view.container.querySelector('cr-intro')).toBeNull();
  });

  it('does not create a delayed intro after the route has already unmounted', async () => {
    let resolveDefinition: (value: CustomElementConstructor) => void = () => {};
    const pending = new Promise<CustomElementConstructor>((resolve) => {
      resolveDefinition = resolve;
    });
    vi.spyOn(customElements, 'whenDefined').mockReturnValue(pending);
    const done = vi.fn();
    const view = render(<SiteIntro images={['/forest.webp']} onDone={done} />);
    view.unmount();
    await act(async () => resolveDefinition(FixtureIntro));
    expect(FixtureIntro.created).toHaveLength(0);
    expect(done).not.toHaveBeenCalled();
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('keeps intro data and once semantics through StrictMode, reveal, cleanup and unavailable storage', async () => {
    const first = vi.fn();
    const done = vi.fn();
    document.documentElement.style.overflow = 'clip';
    const view = render(
      <StrictMode>
        <SiteIntro images={['/forest.webp', '/beach.webp']} onDone={first} />
      </StrictMode>,
    );
    const node = await native<FixtureIntro>(view.container, 'cr-intro');
    expect(FixtureIntro.created).toHaveLength(1);
    expect(node.snapshot).toEqual({
      images: ['/forest.webp', '/beach.webp'],
      noFonts: true,
      once: true,
    });
    expect(document.documentElement.style.overflow).toBe('hidden');
    act(() => node.play());
    view.rerender(
      <StrictMode>
        <SiteIntro images={['/other.webp']} onDone={done} />
      </StrictMode>,
    );
    fireEvent(node, new CustomEvent('introreveal'));
    expect(view.container.firstChild).toHaveAttribute('data-state', 'revealed');
    fireEvent(node, new CustomEvent('introdone'));
    expect(first).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(1);
    const latePlay = node.play;
    const lateFinish = node.finish;
    view.unmount();
    expect(node.skips).toBe(1);
    expect(node.finishes).toBe(1);
    expect(document.documentElement.style.overflow).toBe('clip');
    document.documentElement.style.overflow = 'hidden';
    latePlay();
    lateFinish(false);
    expect(node.plays).toBe(1);
    expect(node.finishes).toBe(1);
    expect(document.documentElement.style.overflow).toBe('hidden');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage denied');
    });
    const repeat = vi.fn();
    const second = render(<SiteIntro images={['/forest.webp']} onDone={repeat} />);
    expect(second.container.querySelector('cr-intro')).toBeNull();
    expect(repeat).toHaveBeenCalledTimes(1);
    expect(FixtureIntro.created).toHaveLength(1);
  });
});
