import { FormEvent, ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { profile } from '../content/profile';
import { site } from '../content/site';
import type { Work } from '../types';
import { Back, LinkIcon } from './Icons';

function Head({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="v-head">
      <button type="button" className="pill" onClick={onClose}><Back />Close</button>
      <div className="v-acts">{children}</div>
    </div>
  );
}

function Cta({ onContact, className = '' }: { onContact: () => void; className?: string }) {
  return (
    <aside className={`cta ${className}`}>
      <div><p className="small">Have something in mind?</p><h3>Let's build the next one together.</h3></div>
      <div className="cta-row">
        <button type="button" className="solid" onClick={onContact}>Start a project</button>
        <a href={`mailto:${site.email}`}>Email me</a>
      </div>
    </aside>
  );
}

export function ProjectView({ work, works, onClose, onContact }: { work: Work; works: Work[]; onClose: () => void; onContact: () => void }) {
  const [copied, setCopied] = useState('');
  // the image you clicked comes first, then the rest of the project
  const images = useMemo(() => [work, ...works.filter((w) => w.project === work.project && w.id !== work.id)], [work, works]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${location.origin}/?work=${work.id}`); setCopied('Copied'); }
    catch { setCopied('Copy failed'); }
    setTimeout(() => setCopied(''), 1600);
  };
  return (
    <>
      <Head onClose={onClose}>
        <button type="button" className={`pill ${copied ? 'did' : ''}`} onClick={copy}><LinkIcon /><span aria-live="polite">{copied || 'Copy link'}</span></button>
        {work.link ? <a className="solid" href={work.link} target="_blank" rel="noopener noreferrer">Visit the site</a>
          : work.repo ? <a className="solid" href={work.repo} target="_blank" rel="noopener noreferrer">View the code</a> : null}
      </Head>
      <div className="scroll" key={work.id}>
        <p className="small">{work.category} · {work.year}{images.length > 1 && ` · ${images.length} pieces`}</p>
        <h2>{work.title}</h2>
        <p className="body">{work.description}</p>
        <ul className="tags">{work.tags.map((t) => <li key={t}>{t}</li>)}</ul>
        <div className="gallery">
          {images.map((w, i) => (
            <figure key={w.id} style={{ aspectRatio: `${w.width} / ${w.height}` }}>
              <img src={w.image} alt={`${w.title}, screenshot ${i + 1} of ${images.length}`} width={w.width} height={w.height}
                loading={i ? 'lazy' : 'eager'} onLoad={(e) => e.currentTarget.classList.add('in')} />
            </figure>
          ))}
        </div>
        {work.link && work.repo && <p className="body">The code is on <a href={work.repo} target="_blank" rel="noopener noreferrer">GitHub</a>.</p>}
        <Cta onContact={onContact} />
      </div>
    </>
  );
}

export function SelectedView({ works, onClose, onPick, onAll }: { works: Work[]; onClose: () => void; onPick: (w: Work) => void; onAll: () => void }) {
  const list = works.filter((w) => w.featured && w.id === w.project).sort((a, b) => a.featured - b.featured);
  return (
    <>
      <Head onClose={onClose}><p className="small">Selected work</p></Head>
      <div className="scroll">
        <h2>A few to start with.</h2>
        <p className="body">Hackathon prototypes, client websites and games. Pick one and the flight takes you straight to it.</p>
        <ol className="list">
          {list.map((w, i) => (
            <li key={w.id}><button type="button" onClick={() => onPick(w)}>
              <img src={w.mid} alt="" loading="lazy" />
              <span className="list-txt"><span className="list-t">{w.title}</span><span className="small">{w.category}</span></span>
              <span className="small">{String(i + 1).padStart(2, '0')}</span>
            </button></li>
          ))}
        </ol>
        <p className="body">Or <button type="button" className="inline" onClick={onAll}>fly through everything</button>, {works.length} pieces in the order they were made.</p>
      </div>
    </>
  );
}

export function AboutView({ works, onClose, onPick, onContact, onStory }: { works: Work[]; onClose: () => void; onPick: (w: Work) => void; onContact: () => void; onStory: () => void }) {
  const projects = works.filter((w) => w.id === w.project);
  const top = projects.filter((w) => w.featured).sort((a, b) => a.featured - b.featured);
  return (
    <>
      <Head onClose={onClose}><p className="small">About</p></Head>
      <div className="scroll">
        <h2>{site.about.headline}</h2>
        {site.about.paragraphs.map((p) => <p className="body" key={p}>{p}</p>)}
        <div className="facts">
          <div><p className="small">Selected projects</p><p>{top.map((w, i) => <span key={w.id}>{i > 0 && ', '}<button type="button" className="inline" onClick={() => onPick(w)}>{w.title}</button></span>)}</p></div>
          <div><p className="small">On this page</p><p>{works.length} images from {projects.length} projects</p></div>
          <div><p className="small">Elsewhere</p><p><Socials /></p></div>
          <div><p className="small">Contact</p><p><button type="button" className="inline" onClick={onContact}>Send me a message</button></p></div>
        </div>
        <p className="body">There is more: <a href="/#me" onClick={(e) => { e.preventDefault(); onStory(); }}>experience, skills and certificates</a>, or <a href={profile.resume} target="_blank" rel="noopener">my resume</a>.</p>
        <Cta onContact={onContact} className="last" />
      </div>
    </>
  );
}

export function Socials() {
  return <>{site.socials.map((s, i) => <span key={s.label}>{i > 0 && ', '}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></span>)}</>;
}

type Status = 'idle' | 'sending' | 'sent' | 'failed';

export function ContactView({ onClose }: { onClose: () => void }) {
  return (
    <>
      <Head onClose={onClose}><p className="small">Start a project</p></Head>
      <div className="scroll"><ContactForm title="Tell me what you're building." /></div>
    </>
  );
}

/** Used in the Contact panel and at the end of the story. */
export function ContactForm({ title }: { title?: string }) {
  const uid = useId();
  const [status, setStatus] = useState<Status>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [mail, setMail] = useState('');
  const form = useRef<HTMLFormElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const f = new FormData(form.current!);
    const text = (k: string) => String(f.get(k) || '').trim();
    const brief = { name: text('name'), email: text('email'), company: text('company'), needs: f.getAll('need').map(String), budget: text('budget'), message: text('message'), website: text('website') };
    const bad: Record<string, string> = {};
    if (!brief.name) bad.name = 'Please add your name.';
    if (!/^\S+@\S+\.\S+$/.test(brief.email)) bad.email = 'Please add an email I can reply to.';
    if (!brief.message) bad.message = 'Tell me a little about it.';
    setErrors(bad);
    const first = Object.keys(bad)[0];
    if (first) { form.current!.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(); return; }

    const lines = [brief.message, '', `Name: ${brief.name}`, `Email: ${brief.email}`];
    if (brief.company) lines.push(`Company: ${brief.company}`);
    if (brief.needs.length) lines.push(`Needs: ${brief.needs.join(', ')}`);
    if (brief.budget) lines.push(`Budget: ${brief.budget}`);
    setMail(`mailto:${site.email}?subject=${encodeURIComponent(`Project: ${brief.name}`)}&body=${encodeURIComponent(lines.join('\n'))}`);
    setStatus('sending');
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(brief) });
      const ok = r.ok && (await r.json().catch(() => null))?.success === true;
      setStatus(ok ? 'sent' : 'failed');
    } catch { setStatus('failed'); }
  };
  const err = (k: string) => errors[k] && <em id={uid + k}>{errors[k]}</em>;
  const invalid = (k: string) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': uid + k } : {});

  return (
    <>
      <div>
        {status === 'sent' ? (
          <div role="status"><h2>Thank you. I'll be in touch.</h2><p className="body">Your message is on its way. You can also write to <a href={`mailto:${site.email}`}>{site.email}</a>.</p></div>
        ) : (
          <form ref={form} className="form" onSubmit={submit} noValidate>
            {title && <><h2>{title}</h2><p className="body">A few lines are enough. I read every message myself.</p></>}
            <div className="two">
              <label className="field"><span>Name</span><input name="name" autoComplete="name" {...invalid('name')} />{err('name')}</label>
              <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" {...invalid('email')} />{err('email')}</label>
            </div>
            <label className="field"><span>Company or website</span><input name="company" autoComplete="organization" /></label>
            <fieldset><legend>What do you need?</legend><div className="chips">{site.services.map((s) => <label key={s}><input type="checkbox" name="need" value={s} /><span>{s}</span></label>)}</div></fieldset>
            <fieldset><legend>Budget</legend><div className="chips">{site.budgets.map((s) => <label key={s}><input type="radio" name="budget" value={s} /><span>{s}</span></label>)}</div></fieldset>
            <label className="field"><span>About the project</span><textarea name="message" rows={4} {...invalid('message')} />{err('message')}</label>
            <input name="website" className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {status === 'failed' && <p className="fail" role="alert">The form couldn't send your message. <a href={mail}>Send it as an email instead</a>; everything you wrote is filled in.</p>}
            <div className="cta-row"><button type="submit" className="solid" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send'}</button><a href={`mailto:${site.email}`}>{site.email}</a></div>
          </form>
        )}
      </div>
    </>
  );
}

/** The glass box on the left. Keeps its last content while it slides away. */
export function Box({ open, view, children, boxRef }: { open: boolean; view: string; children: ReactNode; boxRef: React.RefObject<HTMLElement> }) {
  const last = useRef<ReactNode>(null);
  const name = useRef(view);
  if (open) { last.current = children; name.current = view; }
  const before = useRef<Element | null>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (open) { before.current = document.activeElement; box?.focus({ preventScroll: true }); }
    else if (before.current instanceof HTMLElement && before.current.isConnected) before.current.focus({ preventScroll: true });
  }, [open, boxRef]);
  return <aside ref={boxRef} tabIndex={-1} className={`box ${open ? 'open' : ''}`} role="dialog" aria-label={name.current} inert={open ? undefined : ''}><div className="view" key={name.current}>{last.current}</div></aside>;
}
