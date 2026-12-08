// @ts-check
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/** @returns {() => any} */
const snippet = () =>
  new Function(
    `return ${readFileSync('skills/mainstreetscout/scripts/extract-profile.js', 'utf8')}`,
  )();

/** @param {string} name */
const html = (name) => readFileSync(`tests/fixtures/html/${name}`, 'utf8');

test('reads a profile page', async ({ page }) => {
  await page.setContent(html('profile-ok.html'));
  const raw = await page.evaluate(snippet());
  expect(raw.metaDescription).toContain('1,078 Followers');
  expect(raw.title).toContain('@example_pottery');
  expect(raw.bioLinks).toEqual(['https://forms.gle/abc']);
  expect(raw.posts).toHaveLength(4);
  expect(raw.posts[0]).toEqual({
    href: '/example_pottery/p/AAA1/',
    alt: 'Photo by Example Pottery on December 02, 2026. May be an image of a bowl.',
  });
  expect(raw).toMatchObject({ unavailable: false, loginWall: false });
});

test('reads every link when the bio shows "and N more" as a button', async ({ page }) => {
  await page.setContent(html('profile-multilink.html'));
  const raw = await page.evaluate(snippet());
  expect(raw.bioLinks).toEqual([
    'https://www.threads.com/@example_studio',
    'https://www.example-studio.com/news?a=1&b=[2]',
    'https://forms.gle/xyz',
  ]);
});

test('flags a private profile as unavailable', async ({ page }) => {
  await page.setContent(html('profile-private.html'));
  const raw = await page.evaluate(snippet());
  expect(raw).toMatchObject({ unavailable: true, loginWall: false });
});

test('flags an unavailable profile', async ({ page }) => {
  await page.setContent(html('profile-unavailable.html'));
  expect((await page.evaluate(snippet())).unavailable).toBe(true);
});

test('flags a login wall', async ({ page }) => {
  await page.setContent(html('login-wall.html'));
  const raw = await page.evaluate(snippet());
  expect(raw.loginWall).toBe(true);
  expect(raw.unavailable).toBe(false);
});
