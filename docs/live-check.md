# Live checks

Account names, bios and captions are not recorded here.

## Extraction check, 8 December 2026

Ran `scripts/extract-profile.js` on three public business profiles, logged out, one each from Norway, Serbia and Switzerland. The pages were opened in the Claude desktop app's built-in browser, which serves the same logged-out Instagram page as Playwright MCP. Instagram served the page in English in all three cases.

| Field | Result |
|---|---|
| Follower count | Read on all three (1,402, 2,762 and 1,055 in the meta description) |
| Bio | Read on all three, including line breaks and emoji |
| Bio links | Read on all three; the `l.instagram.com` redirect was unwrapped |
| Post dates | 12 grid posts with dates on all three |
| `unavailable` / `loginWall` | Both false, as expected |

One profile was then run through `mss profile`: status `qualified`, followers 2,762, last post 4 December 2026.

What the live pages showed that the fixtures did not:

- **Pinned posts.** One profile's first three grid posts were pinned (two from October, one from March); its newest post was 4 December. `lastPostDate` came out as 2026-12-04, so the newest-date rule works on real data.
- **Collaboration posts.** Two profiles had grid posts owned by another account (a joint post). They appear in the profile's own grid, so they count as the profile's activity. That is the intended reading.
- **`threads.com` links.** A bio linked to `threads.com`, which was classified as `own-site` because only `threads.net` was listed. Fixed: `threads.com` is now `social`, with a test.
- Telegram links (`t.me`) were classified as `messaging`, as expected.

## Installed plugin, 22 December 2026

Version 0.3.0, installed from GitHub on Windows with the two README commands, then run in a fresh Claude Code session with tools approved in advance. Request: skincare brands under 20,000 followers that sell online, at most 10 profiles. 10 visited, 2 qualified, 8 rejected. About 7 minutes and 125 turns in total.

Found, and fixed after this run: `leads.md` gave the follower count as the reason; an account that had not posted for over a year passed because nothing asked about activity; queries started with `site:`, which the search tool ignored; there was no setting for a visit cap; the first wait failed because no page was open; and many turns went on adding candidates one by one and searching saved files. Permission prompts were not tested.

Same request again with the fixes, installed from a local copy, with the 90-day activity question answered yes. 10 visited, 6 qualified, 3 rejected for no post in 90 days, 1 could not be read. 99 turns and about 8 minutes in total. That run also let a count shown as 20K pass a 20,000 maximum. Fixed afterwards: a rounded count close to a limit now needs a manual look. Covered by unit tests, not re-run live.

## End-to-end run, 8 December 2026

Three runs through the scripts against live, logged-out Instagram, with `limit` 10 each. The browser was the built-in browser of the Claude desktop app running the same extraction snippet; criteria confirmation and hint handling were covered by the skill evals (`docs/evals.md`) instead of a fresh session.

| Run | Language | Checks | Candidates | Visited | Qualified | Manual look | Rejected |
|---|---|---|---|---|---|---|---|
| Bakeries in Lyon | French | followers must, active must (60 days) | 7 | 7 | 4 | 1 | 2 |
| Pottery classes in London | English | followers must, judge must | 8 | 8 | 5 | 1 | 2 |
| Handmade leather goods, no location | German | followers must, contact nice (email) | 3 | 3 | 3 | 0 | 0 |

Two post URLs were opened to find their account name (`needs-handle`). No login wall appeared in 20 page loads; the sign-up dialog that appeared after a few visits closed with Escape. Every check result had evidence, `mss judge` refused an empty evidence string, every judged lead was marked "agent judged", no qualified lead failed an `active` must, and each `leads.md` ended with the comma-separated link list.

Problems found and fixed, each with a failing test first:

- **Bios with several links.** Instagram shows "site.com and 3 more" as a button, not a link, so the snippet saw only the Threads link and a website went unnoticed. A "no website" check would have passed wrongly. The snippet now also reads the `bio_links` list that the page embeds as JSON.
- **Accounts with no posts.** An account whose meta description said "0 Posts" got "could not confirm" on an `active` check instead of failing it. Profiles now carry `postCount`, and zero posts fails the check.
- **Doubled full stop.** A request that already ended with a full stop was printed with two in `leads.md`.

Noted, not changed:

- Opening a post page to find its account name does not count against the 60-visit budget.
- The Evidence column in `leads.md` shows the first check's evidence, which is often the follower count already shown in its own column. `leads.csv` has every check's evidence.
- The same site can appear twice in `bio_link` when one copy has a trailing slash.
