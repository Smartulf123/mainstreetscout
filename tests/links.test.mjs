// @ts-check
import { expect, it } from 'vitest';
import { classifyLink, linkKinds } from '../skills/mainstreetscout/scripts/lib/links.mjs';

it.each([
  ['https://linktr.ee/studio_a', 'link-page'],
  ['https://l.instagram.com/?u=https%3A%2F%2Fcalendly.com%2Fstudio&e=x', 'booking-platform'],
  ['https://forms.gle/abc', 'form'],
  ['https://docs.google.com/forms/d/e/xyz/viewform', 'form'],
  ['https://wa.me/4790000000', 'messaging'],
  ['https://www.facebook.com/studioa', 'social'],
  ['https://www.threads.com/@studio_a?xmt=abc', 'social'],
  ['https://studio-a.myshopify.com/', 'shop'],
  ['https://studio-a.com/', 'own-site'],
])('%s is %s', (url, kind) => {
  expect(classifyLink(url)).toBe(kind);
});

it('lists distinct kinds and reports none for no links', () => {
  expect(linkKinds(['https://forms.gle/a', 'https://forms.gle/b', 'https://x.com/a'])).toEqual([
    'form',
    'social',
  ]);
  expect(linkKinds([])).toEqual(['none']);
});
