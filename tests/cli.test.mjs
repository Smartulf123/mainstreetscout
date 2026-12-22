// @ts-check
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, expect, it } from 'vitest';

const SCRIPT = 'skills/mainstreetscout/scripts/mss.mjs';

/** @param {string[]} args */
const mssRaw = (...args) => spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
/** @param {string[]} args */
const mss = (...args) => JSON.parse(execFileSync('node', [SCRIPT, ...args], { encoding: 'utf8' }));

/** @type {string} */
let tmp;
/** @type {string} */
let runDir;

beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), 'mss-cli-'));
  runDir = mss('init', '--slug', 'pottery-oslo', '--base', tmp, '--today', '2026-12-08').runDir;
  writeFileSync(
    path.join(runDir, 'criteria.json'),
    readFileSync('tests/fixtures/criteria/valid.json'),
  );
});

it('runs a full offline pipeline with a judged check', () => {
  expect(path.basename(runDir)).toBe('2026-12-08-pottery-oslo');
  const c = mss('criteria', runDir);
  expect(c.queries.length).toBeGreaterThan(0);
  expect(Array.isArray(c.hints)).toBe(true);
  expect(
    mss(
      'candidate',
      runDir,
      '--url',
      'https://www.instagram.com/example_pottery/',
      '--query',
      'q',
      '--snippet',
      'Påmelding på Vipps',
    ).added,
  ).toBe(true);
  expect(mss('next', runDir, '--today', '2026-12-08').handle).toBe('example_pottery');
  const p = mss('profile', runDir, '--raw', 'tests/fixtures/raw/ok.json', '--today', '2026-12-08');
  expect(p).toMatchObject({ status: 'unknown', pendingJudgements: ['runs-classes'] });
  expect(
    mss(
      'judge',
      runDir,
      '--handle',
      'example_pottery',
      '--check',
      'runs-classes',
      '--pass',
      'true',
      '--evidence',
      '"Kurs hver uke" in bio',
      '--today',
      '2026-12-08',
    ).status,
  ).toBe('qualified');
  expect(
    mss('visual', runDir, '--handle', 'example_pottery', '--score', '4', '--note', 'class photos'),
  ).toEqual({ ok: true });
  const out = mss('export', runDir, '--today', '2026-12-08');
  expect(out.counts.qualified).toBe(1);
  expect(mss('status', runDir, '--today', '2026-12-08')).toMatchObject({
    ok: true,
    visitsLeft: 59,
    waiting: 0,
    pending: [],
  });
});

it('refuses a judgement without evidence', () => {
  const r = mssRaw(
    'judge',
    runDir,
    '--handle',
    'example_pottery',
    '--check',
    'runs-classes',
    '--pass',
    'true',
  );
  expect(r.status).toBe(1);
  expect(JSON.parse(r.stdout).error.code).toBe('evidence-required');
});

it('refuses to judge a check that is not a judge check', () => {
  const r = mssRaw('judge', runDir, '--handle', 'x', '--check', 'followers', '--pass', 'unknown');
  expect(JSON.parse(r.stdout).error.code).toBe('not-a-judge-check');
});

it('fails with a JSON error and exit code 1', () => {
  const r = mssRaw('visual', runDir, '--handle', 'x', '--score', '9');
  expect(r.status).toBe(1);
  expect(JSON.parse(r.stdout)).toEqual({
    ok: false,
    error: { code: 'invalid-score', message: 'score must be a whole number from 1 to 5' },
  });
});

it('reports invalid criteria with every error', () => {
  writeFileSync(path.join(runDir, 'criteria.json'), JSON.stringify({ version: 1, subject: '' }));
  const r = mssRaw('criteria', runDir);
  expect(JSON.parse(r.stdout).error).toEqual({
    code: 'invalid-criteria',
    message: 'version must be 2; subject is required',
  });
});

it('reports a missing run folder and an unknown command', () => {
  expect(JSON.parse(mssRaw('status', path.join(tmp, 'nope')).stdout).error.code).toBe(
    'run-not-found',
  );
  expect(JSON.parse(mssRaw('dance').stdout).error.code).toBe('usage');
});

it('reports memory in mss criteria and skips remembered leads', () => {
  const crit = JSON.parse(readFileSync(path.join(runDir, 'criteria.json'), 'utf8'));
  writeFileSync(path.join(runDir, 'criteria.json'), JSON.stringify({ ...crit, remember: true }));
  writeFileSync(
    path.join(tmp, 'remembered-leads.md'),
    '| Account | Status |\n|---|---|\n| @old_lead | contacted | 2026-12-01 | r | |\n',
  );
  expect(mss('criteria', runDir).memory).toEqual({ on: true, remembered: 1 });
  expect(
    mss('candidate', runDir, '--url', 'https://www.instagram.com/old_lead/', '--query', 'q'),
  ).toMatchObject({ added: false, reason: 'remembered' });
});

it('adds a whole list of search results in one call', () => {
  const file = path.join(tmp, 'hits.json');
  writeFileSync(
    file,
    JSON.stringify([
      { url: 'https://www.instagram.com/example_one/', query: 'q', snippet: 'soap' },
      { url: 'https://www.instagram.com/example_one/', query: 'q2' },
      { url: 'https://www.instagram.com/p/AbC123/', query: 'q' },
    ]),
  );
  const out = mss('candidates', runDir, '--file', file);
  expect(out.added).toEqual(['example_one']);
  expect(out.skipped).toEqual([
    { url: 'https://www.instagram.com/example_one/', reason: 'duplicate' },
    { url: 'https://www.instagram.com/p/AbC123/', reason: 'needs-handle' },
  ]);
});

it('rejects a candidates file that is not a list', () => {
  const file = path.join(tmp, 'hits.json');
  writeFileSync(file, '{}');
  expect(mssRaw('candidates', runDir, '--file', file).stdout).toContain('invalid-candidates');
});

it('returns what was read, so the agent does not have to open the raw file', () => {
  const p = mss('profile', runDir, '--raw', 'tests/fixtures/raw/ok.json', '--today', '2026-12-08');
  expect(p.profile).toEqual(
    expect.objectContaining({
      bio: expect.any(String),
      bioLinks: expect.any(Array),
      followers: expect.any(Number),
      lastPostDate: expect.any(String),
    }),
  );
});
