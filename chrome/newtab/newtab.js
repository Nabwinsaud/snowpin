(async () => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const A = SP.Audio;
  let S = await SP.getSettings();
  A.setVolume(S.volume, S.soundOn);
  A.armGesture(window);

  // ---------- Scene canvas ----------
  const canvas = $('#scene'), ctx = canvas.getContext('2d');
  const fx = new SP.FX();
  fx.onBoom = () => A.play('boom');
  let W = 0, H = 0, DPR = 1, sceneName = SP.SCENES[S.scene] ? S.scene : 'forest', state = null;
  let garden = (await chrome.storage.local.get('garden')).garden || [];
  const sprites = new Map();

  function resize() {
    DPR = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    state = SP.SCENES[sceneName].init(W, H, DPR);
    sprites.clear();
  }
  function setScene(name) {
    if (!SP.SCENES[name]) return;
    sceneName = name; state = SP.SCENES[name].init(W, H, DPR);
    chrome.storage.sync.set({ scene: name });
    $$('#sceneGrid button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.scene === name));
    A.fire(name === 'cabin' && S.fireplaceSound);
  }
  const groundY = () => H * SP.SCENES[sceneName].ground;
  function drawGarden() {
    for (const g of garden) {
      const key = g.id + ':' + DPR;
      let sp = sprites.get(key);
      if (!sp) { sp = SP.snowmanSprite(g.size, g.wardrobe, DPR); sprites.set(key, sp); }
      const base = groundY() + (g.dy || 0) * H;
      ctx.drawImage(sp.canvas, g.x * W - sp.ax, base - sp.ay, sp.w, sp.h);
    }
  }

  let raf = 0, t0 = performance.now();
  function frame(now) {
    raf = 0;
    const t = (now - t0) / 1000;
    SP.SCENES[sceneName].draw(ctx, W, H, t, state);
    drawGarden();
    fx.update(Math.min(0.05, state._fxLast == null ? 0 : t - state._fxLast)); state._fxLast = t;
    fx.draw(ctx);
    if (document.visibilityState === 'visible') raf = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !raf) raf = requestAnimationFrame(frame); });
  addEventListener('resize', resize);
  resize();
  raf = requestAnimationFrame(frame);

  // ---------- Clock, date, countdowns ----------
  function tick() {
    const d = new Date();
    $('#clock').textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    $('#date').textContent = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    const y = d.getFullYear();
    const xmas = new Date(y, 11, 25), ny = new Date(y + 1, 0, 1);
    const days = (a) => Math.ceil((a - d) / 86400000);
    const cds = [];
    if (d.getMonth() === 11 && d.getDate() === 25) cds.push(['🎄', 'Merry Christmas!', 'today']);
    else { const target = d > xmas ? new Date(y + 1, 11, 25) : xmas; cds.push(['🎄', days(target), days(target) === 1 ? 'day to Christmas' : 'days to Christmas']); }
    const toNy = ny - d;
    if (toNy < 86400000) { const hh = Math.floor(toNy / 3600000), mm = Math.floor((toNy % 3600000) / 60000); cds.push(['🎆', `${hh}h ${mm}m`, 'to New Year']); }
    else cds.push(['🎆', days(ny), 'days to New Year']);
    const el = $('#countdowns'); el.textContent = '';
    for (const [ic, big, small] of cds) {
      const c = document.createElement('div'); c.className = 'cd';
      const b = document.createElement('b'); b.textContent = `${ic} ${big}`;
      const s = document.createElement('small'); s.textContent = small;
      c.append(b, s); el.append(c);
    }
    if (S.newYear && d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 2 && !tick.ny) {
      tick.ny = true; fx.fireworks(W, H, 40, 30);
    }
  }
  tick(); setInterval(tick, 1000);

  // ---------- Search (user's default engine) ----------
  $('#search').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('#q').value.trim();
    if (text) chrome.search.query({ text, disposition: 'CURRENT_TAB' });
  });

  // ---------- Panels ----------
  function openPanel(name) {
    $$('.panel').forEach((p) => { p.hidden = p.id !== 'panel-' + name || !p.hidden; });
    const open = $('#panel-' + name) && !$('#panel-' + name).hidden;
    $$('.dock button[data-panel]').forEach((b) => b.setAttribute('aria-pressed', open && b.dataset.panel === name));
    if (open && PANEL_INIT[name]) PANEL_INIT[name]();
  }
  $$('.dock button[data-panel]').forEach((b) => b.addEventListener('click', () => openPanel(b.dataset.panel)));
  $$('.panel .x').forEach((b) => b.addEventListener('click', () => { b.closest('.panel').hidden = true; $$('.dock button').forEach((x) => x.setAttribute('aria-pressed', false)); }));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { $$('.panel').forEach((p) => { p.hidden = true; }); $$('.dock button').forEach((x) => x.setAttribute('aria-pressed', false)); } });
  $('#fwBtn').addEventListener('click', () => fx.fireworks(W, H, 12, 4));

  const PANEL_INIT = {};

  // ---------- Make a wish ----------
  let lastWish = -1;
  function nextWish() {
    const who = $('#wishWho').value;
    const pool = SP.WISHES.map((w, i) => i).filter((i) => !who || SP.WISHES[i].who === who);
    let i = pool[Math.floor(Math.random() * pool.length)];
    if (i === lastWish && pool.length > 1) i = pool[(pool.indexOf(i) + 1) % pool.length];
    lastWish = i;
    const w = SP.WISHES[i];
    $('#wishText').textContent = w.text;
    const tag = document.createElement('small'); tag.textContent = 'for ' + w.who; $('#wishText').append(tag);
    fx.sparkle(W / 2, H - 260, 40); A.play('chime');
  }
  PANEL_INIT.wish = () => {
    const sel = $('#wishWho');
    if (!sel.options.length) {
      sel.append(new Option('Everyone (all of them)', ''));
      for (const who of [...new Set(SP.WISHES.map((w) => w.who))]) sel.append(new Option(who, who));
      sel.addEventListener('change', nextWish);
      $('#wishNext').addEventListener('click', nextWish);
      $('#wishCopy').addEventListener('click', async () => {
        const w = SP.WISHES[lastWish];
        try { await navigator.clipboard.writeText(`🎄 ${w.text}\nMerry Christmas!`); $('#wishHint').textContent = 'Copied. Go spread the joy!'; }
        catch { $('#wishHint').textContent = 'Could not copy. Select the text instead.'; }
      });
    }
    nextWish();
  };

  // Scenes
  for (const name in SP.SCENES) {
    const b = document.createElement('button');
    b.dataset.scene = name; b.setAttribute('aria-pressed', name === sceneName);
    const img = document.createElement('img'); img.alt = '';
    const sp = document.createElement('span'); sp.textContent = SP.SCENES[name].name;
    b.append(img, sp);
    b.addEventListener('click', () => setScene(name));
    $('#sceneGrid').append(b);
  }
  PANEL_INIT.scenes = () => {
    $$('#sceneGrid img').forEach((img) => {
      if (img.src) return;
      const name = img.parentElement.dataset.scene, c = document.createElement('canvas');
      c.width = 220; c.height = 138;
      const x = c.getContext('2d'), st = SP.SCENES[name].init(220, 138, 1);
      SP.SCENES[name].draw(x, 220, 138, 1, st);
      img.src = c.toDataURL('image/jpeg', 0.8);
    });
  };
  $('#fireSound').checked = !!S.fireplaceSound;
  $('#fireSound').addEventListener('change', (e) => {
    S.fireplaceSound = e.target.checked;
    chrome.storage.sync.set({ fireplaceSound: S.fireplaceSound });
    if (S.fireplaceSound && sceneName !== 'cabin') setScene('cabin');
    else A.fire(sceneName === 'cabin' && S.fireplaceSound);
  });
  // The fireplace needs a user gesture before it can start.
  addEventListener('pointerdown', () => { if (sceneName === 'cabin' && S.fireplaceSound) A.fire(true); }, { once: true });

  // Garden: click the ground to place snowmen; snow globe: click to shake.
  const saveGarden = () => chrome.storage.local.set({ garden: garden.map(({ id, x, dy, size, wardrobe }) => ({ id, x, dy, size, wardrobe })) });
  function addSnowman(xFrac, dyFrac) {
    const wardrobe = $('#randomOutfit').checked ? SP.randomWardrobe() : S.wardrobe;
    const depth = dyFrac || 0;
    garden.push({ id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), x: xFrac, dy: depth, size: (80 + Math.random() * 40) * (1 + depth * 3), wardrobe: Object.assign({}, wardrobe) });
    garden.sort((a, b) => (a.dy || 0) - (b.dy || 0));
    saveGarden(); updateGardenCount();
    fx.sparkle(xFrac * W, groundY() + depth * H - 60, 50);
    A.play('pop');
  }
  function updateGardenCount() { $('#gCount').textContent = garden.length ? `${garden.length} snowm${garden.length === 1 ? 'a' : 'e'}n in your garden.` : 'Your garden is empty.'; }
  updateGardenCount();
  canvas.addEventListener('click', (e) => {
    if (sceneName === 'globe') { const s = state; if (Math.hypot(e.clientX - s.cx, e.clientY - s.cy) < s.R) { SP.SCENES.globe.shake(s); A.play('bells'); return; } }
    if (!$('#panel-garden').hidden && $('#placeMode').checked && e.clientY > groundY() - 10) addSnowman(e.clientX / W, Math.max(0, (e.clientY - groundY()) / H));
  });
  $('#gAdd').addEventListener('click', () => addSnowman(0.08 + Math.random() * 0.84, Math.random() * 0.04));
  $('#gUndo').addEventListener('click', () => { garden.pop(); saveGarden(); updateGardenCount(); });
  $('#gClear').addEventListener('click', () => { garden = []; saveGarden(); updateGardenCount(); });

  // ---------- Advent calendar ----------
  const ADVENT = [
    { k: 'joke', text: SP.JOKES[0] },
    { k: 'fact', text: 'Silent Night was first performed on Christmas Eve 1818 in Oberndorf, Austria, accompanied by a guitar.' },
    { k: 'effect', text: 'A burst of fireworks, just for you!', fx: 'fireworks' },
    { k: 'wardrobe', text: 'Try a snowman with a crown, star glasses and a robin buddy.', w: { hat: 'crown', glasses: 'star', buddy: 'robin' } },
    { k: 'carol', text: 'Jingle Bells, on the music box.', carol: 'jingle' },
    { k: 'fact', text: 'Snowflakes have six sides because water molecules freeze into a hexagonal crystal lattice.' },
    { k: 'joke', text: SP.JOKES[1] },
    { k: 'fact', text: 'Jingle Bells was one of the first songs played in space: Gemini 6 astronauts performed it on a harmonica and bells in December 1965.' },
    { k: 'effect', text: 'Confetti time!', fx: 'confetti' },
    { k: 'wardrobe', text: 'Try an elf hat, a candy-stripe scarf and mittens.', w: { hat: 'elf', scarf: 'candy', arms: 'mittens' } },
    { k: 'fact', text: 'Poinsettias are native to Mexico, where they grow into shrubs several metres tall.' },
    { k: 'joke', text: SP.JOKES[2] },
    { k: 'carol', text: 'Deck the Halls, on the music box.', carol: 'deck' },
    { k: 'fact', text: 'Electric Christmas tree lights were first shown off in 1882 by Edward H. Johnson, a colleague of Thomas Edison.' },
    { k: 'joke', text: SP.JOKES[4] },
    { k: 'effect', text: 'Shake the snow globe!', fx: 'globe' },
    { k: 'fact', text: 'Reindeer are the only deer species in which both males and females grow antlers.' },
    { k: 'wardrobe', text: 'Try antlers, shades and a penguin buddy.', w: { hat: 'antlers', glasses: 'shades', buddy: 'penguin' } },
    { k: 'joke', text: SP.JOKES[6] },
    { k: 'fact', text: 'The first commercial Christmas cards were commissioned in London in 1843 by Sir Henry Cole.' },
    { k: 'carol', text: 'We Wish You a Merry Christmas, on the music box.', carol: 'wish' },
    { k: 'fact', text: 'Norway has given London a Christmas tree for Trafalgar Square every year since 1947, as thanks for help during World War II.' },
    { k: 'wardrobe', text: 'Try a Santa hat, a rainbow scarf, a big grin and a reindeer buddy.', w: { hat: 'santa', scarf: 'rainbow', face: 'grin', buddy: 'reindeer' } },
    { k: 'carol', text: 'Silent Night, on the music box. Merry Christmas Eve!', carol: 'silent' }
  ];
  const ORDER = [7, 15, 2, 21, 10, 18, 4, 13, 24, 1, 19, 8, 22, 5, 12, 17, 3, 20, 9, 14, 23, 6, 16, 11];
  const LABELS = { joke: 'Joke', fact: 'True Christmas fact', effect: 'Surprise', wardrobe: 'Snowman idea', carol: 'Carol' };
  PANEL_INIT.advent = async () => {
    const now = new Date(), year = now.getFullYear();
    let { advent } = await chrome.storage.local.get('advent');
    if (!advent || advent.year !== year) advent = { year, opened: [] };
    const isDec = now.getMonth() === 11, today = now.getDate();
    $('#adventHint').textContent = isDec ? 'Open one door each day from December 1 to 24. Missed a day? Those doors still open.' : 'The doors open from December 1. Come back then!';
    const grid = $('#advent'); grid.textContent = '';
    for (const d of ORDER) {
      const b = document.createElement('button');
      b.className = 'door'; b.textContent = d;
      const can = isDec && today >= d;
      if (!can) { b.classList.add('locked'); b.title = `Opens on December ${d}`; b.setAttribute('aria-disabled', 'true'); }
      if (advent.opened.includes(d)) b.classList.add('open');
      if (isDec && today === d) b.classList.add('today');
      b.setAttribute('aria-label', `Door ${d}`);
      b.addEventListener('click', () => {
        if (!can) return;
        if (!advent.opened.includes(d)) { advent.opened.push(d); chrome.storage.local.set({ advent }); b.classList.add('open'); A.play('gift'); }
        showDoor(d);
      });
      grid.append(b);
    }
  };
  function showDoor(d) {
    const item = ADVENT[d - 1], r = $('#reveal');
    r.hidden = false; r.textContent = '';
    const h = document.createElement('h3'); h.textContent = `December ${d} · ${LABELS[item.k]}`;
    const p = document.createElement('div'); p.textContent = item.text;
    r.append(h, p);
    if (item.k === 'effect') {
      if (item.fx === 'fireworks') fx.fireworks(W, H, 10, 3);
      else if (item.fx === 'confetti') fx.confetti(W);
      else { setScene('globe'); SP.SCENES.globe.shake(state); }
    } else if (item.k === 'carol') A.playCarol(item.carol);
    else if (item.k === 'wardrobe') {
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Wear it'; b.style.marginTop = '8px';
      b.addEventListener('click', () => { S.wardrobe = Object.assign({}, S.wardrobe, item.w); chrome.storage.sync.set({ wardrobe: S.wardrobe }); b.textContent = 'Saved as your snowman outfit ✓'; });
      r.append(b);
    }
  }

  // ---------- Postcard maker ----------
  const FONTS = [['Georgia, "Times New Roman", serif', 'Classic'], ['"Brush Script MT", "Segoe Script", "Snell Roundhand", cursive', 'Script'],
    ['"Trebuchet MS", "Helvetica Neue", sans-serif', 'Modern'], ['"Comic Sans MS", "Chalkboard SE", "Marker Felt", cursive', 'Playful']];
  const FRAMES = [['holly', 'Holly'], ['candy', 'Candy cane'], ['gold', 'Golden'], ['flakes', 'Snowflakes'], ['polaroid', 'Instant photo'], ['stars', 'Starry night']];
  for (const n in SP.SCENES) $('#pcScene').append(new Option(SP.SCENES[n].name, n));
  FONTS.forEach(([v, l]) => $('#pcFont').append(new Option(l, v)));
  FRAMES.forEach(([v, l]) => $('#pcFrame').append(new Option(l, v)));
  const pc = $('#pcCanvas'), pctx = pc.getContext('2d');
  let pcState = null, pcSceneName = null;

  function frameArt(x, w, h, kind) {
    const b = 34;
    x.save();
    if (kind === 'polaroid') {
      x.fillStyle = '#fbfaf5';
      x.fillRect(0, 0, w, b); x.fillRect(0, 0, b, h); x.fillRect(w - b, 0, b, h); x.fillRect(0, h - b * 2.6, w, b * 2.6);
    } else if (kind === 'candy') {
      x.beginPath(); x.rect(0, 0, w, h); x.rect(b, b, w - b * 2, h - b * 2); x.clip('evenodd');
      x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e3253b';
      for (let i = -h; i < w + h; i += 40) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 20, 0); x.lineTo(i + 20 - h, h); x.lineTo(i - h, h); x.fill(); }
    } else if (kind === 'gold') {
      const g = x.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#b8860b'); g.addColorStop(0.3, '#ffe28a'); g.addColorStop(0.6, '#c99a2e'); g.addColorStop(1, '#fff0b3');
      x.strokeStyle = g; x.lineWidth = b; x.strokeRect(b / 2, b / 2, w - b, h - b);
      x.strokeStyle = 'rgba(90,60,0,0.5)'; x.lineWidth = 2; x.strokeRect(b + 6, b + 6, w - b * 2 - 12, h - b * 2 - 12);
    } else if (kind === 'holly') {
      x.strokeStyle = '#1f6b45'; x.lineWidth = b; x.strokeRect(b / 2, b / 2, w - b, h - b);
      const leaf = (cx, cy, a) => { x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = '#2f8f5b'; x.beginPath(); x.ellipse(0, 0, 22, 9, 0, 0, 7); x.fill(); x.restore(); };
      const berry = (cx, cy) => { x.fillStyle = '#d1132f'; x.beginPath(); x.arc(cx, cy, 7, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.arc(cx - 2, cy - 2, 2, 0, 7); x.fill(); };
      for (const [cx, cy] of [[b, b], [w - b, b], [b, h - b], [w - b, h - b]]) { leaf(cx - 14, cy, 0.5); leaf(cx + 14, cy, -0.5); berry(cx, cy - 5); berry(cx - 7, cy + 5); berry(cx + 7, cy + 5); }
      for (let i = 120; i < w - 100; i += 160) { berry(i, b / 2); berry(i + 10, b / 2 + 4); berry(i, h - b / 2); berry(i + 10, h - b / 2 - 4); }
    } else if (kind === 'flakes') {
      x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 3; x.strokeRect(20, 20, w - 40, h - 40);
      const flake = (cx, cy, r) => { x.save(); x.translate(cx, cy); x.strokeStyle = '#fff'; x.lineWidth = 2.5; for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -r); x.moveTo(0, -r * 0.55); x.lineTo(-r * 0.25, -r * 0.8); x.moveTo(0, -r * 0.55); x.lineTo(r * 0.25, -r * 0.8); x.stroke(); } x.restore(); };
      for (let i = 60; i < w; i += 110) { flake(i, 20, 14); flake(i + 50, h - 20, 14); }
      for (let j = 120; j < h - 60; j += 110) { flake(20, j, 14); flake(w - 20, j, 14); }
    } else if (kind === 'stars') {
      x.strokeStyle = '#0d1f3f'; x.lineWidth = b; x.strokeRect(b / 2, b / 2, w - b, h - b);
      x.fillStyle = '#ffd23b';
      const star = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); };
      for (let i = 30; i < w; i += 70) { star(i, b / 2, 8 + (i % 3) * 2); star(i + 35, h - b / 2, 8 + (i % 2) * 3); }
      for (let j = 70; j < h - 40; j += 70) { star(b / 2, j, 8); star(w - b / 2, j, 8); }
    }
    x.restore();
  }

  function wrapText(x, text, maxW) {
    const lines = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/)) {
        const test = line ? line + ' ' + word : word;
        if (x.measureText(test).width > maxW && line) { lines.push(line); line = word; } else line = test;
      }
      lines.push(line);
    }
    return lines;
  }

  function renderPostcard() {
    const w = 1200, h = 800, name = $('#pcScene').value;
    if (pcSceneName !== name) { pcSceneName = name; pcState = SP.SCENES[name].init(w, h, 1); }
    pcState.lastT = null;
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    SP.SCENES[name].draw(pctx, w, h, 3, pcState);
    const frame = $('#pcFrame').value, font = $('#pcFont').value, color = $('#pcColor').value;
    const msg = $('#pcMsg').value.trim(), to = $('#pcTo').value.trim(), from = $('#pcFrom').value.trim();
    const bottom = frame === 'polaroid' ? h - 34 * 2.6 : h - 60;
    pctx.save();
    pctx.textAlign = 'center';
    pctx.font = `bold 64px ${font}`;
    const lines = wrapText(pctx, msg, w - 220).slice(0, 4);
    const lh = 74, blockH = lines.length * lh + (to || from ? 50 : 0);
    let y = (frame === 'polaroid' ? h - 34 * 2.6 - 40 : bottom) - blockH;
    const grad = pctx.createLinearGradient(0, y - 60, 0, h);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(0.4, 'rgba(0,0,0,0.35)'); grad.addColorStop(1, 'rgba(0,0,0,0.5)');
    pctx.fillStyle = grad; pctx.fillRect(0, y - 60, w, h - y + 60);
    pctx.fillStyle = color; pctx.shadowColor = 'rgba(0,0,0,0.55)'; pctx.shadowBlur = 10; pctx.shadowOffsetY = 2;
    for (const l of lines) { y += lh; pctx.fillText(l, w / 2, y - 14); }
    if (to || from) {
      pctx.font = `italic 30px ${font}`;
      pctx.fillText([to && `To ${to}`, from && `from ${from}`].filter(Boolean).join(', '), w / 2, y + 36);
    }
    pctx.restore();
    frameArt(pctx, w, h, frame);
    if (frame === 'polaroid') {
      pctx.save(); pctx.fillStyle = '#4a4a55'; pctx.font = `40px ${font}`; pctx.textAlign = 'center';
      pctx.fillText(new Date().getFullYear() + ' ❄', w / 2, h - 40); pctx.restore();
    }
  }
  PANEL_INIT.postcard = () => { $('#pcScene').value = pcSceneName || sceneName; renderPostcard(); };
  $('#pcForm').addEventListener('input', renderPostcard);
  $('#pcForm').addEventListener('change', renderPostcard);
  const pcBlob = () => new Promise((res) => { renderPostcard(); pc.toBlob(res, 'image/png'); });
  $('#pcDownload').addEventListener('click', async () => {
    const blob = await pcBlob(), url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'snowpin-postcard.png';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    $('#pcStatus').textContent = 'Downloaded ✓';
  });
  $('#pcCopy').addEventListener('click', async () => {
    try {
      const blob = await pcBlob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      $('#pcStatus').textContent = 'Copied! Paste it into a chat or email.';
    } catch (e) { $('#pcStatus').textContent = 'Copy was blocked by the browser. Use Download instead.'; }
  });

  // ---------- Music box ----------
  for (const k in A.CAROLS) {
    const b = document.createElement('button'); b.className = 'btn'; b.dataset.carol = k;
    b.textContent = '♪ ' + A.CAROLS[k].title;
    b.addEventListener('click', () => {
      $$('#carols button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      A.playCarol(k, () => b.setAttribute('aria-pressed', false));
    });
    $('#carols').append(b);
  }
  $('#stopMusic').addEventListener('click', () => { A.stopCarol(); $$('#carols button').forEach((x) => x.setAttribute('aria-pressed', false)); });

  // ---------- Notes board ----------
  let notes = [];
  const scopeLabel = { page: 'Page', site: 'Site', all: 'Everywhere' };
  async function loadBoard() { notes = await SP.getAllNotes(); renderBoard(); }
  function renderBoard() {
    const q = $('#nbSearch').value.trim().toLowerCase(), board = $('#board');
    board.textContent = '';
    const list = notes.filter((n) => !q || (n.text || '').toLowerCase().includes(q) || (n.host || '').includes(q));
    if (!list.length) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = q ? 'No notes match.' : 'No notes yet. Pin one on any website with Alt+Shift+N.'; board.append(e); return; }
    for (const n of list) {
      const c = SP.NOTE_COLORS[n.color] || SP.NOTE_COLORS.yellow;
      const card = document.createElement('div'); card.className = 'card'; card.style.background = c.bg; card.style.color = c.fg;
      const ta = document.createElement('textarea'); ta.value = n.text || ''; ta.setAttribute('aria-label', 'Note text');
      let t = 0;
      ta.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => { n.text = ta.value; n.updated = Date.now(); n.by = 'newtab'; chrome.storage.local.set({ ['note:' + n.id]: n }); }, 400);
      });
      const meta = document.createElement('div'); meta.className = 'meta';
      const a = document.createElement('a'); a.href = n.url; a.textContent = `${scopeLabel[n.scope] || ''} · ${n.host}`; a.title = n.url;
      const del = document.createElement('button'); del.textContent = 'Delete';
      del.addEventListener('click', () => {
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Sure?'; return; }
        chrome.storage.local.remove('note:' + n.id);
        chrome.runtime.sendMessage({ type: 'clearReminder', id: n.id }).catch(() => {});
        notes = notes.filter((x) => x !== n); renderBoard();
      });
      meta.append(a, del);
      card.append(ta, meta);
      board.append(card);
    }
  }
  PANEL_INIT.notes = loadBoard;
  $('#nbSearch').addEventListener('input', renderBoard);

  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'sync') {
      for (const k in ch) S[k] = ch[k].newValue === undefined ? SP.DEFAULTS[k] : ch[k].newValue;
      S.wardrobe = Object.assign({}, SP.DEFAULT_WARDROBE, S.wardrobe);
      A.setVolume(S.volume, S.soundOn);
    }
    if (area === 'local' && !$('#panel-notes').hidden && Object.keys(ch).some((k) => k.startsWith('note:') && (!ch[k].newValue || ch[k].newValue.by !== 'newtab'))) loadBoard();
  });

  // ?scene=<name>&panel=<name> deep links (also used by automated checks).
  const params = new URLSearchParams(location.search);
  if (params.get('scene')) setScene(params.get('scene'));
  if (params.get('panel')) openPanel(params.get('panel'));
})();
