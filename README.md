[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/xiashengwu1995/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/xiashengwu1995/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Token Radar — pre-token protocols ranked by implied value

A token launch radar built from a frozen DefiLlama snapshot. It finds the protocols that
record no token, ranks them by what a launch would be worth, and shows a reader how to farm
each one. Entry for the make.fun bounty:
https://make.fun/bounty/token-radar-01

## The board

198 rows: all 40 protocols on the snapshot's watchlist, plus 158 early ones that pass the
watchlist's own test — no token recorded, not a wrapped, staked or bridged product of a token
that already trades, not a versioned pool, not an exchange — with no TVL floor, since the
floor is never a ceiling. The 416 protocols whose token already trades are set aside in a
separate Live view, shown with the market's own values.

## The value model (radar-2)

```
implied = TVL × category multiple × growth × maturity
```

- **Category multiple**: the median market-cap-to-TVL of the live protocols in the same
  snapshot's own category (at least 3 live names, clamped to 0.100x–1.000x); otherwise the
  global median across all live protocols, 0.223x. It is the market's own pricing of that
  kind of protocol, read from the same snapshot — no protocol name is ever special-cased.
- **Growth**: the protocol's 7-day TVL change, clamped to −60%…+120%, at half weight.
- **Maturity**: 0.600 for a brand-new protocol, rising to 1.000 after three years with no
  token; an unknown listing date counts as one year.

The dashboard prints the whole category-multiple table and the arithmetic behind every
row, so a reader can check any implied value by hand.

## The dashboard

A static page that runs offline: sortable and filterable board, a detail view for every
protocol with the model's breakdown and a six-step farm plan (each step states what it
costs and how long it takes), a Live token view, and the model page. No network, no
framework, no external resources.

## Files

- `main.ts` — reads `/input/snapshot.json`, writes `board.json`, `data.js`, the
  dashboard, the screenshots and `dossier.json`.
- `lib/model.ts` — the model: snapshot parsing, category multiples, implied values,
  farm plans, board validation.
- `dashboard/` — `index.html`, `app.css`, `app.js`.
- `vendor/makefun-board.ts` — the kit's dossier library, unchanged.
- `screenshots/` — 1-board (the board), 2-detail (a protocol's detail view),
  3-filtered (a filtered view), all real renders of this dashboard.

## Run it

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

Then open `out/dashboard/index.html` in a browser. It needs Node.js 22.18 or later.
