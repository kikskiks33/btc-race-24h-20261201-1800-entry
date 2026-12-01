[![make.fun](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/kikskiks33/btc-race-24h-20261201-1800-entry/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/kikskiks33/btc-race-24h-20261201-1800-entry/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)

# Four-hour drift rider — btc-race-24h-20261201-1800

A bot that trades cbBTC (Coinbase Wrapped BTC) against USDC, minute by minute,
in the [make.fun](https://make.fun/bounty/btc-race-24h-20261201-1800) 24-hour
race. It starts with $1,000 of paper money, long only, no leverage.

## The idea

One-minute bars are mostly noise with the occasional real move in them. A
round trip costs about 26 bps (4 bps fee + 2 bps slippage + your own price
impact on the pool), so trading every wiggle pays the pool more than it keeps.
This bot waits four whole hours: if the price is still 30 bps above where it
was 240 bars ago, that is a trend, not a twitch — buy everything. If that same
four-hour drift goes 30 bps negative while holding, the trend is done — sell
everything. No profit target, no trailing stop; both got shaken out by minute
noise in testing.

One wrinkle: a day with no trade at all fails the guardrail outright, even at
exactly $0. So with three hours left and nothing traded yet, the bot takes any
positive drift rather than finishing with an empty book.

## Results (dev window, official local grader)

- Net PnL: **+$28.49** (gate: > $0)
- Trades: **2** — one round trip: bought bar 241 at ~$58,927, sold bar 1172 at ~$60,827
- Max drawdown: **1.10%** (guardrail: ≤ 25%)
- Deterministic: two official runs give the same action log byte for byte

Generalization, tested on 60 resampled 24h windows built from the dev window's
own returns (240-minute blocks, drifts +2.5% / 0% / −2.5% per day):

- Up days: median +$18.82, won 16/20
- Flat days: median +$2.69, won 13/20
- Down days: median −$11.58, won 2/20 (long-only can't win a down day; it just loses the least)
- Worst drawdown across all 60 windows: 4.1%

## Files

- `main.ts` — the bot (Node 22, TypeScript, standard library only)
- `vendor/makefun-bars.ts` — the kit's protocol shim, byte-identical copy
