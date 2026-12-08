// @ts-check

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];
const ALT_DATE = /\bon ([A-Za-z]+) (\d{1,2}), (\d{4})/;

/**
 * Reads "on October 02, 2026" from a grid image alt text (Instagram serves English logged out).
 * @param {string} alt
 * @returns {string | null}
 */
export function parseAltDate(alt) {
  const match = ALT_DATE.exec(alt ?? '');
  if (!match) return null;
  const month = MONTHS.indexOf(match[1].toLowerCase());
  if (month === -1) return null;
  return `${match[3]}-${String(month + 1).padStart(2, '0')}-${match[2].padStart(2, '0')}`;
}

/**
 * Whole days from one ISO date to another, counted at UTC midnight so time zones never shift it.
 * @param {string} fromIso
 * @param {string} toIso
 */
export function daysBetween(fromIso, toIso) {
  const day = 24 * 60 * 60 * 1000;
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / day);
}
