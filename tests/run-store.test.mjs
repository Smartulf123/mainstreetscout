// @ts-check
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, expect, it } from 'vitest';
import { validateCriteria } from '../skills/mainstreetscout/scripts/lib/criteria.mjs';
import { rememberLeads } from '../skills/mainstreetscout/scripts/lib/memory.mjs';
import {
  addCandidate,
  appendJsonl,
  candidateSnippets,
  createRun,
  judgementsFor,
  loadExcludedHandles,
  nextCandidate,
  recordJudgement,
} from '../skills/mainstreetscout/scripts/lib/run-store.mjs';

/** @param {object} input */
const criteria = (input) => {
  const r = validateCriteria({ version: 2, subject: 'test', ...input });
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.criteria;
};

/** @type {string} */
let tmp;
/** @type {string} */
let run;
const crit = criteria({});

beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), 'mss-'));
  run = createRun(tmp, 'pottery-oslo', '2026-12-08');
});

it('creates a dated run folder and avoids clashes', () => {
  const b = createRun(tmp, 'pottery-oslo', '2026-12-08');
  expect(path.basename(run)).toBe('2026-12-08-pottery-oslo');
  expect(path.basename(b)).toBe('2026-12-08-pottery-oslo-2');
  expect(existsSync(path.join(run, 'raw'))).toBe(true);
});

it('adds each handle once, whatever URL form it arrives in', () => {
  expect(
    addCandidate(run, crit, { url: 'https://www.instagram.com/Studio_A/', query: 'q' }).added,
  ).toBe(true);
  expect(
    addCandidate(run, crit, { url: 'https://m.instagram.com/studio_a/reels/', query: 'q' }),
  ).toEqual({ added: false, handle: 'studio_a', reason: 'duplicate' });
});

it('keeps snippets from duplicate hits', () => {
  addCandidate(run, crit, {
    url: 'https://www.instagram.com/studio_b/',
    query: 'q1',
    snippet: 'Kurs hver lørdag',
  });
  addCandidate(run, crit, {
    url: 'https://www.instagram.com/studio_b/?hl=no',
    query: 'q2',
    snippet: 'Påmelding på Vipps',
  });
  addCandidate(run, crit, {
    url: 'https://www.instagram.com/studio_b/',
    query: 'q3',
    snippet: 'Kurs hver lørdag',
  });
  expect(candidateSnippets(run, 'studio_b')).toEqual(['Kurs hver lørdag', 'Påmelding på Vipps']);
});

it('flags post URLs without a handle and non-Instagram URLs', () => {
  expect(
    addCandidate(run, crit, { url: 'https://www.instagram.com/p/AbC/', query: 'q' }).reason,
  ).toBe('needs-handle');
  expect(addCandidate(run, crit, { url: 'https://example.com/a', query: 'q' }).reason).toBe(
    'not-instagram',
  );
});

it('skips handles from the exclusion list and the CRM export', () => {
  writeFileSync(
    path.join(tmp, 'export.csv'),
    'Name,Instagram\nKnown,https://instagram.com/known_studio\nOther,@other_known\n',
  );
  const c = criteria({ exclude: { handles: ['@listed'], crmCsv: 'export.csv' } });
  expect([...loadExcludedHandles(c, run)].sort()).toEqual([
    'known_studio',
    'listed',
    'other_known',
  ]);
  expect(
    addCandidate(run, c, { url: 'https://instagram.com/known_studio', query: 'q' }).reason,
  ).toBe('excluded');
});

it('keeps the last judgement per check', () => {
  recordJudgement(run, { handle: 'studio_a', check: 'j', pass: null, evidence: '' });
  recordJudgement(run, {
    handle: 'studio_a',
    check: 'j',
    pass: true,
    evidence: 'class poster dated 12 Dec',
  });
  expect(judgementsFor(run, 'studio_a')).toEqual([
    { handle: 'studio_a', check: 'j', pass: true, evidence: 'class poster dated 12 Dec' },
  ]);
});

it('hands out the oldest unvisited candidate', () => {
  addCandidate(run, crit, { url: 'https://www.instagram.com/first/', query: 'q' });
  addCandidate(run, crit, { url: 'https://www.instagram.com/second/', query: 'q' });
  appendJsonl(path.join(run, 'profiles.jsonl'), { handle: 'first', status: 'unavailable' });
  expect(nextCandidate(run, crit, '2026-12-08')).toMatchObject({
    done: false,
    handle: 'second',
    url: 'https://www.instagram.com/second/',
    visitsLeft: 59,
  });
});

it('reports no candidates when everything is visited', () => {
  expect(nextCandidate(run, crit, '2026-12-08')).toEqual({ done: true, reason: 'no-candidates' });
});

it('stops after two blocked profiles in a row', () => {
  addCandidate(run, crit, { url: 'https://www.instagram.com/waiting/', query: 'q' });
  appendJsonl(path.join(run, 'profiles.jsonl'), { handle: 'x', status: 'blocked' });
  appendJsonl(path.join(run, 'profiles.jsonl'), { handle: 'y', status: 'blocked' });
  expect(nextCandidate(run, crit, '2026-12-08')).toEqual({ done: true, reason: 'blocked-twice' });
});

it('stops when the visit budget is used', () => {
  addCandidate(run, crit, { url: 'https://www.instagram.com/waiting/', query: 'q' });
  appendJsonl(path.join(run, 'profiles.jsonl'), { handle: 'x', status: 'unavailable' });
  expect(nextCandidate(run, crit, '2026-12-08', { maxVisits: 1 })).toEqual({
    done: true,
    reason: 'budget-used',
  });
});

it('returns a 3 to 6 second wait', () => {
  addCandidate(run, crit, { url: 'https://www.instagram.com/waiting/', query: 'q' });
  expect(nextCandidate(run, crit, '2026-12-08', { random: () => 0 })).toMatchObject({
    waitSeconds: 3,
  });
  expect(nextCandidate(run, crit, '2026-12-08', { random: () => 0.999 })).toMatchObject({
    waitSeconds: 6,
  });
});

it('reads bare handles from an Instagram column and URLs in the exclusion list', () => {
  writeFileSync(
    path.join(tmp, 'bare.csv'),
    'Name,Instagram handle,Notes\nMudder,studiomudder,met 2026\nKiln,@Kiln.Room,\n',
  );
  const c = criteria({
    exclude: { handles: ['https://www.instagram.com/UrlHandle/'], crmCsv: 'bare.csv' },
  });
  const excluded = loadExcludedHandles(c, run);
  expect(excluded.has('studiomudder')).toBe(true);
  expect(excluded.has('kiln.room')).toBe(true);
  expect(excluded.has('urlhandle')).toBe(true);
  expect(excluded.has('mudder')).toBe(false);
  expect(excluded.has('met 2026')).toBe(false);
});

it('skips remembered leads only when memory is on', () => {
  rememberLeads(tmp, 'older-run', ['known_lead'], '2026-12-01');
  const url = 'https://www.instagram.com/known_lead/';
  expect(addCandidate(run, criteria({ remember: true }), { url, query: 'q' })).toEqual({
    added: false,
    handle: 'known_lead',
    reason: 'remembered',
  });
  expect(addCandidate(run, crit, { url, query: 'q' }).added).toBe(true);
});

it('stops at the visit cap the user set', () => {
  const checked = validateCriteria({ version: 2, subject: 'soap makers', maxVisits: 1 });
  if (!checked.ok) throw new Error(checked.errors.join('; '));
  const dir = createRun(mkdtempSync(path.join(tmpdir(), 'mss-cap-')), 'cap', '2026-12-08');
  appendJsonl(path.join(dir, 'profiles.jsonl'), {
    handle: 'first',
    status: 'ok',
    bio: '',
    bioLinks: [],
    posts: [],
  });
  expect(nextCandidate(dir, checked.criteria, '2026-12-08')).toEqual({
    done: true,
    reason: 'budget-used',
  });
});

it.each([0, 61, 2.5, '10'])('refuses maxVisits %s', (maxVisits) => {
  const checked = validateCriteria({ version: 2, subject: 'soap makers', maxVisits });
  expect(checked.ok).toBe(false);
});
