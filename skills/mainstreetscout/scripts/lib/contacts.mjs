// @ts-check

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Digits joined by spaces, dots or dashes; separators are stripped before the length check.
const PHONE = /\+?\d[\d\s.-]{6,}\d/g;

/**
 * @param {string} text
 * @returns {{ emails: string[], phones: string[] }}
 */
export function extractContacts(text) {
  const source = text ?? '';
  const emails = unique((source.match(EMAIL) ?? []).map((e) => e.replace(/\.$/, '')));
  const withoutEmails = source.replace(EMAIL, ' ');
  const phones = unique(
    [...withoutEmails.matchAll(PHONE)]
      .filter((m) => !looksLikeNonPhone(m[0], withoutEmails.slice(0, m.index)))
      .map((m) => m[0].replace(/[\s.-]/g, ''))
      .filter((p) => {
        const digits = p.replace('+', '').length;
        return digits >= 8 && digits <= 15;
      }),
  );
  return { emails, phones };
}

// Opening hours, dates, year and price ranges, and organisation numbers have phone-like digits.
const NOT_PHONE = [
  /^\d{1,2}[.:]\d{2}\s*-\s*\d{1,2}[.:]\d{2}$/,
  /^\d{4}-\d{2}-\d{2}$/,
  /^\d{4}\s*-\s*\d{4}$/,
  /\d\s+-\s+\d/,
];
const ORG_NUMBER_BEFORE = /org\.?\s*n(?:r|o|umber)\.?\s*:?\s*$/i;

/**
 * @param {string} match
 * @param {string} before
 */
function looksLikeNonPhone(match, before) {
  return NOT_PHONE.some((re) => re.test(match.trim())) || ORG_NUMBER_BEFORE.test(before);
}

/** @param {string[]} values */
function unique(values) {
  return [...new Set(values)];
}
