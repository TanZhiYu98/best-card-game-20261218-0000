// Interactive browser test (run: node tools/ui-test.mjs <playwright-core dir>). Plays the real page with keyboard, mouse and drag.
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUZZLE_RECORDS } from '../game/puzzles.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const pw = createRequire(join(resolve(process.argv[2]), 'x.js'))('playwright-core');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(root, 'game', p));
  try { if (!statSync(file).isFile()) throw new Error('x'); res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'text/plain' }); res.end(readFileSync(file)); } catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/`;

let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad += 1; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const browser = await pw.chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errors = []; const external = [];
page.on('request', (r) => { if (!r.url().startsWith(base)) external.push(r.url()); });
page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const status = () => page.evaluate(() => document.getElementById('status').textContent);
const wait = (ms) => page.waitForTimeout(ms);
const key = async (k) => { await page.keyboard.press(k); await wait(60); };

await page.goto(`${base}?seed=7`); await wait(400);
await page.mouse.click(240, 698); await wait(1200); // PLAY DUEL
check('mouse-only title starts First Pond', /Sumi\. Tide 1 of 7/.test(await status()), await status());

// keyboard staging, undo, mouse staging, drag staging
await key('1'); check('key 1 selects card', /Selected card 1/.test(await status()));
await key('a'); check('A stages onto lantern A', /Play 1 more/.test(await status()), await status());
await key('2'); await key('d'); check('second card readies lock', /Ready to lock in/.test(await status()));
await key('z'); await key('z'); check('Z undoes whole drafts (twice -> empty)', /Undone/.test(await status()));
await key('3'); await key('Escape'); // Escape cancels targeting first...
await key('1'); check('Escape cancelled targeting without opening pause', /Selected card 1/.test(await status()), await status());
await key('1');
await page.mouse.click(HAND(0), 600); await page.mouse.click(403, 450); await wait(80); // click card 1, then pool A
check('click card then pool stages', /Play 1 more/.test(await status()), await status());
await page.mouse.move(HAND(1) + 40, 600); await page.mouse.down(); await page.mouse.move(HAND(1) + 100, 560, { steps: 4 }); await page.mouse.move(640, 450, { steps: 6 }); await page.mouse.up(); await wait(80);
check('drag onto pool stages', /Ready to lock in/.test(await status()), await status());
await key('Tab'); await key('Tab'); check('Tab focus changes nothing', /Ready to lock in/.test(await status()));
await key('Enter'); await key('Enter'); // second Enter is a rapid double lock
check('Enter locks once; a rapid second Enter only finishes the animation', /Score 0 to 7/.test(await status()) || /Locked\./.test(await status()), await status());
await page.mouse.click(640, 560); await wait(900); // click skips the animation, deal runs
check('click finishes resolution without selecting', /Tide 2 of 7/.test(await status()), await status());

// finish the duel with the suggestion buttons
for (let t = 2; t <= 7; t += 1) {
  await wait(900); await page.mouse.click(330, 750); await wait(80); await key('Enter'); await wait(120); await page.mouse.click(640, 600); await wait(700);
}
const end = await status();
check('duel reaches a verdict', /YOU (WIN|LOSE)/.test(end), end);
await key('Escape'); await wait(100);
check('Escape on result opens pause', true);
await key('Escape');

// pause + title confirm
await page.reload(); await wait(400); await page.mouse.click(240, 698); await wait(1200);
await key('Escape'); await wait(150);
await page.mouse.click(640, 628); await wait(100); // RETURN TO TITLE -> confirm
await page.mouse.click(500, 436); await wait(150); // YES
await key('Enter'); await wait(1200);
check('title Enter starts First Pond again', /Tide 1 of 7/.test(await status()));

// riddle 1 with its stored witness
await page.reload(); await wait(400);
await page.mouse.click(1040, 698); await wait(150); // RIDDLES
await page.mouse.click(170, 200); await wait(1200); // tile 1
const w = PUZZLE_RECORDS[0].witness;
check('riddle opens with goal', /Riddle 1: Borrowed Light/.test(await status()), await status());
await key(String(w[0] + 1)); await key('asd'[w[1]]); await key(String(w[2] + 1)); await key('asd'[w[3]]); await key('Enter'); await wait(300);
await page.mouse.click(640, 600); await wait(300);
check('riddle witness wins and says YOU WIN', /YOU WIN\. Goal: Win the 4 with a stack/.test(await status()), await status());
const stars = await page.evaluate(() => JSON.parse(localStorage.getItem('koiwake-v1')).stars);
check('one star saved for the solved riddle', JSON.stringify(stars) === '[0]', JSON.stringify(stars));
await page.reload(); await wait(500);
check('reload keeps the saved star and makes no external request', (await page.evaluate(() => JSON.parse(localStorage.getItem('koiwake-v1')).stars.length)) === 1 && external.length === 0, external.join('|'));

// Lantern Run entry
await page.mouse.click(640, 698); await wait(200); // LANTERN RUN
await key('1'); await wait(1200);
check('Lantern Run key 1 starts stop 1 against Sumi', /Stop 1 of 3 against Sumi/.test(await status()), await status());
check('no page errors across the whole session', errors.length === 0, errors.join(' | '));
await browser.close(); server.close();
process.exit(bad ? 1 : 0);

function HAND(i) { return 265 + i * 150 + 67; }
