// Balance probe (run: node tools/probe.mjs [firstSeed lastSeed]). Random vs greedy players against all six rivals.
import { makeStream } from '../game/shuffle.js';
import { createMatch, commit, settle, youHand, rivalPlaced, layoutOf, scoreOpts } from '../game/match.js';
import { adviseMoves, isStack, isRealTrade, enumeratePlans } from '../game/plans.js';
import { resolveTide } from '../game/bids.js';
import { RIVALS } from '../game/rivals.js';

const [from, to] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 500)];

// Third argument overrides the rival per-lane bonus so candidate fixes can be compared without editing code.
const bonusEnv = process.argv[4] === undefined ? {} : { laneBonus: Number(process.argv[4]) };

function playOne(cfg, policy) {
  const m = createMatch({ ...cfg, ...bonusEnv });
  const pick = makeStream(cfg.seed, 9, `probe-${policy}`);
  const s = { tides: 0, you: 0, foe: 0, denied: 0, stacks: 0, wakes: 0, trades: 0, onSuggestion: 0 };
  while (m.phase !== 'over') {
    const hand = youHand(m); const layout = layoutOf(m); const rp = rivalPlaced(m); const opts = scoreOpts(m);
    const adv = adviseMoves(hand, rp, layout, opts);
    let plan;
    if (policy === 'greedy') plan = adv.best.plan;
    else { const all = enumeratePlans(hand); plan = all[pick.index(all.length)]; }
    const rec = commit(m, plan);
    const unopposed = resolveTide([], rp, layout, opts).points[1];
    s.tides += 1; s.you += rec.result.points[0]; s.foe += rec.result.points[1]; s.denied += unopposed - rec.result.points[1];
    if (isStack(plan)) s.stacks += 1;
    if (rec.result.you.wakes > 0) s.wakes += 1;
    if (isRealTrade(adv)) s.trades += 1;
    if ((adv.stack && JSON.stringify(adv.stack.plan) === JSON.stringify(plan)) || (adv.split && JSON.stringify(adv.split.plan) === JSON.stringify(plan))) s.onSuggestion += 1;
    settle(m);
  }
  return { win: m.verdict.winner === 0, margin: m.scores[0] - m.scores[1], s };
}

function run(label, mkCfg, policy) {
  const agg = { n: 0, wins: 0, margin: 0, tides: 0, you: 0, foe: 0, denied: 0, stacks: 0, wakes: 0, trades: 0, onSuggestion: 0 };
  for (let seed = from; seed <= to; seed += 1) {
    const r = playOne(mkCfg(seed), policy);
    agg.n += 1; agg.wins += r.win ? 1 : 0; agg.margin += r.margin;
    for (const k of ['tides', 'you', 'foe', 'denied', 'stacks', 'wakes', 'trades', 'onSuggestion']) agg[k] += r.s[k];
  }
  const f = (x, d = 2) => x.toFixed(d);
  console.log(`${label.padEnd(18)} ${policy.padEnd(6)} win ${f(100 * agg.wins / agg.n, 1)}%  pts/tide you ${f(agg.you / agg.tides)} foe ${f(agg.foe / agg.tides)}  denied ${f(agg.denied / agg.tides)}  margin ${f(agg.margin / agg.n)}  stack ${f(100 * agg.stacks / agg.tides, 1)}%  wake ${f(100 * agg.wakes / agg.tides, 1)}%  trade ${f(100 * agg.trades / agg.tides, 1)}%  onSuggestion ${f(100 * agg.onSuggestion / agg.tides, 1)}%`);
  return agg;
}

const pooled = { random: { n: 0, wins: 0 }, greedy: { n: 0, wins: 0, tides: 0, stacks: 0, wakes: 0, trades: 0 } };
for (const rival of RIVALS) {
  for (const policy of ['random', 'greedy']) {
    const a = run(rival.name, (seed) => ({ seed, rivalId: rival.id }), policy);
    pooled[policy].n += a.n; pooled[policy].wins += a.wins;
    if (policy === 'greedy') for (const k of ['tides', 'stacks', 'wakes', 'trades']) pooled.greedy[k] += a[k];
  }
}
const g = pooled.greedy; const r = pooled.random;
console.log(`\nPOOLED fresh duels (seeds ${from}-${to}): greedy ${(100 * g.wins / g.n).toFixed(1)}%  random ${(100 * r.wins / r.n).toFixed(1)}%  gap ${(100 * (g.wins / g.n - r.wins / r.n)).toFixed(1)} pts  trades ${(100 * g.trades / g.tides).toFixed(1)}%  stacks ${(100 * g.stacks / g.tides).toFixed(1)}%  wake ${(100 * g.wakes / g.tides).toFixed(1)}%`);
console.log('targets: greedy 55-90%, gap >= 20, trades >= 15%, stacks >= 10%, wake >= 10%');
const fp = run('First Pond (Sumi)', (seed) => ({ seed, rivalId: 'sumi', firstPond: true }), 'greedy');
console.log(`First Pond greedy win ${(100 * fp.wins / fp.n).toFixed(1)}% (target >= 60%)`);
run('First Pond (Sumi)', (seed) => ({ seed, rivalId: 'sumi', firstPond: true }), 'random');
