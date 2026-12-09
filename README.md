# Main Street Scout

Plain-language lead finder for small local businesses on Instagram.

You describe the accounts you want in your own words. Main Street Scout turns that into checks, finds candidate accounts through web search, reads each public profile the way a logged-out visitor sees it, and gives you a ranked list. Every pass or fail comes with the quote or observation behind it, so you can see why an account made the list before you contact it.

It is a skill for Claude Code, packaged as a plugin. It runs on free tools: Claude's web search and a logged-out browser through Playwright MCP, which the plugin sets up.

## What you can ask for

Any kind of account, anywhere, in any language you can search in. Some requests it was tested with:

- "Pottery studios in London that run beginner classes, under 10k followers."
- "Boulangeries artisanales à Lyon, moins de 5000 abonnés, actives depuis 60 jours."
- "Tattoo artists in Berlin who post flash designs and have a public email."

The conditions are yours to choose. If your request does not mention websites, payment methods or booking pages, the skill does not check for them.

## What it does not do

- It never logs in to Instagram, and never sends messages, follows or likes. You get a list; contacting people is up to you.
- It does not collect at scale. A run visits at most 60 profiles, with a pause of 3 to 6 seconds between visits.
- It does not read captions or comments. Logged-out profile pages show the bio, the follower count, the bio links and the dates of the latest posts.
- It covers Instagram only. Facebook pages may come later.

## Install

In Claude Code:

```
/plugin marketplace add Smartulf123/mainstreetscout
/plugin install mainstreetscout@mainstreetscout
```

Or add only the skill with [skills](https://skills.sh):

```
npx skills add Smartulf123/mainstreetscout
```

With the skill alone you also need Playwright MCP:

```
claude mcp add playwright -- npx @playwright/mcp@latest --isolated
```

The scripts need Node 20 or newer. They have no dependencies to install.

## A first run

1. Ask in plain words, for example "find bakeries in Lyon with under 5000 followers that posted in the last two months".
2. Claude writes your request down as checks and shows them to you, sorted into "must" and "nice to have". Nothing is searched until you say yes.
3. If there is a hint pack for your language or country, Claude offers groups of common phrases (ways to sign up, classes, selling, contact). You can add them as search words, as a nice-to-have check, or skip them.
4. Claude searches, opens each candidate profile, runs the checks and answers any judged checks from the bio, search results and a screenshot of the grid.
5. You get a ranked table, a list of accounts that need a manual look, and the profile links as one comma-separated line you can paste anywhere.

## Checks

| Type | Checks | Example request |
|---|---|---|
| `followers` | follower count between a minimum and a maximum | "under 10k followers" |
| `active` | latest post within a number of days | "posted in the last 3 months" |
| `mentions` | words or phrases in the bio or search results | "mentions workshops" |
| `link` | what the bio link is: none, own website, link page, form, booking platform, shop, messaging, social, maps, payment | "no website of their own" |
| `contact` | a public email or phone number | "has a public email" |
| `judge` | a yes-or-no question Claude answers from what the profile shows | "posts flash designs customers can pick from" |

Each check is either `must` (an account that fails it is rejected) or `nice` (it raises the score). When a must check cannot be read, the account goes to "needs a manual look" instead of being rejected.

### Agent judged

A `judge` check is answered by Claude, not by a script, and Claude has to record the evidence it used. Leads that passed a judged must check are marked "agent judged" in the output. Look at those before you rely on them.

## Output

Each run gets its own folder under `mainstreetscout-runs/` in your working directory:

- `leads.md`: the ranked table, accounts that need a manual look, accounts that could not be read, and the links to copy.
- `leads.csv`: one row per account with followers, last post date, link kinds, emails, phones, bio, score and every check with its evidence. It opens in Excel and Google Sheets.
- `links.txt`: the qualified profile links, comma-separated.
- `criteria.json`, `candidates.jsonl`, `profiles.jsonl`, `judgements.jsonl`, `visual.jsonl` and `raw/`: the working files.

Nothing leaves your machine except the searches and the page visits.

## Remembering leads between runs

At the start of each run, Claude asks whether to remember the leads from that run. It is off unless you say yes. With memory on:

- Every lead you are shown (qualified or needing a manual look) is added to `mainstreetscout-runs/remembered-leads.md`.
- Later runs with memory on skip those accounts, so you never get the same lead twice.
- The file is a plain table. Change the status column to `contacted`, `replied` or `not a fit`, and write anything in the note column. Your edits are kept.
- Delete a row to see that account in future runs again.

Accounts that were rejected are not remembered, because an account that failed one search may fit the next.

## Optional providers

If you already have Firecrawl, Bright Data or Apify connected in Claude Code, the skill can use them for discovery or for reading profiles, for example when Instagram keeps showing a login wall. It never asks you to sign up for one. See `skills/mainstreetscout/references/providers.md`.

## Removing someone from a list

If a person asks to be removed, delete the lines with their handle from every `.jsonl` file in the run folder and from `leads.csv`, `leads.md` and `links.txt`, and delete `raw/<handle>.json`. If you use memory, delete their row in `remembered-leads.md` as well. To keep them out of later runs, add the handle to `exclude.handles` in your criteria or to the CRM CSV you exclude.

## Responsible use

Instagram's terms do not allow automated collection, and a business account run by one person can be personal data under laws such as the GDPR. Read [RESPONSIBLE_USE.md](RESPONSIBLE_USE.md) before you use the list.

## Other options

InstaVision, ScrapeCreators and the Instagram skills built on Apify are paid services that return Instagram data at larger volume. Main Street Scout is slower and smaller on purpose: it is free, it works from criteria you write in your own words, and it shows the evidence for each check. If you need thousands of profiles a day, one of the paid services is the better fit.

## Contributing

Hint packs for more languages are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
