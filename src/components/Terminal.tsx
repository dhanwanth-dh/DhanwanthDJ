import { FormEvent, ReactNode, useRef, useState } from 'react';
import { profile } from '../content/profile';
import { site } from '../content/site';
import type { Work } from '../types';

interface Line { ask?: string; say: ReactNode }

/** A small shell for people who would rather type. */
export function Terminal({ works, onPick, onContact }: { works: Work[]; onPick: (w: Work) => void; onContact: () => void }) {
  const projects = works.filter((w) => w.id === w.project);
  const [lines, setLines] = useState<Line[]>([{ say: <>Type <b>help</b>, or pick one below.</> }]);
  const [text, setText] = useState('');
  const past = useRef<string[]>([]), at = useRef(0);

  const answer = (raw: string): ReactNode => {
    const [cmd, ...rest] = raw.toLowerCase().split(/\s+/), arg = rest.join(' ');
    switch (cmd) {
      case 'help': return <>whoami, projects, open &lt;project&gt;, skills, ai, resume, contact, clear</>;
      case 'whoami': return <>{site.name}. {site.role}, {site.city}.</>;
      case 'ls': case 'projects': return <span className="term-list">{projects.map((w) => <button type="button" key={w.id} onClick={() => run(`open ${w.id}`)}>{w.id}</button>)}</span>;
      case 'open': case 'cd': {
        const w = arg && projects.find((p) => p.id === arg || p.title.toLowerCase() === arg || p.id.startsWith(arg));
        if (!w) return arg ? <>No project called "{arg}". Type <b>projects</b> to see them all.</> : <>Which one? Try <b>open jarvis</b>.</>;
        setTimeout(() => onPick(w), 350);
        return <>Flying to {w.title}…</>;
      }
      case 'skills': return <>{profile.skills.map(([k, v]) => <span key={k} className="term-row"><i>{k}</i>{v.join(', ')}</span>)}</>;
      case 'ai': return <>{profile.aiPath.map((s) => <span key={s.tag} className="term-row"><i>{s.tag}</i>{s.title}</span>)}</>;
      case 'resume': window.open(profile.resume, '_blank', 'noopener'); return <>Opening the resume in a new tab.</>;
      case 'contact': setTimeout(onContact, 350); return <>Opening the contact form…</>;
      case 'sudo': return arg.startsWith('hire') ? <>Permission granted. Type <b>contact</b>.</> : <>Nice try.</>;
      default: return <>Unknown command: {cmd}. Type <b>help</b>.</>;
    }
  };
  function run(raw: string) {
    const ask = raw.trim().slice(0, 80);
    if (!ask) return;
    past.current.push(ask); at.current = past.current.length;
    if (ask.toLowerCase() === 'clear') { setLines([]); return; }
    const say = answer(ask);
    setLines((l) => [...l, { ask, say }].slice(-4));
  }
  const submit = (e: FormEvent) => { e.preventDefault(); run(text); setText(''); };

  return (
    <div className="term">
      <div className="term-out" role="log">{lines.map((l, i) => <div key={i}>{l.ask && <p><span className="prompt">dj ~ $</span> {l.ask}</p>}<p className="say">{l.say}</p></div>)}</div>
      <form onSubmit={submit}>
        <label htmlFor="term-in" className="prompt">dj ~ $</label>
        <input id="term-in" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Type a command" placeholder="open jarvis"
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            at.current = Math.min(past.current.length, Math.max(0, at.current + (e.key === 'ArrowUp' ? -1 : 1)));
            setText(past.current[at.current] ?? '');
          }} />
      </form>
      <div className="term-keys">{['whoami', 'projects', 'skills', 'ai', 'resume'].map((c) => <button type="button" key={c} onClick={() => run(c)}>{c}</button>)}</div>
    </div>
  );
}
