// Boot: connect canvas, stage scaling, the app, the render loop, sound, storage, and the ?shot= capture scenes.
import { createApp, tick, adviceFor } from './modes.js';
import { drawTable } from './table.js';
import { drawTitle, drawRivals, drawRun, drawRiddles, drawResult, drawHelp, drawPause } from './screens.js';
import { cached, pond, GOLD, roundRect } from './koi.js';
import { attachControls, STAGE_W, STAGE_H } from './controls.js';
import { createSound } from './sound.js';
import { parseSeed } from './shuffle.js';
import { playFirstPond, policyPlan } from './replay.js';
import { startFirstPond } from './modes.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = parseSeed(params.get('seed') ?? '') ?? Math.floor(Math.random() * 4294967296);
const canvas = document.getElementById('stage');
const status = document.getElementById('status');
const g = canvas.getContext('2d');
const reduced = shot ? true : window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

let storage = null;
try { storage = window.localStorage; storage.getItem('koiwake-probe'); } catch { storage = null; }
const sound = createSound({ muted: false });
const app = createApp({ seed, storage, reduced, announce: (m) => { status.textContent = m; }, sound });
sound.setMuted(app.prefs.muted);

let view = { s: 1, ox: 0, oy: 0, dpr: 1 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth; const h = window.innerHeight;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const s = Math.min(w / STAGE_W, h / STAGE_H);
  view = { s, ox: (w - STAGE_W * s) / 2, oy: (h - STAGE_H * s) / 2, dpr };
}
window.addEventListener('resize', resize); resize();

/** Window coordinates to stage coordinates: the inverse of the contain transform. */
const toStage = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left - view.ox) / view.s, y: (e.clientY - r.top - view.oy) / view.s }; };

function draw() {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#031a1f'; g.fillRect(0, 0, canvas.width, canvas.height);
  const k = view.dpr * view.s; g.setTransform(k, 0, 0, k, view.ox * view.dpr, view.oy * view.dpr);
  g.save(); g.beginPath(); g.rect(0, 0, STAGE_W, STAGE_H); g.clip();
  g.drawImage(cached('pond', STAGE_W, STAGE_H, Math.min(2, Math.max(1, k)), pond), 0, 0, STAGE_W, STAGE_H);
  app.regions = [];
  const screen = app.screen;
  if (screen === 'title') drawTitle(g, app);
  else if (screen === 'rivals') drawRivals(g, app);
  else if (screen === 'run') drawRun(g, app);
  else if (screen === 'riddles') drawRiddles(g, app);
  else if (screen === 'result') drawResult(g, app);
  else if (app.match) drawTable(g, app);
  if (app.overlay) { const mark = app.regions.length; app.regions.splice(0, mark); (app.overlay === 'help' ? drawHelp : drawPause)(g, app); }
  const f = app.regions.find((r) => r.id === app.focus);
  if (f) { g.strokeStyle = GOLD; g.lineWidth = 5; g.setLineDash([12, 7]); roundRect(g, f.x - 6, f.y - 6, f.w + 12, f.h + 12, 14); g.stroke(); g.setLineDash([]); }
  if (app.shotError) { g.fillStyle = 'rgba(120,0,0,0.92)'; g.fillRect(0, 300, 1280, 160); g.fillStyle = '#fff'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.fillText(app.shotError, 640, 390); }
  g.restore();
}

function frame(now) {
  tick(app, now); draw(); requestAnimationFrame(frame);
}

/** Stage a capture scene from real play. A scripted game that misses its requested verdict is rejected visibly, never forced. */
function stageShot(name) {
  app.auto = true; app.now = 1e6;
  if (name === 'win' || name === 'loss') {
    playFirstPond(app, name === 'win' ? 'max' : 'min');
    const got = app.screen === 'result' ? (app.result.win ? 'win' : 'loss') : 'unfinished';
    if (got !== name) app.shotError = `SHOT REJECTED: seed ${seed} gave ${got}, wanted ${name}`;
  } else if (name === 'play') { startFirstPond(app); app.now = app.busyUntil + 1000; tick(app, app.now); adviceFor(app); }
  app.auto = false;
}

if (shot) stageShot(shot);
attachControls(canvas, app, toStage);
document.addEventListener('visibilitychange', () => sound.visibility(document.hidden));
canvas.focus();

if (shot) {
  let painted = 0;
  const paintShot = () => { tick(app, app.now); draw(); painted += 1; if (painted < 3) requestAnimationFrame(paintShot); else { window.__shotInfo = { shot, seed, error: app.shotError ?? null }; window.__shotReady = true; requestAnimationFrame(shotLoop); } };
  const shotLoop = () => { draw(); requestAnimationFrame(shotLoop); };
  requestAnimationFrame(paintShot);
} else requestAnimationFrame(frame);
