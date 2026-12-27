import { useCallback, useEffect, useRef, useState } from 'react';
import { Header, Nav } from './components/Header';
import { Hero } from './components/Hero';
import { Undo } from './components/Icons';
import { AboutView, Box, ContactView, ProjectView, SelectedView, Socials } from './components/Panels';
import { Loader } from './components/Loader';
import { Signature } from './components/Signature';
import { Story } from './components/Story';
import data from './data/works.json';
import { Engine } from './scene/Engine';
import type { Work } from './types';

const works = data as Work[];
const PANELS = ['selected', 'about', 'contact'] as const;
type Panel = (typeof PANELS)[number];
type View = { kind: 'work'; index: number } | { kind: Panel } | null;

function readUrl(): View {
  const q = new URLSearchParams(location.search), id = q.get('work'), open = q.get('open');
  const index = works.findIndex((w) => w.id === id);
  if (index >= 0) return { kind: 'work', index };
  return PANELS.includes(open as Panel) ? { kind: open as Panel } : null;
}
const toUrl = (v: View) => (!v ? '/' : v.kind === 'work' ? `/?work=${works[v.index].id}` : `/?open=${v.kind}`);

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null), tip = useRef<HTMLDivElement>(null), box = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [view, setView] = useState<View>(readUrl);
  const [index, setIndex] = useState(0);
  const [zone, setZone] = useState({ away: false, far: false, story: false });
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  const open = useCallback((v: View) => {
    setView(v);
    if (toUrl(v) !== location.pathname + location.search) history.pushState(null, '', toUrl(v));
  }, []);

  useEffect(() => {
    const pop = () => setView(readUrl());
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);

  useEffect(() => {
    let e: Engine | null = null, alive = true;
    try {
      e = new Engine(canvas.current!, works, {
        onIndex: setIndex,
        onZone: (away, far, story) => setZone({ away, far, story }),
        onStory: (px) => { if (page.current) page.current.style.transform = `translate3d(0, ${innerHeight - px}px, 0)`; },
        onPick: (i) => open({ kind: 'work', index: i }),
        onHover: (i, x, y) => {
          const el = tip.current;
          if (!el) return;
          el.classList.toggle('on', i >= 0);
          if (i < 0) return;
          if (el.textContent !== works[i].title) el.textContent = works[i].title;
          el.style.transform = `translate(${x}px, ${y}px) translate(-50%, calc(-100% - 14px))`;
        }
      });
      engine.current = e;
      if (import.meta.env.DEV) (window as unknown as { __engine: Engine }).__engine = e;
      e.load(setProgress).then(() => { if (alive) e!.setStory(page.current?.offsetHeight ?? 0); }).catch((err) => { console.error(err); if (alive) setStatus('failed'); });
    } catch (err) {
      console.warn('3D is not available here, showing the plain list.', err);
      setStatus('failed');
    }
    return () => { alive = false; e?.dispose(); engine.current = null; };
  }, [open]);

  const loaded = useCallback(() => { setStatus((s) => (s === 'loading' ? 'ready' : s)); engine.current?.start(); }, []);

  // the story: its height sets where the scroll ends, and its parts appear as they come into view
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const height = new ResizeObserver(() => { if (status !== 'failed') engine.current?.setStory(el.offsetHeight); });
    height.observe(el);
    const seen = new IntersectionObserver((list) => list.forEach((i) => { if (i.isIntersecting) { i.target.classList.add('in'); seen.unobserve(i.target); } }), { rootMargin: '0px 0px -8% 0px' });
    const watch = () => el.querySelectorAll('.rise:not(.in)').forEach((n) => seen.observe(n));
    watch();
    const added = new MutationObserver(watch);
    added.observe(el, { childList: true, subtree: true });
    // tabbing to something further down brings it into view
    const focus = (ev: FocusEvent) => {
      if (frame.current) frame.current.scrollTop = 0;
      const t = ev.target as HTMLElement, r = t.getBoundingClientRect();
      // on touch screens the keyboard is about to cover the lower half
      const floor = matchMedia('(pointer: coarse)').matches && t.matches('input, textarea') ? innerHeight * 0.5 : 90;
      if (status === 'ready' && t.matches(':focus-visible') && (r.top < 90 || r.bottom > innerHeight - floor)) engine.current?.toStory(r.top - el.getBoundingClientRect().top + innerHeight * 0.6);
    };
    el.addEventListener('focusin', focus);
    return () => { height.disconnect(); seen.disconnect(); added.disconnect(); el.removeEventListener('focusin', focus); };
  }, [status]);

  // the flight follows what is open
  useEffect(() => {
    const e = engine.current;
    if (!e || status !== 'ready') return;
    e.setBox(!!view, view?.kind === 'work', box.current ? box.current.offsetWidth + box.current.offsetLeft : 0);
    if (view?.kind === 'work') e.goTo(view.index);
  }, [view, status]);

  const close = useCallback(() => open(null), [open]);
  useEffect(() => {
    if (!view) return;
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [view, close]);

  const go = (n: Nav) => {
    if (n === 'home' || n === 'work') {
      open(null);
      engine.current?.setBox(false, false, 0);
      if (n === 'home') engine.current?.goHome(); else engine.current?.goWorks();
    } else open({ kind: n });
  };
  const pick = (w: Work) => open({ kind: 'work', index: works.indexOf(w) });
  const contact = () => open({ kind: 'contact' });
  const toStory = (id: string) => {
    open(null);
    engine.current?.setBox(false, false, 0);
    const part = page.current?.querySelector<HTMLElement>(`#${id}`);
    // stop with the part's heading just under the header; the last part sits at the very end
    if (part) engine.current?.toStory(id === 'contact' ? 1e6 : part.offsetTop + innerHeight * 0.94);
  };
  const story = <Story ref={page} works={works} near={zone.far || status === 'failed'} onPick={pick} onContact={contact} onHome={() => go('home')} />;
  const now = works[index];

  return (
    <div className={`app ${zone.away ? 'away' : ''} ${zone.far ? 'far' : ''} ${zone.story ? 'telling' : ''} ${view ? 'boxed' : ''} ${status}`}>
      <Signature ready={status === 'ready'} />
      <canvas ref={canvas} className="stage" aria-label="A portrait of Dhanwanth made of project screenshots. Scroll to fly through them." role="img" />
      <div className="shade" />

      {status === 'failed' && (
        <main className="plain"><div className="plain-grid">{works.filter((w) => w.id === w.project).map((w) => (
          <button type="button" key={w.id} onClick={() => pick(w)}><img src={w.mid} alt="" loading="lazy" /><span className="list-t">{w.title}</span><span className="small">{w.category}</span></button>
        ))}</div>{story}</main>
      )}
      {status !== 'failed' && <div className="story" ref={frame} inert={zone.story && !view ? undefined : ''}>{story}</div>}

      <Header go={go} view={view?.kind ?? null} />
      <Hero hidden={zone.away || !!view} onExplore={() => go('work')} />

      <div className="flybar" inert={zone.far ? undefined : ''}>
        <button type="button" className="now" onClick={() => pick(now)} tabIndex={view ? -1 : undefined} aria-label={`Open ${now.title}`}>
          <span className="now-i">{[...String(index + 1).padStart(3, '0')].map((d, i) => <span key={i} className="digit"><b key={d}>{d}</b></span>)}</span>
          <span className="now-txt"><span className="now-t">{now.title}</span><span className="small">{now.category}</span></span>
        </button>
        <div className="flyright"><span className="small">{index + 1} of {works.length} works</span><button type="button" className="skip" onClick={() => toStory('me')}>Skip to about me</button><button type="button" className="solid" onClick={() => go('home')}><Undo />Back to home</button></div>
      </div>
      <div className="social"><span className="k">Elsewhere:</span><span><Socials /></span></div>
      <div className="tip" ref={tip} aria-hidden="true" />

      <Box open={!!view} view={view?.kind === 'work' ? 'Project' : view?.kind ?? 'Panel'} boxRef={box}>
        {view?.kind === 'work' && <ProjectView work={works[view.index]} works={works} onClose={close} onContact={contact} />}
        {view?.kind === 'selected' && <SelectedView works={works} onClose={close} onPick={pick} onAll={() => go('work')} />}
        {view?.kind === 'about' && <AboutView works={works} onClose={close} onPick={pick} onContact={contact} onStory={() => toStory('me')} />}
        {view?.kind === 'contact' && <ContactView onClose={close} />}
      </Box>

      <Loader progress={progress} done={status !== 'loading'} onDone={loaded} />
    </div>
  );
}
