#!/usr/bin/env node
// @ts-check
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { validateCriteria } from './lib/criteria.mjs';
import { exportRun } from './lib/export.mjs';
import { loadHintPacks, suggestHints } from './lib/hints.mjs';
import { readMemory } from './lib/memory.mjs';
import { buildProfileRecord } from './lib/profile.mjs';
import { buildSearchQueries } from './lib/queries.mjs';
import {
  addCandidate,
  appendJsonl,
  createRun,
  evaluateRun,
  nextCandidate,
  readJsonl,
  recordJudgement,
  visitCap,
} from './lib/run-store.mjs';
import { RATING_FIELDS } from './lib/signals.mjs';

/** @typedef {import('./lib/types.mjs').Criteria} Criteria */

const MAX_VISITS = 60;

class CliError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const USAGE =
  'usage: mss <init|criteria|candidate|candidates|next|profile|judge|visual|rate|export|status> [runDir] [options]';

function localToday() {
  const now = new Date();
  const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** @param {string | undefined} runDir */
function requireRun(runDir) {
  if (!runDir || !existsSync(runDir)) {
    throw new CliError('run-not-found', `run folder not found: ${runDir ?? '(none given)'}`);
  }
  return runDir;
}

/**
 * @param {string} runDir
 * @returns {Criteria}
 */
function loadCriteria(runDir) {
  const file = path.join(runDir, 'criteria.json');
  if (!existsSync(file)) throw new CliError('invalid-criteria', 'criteria.json not found');
  let raw;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new CliError('invalid-criteria', 'criteria.json is not valid JSON');
  }
  const result = validateCriteria(raw);
  if (!result.ok) throw new CliError('invalid-criteria', result.errors.join('; '));
  return result.criteria;
}

/**
 * @param {string} runDir
 * @param {Criteria} criteria
 * @param {string} handle
 * @param {string} today
 */
function evaluationFor(runDir, criteria, handle, today) {
  const entry = evaluateRun(runDir, criteria, today).find((e) => e.handle === handle);
  if (!entry) throw new CliError('unknown-handle', `no profile recorded for ${handle}`);
  return entry.evaluation;
}

/**
 * @param {string[]} argv
 * @returns {Record<string, unknown>}
 */
export function run(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      slug: { type: 'string' },
      base: { type: 'string' },
      url: { type: 'string' },
      query: { type: 'string' },
      snippet: { type: 'string' },
      raw: { type: 'string' },
      file: { type: 'string' },
      handle: { type: 'string' },
      check: { type: 'string' },
      pass: { type: 'string' },
      evidence: { type: 'string' },
      score: { type: 'string' },
      note: { type: 'string' },
      today: { type: 'string' },
      need: { type: 'string' },
      pay: { type: 'string' },
      fit: { type: 'string' },
      gap: { type: 'string' },
    },
  });
  const [command, runArg] = positionals;
  const today = values.today ?? localToday();

  switch (command) {
    case 'init': {
      if (!values.slug) throw new CliError('usage', 'init needs --slug');
      return { runDir: createRun(values.base ?? 'mainstreetscout-runs', values.slug, today) };
    }
    case 'criteria': {
      const runDir = requireRun(runArg);
      const criteria = loadCriteria(runDir);
      writeFileSync(path.join(runDir, 'criteria.json'), `${JSON.stringify(criteria, null, 2)}\n`);
      return {
        criteria,
        queries: buildSearchQueries(criteria),
        hints: suggestHints(criteria, loadHintPacks()),
        memory: {
          on: criteria.remember,
          remembered: readMemory(path.dirname(runDir)).size,
        },
      };
    }
    case 'candidate': {
      const runDir = requireRun(runArg);
      if (!values.url) throw new CliError('usage', 'candidate needs --url');
      return addCandidate(runDir, loadCriteria(runDir), {
        url: values.url,
        query: values.query ?? '',
        snippet: values.snippet,
      });
    }
    case 'candidates': {
      const runDir = requireRun(runArg);
      const criteria = loadCriteria(runDir);
      /** @type {unknown} */
      let hits;
      try {
        hits = JSON.parse(readFileSync(values.file ?? '', 'utf8'));
      } catch {
        hits = null;
      }
      if (!Array.isArray(hits)) {
        throw new CliError('invalid-candidates', 'candidates needs --file with a JSON list');
      }
      /** @type {string[]} */
      const added = [];
      /** @type {{ url: string, reason: string }[]} */
      const skipped = [];
      for (const hit of hits) {
        const url = String(hit?.url ?? '');
        const result = addCandidate(runDir, criteria, {
          url,
          query: String(hit?.query ?? ''),
          snippet: typeof hit?.snippet === 'string' ? hit.snippet : undefined,
        });
        if (result.added && result.handle) added.push(result.handle);
        else skipped.push({ url, reason: result.reason ?? 'not-instagram' });
      }
      return { added, skipped };
    }
    case 'next': {
      const runDir = requireRun(runArg);
      return nextCandidate(runDir, loadCriteria(runDir), today, { maxVisits: MAX_VISITS });
    }
    case 'profile': {
      const runDir = requireRun(runArg);
      const criteria = loadCriteria(runDir);
      let raw;
      try {
        raw = JSON.parse(readFileSync(values.raw ?? '', 'utf8'));
      } catch {
        throw new CliError(
          'invalid-raw',
          `could not read raw extraction: ${values.raw ?? '(none)'}`,
        );
      }
      const record = buildProfileRecord(raw, new Date().toISOString());
      appendJsonl(path.join(runDir, 'profiles.jsonl'), record);
      const evaluation = evaluationFor(runDir, criteria, record.handle, today);
      return {
        handle: record.handle,
        profile: {
          bio: record.bio,
          bioLinks: record.bioLinks,
          followers: record.followers,
          lastPostDate: record.lastPostDate,
        },
        status: evaluation.status,
        results: evaluation.results,
        pendingJudgements: evaluation.pendingJudgements,
      };
    }
    case 'judge': {
      const runDir = requireRun(runArg);
      const criteria = loadCriteria(runDir);
      const check = criteria.checks.find((c) => c.id === values.check);
      if (!check) throw new CliError('unknown-check', `no check with id ${values.check}`);
      if (check.type !== 'judge') {
        throw new CliError(
          'not-a-judge-check',
          `${check.id} is checked by the scripts, not judged`,
        );
      }
      const passMap = { true: true, false: false, unknown: null };
      if (!values.pass || !(values.pass in passMap)) {
        throw new CliError('invalid-pass', 'pass must be true, false or unknown');
      }
      const pass = passMap[/** @type {'true' | 'false' | 'unknown'} */ (values.pass)];
      const evidence = values.evidence?.trim() ?? '';
      if (pass !== null && evidence === '') {
        throw new CliError(
          'evidence-required',
          'a judged check needs evidence: quote the profile or describe what you saw',
        );
      }
      const handle = values.handle ?? '';
      recordJudgement(runDir, { handle, check: check.id, pass, evidence });
      const evaluation = evaluationFor(runDir, criteria, handle, today);
      return { handle, status: evaluation.status, pendingJudgements: evaluation.pendingJudgements };
    }
    case 'visual': {
      const runDir = requireRun(runArg);
      const score = Number(values.score);
      if (!Number.isInteger(score) || score < 1 || score > 5) {
        throw new CliError('invalid-score', 'score must be a whole number from 1 to 5');
      }
      appendJsonl(path.join(runDir, 'visual.jsonl'), {
        handle: values.handle ?? '',
        score,
        note: values.note ?? '',
      });
      return {};
    }
    case 'rate': {
      // Optional: only shown in the export when criteria.json turns on signals.ratings or
      // signals.contentGap. Never changes the 0 to 100 score.
      const runDir = requireRun(runArg);
      const handle = (values.handle ?? '').trim().replace(/^@/, '').toLowerCase();
      if (handle === '') throw new CliError('usage', 'rate needs --handle');
      const known = readJsonl(path.join(runDir, 'profiles.jsonl')).some((p) => p.handle === handle);
      if (!known) throw new CliError('unknown-handle', `no profile recorded for ${handle}`);
      /** @type {Record<string, string | number>} */
      const record = { handle };
      for (const field of RATING_FIELDS) {
        const given = values[/** @type {'need' | 'pay' | 'fit' | 'gap'} */ (field)];
        if (given === undefined) continue;
        const n = Number(given);
        if (!Number.isInteger(n) || n < 1 || n > 5) {
          throw new CliError('invalid-score', `${field} must be a whole number from 1 to 5`);
        }
        record[field] = n;
      }
      if (Object.keys(record).length === 1) {
        throw new CliError('usage', 'rate needs at least one of --need, --pay, --fit, --gap');
      }
      const note = values.note?.trim() ?? '';
      if (note === '') {
        throw new CliError('evidence-required', 'a rating needs --note with the reason');
      }
      record.note = note;
      appendJsonl(path.join(runDir, 'ratings.jsonl'), record);
      return {};
    }
    case 'export': {
      const runDir = requireRun(runArg);
      return exportRun(runDir, loadCriteria(runDir), today);
    }
    case 'status': {
      const runDir = requireRun(runArg);
      const criteria = loadCriteria(runDir);
      const evaluated = evaluateRun(runDir, criteria, today);
      /** @type {Record<string, number>} */
      const counts = { qualified: 0, unknown: 0, rejected: 0, unavailable: 0 };
      for (const e of evaluated) counts[e.evaluation.status]++;
      const visits = readJsonl(path.join(runDir, 'profiles.jsonl'));
      const visited = new Set(visits.map((v) => v.handle));
      const waiting = new Set(
        readJsonl(path.join(runDir, 'candidates.jsonl'))
          .map((c) => c.handle)
          .filter((h) => !visited.has(h)),
      ).size;
      return {
        counts,
        visitsLeft: Math.max(0, visitCap(criteria, MAX_VISITS) - visits.length),
        waiting,
        pending: evaluated
          .filter((e) => e.evaluation.pendingJudgements.length > 0)
          .map((e) => e.handle),
      };
    }
    default:
      throw new CliError('usage', USAGE);
  }
}

function main() {
  try {
    process.stdout.write(`${JSON.stringify({ ok: true, ...run(process.argv.slice(2)) })}\n`);
  } catch (error) {
    const code = error instanceof CliError ? error.code : 'usage';
    const message = error instanceof Error ? error.message : String(error);
    process.stdout.write(`${JSON.stringify({ ok: false, error: { code, message } })}\n`);
    process.exitCode = 1;
  }
}

main();
