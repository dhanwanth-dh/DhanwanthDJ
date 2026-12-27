// Turns the portrait cut-out into an even grid of tiles. Bright areas get big tiles, dark areas tiny dots.
import fs from 'fs';
import sharp from 'sharp';

const cfg = JSON.parse(fs.readFileSync('src/content/portrait.config.json', 'utf8'));
const works = JSON.parse(fs.readFileSync('src/data/works.json', 'utf8'));
const SRC = 'src/assets/layout/portrait-cutout.png';
const cols = cfg.columns;
const meta = await sharp(SRC).metadata();
const rows = Math.round((cols * meta.height) / meta.width / cfg.cellRatio);

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// local contrast brings out the eyes, glasses and beard
const local = await sharp(SRC).flatten({ background: '#000' }).greyscale().clahe({ width: 300, height: 300, maxSlope: 3 }).png().toBuffer();
const [alpha, soft, crisp] = await Promise.all([
  sharp(SRC).ensureAlpha().extractChannel(3).resize(cols, rows, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer(),
  sharp(SRC).flatten({ background: '#000' }).greyscale().resize(cols, rows, { fit: 'fill' }).raw().toBuffer(),
  sharp(local).greyscale().resize(cols, rows, { fit: 'fill' }).sharpen({ sigma: 1 }).raw().toBuffer()
]);

const inside = (x, y, [ax, ay, bx, by]) => x >= ax && x <= bx && y >= ay && y <= by;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const byLum = works.map((w, i) => ({ i, lum: w.lum })).sort((a, b) => a.lum - b.lum);
const tiles = [];

for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const k = r * cols + c, u = (c + 0.5) / cols, v = (r + 0.5) / rows;
  if (alpha[k] < 200 || cfg.erase.some((e) => inside(u, v, e))) continue;
  const g = (soft[k] * (1 - cfg.localContrast) + crisp[k] * cfg.localContrast) / 255;
  let lum = Math.pow(smooth(cfg.black, cfg.white, g), cfg.gamma);
  // the body is quieter than the face and dissolves towards the bottom and the sides
  const [fx, fy, rx, ry] = cfg.face;
  const body = smooth(cfg.bodyFrom, cfg.bodyFrom + 0.26, v) * smooth(0.8, 1.15, Math.hypot((u - fx) / rx, (v - fy) / ry));
  lum *= 1 - body * (1 - cfg.bodyLight);
  const edge = smooth(0.62, 1.05, Math.hypot((u - 0.52) * 1.5, Math.max(0, v - 0.62) * 1.75)) * body;
  if (rnd() < edge * 0.92) continue;
  const spread = edge * edge * 0.09;
  const x = (u - 0.5) * (meta.width / meta.height) + (rnd() - 0.5) * spread;
  const y = 0.5 - v + (rnd() - 0.5) * spread;
  // pick a thumbnail of roughly the same brightness
  const at = Math.round(lum * (byLum.length - 1) + (rnd() - 0.5) * byLum.length * 0.7);
  const layer = byLum[Math.min(byLum.length - 1, Math.max(0, at))].i;
  tiles.push(Math.round(x * 1e4), Math.round(y * 1e4), Math.round(lum * 255), layer);
}

fs.mkdirSync('public/data', { recursive: true });
fs.writeFileSync('public/data/portrait.json', JSON.stringify({ pitch: +(meta.width / meta.height / cols).toFixed(5), ratio: cfg.cellRatio, tiles }));
console.log(`${tiles.length / 4} portrait tiles.`);
