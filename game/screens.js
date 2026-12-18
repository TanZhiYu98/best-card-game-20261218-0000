// Screens other than the table: title, rival choice, run route, riddle grid, final verdicts, help and pause.
import { INK, LIGHT, SERIF, SANS, GOLD, IVORY, SUIT_NAMES, suitMark, koi, drawCard, lantern, portrait, roundRect } from './koi.js';
import { text, button, reg } from './table.js';
import { RIVALS, rivalById } from './rivals.js';
import { makeCard, faceOf } from './packs.js';
import { PUZZLES } from './riddles.js';
import { RUN_ROUTE, nextUnsolved } from './modes.js';
import { breach, clamp01 } from './motion.js';

const lit = (app, id) => app.hover === id || app.focus === id;
const TITLE_CARDS = [['Lotus', 4, -1], ['Moon', 6, 1], ['Ember', 5, 1]].map(([n, r, d]) => makeCard(0, faceOf([n, r, d])));

function veil(g, color = 'rgba(2,14,18,0.78)') { g.fillStyle = color; g.fillRect(0, 0, 1280, 800); }

export function drawTitle(g, app) {
  const t = app.now / 1000;
  const moon = g.createRadialGradient(640, 300, 20, 640, 300, 230); moon.addColorStop(0, '#fff2b8'); moon.addColorStop(0.7, '#f1c65a'); moon.addColorStop(1, 'rgba(241,198,90,0)');
  g.fillStyle = moon; g.beginPath(); g.arc(640, 300, 230, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,240,170,0.6)'; g.lineWidth = 5; g.beginPath(); g.arc(640, 300, 196, 0, 7); g.stroke();
  for (let k = 0; k < 2; k += 1) {
    g.save(); g.translate(640, 330); g.rotate(0.35 + k * Math.PI + (app.reduced ? 0 : t * 0.05)); g.translate(300, 0); g.rotate(Math.PI / 2);
    koi(g, 0, 0, 430, 1, k ? '#f4f0e6' : '#ff7048', k ? 2 : 1, 'rgba(40,10,10,0.35)'); g.restore();
  }
  text(g, 'KOIWAKE', 640, 322, 176, IVORY, 'center', SERIF, '#1b0b12');
  text(g, 'Stack or split. Win the lanterns.', 640, 388, 40, '#ffe9a8', 'center', SANS, '#06161a');
  TITLE_CARDS.forEach((c, i) => {
    g.save(); g.translate(640 + (i - 1) * 150, 520); g.rotate((i - 1) * 0.16);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(0, 100, 76, 9, 0, 0, 7); g.fill(); drawCard(g, c, -77, -98, 154, 196); g.restore();
  });
  button(g, app, 'play-duel', 'PLAY DUEL', 60, 656, 360, 84, { size: 40, fill: '#f1c65a', edge: '#fff0b0', aria: 'Play Duel: First Pond against Sumi' });
  button(g, app, 'play-run', 'LANTERN RUN', 460, 656, 360, 84, { size: 40, fill: IVORY });
  button(g, app, 'play-riddles', 'RIDDLES', 860, 656, 360, 84, { size: 40, fill: IVORY });
  button(g, app, 'fresh', 'FRESH DEAL', 24, 752, 230, 40, { size: 24, fill: '#d8c9a4', aria: 'Fresh Deal against any rival' });
  button(g, app, 'help', 'RULES ?', 968, 752, 150, 40, { size: 24, fill: '#d8c9a4' });
  button(g, app, 'mute', app.prefs.muted ? 'MUTED' : 'SOUND', 1130, 752, 126, 40, { size: 24, fill: '#d8c9a4', aria: app.prefs.muted ? 'Unmute' : 'Mute' });
  text(g, 'Enter: First Pond', 640, 780, 24, '#bfe3df', 'center');
}

export function drawRivals(g, app) {
  veil(g); text(g, 'CHOOSE A RIVAL', 640, 92, 56, IVORY, 'center', SERIF);
  RIVALS.forEach((r, i) => {
    const x = 110 + i * 175; const on = i === app.rivalIdx; const id = `rival:${i}`;
    g.fillStyle = on ? '#16505a' : 'rgba(3,26,32,0.9)'; roundRect(g, x, 130, 160, 140, 14); g.fill();
    g.strokeStyle = on ? '#ffe28a' : lit(app, id) ? IVORY : '#4d7d84'; g.lineWidth = on ? 6 : 3; g.stroke();
    portrait(g, r.id, x + 80, 190, 44, r.color); text(g, r.name, x + 80, 258, 26, IVORY, 'center');
    reg(app, id, x, 130, 160, 140, `${r.name}: ${r.habit}`);
  });
  const r = RIVALS[app.rivalIdx];
  portrait(g, r.id, 260, 470, 150, r.color);
  text(g, r.name.toUpperCase(), 470, 420, 90, IVORY, 'left', SERIF, '#06161a');
  text(g, r.habit, 470, 470, 40, GOLD);
  text(g, `Silhouette: ${r.animal}`, 470, 516, 28, '#bfe3df');
  text(g, app.best[r.id] === undefined ? 'Best margin: no fresh win yet' : `Best margin: +${app.best[r.id]}`, 470, 560, 28, IVORY);
  text(g, `Seed ${app.seed}`, 470, 604, 28, '#bfe3df');
  button(g, app, 'seed-new', 'NEW SEED', 760, 574, 190, 44, { size: 24, fill: '#d8c9a4' });
  button(g, app, 'rival-start', 'START DUEL', 470, 650, 380, 84, { size: 40, fill: '#f1c65a' });
  button(g, app, 'back', 'BACK', 24, 730, 150, 52, { size: 28, fill: '#d8c9a4' });
  button(g, app, 'rival-prev', '◀', 880, 650, 90, 84, { size: 40 }); button(g, app, 'rival-next', '▶', 990, 650, 90, 84, { size: 40 });
}

export function drawRun(g, app) {
  veil(g); const run = app.run;
  text(g, 'LANTERN RUN', 640, 92, 60, IVORY, 'center', SERIF);
  for (let i = 0; i < 3; i += 1) {
    const x = 400 + i * 240; const done = i < run.stop || run.crowned;
    g.fillStyle = done ? GOLD : i === run.stop ? '#16505a' : 'rgba(3,26,32,0.9)'; g.beginPath(); g.arc(x, 166, 30, 0, 7); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke();
    text(g, String(i + 1), x, 178, 34, done ? '#23140f' : IVORY, 'center', SERIF);
    if (i < 2) { g.strokeStyle = GOLD; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 36, 166); g.lineTo(x + 204, 166); g.stroke(); }
  }
  text(g, `Wins ${run.wins}/3 • Margin ${run.margin >= 0 ? '+' : ''}${run.margin} • Seed ${run.seed}`, 640, 238, 28, '#bfe3df', 'center');
  text(g, `STOP ${run.stop + 1}: CHOOSE A RIVAL`, 640, 290, 36, GOLD, 'center');
  RUN_ROUTE[run.stop].forEach((id, k) => {
    const r = rivalById(id); const x = 150 + k * 500; const rid = `runpick:${k}`;
    g.fillStyle = 'rgba(3,26,32,0.92)'; roundRect(g, x, 330, 480, 330, 18); g.fill(); g.strokeStyle = lit(app, rid) ? '#ffe28a' : GOLD; g.lineWidth = lit(app, rid) ? 8 : 3; g.stroke();
    portrait(g, r.id, x + 130, 470, 90, r.color);
    text(g, r.name, x + 250, 450, 64, IVORY, 'left', SERIF); text(g, r.habit, x + 250, 496, 28, GOLD);
    text(g, 'Same cards, new response', x + 250, 540, 24, '#bfe3df');
    text(g, `Press ${k + 1}`, x + 240, 628, 28, IVORY, 'center');
    reg(app, rid, x, 330, 480, 330, `${r.name}: ${r.habit}`);
  });
  button(g, app, 'back', 'TITLE', 24, 730, 150, 52, { size: 28, fill: '#d8c9a4' });
}

export function drawRiddles(g, app) {
  veil(g); text(g, 'RIDDLES', 640, 80, 60, IVORY, 'center', SERIF);
  text(g, `${app.stars.size}/12 stars`, 1250, 80, 32, GOLD, 'right');
  PUZZLES.forEach((p, i) => {
    const x = 28 + (i % 4) * 306; const y = 112 + Math.floor(i / 4) * 198; const id = `riddle:${i}`;
    g.fillStyle = 'rgba(3,26,32,0.92)'; roundRect(g, x, y, 292, 184, 14); g.fill(); g.strokeStyle = lit(app, id) ? '#ffe28a' : GOLD; g.lineWidth = lit(app, id) ? 7 : 2; g.stroke();
    text(g, `${i + 1}`, x + 16, y + 44, 40, GOLD, 'left', SERIF); text(g, p.name, x + 62, y + 40, 26, IVORY);
    wrap(g, p.goal, x + 16, y + 80, 262, 28, 24, '#cfe8e4');
    if (app.stars.has(i)) star(g, x + 262, y + 30, 18);
    reg(app, id, x, y, 292, 184, `Riddle ${i + 1}: ${p.name}. ${p.goal}${app.stars.has(i) ? '. Solved' : ''}`);
  });
  button(g, app, 'back', 'TITLE', 24, 730, 150, 52, { size: 28, fill: '#d8c9a4' });
}

function star(g, x, y, r) { g.fillStyle = GOLD; g.beginPath(); for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }

/** Word-wrap `str` into lines no wider than `w`, drawn with the given line height. Returns the lines drawn. */
function wrap(g, str, x, y, w, lh, size, color) {
  g.font = `bold ${size}px ${SANS}`; const words = str.split(' '); let line = ''; let n = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > w && line) { text(g, line, x, y + n * lh, size, color); n += 1; line = word; g.font = `bold ${size}px ${SANS}`; } else line = test;
  }
  text(g, line, x, y + n * lh, size, color); return n + 1;
}

/** Final verdict: the settled hero composition for a win, a loss, a run result or a riddle result. */
export function drawResult(g, app) {
  const res = app.result; const win = res.win; const e = app.now - res.t0;
  if (win) {
    const sky = g.createRadialGradient(640, 330, 20, 640, 330, 560); sky.addColorStop(0, 'rgba(255,214,110,0.55)'); sky.addColorStop(1, 'rgba(255,214,110,0)'); g.fillStyle = sky; g.fillRect(0, 0, 1280, 800);
    g.fillStyle = '#ffd36a'; g.globalAlpha = 0.8; g.beginPath(); g.arc(640, 300, 210, Math.PI, 0); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = '#fff1b0'; g.lineWidth = 12; g.beginPath(); g.arc(640, 300, 210, Math.PI, 0); g.stroke();
    g.strokeStyle = 'rgba(255,224,130,0.7)'; g.lineWidth = 6; for (let i = 0; i < 13; i += 1) { const a = Math.PI + (i * Math.PI) / 12; g.beginPath(); g.moveTo(640 + Math.cos(a) * 232, 300 + Math.sin(a) * 232); g.lineTo(640 + Math.cos(a) * 300, 300 + Math.sin(a) * 300); g.stroke(); }
    // koi breaching through a spiral of lanterns, one cluster each side so the verdict text stays clear
    const rise = breach(e, app.reduced);
    for (const [cx, flip] of [[120, 1], [1160, -1]]) {
      for (let i = 0; i < 8; i += 1) {
        const a = i * 0.95 + 0.4; const rad = 30 + i * 12;
        g.save(); g.translate(cx + Math.cos(a) * rad * 1.15, 500 + Math.sin(a) * rad); g.scale(0.4, 0.4); lantern(g, 0, 0, i % 4, 2 + (i % 3), 0.8); g.restore();
      }
      g.save(); g.translate(cx, 500 + (1 - rise) * 240); g.rotate(-1.1 * flip); koi(g, 0, 0, 300, flip, flip > 0 ? '#ff7048' : '#f4f0e6', flip > 0 ? 1 : 2, 'rgba(60,10,10,0.35)'); g.restore();
    }
    for (let i = 0; i < 30; i += 1) { const a = i * 2.399; const d = 50 + (i % 7) * 28; g.fillStyle = GOLD; g.beginPath(); g.arc(640 + Math.cos(a) * d * 3.4, 330 + Math.sin(a) * d * 1.1 + (app.reduced ? 0 : Math.max(0, e - 500) * 0.02 * (i % 3)), 4 + (i % 3), 0, 7); g.fill(); }
  } else {
    g.fillStyle = 'rgba(40,24,88,0.55)'; g.fillRect(0, 0, 1280, 800);
    g.strokeStyle = 'rgba(190,200,255,0.28)'; g.lineWidth = 2;
    for (let i = 0; i < 70; i += 1) { const x = (i * 197) % 1280; const y = (i * 89 + (app.reduced ? 0 : app.now * 0.4)) % 800; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 10, y + 40); g.stroke(); }
    g.save(); g.translate(640, 300); g.globalAlpha = 0.4; koi(g, 0, 0, 520, 1, '#b8b4ff', 2, 'rgba(10,0,40,0.4)'); g.restore();
    g.strokeStyle = '#150a30'; g.lineWidth = 7; g.beginPath(); g.moveTo(540, 200); g.lineTo(600, 290); g.lineTo(566, 330); g.lineTo(650, 420); g.moveTo(780, 220); g.lineTo(716, 300); g.lineTo(750, 350); g.stroke();
    for (const cx of [150, 1130]) {
      g.save(); g.translate(cx, 520); g.scale(0.62, 0.62); lantern(g, 0, 0, cx < 640 ? 1 : 0, cx < 640 ? 4 : 3, 0, true); g.restore();
      g.strokeStyle = 'rgba(200,210,255,0.65)'; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, 600, 90, 13, 0, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(200,210,255,0.3)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, 600, 130, 20, 0, 0, 7); g.stroke();
    }
  }
  const headline = res.kind === 'run' ? (res.run.crowned ? 'RUN WON' : win ? 'YOU WIN' : 'YOU LOSE') : win ? 'YOU WIN' : 'YOU LOSE';
  text(g, headline, 640, 218, 150, win ? '#fff3c0' : '#e3e0ff', 'center', SERIF, win ? '#4a2100' : '#120833');
  text(g, `YOU ${res.scores[0]}`, 330, 320, 88, IVORY, 'center', SERIF, '#06161a'); text(g, `${res.rival.toUpperCase()} ${res.scores[1]}`, 950, 320, 88, '#ffb08a', 'center', SERIF, '#06161a');
  text(g, shortFact(app), 640, 394, 44, '#ffffff', 'center', SANS, '#06161a');
  if (res.kind === 'run') text(g, `STOP ${res.run.stop + (win ? 0 : 1)}/3 • WINS ${res.run.wins} • ${res.run.margin >= 0 ? '+' : ''}${res.run.margin}`, 640, 440, 32, GOLD, 'center', SANS, '#06161a');
  lastHand(g, app);
  const row = (items) => items.forEach(([id, label, fill], i) => button(g, app, id, label, 640 - items.length * 180 + i * 360 + 20, 696, 320, 72, { size: 34, fill }));
  if (res.kind === 'riddle') row([['res-retry', 'RETRY', IVORY], win ? (nextUnsolved(app) >= 0 ? ['res-next', 'NEXT', '#f1c65a'] : ['res-grid', 'GRID', '#f1c65a']) : ['res-grid', 'GRID', IVORY]]);
  else if (res.kind === 'run') row(win && !res.run.crowned ? [['res-continue', 'CONTINUE', '#f1c65a'], ['res-title', 'TITLE', IVORY]] : [['res-retry', 'RETRY RUN', win ? IVORY : '#f1c65a'], ['res-title', 'TITLE', IVORY]]);
  else row(win ? [['res-rematch', 'REMATCH', '#f1c65a'], ['res-newdeal', 'NEW DEAL', IVORY], ['res-title', 'TITLE', IVORY]] : [['res-rematch', 'RETRY', '#f1c65a'], ['res-title', 'TITLE', IVORY]]);
  text(g, `Seed ${app.match.seed}`, 1250, 790, 22, '#d0e8e4', 'right');
}

/** The cards of the last hand, recognisable: your two (left) and the rival's two (right), with the tide's bids. */
function lastHand(g, app) {
  const rec = app.match.last; if (!rec) return;
  rec.youPlaced.forEach((p, i) => drawCard(g, p.card, 300 + i * 120, 486, 108, 138));
  rec.rivalCommit.forEach((c, i) => drawCard(g, c.card, 860 + i * 120, 486, 108, 138));
  const bids = (b) => b.map((v) => v || '–').join(' ');
  text(g, bids(rec.result.you.bids), 640, 540, 56, IVORY, 'center', SERIF, '#06161a');
  text(g, 'VS', 640, 576, 30, GOLD, 'center', SANS, '#06161a');
  text(g, bids(rec.result.rival.bids), 640, 628, 56, '#ffb08a', 'center', SERIF, '#06161a');
}

/** One short, large line for the result: the lantern that decided the last tide, or the tie-break that decided the match. */
function shortFact(app) {
  const m = app.match; const res = app.result; const rec = m.last;
  if (res.kind === 'riddle') return res.win ? 'GOAL MET' : 'GOAL MISSED';
  const by = m.verdict.by;
  if (by === '4s' || by === '3s') return `TIED: MORE ${by.toUpperCase()} WINS`;
  if (by === 'rival tie') return `TIED: ${res.rival.toUpperCase()} WINS TIES`;
  const owner = m.verdict.winner;
  const mine = rec.result.wins.filter((w) => w.owner === owner).sort((a, b) => b.stake - a.stake)[0]
    ?? rec.result.wins.sort((a, b) => b.stake - a.stake)[0];
  if (!mine) return 'NO LANTERN CLAIMED';
  const hi = rec.result.you.bids[mine.lane]; const lo = rec.result.rival.bids[mine.lane];
  const who = mine.owner === 0 ? 'YOU' : res.rival.toUpperCase();
  const [a, b] = mine.owner === 0 ? [hi, lo] : [lo, hi];
  return `${who} TOOK ${SUIT_NAMES[rec.layout.suits[mine.lane]].toUpperCase()} ${a}-${b}`;
}

export function drawHelp(g, app) {
  veil(g, 'rgba(2,14,18,0.92)'); text(g, 'HOW TO PLAY', 640, 80, 56, IVORY, 'center', SERIF);
  const lines = ['Each tide play 2 cards onto the three lanterns. Higher bid wins each lantern.', 'A card bids its rank, +2 if its suit matches the lantern.', 'Stack two cards in one lane: bids add. Equal ranks add Twins +2.', 'Split across adjacent lanes: an arrow aimed at your other card gives it Wake +2.', 'Ties in a lane go to the rival. Keep 3 cards, draw 2. Seven tides, most points wins. Tied totals: more 4-point lanterns, then more 3s, then the rival.', 'Keys: 1-5 card, A S D lantern, Enter lock, Z undo, Esc pause.'];
  lines.forEach((l, i) => wrap(g, l, 90, 150 + i * 84 - (i === 5 ? 20 : 0), 1100, 30, 28, i === 5 ? GOLD : IVORY));
  button(g, app, 'close', 'CLOSE', 540, 650, 200, 64, { size: 32 });
}

export function drawPause(g, app) {
  veil(g, 'rgba(2,14,18,0.88)'); text(g, 'PAUSED', 640, 150, 80, IVORY, 'center', SERIF);
  text(g, `Seed ${app.match?.seed ?? app.seed}`, 640, 206, 30, '#bfe3df', 'center');
  if (app.confirmTitle) {
    text(g, 'Leave this game and return to the title?', 640, 330, 34, IVORY, 'center');
    button(g, app, 'confirm-yes', 'YES, TITLE', 380, 400, 240, 72, { size: 32 }); button(g, app, 'confirm-no', 'KEEP PLAYING', 660, 400, 240, 72, { size: 28 });
    return;
  }
  button(g, app, 'resume', 'RESUME', 470, 260, 340, 72, { size: 34, fill: '#f1c65a' });
  button(g, app, 'restart', 'RESTART', 470, 350, 340, 64, { size: 30 });
  if (app.mode === 'duel' && !app.cfg?.firstPond) button(g, app, 'newdeal', 'NEW DEAL', 470, 432, 340, 64, { size: 30 });
  button(g, app, 'mute', app.prefs.muted ? 'SOUND: OFF' : 'SOUND: ON', 470, 514, 340, 64, { size: 30 });
  button(g, app, 'to-title', 'RETURN TO TITLE', 470, 596, 340, 64, { size: 30 });
}

export { INK, LIGHT, SUIT_NAMES, suitMark, clamp01 };
