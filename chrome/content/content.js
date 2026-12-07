// Snowpin page effects: snow, piles, settling caps, lights, Santa, gifts, snowballs,
// snowmen, fireworks and fog. One requestAnimationFrame loop drives everything.
(() => {
  if (window.__snowpin) return;
  window.__snowpin = true;
  const SP = globalThis.SP, A = SP.Audio;
  const host = location.hostname;
  const SNOWMEN_KEY = 'snowmen:' + host;
  const WEEK = 7 * 24 * 3600 * 1000;
  let S = Object.assign({}, SP.DEFAULTS, { wardrobe: Object.assign({}, SP.DEFAULT_WARDROBE) });
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  let RM = mq.matches;
  let siteExcluded = false;

  // ---------- DOM ----------
  const mk = (tag, id, cls) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; return e; };
  const root = mk('div', 'sp-root', 'sp-hidden');
  root.setAttribute('aria-hidden', 'false');
  const canvas = mk('canvas', 'sp-canvas');
  const ctx = canvas.getContext('2d');
  const vignette = mk('div', 'sp-vignette');
  const lightsEl = mk('div', 'sp-lights');
  const santaEl = mk('div', 'sp-santa');
  santaEl.title = 'Click the sleigh to drop a gift!';
  santaEl.setAttribute('role', 'button');
  santaEl.setAttribute('aria-label', 'Santa\'s sleigh: click to drop a gift');
  santaEl.innerHTML = santaSvg();
  root.append(canvas, vignette, lightsEl, santaEl);
  document.documentElement.append(root);

  const fx = new SP.FX();
  let lastBoom = 0;
  fx.onBoom = () => { const n = performance.now(); if (n - lastBoom > 120) { lastBoom = n; A.play('boom'); } };
  A.armGesture(window);

  let toastEl = null, toastT = 0;
  function toast(text, ms = 5000) {
    if (toastEl) toastEl.remove();
    toastEl = mk('div', null, 'sp-toast');
    toastEl.setAttribute('role', 'status');
    toastEl.textContent = text;
    root.append(toastEl);
    clearTimeout(toastT);
    toastT = setTimeout(() => { if (toastEl) { toastEl.remove(); toastEl = null; } }, ms);
  }

  SP.Notes.init({ container: root, toast, onReminderDue, onFab: () => togglePanel() });

  // Settings panel: the toolbar popup, shown in the page next to the Snowpin button.
  let panel = null;
  function togglePanel(force) {
    const open = force === undefined ? !panel : force;
    if (!open) {
      if (panel) { panel.remove(); panel = null; }
      if (SP.Notes.fab) SP.Notes.fab.setAttribute('aria-expanded', 'false');
      return;
    }
    if (panel) return;
    panel = mk('iframe', 'sp-panel');
    panel.src = chrome.runtime.getURL('popup/popup.html') + '?embedded=1';
    panel.title = 'Snowpin settings';
    panel.setAttribute('allow', 'clipboard-write');
    root.append(panel);
    if (SP.Notes.fab) SP.Notes.fab.setAttribute('aria-expanded', 'true');
  }
  addEventListener('message', (e) => {
    if (panel && e.source === panel.contentWindow && e.data && e.data.snowpin === 'close') togglePanel(false);
  });
  addEventListener('pointerdown', (e) => {
    if (panel && !e.composedPath().some((n) => n === panel || n === SP.Notes.fab)) togglePanel(false);
  }, true);

  // ---------- Sizing ----------
  let W = 0, H = 0, DPR = 1;
  const CW = 4; // pile column width (px)
  let pile = new Float32Array(0), capNoise = new Float32Array(0), topLevel = 0;

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    const nw = window.innerWidth, nh = window.innerHeight;
    canvas.width = Math.round(nw * DPR); canvas.height = Math.round(nh * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const cols = Math.ceil(nw / CW) + 2;
    const np = new Float32Array(cols);
    for (let i = 0; i < cols; i++) np[i] = pile.length ? pile[Math.min(pile.length - 1, Math.floor(i * pile.length / cols))] : 4 + 3 * Math.sin(i * 0.05) + 2 * Math.sin(i * 0.17);
    pile = np;
    capNoise = new Float32Array(cols);
    for (let i = 0; i < cols; i++) capNoise[i] = 0.55 + 0.25 * Math.sin(i * 0.09) + 0.2 * Math.sin(i * 0.31 + 1);
    W = nw; H = nh;
    buildLights();
    syncFlakeCount(true);
    for (const s of snowmen) s.spr = null;
  }
  const pileMax = () => Math.min(60, H * 0.08);
  const pileAt = (x) => (S.pile ? pile[Math.max(0, Math.min(pile.length - 1, (x / CW) | 0))] || 0 : 0);

  // ---------- Flake sprites ----------
  const spriteCache = new Map();
  function hexRgb(hex) { const n = parseInt((hex || '#ffffff').slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function sprite(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size / 2); return c; }
  function soft(color, core = 0.4) {
    return sprite(32, (x, c) => {
      const [r, g, b] = hexRgb(color);
      const gr = x.createRadialGradient(c, c, 0, c, c, c);
      // faint blue-grey rim so white flakes still show on white pages
      const rim = x.createRadialGradient(c, c, c * 0.35, c, c, c * 0.75);
      rim.addColorStop(0, 'rgba(70,100,140,0.45)'); rim.addColorStop(1, 'rgba(70,100,140,0)');
      x.fillStyle = rim; x.fillRect(0, 0, 32, 32);
      gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(core, `rgba(${r},${g},${b},0.95)`); gr.addColorStop(0.6, `rgba(${r},${g},${b},0.5)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    });
  }
  function glint(x, c, len, color, w) {
    x.fillStyle = color;
    x.beginPath(); x.moveTo(c - len, c); x.lineTo(c, c - w); x.lineTo(c + len, c); x.lineTo(c, c + w); x.fill();
    x.beginPath(); x.moveTo(c, c - len); x.lineTo(c + w, c); x.lineTo(c, c + len); x.lineTo(c - w, c); x.fill();
  }
  function spritesFor(style, color) {
    const key = style + color;
    if (spriteCache.has(key)) return spriteCache.get(key);
    let arr = [];
    const [r, g, b] = hexRgb(color);
    if (style === 'classic' || style === 'blizzard') arr = [soft(color, 0.45), soft(color, 0.25)];
    else if (style === 'fluffy') {
      for (let v = 0; v < 3; v++) arr.push(sprite(48, (x, c) => {
        for (let i = 0; i < 6; i++) {
          const a = Math.random() * 6.28, d = Math.random() * c * 0.35, rr = c * (0.3 + Math.random() * 0.25);
          const gr = x.createRadialGradient(c + Math.cos(a) * d, c + Math.sin(a) * d, 0, c + Math.cos(a) * d, c + Math.sin(a) * d, rr);
          gr.addColorStop(0, `rgba(${r},${g},${b},0.75)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
          x.fillStyle = gr; x.fillRect(0, 0, 48, 48);
        }
      }));
    } else if (style === 'crystal') {
      for (let v = 0; v < 3; v++) arr.push(sprite(64, (x, c) => {
        x.strokeStyle = `rgba(${r},${g},${b},0.95)`; x.lineCap = 'round'; x.lineWidth = 3;
        x.shadowColor = `rgba(${r},${g},${b},0.8)`; x.shadowBlur = 4;
        x.translate(c, c);
        for (let i = 0; i < 6; i++) {
          x.rotate(Math.PI / 3);
          x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -c * 0.85);
          const b1 = 0.35 + v * 0.08, b2 = 0.6;
          for (const p of [b1, b2]) {
            const yy = -c * 0.85 * p, l = c * (0.32 - p * 0.18);
            x.moveTo(0, yy); x.lineTo(-l, yy - l); x.moveTo(0, yy); x.lineTo(l, yy - l);
          }
          x.stroke();
        }
      }));
    } else if (style === 'golden') {
      arr.push(sprite(32, (x, c) => {
        const gr = x.createRadialGradient(c, c, 0, c, c, c);
        gr.addColorStop(0, '#fff6d0'); gr.addColorStop(0.35, 'rgba(255,205,70,0.95)'); gr.addColorStop(1, 'rgba(245,170,0,0)');
        x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
      }));
      arr.push(sprite(32, (x, c) => {
        const gr = x.createRadialGradient(c, c, 0, c, c, c * 0.6);
        gr.addColorStop(0, 'rgba(255,230,140,0.9)'); gr.addColorStop(1, 'rgba(255,190,40,0)');
        x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
        glint(x, c, c * 0.95, '#ffe58a', c * 0.14);
      }));
    } else if (style === 'rainbow') {
      for (let hue = 0; hue < 360; hue += 45) arr.push(sprite(32, (x, c) => {
        const gr = x.createRadialGradient(c, c, 0, c, c, c * 0.7);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, `hsla(${hue},100%,70%,0.95)`); gr.addColorStop(1, `hsla(${hue},100%,60%,0)`);
        x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
        glint(x, c, c * 0.95, `hsla(${hue},100%,85%,0.9)`, c * 0.1);
      }));
    }
    spriteCache.set(key, arr);
    return arr;
  }

  // ---------- Flakes ----------
  const RADIUS = { classic: [1.5, 4], fluffy: [3, 7], crystal: [4, 8.5], golden: [1.5, 4.2], blizzard: [1, 3], rainbow: [2, 4.5] };
  const DENSITY = { light: 45, normal: 110, heavy: 230 };
  let override = null; // { style, until, mult }
  let flakes = [], sprites = [];
  const curStyle = () => (override ? override.style : S.snowStyle);
  const curColor = () => (curStyle() === 'golden' || curStyle() === 'rainbow' ? '' : S.flakeColor);

  function targetCount() {
    if (!S.snowOn && !override) return 0;
    const st = curStyle();
    let n = DENSITY[S.intensity] || DENSITY.normal;
    n *= (W * H) / 1e6;
    if (st === 'blizzard') n *= 1.5;
    if (override && override.mult) n *= override.mult;
    if (RM) n *= 0.3;
    return Math.min(800, Math.round(n));
  }
  function resetFlake(f, top) {
    const st = curStyle(), rr = RADIUS[st] || RADIUS.classic;
    f.r = (rr[0] + Math.random() * (rr[1] - rr[0])) * S.flakeSize;
    f.x = Math.random() * (W + 200) - (st === 'blizzard' ? 200 : 0);
    f.y = top ? -f.r * 2 - Math.random() * 30 : Math.random() * H;
    f.vy = (20 + f.r * 8) * S.flakeSpeed * (0.8 + Math.random() * 0.4);
    f.vx = 0; f.ph = Math.random() * 6.28; f.sw = 0.5 + Math.random() * 1.2;
    f.spr = Math.floor(Math.random() * sprites.length);
    f.rot = Math.random() * 6.28; f.vr = (Math.random() - 0.5) * 1.2;
    return f;
  }
  function syncFlakeCount(rebuild) {
    sprites = spritesFor(curStyle(), curColor());
    const n = targetCount();
    if (rebuild) flakes = [];
    while (flakes.length < n) flakes.push(resetFlake({}, false));
    if (flakes.length > n) flakes.length = n;
  }

  // ---------- Settling on headings and images ----------
  const visibleEls = new Set(), watched = new WeakSet();
  let caps = new WeakMap(), targets = [], targetsDirty = true;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visibleEls.add(e.target) : visibleEls.delete(e.target);
    targetsDirty = true;
  });
  function scanTargets() {
    if (!S.settle || !isActive()) return;
    const els = document.querySelectorAll('h1, h2, h3, img');
    for (let i = 0; i < els.length && i < 400; i++) {
      const el = els[i];
      if (!watched.has(el)) { watched.add(el); io.observe(el); }
    }
  }
  const range = document.createRange();
  const glyphOffset = new WeakMap(); // line-box top -> top of the letters, per heading
  function rectOf(el) {
    if (el.tagName === 'IMG') return el.getBoundingClientRect();
    range.selectNodeContents(el);
    const rects = range.getClientRects();
    const r = rects.length ? rects[0] : el.getBoundingClientRect();
    let off = glyphOffset.get(el);
    if (off == null) {
      const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize) || 16;
      const lh = cs.lineHeight === 'normal' ? fs * 1.2 : parseFloat(cs.lineHeight) || fs * 1.2;
      off = Math.max(0, (lh - fs) / 2) + fs * 0.12;
      glyphOffset.set(el, off);
    }
    let left = r.left, right = r.right;
    for (const q of rects) if (Math.abs(q.top - r.top) < 2) { left = Math.min(left, q.left); right = Math.max(right, q.right); }
    return { left, right, width: right - left, top: r.top + off, bottom: r.bottom, height: r.height };
  }
  function refreshTargets() {
    targetsDirty = false;
    const list = [];
    for (const el of visibleEls) {
      if (!el.isConnected) { visibleEls.delete(el); continue; }
      const r = rectOf(el);
      const img = el.tagName === 'IMG';
      if (r.width < 40 || (img && r.height < 30) || r.top < 26 || r.top > H - 20 || r.bottom < 0) continue;
      list.push({ el, l: r.left, r: r.right, top: r.top, max: img ? 9 : 7, w: r.width });
    }
    list.sort((a, b) => b.w - a.w);
    targets = list.slice(0, 45);
    for (const t of targets) {
      const cols = Math.ceil((t.r - t.l) / CW) + 1;
      let c = caps.get(t.el);
      if (!c || c.length !== cols) { const nc = new Float32Array(cols); if (c) nc.set(c.subarray(0, Math.min(cols, c.length))); c = nc; caps.set(t.el, c); }
      t.cap = c;
    }
  }
  addEventListener('scroll', () => { targetsDirty = true; }, { passive: true, capture: true });

  // ---------- Mouse ----------
  const mouse = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };
  addEventListener('pointermove', (e) => {
    const now = performance.now(), dt = Math.max(8, now - mouse.t) / 1000;
    if (mouse.t && now - mouse.t < 100) {
      mouse.vx = mouse.vx * 0.5 + ((e.clientX - mouse.x) / dt) * 0.5;
      mouse.vy = mouse.vy * 0.5 + ((e.clientY - mouse.y) / dt) * 0.5;
    }
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = now;
  }, { passive: true });

  // ---------- Lights ----------
  const PAL8 = ['#ff3b3b', '#2ecc71', '#3b8bff', '#ffd23b', '#ff8c1a', '#c86bff', '#ffffff', '#ff6fb5'];
  let bulbs = [], bulbOverride = [], lightParty = 0, lightAcc = 0, lightT = 0;
  function lightsShown() { return S.lightsOn || lightParty > performance.now(); }
  function buildLights() {
    lightsEl.textContent = ''; bulbs = [];
    if (!lightsShown() || !W) return;
    const n = Math.max(6, Math.floor(W / 46)), sp = W / n, segN = 4, segW = sp * segN, y0 = 2, cy = 34;
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', W); svg.setAttribute('height', 50);
    let d = `M0 ${y0}`;
    for (let x = 0; x < W + segW; x += segW) d += ` Q${x + segW / 2} ${cy} ${x + segW} ${y0}`;
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', d); path.setAttribute('fill', 'none'); path.setAttribute('stroke', '#24332a'); path.setAttribute('stroke-width', '2');
    svg.append(path); lightsEl.append(svg);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * sp, t = (x % segW) / segW;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y0;
      const slope = 2 * (1 - t) * (cy - y0) - 2 * t * (cy - y0);
      const b = mk('div', null, 'sp-bulb');
      b.style.left = x + 'px'; b.style.top = (y + 3) + 'px';
      b.style.transform = `rotate(${Math.atan2(slope, segW) * 57 * 0.6}deg)`;
      b.title = 'Click to change colour';
      const idx = i;
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); e.preventDefault();
        A.unlock();
        bulbOverride[idx] = ((bulbOverride[idx] == null ? -1 : bulbOverride[idx]) + 1) % PAL8.length;
        bulbs[idx].last = '';
        A.play('tink');
      });
      lightsEl.append(b);
      bulbs.push({ el: b, last: '', through: false });
    }
    lightAcc = 1; hitAcc = 2;
  }
  const PATTERN_PAL = {
    classic: ['#ff3b3b', '#2ecc71', '#3b8bff', '#ffd23b', '#ff8c1a'],
    icy: ['#bfe9ff', '#7fd3ff', '#ffffff', '#9bb8ff'],
    party: PAL8
  };
  function bulbState(p, i, t) {
    const rnd = RM ? 0.5 : Math.random();
    switch (p) {
      case 'warm': return ['#ffd59a', 0.75 + 0.25 * (RM ? 1 : Math.sin(t * 1.3 + i * 2.1))];
      case 'chasing': return [PATTERN_PAL.classic[i % 5], ((i - Math.floor(t * 5)) % 3 + 3) % 3 === 0 ? 1 : 0.25];
      case 'rainbow': return [`hsl(${((i * 24 - t * 90) % 360 + 360) % 360},100%,60%)`, 1];
      case 'candy': return [(i + Math.floor(t)) % 2 ? '#ff2a3d' : '#ffffff', 1];
      case 'icy': return [PATTERN_PAL.icy[i % 4], 0.6 + 0.4 * Math.sin(t * 3 + i * 1.7)];
      case 'firelight': return [`hsl(${15 + rnd * 25},100%,${48 + rnd * 12}%)`, 0.55 + rnd * 0.45];
      case 'golden': return ['#ffcc33', 0.55 + 0.45 * Math.sin(t * 2 - i * 0.5)];
      case 'party': return [PAL8[Math.floor(RM ? i : Math.random() * 8) % 8], RM ? 1 : (Math.random() < 0.7 ? 1 : 0.2)];
      case 'starry': return ['#fffbe6', RM ? 0.8 : (Math.random() < 0.12 ? 1 : 0.3)];
      default: return [PATTERN_PAL.classic[i % 5], 0.8 + 0.2 * Math.sin(t * 2 + i)];
    }
  }
  // A bulb over a page link/button/input lets clicks through, so it never blocks the site's header.
  const INTERACTIVE = 'a[href], button, input, select, textarea, summary, label, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [onclick], [tabindex]:not([tabindex="-1"])';
  let hitAcc = 2;
  function refreshBulbHits() {
    for (const b of bulbs) {
      const r = b.el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const under = document.elementsFromPoint(x, y).find((e) => !root.contains(e));
      const blocked = !!(under && under.closest(INTERACTIVE));
      if (blocked !== b.through) { b.through = blocked; b.el.style.pointerEvents = blocked ? 'none' : ''; }
    }
  }
  function updateLights(dt) {
    if (!bulbs.length) return;
    if ((hitAcc += dt) > 1.5) { hitAcc = 0; refreshBulbHits(); }
    if (!RM) lightT += dt;
    lightAcc += dt;
    if (lightAcc < 0.1) return;
    lightAcc = 0;
    const p = lightParty > performance.now() ? 'party' : S.lightPattern;
    for (let i = 0; i < bulbs.length; i++) {
      let [c, k] = bulbOverride[i] != null ? [PAL8[bulbOverride[i]], 1] : bulbState(p, i, lightT);
      k = Math.round(k * 10) / 10;
      const key = c + k;
      const b = bulbs[i];
      if (b.last === key) continue;
      b.last = key;
      b.el.style.backgroundColor = c;
      b.el.style.opacity = (0.4 + 0.6 * k).toFixed(2);
      b.el.style.boxShadow = k > 0.3 ? `0 0 ${(4 + 10 * k).toFixed(0)}px ${(1 + 3 * k).toFixed(0)}px ${c}` : 'none';
    }
  }

  // ---------- Santa & gifts ----------
  const SANTA_RANGE = { rare: [600, 1200], normal: [180, 420], often: [45, 120] };
  let santa = null, nextSanta = 0;
  function scheduleSanta() {
    if (!S.santaOn || RM) { nextSanta = 0; return; }
    const r = SANTA_RANGE[S.santaFreq] || SANTA_RANGE.normal;
    nextSanta = performance.now() + (r[0] + Math.random() * (r[1] - r[0])) * 1000;
  }
  function launchSanta(o = {}) {
    if (santa) { if (o.reminder) santa.reminders.push(o.reminder); return; }
    const dir = Math.random() < 0.5 ? 1 : -1;
    const kind = SANTA_KINDS[Math.floor(Math.random() * SANTA_KINDS.length)];
    santa = { t: 0, dur: (W + 600) / (230 * (0.75 + Math.random() * 0.6)), dir, kind, y0: 50 + Math.random() * Math.min(180, H * 0.22), reminders: o.reminder ? [o.reminder] : [], x: -300, y: 0 };
    santaEl.style.display = 'block';
    A.play('bells');
    loop.kick();
  }
  // Flight styles, picked at random each time so Santa never flies the same way twice in a row.
  const SANTA_KINDS = ['wave', 'dive', 'climb', 'loop', 'zigzag', 'diagonal'];
  function santaY(kind, p, y0) {
    switch (kind) {
      case 'dive': return y0 + Math.sin(p * Math.PI) * H * 0.38;
      case 'climb': return y0 + H * 0.35 - Math.sin(p * Math.PI) * H * 0.3;
      case 'zigzag': return y0 + Math.sin(p * Math.PI * 7) * 45;
      case 'diagonal': return -120 + p * (H * 0.6);
      default: return y0 + Math.sin(p * Math.PI * 3) * 22;
    }
  }
  function santaPos(p) {
    const span = W + 600;
    let x = santa.dir > 0 ? -300 + p * span : W - p * span;
    let y = santaY(santa.kind, p, santa.y0);
    if (santa.kind === 'loop' && p > 0.4 && p < 0.6) { // a full loop-the-loop mid-screen
      const a = ((p - 0.4) / 0.2) * Math.PI * 2, R = 80;
      x -= santa.dir * Math.sin(a) * R * 1.6; y -= (1 - Math.cos(a)) * R;
    }
    return [x, y];
  }
  function updateSanta(dt) {
    if (!santa) {
      if (nextSanta && performance.now() > nextSanta) { launchSanta(); }
      return;
    }
    santa.t += dt;
    const p = santa.t / santa.dur;
    [santa.x, santa.y] = santaPos(p);
    const [nx, ny] = santaPos(Math.min(1, p + 0.004));
    let tilt = Math.atan2(ny - santa.y, (nx - santa.x) * santa.dir) * 180 / Math.PI;
    if (santa.kind !== 'loop') tilt = Math.max(-28, Math.min(28, tilt));
    santaEl.style.transform = `translate3d(${santa.x.toFixed(1)}px,${santa.y.toFixed(1)}px,0) scaleX(${santa.dir}) rotate(${tilt.toFixed(1)}deg)`;
    if (santa.reminders.length && p > 0.45) {
      dropGift(santa.x + 150, santa.y + 70, { note: santa.reminders.shift() });
    }
    if (p >= 1) {
      santaEl.style.display = 'none';
      while (santa.reminders.length) { const id = santa.reminders.shift(); SP.Notes.reveal(id, W / 2, H / 2); }
      santa = null;
      scheduleSanta();
    }
  }
  santaEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault();
    if (!santa) return;
    if (gifts.length >= 5) return;
    const sx = santa.x + (santa.dir > 0 ? 70 : 230);
    dropGift(sx, santa.y + 80, {});
    A.play('pop');
  });

  const GIFT_COLORS = [['#d62839', '#ffd23b'], ['#1f8a4c', '#ffffff'], ['#2a6fdb', '#ffd23b'], ['#7b3fbf', '#7fe0c2'], ['#f5c542', '#d62839']];
  let gifts = [];
  function dropGift(x, y, o) {
    const el = mk('div', null, 'sp-gift');
    const [c, rb] = o.note ? ['#fff8e1', '#d62839'] : GIFT_COLORS[Math.floor(Math.random() * GIFT_COLORS.length)];
    el.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="4" y="15" width="32" height="23" rx="2" fill="${c}" stroke="rgba(0,0,0,.2)"/><rect x="2" y="10" width="36" height="8" rx="2" fill="${c}" stroke="rgba(0,0,0,.2)"/><rect x="17" y="10" width="6" height="28" fill="${rb}"/><path d="M20 10c-5-9-14-6-8-1zM20 10c5-9 14-6 8-1z" fill="${rb}"/>${o.note ? '<path d="M9 22h10M9 26h14M9 30h8" stroke="#8a6d3b" stroke-width="1.5"/>' : ''}</svg>`;
    el.setAttribute('role', 'button');
    el.title = o.note ? 'A note from Santa!' : 'Open the gift!';
    const g = { el, x, y, vy: 0, landed: false, note: o.note || null, born: performance.now(), opened: false };
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); openGift(g); });
    root.append(el);
    gifts.push(g);
    loop.kick();
  }
  function openGift(g) {
    if (g.opened) return;
    g.opened = true;
    g.el.classList.add('sp-open');
    g.el.style.transform += ' scale(1.6)';
    setTimeout(() => g.el.remove(), 400);
    gifts = gifts.filter((x) => x !== g);
    if (g.note) { A.play('chime'); fx.sparkle(g.x, g.y, 50); SP.Notes.reveal(g.note, g.x, g.y); }
    else surprise(g.x, g.y);
  }
  function updateGifts(dt) {
    const now = performance.now();
    for (const g of gifts.slice()) {
      if (!g.landed) {
        g.vy += 900 * dt; g.y += g.vy * dt;
        const ground = H - pileAt(g.x) * 0.7 - 38;
        if (g.y >= ground) {
          g.y = ground;
          if (g.vy > 220) g.vy = -g.vy * 0.35;
          else { g.landed = true; if (g.note) setTimeout(() => openGift(g), 600); }
        }
      }
      g.el.style.transform = `translate3d(${(g.x - 20).toFixed(1)}px,${g.y.toFixed(1)}px,0)`;
      if (now - g.born > 120000 && !g.opened) { g.opened = true; g.el.remove(); gifts = gifts.filter((x) => x !== g); }
    }
  }

  const SURPRISES = ['fireworks', 'confetti', 'golden', 'blizzard', 'snowman', 'lights', 'joke'];
  function surprise(x, y, kind) {
    kind = kind || SURPRISES[Math.floor(Math.random() * SURPRISES.length)];
    if (x == null) { x = W / 2; y = H / 2; }
    A.play('gift');
    fx.sparkle(x, y, 40);
    const now = performance.now();
    if (kind === 'fireworks') { fx.fireworks(W, H, 10, 4); toast('🎆 Fireworks!', 3000); }
    else if (kind === 'confetti') { fx.confetti(W); toast('🎉 Confetti!', 3000); }
    else if (kind === 'golden') { override = { style: 'golden', until: now + 20000 }; syncFlakeCount(true); toast('✨ 20 seconds of golden snow!'); }
    else if (kind === 'blizzard') { override = { style: 'blizzard', until: now + 15000, mult: 2 }; syncFlakeCount(true); toast('🌨️ Blizzard! Hold on to your hat for 15 seconds.'); }
    else if (kind === 'snowman') { addSnowman(Math.max(60, Math.min(W - 80, x)), 100 + Math.random() * 40, SP.randomWardrobe()); toast('☃️ A snowman came to visit! (It stays on this site for 7 days.)'); }
    else if (kind === 'lights') { lightParty = now + 12000; buildLights(); toast('💡 Light party!', 3000); }
    else toast('🎁 ' + SP.JOKES[Math.floor(Math.random() * SP.JOKES.length)], 9000);
    loop.kick();
  }

  // ---------- Snowmen ----------
  let snowmen = [];
  function loadSnowmen() {
    chrome.storage.local.get(SNOWMEN_KEY).then((r) => {
      const list = r[SNOWMEN_KEY] || [];
      const fresh = list.filter((s) => Date.now() - s.created < WEEK);
      const old = new Map(snowmen.map((s) => [s.id, s.spr]));
      snowmen = fresh.map((s) => Object.assign({}, s, { spr: old.get(s.id) || null }));
      if (fresh.length !== list.length) saveSnowmen();
      loop.kick();
    });
  }
  function saveSnowmen() {
    const data = snowmen.map(({ spr, ...s }) => s);
    if (data.length) chrome.storage.local.set({ [SNOWMEN_KEY]: data });
    else chrome.storage.local.remove(SNOWMEN_KEY);
  }
  function addSnowman(x, size, wardrobe) {
    snowmen.push({ id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), x: x / W, size, wardrobe: Object.assign({}, wardrobe), created: Date.now(), spr: null });
    saveSnowmen();
    fx.sparkle(x, H - size * 0.6, 60);
    loop.kick();
  }

  // ---------- Snowballs (play mode) ----------
  let play = null, balls = [], splats = [];
  function setPlay(on) {
    if (on === !!play) return;
    if (on) {
      if (fog) setFog(false);
      const ov = mk('div', 'sp-play');
      const bar = mk('div', null, 'sp-bar');
      bar.innerHTML = '<span>❄ <b>Play mode</b>: hold to roll a snowball, let go to throw. Stack 3 to build a snowman. <b>Esc</b> exits.</span>';
      const exit = mk('button'); exit.textContent = 'Exit';
      exit.addEventListener('click', () => setPlay(false));
      bar.append(exit);
      root.append(ov, bar);
      const samples = [];
      let held = null;
      ov.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        ov.setPointerCapture(e.pointerId);
        held = { x: e.clientX, y: e.clientY, r: 7, vx: 0, vy: 0, held: true, rot: 0, stuck: null, ground: false };
        balls.push(held);
        if (balls.length > 40) balls.splice(balls.findIndex((b) => !b.held), 1);
        samples.length = 0;
        loop.kick();
      });
      ov.addEventListener('pointermove', (e) => {
        samples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
        if (samples.length > 8) samples.shift();
        if (held) { held.x = e.clientX; held.y = e.clientY; }
      });
      const release = () => {
        if (!held) return;
        const now = performance.now(), s = samples.filter((q) => now - q.t < 120);
        if (s.length >= 2) {
          const a = s[0], b = s[s.length - 1], dt = Math.max(0.016, (b.t - a.t) / 1000);
          held.vx = Math.max(-2500, Math.min(2500, (b.x - a.x) / dt));
          held.vy = Math.max(-2500, Math.min(2500, (b.y - a.y) / dt));
          if (Math.hypot(held.vx, held.vy) > 400) A.play('whoosh');
        }
        held.held = false; held = null;
      };
      ov.addEventListener('pointerup', release);
      ov.addEventListener('pointercancel', release);
      play = { ov, bar };
    } else {
      play.ov.remove(); play.bar.remove(); play = null;
      for (const b of balls) b.held = false;
    }
  }
  function splatAt(x, y, r) {
    const pts = [];
    for (let i = 0; i < 9; i++) pts.push([(Math.random() - 0.5) * r * 1.6, (Math.random() - 0.5) * r * 1.6, r * (0.3 + Math.random() * 0.45)]);
    splats.push({ x, y, born: performance.now(), pts });
    if (splats.length > 30) splats.shift();
    A.play('splat');
  }
  function updateBalls(dt) {
    if (!balls.length) return;
    const G = 1400;
    for (const b of balls) {
      if (b.held) {
        const near = b.y > H - pileAt(b.x) - 70;
        b.r = Math.min(70, b.r + dt * (near ? 18 : 7));
        continue;
      }
      b.r -= dt * 0.05; // slow melt
      if (b.stuck) {
        if (!balls.includes(b.stuck)) { b.stuck = null; }
        else { b.x = b.stuck.x; b.y = b.stuck.y - b.stuck.r - b.r * 0.8; b.vx = b.vy = 0; continue; }
      }
      b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const ground = H - pileAt(b.x);
      b.ground = false;
      if (b.y + b.r > ground) {
        b.y = ground - b.r;
        if (b.vy > 750) { splatAt(b.x, ground - 4, b.r); b.r *= 0.6; }
        b.vy = Math.abs(b.vy) < 60 ? 0 : -b.vy * 0.3;
        b.vx *= Math.max(0, 1 - 2.2 * dt);
        b.rot += (b.vx * dt) / b.r;
        b.ground = true;
      }
      if (b.x - b.r < 0 || b.x + b.r > W) {
        if (Math.abs(b.vx) > 700) { splatAt(b.x < W / 2 ? 2 : W - 2, b.y, b.r); b.r *= 0.6; }
        b.x = b.x - b.r < 0 ? b.r : W - b.r;
        b.vx = -b.vx * 0.4;
      }
      if (b.y - b.r < 0) { if (b.vy < -700) { splatAt(b.x, 2, b.r); b.r *= 0.6; } b.y = b.r; b.vy = -b.vy * 0.4; }
    }
    // collisions & sticking
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], c = balls[j];
        if (a.held || c.held || a.stuck === c || c.stuck === a) continue;
        const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), min = a.r + c.r;
        if (d >= min || d === 0) continue;
        const top = a.y < c.y ? a : c, bot = top === a ? c : a;
        const rel = Math.hypot(top.vx - bot.vx, top.vy - bot.vy);
        const stable = bot.ground || bot.stuck;
        if (!top.stuck && stable && top.r <= bot.r * 1.02 && top.y < bot.y - bot.r * 0.3 && rel < 700 &&
            !balls.some((o) => o.stuck === bot) && !(bot.stuck && bot.stuck.stuck)) {
          top.stuck = bot; top.vx = top.vy = 0;
          A.play('pop');
          continue;
        }
        if (a.stuck || c.stuck) continue;
        const nx = dx / d, ny = dy / d, overlap = min - d;
        const ma = a.r * a.r, mc = c.r * c.r, tot = ma + mc;
        a.x -= nx * overlap * (mc / tot); a.y -= ny * overlap * (mc / tot);
        c.x += nx * overlap * (ma / tot); c.y += ny * overlap * (ma / tot);
        const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
        if (rv < 0) {
          const imp = (-(1.3) * rv) / (1 / ma + 1 / mc);
          a.vx -= (imp / ma) * nx; a.vy -= (imp / ma) * ny;
          c.vx += (imp / mc) * nx; c.vy += (imp / mc) * ny;
        }
      }
    }
    // three decreasing balls stacked -> snowman
    for (const a of balls) {
      if (a.stuck || a.held) continue;
      const b = balls.find((o) => o.stuck === a);
      const c = b && balls.find((o) => o.stuck === b);
      if (c && a.r > b.r && b.r > c.r) {
        balls = balls.filter((o) => o !== a && o !== b && o !== c);
        const size = Math.max(60, Math.min(170, a.r / 0.22));
        addSnowman(Math.max(40, Math.min(W - 40, a.x)), size, S.wardrobe);
        fx.burst(a.x, a.y - a.r * 2, { count: 90, colors: ['#ffffff', '#ffd23b', '#ff6fb5', '#7fd3ff'], speed: 300, gravity: 150 });
        A.play('chime');
        toast('☃️ You built a snowman! It will stay on this site for 7 days.');
        break;
      }
    }
    balls = balls.filter((b) => b.r >= 4 || b.held);
  }
  function drawBall(b) {
    const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#eef4fa'); g.addColorStop(1, '#c6d7e8');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,150,185,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(160,185,210,0.5)';
    for (let k = 0; k < 3; k++) {
      const a = b.rot + k * 2.1;
      ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * b.r * 0.55, b.y + Math.sin(a) * b.r * 0.55, Math.max(1, b.r * 0.08), 0, 6.28); ctx.fill();
    }
  }

  // ---------- Fog the glass ----------
  let fog = null;
  function setFog(on) {
    if (on === !!fog) return;
    if (on) {
      if (play) setPlay(false);
      const c = mk('canvas', 'sp-fog');
      c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
      const fc = c.getContext('2d');
      fc.scale(DPR, DPR);
      const g = fc.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(236,243,250,0.9)'); g.addColorStop(1, 'rgba(214,228,242,0.9)');
      fc.fillStyle = g; fc.fillRect(0, 0, W, H);
      fc.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < (W * H) / 900; i++) fc.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4);
      const bar = mk('div', null, 'sp-bar');
      bar.innerHTML = '<span>🌫️ <b>Draw on the frosty glass</b>. It fogs back up slowly. <b>Esc</b> removes it.</span>';
      const done = mk('button'); done.textContent = 'Done';
      done.addEventListener('click', () => setFog(false));
      bar.append(done);
      root.append(c, bar);
      let last = null;
      const draw = (e) => {
        if (!(e.buttons & 1)) { last = null; return; }
        fc.globalCompositeOperation = 'destination-out';
        fc.lineCap = 'round'; fc.lineJoin = 'round'; fc.lineWidth = 34; fc.strokeStyle = 'rgba(0,0,0,0.85)';
        fc.beginPath();
        fc.moveTo(last ? last[0] : e.clientX, last ? last[1] : e.clientY);
        fc.lineTo(e.clientX, e.clientY); fc.stroke();
        fc.globalCompositeOperation = 'source-over';
        last = [e.clientX, e.clientY];
      };
      c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); last = null; draw(e); });
      c.addEventListener('pointermove', draw);
      c.addEventListener('pointerup', () => { last = null; });
      fog = { c, fc, bar, acc: 0 };
      loop.kick();
    } else {
      fog.c.remove(); fog.bar.remove(); fog = null;
    }
  }
  function updateFog(dt) {
    if (!fog) return;
    fog.acc += dt;
    if (fog.acc < 0.15) return;
    fog.acc = 0;
    fog.fc.fillStyle = 'rgba(226,236,246,0.018)';
    fog.fc.fillRect(0, 0, W, H);
  }

  // ---------- Main loop ----------
  let frame = 0, nyFired = false, nyCheck = 0, scanAcc = 0;
  function update(dt) {
    const now = performance.now();
    frame++;
    if (override && now > override.until) { override = null; syncFlakeCount(true); }
    if (lightParty && now > lightParty) { lightParty = 0; buildLights(); }
    mouse.vx *= Math.pow(0.05, dt); mouse.vy *= Math.pow(0.05, dt);
    if ((scanAcc += dt) > 4) { scanAcc = 0; scanTargets(); }
    if (S.settle && (targetsDirty || frame % 20 === 0)) refreshTargets();
    else if (!S.settle) targets = [];

    // flakes
    const st = curStyle(), blizz = st === 'blizzard';
    const baseWind = blizz ? 230 * S.flakeSpeed : 10;
    const ySpeed = blizz ? 2.2 : 1;
    const R = 120, R2 = R * R, useMouse = S.mouseWind && (Math.abs(mouse.vx) + Math.abs(mouse.vy) > 20);
    const pmax = pileMax();
    for (const f of flakes) {
      f.ph += dt * f.sw;
      f.vx += (baseWind + Math.sin(f.ph) * 16 - f.vx) * Math.min(1, dt * 1.5);
      if (useMouse) {
        const dx = f.x - mouse.x, dy = f.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) { const k = 1 - Math.sqrt(d2) / R; f.vx += mouse.vx * k * dt * 5; f.y += mouse.vy * k * dt * 0.5; }
      }
      const py = f.y;
      f.x += f.vx * dt; f.y += f.vy * ySpeed * dt; f.rot += f.vr * dt;
      if (f.x < -40) f.x += W + 80; else if (f.x > W + 40) f.x -= W + 80;
      let landed = false;
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (f.x < t.l || f.x > t.r) continue;
        const ci = ((f.x - t.l) / CW) | 0, top = t.top - t.cap[ci];
        if (py + f.r <= top && f.y + f.r >= top) {
          if (Math.random() < 0.6) {
            const amt = f.r * 0.35;
            for (let k = ci - 1; k <= ci + 1; k++) if (k >= 0 && k < t.cap.length) t.cap[k] = Math.min(t.max, t.cap[k] + (k === ci ? amt : amt * 0.5));
            landed = true;
          }
          break;
        }
      }
      if (!landed) {
        const col = (f.x / CW) | 0;
        const g = H - (S.pile && col >= 0 && col < pile.length ? pile[col] : 0);
        if (f.y + f.r * 0.5 >= g) {
          if (S.pile && col >= 0 && col < pile.length) {
            const amt = f.r * 0.4 * (1 - pile[col] / pmax);
            for (let k = col - 1; k <= col + 1; k++) if (k >= 0 && k < pile.length) pile[k] = Math.min(pmax, pile[k] + (k === col ? amt : amt * 0.5));
          }
          landed = true;
        }
      }
      if (landed) resetFlake(f, true);
    }
    if (S.pile && frame % 4 === 0) {
      for (let i = 0; i < pile.length - 1; i++) {
        const d = pile[i] - pile[i + 1];
        if (d > 1.5 || d < -1.5) { const m = d * 0.2; pile[i] -= m; pile[i + 1] += m; }
      }
    }
    if (S.snowOn && topLevel < 1) topLevel = Math.min(1, topLevel + dt / 90);

    updateLights(dt);
    updateSanta(dt);
    updateGifts(dt);
    updateBalls(dt);
    updateFog(dt);
    fx.update(dt);

    if ((nyCheck += dt) > 1) {
      nyCheck = 0;
      const d = new Date();
      if (S.newYear && d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 2 && !nyFired) {
        nyFired = true; fx.fireworks(W, H, 40, 30); toast('🎆 Happy New Year!', 8000);
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // caps on headings/images
    if (targets.length) {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(80,120,170,0.35)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
      for (const t of targets) {
        const c = t.cap;
        let any = false;
        for (let i = 0; i < c.length; i++) if (c[i] > 0.6) { any = true; break; }
        if (!any) continue;
        ctx.beginPath(); ctx.moveTo(t.l, t.top);
        for (let i = 0; i < c.length; i++) ctx.lineTo(Math.min(t.r, t.l + i * CW), t.top - c[i]);
        ctx.lineTo(t.r, t.top); ctx.closePath(); ctx.fill();
      }
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    }
    // top cap
    if (topLevel > 0.02 && S.snowOn) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (let i = 0; i < capNoise.length; i++) ctx.lineTo(i * CW, capNoise[i] * 7 * topLevel);
      ctx.lineTo(W, 0); ctx.closePath(); ctx.fill();
    }
    // flakes
    if (flakes.length && sprites.length) {
      for (const f of flakes) {
        const s = sprites[f.spr % sprites.length], d = f.r * 2;
        if (curStyle() === 'crystal') {
          ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.drawImage(s, -f.r, -f.r, d, d); ctx.restore();
        } else ctx.drawImage(s, f.x - f.r, f.y - f.r, d, d);
      }
    }
    // pile
    if (S.pile) {
      const g = ctx.createLinearGradient(0, H - pileMax(), 0, H);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#dbe8f5');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let i = 0; i < pile.length; i++) ctx.lineTo(i * CW, H - pile[i]);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(140,170,205,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < pile.length; i++) i ? ctx.lineTo(i * CW, H - pile[i]) : ctx.moveTo(0, H - pile[0]);
      ctx.stroke();
    }
    // snowmen
    for (const s of snowmen) {
      if (!s.spr) s.spr = SP.snowmanSprite(s.size, s.wardrobe, DPR);
      const px = s.x * W, base = H - pileAt(px) * 0.6 + 3;
      ctx.drawImage(s.spr.canvas, px - s.spr.ax, base - s.spr.ay, s.spr.w, s.spr.h);
    }
    for (const b of balls) drawBall(b);
    // splats
    if (splats.length) {
      const now = performance.now();
      splats = splats.filter((s) => now - s.born < 20000);
      for (const s of splats) {
        ctx.fillStyle = `rgba(255,255,255,${(0.9 * (1 - (now - s.born) / 20000)).toFixed(3)})`;
        for (const [dx, dy, r] of s.pts) { ctx.beginPath(); ctx.arc(s.x + dx, s.y + dy, r, 0, 6.28); ctx.fill(); }
      }
    }
    fx.draw(ctx);
  }

  const loop = {
    raf: 0, last: 0,
    running() { return isActive() && document.visibilityState === 'visible'; },
    kick() { if (!loop.raf && loop.running()) { loop.last = performance.now(); loop.raf = requestAnimationFrame(loop.tick); } },
    stop() { if (loop.raf) cancelAnimationFrame(loop.raf); loop.raf = 0; },
    tick(now) {
      loop.raf = 0;
      if (!loop.running()) return;
      const dt = Math.min(0.05, Math.max(0, (now - loop.last) / 1000));
      loop.last = now;
      update(dt);
      draw();
      loop.raf = requestAnimationFrame(loop.tick);
    }
  };

  // ---------- Visibility, settings, messages ----------
  function isActive() { return S.enabled && !siteExcluded && !document.fullscreenElement; }
  function updateVisibility() {
    const on = isActive();
    root.classList.toggle('sp-hidden', !on);
    document.documentElement.classList.toggle('sp-cursor', on && S.cursorOn);
    if (!on) { if (play) setPlay(false); if (fog) setFog(false); togglePanel(false); loop.stop(); }
    else { scanTargets(); loop.kick(); }
  }
  const FLAKE_KEYS = ['snowOn', 'snowStyle', 'intensity', 'flakeSize', 'flakeSpeed', 'flakeColor'];
  function apply(changed) {
    siteExcluded = SP.isExcluded(host, S.excluded);
    A.setVolume(S.volume, S.soundOn);
    root.classList.toggle('sp-vig', !!S.vignette);
    SP.Notes.setEnabled(S.notesOn);
    SP.Notes.setButton(S.noteButton);
    if (!changed || FLAKE_KEYS.some((k) => k in changed)) syncFlakeCount(true);
    if (!changed || 'lightsOn' in changed) buildLights();
    if (!changed || 'santaOn' in changed || 'santaFreq' in changed) scheduleSanta();
    if (changed && 'pile' in changed && !S.pile) pile.fill(0);
    updateVisibility();
  }

  SP.getSettings().then((s) => { S = s; resize(); apply(null); });

  // ---------- Rare shooting star: "Make a wish" ----------
  // Shows up at most once every 2 hours across all tabs, a few minutes into a visible page.
  const STAR_GAP = 2 * 3600e3;
  let starEl = null;
  setTimeout(async () => {
    if (!S.wishStar || !isActive() || document.hidden) return;
    const { lastStar = 0 } = await chrome.storage.local.get('lastStar');
    if (Date.now() - lastStar < STAR_GAP) return;
    showStar();
  }, (180 + Math.random() * 420) * 1000);
  function showStar() {
    if (starEl) return;
    chrome.storage.local.set({ lastStar: Date.now() });
    starEl = mk('button', null, 'sp-star');
    starEl.innerHTML = '<span class="sp-star-trail"></span><span>🌠 Make a wish!</span>';
    starEl.setAttribute('aria-label', 'A shooting star! Click to make a wish');
    starEl.style.top = 90 + Math.random() * Math.max(40, H * 0.35) + 'px';
    starEl.style.left = 10 + Math.random() * 55 + '%';
    starEl.addEventListener('click', (e) => {
      const w = SP.WISHES[Math.floor(Math.random() * SP.WISHES.length)];
      const r = starEl.getBoundingClientRect();
      starEl.remove(); starEl = null;
      A.play('gift');
      const gift = ['fireworks', 'confetti', 'sparkle'][Math.floor(Math.random() * 3)];
      if (gift === 'fireworks') fx.fireworks(W, H, 8, 3);
      else if (gift === 'confetti') fx.confetti(W);
      fx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 70);
      loop.kick();
      toast(`🌠 ${w.text}`, 9000);
    });
    root.append(starEl);
    A.play('chime');
    setTimeout(() => { if (starEl) { starEl.remove(); starEl = null; } }, 15000);
  }
  loadSnowmen();
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'sync') {
      for (const k in ch) S[k] = ch[k].newValue === undefined ? SP.DEFAULTS[k] : ch[k].newValue;
      S.wardrobe = Object.assign({}, SP.DEFAULT_WARDROBE, S.wardrobe);
      apply(ch);
    } else if (area === 'local' && ch[SNOWMEN_KEY]) loadSnowmen();
  });
  mq.addEventListener('change', (e) => { RM = e.matches; syncFlakeCount(true); scheduleSanta(); });
  addEventListener('resize', () => { resize(); targetsDirty = true; });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { loop.kick(); for (const id of pendingReminders) onReminderDue(id); }
    else loop.stop();
  });
  document.addEventListener('fullscreenchange', updateVisibility);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (play) setPlay(false); if (fog) setFog(false); togglePanel(false); }
  }, true);

  function clearSnow() {
    pile.fill(0); topLevel = 0; caps = new WeakMap(); targetsDirty = true; splats = []; balls = [];
    syncFlakeCount(true);
    toast('Snow cleared. Fresh flakes are already on their way!', 3000);
  }

  // Reminders: Santa flies by and drops the note. Only the visible tab handles it.
  const pendingReminders = new Set(), handled = new Set();
  function onReminderDue(id) {
    if (handled.has(id) || !SP.Notes.has(id)) return;
    if (document.visibilityState !== 'visible' || !isActive()) { pendingReminders.add(id); return; }
    pendingReminders.delete(id); handled.add(id);
    chrome.runtime.sendMessage({ type: 'clearBadge' }).catch(() => {});
    launchSanta({ reminder: id });
  }

  function toggleSite() {
    const list = (S.excluded || []).slice();
    if (siteExcluded) {
      const next = list.filter((e) => !(host === e || host.endsWith('.' + e)));
      chrome.storage.sync.set({ excluded: next });
      setTimeout(() => toast('❄ Snowpin is back on ' + host + '.', 3000), 100);
    } else {
      list.push(host);
      chrome.storage.sync.set({ excluded: list });
    }
  }

  function quoteNote(sel) {
    const q = (sel || String(window.getSelection() || '')).trim().slice(0, 2000);
    return q ? `"${q}"\n— ${document.title}\n${SP.pageKey(location.href)}\n\n` : '';
  }

  function command(m) {
    if (m.cmd === 'toggle-snow') return toggleSite();
    if (!isActive()) return;
    switch (m.cmd) {
      case 'new-note': SP.Notes.create({ text: quoteNote(m.selection) }); break;
      case 'santa': launchSanta(); break;
      case 'fireworks': fx.fireworks(W, H, 10, 4); loop.kick(); break;
      case 'fog': setFog(!fog); break;
      case 'play': setPlay(!play); break;
      case 'surprise': surprise(W / 2, H / 2); break;
      case 'wish-star': showStar(); break;
      case 'clear-snow': clearSnow(); break;
      case 'place-snowman': addSnowman(W * (0.1 + Math.random() * 0.8), 100 + Math.random() * 40, m.wardrobe || S.wardrobe); break;
      case 'remove-snowmen': snowmen = []; saveSnowmen(); break;
      case 'focus-note': SP.Notes.focus(m.id); break;
    }
  }

  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'getPageInfo') {
      reply({ host, url: SP.pageKey(location.href), title: document.title, excluded: siteExcluded, play: !!play, fog: !!fog, snowmen: snowmen.length, notesHidden: SP.Notes.hiddenHere });
    } else if (m.type === 'reminder') { onReminderDue(m.id); reply(true); }
    else if (m.type === 'cmd') { command(m); reply(true); }
  });

  // Test hook for automated checks only (reads state, changes nothing).
  window.addEventListener('sp-test-state', () => {
    document.documentElement.dataset.spState = JSON.stringify({
      active: isActive(), flakes: flakes.length, bulbs: bulbs.length, santa: !!santa, gifts: gifts.length,
      balls: balls.map((b) => ({ r: Math.round(b.r), stuck: !!b.stuck, x: Math.round(b.x), y: Math.round(b.y) })), snowmen: snowmen.length,
      pileMax: Math.round(Math.max(0, ...pile)), targets: targets.length, play: !!play, fog: !!fog, raf: !!loop.raf
    });
  });

  function santaSvg() {
    const deer = (x, y) => `<g transform="translate(${x},${y})">
      <path class="sp-leg" d="M7 34v15" stroke="#6e4a2a" stroke-width="3" stroke-linecap="round"/>
      <path class="sp-leg sp-b" d="M13 35v14" stroke="#6e4a2a" stroke-width="3" stroke-linecap="round"/>
      <path class="sp-leg sp-b" d="M27 35v14" stroke="#6e4a2a" stroke-width="3" stroke-linecap="round"/>
      <path class="sp-leg" d="M33 34v15" stroke="#6e4a2a" stroke-width="3" stroke-linecap="round"/>
      <path d="M3 27l-5-3" stroke="#8b5a2b" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="20" cy="30" rx="18" ry="9" fill="#8b5a2b"/>
      <ellipse cx="20" cy="33" rx="12" ry="4" fill="#b07d4f"/>
      <path d="M32 26L40 10" stroke="#8b5a2b" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="45" cy="8" rx="8" ry="5.5" fill="#8b5a2b"/>
      <circle cx="52" cy="9" r="2.2" fill="#2b1d14"/><circle cx="45" cy="6" r="1.2" fill="#111"/>
      <path d="M41 3l-2-9-5-3M39.6-2l4-4M45 2l3-8 5-2" stroke="#5c3b24" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M33 19q4 3 8-1" stroke="#c4243a" stroke-width="2.5" fill="none"/><circle cx="37" cy="21.5" r="2" fill="#ffd23b"/>
    </g>`;
    return `<svg viewBox="0 0 300 110" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M96 46Q160 36 222 50M96 48Q200 42 272 44" stroke="#6b4426" stroke-width="1.4" fill="none"/>
      ${deer(186, 30)}${deer(236, 24)}
      <path d="M20 54q-8-28 14-32q20 3 13 32z" fill="#8a5a2b"/><path d="M28 24q6 3 12-1" stroke="#5c3b1e" stroke-width="2" fill="none"/>
      <path d="M52 62q2-27 21-29q18 2 20 29z" fill="#d42a35"/>
      <rect x="54" y="50" width="38" height="5" fill="#23232b"/><rect x="69" y="49" width="8" height="7" fill="#ffd23b"/>
      <path d="M88 44q8-2 10 2" stroke="#d42a35" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="98" cy="46" r="3" fill="#23232b"/>
      <circle cx="73" cy="25" r="9" fill="#f6d2b8"/>
      <path d="M63 26q10 18 20 0q-2 10-10 12q-8-2-10-12z" fill="#ffffff"/>
      <path d="M64 21q4-14 18-6q4 4 2 5z" fill="#d42a35"/><circle cx="63" cy="19" r="3.2" fill="#fff"/>
      <rect x="63" y="18.5" width="21" height="4" rx="2" fill="#fff"/>
      <circle cx="76" cy="24" r="1.1" fill="#222"/>
      <path d="M12 56H104q10 0 12-14l7 2q-2 28-23 32H24q-14 0-14-14z" fill="#c4243a" stroke="#7e1020" stroke-width="1.5"/>
      <path d="M16 64H108" stroke="#f5c542" stroke-width="2.5"/>
      <path d="M30 76v12M90 76v12" stroke="#e8b33d" stroke-width="3"/>
      <path d="M6 90H112q14 0 17-12" stroke="#e8b33d" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    </svg>`;
  }
})();
