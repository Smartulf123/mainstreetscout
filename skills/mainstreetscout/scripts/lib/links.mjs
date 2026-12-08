// @ts-check

export const LINK_KINDS = [
  'none',
  'own-site',
  'link-page',
  'form',
  'booking-platform',
  'shop',
  'messaging',
  'social',
  'maps',
  'payment',
];

// Classifies links only; whether a kind is good or bad is the user's call in criteria.json.
/** @type {Record<string, string[]>} */
export const LINK_DOMAINS = {
  'link-page': [
    'linktr.ee',
    'beacons.ai',
    'linkin.bio',
    'lnk.bio',
    'taplink.cc',
    'campsite.bio',
    'solo.to',
    'bio.link',
    'linkpop.com',
    'carrd.co',
  ],
  social: [
    'facebook.com',
    'fb.me',
    'tiktok.com',
    'youtube.com',
    'threads.net',
    'threads.com',
    'pinterest.com',
    'x.com',
    'twitter.com',
    'linkedin.com',
    'snapchat.com',
    'youtu.be',
    'vimeo.com',
    'spotify.com',
    'soundcloud.com',
    'behance.net',
    'tumblr.com',
    'bsky.app',
  ],
  messaging: ['wa.me', 'wa.link', 'api.whatsapp.com', 't.me', 'm.me', 'signal.me'],
  maps: [
    'g.page',
    'maps.app.goo.gl',
    'goo.gl/maps',
    'maps.google.com',
    'google.com/maps',
    'maps.apple.com',
  ],
  payment: [
    'vipps.no',
    'paypal.me',
    'venmo.com',
    'cash.app',
    'revolut.me',
    'mobilepay.dk',
    'buymeacoffee.com',
  ],
  form: [
    'forms.gle',
    'docs.google.com/forms',
    'typeform.com',
    'jotform.com',
    'tally.so',
    'forms.office.com',
  ],
  'booking-platform': [
    'calendly.com',
    'setmore.com',
    'simplybook.me',
    'fresha.com',
    'booksy.com',
    'eventbrite.com',
    'acuityscheduling.com',
    'mindbodyonline.com',
    'momence.com',
    'bookwhen.com',
    'checkin.no',
    'letsreg.com',
    'ticketco.events',
    'timely.com',
    'appointy.com',
    'zcal.co',
    'cal.com',
  ],
  shop: [
    'etsy.com',
    'myshopify.com',
    'bigcartel.com',
    'depop.com',
    'vinted.com',
    'square.site',
    'gumroad.com',
    'ko-fi.com',
  ],
};

/** @param {string} url */
function unwrap(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === 'l.instagram.com') return parsed.searchParams.get('u') ?? url;
  } catch {
    // Not a URL; classified as own-site below.
  }
  return url;
}

/**
 * @param {string} url
 * @returns {string}
 */
export function classifyLink(url) {
  let parsed;
  try {
    parsed = new URL(unwrap(url));
  } catch {
    return 'own-site';
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const hostAndPath = `${host}${parsed.pathname.toLowerCase()}`;
  for (const [kind, domains] of Object.entries(LINK_DOMAINS)) {
    for (const domain of domains) {
      if (domain.includes('/')) {
        if (hostAndPath.startsWith(domain)) return kind;
      } else if (host === domain || host.endsWith(`.${domain}`)) {
        return kind;
      }
    }
  }
  return 'own-site';
}

/**
 * @param {string[]} urls
 * @returns {string[]}
 */
export function linkKinds(urls) {
  if (urls.length === 0) return ['none'];
  return [...new Set(urls.map(classifyLink))];
}
