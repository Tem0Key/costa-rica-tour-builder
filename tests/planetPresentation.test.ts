import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindPlanetPresentation } from '../src/integrations/planetPresentation';
import type { PlanetGalleryElement } from '../src/integrations/planet-types';

const ocean = { id: '4', title: 'Океан' };

function fixture(ids: string[] = []) {
  const planet = document.createElement('div') as unknown as PlanetGalleryElement;
  const shadow = planet.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <div class="stage" tabindex="0"></div>
    <aside class="desc"><h2>Океан</h2><div class="tags"></div>
      <div><p>Сёрфинг</p></div><div class="metas"></div><div class="hintbox"></div>
    </aside>`;
  const get = (selector: string) => shadow.querySelector<HTMLElement>(selector)!;
  const stage = get('.stage');
  const panel = get('.desc');
  const original = [...panel.childNodes];
  const focus = (item: typeof ocean | null = ocean) =>
    planet.dispatchEvent(new CustomEvent('focuschange', { detail: { item } }));
  const select = (ids: string[]) => {
    planet.selected = ids;
    planet.dispatchEvent(new CustomEvent('selectionchange', { detail: { ids } }));
  };
  planet.selected = ids;
  planet.zoomOut = vi.fn(() => {
    focus(null);
  });
  stage.addEventListener('keydown', ({ key }) => {
    if (key !== 'Enter') return;
    const current = planet.selected;
    select(
      current.includes(ocean.id) ? current.filter((id) => id !== ocean.id) : [...current, ocean.id],
    );
  });
  const release = bindPlanetPresentation(planet)!;
  focus();
  return { planet, stage, panel, original, get, focus, select, release };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('planet interest preview', () => {
  it('opens details on demand and resets the preview after adding or removing an interest', () => {
    const { planet, get, focus, panel } = fixture(['1']);
    const title = get('.interest-title');
    const pick = get('.interest-pick');
    expect(title).toHaveAttribute('aria-expanded', 'false');
    expect(get('#interest-copy')).toHaveAttribute('aria-hidden', 'true');
    title.click();
    expect(title).toHaveAttribute('aria-expanded', 'true');
    expect(get('#interest-copy')).toHaveTextContent('Сёрфинг');
    expect(planet.zoomOut).not.toHaveBeenCalled();
    expect(pick).toHaveTextContent('Выбрать');
    pick.click();
    expect(planet.selected).toEqual(['1', '4']);
    expect(planet.zoomOut).toHaveBeenCalledTimes(1);
    expect(panel.inert).toBe(true);
    focus();
    expect(title).toHaveAttribute('aria-expanded', 'false');
    expect(pick).toHaveTextContent('Убрать');
    pick.click();
    expect(planet.selected).toEqual(['1']);
    expect(planet.zoomOut).toHaveBeenCalledTimes(2);
  });

  it('does not dismiss a preview when reordering priorities', () => {
    const { planet, select } = fixture(['1', '4', '2']);
    select(['1', '2', '4']);
    expect(planet.zoomOut).not.toHaveBeenCalled();
  });

  it('opens the text at its beginning, then scrolls it independently of the preview', () => {
    const { planet, get, focus } = fixture();
    const reader = get('.interest-reader');
    const copy = get('#interest-copy');
    reader.scrollTop = 60;
    reader.dispatchEvent(new Event('scroll'));
    expect(reader.scrollTop).toBe(0);
    expect(copy).toHaveAttribute('aria-hidden', 'false');
    copy.scrollTop = 80;
    copy.dispatchEvent(new Event('scroll'));
    expect(copy.scrollTop).toBe(80);
    expect(planet.zoomOut).not.toHaveBeenCalled();
    focus(null);
    expect(copy.scrollTop).toBe(0);
    expect(copy).toHaveAttribute('aria-hidden', 'true');
  });

  it('distinguishes a slight swipe on the sphere from tap jitter', () => {
    const { planet, stage } = fixture(['1']);
    const pointer = (type: string, clientX: number) =>
      stage.dispatchEvent(new MouseEvent(type, { clientX }));
    pointer('pointerdown', 30);
    pointer('pointermove', 32);
    expect(planet.zoomOut).not.toHaveBeenCalled();
    pointer('pointermove', 40);
    pointer('pointermove', 60);
    expect(planet.zoomOut).toHaveBeenCalledTimes(1);
    expect(planet.selected).toEqual(['1']);
  });

  it('absorbs trackpad momentum after dismissal and then restores native wheel behavior', () => {
    const { planet, stage } = fixture();
    const now = vi.spyOn(performance, 'now').mockReturnValue(500);
    const wheel = (deltaY: number) =>
      stage.dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true }));
    expect(wheel(-30)).toBe(false);
    now.mockReturnValue(580);
    expect(wheel(-5)).toBe(false);
    now.mockReturnValue(1000);
    expect(wheel(30)).toBe(true);
    expect(planet.zoomOut).toHaveBeenCalledTimes(1);
  });

  it('restores the original elements and detaches listeners on cleanup', () => {
    const { planet, stage, panel, original, get, release } = fixture();
    const pick = get('.interest-pick');
    release();
    expect([...panel.childNodes]).toEqual(original);
    expect(planet.shadowRoot!.querySelector('style')).toBeNull();
    pick.click();
    stage.dispatchEvent(new WheelEvent('wheel', { deltaY: 50 }));
    expect(planet.selected).toEqual([]);
    expect(planet.zoomOut).not.toHaveBeenCalled();
  });
});
