// @ts-check
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { validateCriteria } from '../skills/mainstreetscout/scripts/lib/criteria.mjs';

/** @param {string} name */
const load = (name) => JSON.parse(readFileSync(`tests/fixtures/criteria/${name}`, 'utf8'));

it('accepts the spec example', () => {
  expect(validateCriteria(load('valid.json')).ok).toBe(true);
});

it('accepts a request with no booking or website assumptions', () => {
  const r = validateCriteria(load('tattoo-berlin.json'));
  expect(r.ok && r.criteria.checks.map((c) => c.type)).toEqual(['judge', 'contact']);
});

it('fills defaults for the smallest request', () => {
  const r = validateCriteria({ version: 2, subject: 'vegan bakeries' });
  expect(r.ok && r.criteria).toMatchObject({
    location: null,
    languages: ['en'],
    searchTerms: [],
    checks: [],
    limit: 25,
    exclude: { handles: [], crmCsv: null },
  });
});

it('allows a language that has no hint pack', () => {
  expect(validateCriteria({ version: 2, subject: 'x', languages: ['fi'] }).ok).toBe(true);
});

it('normalises excluded handles', () => {
  const r = validateCriteria({
    version: 2,
    subject: 'x',
    exclude: { handles: ['@Studio_A', 'studio_a', 'b'] },
  });
  expect(r.ok && r.criteria.exclude.handles).toEqual(['studio_a', 'b']);
});

it.each([
  [{ version: 1, subject: 'x' }, 'version must be 2'],
  [{ version: 2, subject: '' }, 'subject is required'],
  [
    { version: 2, subject: 'x', location: { text: 'Oslo', country: 'norway' } },
    'location.country must be a two-letter code',
  ],
  [
    { version: 2, subject: 'x', checks: [{ id: 'a', type: 'vibes', level: 'must', label: 'x' }] },
    'checks.a: unknown type vibes',
  ],
  [
    { version: 2, subject: 'x', checks: [{ id: 'a', type: 'judge', level: 'must', label: 'x' }] },
    'checks.a: judge needs a question',
  ],
  [
    {
      version: 2,
      subject: 'x',
      checks: [{ id: 'a', type: 'link', level: 'nice', label: 'x', kinds: ['blog'] }],
    },
    'checks.a: unknown link kind blog',
  ],
  [
    {
      version: 2,
      subject: 'x',
      checks: [{ id: 'a', type: 'active', level: 'must', label: 'x', days: 0 }],
    },
    'checks.a: days must be a positive whole number',
  ],
  [
    {
      version: 2,
      subject: 'x',
      checks: [{ id: 'a', type: 'followers', level: 'must', label: 'x', min: 900, max: 100 }],
    },
    'checks.a: min must not exceed max',
  ],
  [
    {
      version: 2,
      subject: 'x',
      checks: [
        { id: 'a', type: 'contact', level: 'must', label: 'x' },
        { id: 'a', type: 'contact', level: 'must', label: 'y', anyOf: ['email'] },
      ],
    },
    'checks: duplicate id a',
  ],
  [{ version: 2, subject: 'x', limit: 500 }, 'limit must be between 1 and 100'],
])('rejects %j', (input, message) => {
  const r = validateCriteria(input);
  expect(r.ok).toBe(false);
  expect(!r.ok && r.errors).toContain(message);
});

it('keeps memory off unless the user turns it on', () => {
  const off = validateCriteria({ version: 2, subject: 'x' });
  expect(off.ok && off.criteria.remember).toBe(false);
  const on = validateCriteria({ version: 2, subject: 'x', remember: true });
  expect(on.ok && on.criteria.remember).toBe(true);
  const bad = validateCriteria({ version: 2, subject: 'x', remember: 'yes' });
  expect(bad.ok ? [] : bad.errors).toEqual(['remember must be true or false']);
});
