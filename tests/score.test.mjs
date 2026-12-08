// @ts-check
import { expect, it } from 'vitest';
import { compareLeads, reachFor, scoreLead } from '../skills/mainstreetscout/scripts/lib/score.mjs';

const today = '2026-12-08';

it('gives 100 to a lead that maxes every component', () => {
  expect(
    scoreLead(
      { lastPostDate: '2026-12-01', reach: true, niceMet: 2, niceTotal: 2, visualScore: 5 },
      today,
    ),
  ).toBe(100);
});

it('scales to 100 when there are no nice-to-have checks', () => {
  expect(
    scoreLead(
      { lastPostDate: '2026-12-01', reach: true, niceMet: 0, niceTotal: 0, visualScore: 5 },
      today,
    ),
  ).toBe(100);
});

it('scores unknowns low but not zero', () => {
  // 0 + 7.5 + 12.5 = 20 of 65
  expect(
    scoreLead(
      { lastPostDate: null, reach: null, niceMet: 0, niceTotal: 0, visualScore: null },
      today,
    ),
  ).toBe(31);
});

it('applies the boundaries', () => {
  // 68 days -> 10, reach 15, nice 1 of 2 -> 17.5, visual 3 -> 12.5; 55 of 100
  expect(
    scoreLead(
      { lastPostDate: '2026-10-01', reach: true, niceMet: 1, niceTotal: 2, visualScore: 3 },
      today,
    ),
  ).toBe(55);
});

it('breaks ties by recency then handle', () => {
  const rows = [
    { handle: 'b', score: 50, lastPostDate: '2026-12-01' },
    { handle: 'a', score: 50, lastPostDate: '2026-12-01' },
    { handle: 'c', score: 50, lastPostDate: '2026-12-05' },
  ];
  expect(rows.sort(compareLeads).map((r) => r.handle)).toEqual(['c', 'a', 'b']);
});

it('ranks higher scores first', () => {
  const rows = [
    { handle: 'a', score: 40, lastPostDate: null },
    { handle: 'b', score: 90, lastPostDate: null },
  ];
  expect(rows.sort(compareLeads).map((r) => r.handle)).toEqual(['b', 'a']);
});

it('derives reach from a followers check, or from a known count', () => {
  /** @param {boolean | null} pass */
  const withFollowers = (pass) => /** @type {any} */ ({ results: [{ type: 'followers', pass }] });
  expect(reachFor(withFollowers(false), 50000)).toBe(false);
  expect(reachFor(/** @type {any} */ ({ results: [] }), 1200)).toBe(true);
  expect(reachFor(/** @type {any} */ ({ results: [] }), null)).toBeNull();
});
