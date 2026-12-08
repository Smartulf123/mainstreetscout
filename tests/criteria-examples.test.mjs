// @ts-check
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { validateCriteria } from '../skills/mainstreetscout/scripts/lib/criteria.mjs';

const doc = readFileSync('skills/mainstreetscout/references/criteria.md', 'utf8');
const examples = [...doc.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1]);

it('has six worked examples', () => {
  expect(examples).toHaveLength(6);
});

it.each(examples.map((json, i) => [i + 1, json]))('example %i is valid criteria', (_n, json) => {
  const result = validateCriteria(JSON.parse(String(json)));
  expect(result.ok ? [] : result.errors).toEqual([]);
});
