import * as THREE from 'three';
import { cardFragment, cardVertex, tileFragment, tileVertex } from './shaders';
import type { Work } from '../types';

/** Distances are in world units; `pos` is how far the camera has flown. 0 is the portrait. */
const FOV = 45;
const PORTRAIT_Z = -20;
const FIRST = 34;        // pos where the first work is in front of you
const GAP = 11;          // distance between two works
const REACH = 9;         // how far ahead of the camera the current work hangs
const FIELD_CARDS = 2600;
const STRAYS = 900;
const POOL = 12;
const FRICTION = 0.94;   // per 60th of a second
const MAX_SPEED = 1.7;
const PX = 23;           // page pixels per unit once the story scrolls over the flight
const CELL = { w: 256, h: 160, cols: 8 };

interface Card { work: number; hero: boolean; x: number; y: number; z: number; w: number; slot: number }
interface Slot { mesh: THREE.Mesh; mat: THREE.RawShaderMaterial; card: number; url: string }
interface Flight { from: number; to: number; t: number; dur: number; done?: () => void }

export interface EngineEvents {
  onIndex(index: number): void;
  onZone(away: boolean, far: boolean, story: boolean): void;
  /** How far the story has scrolled, in pixels. */
  onStory(px: number): void;
  onPick(work: number): void;
  onHover(work: number, x: number, y: number): void;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function random(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const pathX = (d: number) => 7 * (Math.sin(d * 0.021) + 0.4 * Math.sin(d * 0.047));
const pathY = (d: number) => 3.2 * Math.sin(d * 0.017) + 1.4 * Math.sin(d * 0.039);

export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  private uniforms: Record<string, THREE.IUniform>;
  private tiles!: THREE.InstancedBufferGeometry;
  private show!: THREE.InstancedBufferAttribute;
  private firstCard = 0;
  private cards: Card[] = [];
  private slots: Slot[] = [];
  private textures = new Map<string, { tex: THREE.Texture; ready: boolean; used: number }>();
  private loader = new THREE.TextureLoader();
  private abort = new AbortController();
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private raf = 0;
  private last = 0;
  private time = 0;
  private pos = 0;
  private speed = 0;
  private flight: Flight | null = null;
  private intro = 0;
  private started = false;
  private pointer = { x: 0, y: 0, sx: 0, sy: 0, inside: false, px: -1, py: -1, press: 0 };
  private focus = { card: -1, t: 0, want: 0 };
  private boxed = 0;
  private box = { open: false, width: 0, project: false };
  private index = -1;
  private zone = '';
  private hover = -1;
  private slow = 0;
  private size = { w: 1, h: 1 };
  private worksEnd: number;
  private end: number;
  private storyPx = -1;

  constructor(private canvas: HTMLCanvasElement, private works: Work[], private events: EngineEvents) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders work in display colours
    this.worksEnd = FIRST + (works.length - 1) * GAP;
    this.end = this.worksEnd;
    this.uniforms = {
      uTime: { value: 0 }, uMorph: { value: 0 }, uIntro: { value: 0 }, uScale: { value: 16 }, uCut: { value: 0 },
      uRatio: { value: 0.78 }, uCenter: { value: new THREE.Vector3(0, 0, PORTRAIT_Z) },
      uTilt: { value: new THREE.Vector2() }, uPointer: { value: new THREE.Vector3() },
      uThumbs: { value: null }, uEnd: { value: 0 }, uTurn: { value: 0 }, uNet: { value: new THREE.Vector3() }, uSpan: { value: 1 }, uLeave: { value: new THREE.Vector2(0.4, 0.62) }, uDim: { value: 0 }
    };
  }

  /** Loads the portrait and the thumbnails, then starts drawing. */
  async load(progress: (p: number) => void) {
    let done = 0;
    const step = <T,>(p: Promise<T>) => p.then((v) => { progress(++done / 3); return v; });
    const [portrait, sheet] = await Promise.all([
      step(fetch('/data/portrait.json').then((r) => { if (!r.ok) throw new Error(`portrait.json: ${r.status}`); return r.json(); })),
      step(new Promise<HTMLImageElement>((ok, no) => {
        const img = new Image();
        img.onload = () => ok(img);
        img.onerror = () => no(new Error('thumbs.webp did not load'));
        img.src = '/atlas/thumbs.webp';
      }))
    ]);
    if (this.abort.signal.aborted) return;
    this.uniforms.uThumbs.value = this.thumbs(sheet);
    this.build(portrait);
    this.listen();
    this.resize();
    progress(1);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Starts the portrait assembling; called once the loader is out of the way. */
  start() { this.started = true; if (this.reduced) this.intro = 1; }

  private thumbs(img: HTMLImageElement) {
    const n = this.works.length, { w, h, cols } = CELL;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true })!;
    const data = new Uint8Array(w * h * 4 * n);
    for (let i = 0; i < n; i++) {
      ctx.drawImage(img, (i % cols) * w, Math.floor(i / cols) * h, w, h, 0, 0, w, h);
      data.set(ctx.getImageData(0, 0, w, h).data, i * w * h * 4);
    }
    const t = new THREE.DataArrayTexture(data, w, h, n);
    t.format = THREE.RGBAFormat;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }

  private build(portrait: { pitch: number; ratio: number; tiles: number[] }) {
    const rnd = random(20261);
    const { works } = this;
    const nPortrait = portrait.tiles.length / 4;
    const total = nPortrait + STRAYS + works.length;
    const home = new Float32Array(total * 4), field = new Float32Array(total * 4), info = new Float32Array(total * 4);
    const rand = new Float32Array(total * 3), show = new Float32Array(total).fill(1);
    const length = this.worksEnd + 130;
    this.uniforms.uRatio.value = portrait.ratio;

    // which portrait tiles become cards in the flight; the rest thin out into dust
    const order = Array.from({ length: nPortrait }, (_, i) => i);
    for (let i = nPortrait - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const cardAt = new Map<number, number>();
    order.slice(0, FIELD_CARDS).forEach((tile, n) => cardAt.set(tile, n));

    const place = (i: number, x: number, y: number, z: number, w: number) => field.set([x, y, z, w], i * 4);
    const around = (d: number, near: number, spread: number) => {
      const a = rnd() * Math.PI * 2, r = near + Math.pow(rnd(), 0.75) * spread;
      return [pathX(d) + Math.cos(a) * r * 1.35, pathY(d) + Math.sin(a) * r * 0.8, -d] as const;
    };
    const cards = new Map<number, Card>();

    for (let i = 0; i < nPortrait; i++) {
      const [x, y, l, layer] = portrait.tiles.slice(i * 4, i * 4 + 4);
      const lum = l / 255;
      home.set([x / 1e4, y / 1e4, portrait.pitch * (0.16 + 0.78 * Math.pow(lum, 0.72)), lum], i * 4);
      info.set([layer, works[layer].aspect, works[layer].lum, 0], i * 4);
      rand.set([rnd(), rnd(), rnd()], i * 3);
      const n = cardAt.get(i);
      if (n !== undefined) {
        const d = 30 + ((n + rnd()) / FIELD_CARDS) * (length - 30);
        const w = 1 + Math.pow(rnd(), 2) * 2.4;
        const [px, py, pz] = around(d, 6.5 + w, 34);
        place(i, px, py, pz, w);
        cards.set(i, { work: layer, hero: false, x: px, y: py, z: pz, w, slot: -1 });
      } else {
        const d = 24 + rnd() * (length - 24);
        const [px, py, pz] = around(d, 7, 40);
        place(i, px, py, pz, 0.05 + rnd() * 0.12);
      }
    }
    // specks drifting around the portrait
    for (let s = 0; s < STRAYS; s++) {
      const i = nPortrait + s, layer = Math.floor(rnd() * works.length);
      const z = -8 - rnd() * 34, spread = -z * 0.95;
      home.set([0, 0, 0, 0.6 + rnd() * 0.4], i * 4);
      place(i, (rnd() - 0.5) * 2 * spread, (rnd() - 0.5) * spread, z, (0.02 + Math.pow(rnd(), 4) * 0.075) * (-z / 20));
      info.set([layer, 1.4, works[layer].lum, 1], i * 4);
      rand.set([rnd(), rnd(), rnd()], i * 3);
    }
    // the works themselves, in order, one after another along the path
    this.firstCard = nPortrait + STRAYS;
    works.forEach((w, n) => {
      const i = this.firstCard + n, d = FIRST + n * GAP + REACH, side = n % 2 ? 1 : -1;
      const x = pathX(d - REACH) + side * (0.6 + rnd() * 1.7), y = pathY(d - REACH) + (rnd() - 0.4) * 1.5;
      const width = 4.4 + rnd() * 0.8;
      home.set([(rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3, 0, 0], i * 4);
      place(i, x, y, -d, width);
      info.set([n, w.aspect, w.lum, 2], i * 4);
      rand.set([rnd() * 0.5, rnd(), rnd()], i * 3);
      cards.set(i, { work: n, hero: true, x, y, z: -d, w: width, slot: -1 });
    });

    const { net, signal } = this.network(nPortrait, total, rnd);
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.setIndex(quad.index);
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('uv', quad.getAttribute('uv'));
    g.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 4));
    g.setAttribute('aField', new THREE.InstancedBufferAttribute(field, 4));
    g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4));
    g.setAttribute('aNet', new THREE.InstancedBufferAttribute(net, 4));
    g.setAttribute('aSignal', new THREE.InstancedBufferAttribute(signal, 2));
    g.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 3));
    this.show = new THREE.InstancedBufferAttribute(show, 1);
    this.show.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aShow', this.show);
    g.instanceCount = total;
    this.tiles = g;
    const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: tileVertex, fragmentShader: tileFragment, uniforms: this.uniforms
    }));
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    // cards remember their row in the instance buffers
    this.cards = [];
    cards.forEach((c, i) => { this.cards.push(c); this.rows.push(i); });

    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: cardVertex, fragmentShader: cardFragment,
        uniforms: { uMap: { value: null }, uAspect: { value: 1.5 }, uGone: { value: 0 }, uDim: this.uniforms.uDim }
      });
      const m = new THREE.Mesh(quad, mat);
      m.visible = false;
      this.scene.add(m);
      this.slots.push({ mesh: m, mat, card: -1, url: '' });
    }
  }
  private rows: number[] = [];

  /** Layers of neurons with connections between them, drawn with the portrait's tiles. */
  private network(count: number, total: number, rnd: () => number) {
    const net = new Float32Array(total * 4), signal = new Float32Array(total * 2);
    const layers = [5, 8, 11, 11, 8, 4].map((n, l) => Array.from({ length: n }, (_, k) => ({
      x: (l - 2.5) * 5.4, y: (k - (n - 1) / 2) * 1.75 + (rnd() - 0.5) * 0.4, z: (rnd() - 0.5) * 7
    })));
    const nodes = layers.flat();
    const links = layers.slice(0, -1).flatMap((from, l) => from.flatMap((a) =>
      [...layers[l + 1]].sort((p, q) => Math.abs(p.y - a.y) - Math.abs(q.y - a.y) + (rnd() - 0.5) * 7).slice(0, 3).map((b) => ({ a, b, phase: l * 0.5 + rnd() * 0.35 }))));
    const perNode = 62, perLink = Math.floor((count * 0.9 - nodes.length * perNode) / links.length);
    // a shuffled order, so every part of the portrait ends up everywhere
    const order = Array.from({ length: count }, (_, i) => i).sort(() => rnd() - 0.5);
    let next = 0;
    const put = (x: number, y: number, z: number, w: number, t: number, phase: number) => {
      if (next >= count) return;
      const i = order[next++];
      net.set([x, y, z, w], i * 4); signal.set([t, phase], i * 2);
    };
    for (const n of nodes) for (let k = 0; k < perNode; k++) { // evenly spread over a small ball
      const v = 1 - (2 * (k + 0.5)) / perNode, r = Math.sqrt(1 - v * v), a = k * 2.39996;
      put(n.x + Math.cos(a) * r * 0.36, n.y + v * 0.36, n.z + Math.sin(a) * r * 0.36, 0.1, -1, 0);
    }
    for (const { a, b, phase } of links) for (let k = 0; k < perLink; k++) {
      const t = (k + 0.5) / perLink;
      put(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, 0.045, t, phase);
    }
    while (next < count) put((rnd() - 0.5) * 60, (rnd() - 0.5) * 34, (rnd() - 0.5) * 26, 0.03 + rnd() * 0.05, -1, 0);
    return { net, signal };
  }

  // ---------- input ----------
  private listen() {
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void, o: AddEventListenerOptions = {}) =>
      window.addEventListener(k, f, { signal: this.abort.signal, ...o });
    const c = this.canvas, p = this.pointer;
    on('resize', () => this.resize());
    on('wheel', (e) => {
      if (this.box.open || e.ctrlKey) return;
      const px = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1);
      this.push(clamp(px, -240, 240) * 0.0026);
    }, { passive: true });
    on('keydown', (e) => {
      const el = e.target as HTMLElement;
      if (this.box.open || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ' && /^(BUTTON|A)$/.test(el.tagName)) return;
      const step: Record<string, number> = { ArrowDown: 0.42, ArrowRight: 0.42, PageDown: 1.1, ' ': 1.1, ArrowUp: -0.42, ArrowLeft: -0.42, PageUp: -1.1 };
      if (e.key in step) { e.preventDefault(); this.push(step[e.key]); }
      if (e.key === 'Home') this.goHome();
      if (e.key === 'End') this.travel(this.end, 3);
    });

    let touch: { y: number; t: number } | null = null, moved = 0, downAt = { x: 0, y: 0 };
    const opt = { signal: this.abort.signal };
    const free = (e: TouchEvent) => !(e.target as Element).closest?.('.box, .menu, .topbar, textarea');
    on('touchstart', (e) => { if (!free(e)) return; touch = { y: e.touches[0].clientY, t: performance.now() }; this.speed = 0; if (!this.box.open) this.flight = null; }, { passive: true });
    on('touchmove', (e) => {
      if (!touch || this.box.open) return;
      const y = e.touches[0].clientY, dy = touch.y - y, now = performance.now();
      const dt = Math.max(8, now - touch.t);
      this.pos = clamp(this.pos + dy * 0.05, 0, this.end);
      this.speed = clamp((dy * 0.05 * 16.7) / dt, -MAX_SPEED, MAX_SPEED);
      touch = { y, t: now };
    }, { passive: true });
    on('touchend', () => { touch = null; });

    on('pointermove', (e) => {
      p.x = (e.clientX / this.size.w) * 2 - 1; p.y = 1 - (e.clientY / this.size.h) * 2;
      p.inside = e.pointerType !== 'touch';
      p.px = e.target === c ? e.clientX : -1; p.py = e.clientY;
      moved = Math.max(moved, Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y));
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { p.inside = false; p.px = -1; }, opt);
    c.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY }; moved = 0; }, opt);
    c.addEventListener('click', (e) => {
      if (moved > 8) return;
      const hit = this.hit(e.clientX, e.clientY);
      if (hit < 0) return;
      this.speed = 0;
      this.aim(hit);
      this.events.onPick(this.cards[hit].work);
    }, opt);
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(this.raf); }, opt);
    c.addEventListener('webglcontextrestored', () => { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }, opt);
    document.addEventListener('visibilitychange', () => { this.last = performance.now(); }, opt);
  }

  private push(v: number) {
    if (!this.started) return;
    this.flight = null;
    this.speed = clamp(this.speed + v, -MAX_SPEED, MAX_SPEED);
  }

  /** False on phones and tablets, upright or sideways; matches the breakpoint in global.css. */
  private get wide() { return this.size.w > 860 && this.size.h > 500; }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.size = { w, h };
    this.storyPx = -1; // the story is placed from the window's height
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, (w < 768 ? 2 : 1.75) * (this.slow > 1 ? 0.6 : 1)));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (w < h) (this.uniforms.uLeave.value as THREE.Vector2).set(0.95, 1.5); else (this.uniforms.uLeave.value as THREE.Vector2).set(0.4, 0.62);
    // the photo fills the height; on phones it is as wide as the screen and a little more
    const view = 2 * -PORTRAIT_Z * Math.tan((FOV * Math.PI) / 360);
    const tall = Math.min(h * 1.02, w * 1.75);
    this.uniforms.uScale.value = (view * tall) / h;
    (this.uniforms.uCenter.value as THREE.Vector3).y = tall < h * 0.95 ? view * 0.06 : view * 0.02;
  }

  // ---------- commands ----------
  private travel(to: number, dur: number, done?: () => void) {
    this.speed = 0;
    this.flight = { from: this.pos, to, t: 0, dur: this.reduced ? 0.01 : dur, done };
  }
  goHome() { this.focus.want = 0; if (this.pos > 0) this.travel(0, clamp(1.6 + this.pos / 220, 1.8, 3.4)); }
  goWorks() { this.focus.want = 0; if (this.pos < FIRST || this.pos > this.worksEnd + 2) this.travel(FIRST, 2.8); }

  /** Tells the flight how tall the story after the last work is. */
  setStory(px: number) {
    const atEnd = this.pos >= this.end && this.pos > this.worksEnd;
    this.end = this.worksEnd + 8 + px / PX;
    if (atEnd) this.pos = this.end;
  }
  /** Scrolls the story to a point, from anywhere in the flight. */
  toStory(px: number) {
    this.focus.want = 0;
    const to = clamp(this.worksEnd + 8 + px / PX, 0, this.end), way = Math.abs(to - this.pos);
    this.travel(to, clamp(0.7 + way / 150, 0.7, 3.2));
  }

  /** Flies to a work and holds it in front of the camera. */
  goTo(work: number) {
    const aimed = this.cards[this.focus.card];
    if (this.focus.want && aimed?.work === work) return;
    const hero = this.cards.findIndex((c) => c.hero && c.work === work);
    if (hero < 0) return;
    const to = FIRST + work * GAP;
    this.focus.want = 0;
    this.travel(to, clamp(1 + Math.abs(to - this.pos) / 160, 0.9, 3.2), () => { if (this.box.project) this.aim(hero); });
  }
  private aim(card: number) { this.focus.card = card; this.focus.want = 1; }

  setBox(open: boolean, project: boolean, width: number) {
    this.box = { open, project, width };
    if (open && !this.flight) this.speed = 0;
    if (!project) this.focus.want = 0;
  }

  // ---------- picking ----------
  private hit(px: number, py: number) {
    if (this.uniforms.uMorph.value < 0.98 || this.uniforms.uEnd.value > 0 || this.box.open) return -1;
    const v = new THREE.Vector3(), half = Math.tan((this.camera.fov * Math.PI) / 360);
    let best = -1, near = 80;
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i], depth = this.camera.position.z - c.z;
      if (depth < 2.2 || depth > near) continue;
      v.set(c.x, c.y, c.z).project(this.camera);
      const w = (c.w / (2 * half * depth)) * this.size.h, h = w / this.works[c.work].aspect;
      if (w < 14) continue;
      if (Math.abs((v.x * 0.5 + 0.5) * this.size.w - px) < w / 2 + 2 && Math.abs((0.5 - v.y * 0.5) * this.size.h - py) < h / 2 + 2) { best = i; near = depth; }
    }
    return best;
  }

  // ---------- sharp textures for the cards that are close ----------
  private texture(url: string) {
    let e = this.textures.get(url);
    if (!e) {
      const entry = { tex: null as unknown as THREE.Texture, ready: false, used: this.time };
      entry.tex = this.loader.load(url, () => { entry.ready = true; }, undefined, () => { /* the thumbnail stays */ });
      entry.tex.colorSpace = THREE.NoColorSpace;
      entry.tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      e = entry;
      this.textures.set(url, e);
      if (this.textures.size > 36) {
        const old = [...this.textures].filter(([, x]) => x.used < this.time - 2).sort((a, b) => a[1].used - b[1].used)[0];
        if (old) { old[1].tex.dispose(); this.textures.delete(old[0]); }
      }
    }
    e.used = this.time;
    return e;
  }

  private sharpen() {
    const half = Math.tan((this.camera.fov * Math.PI) / 360), dpr = this.renderer.getPixelRatio();
    const wanted: { i: number; depth: number }[] = [];
    if (this.uniforms.uMorph.value > 0.999) {
      for (let i = 0; i < this.cards.length; i++) {
        const c = this.cards[i], depth = this.camera.position.z - c.z;
        if (!c.hero && this.uniforms.uEnd.value > 0) continue;
        if (depth < 1.2 || depth > 45 || depth < this.uniforms.uCut.value) continue;
        const px = (c.w / (2 * half * depth)) * this.size.h * dpr;
        if (px < 200) continue;
        // off screen?
        if (Math.abs(c.x - this.camera.position.x) - c.w > depth * half * this.camera.aspect * 1.7) continue;
        wanted.push({ i, depth });
      }
      wanted.sort((a, b) => a.depth - b.depth);
      wanted.length = Math.min(wanted.length, POOL);
    }
    let changed = false;
    const keep = new Set(wanted.map((w) => w.i));
    for (const s of this.slots) if (s.card >= 0 && !keep.has(s.card)) {
      this.cards[s.card].slot = -1;
      this.show.setX(this.rows[s.card], 1);
      s.card = -1; s.mesh.visible = false; s.url = ''; changed = true;
    }
    for (const { i } of wanted) {
      const c = this.cards[i], url = this.works[c.work].mid, t = this.texture(url);
      if (!t.ready || c.slot >= 0) continue;
      const n = this.slots.findIndex((s) => s.card < 0);
      if (n < 0) break;
      const s = this.slots[n], a = this.works[c.work].aspect;
      s.card = i; s.url = url; c.slot = n; changed = true;
      s.mat.uniforms.uMap.value = t.tex;
      s.mat.uniforms.uAspect.value = a;
      s.mesh.position.set(c.x, c.y, c.z);
      s.mesh.scale.set(c.w, c.w / a, 1);
      s.mesh.visible = true;
      this.show.setX(this.rows[i], 0);
    }
    // have the next works ready before you reach them
    if (this.pos > 1 || this.started) for (let k = 0; k < 4; k++) {
      const w = this.works[Math.max(0, this.index) + k];
      if (w) this.texture(w.mid);
    }
    for (const s of this.slots) if (s.card >= 0) {
      const c = this.cards[s.card], k = s.card === this.hover ? 1.03 : 1, x = s.mesh.scale.x + (c.w * k - s.mesh.scale.x) * 0.18;
      s.mesh.scale.set(x, x / this.works[c.work].aspect, 1);
      // a card you fly past dissolves before it fills the window; the one you opened stays
      const part = c.w / (2 * half * this.camera.aspect * (this.camera.position.z - c.z)), leave = this.uniforms.uLeave.value as THREE.Vector2;
      const held = s.card === this.focus.card ? smooth(0, 0.6, this.focus.t) : 0;
      s.mat.uniforms.uGone.value = smooth(leave.x, leave.y, part) * (1 - held);
    }
    if (changed) this.show.needsUpdate = true;
  }

  // ---------- every frame ----------
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000, dt = clamp(raw, 0.001, 0.05), f = dt * 60;
    this.last = now;
    this.time += dt;
    const { uniforms: u, pointer: p, focus, camera } = this;

    // a slow machine gets fewer pixels rather than fewer frames
    if (this.slow < 2 && this.intro >= 1 && raw < 0.5) {
      this.slow = clamp(this.slow + (raw > 0.03 ? dt / 2 : -dt / 2), 0, 1);
      if (this.slow === 1) { this.slow = 2; this.resize(); }
    }

    if (this.started) this.intro = Math.min(1, this.intro + dt / 2.6);
    u.uIntro.value = 1 - Math.pow(1 - this.intro, 3);

    // travel: a flight to somewhere, or your own speed running out
    if (this.flight) {
      const fl = this.flight;
      fl.t = Math.min(1, fl.t + dt / fl.dur);
      const before = this.pos;
      this.pos = fl.from + (fl.to - fl.from) * ease(fl.t);
      this.speed = clamp((this.pos - before) / f, -MAX_SPEED, MAX_SPEED);
      if (fl.t >= 1) { this.flight = null; this.speed = 0; fl.done?.(); }
    } else if (!this.box.open) {
      this.pos += this.speed * f;
      this.speed *= Math.pow(FRICTION, f);
      if (this.pos <= 0 || this.pos >= this.end) { this.pos = clamp(this.pos, 0, this.end); this.speed = 0; }
      // never rest halfway between the portrait and the works
      if (Math.abs(this.speed) < 0.02 && this.pos > 0.01 && this.pos < FIRST - 0.5) {
        const back = this.speed < 0 || this.pos < 2.5;
        this.travel(back ? 0 : FIRST, back ? 1.1 : 1 + (FIRST - this.pos) / 26);
      }
    }
    const morph = smooth(0.5, 25, this.pos);
    u.uMorph.value = morph;
    u.uTime.value = this.time;

    // the box pushes the view into the space beside it
    this.boxed += ((this.box.open ? 1 : 0) - this.boxed) * (1 - Math.pow(0.9, f));
    if (Math.abs(this.boxed - (this.box.open ? 1 : 0)) < 0.001) this.boxed = this.box.open ? 1 : 0;
    if (this.box.width > 0) this.shift = this.box.width;
    const shift = this.wide ? (this.boxed * this.shift) / 2 : 0;

    // camera
    const drift = this.reduced ? 0 : 1;
    p.sx += (p.x * drift - p.sx) * (1 - Math.pow(0.94, f));
    p.sy += (p.y * drift - p.sy) * (1 - Math.pow(0.94, f));
    const lead = smooth(0, FIRST, this.pos);
    // past the last work the camera slows down and hovers in front of the network
    const stop = this.worksEnd + 26, at = this.pos < stop ? this.pos : stop + Math.min(5, (this.pos - stop) * 0.03);
    let x = pathX(at) * lead + p.sx * 0.55, y = pathY(at) * lead + p.sy * 0.35, z = -at;
    u.uEnd.value = smooth(this.worksEnd + 3, stop, this.pos);
    u.uTurn.value = 0.35 * Math.sin(this.time * 0.11) + p.sx * 0.22;
    (u.uNet.value as THREE.Vector3).set(pathX(stop) + (this.wide ? 5 : 0), pathY(stop) + 0.5, -(stop + 27));
    // the network steps back while there is text to read over it
    const reading = smooth(this.worksEnd + 20, this.worksEnd + 45, this.pos);
    focus.t += (focus.want - focus.t) * (1 - Math.pow(focus.want ? 0.93 : 0.9, f));
    if (!focus.want && focus.t < 0.002) focus.t = 0;
    const aimed = this.cards[focus.card];
    if (aimed && focus.t > 0) {
      const half = Math.tan((FOV * Math.PI) / 360), aspect = this.works[aimed.work].aspect;
      const free = this.wide && this.box.open ? 1 - this.shift / this.size.w : 1;
      const dist = Math.max(aimed.w / (2 * half * camera.aspect * free * 0.8), aimed.w / aspect / (2 * half * 0.62));
      x += (aimed.x + p.sx * 0.15 - x) * focus.t;
      y += (aimed.y + p.sy * 0.1 - y) * focus.t;
      z += (aimed.z + dist - z) * focus.t;
      u.uCut.value = focus.want && focus.t > 0.5 ? dist * 0.96 : 0;
    } else u.uCut.value = 0;
    camera.position.set(x, y, z);
    const turn = (1 - focus.t) * lead * (1 - u.uEnd.value);
    camera.rotation.set(p.sy * 0.012 * turn, -p.sx * 0.02 * turn, -clamp(this.speed * (pathX(this.pos + 4) - pathX(this.pos)) * 0.012, -0.06, 0.06) * turn);
    const rush = drift * Math.min(1, Math.abs(this.speed) / MAX_SPEED);
    camera.fov += (FOV + rush * 12 * lead - camera.fov) * (1 - Math.pow(0.92, f));
    if (shift > 0.5) camera.setViewOffset(this.size.w, this.size.h, -shift, 0, this.size.w, this.size.h);
    else camera.clearViewOffset();
    u.uSpan.value = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    u.uDim.value = Math.max(this.boxed * (this.box.project || focus.t > 0.1 ? 0 : 1), reading * 1.5);
    // the portrait answers the pointer
    (u.uTilt.value as THREE.Vector2).set(-p.sx * 0.09, -p.sy * 0.05);
    const reach = -PORTRAIT_Z * Math.tan((FOV * Math.PI) / 360);
    const press = p.inside && p.px >= 0 && !this.box.open && drift ? 1 : 0;
    p.press += (press - p.press) * (1 - Math.pow(0.93, f));
    const up = u.uPointer.value as THREE.Vector3, cy = (u.uCenter.value as THREE.Vector3).y;
    up.x += (p.x * reach * camera.aspect + p.sx * 0.55 - up.x) * (1 - Math.pow(0.85, f));
    up.y += (p.y * reach + p.sy * 0.35 - cy - up.y) * (1 - Math.pow(0.85, f));
    up.z = p.press * (1 - lead);

    this.report();
    this.sharpen();
    this.renderer.render(this.scene, camera);
  };
  private shift = 0;

  private report() {
    const index = clamp(Math.round((this.pos - FIRST) / GAP), 0, this.works.length - 1);
    if (index !== this.index) { this.index = index; this.events.onIndex(index); }
    const away = this.pos > 2.5, far = this.pos > 14, story = this.pos > this.worksEnd + 9, zone = `${away}${far}${story}`;
    if (zone !== this.zone) { this.zone = zone; this.events.onZone(away, far, story); }
    const px = Math.max(0, (this.pos - this.worksEnd - 8) * PX);
    if (px !== this.storyPx) { this.storyPx = px; this.events.onStory(px); }
    const p = this.pointer;
    this.hover = p.inside && p.px >= 0 ? this.hit(p.px, p.py) : -1;
    this.events.onHover(this.hover < 0 ? -1 : this.cards[this.hover].work, p.px, p.py);
    this.canvas.style.cursor = this.hover < 0 ? '' : 'pointer';
  }

  /** For the automated checks. */
  get state() { return { pos: this.pos, index: this.index, focus: this.focus.t, sharp: this.slots.filter((s) => s.card >= 0).length, slow: this.slow, dpr: this.renderer.getPixelRatio() }; }

  dispose() {
    this.abort.abort();
    cancelAnimationFrame(this.raf);
    this.textures.forEach((t) => t.tex.dispose());
    this.tiles?.dispose();
    this.slots.forEach((s) => s.mat.dispose());
    (this.uniforms.uThumbs.value as THREE.Texture | null)?.dispose();
    this.renderer.dispose();
  }
}
