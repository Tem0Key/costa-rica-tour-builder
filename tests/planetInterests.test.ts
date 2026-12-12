import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CATEGORIES } from '../src/domain/places';
import { PLANET_INTERESTS } from '../src/content/planetInterests';

describe('planet interest content', () => {
  it('keeps one stable selectable item per constructor category', () => {
    expect(PLANET_INTERESTS.map((item) => item.id)).toEqual(
      CATEGORIES.map((category) => category.id),
    );
    expect(new Set(PLANET_INTERESTS.map((item) => item.id)).size).toBe(10);
    expect(PLANET_INTERESTS.map((item) => item.title)).toEqual(
      CATEGORIES.map((category) => category.label),
    );
  });

  it('offers readable descriptions rather than unconnected demo copy', () => {
    for (const item of PLANET_INTERESTS) {
      expect(item.category?.trim().length).toBeGreaterThan(2);
      expect(item.description?.split('\n\n')).toHaveLength(2);
      expect(item.description).not.toMatch(/lorem|ipsum|скидк|гарантирован/i);
      expect(item.tags?.length).toBeGreaterThanOrEqual(2);
      expect(item.meta?.every((detail) => detail.label.trim() && detail.value.trim())).toBe(true);
    }
  });

  it('provides a dedicated local SVG icon for every interest without reusing map crops', () => {
    expect(new Set(PLANET_INTERESTS.map((item) => item.image)).size).toBe(10);
    for (const item of PLANET_INTERESTS) {
      expect(item.background).toBeUndefined();
      expect(item.image).toMatch(/^\/assets\/interests-v2\/[a-z-]+\.svg$/);
      const artwork = readFileSync(resolve('public', item.image!.slice(1)), 'utf8');
      expect(artwork).toContain('viewBox="0 0 256 256"');
      expect(artwork).not.toMatch(/<script|<foreignObject|https?:\/\/(?!www.w3.org)/);
    }
  });
});
