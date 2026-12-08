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

  const posts = Array.from(document.querySelectorAll('main a[href*="/p/"], main a[href*="/reel/"]'))
    .slice(0, 12)
    .map((anchor) => ({
      href: anchor.getAttribute('href') || '',
      alt: anchor.querySelector('img')?.getAttribute('alt') || '',
    }));

  const loginWall =
    location.pathname.startsWith('/accounts/login') ||
    (Boolean(document.querySelector('input[name="password"]')) && metaDescription === '');
  const unavailable =
    !loginWall &&
    (/isn.t available/i.test(document.title) || (metaDescription === '' && posts.length === 0));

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
