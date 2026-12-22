# Main Street Scout

Find small brands on Instagram that are worth pitching.

Main Street Scout is a free Claude Code skill for freelancers and agencies who sell to small brands. You describe the brands you want in a sentence. It finds candidates, opens each public profile without logging in, checks it against your conditions, and gives you a ranked list with the reason each brand passed or failed.

## What you get

You ask:

> Find independent skincare brands with 1,000 to 20,000 followers that posted in the last two months and sell online.

You get a spreadsheet with a row per brand. These rows come from the tool, run on invented accounts:

| Account | Result | Followers | Last post | Why |
|---|---|---|---|---|
| @example.balm | Qualified | 6,240 | 2 days ago | "Small batch balms, made by us in Leeds" |
| @example.soapworks | Qualified | 3,180 | 3 days ago | "Cold process soap. New bars every Friday" |
| @example.glow | Needs a look | 11,900 | 4 days ago | Could not tell whether they make their own products |

A fourth account was left out: its bio said "Beauty deals from brands we love", so it is a reseller.

## Install

In Claude Code:

```
/plugin marketplace add Smartulf123/mainstreetscout
/plugin install mainstreetscout@mainstreetscout
```

You need Node 20 or newer. The plugin sets up the browser tool it uses ([Playwright MCP](https://github.com/microsoft/playwright-mcp)). There is no API key and nothing to pay beyond your Claude plan.

<details>
<summary>Install only the skill, without the plugin</summary>

```
npx skills add Smartulf123/mainstreetscout
claude mcp add playwright -- npx @playwright/mcp@latest --isolated
```

</details>

## Try it

Paste one of these into Claude Code and change the details:

- "Use the small product brands preset to find candle and home goods brands in the UK."
- "Find independent coffee roasters in Germany under 15k followers, ideally with a public email."
- "Find clothing brands in Copenhagen that posted this month and link to their own shop."

Claude first shows you the conditions it understood. Nothing is searched until you say yes.

It works for any kind of account, in any language you can search in. Small brands are the main use, not a limit.

## What it can check

| You say | It checks |
|---|---|
| "under 20k followers" | Follower count |
| "posted this month" | Date of the latest post |
| "sells online", "no website" | What the bio link is: own site, shop, link page, booking page and so on |
| "has an email" | Public email or phone number |
| "mentions wholesale" | Words in the bio or search results |
| "makes their own products" | A yes-or-no question Claude answers from the profile |

Each condition is a must or a nice to have. Failing a must rules the account out. If a must cannot be confirmed, the account goes under "needs a manual look".

Claude's own answers are marked "agent judged", with the evidence it used. Check those yourself before you pitch.

## Finding brands you can help

The small product brands preset covers beauty, supplements and home goods. It adds columns that help you decide who to pitch first:

- how many of the recent posts are reels
- how often they post
- 1 to 5 ratings for need, ability to pay and fit
- a content gap rating, where 5 means a real brand whose photos and videos are weak

The ratings are Claude's judgement, with a reason. They do not change the ranking.

## Where the list ends up

Each run gets a folder under `mainstreetscout-runs/`:

- `leads.csv`: every brand with every check and its evidence. Opens in Excel and Google Sheets.
- `leads.md`: a short ranked summary.
- `links.txt`: the qualified profile links.

Claude can also remember who it has shown you, so the next run skips them. It asks each time, and memory is off unless you say yes. You can mark brands as contacted, replied or not a fit in `remembered-leads.md`.

## Limits

- **It does not contact anyone.** No logging in, messages, follows or likes.
- **It is slow on purpose.** At most 60 profiles a run, with pauses between them. Two 10-profile tests took six to eight minutes each, and a run counts against your Claude usage limit.
- **It only finds accounts that show up in web search.**
- **It cannot read captions or open bio links.** It sees what a logged-out visitor sees.
- **Instagram may block it.** After two blocked profiles in a row, it stops and gives you what it has.

This is an early version, [tested on live Instagram](docs/live-check.md) in small runs, including one through the installed plugin on Windows.

Instagram's terms do not allow automated collection, and a one-person business account can be personal data under laws such as the GDPR. Read [RESPONSIBLE_USE.md](RESPONSIBLE_USE.md) before you use a list.

## Alternatives

- [ScrapeCreators skills](https://github.com/ScrapeCreators/social-media-research-skills) and [Apify agent skills](https://github.com/apify/agent-skills) use paid data services. Choose them for volume.
- [Google Maps Scraper Kit](https://github.com/Mahanaicoach/google-maps-scraper-kit) starts from Google Maps. Choose it for businesses with a physical address.
- [influencer-discovery](https://github.com/tigerless-labs/influencer-discovery) finds creators rather than brands.

If you already have Firecrawl, Bright Data or Apify connected, Main Street Scout can [use them too](skills/mainstreetscout/references/providers.md).

## Removing someone from a list

Delete their lines from the `.jsonl` files, `leads.csv`, `leads.md` and `links.txt` in the run folder, their file in `raw/`, and their row in `remembered-leads.md`. To keep them out of later runs, ask Claude to exclude the handle.

## Contributing

Hint packs for more languages are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licensed. See [LICENSE](LICENSE).
