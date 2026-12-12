import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BOOKLET_BOOK,
  BOOKLET_CHAPTERS,
  BOOKLET_REFERENCES,
  BOOKLET_SOURCES,
  BOOKLET_VERIFIED_AT,
} from '../src/content/booklet';
import { CATEGORIES } from '../src/domain/places';

const primarySourceHosts = new Set([
  'www.oecd.org',
  'www.ucr.ac.cr',
  'ict.go.cr',
  'www.visitcostarica.com',
  'www.icafe.cr',
  'www.teatronacional.go.cr',
  'whc.unesco.org',
  'ich.unesco.org',
]);

describe('booklet content and provenance', () => {
  it('maps exactly one chapter to every approved interest without losing or duplicating IDs', () => {
    expect(BOOKLET_CHAPTERS).toHaveLength(10);
    expect(new Set(BOOKLET_CHAPTERS.map((chapter) => chapter.id)).size).toBe(10);
    expect(new Set(BOOKLET_REFERENCES.map((reference) => reference.id)).size).toBe(10);
    expect(BOOKLET_REFERENCES.map((reference) => reference.interestId)).toEqual(
      CATEGORIES.map((category) => category.id),
    );
    expect(BOOKLET_REFERENCES.map((reference) => reference.id)).toEqual(
      BOOKLET_CHAPTERS.map((chapter) => chapter.id),
    );
  });

  it('resolves every chapter citation to a named primary source with an HTTPS link', () => {
    const sourceById = new Map(BOOKLET_SOURCES.map((source) => [source.id, source]));
    expect(sourceById.size).toBe(BOOKLET_SOURCES.length);
    for (const source of BOOKLET_SOURCES) {
      expect(source.title.trim()).not.toBe('');
      expect(source.publisher.trim()).not.toBe('');
      const url = new URL(source.url);
      expect(url.protocol).toBe('https:');
      expect(primarySourceHosts.has(url.hostname)).toBe(true);
      if (source.published !== null) expect(source.published).toMatch(/^\d{4}(?:-\d{2}-\d{2})?$/);
    }
    for (const reference of BOOKLET_REFERENCES) {
      expect(reference.sourceIds.length).toBeGreaterThan(0);
      expect(new Set(reference.sourceIds).size).toBe(reference.sourceIds.length);
      for (const id of reference.sourceIds) expect(sourceById.has(id)).toBe(true);
    }
    expect(BOOKLET_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('uses complete local photographs while retaining matching credit, source and license metadata', () => {
    expect(new Set(BOOKLET_CHAPTERS.map((chapter) => chapter.image)).size).toBe(10);
    for (const chapter of BOOKLET_CHAPTERS) {
      const reference = BOOKLET_REFERENCES.find((item) => item.id === chapter.id)!;
      expect(chapter.image).toMatch(/^\/assets\/booklet\/[a-z0-9-]+\.(jpg|webp)$/);
      const photograph = readFileSync(resolve('public', chapter.image.slice(1)));
      if (chapter.image.endsWith('.webp')) {
        expect(photograph.toString('ascii', 0, 4)).toBe('RIFF');
        expect(photograph.toString('ascii', 8, 12)).toBe('WEBP');
        expect(photograph.readUInt32LE(4) + 8).toBe(photograph.length);
      } else {
        expect(Array.from(photograph.subarray(0, 2))).toEqual([0xff, 0xd8]);
        expect(Array.from(photograph.subarray(-2))).toEqual([0xff, 0xd9]);
      }
      expect(reference.title).toBe(chapter.title);
      expect(reference.photo.image).toBe(chapter.image);
      expect(reference.photo.credit).toBe(chapter.credit);
      expect(reference.photo.place).toBe(chapter.place);
      expect(reference.photo.credit.trim()).not.toBe('');
      expect(reference.photo.place.trim()).not.toBe('');
      expect(reference.photo.license.trim()).not.toBe('');
      expect(new URL(reference.photo.sourceUrl).protocol).toBe('https:');
      expect(new URL(reference.photo.licenseUrl).protocol).toBe('https:');
      if (reference.photo.license.includes('BY-SA')) {
        expect(reference.photo.changes?.trim()).toBeTruthy();
      }
    }
  });

  it('requires a dated citation for percentage claims and excludes unverified demo wording', () => {
    const sourceById = new Map(BOOKLET_SOURCES.map((source) => [source.id, source]));
    for (const chapter of BOOKLET_CHAPTERS) {
      expect(chapter.facts?.length).toBeGreaterThan(0);
      expect(chapter.facts!.length).toBeLessThanOrEqual(3);
      for (const fact of chapter.facts!) {
        expect(String(fact.value).trim()).not.toBe('');
        expect(fact.label.trim()).not.toBe('');
      }
      if (chapter.facts!.some((fact) => String(fact.value).includes('%'))) {
        const reference = BOOKLET_REFERENCES.find((item) => item.id === chapter.id)!;
        expect(reference.sourceIds.some((id) => sourceById.get(id)?.published)).toBe(true);
      }
    }
    const publicCopy = JSON.stringify({ book: BOOKLET_BOOK, chapters: BOOKLET_CHAPTERS });
    expect(publicCopy).not.toMatch(/биорезерв|lorem ipsum|example\.com|\b5\s*%/i);
  });
});
