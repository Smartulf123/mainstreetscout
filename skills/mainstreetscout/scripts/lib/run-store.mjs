// @ts-check
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { evaluateChecks } from './checks.mjs';
import { parseCsv } from './csv.mjs';
import { normalizeInstagramUrl } from './instagram-url.mjs';
import { readMemory } from './memory.mjs';

/** @typedef {import('./types.mjs').Criteria} Criteria */
/** @typedef {import('./types.mjs').Evaluation} Evaluation */
/** @typedef {import('./types.mjs').Judgement} Judgement */
/** @typedef {import('./types.mjs').ProfileRecord} ProfileRecord */
/** @typedef {{ handle: string, url: string, query: string, snippet?: string }} CandidateHit */

const DEFAULT_MAX_VISITS = 60;

/**
 * The user can lower the visit cap, never raise it.
 * @param {Criteria} criteria
 * @param {number} [ceiling]
 */
export function visitCap(criteria, ceiling = DEFAULT_MAX_VISITS) {
  return Math.min(criteria.maxVisits ?? ceiling, ceiling);
}

/**
 * @param {string} baseDir
 * @param {string} slug
 * @param {string} today
 */
export function createRun(baseDir, slug, today) {
  const name = `${today}-${slug}`;
  let dir = path.join(baseDir, name);
  for (let n = 2; existsSync(dir); n++) dir = path.join(baseDir, `${name}-${n}`);
  mkdirSync(path.join(dir, 'raw'), { recursive: true });
  return dir;
}

/**
 * @param {string} file
 * @param {object} record
 */
export function appendJsonl(file, record) {
  appendFileSync(file, `${JSON.stringify(record)}\n`);
}

/**
 * @param {string} file
 * @returns {any[]}
 */
export function readJsonl(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line));
}

/** @param {string} runDir */
const files = (runDir) => ({
  candidates: path.join(runDir, 'candidates.jsonl'),
  profiles: path.join(runDir, 'profiles.jsonl'),
  judgements: path.join(runDir, 'judgements.jsonl'),
});

/**
 * @param {Criteria} criteria
 * @param {string} runDir
 * @returns {Set<string>}
 */
export function loadExcludedHandles(criteria, runDir) {
  const handles = new Set(criteria.exclude.handles);
  const csvPath = criteria.exclude.crmCsv;
  if (csvPath) {
    const resolved = path.isAbsolute(csvPath) ? csvPath : path.join(path.dirname(runDir), csvPath);
    const [header = [], ...rows] = parseCsv(readFileSync(resolved, 'utf8'));
    // CRM exports often hold bare handles, so trust bare values only in an Instagram or handle column.
    const handleColumns = header
      .map((name, i) => (/instagram|handle|\big\b/i.test(name) ? i : -1))
      .filter((i) => i >= 0);
    for (const row of [header, ...rows]) {
      row.forEach((cell, i) => {
        const value = cell.trim();
        const handle = normalizeInstagramUrl(value).handle;
        if (handle) handles.add(handle);
        else if (value.startsWith('@')) handles.add(value.slice(1).toLowerCase());
        else if (row !== header && handleColumns.includes(i) && /^[a-z0-9._]{1,30}$/i.test(value)) {
          handles.add(value.toLowerCase());
        }
      });
    }
  }
  return handles;
}

/**
 * @param {string} runDir
 * @param {Criteria} criteria
 * @param {{ url: string, query: string, snippet?: string }} input
 * @returns {{ added: boolean, handle: string | null,
 *   reason?: 'duplicate' | 'excluded' | 'remembered' | 'needs-handle' | 'not-instagram' }}
 */
export function addCandidate(runDir, criteria, input) {
  const parsed = normalizeInstagramUrl(input.url);
  if (parsed.kind === 'other') return { added: false, handle: null, reason: 'not-instagram' };
  if (parsed.handle === null) return { added: false, handle: null, reason: 'needs-handle' };
  const handle = parsed.handle;
  if (loadExcludedHandles(criteria, runDir).has(handle)) {
    return { added: false, handle, reason: 'excluded' };
  }
  if (criteria.remember && readMemory(path.dirname(runDir)).has(handle)) {
    return { added: false, handle, reason: 'remembered' };
  }

  /** @type {CandidateHit[]} */
  const hits = readJsonl(files(runDir).candidates);
  const known = hits.filter((h) => h.handle === handle);
  const snippet = input.snippet?.trim() || undefined;
  /** @type {CandidateHit} */
  const hit = {
    handle,
    url: `https://www.instagram.com/${handle}/`,
    query: input.query,
    ...(snippet ? { snippet } : {}),
  };

  if (known.length > 0) {
    // A repeat hit is still worth keeping when its search result text is new.
    if (snippet && !known.some((h) => h.snippet === snippet)) {
      appendJsonl(files(runDir).candidates, hit);
    }
    return { added: false, handle, reason: 'duplicate' };
  }
  appendJsonl(files(runDir).candidates, hit);
  return { added: true, handle };
}

/**
 * @param {string} runDir
 * @param {string} handle
 * @returns {string[]}
 */
export function candidateSnippets(runDir, handle) {
  /** @type {CandidateHit[]} */
  const hits = readJsonl(files(runDir).candidates);
  return [
    ...new Set(
      hits
        .filter((h) => h.handle === handle && h.snippet)
        .map((h) => /** @type {string} */ (h.snippet)),
    ),
  ];
}

/**
 * @param {string} runDir
 * @param {Judgement} judgement
 */
export function recordJudgement(runDir, judgement) {
  appendJsonl(files(runDir).judgements, judgement);
}

/**
 * @param {string} runDir
 * @param {string} handle
 * @returns {Judgement[]}
 */
export function judgementsFor(runDir, handle) {
  /** @type {Map<string, Judgement>} */
  const latest = new Map();
  for (const j of /** @type {Judgement[]} */ (readJsonl(files(runDir).judgements))) {
    if (j.handle === handle) latest.set(j.check, j);
  }
  return [...latest.values()];
}

/**
 * @param {string} runDir
 * @param {Criteria} criteria
 * @param {string} today
 * @returns {{ handle: string, profile: ProfileRecord, evaluation: Evaluation }[]}
 */
export function evaluateRun(runDir, criteria, today) {
  /** @type {Map<string, ProfileRecord>} */
  const newest = new Map();
  for (const p of /** @type {ProfileRecord[]} */ (readJsonl(files(runDir).profiles))) {
    newest.set(p.handle, p);
  }
  return [...newest.values()].map((profile) => ({
    handle: profile.handle,
    profile,
    evaluation: evaluateChecks(profile, criteria, today, {
      snippets: candidateSnippets(runDir, profile.handle),
      judgements: judgementsFor(runDir, profile.handle),
    }),
  }));
}

/**
 * @param {string} runDir
 * @param {Criteria} criteria
 * @param {string} today
 * @param {{ maxVisits?: number, random?: () => number }} [opts]
 * @returns {{ done: false, handle: string, url: string, waitSeconds: number, visitsLeft: number }
 *   | { done: true, reason: 'limit-reached' | 'budget-used' | 'blocked-twice' | 'no-candidates' }}
 */
export function nextCandidate(runDir, criteria, today, opts = {}) {
  const maxVisits = visitCap(criteria, opts.maxVisits);
  const random = opts.random ?? Math.random;
  /** @type {ProfileRecord[]} */
  const visits = readJsonl(files(runDir).profiles);

  const qualified = evaluateRun(runDir, criteria, today).filter(
    (e) => e.evaluation.status === 'qualified',
  ).length;
  if (qualified >= criteria.limit) return { done: true, reason: 'limit-reached' };
  if (visits.length >= maxVisits) return { done: true, reason: 'budget-used' };
  const lastTwo = visits.slice(-2);
  if (lastTwo.length === 2 && lastTwo.every((v) => v.status === 'blocked')) {
    return { done: true, reason: 'blocked-twice' };
  }

  const visited = new Set(visits.map((v) => v.handle));
  /** @type {CandidateHit[]} */
  const hits = readJsonl(files(runDir).candidates);
  const next = hits.find((h) => !visited.has(h.handle));
  if (!next) return { done: true, reason: 'no-candidates' };
  return {
    done: false,
    handle: next.handle,
    url: next.url,
    waitSeconds: 3 + Math.min(3, Math.floor(random() * 4)),
    visitsLeft: maxVisits - visits.length,
  };
}
