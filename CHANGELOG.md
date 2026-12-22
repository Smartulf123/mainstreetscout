# Changelog

## Unreleased

- A follower count Instagram shows rounded, such as 20K, no longer passes or fails a limit it is too close to. The lead is listed as needing a manual look.
- `leads.md` now shows why each lead passed, not only its follower count.
- Claude asks whether to require a recent post when the request does not mention one.
- New `maxVisits` setting to cap how many profiles a run opens.
- Search queries no longer start with `site:`; the search is limited to instagram.com instead.
- Fewer steps per run: new `mss candidates` command, `mss profile` returns what it read, and profile data is saved straight to file.
- README, descriptions and worked examples rewritten for people who sell to small brands. No change to how the tool works.

## 0.3.0

- Optional `signals` in `criteria.json`, all off by default: `reels` (reels among the grid posts), `cadence` (median and longest gap between grid posts), `ratings` (agent-given 1 to 5 need, pay and fit) and `contentGap` (1 to 5 "real brand, weak content"). They add columns at the end of `leads.csv` and an "Extra signals" list in `leads.md`. Without `signals`, output is unchanged, and the 0 to 100 score never uses them.
- `mss rate` records ratings into `ratings.jsonl`. It accepts `@Handle` in any case, refuses handles with no recorded profile, and keeps the reason from every rating step.
- Preset `presets/small-product-brands.json` for small product brands (beauty, supplements, home goods). The shop-link check is a nice to have, since bio links are not opened.

## 0.2.0

- Optional memory between runs: Claude asks at the start of each run. With memory on, listed leads go into `remembered-leads.md` with a status and note you can edit, and later runs skip them.

## 0.1.0

First release.

- Claude Code skill and plugin that turns a plain-language request into a ranked list of Instagram accounts.
- Open criteria: `followers`, `active`, `mentions`, `link`, `contact` and `judge` checks, each `must` or `nice`. Nothing is checked that the request did not ask for.
- Criteria are shown to the user and confirmed before any search.
- Hint packs for English, Norwegian, Swedish, Danish, German, Spanish, French and Portuguese, offered as suggestions only.
- Discovery through Claude's web search; profiles read logged out through Playwright MCP, which the plugin configures in isolated mode.
- Bio links read even when Instagram collapses several of them behind one button; `l.instagram.com` redirects unwrapped.
- Private and missing profiles are listed as unavailable, never rejected.
- Bio links classified as none, own site, link page, form, booking platform, shop, messaging, social, maps or payment.
- Every check result carries evidence. Judged checks need evidence, and leads that passed a judged must are marked "agent judged".
- Limits: at most 60 profile visits per run, 3 to 6 seconds between visits, and the run stops after two blocked profiles in a row.
- Exclusion by handle list or CRM CSV.
- Output per run: `leads.md`, `leads.csv` (opens in Excel, with cells that could run as formulas made safe) and `links.txt` with comma-separated profile links.
- `mss` command line for all bookkeeping, with no runtime dependencies.
- Optional use of Firecrawl, Bright Data or Apify when the user already has them connected.
