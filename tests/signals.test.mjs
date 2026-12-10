// @ts-check
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, expect, it } from 'vitest';
import { validateCriteria } from '../skills/mainstreetscout/scripts/lib/criteria.mjs';
import { parseCsv } from '../skills/mainstreetscout/scripts/lib/csv.mjs';
import { exportRun } from '../skills/mainstreetscout/scripts/lib/export.mjs';
import { appendJsonl, createRun } from '../skills/mainstreetscout/scripts/lib/run-store.mjs';
import {
  loadRatings,
  postingGaps,
  reelCount,
  signalColumns,
} from '../skills/mainstreetscout/scripts/lib/signals.mjs';

const today = '2026-12-08';
const SCRIPT = 'skills/mainstreetscout/scripts/mss.mjs';
const DEFAULT_COLUMNS = [
  'rank',
  'handle',
  'url',
  'status',
  'agent_judged',
  'score',
  'followers',
  'last_post',
  'days_since_post',
  'link_kinds',
  'bio_link',
  'emails',
  'phones',
  'bio',
  'nice_met',
  'visual_score',
  'visual_note',
  'checks',
];

/** @param {object} extra */
const criteriaWith = (extra = {}) => {
  const r = validateCriteria({ version: 2, subject: 'candle brands', ...extra });
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.criteria;
};

/** @type {string} */
let runDir;

beforeEach(() => {
  runDir = createRun(mkdtempSync(path.join(tmpdir(), 'mss-sig-')), 'signals', today);
  appendJsonl(path.join(runDir, 'profiles.jsonl'), {
    handle: 'candle_co',
    url: 'https://www.instagram.com/candle_co/',
    source: 'playwright',
    fetchedAt: '2026-12-08T10:00:00Z',
    status: 'ok',
    followers: 4200,
    postCount: 120,
    bio: 'Hand-poured candles',
    bioLinks: ['https://candleco.example/shop'],
    posts: [
      { url: 'https://www.instagram.com/p/A/', date: '2026-12-01', caption: '' },
      { url: 'https://www.instagram.com/p/B/', date: '2026-11-24', caption: '' },
      { url: 'https://www.instagram.com/p/C/', date: '2026-11-10', caption: '' },
      { url: 'https://www.instagram.com/p/D/', date: '2026-08-01', caption: '' },
    ],
    lastPostDate: '2026-12-01',
  });
  writeFileSync(
    path.join(runDir, 'raw', 'candle_co.json'),
    JSON.stringify({
      posts: [
        { href: '/candle_co/reel/A/', alt: '' },
        { href: '/candle_co/p/B/', alt: '' },
        { href: '/reel/C/', alt: '' },
        { href: '/candle_co/p/D/', alt: '' },
      ],
    }),
  );
});

it('leaves criteria without signals exactly as before', () => {
  const c = criteriaWith();
  expect('signals' in c).toBe(false);
  expect(signalColumns(c.signals)).toEqual([]);
});

it('rejects unknown signals and non-boolean values', () => {
  const r = validateCriteria({
    version: 2,
    subject: 'x',
    signals: { reels: 'yes', score: true },
  });
  expect(r.ok ? [] : r.errors).toEqual([
    'signals.reels must be true or false',
    'signals: unknown signal score (use reels, cadence, ratings, contentGap)',
  ]);
  expect(validateCriteria({ version: 2, subject: 'x', signals: [] }).ok).toBe(false);
});

it('keeps the default CSV header and adds no markdown section without signals', () => {
  const out = exportRun(runDir, criteriaWith(), today);
  expect(parseCsv(readFileSync(out.csv, 'utf8'))[0]).toEqual(DEFAULT_COLUMNS);
  expect(readFileSync(out.markdown, 'utf8')).not.toContain('Extra signals');
});

it('counts reels in the grid from the raw extraction', () => {
  expect(reelCount([{ href: '/x/reel/A/' }, { href: '/x/p/B/' }, { href: '/reel/C/' }])).toEqual({
    reels: 2,
    total: 3,
  });
  expect(reelCount([])).toBeNull();
  expect(reelCount(undefined)).toBeNull();
});

it('measures posting gaps with a median that a pinned old post cannot skew', () => {
  expect(postingGaps(['2026-12-01', '2026-11-24', '2026-11-10', '2026-08-01'])).toEqual({
    medianGapDays: 14,
    longestGapDays: 101,
    datedPosts: 4,
  });
  expect(postingGaps(['2026-12-01', null])).toBeNull();
});

it('merges ratings so a later partial rating keeps earlier fields', () => {
  appendJsonl(path.join(runDir, 'ratings.jsonl'), { handle: 'a', need: 2, note: 'first' });
  appendJsonl(path.join(runDir, 'ratings.jsonl'), { handle: 'a', pay: 4, note: 'second' });
  expect(loadRatings(runDir).get('a')).toEqual({
    handle: 'a',
    need: 2,
    pay: 4,
    note: 'first; second',
  });
});

it('adds the extra columns after the default ones, and the score does not move', () => {
  const plain = parseCsv(readFileSync(exportRun(runDir, criteriaWith(), today).csv, 'utf8'));
  appendJsonl(path.join(runDir, 'ratings.jsonl'), {
    handle: 'candle_co',
    need: 4,
    pay: 3,
    fit: 5,
    gap: 4,
    note: 'real shop, flat photos',
  });
  const out = exportRun(
    runDir,
    criteriaWith({ signals: { reels: true, cadence: true, ratings: true, contentGap: true } }),
    today,
  );
  const rows = parseCsv(readFileSync(out.csv, 'utf8'));
  const header = rows[0];
  expect(header.slice(0, DEFAULT_COLUMNS.length)).toEqual(DEFAULT_COLUMNS);
  expect(header.slice(DEFAULT_COLUMNS.length)).toEqual([
    'reels_in_grid',
    'median_gap_days',
    'longest_gap_days',
    'need',
    'pay',
    'fit',
    'content_gap',
    'rating_note',
  ]);
  expect(rows[1].slice(0, DEFAULT_COLUMNS.length)).toEqual(plain[1]);
  expect(rows[1].slice(DEFAULT_COLUMNS.length)).toEqual([
    '2 of 4',
    '14',
    '101',
    '4',
    '3',
    '5',
    '4',
    'real shop, flat photos',
  ]);
  expect(readFileSync(out.markdown, 'utf8')).toContain(
    '- @candle_co: reels 2 of 4, posts every 14 days (longest gap 101), need 4 / pay 3 / fit 5, content gap 4',
  );
});

it('shows only the signals that are on', () => {
  const out = exportRun(runDir, criteriaWith({ signals: { reels: true } }), today);
  const header = parseCsv(readFileSync(out.csv, 'utf8'))[0];
  expect(header.slice(DEFAULT_COLUMNS.length)).toEqual(['reels_in_grid']);
});

it('the rate command validates its input and writes ratings.jsonl', () => {
  /** @param {string[]} args */
  const mss = (...args) => spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
  expect(JSON.parse(mss('rate', runDir, '--handle', 'candle_co', '--need', '6').stdout)).toEqual({
    ok: false,
    error: { code: 'invalid-score', message: 'need must be a whole number from 1 to 5' },
  });
  expect(
    JSON.parse(mss('rate', runDir, '--handle', 'candle_co', '--need', '3').stdout).error.code,
  ).toBe('evidence-required');
  expect(
    JSON.parse(mss('rate', runDir, '--handle', 'candle_co', '--note', 'x').stdout).error.code,
  ).toBe('usage');
  const ok = execFileSync(
    'node',
    [SCRIPT, 'rate', runDir, '--handle', 'candle_co', '--fit', '5', '--note', 'own candles'],
    { encoding: 'utf8' },
  );
  expect(JSON.parse(ok)).toEqual({ ok: true });
  expect(loadRatings(runDir).get('candle_co')).toEqual({
    handle: 'candle_co',
    fit: 5,
    note: 'own candles',
  });
});

it('ships a valid small product brands preset', () => {
  const preset = JSON.parse(
    readFileSync('skills/mainstreetscout/presets/small-product-brands.json', 'utf8'),
  );
  const r = validateCriteria(preset);
  expect(r.ok ? [] : r.errors).toEqual([]);
  if (!r.ok) return;
  expect(r.criteria.checks.map((c) => c.id)).toEqual([
    'followers',
    'active',
    'has-link',
    'shop-link',
    'fit',
  ]);
  expect(r.criteria.checks[0]).toMatchObject({ min: 1000, max: 20000, level: 'must' });
  expect(r.criteria.checks[1]).toMatchObject({ days: 60, level: 'must' });
  expect(r.criteria.remember).toBe(false);
});

it('rate accepts @ and capitals, and refuses a handle that is not in the run', () => {
  /** @param {string[]} args */
  const mss = (...args) =>
    JSON.parse(spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' }).stdout);
  expect(
    mss('rate', runDir, '--handle', '@Candle_Co', '--need', '4', '--note', 'flat photos'),
  ).toEqual({
    ok: true,
  });
  expect(loadRatings(runDir).get('candle_co')).toMatchObject({ need: 4 });
  expect(
    mss('rate', runDir, '--handle', 'nobody_here', '--need', '3', '--note', 'x').error.code,
  ).toBe('unknown-handle');
  expect(loadRatings(runDir).has('nobody_here')).toBe(false);
});

it('keeps the reason from every rating step, not only the last', () => {
  appendJsonl(path.join(runDir, 'ratings.jsonl'), {
    handle: 'candle_co',
    need: 4,
    note: 'real shop',
  });
  appendJsonl(path.join(runDir, 'ratings.jsonl'), {
    handle: 'candle_co',
    gap: 4,
    note: 'phone snaps',
  });
  appendJsonl(path.join(runDir, 'ratings.jsonl'), {
    handle: 'candle_co',
    gap: 5,
    note: 'phone snaps',
  });
  expect(loadRatings(runDir).get('candle_co')).toEqual({
    handle: 'candle_co',
    need: 4,
    gap: 5,
    note: 'real shop; phone snaps',
  });
});

it('criteria.mjs and everything it imports stay free of Node-only modules', () => {
  /** @param {string} file @param {Set<string>} seen */
  const walk = (file, seen = new Set()) => {
    if (seen.has(file)) return seen;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    for (const [, spec] of text.matchAll(/^import [^;]*?from '([^']+)';/gms)) {
      expect(spec.startsWith('node:'), `${file} imports ${spec}`).toBe(false);
      if (spec.startsWith('.')) walk(path.join(path.dirname(file), spec), seen);
    }
    return seen;
  };
  walk('skills/mainstreetscout/scripts/lib/criteria.mjs');
});

it('the preset asks about the shop link as a nice to have, since bio links are not opened', () => {
  const preset = JSON.parse(
    readFileSync('skills/mainstreetscout/presets/small-product-brands.json', 'utf8'),
  );
  expect(preset.checks.find((/** @type {any} */ c) => c.id === 'shop-link').level).toBe('nice');
});
