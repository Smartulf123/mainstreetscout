// @ts-check
import { parseAltDate } from './dates.mjs';
import { normalizeInstagramUrl } from './instagram-url.mjs';
import { countStep, parseCount } from './numbers.mjs';

/** @typedef {import('./types.mjs').RawExtraction} RawExtraction */
/** @typedef {import('./types.mjs').ProfileRecord} ProfileRecord */
/** @typedef {import('./types.mjs').Post} Post */

const FOLLOWERS = /^([\d.,\s  ]+[KkMm]?)\s+Followers/;
const POSTS = /(\d[\d.,   ]*[KkMm]?)\s+Posts\b/;
const BIO = /on Instagram:\s*"([\s\S]*)"\s*$/;
const META_HANDLE = /\(@([a-z0-9._]{1,30})\)/i;

/**
 * Turns what the browser snippet read into a profile record. Never throws on odd pages.
 * @param {RawExtraction} raw
 * @param {string} fetchedAt
 * @param {string} [source]
 * @returns {ProfileRecord}
 */
export function buildProfileRecord(raw, fetchedAt, source = 'playwright') {
  const handle = handleOf(raw);
  const meta = raw.metaDescription ?? '';
  const posts = (raw.posts ?? []).map(toPost);
  const dates = posts.map((p) => p.date).filter((d) => d !== null);
  // The grid can start with pinned posts, so the newest date anywhere wins.
  const lastPostDate = dates.length > 0 ? ([...dates].sort().at(-1) ?? null) : null;

  const shownFollowers = FOLLOWERS.exec(meta)?.[1]?.trim();
  const followersStep = countStep(shownFollowers);

  return {
    handle,
    url: handle ? `https://www.instagram.com/${handle}/` : raw.url,
    source,
    fetchedAt,
    status: raw.loginWall ? 'blocked' : raw.unavailable ? 'unavailable' : 'ok',
    followers: parseCount(shownFollowers),
    ...(followersStep === null ? {} : { followersStep }),
    postCount: parseCount(POSTS.exec(meta)?.[1]?.trim()),
    bio: BIO.exec(meta)?.[1]?.trim() ?? '',
    bioLinks: raw.bioLinks ?? [],
    posts,
    lastPostDate,
  };
}

/** @param {RawExtraction} raw */
function handleOf(raw) {
  const direct = normalizeInstagramUrl(raw.url ?? '').handle;
  if (direct) return direct;
  try {
    // Login walls keep the requested profile in the "next" parameter.
    const next = new URL(raw.url).searchParams.get('next');
    const fromNext = next ? normalizeInstagramUrl(`https://www.instagram.com${next}`).handle : null;
    if (fromNext) return fromNext;
  } catch {
    // Fall through to the meta description.
  }
  return META_HANDLE.exec(raw.metaDescription ?? '')?.[1]?.toLowerCase() ?? '';
}

/**
 * Logged-out grid alt texts carry the date but not the caption.
 * @param {{ href: string, alt: string }} item
 * @returns {Post}
 */
function toPost(item) {
  const absolute = new URL(item.href, 'https://www.instagram.com').href;
  return {
    url: normalizeInstagramUrl(absolute).canonical ?? absolute,
    date: parseAltDate(item.alt ?? ''),
    caption: '',
  };
}
