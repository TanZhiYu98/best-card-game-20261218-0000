// Developer peek (run: node tools/peek.mjs <playwright-core dir>): screenshots of screens the manifest does not capture, into .scratch/.
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
const out = join(root, '.scratch'); mkdirSync(out, { recursive: true });
const browser = await pw.chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
const snap = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: join(out, `${name}.png`) }); };
await page.goto(`${base}?seed=9`); await page.waitForTimeout(300);
await page.mouse.click(140, 772); await snap('rivals');
await page.keyboard.press('Escape'); await page.waitForTimeout(150); await page.mouse.click(1000, 698); await snap('riddles');
await page.mouse.click(170, 200); await page.waitForTimeout(1200); await snap('riddle-board');
await page.keyboard.press('1'); await page.keyboard.press('a'); await page.keyboard.press('2'); await page.keyboard.press('s'); await snap('riddle-staged');
await page.keyboard.press('Escape'); await snap('pause');
await page.goto(`${base}?seed=3`); await page.waitForTimeout(300);
await page.mouse.click(240, 698); await page.waitForTimeout(1200); await page.mouse.click(330, 750); await snap('duel-staged-stack');
await page.keyboard.press('Enter'); await page.waitForTimeout(1000); await snap('duel-resolving');
console.log('errors:', errors.join(' | ') || 'none');
await browser.close(); server.close();
