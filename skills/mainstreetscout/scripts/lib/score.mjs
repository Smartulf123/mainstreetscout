// @ts-check
import { daysBetween } from './dates.mjs';

/** @typedef {import('./types.mjs').Evaluation} Evaluation */

// Generic points only: nothing here knows about industries, payments or bookings.
const RECENCY_MAX = 25;
const REACH_MAX = 15;
const NICE_MAX = 35;
const VISUAL_MAX = 25;

/** @param {number | null} days */
function recencyPoints(days) {
  if (days === null) return 0;
  if (days <= 30) return 25;
  if (days <= 60) return 18;
  if (days <= 90) return 10;
  return 0;
}

/**
 * @param {{ lastPostDate: string | null, reach: boolean | null, niceMet: number,
 *   niceTotal: number, visualScore: number | null }} input
 * @param {string} today
 * @returns {number} 0 to 100
 */
export function scoreLead(input, today) {
  const days = input.lastPostDate === null ? null : daysBetween(input.lastPostDate, today);
  const reach = input.reach === true ? REACH_MAX : input.reach === null ? REACH_MAX / 2 : 0;
  const visual =
    input.visualScore === null ? VISUAL_MAX / 2 : (input.visualScore - 1) * (VISUAL_MAX / 4);
  let earned = recencyPoints(days) + reach + visual;
  let possible = RECENCY_MAX + REACH_MAX + VISUAL_MAX;
  if (input.niceTotal > 0) {
    earned += (NICE_MAX * input.niceMet) / input.niceTotal;
    possible += NICE_MAX;
  }
  return Math.round((100 * earned) / possible);
}

/**
 * @param {Pick<Evaluation, 'results'>} evaluation
 * @param {number | null} followers
 * @returns {boolean | null}
 */
export function reachFor(evaluation, followers) {
  const check = evaluation.results.find((r) => r.type === 'followers');
  if (check) return check.pass;
  return followers === null ? null : true;
}

/**
 * @param {{ handle: string, score: number, lastPostDate: string | null }} a
 * @param {{ handle: string, score: number, lastPostDate: string | null }} b
 */
export function compareLeads(a, b) {
  if (a.score !== b.score) return b.score - a.score;
  const aDate = a.lastPostDate ?? '';
  const bDate = b.lastPostDate ?? '';
  if (aDate !== bDate) return aDate < bDate ? 1 : -1;
  return a.handle.localeCompare(b.handle);
}
