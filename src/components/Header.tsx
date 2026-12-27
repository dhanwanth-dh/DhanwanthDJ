import { useEffect, useState } from 'react';
import { site } from '../content/site';
import { Mark } from './Icons';

export type Nav = 'home' | 'selected' | 'work' | 'about' | 'contact';
const LINKS: [Nav, string][] = [['selected', 'Selected'], ['work', 'Work'], ['about', 'About'], ['contact', 'Contact']];

function useClock() {
  const read = () => new Intl.DateTimeFormat('en-GB', { timeZone: site.timezone, hour: '2-digit', minute: '2-digit' }).format(new Date());
  const [now, setNow] = useState(read);
  useEffect(() => { const id = setInterval(() => setNow(read()), 5000); return () => clearInterval(id); }, []);
  return now;
}

export function Header({ go, view }: { go: (n: Nav) => void; view: string | null }) {
  const now = useClock();
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menu]);
  const pick = (n: Nav) => { setMenu(false); go(n); };

  return (
    <>
      <header className="topbar">
        <a className="mark" href="/" aria-label={`${site.name}, home`} onClick={(e) => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); pick('home'); }}><Mark /></a>
        <div className="col wide"><span className="k">Currently:</span><span>{site.role}</span></div>
        <div className="col wide"><span className="k">Based in:</span><span>{site.city} (<time>{now}</time>)</span></div>
        <nav className="col wide" aria-label="Main">
          <span className="k">Navigation:</span>
          <span>{LINKS.map(([id, label], i) => (
            <span key={id}>{i > 0 && ', '}<button type="button" className="under" aria-current={view === id || undefined} onClick={() => pick(id)}>{label}</button></span>
          ))}</span>
        </nav>
        <button type="button" className="menu-btn" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
      </header>
      <div className={`menu ${menu ? 'open' : ''}`} id="menu" inert={menu ? undefined : ''}>
        <nav aria-label="Menu">{LINKS.map(([id, label]) => <button type="button" key={id} onClick={() => pick(id)}>{label}</button>)}</nav>
        <p>{site.intro}</p>
        <div className="menu-facts">
          <div className="col"><span className="k">Currently:</span><span>{site.role}</span></div>
          <div className="col"><span className="k">Based in:</span><span>{site.city} (<time>{now}</time>)</span></div>
        </div>
      </div>
    </>
  );
}
