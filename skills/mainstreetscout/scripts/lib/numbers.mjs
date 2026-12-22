// @ts-check

/**
 * Reads follower counts as Instagram prints them: "456", "3,397", "15K", "1.2M".
 * @param {string | null | undefined} text
 * @returns {number | null}
 */
export function parseCount(text) {
  if (typeof text !== 'string') return null;
  // \s also covers the non-breaking and narrow no-break spaces some locales use.
  const clean = text.replace(/[\s,]/g, '');
  const match = /^(\d+(?:\.\d+)?)([kKmM])?$/.exec(clean);
  if (!match) return null;
  const value = Number(match[1]);
  const suffix = (match[2] ?? '').toLowerCase();
  const factor = suffix === 'k' ? 1_000 : suffix === 'm' ? 1_000_000 : 1;
  return Math.round(value * factor);
}

/**
 * How coarse a short count is: "20K" moves in steps of 1,000, "2.5k" in steps of 100.
 * @param {string | null | undefined} text
 * @returns {number | null} null when the count was shown in full
 */
export function countStep(text) {
  const match = /^\d+(?:\.(\d+))?([kKmM])$/.exec(text?.replace(/[\s,]/g, '') ?? '');
  if (!match) return null;
  const factor = match[2].toLowerCase() === 'k' ? 1_000 : 1_000_000;
  return factor / 10 ** (match[1]?.length ?? 0);
}
