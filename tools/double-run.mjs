// Packaging check (run: node tools/double-run.mjs). Runs main.ts twice with Node into scratch dirs, then compares them byte for byte
// and checks the limits from RULES: time, entry counts, sizes, path lengths, index.html, dossier and symlinks.
import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const scratch = join(root, '.scratch');
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const p = join(dir, e.name); return e.isDirectory() ? [p, ...walk(p)] : [p]; });
let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad += 1; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

rmSync(scratch, { recursive: true, force: true });
const times = [];
for (const n of [1, 2]) {
  const out = join(scratch, `out${n}`); mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [join(root, 'main.ts')], { cwd: root, env: { ...process.env, MAKEFUN_OUTPUT_DIR: out }, encoding: 'utf8' });
  times.push(Date.now() - t0);
  check(`run ${n} exits 0 under ${process.version}`, r.status === 0, (r.stderr || '').split('\n').filter((l) => !/UNDICI|trace-warnings/.test(l)).join(' ').trim());
}
check('each run within 10 seconds', times.every((t) => t < 10000), `${times.join(' ms, ')} ms`);

const a = join(scratch, 'out1'); const b = join(scratch, 'out2');
const fa = walk(a).map((p) => relative(a, p)).sort(); const fb = walk(b).map((p) => relative(b, p)).sort();
check('identical file lists', JSON.stringify(fa) === JSON.stringify(fb), `${fa.length} entries`);
const differing = fa.filter((f) => !lstatSync(join(a, f)).isDirectory() && !readFileSync(join(a, f)).equals(readFileSync(join(b, f))));
check('every file byte-identical between runs', differing.length === 0, differing.join(', '));

const game = walk(join(a, 'game')); const files = game.filter((p) => lstatSync(p).isFile());
const gameBytes = files.reduce((n, p) => n + lstatSync(p).size, 0);
check('game/ under 993 entries and 48 MiB', game.length <= 993 && gameBytes <= 48 * 1024 * 1024, `${game.length} entries, ${(gameBytes / 1024).toFixed(1)} KiB`);
check('no symlinks', walk(a).every((p) => !lstatSync(p).isSymbolicLink()));
check('paths within 1000 UTF-8 bytes', game.every((p) => Buffer.byteLength(relative(join(a, 'game'), p)) <= 1000));
check('index.html within 1 MiB', lstatSync(join(a, 'game', 'index.html')).size <= 1024 * 1024);
const dossier = lstatSync(join(a, 'dossier.json')).size;
check('dossier within 1.5 MiB', dossier <= 1572864, `${(dossier / 1024).toFixed(1)} KiB`);
check('output under 1000 entries and 64 MiB', fa.length < 1000 && walk(a).filter((p) => lstatSync(p).isFile()).reduce((n, p) => n + lstatSync(p).size, 0) < 64 * 1024 * 1024);
const shots = readdirSync(join(a, 'screenshots')).filter((n) => !n.startsWith('.'));
check('3-4 screenshots, each under 256 KiB', shots.length >= 3 && shots.length <= 4 && shots.every((n) => lstatSync(join(a, 'screenshots', n)).size <= 262144), shots.map((n) => `${n} ${lstatSync(join(a, 'screenshots', n)).size}`).join(', '));
const srcBytes = files.filter((p) => /\.(js|html|css|json)$/.test(p)).reduce((n, p) => n + lstatSync(p).size, 0);
check('source text under 160 KiB', srcBytes < 163840, `${(srcBytes / 1024).toFixed(1)} KiB`);
rmSync(scratch, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
