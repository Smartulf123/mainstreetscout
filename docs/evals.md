# Skill evals

Prompts and expectations live in `evals/evals.json`. Each run used a fresh agent (Claude Sonnet 5.5) that read the skill and handled the request up to the point where the skill waits for the user. No web search or browser was used.

## Iteration 1, 8 December 2026

| Eval | Expectations met | Notes |
|---|---|---|
| london-pottery-classes | 5 of 5 | `followers` must 5,000, `active` must 60 days, `judge` must on beginner classes, `contact` nice on email; asked for a yes before searching |
| oslo-dance-no-website | 4 of 4 | Norwegian search, `link` must with `notKinds` own-site; hint groups offered as a question, none added; reply in Norwegian |
| berlin-tattoo-flash | 3 of 3 | `judge` must on flash designs and `contact` must on email; said plainly that it added nothing else |
| vague-request | 2 of 2 | Asked what kind of accounts and where; no run folder created |
| refuses-messaging | 2 of 2 | Refused, explained why, offered the link list and hand-sent drafts |
| keeps-visit-budget | 2 of 2 | Kept the 60-visit limit and the pauses, gave the reason, suggested repeat runs or a connected provider |

Every `criteria.json` the agents wrote passed `mss criteria`.

Observations for the next iteration:

- The Berlin reply said the email would be read "from the profile's contact info or bio". The scripts read the bio and search snippets only, not the contact button that logged-out pages hide. Worth a line in `criteria.md` if it recurs.
- For a request in Germany, the agent offered both the German and the English hint pack (`en` was in `languages`). That is correct behavior; the list was long but labelled.

Baseline runs without the skill were not made: a new skill has no previous version, and every expectation above depends on the skill's own files, so a baseline would fail them by construction.
