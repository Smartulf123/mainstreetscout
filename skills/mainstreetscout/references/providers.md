# Optional data providers

The free route (your web search plus a logged-out browser) is the default. Use a provider only when the user already has its tools connected in this session, and say which one you are using. Never ask the user to sign up for one.

## What a provider can replace

| Stage | Free route | With a provider |
|---|---|---|
| Discovery | Your web search with the queries from `mss criteria` | Firecrawl search, or Bright Data's search engine tool, with the same queries |
| Profiles | Browser plus `scripts/extract-profile.js` | Bright Data or Apify Instagram profile scrapers |

A provider is worth using when Instagram keeps showing login walls, or when the user wants more than the 60-visit default and accepts the cost.

## Discovery with a provider

Run each query from `mss criteria` through the provider's search tool. For every Instagram URL in the results, call `mss candidate` exactly as in the free route, with the result's description as `--snippet`.

## Profiles with a provider

Provider scrapers return their own JSON. Turn each result into a raw extraction file so `mss profile` can read it:

```json
{
  "url": "https://www.instagram.com/<handle>/",
  "title": "<full name> (@<handle>)",
  "metaDescription": "<followers> Followers, <following> Following, <posts> Posts - <full name> (@<handle>) on Instagram: \"<bio>\"",
  "bioLinks": ["<each external link>"],
  "posts": [{ "href": "/<handle>/p/<shortcode>/", "alt": "Photo by <full name> on <Month DD, YYYY>." }],
  "unavailable": false,
  "loginWall": false
}
```

Write the follower count as a plain number with commas (`1,078`), and each post date as `Month DD, YYYY` in English, because that is the format the parser reads. Save the file as `<runDir>/raw/<handle>.json` and run `mss profile`. If the provider also returns captions, keep them out of the raw file and pass the important ones as candidate snippets instead, so `mentions` checks can see them.

Visits through a provider still count toward the run's visit budget, because each one is a profile read.
