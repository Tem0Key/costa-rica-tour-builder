import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContinuousHome } from '../src/components/ContinuousHome';
import type { HomeScene } from '../src/components/ContinuousHome';
import { TRIP_STYLES } from '../src/content/tours';
import { alignTourCards } from '../src/integrations/tourSelection';
import type { TripStylesElement } from '../src/integrations/navigation-types';

vi.mock('../src/components/SitePages', () => ({
  LandingPage: () => <div>Hero</div>,
  TourSelectionPage: () => <trip-styles data-testid="styles" />,
}));
vi.mock('../src/components/BookletHome', () => ({ BookletHome: () => <div>Book</div> }));

let inputTime = 1000;

beforeEach(() => {
  inputTime = 1000;
  vi.useFakeTimers();
  vi.spyOn(performance, 'now').mockImplementation(() => inputTime);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function fixture(scene: HomeScene = 'tours') {
  const onNavigate = vi.fn();
  const view = render(
    <ContinuousHome
      scene={scene}
      active
      introActive={false}
      onNavigate={onNavigate}
      onChoose={vi.fn()}
      onBookReadingChange={vi.fn()}
    />,
  );
  const widget = screen.getByTestId('styles') as TripStylesElement;
  widget.tours = [...TRIP_STYLES];
  widget.active = 0;
  const panel = view.container.querySelector<HTMLElement>('.continuous-home__tours')!;
  return { widget, panel, onNavigate };
}

function touch(target: HTMLElement, type: string, y: number) {
  const event = new Event(type, { bubbles: true, composed: true, cancelable: true });
  Object.defineProperty(event, 'touches', { value: [{ clientX: 120, clientY: y }] });
  fireEvent(target, event);
}

it('defers the book and its photos until the intro finishes without replacing the panel', () => {
  const home = (introActive: boolean) => (
    <ContinuousHome
      scene="home"
      active
      introActive={introActive}
      onNavigate={vi.fn()}
      onChoose={vi.fn()}
      onBookReadingChange={vi.fn()}
    />
  );
  const view = render(home(true));
  const panel = view.container.querySelector('[data-scene-panel="booklet"]');
  expect(panel).toBeEmptyDOMElement();
  view.rerender(home(false));
  expect(panel).toContainElement(screen.getByText('Book'));
});

describe('scrolling through the tour selection', () => {
  it('keeps the five desktop choices in catalogue order at both ends and every step between', () => {
    const { widget, onNavigate } = fixture();
    const row = document.createElement('div');
    row.className = 'row';
    Object.defineProperty(row, 'clientHeight', { value: 460 });
    widget.attachShadow({ mode: 'open' }).append(row);
    for (const tour of widget.tours) {
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.tourId = tour.id;
      row.append(card);
    }
    const visualOrder = () =>
      [...row.querySelectorAll<HTMLElement>('.card')]
        .sort((a, b) => Number(a.style.order) - Number(b.style.order))
        .map((card) => card.dataset.tourId);
    const catalogue = ['calm', 'balanced', 'active', 'custom', 'booklet'];
    alignTourCards(widget);
    expect(visualOrder()).toEqual(catalogue);
    const browse = (deltaX: number, steps: number[]) => {
      for (const index of steps) {
        inputTime += 700;
        fireEvent.wheel(widget, { deltaX });
        expect(widget.active).toBe(index);
        expect(visualOrder()).toEqual(catalogue);
        expect(onNavigate).not.toHaveBeenCalled();
      }
    };
    browse(100, [1, 2, 3, 4, 4]);
    browse(-100, [3, 2, 1, 0, 0]);
  });

  it('advances from both the panel margins and the cards, and consumes inertia at the end', () => {
    const { widget, panel, onNavigate } = fixture();
    for (let index = 1; index <= 4; index++) {
      fireEvent.wheel(index % 2 ? panel : widget, { deltaY: 120 });
      inputTime += 90;
      fireEvent.wheel(widget, { deltaY: 80 });
      expect(widget.active).toBe(index);
      expect(onNavigate).not.toHaveBeenCalled();
      inputTime += 400;
    }
    fireEvent.wheel(widget, { deltaY: 100 });
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('booklet');
  });

  it('keeps up with sustained wheel turns but waits for a new gesture to open the book', () => {
    const { widget, onNavigate } = fixture();
    for (let turn = 0; turn < 25; turn++) {
      fireEvent.wheel(widget, { deltaY: 100 });
      inputTime += 100;
    }
    expect(widget.active).toBe(4);
    expect(onNavigate).not.toHaveBeenCalled();
    inputTime += 400;
    fireEvent.wheel(widget, { deltaY: 100 });
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('booklet');
  });

  it('lets the current card finish opening before a sustained wheel advances again', () => {
    const { widget } = fixture();
    fireEvent.wheel(widget, { deltaY: 100 });
    for (let tick = 1; tick <= 5; tick++) {
      inputTime += 100;
      fireEvent.wheel(widget, { deltaY: 100 });
      expect(widget.active).toBe(1);
    }
    inputTime += 100;
    fireEvent.wheel(widget, { deltaY: 100 });
    expect(widget.active).toBe(2);
  });

  it('can reverse direction and only returns home after the first card', () => {
    const { widget, panel, onNavigate } = fixture();
    fireEvent.wheel(widget, { deltaY: 80 });
    fireEvent.wheel(panel, { deltaY: -80 });
    expect(widget.active).toBe(0);
    expect(onNavigate).not.toHaveBeenCalled();
    inputTime += 500;
    fireEvent.wheel(widget, { deltaY: -80 });
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('home');
  });

  it('does not count zoom, a prevented event or a tiny movement as a card step', () => {
    const { widget, onNavigate } = fixture();
    expect(fireEvent.wheel(widget, { ctrlKey: true, deltaY: 120 })).toBe(true);
    widget.addEventListener('wheel', (event) => event.preventDefault(), { once: true });
    fireEvent.wheel(widget, { deltaY: 120 });
    fireEvent.wheel(widget, { deltaY: 12 });
    expect(widget.active).toBe(0);
    fireEvent.wheel(widget, { deltaY: 30 });
    expect(widget.active).toBe(1);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('uses a separate swipe after reaching the fifth card, even when the finger keeps moving', () => {
    const { widget, panel, onNavigate } = fixture();
    widget.active = 3;
    touch(panel, 'touchstart', 650);
    touch(panel, 'touchmove', 450);
    touch(panel, 'touchmove', 250);
    expect(widget.active).toBe(4);
    expect(onNavigate).not.toHaveBeenCalled();
    touch(panel, 'touchend', 250);
    touch(panel, 'touchstart', 650);
    touch(panel, 'touchmove', 530);
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('booklet');
  });

  it('swipes back and cancels incomplete or multi-finger gestures', () => {
    const { widget, panel, onNavigate } = fixture();
    widget.active = 2;
    touch(panel, 'touchstart', 320);
    touch(panel, 'touchmove', 335);
    touch(panel, 'touchcancel', 335);
    touch(panel, 'touchmove', 520);
    expect(widget.active).toBe(2);
    touch(widget, 'touchstart', 320);
    fireEvent.touchMove(widget, {
      touches: [
        { clientX: 120, clientY: 180 },
        { clientX: 200, clientY: 200 },
      ],
    });
    touch(widget, 'touchmove', 200);
    expect(widget.active).toBe(2);
    touch(panel, 'touchstart', 320);
    touch(panel, 'touchmove', 460);
    expect(widget.active).toBe(1);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('keeps lateral scrolling inside the selection and supports PageDown and PageUp', () => {
    const { widget, onNavigate } = fixture();
    widget.active = 4;
    fireEvent.wheel(widget, { deltaX: 100 });
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.keyDown(widget, { key: 'PageUp' });
    expect(widget.active).toBe(3);
    fireEvent.keyDown(widget, { key: 'PageDown' });
    expect(widget.active).toBe(4);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('never uses the book reading scroll to move between scenes', () => {
    const { panel, widget, onNavigate } = fixture('booklet');
    fireEvent.wheel(widget, { deltaY: 120 });
    touch(panel, 'touchstart', 650);
    touch(panel, 'touchmove', 450);
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
