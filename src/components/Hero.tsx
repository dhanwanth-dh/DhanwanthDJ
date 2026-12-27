import { useEffect, useState } from 'react';
import { site } from '../content/site';
import { Down } from './Icons';

const FACE = "400 200px 'DM Serif Display'";
const TRACK = -5;

interface Fit { x: number; y: number; w: number; h: number; rows: { text: string; y: number }[] }

/** Measures the lettering so it can be stretched exactly from margin to margin. */
function fit(lines: string[]): Fit {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.font = FACE.replace('400', 'italic 400');
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${TRACK}px`;
  let left = 0, right = 0, y = 0, top = 0, bottom = 0;
  const rows = lines.map((text, i) => {
    const m = ctx.measureText(text);
    if (i === 0) top = -m.actualBoundingBoxAscent; else y += m.actualBoundingBoxAscent + 22;
    left = Math.max(left, m.actualBoundingBoxLeft);
    right = Math.max(right, m.actualBoundingBoxRight);
    bottom = y + m.actualBoundingBoxDescent;
    return { text, y };
  });
  return { x: -left, y: top, w: left + right, h: bottom - top, rows };
}

function Name({ lines, className }: { lines: string[]; className: string }) {
  const [box, setBox] = useState<Fit | null>(null);
  useEffect(() => {
    let on = true;
    document.fonts.load(FACE.replace('400', 'italic 400'), lines.join('')).finally(() => { if (on) setBox(fit(lines)); });
    return () => { on = false; };
  }, [lines]);
  if (!box) return null;
  return (
    <svg className={className} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} aria-hidden="true">
      {box.rows.map((r) => <text key={r.text} x="0" y={r.y}>{r.text}</text>)}
    </svg>
  );
}

const ONE = [site.name];

export function Hero({ hidden, onExplore }: { hidden: boolean; onExplore: () => void }) {
  return (
    <section className="hero" inert={hidden ? '' : undefined}>
      <div className="hero-row">
        <p className="lead">{site.intro}</p>
        <p className="role-sm">{site.role.replace('AI ', 'AI\u00a0')}</p>
        <button type="button" className="start" onClick={onExplore} aria-label="Explore the work"><span>Explore the work</span><i><Down /></i></button>
      </div>
      <h1 className="bigname" aria-label={site.name}>
        <Name lines={ONE} className="name-row" />
        <Name lines={site.nameLines} className="name-stack" />
      </h1>
    </section>
  );
}
