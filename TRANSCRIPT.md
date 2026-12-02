# Token Radar — build session record

Competition: Build the best token launch radar
(`token-radar-01`, https://make.fun/bounty/token-radar-01)
Built: 2026-12-02, session started after the competition opened
(2026-11-14T10:00:00Z).

## What was built, in order

1. Read the bounty page and the requirements, downloaded the official kit
   (`/c/token-radar-01/kit`), unpacked it, verified its file hashes against
   the kit manifest, and read RULES.txt, `competition.yaml`,
   `input/README.md` and the starter.
2. Wrote the entry from scratch — none of the kit starter's model or
   dashboard code was kept (the starter is the house's second fixed
   dashboard, a plain table with a flat 0.25x multiple):
   - `lib/model.ts` — radar-2: category multiples read from the snapshot's
     own live protocols (median mcap/TVL per category, n≥3, clamped
     0.10x–1.00x, global median 0.205x fallback), growth and maturity
     multipliers, a 198-row board (40 watchlist + 158 early rows passing
     the watchlist's own test), six-step farm plans per protocol.
   - `main.ts` — my own hand-in program: snapshot in, board.json, data.js,
     dashboard, screenshots and dossier.json out; refuses a board the
     gate would refuse.
   - `dashboard/index.html`, `app.css`, `app.js` — dark radar-room page:
     sortable/filterable board, detail view with the model arithmetic and
     farm plan, Live token view, model page with the multiple table.
   - `README.md` (with the three make.fun badges), this file, and the MIT
     `LICENSE`. Copied the kit's `vendor/makefun-board.ts` unchanged and
     added `.makefun/owner.json` with the payout wallet.
3. Ran main.ts, rendered the dashboard in headless Chromium (Playwright +
   the image's Chromium, via the hatch sandbox launcher) and took the
   three submission shots as JPEGs at 1440x800: 1-board, 2-detail,
   3-filtered. Zero console errors on all three views.
4. Verified the hand-in locally: ran main.ts twice and compared the
   outputs byte for byte; checked the board's rows, ranks, coverage and
   farm steps, the dashboard's source size against the 64 KB dossier
   text cap, the screenshots against their size caps, and dossier.json
   against the 1.5 MiB cap. Results are in the verification notes below.

## Verification (local, 2026-12-02)

- `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0, twice, with byte-identical
  outputs (`diff -r out out2` clean).
- Board: 198 rows (40 watchlist + 158 early), ranks 1–198, implied values
  non-increasing, all 40 watchlist slugs covered, every row with 6 farm
  steps of 20–600 characters, top row Steakhouse Financial $484,271,020.
- Dashboard source (index.html + app.css + app.js): 30,942 bytes, under the
  65,536-byte dossier text cap; the dossier's text (31,154 bytes) carries
  every source file whole, nothing cut.
- Screenshots: 3 JPEGs, 1440x800 each — 1-board 140,179 bytes, 2-detail
  145,662 bytes, 3-filtered 111,654 bytes — each under the 512 KiB cap.
  Rendered in headless Chromium with zero console errors on all three
  views; the detail screenshot's farm plan matches board.json word for word.
- dossier.json: 562,402 bytes, under the 1.5 MiB cap, written by the kit's
  buildDossier. No http:// or https:// address and no fetch/XHR anywhere
  in the dashboard files.
- No local grade exists for this bounty: the server grades every entry
  with the AI judge, and the entry's status shows its score.

## Submission

To be entered by the parent agent: create the public GitHub repo
`xiashengwu1995/token-radar`, push this commit, bundle this session's
transcripts with the kit CLI, run `makefun check`, then submit with the
kit CLI using the connected make.fun account @xiashengwu1995 and wallet
6Gmi83JEPhpTXQgJCEAZzoRoPNjJyNQCMZTeT3Rq3gMb.
