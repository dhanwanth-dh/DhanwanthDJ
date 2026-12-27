import { forwardRef, ReactNode, useEffect, useState } from 'react';
import { profile } from '../content/profile';
import { site } from '../content/site';
import type { Work } from '../types';
import { ContactForm, Socials } from './Panels';
import { Terminal } from './Terminal';

interface Repo { name: string; html_url: string; language: string | null; pushed_at: string }

function ago(iso: string) {
  const days = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 864e5));
  const f = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  return days < 14 ? f.format(-days, 'day') : days < 60 ? f.format(-Math.round(days / 7), 'week') : f.format(-Math.round(days / 30), 'month');
}

/** The latest public work on GitHub, straight from GitHub. Simply left out when it cannot be reached. */
function useRepos(on: boolean) {
  const [repos, setRepos] = useState<Repo[]>([]);
  useEffect(() => {
    if (!on) return;
    const saved = sessionStorage.getItem('repos');
    if (saved) { setRepos(JSON.parse(saved)); return; }
    const stop = new AbortController();
    fetch(`https://api.github.com/users/${profile.github}/repos?sort=pushed&per_page=5`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Repo[]) => {
        const small = list.map(({ name, html_url, language, pushed_at }) => ({ name, html_url, language, pushed_at }));
        setRepos(small);
        if (small.length) sessionStorage.setItem('repos', JSON.stringify(small));
      })
      .catch(() => {});
    return () => stop.abort();
  }, [on]);
  return repos;
}

function Part({ id, title, children, className = '' }: { id: string; title: string; children: ReactNode; className?: string }) {
  return <section id={id} className={`part ${className}`} aria-label={title}><h2 className="rise">{title}</h2>{children}</section>;
}

function Value({ v }: { v: string | number | string[] }) {
  if (typeof v === 'number') return <span className="c-num">{v}</span>;
  if (typeof v === 'string') return <span className="c-str">'{v}'</span>;
  return <>[{v.map((s, i) => <span key={s}>{i > 0 && ', '}<span className="c-str">'{s}'</span></span>)}]</>;
}

interface Props { works: Work[]; near: boolean; onPick: (w: Work) => void; onContact: () => void; onHome: () => void }

export const Story = forwardRef<HTMLDivElement, Props>(function Story({ works, near, onPick, onContact, onHome }, ref) {
  const repos = useRepos(near);
  const find = (id: string) => works.find((w) => w.id === id)!;
  const Go = ({ id, children }: { id: string; children?: ReactNode }) => <button type="button" className="inline" onClick={() => onPick(find(id))}>{children ?? find(id).title}</button>;

  return (
    <div className="story-page" ref={ref}>
      <section id="me" className="part intro" aria-label="About me">
        <div>
          <h2 className="rise">That was the work. This is who makes it.</h2>
          <p className="big rise">I'm a third year student who builds websites, games and AI tools, and takes them apart to see how they work.</p>
          <p className="row rise"><a className="solid" href={profile.resume} target="_blank" rel="noopener">Open my resume</a><a href={`https://github.com/${profile.github}`} target="_blank" rel="noopener noreferrer">GitHub</a></p>
        </div>
        <pre className="code rise" aria-label="My details, written as code"><code>
          <span className="ln"><span className="c-key">const</span> dhanwanth = {'{'}</span>
          {profile.code.map(([k, v], i) => <span className="ln in" key={k} style={{ transitionDelay: `${0.15 + i * 0.07}s` }}>{k}: <Value v={v} />,</span>)}
          <span className="ln">{'}'};<i className="caret" /></span>
        </code></pre>
      </section>

      <Part id="ai" title="I wanted to know how AI works, so I built one.">
        <ol className="path">{profile.aiPath.map((s) => (
          <li key={s.tag} className="rise"><span className="mono">{s.tag}</span><h3>{s.work ? <Go id={s.work} /> : s.title}</h3><p>{s.text}</p><ul className="tags">{s.chips.map((c) => <li key={c}>{c}</li>)}</ul></li>
        ))}</ol>
        <h3 className="sub rise">Where I've put it to use</h3>
        <ul className="table">{profile.aiWork.map((a) => (
          <li key={a.work} className="rise"><button type="button" onClick={() => onPick(find(a.work))}><span className="t">{find(a.work).title}</span><span>{a.method}</span></button></li>
        ))}</ul>
      </Part>

      <Part id="experience" title="Where I've worked and studied">
        <div className="two-col">
          <ol className="log">{profile.experience.map((e) => (
            <li key={e.role} className="rise"><span className="mono">{e.when}</span><h3>{e.role}</h3><p className="soft">{e.where}</p><p>{e.text} {e.work && <Go id={e.work}>See {find(e.work).title}</Go>}</p></li>
          ))}</ol>
          <ol className="log">{profile.education.map((e) => (
            <li key={e.what} className="rise"><span className="mono">{e.when}</span><h3>{e.what}</h3><p className="soft">{e.where}</p><p>{e.mark}</p></li>
          ))}</ol>
        </div>
      </Part>

      <Part id="skills" title="What I build with">
        <dl className="stack">{profile.skills.map(([k, list]) => <div key={k} className="rise"><dt className="mono">{k}</dt><dd>{list.map((s) => <span key={s}>{s}</span>)}</dd></div>)}</dl>
      </Part>

      <Part id="proof" title="Awards and certificates">
        <div className="two-col">
          <ul className="table plainrow">{profile.awards.map(([a, b]) => <li key={b} className="rise"><span className="t">{b}</span><span>{a}</span></li>)}</ul>
          <ul className="table plainrow">{profile.certificates.map((c) => (
            <li key={c.name} className={`rise ${c.top ? 'top' : ''}`}><span className="t">{c.link ? <a href={c.link} target="_blank" rel="noopener noreferrer">{c.name}</a> : c.name}</span><span>{c.by}, {c.year}</span></li>
          ))}</ul>
        </div>
      </Part>

      <Part id="coding" title="Practice, in public">
        <ul className="coding">{profile.coding.map((c) => <li key={c.site} className="rise"><a href={c.url} target="_blank" rel="noopener noreferrer"><span>{c.site}</span><b>{c.big}</b><span className="soft">{c.small}</span></a></li>)}</ul>
        {repos.length > 0 && <>
          <h3 className="sub rise">Latest on GitHub</h3>
          <ul className="table mono-t">{repos.map((r) => <li key={r.name} className="rise"><a href={r.html_url} target="_blank" rel="noopener noreferrer"><span className="t">{r.name}</span><span>{r.language ? `${r.language}, ` : ''}updated {ago(r.pushed_at)}</span></a></li>)}</ul>
        </>}
      </Part>

      <Part id="shell" title="Or just ask the terminal"><div className="rise"><Terminal works={works} onPick={onPick} onContact={onContact} /></div></Part>

      <section id="contact" className="part contact" aria-label="Contact">
        <div>
          <h2 className="rise huge">Let's build something.</h2>
          <p className="big rise">Have an internship, a project or an idea? Tell me about it.</p>
          <dl className="reach rise">
            <div><dt>Email</dt><dd><a href={`mailto:${site.email}`}>{site.email}</a></dd></div>
            <div><dt>Elsewhere</dt><dd><Socials /></dd></div>
            <div><dt>Resume</dt><dd><a href={profile.resume} target="_blank" rel="noopener">Open the PDF</a></dd></div>
            <div><dt>Based in</dt><dd>{site.city}</dd></div>
          </dl>
        </div>
        <div className="contact-form rise"><ContactForm /></div>
        <footer><span>{site.name}, {new Date().getFullYear()}</span><button type="button" className="inline" onClick={onHome}>Back to the start</button></footer>
      </section>
    </div>
  );
});
