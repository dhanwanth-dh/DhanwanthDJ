import { useEffect, useRef, useState } from 'react';
import { Mark } from './Icons';

const STEPS: [number, string][] = [[0, 'loading portrait'], [0.34, 'reading screenshots'], [0.67, 'connecting neurons'], [0.95, 'ready']];

/** Counts up to the real loading progress, then hands over to the page. */
export function Loader({ progress, done, onDone }: { progress: number; done: boolean; onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const target = useRef(0), finish = useRef(onDone);
  target.current = progress; finish.current = onDone;
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, value = 0, last = performance.now(), hold = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      value = still ? target.current : Math.min(target.current, value + dt * 0.85);
      setShown(value);
      if (value >= 1 && (hold += dt) > (still ? 0 : 0.35)) return finish.current();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const at = STEPS.filter(([p]) => shown >= p).length;
  return (
    <div className={`loader ${done ? 'done' : ''}`} role="progressbar" aria-label="Loading" aria-valuenow={Math.round(shown * 100)} aria-hidden={done || undefined}>
      <div className="loader-top"><Mark /></div>
      <ol className="loader-log">{STEPS.slice(0, at).map(([p, text], i) => <li key={p} className={i < at - 1 || shown >= 1 ? 'ok' : ''}>{text}</li>)}</ol>
      <div className="loader-num">{String(Math.round(shown * 100)).padStart(3, '0')}</div>
      <b style={{ transform: `scaleX(${shown})` }} />
    </div>
  );
}
