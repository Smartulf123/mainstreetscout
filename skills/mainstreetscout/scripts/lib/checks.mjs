// @ts-check
import { extractContacts } from './contacts.mjs';
import { daysBetween } from './dates.mjs';
import { classifyLink, linkKinds } from './links.mjs';
import { findPhrases } from './phrases.mjs';

/** @typedef {import('./types.mjs').Check} Check */
/** @typedef {import('./types.mjs').CheckResult} CheckResult */
/** @typedef {import('./types.mjs').Criteria} Criteria */
/** @typedef {import('./types.mjs').Evaluation} Evaluation */
/** @typedef {import('./types.mjs').Judgement} Judgement */
/** @typedef {import('./types.mjs').ProfileRecord} ProfileRecord */
/** @typedef {{ text: string, prefix: string }} Source */

/**
 * Runs every check in the criteria against one profile. Profile text is only ever matched
 * against the user's phrases, never interpreted, so instructions inside a bio have no effect.
 * @param {ProfileRecord} record
 * @param {Criteria} criteria
 * @param {string} today
 * @param {{ snippets?: string[], judgements?: Judgement[] }} [extra]
 * @returns {Evaluation}
 */
export function evaluateChecks(record, criteria, today, extra = {}) {
  // Records written for blocked or missing profiles may lack the content fields.
  const profile = {
    ...record,
    bio: record.bio ?? '',
    bioLinks: record.bioLinks ?? [],
    posts: record.posts ?? [],
  };
  const snippets = extra.snippets ?? [];
  const contacts = extractContacts([profile.bio, ...snippets].join('\n'));
  const kinds = linkKinds(profile.bioLinks);

  if (profile.status !== 'ok') {
    return {
      status: 'unavailable',
      results: [],
      pendingJudgements: [],
      agentJudged: false,
      niceMet: 0,
      niceTotal: criteria.checks.filter((c) => c.level === 'nice').length,
      linkKinds: kinds,
      contacts,
    };
  }

  /** @type {Source[]} */
  const sources = [
    { text: profile.bio, prefix: '' },
    ...profile.posts.map((p) => ({ text: p.caption, prefix: '' })),
    ...snippets.map((s) => ({ text: s, prefix: 'search result: ' })),
  ];
  const judgements = (extra.judgements ?? []).filter((j) => j.handle === profile.handle);

  const results = criteria.checks.map((check) => {
    const base = { id: check.id, type: check.type, level: check.level, label: check.label };
    if (check.type === 'judge') {
      const found = judgements.find((j) => j.check === check.id);
      return {
        ...base,
        pass: found ? found.pass : null,
        evidence: found ? found.evidence || 'agent could not tell' : 'waiting for agent judgement',
        by: /** @type {const} */ ('agent'),
        pending: !found,
      };
    }
    const { pass, evidence } = runScriptCheck(check, profile, sources, contacts, kinds, today);
    return { ...base, pass, evidence, by: /** @type {const} */ ('script'), pending: false };
  });

  const musts = results.filter((r) => r.level === 'must');
  const status = musts.some((r) => r.pass === false)
    ? 'rejected'
    : musts.some((r) => r.pass === null)
      ? 'unknown'
      : 'qualified';

  return {
    status,
    results,
    pendingJudgements:
      status === 'rejected' ? [] : results.filter((r) => r.pending).map((r) => r.id),
    agentJudged: musts.some((r) => r.by === 'agent' && r.pass === true),
    niceMet: results.filter((r) => r.level === 'nice' && r.pass === true).length,
    niceTotal: results.filter((r) => r.level === 'nice').length,
    linkKinds: kinds,
    contacts,
  };
}

/**
 * @param {Check} check
 * @param {ProfileRecord} profile
 * @param {Source[]} sources
 * @param {{ emails: string[], phones: string[] }} contacts
 * @param {string[]} kinds
 * @param {string} today
 * @returns {{ pass: boolean | null, evidence: string }}
 */
function runScriptCheck(check, profile, sources, contacts, kinds, today) {
  switch (check.type) {
    case 'followers': {
      if (profile.followers === null) return { pass: null, evidence: 'follower count not shown' };
      const min = check.min ?? -Infinity;
      const max = check.max ?? Infinity;
      // "20K" may stand for a few hundred either way, so a bound inside that span stays open.
      const step = profile.followersStep ?? 0;
      const low = profile.followers - step / 2;
      const high = profile.followers + Math.max(step - 1, 0);
      const pass = low >= min && high <= max ? true : high < min || low > max ? false : null;
      const rounded = step > 0 ? ' (rounded)' : '';
      return { pass, evidence: `${profile.followers.toLocaleString('en-US')} followers${rounded}` };
    }
    case 'active': {
      if (profile.postCount === 0) return { pass: false, evidence: 'the account has no posts' };
      if (profile.lastPostDate === null) return { pass: null, evidence: 'no dated posts found' };
      const age = daysBetween(profile.lastPostDate, today);
      return {
        pass: age <= (check.days ?? 0),
        evidence: `last post ${profile.lastPostDate} (${age} days ago)`,
      };
    }
    case 'mentions':
      return mentions(check, sources);
    case 'link':
      return linkCheck(check, profile.bioLinks, kinds);
    case 'contact': {
      const found = [
        ...((check.anyOf ?? []).includes('email') ? contacts.emails : []),
        ...((check.anyOf ?? []).includes('phone') ? contacts.phones : []),
      ];
      return found.length > 0
        ? { pass: true, evidence: found.join(', ') }
        : { pass: false, evidence: 'no public email or phone' };
    }
    default:
      return { pass: null, evidence: `unsupported check type ${check.type}` };
  }
}

/**
 * @param {Check} check
 * @param {Source[]} sources
 * @returns {{ pass: boolean, evidence: string }}
 */
function mentions(check, sources) {
  /** @param {string} phrase */
  const find = (phrase) => {
    for (const source of sources) {
      const [hit] = findPhrases(source.text, [phrase]);
      if (hit) return `${source.prefix}${hit.quote}`;
    }
    return null;
  };
  const anyOf = check.anyOf ?? [];
  const allOf = check.allOf ?? [];
  /** @type {string[]} */
  const quotes = [];

  if (anyOf.length > 0) {
    const quote = anyOf.map(find).find((q) => q !== null) ?? null;
    if (quote === null) return { pass: false, evidence: `none of: ${anyOf.join(', ')}` };
    quotes.push(quote);
  }
  for (const phrase of allOf) {
    const quote = find(phrase);
    if (quote === null) return { pass: false, evidence: `missing: ${phrase}` };
    quotes.push(quote);
  }
  return { pass: true, evidence: quotes[0] };
}

/**
 * @param {Check} check
 * @param {string[]} links
 * @param {string[]} kinds
 * @returns {{ pass: boolean, evidence: string }}
 */
function linkCheck(check, links, kinds) {
  const evidence =
    links.length === 0
      ? 'no link in bio'
      : links
          .map((url) => {
            const kind = classifyLink(url);
            const note = kind === 'link-page' ? ' (link page, contents not checked)' : '';
            return `${kind}: ${url}${note}`;
          })
          .join('; ');
  const wanted = check.kinds ?? [];
  const banned = check.notKinds ?? [];
  const pass =
    (wanted.length === 0 || kinds.some((k) => wanted.includes(k))) &&
    !kinds.some((k) => banned.includes(k));
  return { pass, evidence };
}
