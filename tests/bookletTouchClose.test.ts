import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachBookletTouchClose } from '../src/integrations/booklet-touch-close';
import type { BookletElement } from '../src/integrations/booklet-types';

interface Point {
  identifier: number;
  clientX: number;
  clientY: number;
}

function point(y: number, x = 100, identifier = 1): Point {
  return { identifier, clientX: x, clientY: y };
}

function touch(target: HTMLElement, type: string, points: Point[], changed = points) {
  const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
  Object.defineProperties(event, {
    touches: { value: points },
    changedTouches: { value: changed },
  });
  target.dispatchEvent(event);
  return event;
}

let mobile = true;
let reduced = false;
const dispose: (() => void)[] = [];

function fixture() {
  const node = document.createElement('div') as unknown as BookletElement;
  const shadow = node.attachShadow({ mode: 'open' });
  const story = document.createElement('section');
  story.className = 'story on open';
  const hero = document.createElement('div');
  hero.className = 'hero';
  hero.style.transition = 'left 0.85s ease';
  hero.style.filter = 'brightness(0.8)';
  const image = document.createElement('img');
  image.style.transform = 'scale(1.1)';
  hero.append(image);
  const scroll = document.createElement('div');
  scroll.className = 'sv';
  const content = document.createElement('p');
  content.textContent = 'Chapter description';
  const button = document.createElement('button');
  const buttonLabel = document.createElement('span');
  buttonLabel.textContent = 'Next chapter';
  button.append(buttonLabel);
  const link = document.createElement('a');
  link.href = '#photo';
  link.textContent = 'Photo author';
  scroll.append(content, button, link);
  const cue = document.createElement('div');
  cue.className = 'cue';
  cue.style.transform = 'translateX(-50%)';
  const close = document.createElement('button');
  close.className = 'cl';
  const closeChapter = vi.fn();
  node.closeChapter = closeChapter;
  story.append(hero, scroll, cue, close);
  shadow.append(story);
  document.body.append(node);
  const detach = attachBookletTouchClose(node);
  dispose.push(detach);
  return {
    node,
    story,
    scroll,
    content,
    hero,
    image,
    cue,
    buttonLabel,
    link,
    closeChapter,
    detach,
  };
}

function pull(target: HTMLElement, distance = 120) {
  touch(target, 'touchstart', [point(100)]);
  const move = touch(target, 'touchmove', [point(100 + distance)]);
  const end = touch(target, 'touchend', [], [point(100 + distance)]);
  return { move, end };
}

beforeEach(() => {
  vi.useFakeTimers();
  mobile = true;
  reduced = false;
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      get matches() {
        return query.includes('prefers-reduced-motion') ? reduced : mobile;
      },
    })),
  );
});

afterEach(() => {
  for (const detach of dispose.splice(0)) detach();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('booklet mobile pull to close', () => {
  it('gives drag feedback and calls the native close exactly once after an intentional pull from the top', () => {
    const { content, story, hero, cue, image, closeChapter } = fixture();
    touch(content, 'touchstart', [point(100)]);
    const move = touch(content, 'touchmove', [point(230)]);
    expect(move.defaultPrevented).toBe(true);
    expect(story.dataset.bookletPull).toBe('dragging');
    expect(hero.style.getPropertyValue('translate')).toBe('0 65px');
    expect(hero.style.filter).toBe('brightness(0.8)');
    expect(image.style.transform).toBe('scale(1.1)');
    expect(cue.style.transform).toBe('translateX(-50%)');
    expect(closeChapter).not.toHaveBeenCalled();
    touch(content, 'touchend', [], [point(230)]);
    expect(closeChapter).toHaveBeenCalledTimes(1);
    expect(story.dataset.bookletPull).toBe('settling');
    pull(content);
    expect(closeChapter).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(180);
    expect(hero.style.getPropertyValue('translate')).toBe('');
    expect(hero.style.transition).toBe('left 0.85s ease');
    expect(story.hasAttribute('data-booklet-pull')).toBe(false);
  });

  it('allows ordinary reading and requires a fresh gesture after reaching the top from the description', () => {
    const { scroll, content, closeChapter } = fixture();
    scroll.scrollTop = 250;
    touch(content, 'touchstart', [point(100)]);
    scroll.scrollTop = 0;
    const move = touch(content, 'touchmove', [point(350)]);
    touch(content, 'touchend', [], [point(350)]);
    expect(move.defaultPrevented).toBe(false);
    expect(closeChapter).not.toHaveBeenCalled();
    pull(content);
    expect(closeChapter).toHaveBeenCalledOnce();
  });

  it('leaves upward and horizontal gestures to the browser', () => {
    const { content, closeChapter, story } = fixture();
    touch(content, 'touchstart', [point(200)]);
    const upward = touch(content, 'touchmove', [point(100)]);
    touch(content, 'touchend', [], [point(100)]);
    expect(upward.defaultPrevented).toBe(false);
    touch(content, 'touchstart', [point(100)]);
    const horizontal = touch(content, 'touchmove', [point(105, 240)]);
    touch(content, 'touchmove', [point(300, 240)]);
    touch(content, 'touchend', [], [point(300, 240)]);
    expect(horizontal.defaultPrevented).toBe(false);
    expect(story.hasAttribute('data-booklet-pull')).toBe(false);
    expect(closeChapter).not.toHaveBeenCalled();
  });

  it('rebounds without closing after a short pull or a cancelled touch', () => {
    const { content, story, hero, closeChapter } = fixture();
    pull(content, 60);
    expect(closeChapter).not.toHaveBeenCalled();
    expect(story.dataset.bookletPull).toBe('settling');
    vi.advanceTimersByTime(180);
    expect(hero.style.getPropertyValue('translate')).toBe('');
    touch(content, 'touchstart', [point(100)]);
    touch(content, 'touchmove', [point(300)]);
    touch(content, 'touchcancel', [], [point(300)]);
    vi.advanceTimersByTime(180);
    expect(story.hasAttribute('data-booklet-pull')).toBe(false);
    expect(closeChapter).not.toHaveBeenCalled();
  });

  it('does not close after reversing a long pull before release', () => {
    const { content, closeChapter } = fixture();
    touch(content, 'touchstart', [point(100)]);
    touch(content, 'touchmove', [point(300)]);
    touch(content, 'touchmove', [point(130)]);
    touch(content, 'touchend', [], [point(130)]);
    expect(closeChapter).not.toHaveBeenCalled();
  });

  it('ignores multi-touch and interactive controls including nested button labels', () => {
    const { content, buttonLabel, link, closeChapter } = fixture();
    pull(buttonLabel);
    pull(link);
    touch(content, 'touchstart', [point(100)]);
    touch(content, 'touchmove', [point(220)]);
    touch(content, 'touchstart', [point(220), point(220, 200, 2)]);
    touch(content, 'touchmove', [point(350)]);
    touch(content, 'touchend', [], [point(350)]);
    expect(closeChapter).not.toHaveBeenCalled();
  });

  it('does not handle desktop gestures or a chapter that is still opening or closing', () => {
    const { node, content, story, closeChapter } = fixture();
    mobile = false;
    expect(pull(content).move.defaultPrevented).toBe(false);
    mobile = true;
    story.classList.remove('open');
    pull(content);
    story.classList.add('open', 'closing');
    pull(content);
    story.classList.remove('closing');
    Object.assign(node, { busy: 1 });
    pull(content);
    expect(closeChapter).not.toHaveBeenCalled();
  });

  it('skips the added return animation when reduced motion is preferred', () => {
    const { content, hero, story, closeChapter } = fixture();
    reduced = true;
    pull(content);
    expect(closeChapter).toHaveBeenCalledOnce();
    expect(hero.style.transition).toBe('left 0.85s ease');
    expect(hero.style.getPropertyValue('translate')).toBe('');
    expect(story.hasAttribute('data-booklet-pull')).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('resets pending gestures on chapter changes and permits closing the next chapter', () => {
    const { node, content, hero, closeChapter } = fixture();
    touch(content, 'touchstart', [point(100)]);
    touch(content, 'touchmove', [point(300)]);
    node.dispatchEvent(new CustomEvent('chapteropen'));
    touch(content, 'touchend', [], [point(300)]);
    expect(closeChapter).not.toHaveBeenCalled();
    expect(hero.style.getPropertyValue('translate')).toBe('');
    pull(content);
    expect(closeChapter).toHaveBeenCalledTimes(1);
    node.dispatchEvent(new CustomEvent('chapterclose'));
    node.dispatchEvent(new CustomEvent('chapteropen'));
    pull(content);
    expect(closeChapter).toHaveBeenCalledTimes(2);
  });

  it('restores transient styles and removes handlers on disposal without overwriting newer native styles', () => {
    const { content, hero, detach, closeChapter, story } = fixture();
    hero.style.setProperty('translate', '1px 2px');
    touch(content, 'touchstart', [point(100)]);
    touch(content, 'touchmove', [point(150)]);
    touch(content, 'touchend', [], [point(150)]);
    hero.style.transition = 'width 0.8s ease';
    detach();
    expect(hero.style.getPropertyValue('translate')).toBe('1px 2px');
    expect(hero.style.transition).toBe('width 0.8s ease');
    expect(story.hasAttribute('data-booklet-pull')).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    pull(content);
    expect(closeChapter).not.toHaveBeenCalled();
  });
});
