import { describe, expect, it } from 'vitest';
import handoff from '../design-handoff/data/places.json';
import { projectPlace, STAGE_SIZE } from '../src/domain/projection';
import { PLACES } from '../src/domain/places';
import { ILLUSTRATION, illustrationPin } from '../src/domain/illustration';

describe('island projection', () => {
  it('uses authored artwork anchors while preserving supplied geographic coordinates', () => {
    for (const place of handoff.places) {
      const current = PLACES.find((item) => item.id === place.id)!;
      expect(projectPlace(place.lat, place.lon, place.id)).toEqual({
        ...illustrationPin(place.id),
        estimated: false,
        clamped: false,
      });
      expect(current.pin).toEqual(illustrationPin(place.id));
      expect({ lat: current.lat, lon: current.lon }).toEqual({ lat: place.lat, lon: place.lon });
    }
    expect(STAGE_SIZE).toEqual({ width: 1080, height: 900 });
  });
  it('keeps every authored anchor inside the undistorted illustration frame', () => {
    expect(ILLUSTRATION.frame.width / ILLUSTRATION.width).toBe(
      ILLUSTRATION.frame.height / ILLUSTRATION.height,
    );
    expect(PLACES).toHaveLength(16);
    for (const place of PLACES) {
      expect(place.pin.x).toBeGreaterThanOrEqual(ILLUSTRATION.frame.left);
      expect(place.pin.x).toBeLessThanOrEqual(ILLUSTRATION.frame.left + ILLUSTRATION.frame.width);
      expect(place.pin.y).toBeGreaterThanOrEqual(ILLUSTRATION.frame.top);
      expect(place.pin.y).toBeLessThanOrEqual(ILLUSTRATION.frame.top + ILLUSTRATION.frame.height);
      expect(place.figure).toBeUndefined();
    }
    expect(PLACES.find((place) => place.id === 'liberia')?.name).toBe('Либерия');
    expect(projectPlace(10.73243, -85.05721, 'bijagua')).toEqual({
      ...illustrationPin('bijagua'),
      estimated: false,
      clamped: false,
    });
  });
  it('estimates additional regional anchors within the authored stage', () => {
    const pin = projectPlace(10.73243, -85.05721);
    expect(pin.estimated).toBe(true);
    expect(pin.x).toBeGreaterThanOrEqual(42);
    expect(pin.x).toBeLessThanOrEqual(1038);
    expect(pin.y).toBeGreaterThanOrEqual(50);
    expect(pin.y).toBeLessThanOrEqual(800);
    expect(PLACES.find((place) => place.id === 'bijagua')?.precision).toBe('region');
  });
  it('rejects nonfinite coordinates and clamps distant valid coordinates', () => {
    expect(() => projectPlace(NaN, -84)).toThrow();
    expect(() => projectPlace(91, -84)).toThrow();
    expect(projectPlace(0, 0)).toMatchObject({ x: 1038, y: 800, estimated: true, clamped: true });
  });
});
