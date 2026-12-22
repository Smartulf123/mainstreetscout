// @ts-check
import { normalizeInstagramUrl } from './instagram-url.mjs';
import { LINK_KINDS } from './links.mjs';
import { validateSignals } from './signals-schema.mjs';

/** @typedef {import('./types.mjs').Criteria} Criteria */
/** @typedef {import('./types.mjs').Check} Check */

export const CHECK_TYPES = ['followers', 'active', 'mentions', 'link', 'contact', 'judge'];
const CONTACT_KINDS = ['email', 'phone'];

/** @param {unknown} value */
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
/** @param {unknown} value */
const nonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';
/** @param {unknown} value */
const stringList = (value) =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];

/**
 * @param {unknown} input
 * @returns {{ ok: true, criteria: Criteria } | { ok: false, errors: string[] }}
 */
export function validateCriteria(input) {
  /** @type {string[]} */
  const errors = [];
  const raw = /** @type {Record<string, any>} */ (isObject(input) ? input : {});

  if (raw.version !== 2) errors.push('version must be 2');
  if (!nonEmptyString(raw.subject)) errors.push('subject is required');

  let location = null;
  if (raw.location !== undefined && raw.location !== null) {
    if (!isObject(raw.location) || !nonEmptyString(raw.location.text)) {
      errors.push('location.text is required when location is set');
    } else {
      const country = raw.location.country ?? null;
      if (country !== null && !/^[A-Z]{2}$/.test(country)) {
        errors.push('location.country must be a two-letter code');
      }
      location = { text: raw.location.text.trim(), country };
    }
  }

  const languages = raw.languages === undefined ? ['en'] : stringList(raw.languages);
  for (const lang of languages) {
    if (!/^[a-z]{2,3}$/.test(lang)) errors.push(`languages: invalid code ${lang}`);
  }

  const checks = Array.isArray(raw.checks) ? raw.checks : [];
  const seen = new Set();
  for (const check of checks) checkErrors(check, seen, errors);

  const limit = raw.limit === undefined ? 25 : raw.limit;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    errors.push('limit must be between 1 and 100');
  }

  const maxVisits = raw.maxVisits;
  if (
    maxVisits !== undefined &&
    (!Number.isInteger(maxVisits) || maxVisits < 1 || maxVisits > 60)
  ) {
    errors.push('maxVisits must be between 1 and 60');
  }

  const remember = raw.remember === undefined ? false : raw.remember;
  if (typeof remember !== 'boolean') errors.push('remember must be true or false');

  // Optional and off by default: without "signals" the criteria and the output stay as before.
  const signals = raw.signals === undefined ? undefined : validateSignals(raw.signals, errors);

  if (errors.length > 0) return { ok: false, errors };

  const exclude = isObject(raw.exclude) ? raw.exclude : {};
  const handles = [
    ...new Set(
      stringList(exclude.handles).map(
        (h) => normalizeInstagramUrl(h.trim()).handle ?? h.trim().replace(/^@/, '').toLowerCase(),
      ),
    ),
  ];

  return {
    ok: true,
    criteria: {
      version: 2,
      ...(nonEmptyString(raw.request) ? { request: raw.request } : {}),
      subject: raw.subject.trim(),
      location,
      languages,
      searchTerms: stringList(raw.searchTerms),
      checks: /** @type {Check[]} */ (checks),
      exclude: { handles, crmCsv: nonEmptyString(exclude.crmCsv) ? exclude.crmCsv : null },
      limit,
      ...(maxVisits === undefined ? {} : { maxVisits }),
      remember: remember === true,
      ...(signals === undefined ? {} : { signals }),
    },
  };
}

/**
 * @param {any} check
 * @param {Set<string>} seen
 * @param {string[]} errors
 */
function checkErrors(check, seen, errors) {
  if (!isObject(check)) {
    errors.push('checks: every check must be an object');
    return;
  }
  const id = check.id;
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(id)) {
    errors.push(`checks: invalid id ${id}`);
    return;
  }
  if (seen.has(id)) errors.push(`checks: duplicate id ${id}`);
  seen.add(id);

  const at = `checks.${id}`;
  if (!CHECK_TYPES.includes(check.type)) errors.push(`${at}: unknown type ${check.type}`);
  if (check.level !== 'must' && check.level !== 'nice') {
    errors.push(`${at}: level must be must or nice`);
  }
  if (!nonEmptyString(check.label)) errors.push(`${at}: label is required`);

  switch (check.type) {
    case 'followers': {
      const min = check.min ?? null;
      const max = check.max ?? null;
      if (min === null && max === null) errors.push(`${at}: followers needs min or max`);
      if (min !== null && max !== null && min > max) {
        errors.push(`${at}: min must not exceed max`);
      }
      break;
    }
    case 'active':
      if (!Number.isInteger(check.days) || check.days < 1) {
        errors.push(`${at}: days must be a positive whole number`);
      }
      break;
    case 'mentions':
      if (stringList(check.anyOf).length === 0 && stringList(check.allOf).length === 0) {
        errors.push(`${at}: mentions needs anyOf or allOf`);
      }
      break;
    case 'link': {
      const kinds = [...stringList(check.kinds), ...stringList(check.notKinds)];
      if (kinds.length === 0) errors.push(`${at}: link needs kinds or notKinds`);
      for (const kind of kinds) {
        if (!LINK_KINDS.includes(kind)) errors.push(`${at}: unknown link kind ${kind}`);
      }
      break;
    }
    case 'contact': {
      const kinds = stringList(check.anyOf);
      if (kinds.length === 0 || kinds.some((k) => !CONTACT_KINDS.includes(k))) {
        errors.push(`${at}: contact anyOf must use email or phone`);
      }
      break;
    }
    case 'judge':
      if (!nonEmptyString(check.question)) errors.push(`${at}: judge needs a question`);
      break;
  }
}
