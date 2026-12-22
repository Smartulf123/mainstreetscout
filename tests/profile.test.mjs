// @ts-check
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { buildProfileRecord } from '../skills/mainstreetscout/scripts/lib/profile.mjs';

/** @param {string} name */
const load = (name) => JSON.parse(readFileSync(`tests/fixtures/raw/${name}`, 'utf8'));

it('reads followers, bio, links and the newest post date', () => {
  const r = buildProfileRecord(load('ok.json'), '2026-12-08T10:00:00Z');
  expect(r).toMatchObject({
    handle: 'example_pottery',
    url: 'https://www.instagram.com/example_pottery/',
    source: 'playwright',
    fetchedAt: '2026-12-08T10:00:00Z',
    status: 'ok',
    followers: 1078,
    bioLinks: ['https://forms.gle/abc'],
    lastPostDate: '2026-12-02',
  });
  expect(r.bio).toContain('Påmelding på sms');
  expect(r.posts[0]).toEqual({
    url: 'https://www.instagram.com/p/AAA1/',
    date: '2026-12-02',
    caption: '',
  });
});

it('uses the newest date when a pinned old post comes first', () => {
  expect(buildProfileRecord(load('pinned-old-post.json'), 'x').lastPostDate).toBe('2026-12-08');
});

it('keeps followers null when the meta description has none', () => {
  const r = buildProfileRecord(load('no-followers.json'), 'x');
  expect(r.followers).toBeNull();
  expect(r.bio).toContain('Kurs hver uke');
});

it('marks unavailable and blocked profiles without throwing', () => {
  expect(buildProfileRecord(load('unavailable.json'), 'x')).toMatchObject({
    status: 'unavailable',
    handle: 'gone_account',
  });
  expect(buildProfileRecord(load('login-wall.json'), 'x').status).toBe('blocked');
});

it('records the source when a provider supplied the data', () => {
  expect(buildProfileRecord(load('ok.json'), 'x', 'apify').source).toBe('apify');
});

/** @param {string} metaDescription */
const rawWith = (metaDescription) => ({
  url: '',
  title: '',
  metaDescription,
  bioLinks: [],
  posts: [],
  unavailable: false,
  loginWall: false,
});

it('reads the post count from the meta description', () => {
  expect(buildProfileRecord(load('ok.json'), 'x').postCount).toBeGreaterThan(0);
  const meta = '1,204 Followers, 10 Following, 0 Posts - Example (@example_empty) on Instagram: ""';
  expect(buildProfileRecord(rawWith(meta), 'x').postCount).toBe(0);
  expect(buildProfileRecord(rawWith(''), 'x').postCount).toBeNull();
});

it.each([
  ['20K', 20000, 1000],
  ['2.5k', 2500, 100],
  ['1.2M', 1200000, 100000],
  ['3,397', 3397, undefined],
])('records how precisely "%s" followers was shown', (shown, followers, step) => {
  const raw = load('no-followers.json');
  const r = buildProfileRecord({ ...raw, metaDescription: `${shown} Followers, 3 Following` }, 'x');
  expect(r.followers).toBe(followers);
  expect(r.followersStep).toBe(step);
});
