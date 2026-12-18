// The table: lays out both hands, the three lanterns, targets, bid forecasts, move buttons and the lock bell.
import { INK, LIGHT, SERIF, SANS, GOLD, IVORY, SUIT_NAMES, suitMark, koi, arrow, drawCard, drawBack, lantern, portrait, roundRect } from './koi.js';
import { rivalById } from './rivals.js';
import { youHand, layoutOf, rivalDisplayHand } from './match.js';
import { adviceFor, previewOf, isBusy } from './modes.js';
import { OBJECTIVES, progressText } from './riddles.js';
import { PUZZLES } from './riddles.js';
import { describeParts } from './bids.js';
import { splitName, placedFrom, isStack } from './plans.js';
import { dealPose, resolveFrame, lerp, clamp01 } from './motion.js';
import { evaluateSide } from './bids.js';

export const COL = [403, 640, 877];
export const HAND_X = (i) => 265 + i * 150;
export const HAND_Y = 522;
const RIVAL_X = (i) => 272 + i * 150;
const LANE_KEY = ['A', 'S', 'D'];
const LANE_NAMES = ['LEFT', 'MIDDLE', 'RIGHT'];

/** Draw text with an optional dark outline; font is "weight size family". */
export function text(g, str, x, y, size, color = IVORY, align = 'left', family = SANS, outline = null) {
  g.font = `bold ${size}px ${family}`; g.textAlign = align; g.textBaseline = 'alphabetic';
  if (outline) { g.lineWidth = Math.max(3, size / 9); g.strokeStyle = outline; g.lineJoin = 'round'; g.strokeText(str, x, y); }
  g.fillStyle = color; g.fillText(str, x, y);
}

/** Register a hit region for pointer picking and Tab traversal. Later regions sit above earlier ones when picking. */
export function reg(app, id, x, y, w, h, label) { app.regions.push({ id, x, y, w, h, label }); }
const lit = (app, id) => app.hover === id || app.focus === id;

/** A raised button; focus and hover draw the same gold ring. Returns nothing: registers its region. */
export function button(g, app, id, label, x, y, w, h, opts = {}) {
  const on = lit(app, id) && !opts.disabled;
  g.save(); g.globalAlpha = opts.disabled ? 0.45 : 1;
  g.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(g, x + 3, y + 5, w, h, 14); g.fill();
  g.fillStyle = opts.fill ?? IVORY; roundRect(g, x, y - (on ? 4 : 0), w, h, 14); g.fill();
  g.lineWidth = on ? 6 : 3; g.strokeStyle = on ? '#ffe28a' : (opts.edge ?? '#7b5a1e'); g.stroke();
  text(g, label, x + w / 2, y - (on ? 4 : 0) + h / 2 + (opts.size ?? 28) * 0.35, opts.size ?? 28, opts.color ?? '#23140f', 'center', opts.family ?? SANS);
  g.restore();
  reg(app, id, x, y, w, h, opts.aria ?? label);
}

/** A mini tile: rank, suit mark and arrow inside box x,y,w,h, for pools and move buttons. */
function tile(g, card, x, y, w, h, dim = 1) {
  g.save(); g.globalAlpha = dim; g.fillStyle = IVORY; roundRect(g, x, y, w, h, 7); g.fill(); g.strokeStyle = INK[card.suit]; g.lineWidth = 3; g.stroke();
  text(g, String(card.rank), x + 5, y + h * 0.58, h * 0.6, INK[card.suit], 'left', SERIF);
  suitMark(g, card.suit, x + w * 0.76, y + h * 0.3, h * 0.2, INK[card.suit]);
  arrow(g, x + w / 2, y + h * 0.84, w * 0.7, h * 0.2, card.dir, INK[card.suit]);
  g.restore();
}

/** Wrap text to a pixel width, one text() call per line. */
function wrapLines(g, str, x, y, w, lh, size, color) {
  g.font = `bold ${size}px ${SANS}`; let line = ''; let n = 0;
  for (const word of str.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > w && line) { text(g, line, x, y + n * lh, size, color); n += 1; line = word; g.font = `bold ${size}px ${SANS}`; } else line = test;
  }
  text(g, line, x, y + n * lh, size, color);
}

function plaque(g, x, y, w, h) {
  g.fillStyle = 'rgba(2,20,26,0.82)'; roundRect(g, x, y, w, h, 16); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke();
}

/** Scores to show: rolled from before to after during resolution. */
function shownScores(app, frame) {
  const m = app.match; const r = app.anim.resolve;
  if (!r) return m.scores;
  return [Math.round(lerp(r.rec.before.scores[0], r.rec.after[0], frame.roll)), Math.round(lerp(r.rec.before.scores[1], r.rec.after[1], frame.roll))];
}

export function drawTable(g, app) {
  const m = app.match; const layout = layoutOf(m); const rival = rivalById(m.rivalId);
  const resolving = app.anim.resolve; const frame = resolving ? resolveFrame(app.now - resolving.t0, app.reduced) : null;
  const rec = resolving?.rec;
  const scores = shownScores(app, frame);
  const rivalHand = rivalDisplayHand(m);
  const hand = youHand(m);
  const preview = previewOf(app);
  const planning = m.phase === 'planning' && !resolving;
  const dealt = app.anim.dealt; const dealElapsed = dealt ? app.now - dealt.t0 : Infinity;
  const riddle = app.mode === 'riddle' ? PUZZLES[app.riddle.index] : null;

  // ---- top band: rival plaque, five rival cards, tide plaque
  plaque(g, 24, 20, 226, 170);
  portrait(g, rival.id, 62, 62, 30, rival.color);
  text(g, rival.name.toUpperCase(), 104, 58, 32, IVORY);
  text(g, '• SCORE', 104, 84, 24, GOLD);
  text(g, String(scores[1]), 38, 150, 70, IVORY, 'left', SERIF, '#06161a');
  text(g, rival.habit, 38, 180, 20, '#bfe3df');
  if (m.laneBonus && !m.firstPond) text(g, `+${m.laneBonus}/lane`, 238, 142, 24, '#ffb08a', 'right');
  const locked = new Map(m.rivalCommit.map((c) => [c.slot, c]));
  rivalHand.forEach((card, i) => {
    if (!card) return;
    const lock = locked.get(i);
    const k = dealt?.rival ? i : 0;
    const pose = dealt?.rival ? dealPose(dealElapsed, k, { x: 120, y: 90 }, { x: RIVAL_X(i), y: 26 }, app.reduced) : null;
    const y = 26 + (lock ? 10 : 0);
    if (pose && !pose.done && !app.reduced) { drawPosed(g, card, pose, 126, 158); return; }
    const sweep = frame && lock ? frame.sweep : 0;
    g.save(); g.globalAlpha = 1 - sweep;
    drawCard(g, card, RIVAL_X(i), y + sweep * 40, 126, 158);
    if (lock) {
      g.strokeStyle = GOLD; g.lineWidth = 5; roundRect(g, RIVAL_X(i) - 2, y - 2, 130, 162, 12); g.stroke();
      g.fillStyle = '#10151a'; roundRect(g, RIVAL_X(i) + 6, y + 64, 114, 36, 8); g.fill();
      text(g, `LOCK ${LANE_KEY[lock.lane]}`, RIVAL_X(i) + 63, y + 90, 24, '#ffe28a', 'center');
    }
    g.restore();
  });
  plaque(g, 1030, 20, 226, 170);
  text(g, `TIDE ${Math.min(m.tide + 1, m.tides)}/${m.tides}`, 1143, 66, 40, IVORY, 'center', SERIF);
  text(g, riddle ? 'RIDDLE' : app.mode === 'run' ? `RUN STOP ${app.run.stop + 1}/3` : m.firstPond ? 'FIRST POND' : 'FRESH DEAL', 1143, 98, 24, GOLD, 'center');
  button(g, app, 'help', '?', 1042, 120, 64, 52, { size: 32, aria: 'Rules help' });
  button(g, app, 'mute', app.prefs.muted ? '♪×' : '♪', 1118, 120, 64, 52, { size: 30, aria: app.prefs.muted ? 'Unmute' : 'Mute' });
  button(g, app, 'menu', '≡', 1194, 120, 50, 52, { size: 34, aria: 'Pause' });
  text(g, 'KOIWAKE', 640, 13, 13, GOLD, 'center', SERIF);

  // ---- centre band: lanterns, rival strips, pools, wake
  const rivalSide = rivalPreview(app);
  for (let l = 0; l < 3; l += 1) {
    const cx = COL[l]; const stake = layout.stakes[l]; const suit = layout.suits[l];
    const owner = rec && frame.lanes[l] >= 1 ? rec.result.owners[l] : null;
    const flip = rec ? clamp01(frame.lanes[l]) : 1;
    // rival strip
    g.fillStyle = '#9d1f1c'; roundRect(g, cx - 100, 208, 200, 38, 10); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke();
    const occupied = rivalSide.occupied[l];
    text(g, `${rival.name.toUpperCase()} ${occupied ? rivalSide.bids[l] : '–'}`, cx, 236, 28, IVORY, 'center');
    reg(app, `bid:r:${l}`, cx - 100, 208, 200, 38, `${rival.name} bid ${rivalSide.bids[l]} on lantern ${LANE_NAMES[l]}`);
    let bx = cx - (rivalSide.parts[l].filter((p) => p.kind === 'rank').length - 1) * 16;
    for (const p of rivalSide.parts[l]) {
      if (p.kind !== 'rank') continue;
      g.fillStyle = IVORY; g.beginPath(); g.arc(bx, 262, 12, 0, 7); g.fill(); text(g, String(p.src), bx, 268, 16, '#23140f', 'center'); bx += 32;
    }
    // lantern
    g.save(); g.translate(cx, 338); g.scale(0.8 * (0.2 + 0.8 * Math.abs(Math.cos(flip * Math.PI))), 0.8); g.translate(-cx, -338);
    lantern(g, cx, 338, suit, stake, 1, owner === -1);
    g.restore();
    text(g, 'PTS', cx + 62, 398, 24, '#ffe9a8', 'left', SANS, '#2a0a0a');
    suitMark(g, suit, cx - 92, 292, 17, LIGHT[suit]);
    // verdict mark beside the lantern
    if (owner !== null) verdictMark(g, cx + 84, 300, owner);
    // landing pool
    g.fillStyle = 'rgba(3,26,32,0.9)'; roundRect(g, cx - 100, 424, 200, 58, 12); g.fill();
    g.strokeStyle = (app.sel !== null || lit(app, `pool:${l}`)) && planning ? '#ffe28a' : IVORY; g.lineWidth = lit(app, `pool:${l}`) ? 5 : 3; g.stroke();
    text(g, LANE_KEY[l], cx - 84, 462, 30, GOLD, 'center');
    const placed = rec ? rec.youPlaced : preview?.placed ?? [];
    const here = placed.filter((p) => p.lane === l);
    for (let s = 0; s < 2; s += 1) {
      const sx = cx - 62 + s * 56;
      g.strokeStyle = 'rgba(251,243,223,0.35)'; g.lineWidth = 2; roundRect(g, sx, 430, 50, 46, 6); g.stroke();
      if (here[s]) tile(g, here[s].card, sx, 430, 50, 46);
    }
    const mine = rec ? rec.result.you : preview?.result.you;
    const yourBid = mine && mine.occupied[l] ? mine.bids[l] : null;
    text(g, yourBid === null ? '–' : String(yourBid), cx + 82, 466, 44, '#ffe28a', 'center', SERIF, '#06161a');
    reg(app, `pool:${l}`, cx - 100, 424, 200, 58, `Lantern ${LANE_NAMES[l]} ${LANE_KEY[l]}, ${stake} points ${SUIT_NAMES[suit]}`);
    reg(app, `bid:y:${l}`, cx + 50, 428, 50, 50, `Your bid on ${LANE_NAMES[l]}`);
    if (mine && mine.parts[l].some((p) => p.kind === 'wake')) { g.fillStyle = 'rgba(255,226,138,0.9)'; text(g, '+2', cx + 100, 422, 26, '#ffe28a', 'center', SANS, '#06161a'); }
  }
  drawWake(g, app, preview, rec);
  // tooltip-free breakdown line for the hovered or focused total
  text(g, breakdownLine(app, preview, rec, rival), 640, 505, 24, '#ffe9a8', 'center', SANS, '#06161a');

  // left margin: rules
  const rules = ['High bid wins', 'Match suit +2', 'Aim at ally +2', 'Twins +2', `${rival.name} wins ties`];
  rules.forEach((t, i) => text(g, t, 30, 236 + i * 34, 24, i === 4 ? '#ffb08a' : IVORY));
  g.strokeStyle = GOLD; g.lineWidth = 2; g.strokeRect(34, 420, 70, 40); g.strokeRect(112, 420, 70, 40);
  arrow(g, 69, 440, 44, 22, 1, '#ffe28a'); arrow(g, 147, 440, 44, 22, -1, '#ffe28a');
  g.beginPath(); g.moveTo(103, 440); g.lineTo(113, 440); g.stroke();
  text(g, 'WAKE', 108, 482, 24, GOLD, 'center');

  // right margin: NEXT and forecast
  text(g, riddle ? 'GOAL' : m.tide + 1 < m.tides ? 'NEXT' : 'LAST TIDE', 1040, 236, 24, GOLD);
  if (riddle) wrapLines(g, riddle.goal, 1040, 270, 210, 30, 24, IVORY);
  else if (m.tide + 1 < m.tides) {
    const nx = m.layouts[m.tide + 1];
    for (let l = 0; l < 3; l += 1) {
      suitMark(g, nx.suits[l], 1064 + l * 70, 276, 17, LIGHT[nx.suits[l]]);
      text(g, String(nx.stakes[l]), 1064 + l * 70, 328, 40, IVORY, 'center', SERIF, '#06161a');
    }
  } else text(g, `4s ${m.prizes[0][4]}–${m.prizes[1][4]}  3s ${m.prizes[0][3]}–${m.prizes[1][3]}`, 1040, 276, 24, IVORY);
  forecast(g, app, preview, rival, rec);

  // ---- lower band
  plaque(g, 24, 520, 226, 182);
  text(g, 'YOU • SCORE', 36, 552, 24, GOLD);
  text(g, String(scores[0]), 38, 622, 76, IVORY, 'left', SERIF, '#06161a');
  const casts = 2 - app.draft.length;
  for (let c = 0; c < 2; c += 1) {
    g.fillStyle = c < casts ? '#d9a441' : '#4a4030'; g.beginPath(); g.arc(54 + c * 46, 664, 19, 0, 7); g.fill();
    g.strokeStyle = '#6b4a14'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#06282f'; g.fillRect(49 + c * 46, 659, 10, 10);
  }
  text(g, `${casts}/2 CASTS`, 128, 673, 24, IVORY);
  reg(app, 'casts', 36, 640, 210, 48, `${casts} of 2 casts left`);

  hand.forEach((card, i) => {
    const x = HAND_X(i); const staged = app.draft.find((d) => d.slot === i);
    const hot = planning && lit(app, `card:${i}`); const selected = app.sel === i;
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 67, HAND_Y + 176, 62, 7, 0, 0, 7); g.fill();
    g.fillStyle = selected ? '#ffe28a' : 'rgba(2,20,26,0.9)'; g.beginPath(); g.arc(x + 67, 700, 12, 0, 7); g.fill();
    text(g, String(i + 1), x + 67, 707, 18, selected ? '#23140f' : IVORY, 'center');
    if (!card) return;
    const pose = dealt && dealt.slots.includes(i) ? dealPose(dealElapsed, dealt.slots.indexOf(i), { x: 150, y: 600 }, { x, y: HAND_Y }, app.reduced) : null;
    if (pose && !pose.done && !app.reduced) { drawPosed(g, card, pose, 134, 170); return; }
    const lift = (hot || selected) && !staged ? -9 : 0;
    if (app.drag?.slot === i) { g.save(); g.globalAlpha = 0.35; drawCard(g, card, x, HAND_Y, 134, 170); g.restore(); return; }
    drawCard(g, card, x, HAND_Y + lift, 134, 170, staged ? 0.32 : 1);
    if (staged) { g.fillStyle = '#10151a'; roundRect(g, x + 30, HAND_Y + 62, 74, 44, 8); g.fill(); text(g, `→ ${LANE_KEY[staged.lane]}`, x + 67, HAND_Y + 94, 32, '#ffe28a', 'center'); }
    if (selected || hot) { g.strokeStyle = '#ffe28a'; g.lineWidth = 5; roundRect(g, x - 2, HAND_Y + lift - 2, 138, 174, 13); g.stroke(); }
    reg(app, `card:${i}`, x, HAND_Y, 134, 170, `Card ${i + 1}: ${SUIT_NAMES[card.suit]} ${card.rank} ${card.dir < 0 ? 'left' : 'right'}${staged ? ', staged' : ''}`);
  });
  if (app.drag) drawCard(g, hand[app.drag.slot], app.drag.x - 67, app.drag.y - 85, 134, 170);

  lockBell(g, app, planning);
  button(g, app, 'undo', 'UNDO  Z', 1048, 664, 190, 38, { size: 24, disabled: !app.undo.length || !planning, fill: '#d8c9a4' });

  // ---- bottom band: move buttons (hidden in riddles, where the goal and progress take the space)
  if (riddle) riddleStrip(g, app, riddle, preview);
  else moveButtons(g, app, rival, planning);
}

/** A card mid-deal at its animated pose: flips by squeezing width, back until halfway. */
function drawPosed(g, card, pose, w, h) {
  if (pose.hidden) return;
  g.save(); g.translate(pose.x + w / 2, pose.y + h / 2); g.rotate(pose.rot); g.scale(pose.sx, 1);
  if (pose.faceUp) drawCard(g, card, -w / 2, -h / 2, w, h); else drawBack(g, -w / 2, -h / 2, w, h);
  g.restore();
}

/** The rival's current bids as an evaluator result (with the lane bonus shown when on). */
function rivalPreview(app) {
  const m = app.match; const rec = app.anim.resolve?.rec;
  if (rec) return rec.result.rival;
  const layout = layoutOf(m);
  const placed = m.rivalCommit.map(({ card, lane }) => ({ card, lane }));
  return evaluateSide(placed, layout, { laneBonus: m.laneBonus });
}

function verdictMark(g, x, y, owner) {
  g.save(); g.translate(x, y);
  if (owner === 1) { g.fillStyle = '#c0281f'; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill(); g.fillStyle = IVORY; g.beginPath(); g.moveTo(-12, -6); g.lineTo(12, -6); g.lineTo(0, 14); g.fill(); }
  else if (owner === 0) { g.fillStyle = GOLD; g.fillRect(-2, -28, 4, 56); g.beginPath(); g.moveTo(2, -28); g.lineTo(28, -14); g.lineTo(2, 0); g.fill(); }
  else { g.strokeStyle = IVORY; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 20, 0, 7); g.stroke(); }
  g.restore();
}

function drawWake(g, app, preview, rec) {
  const side = rec ? rec.result.you : preview?.result.you;
  const placed = rec ? rec.youPlaced : preview?.placed;
  if (!side || !placed || placed.length !== 2 || placed[0].lane === placed[1].lane) return;
  const t = app.reduced ? 1 : 0.6 + 0.4 * Math.sin(app.now / 160);
  for (let i = 0; i < 2; i += 1) {
    const me = placed[i]; const other = placed[1 - i];
    if (me.lane + me.card.dir !== other.lane) continue;
    g.strokeStyle = `rgba(255,226,138,${t})`; g.lineWidth = 6; g.setLineDash([14, 8]);
    g.beginPath(); g.moveTo(COL[me.lane] + me.card.dir * 40, 402); g.quadraticCurveTo((COL[me.lane] + COL[other.lane]) / 2, 392, COL[other.lane] - me.card.dir * 40, 402); g.stroke(); g.setLineDash([]);
    arrow(g, (COL[me.lane] + COL[other.lane]) / 2, 396, 40, 24, me.card.dir, '#ffe28a');
  }
}

function breakdownLine(app, preview, rec, rival) {
  const id = app.hover?.startsWith('bid:') ? app.hover : app.focus?.startsWith?.('bid:') ? app.focus : null;
  if (id) {
    const [, side, lane] = id.split(':'); const l = Number(lane);
    const res = side === 'y' ? (rec ? rec.result.you : preview?.result.you) : rivalPreview(app);
    if (res && res.occupied[l]) return `${side === 'y' ? 'YOU' : rival.name.toUpperCase()} ${LANE_NAMES[l]}: ${describeParts(res.parts[l])} = ${res.bids[l]}`;
    return `${side === 'y' ? 'YOU' : rival.name.toUpperCase()} ${LANE_NAMES[l]}: nothing placed`;
  }
  if (rec) return rec.result.points[0] === rec.result.points[1] ? 'Even tide' : `You ${rec.result.points[0]} • ${rival.name} ${rec.result.points[1]} this tide`;
  if (app.draft.length === 0) return app.sel === null ? 'Play 2 cards: pick a card, then a lantern' : `Card ${app.sel + 1}: choose a lantern A S D`;
  return app.draft.length === 1 ? 'Play 1 more' : 'Ready: ring the bell';
}

function forecast(g, app, preview, rival, rec) {
  if (rec) { text(g, `YOU +${rec.result.points[0]}`, 1040, 420, 28, '#ffe28a'); text(g, `${rival.name.toUpperCase()} +${rec.result.points[1]}`, 1040, 456, 28, '#ffb08a'); return; }
  if (!preview) {
    const un = rivalPreview(app); const m = app.match; const layout = layoutOf(m);
    const free = [0, 1, 2].reduce((n, l) => n + (un.occupied[l] ? layout.stakes[l] : 0), 0);
    text(g, 'At risk', 1040, 400, 24, GOLD); text(g, `${rival.name.toUpperCase()} +${free}`, 1040, 440, 32, '#ffb08a'); text(g, 'if unopposed', 1040, 470, 24, '#ffb08a'); return;
  }
  const r = preview.result;
  text(g, app.draft.length < 2 ? 'Provisional' : 'Forecast', 1040, 400, 24, GOLD);
  text(g, `YOU +${r.points[0]}`, 1040, 436, 28, '#ffe28a'); text(g, `${rival.name.toUpperCase()} +${r.points[1]}`, 1040, 470, 28, '#ffb08a');
}

function lockBell(g, app, planning) {
  const ready = app.draft.length === 2 && planning; const on = lit(app, 'lock') && ready;
  g.save(); g.translate(1143, 592 - (on ? 4 : 0));
  g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(0, 70, 86, 10, 0, 0, 7); g.fill();
  g.fillStyle = ready ? '#e8b640' : '#7a6a42'; g.strokeStyle = on ? '#fff0b0' : '#5d4210'; g.lineWidth = on ? 7 : 4;
  g.beginPath(); g.moveTo(-86, 62); g.bezierCurveTo(-80, 10, -66, 6, -50, -22); g.bezierCurveTo(-40, -52, 40, -52, 50, -22); g.bezierCurveTo(66, 6, 80, 10, 86, 62); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = ready ? '#ffe9a0' : '#a8996a'; g.beginPath(); g.arc(0, 66, 11, 0, 7); g.fill();
  const label = app.draft.length === 0 ? 'PLAY 2' : app.draft.length === 1 ? 'PLAY 1 MORE' : 'LOCK IN';
  text(g, label, 0, 28, app.draft.length === 1 ? 24 : 30, '#23140f', 'center');
  if (ready) text(g, 'ENTER', 0, 52, 24, '#5d3a0e', 'center');
  g.restore();
  reg(app, 'lock', 1057, 540, 172, 120, ready ? 'Lock in your two cards' : 'Lock in: stage two cards first');
}

function moveButtons(g, app, rival, planning) {
  const adv = adviceFor(app); const hand = youHand(app.match);
  const slots = [{ key: 'stack', x: 24 }, { key: 'split', x: 648 }];
  for (const s of slots) {
    const row = adv?.[s.key];
    const id = `move:${s.key}`;
    if (!row) { button(g, app, id, s.key === 'stack' ? 'STACK' : 'SPLIT', s.x, 714, 608, 72, { disabled: true }); continue; }
    const plan = row.plan; const on = lit(app, id) && planning; const selected = app.suggestion === s.key;
    const label = isStack(plan) ? `STACK ${LANE_NAMES[plan.lanes[0]]}` : splitName(plan, hand);
    g.save(); g.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(g, s.x + 3, 719, 608, 72, 14); g.fill();
    g.fillStyle = '#e9dcb8'; roundRect(g, s.x, 714 - (on ? 3 : 0), 608, 72, 14); g.fill();
    g.strokeStyle = selected ? '#06a888' : on ? '#ffe28a' : '#7b5a1e'; g.lineWidth = selected || on ? 7 : 3; g.stroke();
    text(g, label, s.x + 16, 758, 26, '#23140f');
    if (selected) text(g, 'STAGED', s.x + 16, 782 - 1, 16, '#06684f');
    const placed = placedFrom(hand, plan);
    for (let l = 0; l < 3; l += 1) {
      const bx = s.x + 196 + l * 78; g.strokeStyle = '#8b7a52'; g.lineWidth = 2; roundRect(g, bx, 722, 72, 56, 6); g.stroke();
      const here = placed.filter((p) => p.lane === l);
      here.forEach((p, k) => (here.length === 2 ? tile(g, p.card, bx + 2 + k * 35, 724, 33, 52) : tile(g, p.card, bx + 12, 724, 48, 52)));
    }
    text(g, `YOU +${row.own}`, s.x + 440, 745, 26, '#0b5e3f'); text(g, `${rival.name.toUpperCase()} +${row.foe}`, s.x + 440, 775, 24, '#9d1f1c');
    g.restore();
    reg(app, id, s.x, 714, 608, 72, `${label}. You +${row.own}, ${rival.name} +${row.foe}`);
  }
}

function riddleStrip(g, app, riddle, preview) {
  g.fillStyle = 'rgba(2,20,26,0.88)'; roundRect(g, 24, 714, 1232, 72, 14); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke();
  text(g, `${riddle.index + 1}. ${riddle.name.toUpperCase()}`, 44, 744, 26, GOLD);
  text(g, `GOAL: ${riddle.goal}`, 44, 774, 26, IVORY);
  const plan = preview && app.draft.length === 2 ? { slots: preview.placed.map((p) => p.slot), lanes: preview.placed.map((p) => p.lane) } : null;
  text(g, plan ? progressText(riddle.index, app.match, plan) : 'Stage two cards to see progress', 1236, 774, 22, '#ffe9a8', 'right');
}

export { OBJECTIVES };
