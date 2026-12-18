// Original art painted with canvas paths: suit cutouts, koi, card faces and backs, lanterns, rival portraits and the pond.
export const SUIT_NAMES = ['Lotus', 'Moon', 'Reed', 'Ember'];
export const INK = ['#ac174b', '#44379a', '#006b51', '#b44108'];
export const LIGHT = ['#ff86b0', '#aaa0ff', '#55e8b8', '#ffab62'];
export const SERIF = 'Georgia, "Times New Roman", serif';
export const SANS = 'Arial, Helvetica, sans-serif';
const IVORY = '#fbf3df';
const GOLD = '#e8c05a';

const canvasCache = new Map();
/** Make (or reuse) an offscreen canvas painted once by `paint(ctx)`; scale multiplies the pixel size for sharpness. */
export function cached(key, w, h, scale, paint) {
  const k = `${key}@${w}x${h}x${scale}`;
  if (!canvasCache.has(k)) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
    const g = c.getContext('2d');
    g.scale(scale, scale);
    paint(g);
    canvasCache.set(k, c);
  }
  return canvasCache.get(k);
}

/** Solid suit cutout centred at cx,cy inside a box of half-size s. */
export function suitMark(g, suit, cx, cy, s, color) {
  g.save(); g.translate(cx, cy); g.scale(s, s); g.fillStyle = color; g.strokeStyle = color;
  g.beginPath();
  if (suit === 0) { // three pointed petals on a bowl
    for (const [a, h] of [[0, 1], [-0.62, 0.8], [0.62, 0.8]]) {
      g.save(); g.rotate(a); g.moveTo(0, 0.2); g.quadraticCurveTo(-0.34, -0.35, 0, -h); g.quadraticCurveTo(0.34, -0.35, 0, 0.2); g.restore();
    }
    g.moveTo(-0.85, 0.3); g.quadraticCurveTo(0, 1.15, 0.85, 0.3); g.closePath();
  } else if (suit === 1) { // crescent and one star
    g.arc(-0.1, 0, 0.9, 0, Math.PI * 2); g.arc(0.3, -0.1, 0.72, 0, Math.PI * 2, true);
    g.fill('evenodd'); g.beginPath();
    for (let i = 0; i < 8; i += 1) { const r = i % 2 ? 0.1 : 0.3; const a = (i * Math.PI) / 4; g.lineTo(0.5 + Math.cos(a) * r, -0.05 + Math.sin(a) * r); }
  } else if (suit === 2) { // three diagonal reeds with leaves
    g.lineWidth = 0.17; g.lineCap = 'round';
    for (const x of [-0.55, 0, 0.55]) { g.moveTo(x - 0.25, 0.95); g.lineTo(x + 0.25, -0.95); }
    g.stroke(); g.beginPath();
    for (const [x, y] of [[-0.3, 0.1], [0.3, -0.3], [0.85, 0.2]]) { g.moveTo(x, y); g.quadraticCurveTo(x + 0.45, y - 0.5, x + 0.15, y - 0.75); g.quadraticCurveTo(x, y - 0.35, x, y); }
  } else { // forked flame with a hollow centre
    g.moveTo(0, -1); g.bezierCurveTo(0.75, -0.35, 0.95, 0.15, 0.7, 0.55); g.bezierCurveTo(0.55, 0.95, -0.55, 0.95, -0.7, 0.55);
    g.bezierCurveTo(-0.95, 0.1, -0.55, -0.2, -0.45, -0.55); g.bezierCurveTo(-0.2, -0.35, -0.1, -0.6, 0, -1); g.closePath();
    g.moveTo(0, 0.05); g.bezierCurveTo(0.3, 0.35, 0.28, 0.65, 0, 0.7); g.bezierCurveTo(-0.28, 0.65, -0.3, 0.35, 0, 0.05);
    g.fill('evenodd'); g.restore(); return;
  }
  g.fill(); g.restore();
}

/** A koi silhouette of length len facing dir (+1 right). Body tapered, split tail, fin, gold eye, patterned scales. */
export function koi(g, cx, cy, len, dir, fill, pattern = 0, ink = 'rgba(0,0,0,0.35)') {
  g.save(); g.translate(cx, cy); g.scale(dir * len, len); g.lineJoin = 'round';
  const body = new Path2D();
  body.moveTo(0.5, 0); body.bezierCurveTo(0.38, -0.2, 0.02, -0.17, -0.18, -0.05);
  body.quadraticCurveTo(-0.3, -0.04, -0.44, -0.2); body.quadraticCurveTo(-0.4, -0.05, -0.36, 0);
  body.quadraticCurveTo(-0.4, 0.05, -0.44, 0.2); body.quadraticCurveTo(-0.3, 0.04, -0.18, 0.05);
  body.bezierCurveTo(0.02, 0.17, 0.38, 0.2, 0.5, 0);
  g.fillStyle = fill; g.fill(body);
  g.save(); g.clip(body); g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 0.012;
  for (let i = 0; i < 6; i += 1) for (let j = -1; j <= 1; j += 1) {
    const x = 0.34 - i * 0.1 + (j % 2) * 0.05; const y = j * 0.07;
    g.beginPath();
    if (pattern === 0) g.arc(x, y, 0.014, 0, 7); // dotted scales
    else if (pattern === 1) g.arc(x, y, 0.05, Math.PI * 0.2, Math.PI * 0.8); // scalloped
    else if (pattern === 2) { g.moveTo(x - 0.03, y - 0.03); g.lineTo(x, y); g.lineTo(x - 0.03, y + 0.03); } // chevrons
    else { g.moveTo(x, y - 0.035); g.lineTo(x + 0.03, y); g.lineTo(x, y + 0.035); g.lineTo(x - 0.03, y); g.closePath(); } // diamonds
    pattern === 0 ? g.fill() : g.stroke();
  }
  g.beginPath(); g.ellipse(-0.05, -0.08, 0.07, 0.03, 0.3, 0, 7); g.fill(); // irregular ink patch
  g.restore();
  g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.moveTo(0.05, -0.1); g.quadraticCurveTo(-0.02, -0.3, -0.12, -0.26); g.quadraticCurveTo(-0.1, -0.15, -0.1, -0.08); g.fill();
  g.fillStyle = GOLD; g.beginPath(); g.arc(0.37, -0.04, 0.03, 0, 7); g.fill();
  g.fillStyle = '#10151a'; g.beginPath(); g.arc(0.375, -0.04, 0.013, 0, 7); g.fill();
  g.restore();
}

/** Broad horizontal arrow on its own baseline. */
export function arrow(g, cx, cy, w, h, dir, color) {
  g.save(); g.translate(cx, cy); g.scale(dir, 1); g.fillStyle = color; g.beginPath();
  g.moveTo(-w / 2, -h * 0.22); g.lineTo(w * 0.1, -h * 0.22); g.lineTo(w * 0.1, -h / 2); g.lineTo(w / 2, 0);
  g.lineTo(w * 0.1, h / 2); g.lineTo(w * 0.1, h * 0.22); g.lineTo(-w / 2, h * 0.22); g.closePath(); g.fill(); g.restore();
}

function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

/** Ivory card face, 134x170 design size, cached per face. */
function faceCanvas(card) {
  return cached(`face${card.face}`, 134, 170, 2, (g) => {
    const ink = INK[card.suit];
    g.fillStyle = '#26181a'; roundRect(g, 5, 6, 126, 162, 12); g.fill(); // dark offset edge
    g.fillStyle = IVORY; roundRect(g, 1, 1, 128, 162, 12); g.fill();
    g.strokeStyle = ink; g.lineWidth = 3; roundRect(g, 7, 7, 116, 150, 8); g.stroke();
    g.fillStyle = ink; g.font = `bold 58px ${SERIF}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(String(card.rank), 12, 60);
    suitMark(g, card.suit, 98, 34, 19, ink);
    g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(12, 68, 106, 52);
    koi(g, 65, 94, 96, card.dir, ink, card.suit, 'rgba(255,255,255,0.45)');
    arrow(g, 65, 140, 84, 22, card.dir, ink);
  });
}

/** Draw a card face at x,y scaled to w x h; `dim` fades it to an imprint. */
export function drawCard(g, card, x, y, w, h, dim = 1) {
  g.save(); g.globalAlpha = dim; g.drawImage(faceCanvas(card), x, y, w, h); g.restore();
}

/** Deep blue card back with two interlocking koi around a gold dot. */
export function drawBack(g, x, y, w, h) {
  g.drawImage(cached('back', 134, 170, 2, (c) => {
    c.fillStyle = '#0a1230'; roundRect(c, 5, 6, 126, 162, 12); c.fill();
    c.fillStyle = '#17317a'; roundRect(c, 1, 1, 128, 162, 12); c.fill();
    c.strokeStyle = GOLD; c.lineWidth = 2; roundRect(c, 8, 8, 114, 148, 8); c.stroke();
    c.save(); c.translate(65, 82); c.rotate(-0.9); koi(c, 0, -22, 100, 1, '#e9f1ff', 1); koi(c, 0, 22, 100, -1, '#ff9a6a', 2); c.restore();
    c.fillStyle = GOLD; c.beginPath(); c.arc(65, 82, 8, 0, 7); c.fill();
  }), x, y, w, h);
}

/** Silk lantern with ribs, caps, tassel, suit mark and a huge stake numeral. */
export function lantern(g, cx, cy, suit, stake, glow = 1, off = false) {
  const lit = off ? '#4a4f5c' : LIGHT[suit];
  g.save(); g.translate(cx, cy);
  if (!off) { const r = g.createRadialGradient(0, 0, 10, 0, 0, 120); r.addColorStop(0, `rgba(255,214,120,${0.45 * glow})`); r.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = r; g.fillRect(-130, -120, 260, 240); }
  g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -78); g.lineTo(0, -64); g.stroke();
  g.fillStyle = '#2a1a12'; roundRect(g, -34, -66, 68, 14, 5); g.fill();
  const body = g.createLinearGradient(-74, 0, 74, 0); body.addColorStop(0, off ? '#2e323d' : INK[suit]); body.addColorStop(0.5, lit); body.addColorStop(1, off ? '#2e323d' : INK[suit]);
  g.fillStyle = body; g.beginPath(); g.ellipse(0, 4, 74, 58, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(30,10,10,0.5)'; g.lineWidth = 2;
  for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) { g.beginPath(); g.ellipse(0, 4, 74 * Math.abs(k) + 1, 58, 0, 0, 7); g.stroke(); }
  g.fillStyle = '#2a1a12'; roundRect(g, -34, 54, 68, 14, 5); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 68); g.lineTo(0, 86); g.stroke();
  g.fillStyle = '#d9382f'; g.beginPath(); g.moveTo(-9, 86); g.lineTo(9, 86); g.lineTo(12, 106); g.lineTo(-12, 106); g.fill();
  suitMark(g, suit, -42, -22, 17, 'rgba(255,255,255,0.8)');
  g.fillStyle = '#fffdf2'; g.strokeStyle = 'rgba(20,0,10,0.7)'; g.lineWidth = 6; g.font = `bold 84px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.strokeText(String(stake), 6, 40); g.fillText(String(stake), 6, 40);
  g.restore();
}

/** Ink portrait of a rival in a circle: one recognisable silhouette each, plus gold eye. */
export function portrait(g, id, cx, cy, r, color) {
  g.save(); g.translate(cx, cy);
  g.fillStyle = '#0a1c24'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.clip();
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = r * 0.06;
  const u = r / 50;
  g.scale(u, u);
  if (id === 'sumi') { g.beginPath(); g.ellipse(0, 6, 36, 28, 0, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 20, 14); g.quadraticCurveTo(s * 44, 20, s * 40, 38); g.stroke(); } }
  else if (id === 'pip') { g.beginPath(); g.ellipse(-4, 4, 26, 18, -0.2, 0, 7); g.fill(); g.beginPath(); g.moveTo(18, -2); g.lineTo(46, 0); g.lineTo(18, 8); g.fill(); g.beginPath(); g.moveTo(-26, 8); g.lineTo(-46, 26); g.lineTo(-30, 0); g.fill(); }
  else if (id === 'moss') { g.beginPath(); g.ellipse(0, 6, 38, 26, 0, Math.PI, 0); g.fill(); g.beginPath(); g.arc(34, 12, 10, 0, 7); g.fill(); for (const x of [-22, 12]) g.fillRect(x, 8, 10, 22); }
  else if (id === 'rill') { koi(g, -2, 0, 92, 1, color, 0); koi(g, -6, 20, 60, 1, color, 3); }
  else if (id === 'halo') { g.beginPath(); g.ellipse(-8, 22, 20, 14, 0, 0, 7); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(-2, 14); g.quadraticCurveTo(14, -10, 8, -32); g.stroke(); g.beginPath(); g.moveTo(6, -34); g.lineTo(34, -30); g.lineTo(8, -24); g.fill(); }
  else { g.lineWidth = 9; g.beginPath(); g.moveTo(-46, 20); g.bezierCurveTo(-24, -26, 0, 40, 22, 0); g.bezierCurveTo(30, -10, 36, -4, 38, -6); g.stroke(); g.fillStyle = GOLD; g.beginPath(); g.moveTo(26, -22); g.lineTo(30, -8); g.lineTo(36, -22); g.lineTo(42, -8); g.lineTo(46, -22); g.lineTo(46, -4); g.lineTo(26, -4); g.fill(); }
  g.fillStyle = GOLD; g.beginPath(); g.arc(id === 'moss' ? 38 : 24, id === 'halo' ? -30 : -2, 3.5, 0, 7); g.fill();
  g.restore();
  g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
}

/** The lacquered pond: gradient, scalloped corners, huge submerged fish, light pools and a gold rail with wave breaks. */
export function pond(g, W = 1280, H = 800) {
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#06282f'); bg.addColorStop(1, '#10515a');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (const [x, y, r] of [[330, 340, 280], [950, 300, 240], [640, 640, 340]]) { const p = g.createRadialGradient(x, y, 10, x, y, r); p.addColorStop(0, 'rgba(160,240,230,0.13)'); p.addColorStop(1, 'rgba(160,240,230,0)'); g.fillStyle = p; g.fillRect(0, 0, W, H); }
  g.save(); g.globalAlpha = 0.17; // submerged: low alpha keeps the gold eyes from reading as UI
  koi(g, 60, 560, 620, 1, '#ff7850', 1, 'rgba(0,0,0,0.5)');
  koi(g, 1220, 250, 620, -1, '#e6f0ff', 2, 'rgba(0,0,0,0.5)');
  g.restore();
  g.fillStyle = '#031a1f';
  for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) for (let i = 0; i < 5; i += 1) { g.beginPath(); g.arc(x, y, 64 - i * 11, 0, 7); g.fill(); }
  g.strokeStyle = GOLD; g.lineWidth = 3; g.setLineDash([140, 22, 30, 22]); g.strokeRect(10, 10, W - 20, H - 20); g.setLineDash([]);
  g.strokeStyle = 'rgba(232,192,90,0.4)'; g.lineWidth = 1.5; g.strokeRect(16, 16, W - 32, H - 32);
}

export { GOLD, IVORY, roundRect };
