// @ts-check
// Optional extra signals. Nothing here runs unless criteria.json has a "signals" object,
// and nothing here feeds into the 0 to 100 score.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { daysBetween } from './dates.mjs';
import { readJsonl } from './run-store.mjs';

/** @typedef {import('./types.mjs').Signals} Signals */
/** @typedef {import('./types.mjs').RatingRecord} RatingRecord */

export const SIGNAL_KEYS = ['reels', 'cadence', 'ratings', 'contentGap'];
export const RATING_FIELDS = ['need', 'pay', 'fit', 'gap'];

/**
 * @param {unknown} input
 * @param {string[]} errors
 * @returns {Signals}
 */
export function validateSignals(input, errors) {
  /** @type {Signals} */
  const signals = {};
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    errors.push('signals must be an object such as { "reels": true }');
    return signals;
  }
  for (const [key, value] of Object.entries(input)) {
    if (!SIGNAL_KEYS.includes(key)) {
      errors.push(`signals: unknown signal ${key} (use ${SIGNAL_KEYS.join(', ')})`);
    } else if (typeof value !== 'boolean') {
      errors.push(`signals.${key} must be true or false`);
    } else {
      signals[/** @type {keyof Signals} */ (key)] = value;
    }
  }
  return signals;
}

/**
 * How many of the grid posts (at most 12, pinned ones included) are reels.
 * Reads the raw extraction, because profile records store every post as a /p/ link.
 * @param {{ href?: string }[] | undefined} rawPosts
 * @returns {{ reels: number, total: number } | null}
 */
export function reelCount(rawPosts) {
  if (!Array.isArray(rawPosts) || rawPosts.length === 0) return null;
  const reels = rawPosts.filter((p) => /\/reel\//.test(String(p?.href ?? ''))).length;
  return { reels, total: rawPosts.length };
}

/**
 * Gaps in days between consecutive dated grid posts, newest first.
 * Pinned old posts can add one long gap, which is why the median is the main figure.
 * @param {(string | null)[]} dates
 * @returns {{ medianGapDays: number, longestGapDays: number, datedPosts: number } | null}
 */
export function postingGaps(dates) {
  const sorted = [...new Set(dates.filter((d) => d !== null))].sort();
  if (sorted.length < 2) return null;
  /** @type {number[]} */
  const gaps = [];
  for (let i = 1; i < sorted.length; i++) gaps.push(daysBetween(sorted[i - 1], sorted[i]));
  const ordered = [...gaps].sort((a, b) => a - b);
  const mid = Math.floor(ordered.length / 2);
  const median = ordered.length % 2 === 1 ? ordered[mid] : (ordered[mid - 1] + ordered[mid]) / 2;
  return {
    medianGapDays: Math.round(median * 10) / 10,
    longestGapDays: ordered[ordered.length - 1],
    datedPosts: sorted.length,
  };
}

/**
 * Latest value per field wins, so a lead can be rated in several steps.
 * @param {string} runDir
 * @returns {Map<string, RatingRecord>}
 */
export function loadRatings(runDir) {
  /** @type {Map<string, RatingRecord>} */
  const ratings = new Map();
  for (const r of /** @type {RatingRecord[]} */ (readJsonl(path.join(runDir, 'ratings.jsonl')))) {
    const merged = { ...(ratings.get(r.handle) ?? { handle: r.handle }) };
    for (const field of [...RATING_FIELDS, 'note']) {
      const value = /** @type {Record<string, unknown>} */ (r)[field];
      if (value !== undefined && value !== null && value !== '') {
        /** @type {Record<string, unknown>} */ (merged)[field] = value;
      }
    }
    ratings.set(r.handle, merged);
  }
  return ratings;
}

/**
 * @param {string} runDir
 * @param {string} handle
 * @returns {{ href?: string }[] | undefined}
 */
function rawPostsFor(runDir, handle) {
  const file = path.join(runDir, 'raw', `${handle}.json`);
  if (!existsSync(file)) return undefined;
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    return Array.isArray(raw?.posts) ? raw.posts : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Extra CSV columns, in a fixed order, for the signals that are on. Empty when none are.
 * @param {Signals | undefined} signals
 * @returns {string[]}
 */
export function signalColumns(signals) {
  if (!signals) return [];
  return [
    ...(signals.reels ? ['reels_in_grid'] : []),
    ...(signals.cadence ? ['median_gap_days', 'longest_gap_days'] : []),
    ...(signals.ratings ? ['need', 'pay', 'fit'] : []),
    ...(signals.contentGap ? ['content_gap'] : []),
    ...(signals.ratings || signals.contentGap ? ['rating_note'] : []),
  ];
}

/**
 * @param {Signals} signals
 * @param {string} runDir
 * @param {{ handle: string, posts: { date: string | null }[] }} profile
 * @param {RatingRecord | undefined} rating
 * @returns {Record<string, string | number | null>}
 */
export function signalValues(signals, runDir, profile, rating) {
  /** @type {Record<string, string | number | null>} */
  const values = {};
  if (signals.reels) {
    const count = reelCount(rawPostsFor(runDir, profile.handle));
    values.reels_in_grid = count ? `${count.reels} of ${count.total}` : null;
  }
  if (signals.cadence) {
    const gaps = postingGaps(profile.posts.map((p) => p.date));
    values.median_gap_days = gaps?.medianGapDays ?? null;
    values.longest_gap_days = gaps?.longestGapDays ?? null;
  }
  if (signals.ratings) {
    values.need = rating?.need ?? null;
    values.pay = rating?.pay ?? null;
    values.fit = rating?.fit ?? null;
  }
  if (signals.contentGap) values.content_gap = rating?.gap ?? null;
  if (signals.ratings || signals.contentGap) values.rating_note = rating?.note ?? null;
  return values;
}

/**
 * One line per lead for the optional markdown section.
 * @param {Record<string, string | number | null>} v
 */
export function signalSummary(v) {
  /** @type {string[]} */
  const parts = [];
  if ('reels_in_grid' in v) parts.push(`reels ${v.reels_in_grid ?? '?'}`);
  if ('median_gap_days' in v) {
    parts.push(
      v.median_gap_days === null
        ? 'posting gap ?'
        : `posts every ${v.median_gap_days} days (longest gap ${v.longest_gap_days})`,
    );
  }
  if ('need' in v) parts.push(`need ${v.need ?? '?'} / pay ${v.pay ?? '?'} / fit ${v.fit ?? '?'}`);
  if ('content_gap' in v) parts.push(`content gap ${v.content_gap ?? '?'}`);
  return parts.join(', ');
}
