// Controls: translate pointer, drag, keyboard and Tab focus into the same named actions the screens register as regions.
import {
  selectSlot, placeOnLane, stagePlan, undo, lockIn, escape, skipResolution, startFirstPond, startFresh, newDeal, rematch,
  startRun, startRunStop, retryRun, startRiddle, nextUnsolved, adviceFor, isBusy,
} from './modes.js';
import { RIVALS } from './rivals.js';
import { RUN_ROUTE } from './modes.js';
import { nextSeed } from './shuffle.js';

export const STAGE_W = 1280;
export const STAGE_H = 800;
const DRAG_START = 6;

/** Run the action behind a region id. Unknown ids do nothing, so stale focus can never change state. */
export function activate(app, id) {
  const sound = app.env.sound; sound?.unlock();
  const goTitle = () => { app.screen = 'title'; app.overlay = null; app.confirmTitle = false; app.anim = {}; app.focus = null; };
  if (id.startsWith('card:')) return selectSlot(app, Number(id.slice(5)));
  if (id.startsWith('pool:')) return placeOnLane(app, Number(id.slice(5)));
  if (id.startsWith('rival:')) { app.rivalIdx = Number(id.slice(6)); return true; }
  if (id.startsWith('runpick:')) return startRunStop(app, RUN_ROUTE[app.run.stop][Number(id.slice(8))]);
  if (id.startsWith('riddle:')) return startRiddle(app, Number(id.slice(7)));
  switch (id) {
    case 'play-duel': return startFirstPond(app);
    case 'fresh': app.screen = 'rivals'; return true;
    case 'play-run': return startRun(app);
    case 'play-riddles': app.screen = 'riddles'; return true;
    case 'rival-start': return startFresh(app, RIVALS[app.rivalIdx].id);
    case 'rival-prev': app.rivalIdx = (app.rivalIdx + 5) % 6; return true;
    case 'rival-next': app.rivalIdx = (app.rivalIdx + 1) % 6; return true;
    case 'seed-new': app.seed = nextSeed(app.seed); return true;
    case 'back': goTitle(); return true;
    case 'help': app.overlay = app.overlay === 'help' ? null : 'help'; return true;
    case 'close': case 'resume': case 'confirm-no': app.overlay = null; app.confirmTitle = false; return true;
    case 'mute': app.prefs.muted = !app.prefs.muted; sound?.setMuted(app.prefs.muted); return true;
    case 'menu': app.overlay = 'pause'; return true;
    case 'restart': app.overlay = null; rematch(app); return true;
    case 'newdeal': app.overlay = null; newDeal(app); return true;
    case 'to-title': app.confirmTitle = true; return true;
    case 'confirm-yes': goTitle(); return true;
    case 'undo': return undo(app);
    case 'lock': return lockIn(app);
    case 'move:stack': { const a = adviceFor(app); return a?.stack ? stagePlan(app, a.stack.plan, 'stack') : false; }
    case 'move:split': { const a = adviceFor(app); return a?.split ? stagePlan(app, a.split.plan, 'split') : false; }
    case 'res-rematch': case 'res-retry': if (app.mode === 'run') return retryRun(app); return rematch(app);
    case 'res-newdeal': return newDeal(app);
    case 'res-title': goTitle(); return true;
    case 'res-continue': app.screen = 'run'; return true;
    case 'res-next': { const n = nextUnsolved(app); return n >= 0 ? startRiddle(app, n) : (app.screen = 'riddles'); }
    case 'res-grid': app.screen = 'riddles'; return true;
    default: return false;
  }
}

const regionAt = (app, x, y) => [...app.regions].reverse().find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) ?? null;

/** Attach every listener. `toStage(event)` inverts the stage transform. Returns a detach function. */
export function attachControls(canvas, app, toStage, redraw) {
  let down = null; let pointerId = null;
  const cancel = () => {
    if (pointerId !== null) { try { canvas.releasePointerCapture(pointerId); } catch { /* already released */ } }
    down = null; pointerId = null; app.drag = null;
  };
  const move = (e) => {
    const p = toStage(e); const r = regionAt(app, p.x, p.y);
    app.hover = r?.id ?? null; canvas.style.cursor = r ? 'pointer' : 'default';
    if (down && !app.drag && down.region?.id.startsWith('card:') && Math.hypot(p.x - down.x, p.y - down.y) > DRAG_START && !isBusy(app)) {
      const slot = Number(down.region.id.slice(5));
      if (!app.draft.some((d) => d.slot === slot)) app.drag = { slot, x: p.x, y: p.y };
    }
    if (app.drag) { app.drag.x = p.x; app.drag.y = p.y; }
  };
  const onDown = (e) => {
    if (e.button !== 0) return;
    const p = toStage(e); canvas.focus(); app.env.sound?.unlock();
    if (skipResolution(app)) { down = { skipped: true }; return; }
    pointerId = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    down = { x: p.x, y: p.y, region: regionAt(app, p.x, p.y) }; app.focus = down.region?.id ?? null;
  };
  const onUp = (e) => {
    if (!down) return;
    const p = toStage(e); const was = down; const drag = app.drag;
    if (was.skipped) { down = null; return; }
    cancel();
    if (drag) { const r = regionAt(app, p.x, p.y); if (r?.id.startsWith('pool:')) placeOnLane(app, Number(r.id.slice(5)), drag.slot); return; }
    const r = regionAt(app, p.x, p.y);
    if (r && was.region && r.id === was.region.id) activate(app, r.id);
  };
  const keys = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    app.env.sound?.unlock();
    if (skipResolution(app)) { e.preventDefault(); return; }
    const k = e.key; const table = app.screen === 'table' && !app.overlay;
    if (k === 'Escape') { e.preventDefault(); if (app.drag) cancel(); else escape(app); return; }
    if (k === 'Tab') { e.preventDefault(); cycleFocus(app, e.shiftKey ? -1 : 1); return; }
    if (app.overlay === 'help' && (k === 'Enter' || k === ' ')) { app.overlay = null; e.preventDefault(); return; }
    if ((k === ' ' || (k === 'Enter' && app.focus && !table)) && app.focus && app.regions.some((r) => r.id === app.focus)) { if (!e.repeat) activate(app, app.focus); e.preventDefault(); return; }
    if (k === 'Enter') {
      e.preventDefault(); if (e.repeat) return;
      if (table) lockIn(app);
      else if (app.screen === 'title' && !app.overlay) startFirstPond(app);
      else if (app.screen === 'rivals') activate(app, 'rival-start');
      else if (app.screen === 'result') activate(app, app.regions[0]?.id ?? 'res-title');
      else if (app.overlay === 'pause') activate(app, 'resume');
      return;
    }
    if (k === 'm' || k === 'M') { activate(app, 'mute'); return; }
    if (k === 'ArrowLeft' && app.screen === 'rivals') { activate(app, 'rival-prev'); return; }
    if (k === 'ArrowRight' && app.screen === 'rivals') { activate(app, 'rival-next'); return; }
    if (app.screen === 'run' && (k === '1' || k === '2')) { activate(app, `runpick:${Number(k) - 1}`); return; }
    if (k === '?' || k === 'h' || k === 'H') { activate(app, 'help'); return; }
    if (!table) return;
    if (/^[1-5]$/.test(k)) selectSlot(app, Number(k) - 1);
    else if ('asdASD'.includes(k) && k.length === 1) placeOnLane(app, 'asd'.indexOf(k.toLowerCase()));
    else if (k === 'z' || k === 'Z') { if (!e.repeat) undo(app); }
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);
  canvas.addEventListener('pointerleave', () => { app.hover = null; });
  canvas.addEventListener('keydown', keys);
  canvas.addEventListener('blur', () => { cancel(); app.hover = null; });
  window.addEventListener('blur', cancel);
  return () => { cancel(); };
}

/** Move keyboard focus to the next or previous live region; focus alone never changes the game. */
export function cycleFocus(app, step) {
  const ids = app.regions.filter((r) => !r.id.startsWith('bid:') || true).map((r) => r.id);
  if (!ids.length) return;
  const i = ids.indexOf(app.focus);
  app.focus = ids[(i + step + ids.length) % ids.length];
}
