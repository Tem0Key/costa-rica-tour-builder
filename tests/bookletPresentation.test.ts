import { describe, expect, it } from 'vitest';
import {
  applyBookletPresentation,
  presentBookletChapter,
} from '../src/integrations/booklet-presentation';
import type { BookletChapter, BookletElement } from '../src/integrations/booklet-types';

const adventure: BookletChapter = {
  id: 'adventure',
  title: 'Приключения',
  image: '/adventure.webp',
  heroPosition: { x: 50, y: 100 },
};

function fixture() {
  const node = document.createElement('div') as unknown as BookletElement;
  const shadow = node.attachShadow({ mode: 'open' });
  shadow.innerHTML =
    '<div class="face" data-ch="0"></div><div class="hero"></div><div class="fv">Над\u00a0лесом</div><div class="fv">Свой\u00a0ритм</div>';
  return node;
}

describe('booklet reading presentation', () => {
  it('keeps photo framing consistent on the book face and expanded image without duplicating styles', () => {
    const node = fixture();
    applyBookletPresentation(node, [adventure]);
    applyBookletPresentation(node, [adventure]);
    presentBookletChapter(node, adventure);
    expect(node.shadowRoot!.querySelectorAll('style[data-booklet-presentation]')).toHaveLength(1);
    for (const selector of ['.face', '.hero']) {
      const element = node.shadowRoot!.querySelector<HTMLElement>(selector)!;
      expect(element.style.getPropertyValue('--booklet-photo-position')).toBe('50% 100%');
    }
  });

  it('restores word boundaries in native fact values on every chapter replacement', () => {
    const node = fixture();
    presentBookletChapter(node, adventure);
    expect([...node.shadowRoot!.querySelectorAll('.fv')].map((value) => value.textContent)).toEqual(
      ['Над лесом', 'Свой ритм'],
    );
    node.shadowRoot!.querySelector('.fv')!.textContent = 'Медленный\u00a0ритм';
    presentBookletChapter(node, { ...adventure, heroPosition: undefined });
    expect(node.shadowRoot!.querySelector('.fv')).toHaveTextContent('Медленный ритм');
    expect(
      node
        .shadowRoot!.querySelector<HTMLElement>('.hero')!
        .style.getPropertyValue('--booklet-photo-position'),
    ).toBe('50% 50%');
  });
});
