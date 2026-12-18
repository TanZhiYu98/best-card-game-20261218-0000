// Capture recipe (run: node tools/capture.mjs <playwright-core dir> [outDir] [shotName...]). Serves game/ and takes the real
// 1280x800 viewport JPEGs named in shots.json. No image processing: a smaller file is re-captured at lower JPEG quality.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const pw = createRequire(join(resolve(process.argv[2]), 'x.js'))('playwright-core');
const outDir = resolve(process.argv[3] ?? join(root, 'screenshots'));
const only = process.argv.slice(4);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const MAX_BYTES = 262144;

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x'); let p = decodeURIComponent(url.pathname); if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(root, 'game', p));
  try { if (!file.startsWith(join(root, 'game')) || !statSync(file).isFile()) throw new Error('x'); res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }); res.end(readFileSync(file)); } catch { res.writeHead(404).end('nf'); }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8')).filter((s) => !only.length || only.includes(s.name));
mkdirSync(outDir, { recursive: true });
const browser = await pw.chromium.launch();
let failed = 0;
for (const s of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(String(e)));
  page.on('request', (r) => { if (!r.url().startsWith(base)) problems.push(`external request ${r.url()}`); });
  await page.goto(base + s.query);
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
  const info = await page.evaluate(() => window.__shotInfo);
  if (info.error) { problems.push(info.error); failed += 1; }
  let q = 88; let buf;
  for (;;) { buf = await page.screenshot({ type: 'jpeg', quality: q }); if (buf.length <= MAX_BYTES || q <= 40) break; q -= 6; }
  writeFileSync(join(outDir, s.name), buf);
  console.log(`${s.name}  ${s.query}  ${buf.length} bytes  q${q}  ${problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'ok'}`);
  if (problems.length) failed += 1;
  await page.close();
}
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
