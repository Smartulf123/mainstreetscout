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
