# Contributing

## Running the checks

You need Node 20 or newer.

```
npm ci
npm run check
npx playwright install chromium
npm run test:browser
node skills/mainstreetscout/scripts/check-skill.mjs
```

`npm run check` runs Biome, the TypeScript type check over the JSDoc types, and the Vitest tests. `npm run test:browser` runs the extraction snippet against the HTML fixtures in Chromium. `check-skill.mjs` checks `SKILL.md`: frontmatter, length, referenced files and no em dashes. CI runs the checks on Ubuntu and Windows and the browser tests on Ubuntu.

The scripts have no runtime dependencies. Please keep it that way.

## Hint packs

A hint pack is a list of common phrases for one language, offered to the user as suggestions. It never adds a check by itself. Packs live in `skills/mainstreetscout/hints/<lang>.json`:

```json
{
  "lang": "en",
  "name": "English",
  "countries": ["GB", "US"],
  "groups": {
    "classes": {
      "label": "Classes and workshops",
      "phrases": ["class", "workshop", "course"]
    }
  }
}
```

- `lang` is the two-letter code that users put in `languages`. `countries` are two-letter country codes where the pack should be offered even if the user did not list the language.
- Every pack has the four starter groups (`signup`, `classes`, `shop`, `contact`). Beyond those, groups are free: add any that matter in your language, such as a local payment app.
- Write phrases the way people write them in bios, in lower case, including the plural or other common forms. The `mentions` check matches whole words, so "class" does not match "classes".
- `tests/hints.test.mjs` lists the pack languages and checks the starter groups. Add your language code to that list.
- A native speaker should review every pack. Say in the pull request whether you are one.

## Link domains

Bio links are classified by domain in `LINK_DOMAINS` in `skills/mainstreetscout/scripts/lib/links.mjs`. Add a domain to the kind it belongs to (`link-page`, `form`, `booking-platform`, `shop`, `messaging`, `social`, `maps`, `payment`). An entry with a slash, such as `google.com/forms`, matches a path prefix. Add a case to `tests/links.test.mjs` for every domain you add. Anything not listed counts as the account's own website, so a missing domain shows up as a wrong `own-site`.

## Reporting broken extraction

Instagram changes its pages, and the extraction snippet in `scripts/extract-profile.js` will break from time to time. When it does:

1. Open an issue describing what was read wrong: the follower count, the bio, the links, the post dates, or the login wall and unavailable flags.
2. If you can, add a fixture to `tests/fixtures/html/` that reproduces the problem and a failing case in `tests/browser/extract-profile.spec.mjs`.

Fixtures must be synthetic. Copy the structure of the page, not its content: invented handles such as `example_studio`, invented bios and `example.com` style links. Never commit real profile data, real handles or screenshots of real profiles.

## Writing

Text in this repository (docs, `SKILL.md`, references, error messages) is plain and specific. No em dashes; `check-skill.mjs` enforces that for `SKILL.md`.
