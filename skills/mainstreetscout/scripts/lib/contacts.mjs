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
  const phones = unique(
    (source.replace(EMAIL, ' ').match(PHONE) ?? [])
      .map((p) => p.replace(/[\s.-]/g, ''))
      .filter((p) => {
        const digits = p.replace('+', '').length;
        return digits >= 8 && digits <= 15;
      }),
  );
  return { emails, phones };
}

/** @param {string[]} values */
function unique(values) {
  return [...new Set(values)];
}
