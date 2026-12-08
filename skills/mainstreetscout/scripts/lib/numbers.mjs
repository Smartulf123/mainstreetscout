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
