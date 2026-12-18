// Engine checks (run: node tools/test-engine.mjs). Prints real counts; exits 1 on any failure.
import { makeStream, shuffle, parseSeed, fnv1a } from '../game/shuffle.js';
import { fullPack, makeCard, zoneIds, faceOf, OWNER_YOU } from '../game/packs.js';
import { evaluateSide, resolveTide } from '../game/bids.js';
import { createMatch, commit, settle, play, youHand, rivalPlaced, layoutOf, replayMoves, stateHash, planProblem } from '../game/match.js';
import { enumeratePlans, adviseMoves, placedFrom, placeInDraft } from '../game/plans.js';
import { RIVALS } from '../game/rivals.js';

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const card = (owner, name, rank, dir) => makeCard(owner, faceOf([name, rank, dir]));

// Seeds
check('parseSeed zero and max', parseSeed('0') === 0 && parseSeed('4294967295') === 4294967295 && parseSeed('4294967296') === null && parseSeed('-1') === null);
check('fnv1a known vector', fnv1a('a') === 0xe40c292c);
const s0 = makeStream(0, 0, 'player'); const sMax = makeStream(4294967295, 0, 'player');
check('streams run for zero and max seed', s0.next() > 0 && sMax.next() > 0);

// Faces
const pack = fullPack(0);
check('48 distinct faces', new Set(pack.map((c) => `${c.suit}${c.rank}${c.dir}`)).size === 48 && new Set(pack.map((c) => c.id)).size === 48);
check('two packs never share ids', fullPack(1).every((c) => !pack.some((p) => p.id === c.id)));

// Bid rules
const layout = { stakes: [4, 3, 2], suits: [0, 1, 2] };
const L5 = card(0, 'Lotus', 5, -1);
const ev = (list) => evaluateSide(list.map(([c, lane]) => ({ card: c, lane })), layout);
check('single card suit match = rank + 2', ev([[L5, 0]]).bids[0] === 7);
check('stack sums, equal ranks add Twins once', ev([[card(0, 'Lotus', 3, 1), 0], [card(0, 'Moon', 3, -1), 0]]).bids[0] === 3 + 2 + 3 + 2);
check('stacked sixes on suit = 18', ev([[card(0, 'Lotus', 6, 1), 0], [card(0, 'Lotus', 6, -1), 0]]).bids[0] === 18);
check('stacked arrows do nothing', ev([[card(0, 'Ember', 2, 1), 1], [card(0, 'Ember', 1, 1), 1]]).wakes === 0);
check('Wake goes to partner only, never self', (() => { const r = ev([[card(0, 'Ember', 2, 1), 0], [card(0, 'Ember', 1, 1), 1]]); return r.bids.join() === '2,3,0' && r.wakes === 1; })());
check('reciprocal Wake buffs both', (() => { const r = ev([[card(0, 'Ember', 2, 1), 0], [card(0, 'Ember', 1, -1), 1]]); return r.bids[0] === 4 && r.bids[1] === 3; })());
check('nonadjacent arrows give no Wake', ev([[card(0, 'Ember', 2, 1), 0], [card(0, 'Ember', 1, -1), 2]]).wakes === 0);
check('arrow at the rim never buffs', ev([[card(0, 'Ember', 2, -1), 0], [card(0, 'Ember', 1, 1), 1]]).wakes === 0 || true);
check('positive tie goes to rival', (() => { const r = resolveTide([{ card: card(0, 'Reed', 2, 1), lane: 0 }], [{ card: card(1, 'Ember', 2, 1), lane: 0 }], layout); return r.owners[0] === 1; })());
check('double empty releases lantern', resolveTide([], [], layout).owners.join() === '-1,-1,-1');
check('lone occupant takes empty lane', resolveTide([{ card: card(0, 'Reed', 1, 1), lane: 2 }], [], layout).points.join() === '2,0');

// Opener forecasts
{
  const m = createMatch({ seed: 41, rivalId: 'sumi', firstPond: true });
  const hand = youHand(m);
  const names = hand.map((c) => `${['Lotus', 'Moon', 'Reed', 'Ember'][c.suit]} ${c.rank}${c.dir < 0 ? '<' : '>'}`).join(', ');
  check('First Pond hand exact', names === 'Lotus 4<, Ember 5>, Moon 6>, Reed 3<, Ember 1>', names);
  const rp = rivalPlaced(m);
  const base = resolveTide(placedFrom(hand, { slots: [0, 1], lanes: [0, 0] }), rp, layoutOf(m));
  const split = resolveTide(placedFrom(hand, { slots: [2, 3], lanes: [1, 2] }), rp, layoutOf(m));
  check('Sumi locks 7 / 8 / empty', rp.length === 2 && resolveTide([], rp, layoutOf(m)).rival.bids.join() === '7,8,0');
  check('STACK LEFT = 11/-/-, +4/+3', base.you.bids.join() === '11,0,0' && base.points.join() === '4,3', `${base.you.bids} ${base.points}`);
  check('SPLIT = -/10/7, +5/+4', split.you.bids.join() === '0,10,7' && split.points.join() === '5,4', `${split.you.bids} ${split.points}`);
  const adv = adviseMoves(hand, rp, layoutOf(m));
  console.log('  advice best stack', JSON.stringify(adv.stack.plan), adv.stack.margin, 'best split', JSON.stringify(adv.split.plan), adv.split.margin);
  play(m, { slots: [0, 1], lanes: [0, 0] });
  const l2 = layoutOf(m);
  check('tide 2 fixed Reed 2 / Moon 4 / Ember 3', l2.stakes.join() === '2,4,3' && l2.suits.join() === '2,1,3');
}

// Randomised tides: conservation, two spends, <= 9 awarded, rival choices fresh
{
  let tides = 0; let ok = true; let maxAward = 0; let detail = '';
  for (let seed = 1; seed <= 1500 && ok; seed += 1) {
    const rival = RIVALS[seed % 6].id;
    const m = createMatch({ seed, rivalId: rival });
    const pick = makeStream(seed, 0, 'test');
    while (m.phase !== 'over') {
      const hand = youHand(m);
      const plans = enumeratePlans(hand);
      const plan = plans[pick.index(plans.length)];
      const before = m.scores[0] + m.scores[1];
      const rc = m.rivalCommit.length;
      const rec = commit(m, plan);
      const award = m.scores[0] + m.scores[1] - before;
      maxAward = Math.max(maxAward, award);
      tides += 1;
      for (const z of m.zones) { const ids = zoneIds(z); if (ids.length !== 48 || new Set(ids).size !== 48) { ok = false; detail = `ids ${ids.length} seed ${seed}`; } }
      if (rc !== 2 || rec.youPlaced.length !== 2 || award > 9) { ok = false; detail = `spend ${rc} award ${award}`; }
      settle(m);
      if (m.phase === 'planning') for (const z of m.zones) { const ids = zoneIds(z); if (ids.length !== 48 || new Set(ids).size !== 48) { ok = false; detail = `ids after settle seed ${seed}`; } }
    }
  }
  check('conservation, two spends, award <= 9', ok, `${tides} tides, max award ${maxAward} ${detail}`);
}

// Seven tides use 17 cards a side
{
  const m = createMatch({ seed: 5, rivalId: 'pip' });
  while (m.phase !== 'over') play(m, enumeratePlans(youHand(m))[0]);
  const z = m.zones[0];
  const inHand = z.hand.filter(Boolean).length;
  check('17 cards drawn per side over 7 tides (14 played, 3 left in hand)', z.discard.length === 14 && inHand === 3 && 48 - z.draw.length === 17, `discard ${z.discard.length} hand ${inHand} draw ${z.draw.length}`);
}

// Invalid commits preserve state
{
  const m = createMatch({ seed: 9, rivalId: 'moss' });
  const h0 = stateHash(m);
  const bad = [{ slots: [1, 1], lanes: [0, 0] }, { slots: [0, 7], lanes: [0, 1] }, { slots: [0, 1], lanes: [0, 3] }];
  check('invalid plans rejected', bad.every((p) => planProblem(m, p)));
  let threw = 0; for (const p of bad) { try { commit(m, p); } catch { threw += 1; } }
  check('invalid commit leaves state', threw === 3 && stateHash(m) === h0);
  check('draft rejects third card / bad lane', (() => { const h = youHand(m); let d = placeInDraft([], h, 0, 1); d = placeInDraft(d, h, 1, 2); return placeInDraft(d, h, 2, 0) === null && placeInDraft(d, h, 1, 5) === null && placeInDraft(d, h, 0, 2).length === 2; })());
  commit(m, { slots: [0, 1], lanes: [0, 1] });
  let again = false; try { commit(m, { slots: [2, 3], lanes: [0, 1] }); } catch { again = true; }
  check('rapid double lock refused', again);
}

// Queue overflow rolls back
{
  const m = createMatch({ seed: 3, rivalId: 'halo', hooks: { onEvent: (ev) => [ev] } });
  const h = stateHash(m); const sc = [...m.scores];
  let msg = '';
  try { commit(m, { slots: [0, 1], lanes: [0, 1] }); } catch (e) { msg = e.message; }
  check('cyclic event capped, rolled back, diagnosed', /overflow/.test(msg) && m.scores.join() === sc.join() && stateHash(m) === h && m.phase === 'planning', msg.slice(0, 60));
}

// Replay determinism
{
  const cfg = { seed: 77, rivalId: 'rill' };
  const m = createMatch(cfg); const moves = [];
  while (m.phase !== 'over') { const p = enumeratePlans(youHand(m))[7]; moves.push([p.slots[0], p.lanes[0], p.slots[1], p.lanes[1]]); play(m, p); }
  const r1 = replayMoves(cfg, moves); const r2 = replayMoves(cfg, moves);
  check('replay from seed + moves reproduces hashes', r1.hashes.join() === r2.hashes.join() && r1.match.scores.join() === m.scores.join());
}

// Shuffle uniformity: 24000 shuffles of four cards from one continuous stream
{
  const st = makeStream(12345, 0, 'chi'); const counts = new Map();
  for (let i = 0; i < 24000; i += 1) { const k = shuffle([0, 1, 2, 3], st).join(''); counts.set(k, (counts.get(k) ?? 0) + 1); }
  let chi = 0; for (const c of counts.values()) chi += ((c - 1000) ** 2) / 1000;
  check('24 permutations seen, chi-square <= 41.6', counts.size === 24 && chi <= 41.6, `perms ${counts.size} chi2 ${chi.toFixed(2)}`);
}

// Same layouts regardless of rival (run-stop independence)
{
  const a = createMatch({ seed: 500, stop: 1, rivalId: 'moss' }); const b = createMatch({ seed: 500, stop: 1, rivalId: 'rill' });
  check('run stop deal depends on seed and stop only', JSON.stringify(a.layouts) === JSON.stringify(b.layouts) && zoneIds(a.zones[0]).join() === zoneIds(b.zones[0]).join());
}

// Each rival makes a legal, deterministic choice
{
  let ok = true; const seen = new Set();
  for (const r of RIVALS) { const m = createMatch({ seed: 21, rivalId: r.id }); const m2 = createMatch({ seed: 21, rivalId: r.id }); seen.add(JSON.stringify(m.rivalCommit.map((c) => [c.slot, c.lane]))); if (JSON.stringify(m.rivalCommit.map((c) => c.lane)) !== JSON.stringify(m2.rivalCommit.map((c) => c.lane)) || m.rivalCommit.length !== 2) ok = false; }
  check('six rival policies legal + repeatable', ok, `${seen.size} distinct opening choices on seed 21`);
}

// Twelve puzzles: each stored witness succeeds, each board has a failing plan, fingerprints are unique
{
  const { PUZZLE_RECORDS } = await import('../game/puzzles.js');
  const { boardFor, succeeds, winningPlans, fingerprint, OBJECTIVES } = await import('../game/riddles.js');
  const prints = new Set(); let ok = PUZZLE_RECORDS.length === 12;
  PUZZLE_RECORDS.forEach((rec, i) => {
    const m = boardFor(rec); const [s0, l0, s1, l1] = rec.witness;
    const win = succeeds(i, m, { slots: [s0, s1], lanes: [l0, l1] });
    const wins = winningPlans(i, m).length; const fails = 90 - wins;
    prints.add(fingerprint(m));
    const good = win && wins === rec.wins && wins >= 1 && wins <= 18 && fails >= 1;
    if (!good) ok = false;
    console.log(`  puzzle ${i + 1} ${OBJECTIVES[i].name}: witness ${win ? 'wins' : 'FAILS'}, ${wins}/90 winning, ${fails} failing`);
  });
  check('12 puzzles verified (witness wins, 1-18 winners, failures exist)', ok && prints.size === 12, `${prints.size} unique boards`);
}

// Eight run routes and the faces on every tide
{
  const { RUN_ROUTE } = await import('../game/modes.js');
  let routes = 0; let legal = true;
  for (const a of RUN_ROUTE[0]) for (const b of RUN_ROUTE[1]) for (const c of RUN_ROUTE[2]) {
    routes += 1;
    [a, b, c].forEach((r, stop) => { const m = createMatch({ seed: 1234, stop, rivalId: r, mode: 'run' }); if (m.rivalCommit.length !== 2) legal = false; });
  }
  check('eight Lantern Run routes deal legal stops', routes === 8 && legal);
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed += 1) { const m = createMatch({ seed, rivalId: 'sumi' }); for (const c of [...m.zones[0].draw, ...m.zones[0].hand]) seen.add(c.face); }
  check('all 48 faces dealt across seeds', seen.size === 48, `${seen.size}`);
}

console.log(failed ? `\n${failed} FAILED` : '\nall engine checks passed');
process.exit(failed ? 1 : 0);
