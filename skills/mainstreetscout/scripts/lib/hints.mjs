// @ts-check
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** @typedef {import('./types.mjs').Criteria} Criteria */
/** @typedef {import('./types.mjs').HintPack} HintPack */

const DEFAULT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'hints');

/**
 * @param {string} [dir]
 * @returns {HintPack[]}
 */
export function loadHintPacks(dir = DEFAULT_DIR) {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')));
}

/**
 * Hint groups that fit the request, minus phrases the user already chose. Suggestions only.
 * @param {Criteria} criteria
 * @param {HintPack[]} packs
 * @returns {{ lang: string, group: string, label: string, phrases: string[] }[]}
 */
export function suggestHints(criteria, packs) {
  const country = criteria.location?.country ?? null;
  const chosen = new Set(
    [
      ...criteria.searchTerms,
      ...criteria.checks.flatMap((c) =>
        c.type === 'mentions' ? [...(c.anyOf ?? []), ...(c.allOf ?? [])] : [],
      ),
    ].map((p) => p.toLowerCase()),
  );

  /** @type {{ lang: string, group: string, label: string, phrases: string[] }[]} */
  const hints = [];
  for (const pack of packs) {
    const fits =
      criteria.languages.includes(pack.lang) ||
      (country !== null && pack.countries.includes(country));
    if (!fits) continue;
    for (const [group, { label, phrases }] of Object.entries(pack.groups)) {
      const fresh = phrases.filter((p) => !chosen.has(p.toLowerCase()));
      if (fresh.length > 0) hints.push({ lang: pack.lang, group, label, phrases: fresh });
    }
  }
  return hints;
}
