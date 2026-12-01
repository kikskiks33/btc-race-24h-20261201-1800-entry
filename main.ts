// A slow bot for a fast market.
//
// cbBTC on a one-minute chart is mostly noise with the occasional real move
// in it. I tried the obvious stuff first — jumping on every 30- or 60-minute
// wiggle — and it just bled money: a full round trip costs about 26 bps once
// you add the 4 bps fee, the 2 bps of slippage and the dent you make in the
// pool yourself, so you need a move worth catching before you bother.
//
// What actually held up, on the dev window and on a pile of resampled days I
// cooked up from it, was waiting four whole hours. If the price is still 30
// bps above where it was 240 bars ago, that is a trend, not a twitch — buy the
// lot. If that same four-hour drift goes 30 bps negative while I'm holding,
// the trend is done — sell the lot. No profit target, no trailing stop. I tried
// both; the tight stops just got shaken out by ordinary minute noise and the
// targets cut the good trades short.
//
// One more wrinkle: a day where I never trade at all fails the guardrail
// outright, even at exactly $0. So if I get to three hours from the end and
// still haven't bought anything, I'll take any positive drift at all rather
// than finish with an empty book. If the drift is negative all day, cash is
// the right answer and I stay out.
//
// Nothing in here looks at the clock, the environment or a random number —
// just the closes I've seen and whether a buy of mine ever filled — so the
// same bars always give the same orders.

import { runBars, type BarsState, type Batch, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const TICKER = 'CBBTC';

// Four hours of one-minute bars. Long enough to tell a trend from noise,
// short enough to still catch most of a day's move.
const LOOKBACK = 240;
// In and out on a 30 bps four-hour drift, either way.
const DRIFT_TO_TRADE_BPS = 30;
// Three hours left, nothing traded yet: any positive drift will do.
const LAST_CHANCE_BAR = 1260;
// Never pay more than 1.5% past the close an order was decided on; a bigger
// one-minute jump gets refused and retried next bar instead of filled silly.
const SLIPPAGE_CAP_BPS = 150;

// Every close I've been sent, oldest first. Raw price units are fine — the
// scale cancels out when you divide one close by another.
const closesSoFar: number[] = [];
// Turns true the first time one of my buys actually fills.
let gotInOnce = false;

/** Four-hour drift ending at the latest close, in basis points. */
function fourHourDrift(): number | null {
  if (closesSoFar.length <= LOOKBACK) return null;
  const latest = closesSoFar[closesSoFar.length - 1]!;
  const fourHoursAgo = closesSoFar[closesSoFar.length - 1 - LOOKBACK]!;
  return ((latest - fourHoursAgo) / fourHoursAgo) * 10_000;
}

await runBars({
  onBatch(state: BarsState, batch: Batch) {
    // First, see if last bar's orders actually filled.
    for (const fill of batch.fills) {
      if (fill.side === 'buy' && fill.status === 'filled') gotInOnce = true;
    }
    for (const bar of batch.bars) {
      if (bar.symbol === TICKER) closesSoFar.push(Number(bar.c));
    }

    // Warm-up bars are just history; the replay refuses any order on them.
    if (state.warmingUp) return [];

    const drift = fourHourDrift();
    if (drift === null) return [];

    const holding = state.positions.get(TICKER);
    if (holding !== undefined) {
      if (drift < -DRIFT_TO_TRADE_BPS) {
        // The four-hour drift turned against me — out, all of it.
        const out: SellInput = { side: 'sell', symbol: TICKER, qty: holding.qty, max_slippage_bps: SLIPPAGE_CAP_BPS };
        return [out];
      }
      return [];
    }

    // Flat. A proven four-hour drift means ride it with everything.
    if (drift > DRIFT_TO_TRADE_BPS) {
      const inn: BuyInput = { side: 'buy', symbol: TICKER, notional_quote_units: state.cash, max_slippage_bps: SLIPPAGE_CAP_BPS };
      return [inn];
    }

    // Late in the day, still flat, never traded: take any positive drift
    // rather than end on zero trades.
    if (!gotInOnce && closesSoFar.length >= LAST_CHANCE_BAR && drift > 0) {
      const inn: BuyInput = { side: 'buy', symbol: TICKER, notional_quote_units: state.cash, max_slippage_bps: SLIPPAGE_CAP_BPS };
      return [inn];
    }

    return [];
  },
});
