// @ts-check
import { expect, it } from 'vitest';
import { daysBetween, parseAltDate } from '../skills/mainstreetscout/scripts/lib/dates.mjs';

it('reads the date from a grid alt text', () => {
  expect(parseAltDate('Photo by Studio A on October 02, 2026. May be an image of a vase.')).toBe(
    '2026-10-02',
  );
  expect(parseAltDate('Video by Studio A on December 8, 2026.')).toBe('2026-12-08');
  expect(parseAltDate('Photo by Studio A.')).toBeNull();
});

it('counts days between ISO dates', () => {
  expect(daysBetween('2026-11-23', '2026-12-08')).toBe(15);
  expect(daysBetween('2026-12-08', '2026-12-08')).toBe(0);
});
