// @ts-check
import { describe, expect, it } from 'vitest';
import { normalizeInstagramUrl } from '../skills/mainstreetscout/scripts/lib/instagram-url.mjs';

describe('normalizeInstagramUrl', () => {
  it.each([
    ['https://www.instagram.com/studio_a/', 'studio_a'],
    ['https://instagram.com/Studio_A', 'studio_a'],
    ['https://www.instagram.com/studio_a/?hl=no', 'studio_a'],
    ['https://m.instagram.com/studio_a/reels/', 'studio_a'],
    ['https://www.instagram.com/studio.a/tagged/', 'studio.a'],
  ])('profile %s -> %s', (url, handle) => {
    expect(normalizeInstagramUrl(url)).toMatchObject({
      kind: 'profile',
      handle,
      canonical: `https://www.instagram.com/${handle}/`,
    });
  });

  it('reads a post URL', () => {
    expect(normalizeInstagramUrl('https://www.instagram.com/p/AbC123/?img_index=2')).toEqual({
      kind: 'post',
      handle: null,
      shortcode: 'AbC123',
      canonical: 'https://www.instagram.com/p/AbC123/',
    });
  });

  it('reads a handle-prefixed reel URL', () => {
    expect(normalizeInstagramUrl('https://www.instagram.com/studio_a/reel/XyZ9/')).toMatchObject({
      kind: 'post',
      handle: 'studio_a',
      shortcode: 'XyZ9',
    });
  });

  it.each([
    'https://www.instagram.com/explore/tags/pottery/',
    'https://www.instagram.com/popular/keramikk/',
    'https://www.instagram.com/accounts/login/',
    'https://example.com/studio_a',
    'not a url',
  ])('rejects %s', (url) => {
    expect(normalizeInstagramUrl(url).kind).toBe('other');
  });
});
