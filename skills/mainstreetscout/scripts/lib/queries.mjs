// @ts-check

/** @typedef {import('./types.mjs').Criteria} Criteria */

const MAX_QUERIES = 8;

/**
 * @param {Criteria} criteria
 * @returns {string[]}
 */
export function buildSearchQueries(criteria) {
  const terms = (criteria.searchTerms.length > 0 ? criteria.searchTerms : [criteria.subject]).slice(
    0,
    4,
  );
  const place = criteria.location?.text ?? '';
  const phrases = criteria.checks
    .filter((c) => c.type === 'mentions')
    .flatMap((c) => [...(c.anyOf ?? []), ...(c.allOf ?? [])])
    .slice(0, 2);

  /** @param {string[]} parts */
  const query = (...parts) =>
    ['site:instagram.com', ...parts].join(' ').replace(/\s+/g, ' ').trim();

  const queries = terms.map((term) => query(term, place));
  for (const term of terms.slice(0, 2)) {
    for (const phrase of phrases) queries.push(query(term, place, `"${phrase}"`));
  }
  return [...new Set(queries)].slice(0, MAX_QUERIES);
}
