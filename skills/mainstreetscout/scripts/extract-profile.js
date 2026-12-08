() => {
  // Passed as the function argument of Playwright MCP's browser_evaluate on a profile page.
  // Reads only what a logged-out visitor sees; the Node side does all parsing.
  const meta = document.querySelector('meta[name="description"]');
  const metaDescription = meta ? meta.getAttribute('content') || '' : '';

  const bioLinks = new Set();
  for (const anchor of Array.from(document.querySelectorAll('a[href]'))) {
    let url;
    try {
      url = new URL(/** @type {HTMLAnchorElement} */ (anchor).href);
    } catch {
      continue;
    }
    if (url.hostname === 'l.instagram.com') {
      const target = url.searchParams.get('u');
      if (target) bioLinks.add(target);
    } else if (
      anchor.closest('header') &&
      url.protocol.startsWith('http') &&
      !/(^|\.)instagram\.com$/.test(url.hostname)
    ) {
      bioLinks.add(url.href);
    }
  }

  // A bio with several links shows "site and N more" as a button; the full list sits in embedded JSON.
  for (const script of Array.from(document.querySelectorAll('script'))) {
    const text = script.textContent || '';
    const start = text.indexOf('"bio_links":[');
    if (start === -1) continue;
    let depth = 0;
    let inString = false;
    let end = -1;
    for (let i = start + '"bio_links":'.length; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (ch === '\\') i++;
        else if (ch === '"') inString = false;
      } else if (ch === '"') inString = true;
      else if (ch === '[' || ch === '{') depth++;
      else if (ch === ']' || ch === '}') {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
    if (end === -1) continue;
    try {
      for (const link of JSON.parse(text.slice(start + '"bio_links":'.length, end))) {
        if (link && typeof link.url === 'string' && link.url.startsWith('http')) {
          bioLinks.add(link.url);
        }
      }
    } catch {
      continue;
    }
    break;
  }

  const posts = Array.from(document.querySelectorAll('main a[href*="/p/"], main a[href*="/reel/"]'))
    .slice(0, 12)
    .map((anchor) => ({
      href: anchor.getAttribute('href') || '',
      alt: anchor.querySelector('img')?.getAttribute('alt') || '',
    }));

  const loginWall =
    location.pathname.startsWith('/accounts/login') ||
    (Boolean(document.querySelector('input[name="password"]')) && metaDescription === '');
  // Logged out, a private profile still shows its counts but no posts.
  const isPrivate =
    /this account is private/i.test(document.body?.innerText || '') ||
    Array.from(document.querySelectorAll('script')).some((s) =>
      (s.textContent || '').includes('"is_private":true'),
    );
  const unavailable =
    !loginWall &&
    (isPrivate ||
      /isn.t available/i.test(document.title) ||
      (metaDescription === '' && posts.length === 0));

  return {
    url: location.href,
    title: document.title,
    metaDescription,
    bioLinks: Array.from(bioLinks),
    posts,
    unavailable,
    loginWall,
  };
};
