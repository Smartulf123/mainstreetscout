// @ts-check

const HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com']);
// First path segments that are Instagram pages, never account names.
const RESERVED = new Set([
  'p',
  'reel',
  'reels',
  'tv',
  'explore',
  'popular',
  'accounts',
  'stories',
  'direct',
  'about',
  'legal',
  'developer',
  'sem',
]);
const HANDLE = /^[a-z0-9._]{1,30}$/;
const POST_KINDS = new Set(['p', 'reel', 'tv']);

/**
 * @param {string} url
 * @returns {{ kind: 'profile' | 'post' | 'other', handle: string | null,
 *   shortcode: string | null, canonical: string | null }}
 */
export function normalizeInstagramUrl(url) {
  const other = {
    kind: /** @type {const} */ ('other'),
    handle: null,
    shortcode: null,
    canonical: null,
  };
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return other;
  }
  if (!HOSTS.has(parsed.hostname.toLowerCase())) return other;
  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length === 0) return other;

  const first = parts[0].toLowerCase();
  if (POST_KINDS.has(first) && parts[1]) return post(null, parts[1]);
  if (RESERVED.has(first) || !HANDLE.test(first)) return other;
  if (parts[1] && POST_KINDS.has(parts[1].toLowerCase()) && parts[2]) return post(first, parts[2]);
  return {
    kind: 'profile',
    handle: first,
    shortcode: null,
    canonical: `https://www.instagram.com/${first}/`,
  };
}

/**
 * @param {string | null} handle
 * @param {string} shortcode
 */
function post(handle, shortcode) {
  return {
    kind: /** @type {const} */ ('post'),
    handle,
    shortcode,
    canonical: `https://www.instagram.com/p/${shortcode}/`,
  };
}
