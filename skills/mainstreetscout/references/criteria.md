# Writing criteria.json

The user describes what they want. Your job is to write that down as a file the scripts can check, without adding anything they did not ask for.

## The fields

| Field | What goes in it |
|---|---|
| `version` | Always `2`. |
| `request` | The user's own words, copied. |
| `subject` | What to find, short, in the user's words: "independent skincare brands". Required. |
| `location` | `{ "text": "Oslo", "country": "NO" }`, `{ "text": "Scandinavia" }`, or `null` for anywhere. `country` is an optional two-letter code; it is only used to offer hint packs. |
| `languages` | Two-letter codes of the languages to search in. Default `["en"]`. Add the local language for a local search. |
| `searchTerms` | Short phrases people would type to find these accounts, such as the local word for the subject ("hudpleie"). Without them the whole `subject` becomes the search query, which works badly when it is a long phrase. Optional, but add one to three. |
| `checks` | The conditions, each `must` or `nice`. See below. |
| `exclude` | `{ "handles": ["@known"], "crmCsv": "crm-export.csv" }` to skip accounts the user already knows. A relative CSV path is read from the folder that holds the run folders. |
| `limit` | How many qualified leads to stop at. Default 25, at most 100. |
| `maxVisits` | Only when the user caps how many profiles to open ("check at most 10"). A whole number from 1 to 60. Leave it out otherwise; 60 is the ceiling. |
| `remember` | `true` when the user wants this run's leads remembered and earlier remembered leads skipped. Default `false`. Ask; never turn it on by yourself. |
| `signals` | Optional. Extra columns for the export, each off unless set to `true`: `reels`, `cadence`, `ratings`, `contentGap`. Leave the field out for the usual output. See "Optional signals" below. |

## Choosing a check type

| The user says | Type | Example |
|---|---|---|
| "under 10k followers", "at least 500 followers" | `followers` | `{ "max": 10000 }`; a rounded count such as "10K" close to the limit is left for a manual look |
| "posted recently", "active in the last 3 months" | `active` | `{ "days": 90 }` |
| "mentions workshops", "says wholesale" | `mentions` | `{ "anyOf": ["workshop", "workshops"] }`; `allOf` when every word must appear |
| "no website", "links to a shop", "uses a booking page" | `link` | `{ "notKinds": ["own-site", "booking-platform"] }` or `{ "kinds": ["shop"] }` |
| "has an email", "public phone number" | `contact` | `{ "anyOf": ["email"] }` |
| anything that needs reading or seeing | `judge` | `{ "question": "Does this account post flash tattoo designs customers can pick from?" }` |

Link kinds: `none` (no link in bio), `own-site`, `link-page` (Linktree and similar), `form`, `booking-platform`, `shop`, `messaging`, `social`, `maps` (Google or Apple Maps), `payment` (Vipps, PayPal and similar). "No website" usually means `notKinds: ["own-site", "booking-platform"]`; a link page is allowed because it is not a website of their own.

`mentions` only finds exact words and phrases, in the bio and in search result text. Logged-out profiles hide captions, so add the forms people actually write (singular, plural, local language).

## Must or nice to have

- Words like "must", "only", "need", "has to", or a plain condition in the request ("skincare brands in the UK that sell online") mean `must`.
- Words like "ideally", "bonus", "preferably", "if possible" mean `nice`.
- When it is unclear, ask once. Do not turn a wish into a hard rule.

## Writing a judge question

One yes-or-no question about something visible on the profile. Good: "Does this brand make and sell its own products?" Too vague: "Is this a good lead?" The agent answers it later from the bio, search snippets and a screenshot, so ask about what those can show.

## When the request is incomplete

- No subject ("find me some leads"): ask what kind of accounts and where. Do not search.
- No place: search anywhere and say so. Ask only if the subject makes no sense without one.
- No condition on recent activity: ask whether to require a recent post (see `workflow.md`), and add it only on a yes.
- No conditions at all: run with no checks and say that every account found will count as qualified.

## Optional signals

Only add `signals` when the user or a preset asks for them. None of them changes which leads qualify, their order, or the 0 to 100 score; they only add columns at the end of `leads.csv` and an "Extra signals" list in `leads.md`.

| Signal | Column(s) | Where it comes from |
|---|---|---|
| `reels` | `reels_in_grid`, such as `3 of 12` | Grid links in `raw/<handle>.json` that point to `/reel/`. Pinned posts count. Blank when the raw file is missing. |
| `cadence` | `median_gap_days`, `longest_gap_days` | Days between the dated grid posts. The median is the usual rhythm; one long gap is often a pinned old post. Blank with fewer than two dated posts. |
| `ratings` | `need`, `pay`, `fit`, `rating_note` | 1 to 5, given by the agent with `mss rate` (see `workflow.md`). |
| `contentGap` | `content_gap`, `rating_note` | 1 to 5 with `mss rate --gap`: 5 means a clearly real brand whose own photos and videos are weak. It is separate from the visual score, which stays as it is. |

## Saved presets

`presets/` in this skill's folder holds ready-made criteria files. To use one, copy it to `<runDir>/criteria.json`, change `request`, `location`, `languages` and `searchTerms` to fit what the user asked, and show it to the user as usual before searching.

- `presets/small-product-brands.json`: small product brands (beauty, supplements, home goods). Must: 1,000 to 20,000 followers, posted in the last 60 days, a bio link that can lead to a shop, and a judged check that it is an independent brand selling its own physical products. Nice to have: a judged check that the link is a shop. It is not a must because bio links are not opened, so Claude often cannot tell from the bio and grid alone; those leads would all land in "needs a manual look". All four signals are on. Own-domain stores are classed `own-site` by the link check, which is why the shop itself is judged.

## Worked examples

### Skincare brands in Norway (Norwegian)

Request: "Finn norske hudpleiemerker som selger på nett, under 20k følgere, helst med e-post."

```json
{
  "version": 2,
  "request": "Finn norske hudpleiemerker som selger på nett, under 20k følgere, helst med e-post.",
  "subject": "norske hudpleiemerker",
  "location": { "text": "Norge", "country": "NO" },
  "languages": ["no"],
  "searchTerms": ["norsk hudpleie", "naturlig hudpleie nettbutikk"],
  "checks": [
    { "id": "followers", "type": "followers", "level": "must", "label": "under 20,000 followers", "max": 20000 },
    { "id": "shop-link", "type": "link", "level": "must", "label": "bio link that can lead to a shop", "kinds": ["shop", "own-site", "link-page"] },
    { "id": "own-brand", "type": "judge", "level": "must", "label": "sells its own skincare", "question": "Is this a skincare brand selling its own products, rather than a reseller or salon?" },
    { "id": "email", "type": "contact", "level": "nice", "label": "public email", "anyOf": ["email"] }
  ]
}
```

### Tattoo artists posting flash in Berlin (German)

Request: "Tattoo artists in Berlin who post flash designs and have a public email."

```json
{
  "version": 2,
  "request": "Tattoo artists in Berlin who post flash designs and have a public email.",
  "subject": "tattoo artists who post flash designs",
  "location": { "text": "Berlin", "country": "DE" },
  "languages": ["de", "en"],
  "searchTerms": ["flash tattoo", "tattoo flash"],
  "checks": [
    { "id": "flash", "type": "judge", "level": "must", "label": "posts flash designs", "question": "Does this account post flash tattoo designs customers can pick from?" },
    { "id": "email", "type": "contact", "level": "must", "label": "public email", "anyOf": ["email"] }
  ]
}
```

No check about bookings, prices or websites: the user did not ask for one.

### Vegan bakeries with wholesale in Scandinavia (no city)

```json
{
  "version": 2,
  "request": "Vegan bakeries anywhere in Scandinavia that take wholesale orders.",
  "subject": "vegan bakeries",
  "location": { "text": "Scandinavia" },
  "languages": ["en", "no", "sv", "da"],
  "checks": [
    { "id": "wholesale", "type": "judge", "level": "must", "label": "takes wholesale orders", "question": "Does this bakery say it sells wholesale or supplies cafés and shops?" },
    { "id": "active", "type": "active", "level": "nice", "label": "posted in the last 60 days", "days": 60 }
  ]
}
```

### Coffee roasters who sell online (no location)

```json
{
  "version": 2,
  "request": "Independent coffee roasters who sell online, active this month.",
  "subject": "independent coffee roasters",
  "location": null,
  "languages": ["en"],
  "checks": [
    { "id": "shop", "type": "link", "level": "must", "label": "bio link that can lead to a shop", "kinds": ["shop", "own-site", "link-page"] },
    { "id": "active", "type": "active", "level": "must", "label": "posted in the last 30 days", "days": 30 },
    { "id": "independent", "type": "judge", "level": "must", "label": "independent roaster", "question": "Is this an independent roaster selling its own coffee, not a chain or a café that only serves it?" }
  ]
}
```

### Surf schools in Lisbon (Portuguese)

```json
{
  "version": 2,
  "request": "Escolas de surf em Lisboa, idealmente com WhatsApp no perfil.",
  "subject": "escolas de surf",
  "location": { "text": "Lisboa", "country": "PT" },
  "languages": ["pt", "en"],
  "searchTerms": ["escola de surf", "aulas de surf"],
  "checks": [
    { "id": "whatsapp", "type": "link", "level": "nice", "label": "WhatsApp link in bio", "kinds": ["messaging"] }
  ]
}
```

### Dog groomers in London (English)

```json
{
  "version": 2,
  "request": "Independent dog groomers in London with fewer than 5,000 followers who posted in the last two months.",
  "subject": "independent dog groomers",
  "location": { "text": "London", "country": "GB" },
  "languages": ["en"],
  "checks": [
    { "id": "followers", "type": "followers", "level": "must", "label": "under 5,000 followers", "max": 5000 },
    { "id": "active", "type": "active", "level": "must", "label": "posted in the last 60 days", "days": 60 },
    { "id": "independent", "type": "judge", "level": "must", "label": "independent groomer, not a chain", "question": "Is this a single independent groomer or small salon rather than a chain or franchise?" }
  ]
}
```
