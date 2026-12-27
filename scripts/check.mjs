// Opens the site in Chrome and uses it like a visitor would. Run `npm run preview` first, then `npm run check`.
import { existsSync } from 'fs';
import puppeteer from 'puppeteer-core';

const URL_ = process.argv[2] || 'http://localhost:4173/';
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((p) => p && existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
const cap = setTimeout(() => { console.log('FAIL  took longer than 60 seconds'); browser.close(); process.exit(1); }, 60000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, more = '') => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'}  ${name}${more ? `  (${more})` : ''}`); };

const DESK = { width: 1440, height: 810 }, PHONE = { width: 390, height: 844, isMobile: true, hasTouch: true };
async function visit(name, query, viewport, act, allow = /$^/, { state = 'ready', before } = {}) {
  const context = await browser.createBrowserContext(), page = await context.newPage(), problems = [];
  page.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type()) && !allow.test(m.text() + m.location().url)) problems.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400 && !allow.test(r.url())) problems.push(`${r.status()} ${r.url()}`); });
  try {
    await page.setViewport(viewport);
    // a stand-in for GitHub's list, which only answers 60 anonymous requests an hour
    await page.evaluateOnNewDocument(() => { try { sessionStorage.setItem('repos', JSON.stringify([{ name: 'A-Repository-With-Quite-A-Long-Name-To-Wrap', html_url: 'https://github.com/dhanwanth-dh', language: 'TypeScript', pushed_at: new Date().toISOString() }])); } catch { /* blank page */ } });
    if (before) await page.evaluateOnNewDocument(before);
    await page.goto(URL_ + query, { waitUntil: 'load', timeout: 20000 });
    await page.waitForSelector(`.app.${state}`, { timeout: 15000 });
    await act(page);
  } catch (e) { problems.push(e.message); }
  ok(`${name}: no errors in the browser`, !problems.length, problems.join(' | '));
  await context.close();
}
const has = (p, c) => p.$eval('.app', (e, k) => e.classList.contains(k), c);
const title = (p) => p.$eval('.box.open h2', (e) => e.textContent).catch(() => null);
const top = (p, id) => p.$eval(`#${id}`, (e) => e.getBoundingClientRect().top);
const count = (p) => p.$eval('.flyright .small', (e) => parseInt(e.textContent, 10));
const wheel = async (p, n, dy = 120) => { await p.mouse.move(720, 400); for (let i = 0; i < n; i++) { await p.mouse.wheel({ deltaY: dy }); await wait(35); } };
const until = (p, f, ...a) => p.waitForFunction(f, { timeout: 9000 }, ...a);

const jobs = [
  () => visit('flight', '', DESK, async (p) => {
    const clock = await p.$eval('time', (e) => e.textContent);
    ok('the clock shows Coimbatore time', clock === new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(new Date()), clock);
    await wait(2500);
    await wheel(p, 10);
    await until(p, () => document.querySelector('.app.far'));
    ok('scrolling flies into the work', true);
    await wait(2500);
    const a = await count(p);
    await wheel(p, 12); await wait(1500);
    const b = await count(p);
    ok('scrolling on moves through the works', b > a, `${a} to ${b}`);
    await wheel(p, 6, -120); await wait(1500);
    ok('scrolling back moves back', (await count(p)) < b);
    const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); const f = () => (++n, performance.now() - t > 2000 ? r(Math.round(n / 2)) : requestAnimationFrame(f)); f(); }));
    ok('it runs smoothly', fps >= 45, `${fps} frames a second`);
    // find a card under the pointer and click it
    let hit = null;
    for (const x of [720, 620, 820, 520, 920]) for (const y of [400, 320, 480]) { if (hit) break; await p.mouse.move(x, y); await wait(60); if (await p.$('.tip.on')) hit = [x, y, await p.$eval('.tip', (e) => e.textContent)]; }
    ok('hovering a card names it', !!hit, hit?.[2]);
    if (hit) { await p.mouse.click(hit[0], hit[1]); await wait(500); ok('clicking the card opens that project', (await title(p)) === hit[2] && p.url().includes('?work='), p.url()); }
    await p.goBack(); await wait(700);
    ok('the browser back button closes it', !(await p.$('.box.open')));
    await p.goForward(); await wait(500);
    ok('the forward button opens it again', (await title(p)) === hit?.[2]);
    await p.keyboard.press('Escape'); await wait(800);
    ok('Escape closes it', !(await p.$('.box.open')) && !p.url().includes('?'));
    await p.click('.flyright .solid');
    await until(p, () => !document.querySelector('.app.away'));
    ok('Back to home returns to the portrait', !(await has(p, 'far')));
  }),
  () => visit('panels', '?open=about', DESK, async (p) => {
    ok('a link to About opens it', /build/.test(await title(p)));
    const links = await p.$$eval('a[href^="http"]', (l) => l.map((a) => a.href));
    ok('there are no placeholder links', links.length > 0 && !links.some((l) => /YOUR_|example\.com|yourproject/.test(l)), `${links.length} links`);
    await p.evaluate(() => [...document.querySelectorAll('.topbar nav button')].find((b) => b.textContent === 'Selected').click()); await wait(500);
    const name = await p.$eval('.list li:nth-child(3) .list-t', (e) => e.textContent);
    await p.click('.list li:nth-child(3) button');
    await until(p, (n) => document.querySelector('.box.open h2')?.textContent === n && document.querySelector('.app.far'), name);
    ok('picking from Selected opens it and flies there', true, name);
    await wait(2500);
    ok('every picture in the project loads', await p.$$eval('.gallery img', (l) => l.every((i) => { i.loading = 'eager'; return true; })) && await until(p, () => [...document.querySelectorAll('.gallery img')].every((i) => i.complete && i.naturalWidth > 0)).then(() => true, () => false));
    await p.evaluate(() => [...document.querySelectorAll('.topbar nav button')].find((b) => b.textContent === 'Work').click()); await wait(900);
    ok('Work closes the panel and stays in the flight', !(await p.$('.box.open')) && (await has(p, 'far')));
  }),
  () => visit('contact', '?open=contact', DESK, async (p) => {
    await wait(600);
    await p.click('.box .form [type=submit]'); await wait(200);
    ok('an empty form is stopped', (await p.$$('.box .field em')).length === 3);
    await p.type('.box [name=name]', 'Test'); await p.type('.box [name=email]', 'test@example.com'); await p.type('.box [name=message]', 'Hello');
    await p.evaluate(() => document.querySelector('.box .chips input').click());
    await p.click('.box .form [type=submit]');
    await until(p, () => document.querySelector('.box .fail a, .box [role=status] h2'));
    const mail = await p.$eval('.box .fail a', (e) => decodeURIComponent(e.href)).catch(() => null);
    ok('a message that cannot be sent is not reported as sent', !!mail && mail.includes('Hello') && mail.includes('Email: test@example.com'));
  }, /api\/contact|status of 40[45]/),
  () => visit('phone', '', PHONE, async (p) => {
    ok('nothing is wider than the phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.click('.menu-btn'); await wait(500);
    ok('the menu opens', !!(await p.$('.menu.open')));
    await p.evaluate(() => [...document.querySelectorAll('.menu nav button')].find((b) => b.textContent === 'About').click()); await wait(800);
    ok('the menu leads to About', !!(await title(p)) && !(await p.$('.menu.open')));
    await p.click('.box .pill'); await wait(700);
    const t = await p.touchscreen.touchStart(195, 600);
    for (let y = 600; y > 200; y -= 25) { await t.move(195, y); await wait(16); }
    await t.end();
    await until(p, () => document.querySelector('.app.far'));
    ok('swiping flies into the work', true);
    await wait(1200);
    await p.evaluate(() => document.querySelector('.skip').click()); await until(p, () => document.querySelector('.app.telling')); await wait(3500);
    const y0 = await top(p, 'ai');
    const s = await p.touchscreen.touchStart(195, 650);
    for (let y = 650; y > 300; y -= 25) { await s.move(195, y); await wait(16); }
    await s.end(); await wait(900);
    ok('swiping scrolls the story', (await top(p, 'ai')) < y0 - 200);
    ok('the story fits the phone', await p.evaluate(() => ![...document.querySelectorAll('.story *')].some((e) => e.getBoundingClientRect().right > innerWidth + 1)));
  }),
  () => visit('story', '', DESK, async (p) => {
    ok('the loader leaves', await until(p, () => getComputedStyle(document.querySelector('.loader')).visibility === 'hidden').then(() => true, () => false));
    await wait(800);
    await p.keyboard.press('End');
    await until(p, () => Math.abs(document.querySelector('#contact').getBoundingClientRect().bottom - innerHeight) < 2);
    await wait(900);
    ok('the scroll ends on the contact page', true);
    await wheel(p, 6); await wait(500);
    ok('nothing comes after it', Math.abs((await p.$eval('#contact', (e) => e.getBoundingClientRect().bottom)) - DESK.height) < 2);
    await p.click('#contact [type=submit]'); await wait(200);
    ok('the form there works too', (await p.$$('#contact .field em')).length === 3);
    await p.setViewport({ width: 1100, height: 700 }); await wait(900);
    ok('resizing keeps the end in place', Math.abs((await p.$eval('#contact', (e) => e.getBoundingClientRect().bottom)) - 700) < 2);
    await p.setViewport(DESK); await wait(700);
    for (let i = 0; i < 60 && (await top(p, 'shell')) < 40; i++) { await p.mouse.wheel({ deltaY: -120 }); await wait(45); }
    await wait(1200);
    const say = async (c) => { await p.focus('#term-in'); await p.keyboard.type(c); await p.keyboard.press('Enter'); await wait(250); return p.$eval('.term-out', (e) => e.textContent); };
    ok('the terminal answers', /AI Enthusiast/.test(await say('whoami')) && /Unknown command/.test(await say('xyz')));
    await say('open jarvis');
    await until(p, () => document.querySelector('.box.open h2')?.textContent === 'JARVIS');
    ok('the terminal opens projects', p.url().includes('work=jarvis'));
    const pdf = await p.evaluate(async () => { const r = await fetch(document.querySelector('.story a[href$=".pdf"]').getAttribute('href')); return r.ok && (await r.text()).startsWith('%PDF'); });
    ok('the resume opens', pdf);
  }, /api\.github\.com|status of 403/),
  ...[[320, 568], [360, 740], [430, 932], [844, 390], [932, 430], [820, 1180]].map(([width, height]) => () => visit(`${width}x${height}`, '?work=stockai', { width, height, isMobile: true, hasTouch: true }, async (p) => {
    // anything outside the window, or cut off by the box or card it sits in
    const cut = () => p.evaluate(() => [...document.querySelectorAll('.topbar *, .menu.open *, .hero *, .flybar *, .box.open *, .story *')].filter((e) => {
      const r = e.getBoundingClientRect(), b = e.closest('.box, .code, .term, .contact-form')?.getBoundingClientRect();
      if (!r.width || e.closest('.trap, svg') || getComputedStyle(e).visibility === 'hidden') return false;
      return r.right > innerWidth + 1 || r.left < -1 || (b && r.right > b.right + 1);
    }).map((e) => e.textContent.slice(0, 20) || e.className).slice(0, 4).join(', '));
    const found = [];
    // text cut short, or two pieces of text on top of each other
    const clash = async (where, sel) => { const c = await p.evaluate((q) => {
      const l = [...document.querySelectorAll(q)].filter((e) => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden'), out = [];
      l.forEach((a, i) => { if (a.scrollWidth > a.clientWidth + 1 && getComputedStyle(a).overflow === 'hidden') out.push(`"${a.textContent}" is cut`);
        l.slice(i + 1).forEach((b) => { const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) out.push(`"${a.textContent}" over "${b.textContent}"`); }); });
      return out.join(', ');
    }, sel); if (c) found.push(`${where}: ${c}`); };
    const look = async (where) => { const c = await cut(); if (c) found.push(`${where}: ${c}`); };
    await wait(900); await look('project');
    for (const n of ['Selected', 'About', 'Contact']) {
      await p.click('.menu-btn'); await wait(450); await look('menu');
      if (n === 'Selected' && await p.$eval('.menu', (e) => e.scrollHeight > e.clientHeight + 1)) found.push('the menu does not fit');
      await p.evaluate((t) => [...document.querySelectorAll('.menu nav button')].find((b) => b.textContent === t).click(), n); await wait(450); await look(n);
    }
    await p.click('.box .pill'); await wait(500);
    for (let i = 0; i < 9; i++) { await clash('flight', '.now-i, .now-t, .now-txt .small, .flyright .small, .skip, .flyright .solid'); await p.keyboard.press('PageUp'); await wait(260); }
    await look('flight');
    await p.evaluate(() => document.querySelector('.mark').click()); await until(p, () => !document.querySelector('.app.away')); await wait(700);
    await clash('home', '.role-sm, .start, .menu-btn, .mark'); await look('home');
    await p.keyboard.press('End');
    await until(p, () => Math.abs(document.querySelector('#contact').getBoundingClientRect().bottom - innerHeight) < 2); await wait(300); await look('story');
    ok(`${width}x${height}: everything fits`, !found.length, found.join(' | '));
  })),
  () => visit('without 3D', '', DESK, async (p) => {
    ok('the plain page shows projects and contact', (await p.$$('.plain-grid button')).length > 10 && !!(await p.$('.plain #contact form')));
    await p.evaluate(() => document.querySelector('.plain').scrollTo(0, 1e6)); await wait(900);
    ok('its text appears when scrolled to', !!(await p.$('.plain #contact .rise.in')));
  }, /WebGL|3D is not available/i, { state: 'failed', before: () => { HTMLCanvasElement.prototype.getContext = ((g) => function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); })(HTMLCanvasElement.prototype.getContext); } })
];
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()(); }));
clearTimeout(cap);
await browser.close();
console.log(failed ? `\n${failed} failed.` : '\nEverything passed.');
process.exit(failed ? 1 : 0);
