// @ts-check
import { expect, it } from 'vitest';
import { parseCount } from '../skills/mainstreetscout/scripts/lib/numbers.mjs';

it.each([
  ['456', 456],
  ['3,397', 3397],
  ['15K', 15000],
  ['1.2M', 1200000],
  ['1 234', 1234],
  ['1 234', 1234],
  ['2.5k', 2500],
  ['', null],
  ['abc', null],
  [null, null],
])('parseCount(%j) = %j', (input, out) => {
  expect(parseCount(input)).toBe(out);
});
