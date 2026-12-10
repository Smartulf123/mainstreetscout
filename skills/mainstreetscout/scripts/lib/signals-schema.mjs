// @ts-check
// Validation for the optional "signals" field. No imports, so criteria.mjs stays usable anywhere,
// including the browser.

/** @typedef {import('./types.mjs').Signals} Signals */

export const SIGNAL_KEYS = ['reels', 'cadence', 'ratings', 'contentGap'];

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
