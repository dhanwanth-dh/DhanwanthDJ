import data from '../data/signature.json';

/** Your recorded signature (tools/signature-recorder.html), drawn like a pen line behind the portrait. */
type Pt = number[];

function curve(points: Pt[]) {
  const p = points.filter((_, i) => i % 3 === 0 || i === points.length - 1);
  if (p.length < 2) return '';
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
    d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map((v) => v.toFixed(1)).join(' ')}`;
  }
  return d;
}

const length = (s: Pt[]) => s.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - s[i][0], q[1] - s[i][1]), 0);
const strokes = data as Pt[][];
const total = strokes.reduce((n, s) => n + length(s), 0);
let at = 0.5;
const lines = strokes.map((s) => {
  const dur = Math.max(0.35, (length(s) / total) * 4.2), delay = at;
  at += dur + 0.12;
  return { d: curve(s), dur, delay };
});
const xs = strokes.flat().map((p) => p[0]), ys = strokes.flat().map((p) => p[1]);
const box = [Math.min(...xs) - 4, Math.min(...ys) - 4, Math.max(...xs) - Math.min(...xs) + 8, Math.max(...ys) - Math.min(...ys) + 8];

const Lines = () => <>{lines.map((l, i) => <path key={i} d={l.d} pathLength={1} style={{ animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s` }} />)}</>;

export function Signature({ ready }: { ready: boolean }) {
  if (!ready) return null;
  return (
    <div className="sig" aria-hidden="true">
      <svg viewBox={box.join(' ')} preserveAspectRatio="none"><Lines /></svg>
      <svg viewBox={box.join(' ')} preserveAspectRatio="none" className="soft"><Lines /></svg>
    </div>
  );
}
