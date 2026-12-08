// @ts-check
import { expect, it } from 'vitest';
import { validateCriteria } from '../skills/mainstreetscout/scripts/lib/criteria.mjs';
import { loadHintPacks, suggestHints } from '../skills/mainstreetscout/scripts/lib/hints.mjs';

const r = validateCriteria({ version: 2, subject: 'pottery studios' });
if (!r.ok) throw new Error('base criteria invalid');
const base = r.criteria;

it('loads all eight packs with the four starter groups', () => {
  const packs = loadHintPacks();
  expect(packs.map((p) => p.lang).sort()).toEqual(['da', 'de', 'en', 'es', 'fr', 'no', 'pt', 'sv']);
  for (const p of packs) {
    expect(Object.keys(p.groups)).toEqual(
      expect.arrayContaining(['signup', 'classes', 'shop', 'contact']),
    );
  }
});

it('suggests a pack by country even when the language is not listed', () => {
  const s = suggestHints(
    { ...base, languages: ['en'], location: { text: 'Oslo', country: 'NO' } },
    loadHintPacks(),
  );
  expect(s.some((h) => h.lang === 'no' && h.group === 'signup')).toBe(true);
});

it('leaves out phrases the user already chose', () => {
  /** @type {import('../skills/mainstreetscout/scripts/lib/types.mjs').Criteria} */
  const c = {
    ...base,
    languages: ['no'],
    searchTerms: ['kurs'],
    checks: [{ id: 'm', type: 'mentions', level: 'nice', label: 'x', anyOf: ['vipps'] }],
  };
  const hints = suggestHints(c, loadHintPacks());
  expect(hints.find((h) => h.lang === 'no' && h.group === 'signup')?.phrases).not.toContain(
    'vipps',
  );
  expect(hints.find((h) => h.group === 'classes')?.phrases).not.toContain('kurs');
});

it('suggests nothing for a language without a pack', () => {
  expect(
    suggestHints(
      { ...base, languages: ['fi'], location: { text: 'Helsinki', country: 'FI' } },
      loadHintPacks(),
    ),
  ).toEqual([]);
});
