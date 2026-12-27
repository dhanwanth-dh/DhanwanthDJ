// Turns src/content/projects.json + the screenshots in src/assets into web images, src/data/works.json,
// and the thumbnail sheet the 3D scene draws from.
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const SRC = path.resolve('src/assets');
const projects = JSON.parse(fs.readFileSync('src/content/projects.json', 'utf8'));
const OUT = { works: 'public/assets/works', mids: 'public/assets/mids' };
const CELL = { w: 256, h: 160, cols: 8 };
const HIDDEN = new Set(JSON.parse(fs.readFileSync('src/content/hidden-images.json', 'utf8')));

for (const d of [...Object.values(OUT), 'public/atlas', 'src/data']) fs.mkdirSync(d, { recursive: true });

const slugs = projects.map((p) => p.slug);
if (new Set(slugs).size !== slugs.length) throw new Error('projects.json has two projects with the same slug');

const listed = new Set(projects.flatMap((p) => p.images.map((i) => i.file)));
for (const f of fs.readdirSync(SRC)) {
  if (/\.(png|jpe?g|webp)$/i.test(f) && !listed.has(f) && !HIDDEN.has(f)) {
    console.warn(`Not shown: "${f}" is in src/assets but no project in projects.json lists it.`);
  }
}

// Blur the areas marked "redact": [x, y, width, height] as fractions of the image.
async function load(image) {
  const file = path.join(SRC, image.file);
  const { width, height } = await sharp(file).metadata();
  const patches = await Promise.all((image.redact || []).map(async ([x, y, w, h]) => {
    const r = { left: Math.round(x * width), top: Math.round(y * height), width: Math.round(w * width), height: Math.round(h * height) };
    // shrink to a few pixels first, so the text cannot be recovered from the blur
    const tiny = await sharp(file).extract(r).resize(6, 2, { fit: 'fill' }).png().toBuffer();
    return { input: await sharp(tiny).resize(r.width, r.height, { fit: 'fill', kernel: 'cubic' }).png().toBuffer(), left: r.left, top: r.top };
  }));
  return { buf: await sharp(file).removeAlpha().composite(patches).png().toBuffer(), width, height };
}

const entries = projects.flatMap((p) => p.images.map((image, n) => ({ p, image, n })));
const results = await Promise.all(entries.map(async ({ p, image, n }) => {
  const id = n === 0 ? p.slug : `${p.slug}-${n + 1}`;
  const { buf, width, height } = await load(image);
  // cards keep the shape of the screenshot, within reason
  const aspect = Math.min(1.9, Math.max(1.3, width / height));
  const midW = Math.min(1024, width);
  const [, , thumb] = await Promise.all([
    sharp(buf).resize({ width: Math.min(1920, width) }).webp({ quality: 86 }).toFile(`${OUT.works}/${id}.webp`),
    sharp(buf).resize(midW, Math.round(midW / aspect), { fit: 'cover', position: 'top' }).webp({ quality: 84 }).toFile(`${OUT.mids}/${id}.webp`),
    sharp(buf).resize(512, Math.round(512 / aspect), { fit: 'cover', position: 'top' }).png().toBuffer()
      .then((b) => sharp(b).resize(CELL.w, CELL.h, { fit: 'fill' }).png().toBuffer())
  ]);
  const { channels } = await sharp(thumb).stats();
  const [r, g, b] = channels.map((c) => c.mean / 255);
  return {
    thumb,
    work: {
      id, project: p.slug, title: p.title, category: p.category, year: p.year, description: p.description,
      tags: p.tags || [], link: p.link || '', repo: p.repo || '', featured: p.featured || 0,
      image: `/assets/works/${id}.webp`, mid: `/assets/mids/${id}.webp`, width, height,
      aspect: +aspect.toFixed(3), lum: +(0.299 * r + 0.587 * g + 0.114 * b).toFixed(3)
    }
  };
}));

// these folders only hold files made by this script: drop the ones no project uses any more
const keep = new Set(results.map((r) => `${r.work.id}.webp`));
for (const d of Object.values(OUT)) for (const f of fs.readdirSync(d)) if (f.endsWith('.webp') && !keep.has(f)) fs.unlinkSync(path.join(d, f));

const rows = Math.ceil(results.length / CELL.cols);
await sharp({ create: { width: CELL.w * CELL.cols, height: CELL.h * rows, channels: 3, background: '#0a0a0b' } })
  .composite(results.map((r, i) => ({ input: r.thumb, left: (i % CELL.cols) * CELL.w, top: Math.floor(i / CELL.cols) * CELL.h })))
  .webp({ quality: 86 }).toFile('public/atlas/thumbs.webp');

fs.writeFileSync('src/data/works.json', JSON.stringify(results.map((r) => r.work), null, 1));
console.log(`${results.length} images from ${projects.length} projects.`);
