# Workflow

The procedure for one run, stage by stage. `mss` below means `node <this skill's folder>/scripts/mss.mjs`. Add `--today YYYY-MM-DD` only when the user asks to judge recency against another date.

## 1. Criteria

1. Pick a short slug from the request (`pottery-oslo`, `tattoo-berlin`) and run `mss init --slug <slug>`. It prints `runDir`.
2. Write `<runDir>/criteria.json` from the request. `criteria.md` explains the format and how to choose check types and levels.
3. Run `mss criteria <runDir>`. If it returns `invalid-criteria`, fix the file and run it again.
4. Show the user what you understood, in plain words, before anything else happens. For example:

   > I'll look for pottery studios that run classes, in Oslo.
   > Must: under 10,000 followers; posted in the last 90 days; no own website; runs classes people can join (I'll judge this from the profile).
   > Nice to have: mentions sign-up or payment by message; public email or phone.
   > I'll stop at 25 matches.
   > Do you want me to remember the leads from this run, so later searches skip them? (12 leads are remembered from earlier runs.)
   > Shall I start?

5. Wait for a yes. Apply any changes the user asks for and repeat steps 3 and 4.
6. Memory is the user's choice for each run. Ask every time and leave out the remembered count when `memory.remembered` is 0. On a yes, set `"remember": true` in `criteria.json` and run `mss criteria` again. With memory on, `mss candidate` returns `remembered` for accounts the user was already shown; treat them like excluded accounts. If the user wants to see a remembered account again, tell them to delete its row in `remembered-leads.md`.

## 2. Hints

`mss criteria` returns `hints` when a hint pack fits the request's languages or country. Each hint is a group of local phrases, such as how people in Norway write about signing up. Offer each group in one line:

> Searching in Norway? Businesses there often write: påmelding, vipps, send meg en melding. Add them as search words, as a nice-to-have check, or skip?

Add accepted phrases to `searchTerms` or to a `mentions` check, as the user chose, then run `mss criteria` again. Skip this stage when `hints` is empty. Do not add phrases the user did not accept.

## 3. Discovery

1. Run each query in `queries` through your web search tool.
2. For every result whose URL is on instagram.com, run:
   `mss candidate <runDir> --url <url> --query <query> --snippet <the result's description text>`
   The snippet matters: logged-out profiles hide post captions, so search result text is often the only place a post's wording shows up.
3. If a result returns `needs-handle` (a post URL without the account name), open the post in the browser, read the account name from the page title or meta description, and add `https://www.instagram.com/<handle>/` as a candidate with the same snippet.
4. If few candidates come back, try variations: other words for the subject, the local language, nearby places. Tell the user what you tried.

## 4. Profiles

Repeat until `mss next` returns `done: true`:

1. `mss next <runDir>` gives `handle`, `url` and `waitSeconds`, or `done` with a reason.
2. Wait `waitSeconds` before opening the page (`browser_wait_for` with that time).
3. `browser_navigate` to the `url`.
4. On the first visit, Instagram shows a cookie dialog. Choose the option that declines optional cookies. Close the login dialog with `browser_press_key` Escape if one appears.
5. Run `browser_evaluate` with the full contents of `scripts/extract-profile.js` as the function.
6. Save the returned JSON as `<runDir>/raw/<handle>.json`.
7. Run `mss profile <runDir> --raw <runDir>/raw/<handle>.json`.

When `next` says `blocked-twice`, Instagram is showing login walls. Stop visiting, tell the user, and go to export with what you have. When it says `budget-used`, say how many were visited and offer to export.

## 5. Judging and looks

Only for leads whose `mss profile` status is `qualified` or `unknown`:

1. Go back to the profile if you have left it, scroll so the post grid is visible, and take one screenshot of the grid with `browser_take_screenshot`.
2. For each id in `pendingJudgements`, read the check's `question` in `criteria.json`. Answer it from the bio, the search snippets and the screenshot. Record it:
   `mss judge <runDir> --handle <handle> --check <id> --pass true|false|unknown --evidence "<quote or what you saw>"`
   Evidence is a short quote from the profile, or a concrete visual detail ("grid shows a dated class poster and students at wheels"). If you cannot tell, use `--pass unknown`; do not guess.
3. Score how the grid looks from 1 to 5: how active, real and on-topic for the `subject` it seems. Record it with a one-line reason:
   `mss visual <runDir> --handle <handle> --score <1-5> --note "<reason>"`
4. Only when `criteria.json` has `"signals"` with `ratings` or `contentGap` set to `true`: rate the lead from the same bio, snippets and screenshot, with a one-line reason:
   `mss rate <runDir> --handle <handle> --need <1-5> --pay <1-5> --fit <1-5> --gap <1-5> --note "<reason>"`
   Give only the flags whose signal is on (`--need`, `--pay`, `--fit` for `ratings`; `--gap` for `contentGap`). `need`: how much better content would help them. `pay`: signs they can pay, such as a working shop, prices, stockists or ads. `fit`: how well they match the `subject`. `gap`: 5 means a clearly real brand whose own photos and videos are weak, 1 means content that is already strong. These never change the score or the visual score.

## 6. Export

1. `mss export <runDir>` writes `leads.csv`, `leads.md` and `links.txt`.
2. Show the user the table from `leads.md` and the comma-separated link list at its end.
3. Give the full paths of the three files.
4. Point out leads marked "agent judged": a person should look at those before reaching out.
5. If there is a "Needs a manual look" section, say what is missing for those leads.
6. With memory on, `mss export` adds this run's listed leads to `remembered-leads.md` and returns `memory.added`. Tell the user how many were added, give the file path, and mention they can mark a lead as contacted, replied or not a fit in the status column.
