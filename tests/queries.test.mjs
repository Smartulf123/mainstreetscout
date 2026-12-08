// @ts-check
import { expect, it } from 'vitest';
import { validateCriteria } from '../skills/mainstreetscout/scripts/lib/criteria.mjs';
import { buildSearchQueries } from '../skills/mainstreetscout/scripts/lib/queries.mjs';

const r = validateCriteria({ version: 2, subject: 'pottery studios' });
if (!r.ok) throw new Error('base criteria invalid');
const base = r.criteria;

it('builds queries from search terms, place and mention phrases', () => {
  const q = buildSearchQueries({
    ...base,
    searchTerms: ['keramikkurs', 'dreiekurs'],
    location: { text: 'Oslo', country: 'NO' },
    checks: [
      {
        id: 'm',
        type: 'mentions',
        level: 'nice',
        label: 'x',
        anyOf: ['påmelding', 'vipps', 'sms'],
      },
    ],
  });
  expect(q).toEqual([
    'site:instagram.com keramikkurs Oslo',
    'site:instagram.com dreiekurs Oslo',
    'site:instagram.com keramikkurs Oslo "påmelding"',
    'site:instagram.com keramikkurs Oslo "vipps"',
    'site:instagram.com dreiekurs Oslo "påmelding"',
    'site:instagram.com dreiekurs Oslo "vipps"',
  ]);
});

it('falls back to the subject and works without a place', () => {
  expect(buildSearchQueries({ ...base, subject: 'vegan bakeries', location: null })).toEqual([
    'site:instagram.com vegan bakeries',
  ]);
});

it('never returns more than eight queries', () => {
  const q = buildSearchQueries({
    ...base,
    searchTerms: ['a', 'b', 'c', 'd', 'e'],
    checks: [{ id: 'm', type: 'mentions', level: 'nice', label: 'x', anyOf: ['p', 'q'] }],
  });
  expect(q.length).toBe(8);
});
