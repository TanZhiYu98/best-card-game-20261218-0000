// Shot witness (run: node tools/shot-record.mjs). Finds the pinned seed for each end capture and prints the seven moves and final hash.
import { findShotSeed } from '../game/replay.js';
import { replayMoves, stateHash } from '../game/match.js';

for (const kind of ['win', 'loss']) {
  const found = findShotSeed(kind);
  if (!found) { console.log(`${kind}: no seed 41-2048 gives the verdict`); process.exitCode = 1; continue; }
  const { seed, moves, app } = found;
  const again = replayMoves({ seed, rivalId: 'sumi', firstPond: true }, moves);
  console.log(`${kind}: seed ${seed}, final ${app.match.scores.join('-')} (YOU-SUMI), by ${app.match.verdict.by}`);
  console.log(`  moves [slotA,laneA,slotB,laneB] x7: ${JSON.stringify(moves)}`);
  console.log(`  final hash ${stateHash(app.match)}, replay hash ${stateHash(again.match)} ${stateHash(app.match) === stateHash(again.match) ? 'match' : 'MISMATCH'}`);
}
