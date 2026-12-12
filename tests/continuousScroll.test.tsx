import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContinuousHome } from '../src/components/ContinuousHome';
import type { HomeScene } from '../src/components/ContinuousHome';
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

function fixture(scene: HomeScene = 'tours', scrollTop = 300) {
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
  widget.tours = Array.from({ length: 5 }, (_, index) => ({
    id: String(index),
    label: '',
    title: '',
    text: '',
    image: '',
    pace: 0,
    tags: [],
    cta: '',
  }));
  widget.active = 4;
  const panel = view.container.querySelector<HTMLElement>('.continuous-home__tours')!;
  Object.defineProperties(panel, {
    scrollHeight: { configurable: true, value: 1200 },
    clientHeight: { configurable: true, value: 900 },
    scrollTop: { configurable: true, writable: true, value: scrollTop },
  });
  return { widget, panel, onNavigate };
}

function touch(target: HTMLElement, type: string, y: number) {
  const event = new Event(type, { bubbles: true, composed: true, cancelable: true });
  Object.defineProperty(event, 'touches', { value: [{ clientX: 120, clientY: y }] });
  fireEvent(target, event);
}

describe('scrolling beyond the tour choice', () => {
  it('continues to the book only after a fresh gesture beyond the last card', () => {
    const { widget, onNavigate } = fixture();
    widget.active = 3;
    widget.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        widget.active = 4;
      },
      { once: true },
    );
    fireEvent.wheel(widget, { deltaY: 120 });
    inputTime += 100;
    fireEvent.wheel(widget, { deltaY: 80 });
    expect(onNavigate).not.toHaveBeenCalled();
    inputTime += 400;
    fireEvent.wheel(widget, { deltaY: 80 });
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('booklet');
  });

  it('leaves native card navigation alone before the final card', () => {
    const { widget, onNavigate } = fixture();
    for (const active of [0, 1, 2, 3, -1]) {
      widget.active = active;
      inputTime += 500;
      fireEvent.wheel(widget, { deltaY: 120 });
    }
    widget.active = 0;
    fireEvent.wheel(widget, { deltaY: -120 });
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('allows the choice panel to reach its end before a later gesture continues', () => {
    const { widget, panel, onNavigate } = fixture('tours', 100);
    expect(fireEvent.wheel(widget, { deltaY: 120 })).toBe(true);
    panel.scrollTop = 300;
    inputTime += 100;
    fireEvent.wheel(widget, { deltaY: 80 });
    expect(onNavigate).not.toHaveBeenCalled();
    inputTime += 400;
    fireEvent.wheel(widget, { deltaY: 80 });
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('booklet');
  });

  it('also continues from the panel margin at the bottom without forcing a card choice', () => {
    const { widget, panel, onNavigate } = fixture();
    widget.active = 0;
    fireEvent.wheel(panel, { deltaY: 120 });
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('booklet');
  });

  it('keeps the existing upward return to the hero outside the cards', () => {
    const { panel, onNavigate } = fixture('tours', 0);
    fireEvent.wheel(panel, { deltaY: -120 });
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('home');
  });

  it('requires a new touch gesture after normal reading reaches the end of the panel', () => {
    const { panel, onNavigate } = fixture('tours', 100);
    touch(panel, 'touchstart', 650);
    panel.scrollTop = 300;
    touch(panel, 'touchmove', 450);
    expect(onNavigate).not.toHaveBeenCalled();
    touch(panel, 'touchstart', 650);
    touch(panel, 'touchmove', 530);
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('booklet');
  });

  it('never uses the book reading scroll to move between scenes', () => {
    const { panel, widget, onNavigate } = fixture('booklet');
    fireEvent.wheel(widget, { deltaY: 120 });
    touch(panel, 'touchstart', 650);
    touch(panel, 'touchmove', 450);
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
