// @ts-check
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, expect, it } from 'vitest';
import { validateCriteria } from '../skills/mainstreetscout/scripts/lib/criteria.mjs';
import { parseCsv } from '../skills/mainstreetscout/scripts/lib/csv.mjs';
import { exportRun } from '../skills/mainstreetscout/scripts/lib/export.mjs';
import { MEMORY_FILE, readMemory } from '../skills/mainstreetscout/scripts/lib/memory.mjs';
import {
  appendJsonl,
  createRun,
  recordJudgement,
} from '../skills/mainstreetscout/scripts/lib/run-store.mjs';

const today = '2026-12-08';
const BIO = 'Kurs, "workshops" og events\nOslo 🏺';

const r = validateCriteria({
  version: 2,
  request: 'pottery classes in Oslo',
  subject: 'pottery studios',
  checks: [
    { id: 'classes', type: 'judge', level: 'must', label: 'runs classes', question: 'Classes?' },
    { id: 'words', type: 'mentions', level: 'nice', label: 'mentions events', anyOf: ['events'] },
  ],
});
if (!r.ok) throw new Error('criteria invalid');
const crit = r.criteria;

/**
 * @param {string} handle
 * @param {object} overrides
 */
const profile = (handle, overrides = {}) => ({
  handle,
  url: `https://www.instagram.com/${handle}/`,
  source: 'playwright',
  fetchedAt: '2026-12-08T10:00:00Z',
  status: 'ok',
  followers: 1200,
  bio: 'Keramikk',
  bioLinks: [],
  posts: [],
  lastPostDate: '2026-12-01',
  ...overrides,
});

/** @type {string} */
let seededRun;

beforeEach(() => {
  seededRun = createRun(mkdtempSync(path.join(tmpdir(), 'mss-')), 'export', today);
  const profiles = path.join(seededRun, 'profiles.jsonl');
  appendJsonl(profiles, profile('lead_two', { lastPostDate: '2026-11-01' }));
  appendJsonl(profiles, profile('lead_one', { bio: BIO }));
  appendJsonl(profiles, profile('lead_maybe'));
  appendJsonl(profiles, profile('lead_no'));
  appendJsonl(profiles, profile('lead_gone', { status: 'unavailable' }));
  for (const [handle, pass] of /** @type {[string, boolean | null][]} */ ([
    ['lead_one', true],
    ['lead_two', true],
    ['lead_maybe', null],
    ['lead_no', false],
  ])) {
    recordJudgement(seededRun, {
      handle,
      check: 'classes',
      pass,
      evidence: pass === null ? '' : 'class poster in grid',
    });
  }
  appendJsonl(path.join(seededRun, 'visual.jsonl'), { handle: 'lead_one', score: 2, note: 'old' });
  appendJsonl(path.join(seededRun, 'visual.jsonl'), {
    handle: 'lead_one',
    score: 5,
    note: 'students at the wheel',
  });
});

it('ranks qualified leads first and leaves out rejected ones', () => {
  const out = exportRun(seededRun, crit, today);
  const rows = parseCsv(readFileSync(out.csv, 'utf8'));
  expect(rows[0].slice(0, 6)).toEqual(['rank', 'handle', 'url', 'status', 'agent_judged', 'score']);
  expect(rows.slice(1).map((row) => row[1])).toEqual(['lead_one', 'lead_two', 'lead_maybe']);
  expect(rows.slice(1).map((row) => row[3])).toEqual(['qualified', 'qualified', 'unknown']);
  expect(out.counts).toEqual({ visited: 5, qualified: 2, unknown: 1, rejected: 1, unavailable: 1 });
});

it('marks agent-judged leads and uses the latest visual score', () => {
  const rows = parseCsv(readFileSync(exportRun(seededRun, crit, today).csv, 'utf8'));
  const header = rows[0];
  const one = rows.find((row) => row[1] === 'lead_one') ?? [];
  expect(one[header.indexOf('agent_judged')]).toBe('yes');
  expect(one[header.indexOf('visual_score')]).toBe('5');
  expect(one[header.indexOf('nice_met')]).toBe('1 of 1');
  expect(one[header.indexOf('checks')]).toContain('runs classes: pass (class poster in grid)');
});

it('writes the comma-separated link list for copy-paste and no em dashes', () => {
  const out = exportRun(seededRun, crit, today);
  const md = readFileSync(out.markdown, 'utf8');
  expect(md).toContain('https://www.instagram.com/lead_one/, https://www.instagram.com/lead_two/');
  expect(md).toContain('lead_maybe');
  expect(md).toContain('lead_gone');
  expect(md).not.toContain('—');
  expect(readFileSync(out.links, 'utf8')).toBe(
    'https://www.instagram.com/lead_one/\nhttps://www.instagram.com/lead_two/\n',
  );
});

it('keeps a bio with commas, quotes and line breaks intact in the CSV', () => {
  const rows = parseCsv(readFileSync(exportRun(seededRun, crit, today).csv, 'utf8'));
  const bioCol = rows[0].indexOf('bio');
  expect(rows.map((row) => row[bioCol])).toContain(BIO);
});

it('does not double the full stop after a request that already ends with one', () => {
  const out = exportRun(seededRun, { ...crit, request: 'Pottery classes in Oslo.' }, today);
  const md = readFileSync(out.markdown, 'utf8');
  expect(md).toContain('Request: Pottery classes in Oslo. Visited');
});

it('remembers the listed leads when memory is on, and only then', () => {
  const base = path.dirname(seededRun);
  exportRun(seededRun, crit, today);
  expect(existsSync(path.join(base, MEMORY_FILE))).toBe(false);
  const out = exportRun(seededRun, { ...crit, remember: true }, today);
  expect([...readMemory(base).keys()].sort()).toEqual(['lead_maybe', 'lead_one', 'lead_two']);
  expect(out.memory).toMatchObject({ added: 3, total: 3 });
  expect(readFileSync(out.markdown, 'utf8')).toContain('remembered-leads.md');
});

it('shows why each lead passed, preferring the judged evidence', () => {
  const followers = /** @type {const} */ ({
    id: 'f',
    type: 'followers',
    level: 'must',
    label: 'small',
    max: 5000,
  });
  exportRun(seededRun, { ...crit, checks: [followers, ...crit.checks] }, today);
  const md = readFileSync(path.join(seededRun, 'leads.md'), 'utf8');
  const row = md.split('\n').find((line) => line.includes('[@lead_one]'));
  expect(row).toContain('| class poster in grid |');
});

it('keeps text from a profile from becoming links, images or HTML in leads.md', () => {
  recordJudgement(seededRun, {
    handle: 'lead_one',
    check: 'classes',
    pass: true,
    evidence: 'bio: ![x](https://bad.example/p.png) <img src=x> | www.bad.example',
  });
  exportRun(seededRun, crit, today);
  const md = readFileSync(path.join(seededRun, 'leads.md'), 'utf8');
  const row = md.split('\n').find((line) => line.includes('[@lead_one]')) ?? '';
  expect(row).not.toContain('![x](');
  expect(row).not.toContain('<img');
  expect(row).not.toContain('https://bad.example');
  expect(row).not.toContain('www.bad.example');
  expect(row).toContain('bad');
});
