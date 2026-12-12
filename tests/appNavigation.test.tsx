import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../src/App';

vi.mock('../src/components/BookletHome', () => ({
  BookletHome: () => (
    <main data-testid="booklet-home" aria-label="Книга о Коста-Рике">
      Фотографии и истории Коста-Рики
    </main>
  ),
}));
vi.mock('../src/TourConstructor', () => ({
  default: ({ onHome }: { onHome?: () => void }) => (
    <main data-testid="custom-constructor">
      <label>
        Constructor draft
        <input defaultValue="" />
      </label>
      <button type="button" onClick={onHome}>
        Return to home
      </button>
    </main>
  ),
}));

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  vi.stubGlobal('scrollTo', vi.fn());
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

it('opens the book as the default page and keeps the constructor out of the homepage', () => {
  render(<App />);
  expect(screen.getByTestId('booklet-home')).toBeInTheDocument();
  expect(screen.queryByTestId('custom-constructor')).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

it.each(['#custom', '#constructor'])(
  'opens the constructor directly at %s and returns to the book through the home callback',
  async (hash) => {
    window.history.replaceState(null, '', `/${hash}`);
    render(<App />);
    expect(screen.getByTestId('custom-constructor')).toBeInTheDocument();
    expect(screen.queryByTestId('booklet-home')).not.toBeInTheDocument();
    const constructorTitle = document.title;
    fireEvent.click(screen.getByRole('button', { name: 'Return to home' }));
    await waitFor(() => expect(screen.getByTestId('booklet-home')).toBeInTheDocument());
    expect(window.location.hash).toBe('#home');
    expect(screen.queryByTestId('custom-constructor')).not.toBeInTheDocument();
    expect(document.title).not.toBe(constructorTitle);
  },
);

it('follows history hash changes in both directions and treats unknown anchors as the homepage', () => {
  render(<App />);
  navigate('#custom');
  expect(screen.getByTestId('custom-constructor')).toBeInTheDocument();
  navigate('#home');
  expect(screen.getByTestId('booklet-home')).toBeInTheDocument();
  navigate('#constructor');
  expect(screen.getByTestId('custom-constructor')).toBeInTheDocument();
  navigate('#unknown-section');
  expect(screen.getByTestId('booklet-home')).toBeInTheDocument();
  expect(screen.queryByTestId('custom-constructor')).not.toBeInTheDocument();
});

it('preserves the mounted constructor when only its supported hash alias changes', () => {
  window.history.replaceState(null, '', '/#custom');
  render(<App />);
  const input = screen.getByRole('textbox', { name: 'Constructor draft' });
  fireEvent.change(input, { target: { value: 'Keep this active draft' } });
  navigate('#constructor');
  expect(screen.getByRole('textbox', { name: 'Constructor draft' })).toBe(input);
  expect(input).toHaveValue('Keep this active draft');
});

it('keeps the active constructor and its draft when following organizer and skip-link anchors', () => {
  window.history.replaceState(null, '', '/#custom');
  render(<App />);
  const input = screen.getByRole('textbox', { name: 'Constructor draft' });
  fireEvent.change(input, { target: { value: 'Existing route and wishes' } });
  navigate('#organizer-intro-title');
  expect(screen.getByRole('textbox', { name: 'Constructor draft' })).toBe(input);
  navigate('#trip-panel');
  expect(screen.getByRole('textbox', { name: 'Constructor draft' })).toHaveValue(
    'Existing route and wishes',
  );
  expect(screen.queryByTestId('booklet-home')).not.toBeInTheDocument();
});
