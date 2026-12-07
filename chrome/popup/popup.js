(async () => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  let S = await SP.getSettings();
  let page = null, tabId = null;

  // ?tab=<id> lets automated tests point the popup at a specific tab.
  const forced = new URLSearchParams(location.search).get('tab');
  if (forced) tabId = Number(forced);
  else { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); tabId = t && t.id; }
  try { page = tabId != null ? await chrome.tabs.sendMessage(tabId, { type: 'getPageInfo' }) : null; } catch (e) { page = null; }

  // Shown inside the page (from the Snowpin button) or as the toolbar popup.
  const embedded = new URLSearchParams(location.search).has('embedded');
  const closeUI = () => (embedded ? parent.postMessage({ snowpin: 'close' }, '*') : window.close());
  if (embedded) document.documentElement.classList.add('embedded');
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && embedded) closeUI(); });
  const send = (msg) => (page ? chrome.tabs.sendMessage(tabId, msg).catch(() => {}) : Promise.resolve());
  const setS = (obj) => { Object.assign(S, obj); return chrome.storage.sync.set(obj); };

  // ----- Tabs -----
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => {
    $$('.tabs button').forEach((x) => x.setAttribute('aria-selected', x === b));
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.tab; });
    if (b.dataset.tab === 'notes') loadNotes();
  }));

  // ----- Build option lists -----
  for (const [v, l] of SP.SNOW_STYLES) { const b = document.createElement('button'); b.dataset.v = v; b.textContent = l; $('#styleChips').append(b); }
  for (const [v, l] of SP.LIGHT_PATTERNS) $('#patternSel').append(new Option(l, v));

  // ----- Generic bindings -----
  function render() {
    $$('input[data-key]').forEach((el) => {
      const v = S[el.dataset.key];
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
    });
    $$('select[data-key]').forEach((el) => { el.value = S[el.dataset.key]; });
    $$('.chips[data-key], .seg[data-key]').forEach((g) => {
      g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', S[g.dataset.key] === b.dataset.v));
    });
    renderSite();
    renderExcluded();
  }
  $$('input[data-key], select[data-key]').forEach((el) => {
    const ev = el.type === 'range' || el.type === 'color' ? 'input' : 'change';
    let t = 0;
    el.addEventListener(ev, () => {
      const v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? parseFloat(el.value) : el.value;
      clearTimeout(t);
      // sync storage has write quotas; debounce continuous inputs
      t = setTimeout(() => setS({ [el.dataset.key]: v }), ev === 'input' ? 150 : 0);
    });
  });
  $$('.chips[data-key], .seg[data-key]').forEach((g) => g.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    setS({ [g.dataset.key]: b.dataset.v }).then(render);
  }));

  // ----- Site row -----
  function renderSite() {
    if (!page) {
      $('#siteRow').hidden = true; $('#noPage').hidden = false;
      $$('.page').forEach((b) => { b.disabled = true; b.title = 'Open a website to use this'; });
      $$('.page-only').forEach((e) => { e.hidden = true; });
      return;
    }
    $('#hostName').textContent = page.host;
    $('#siteToggle').checked = !SP.isExcluded(page.host, S.excluded);
  }
  $('#siteToggle').addEventListener('change', (e) => {
    let list = (S.excluded || []).slice();
    if (e.target.checked) list = list.filter((x) => !(page.host === x || page.host.endsWith('.' + x)));
    else list.push(page.host);
    setS({ excluded: list }).then(render);
  });

  // ----- Page commands -----
  $$('[data-cmd]').forEach((b) => b.addEventListener('click', async () => {
    await send({ type: 'cmd', cmd: b.dataset.cmd });
    if (b.hasAttribute('data-close')) closeUI();
  }));
  // Open our page directly: works even if another extension or Chrome setting owns the new tab.
  $('#wishBtn').addEventListener('click', () => {
    const w = SP.WISHES[Math.floor(Math.random() * SP.WISHES.length)];
    $('#wishOut').hidden = false; $('#wishOut').textContent = `🌠 ${w.text}`;
  });
  $('#openNewTab').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('newtab/newtab.html') }));

  // ----- Notes -----
  const scopeLabel = { page: 'this page', site: 'site', all: 'everywhere' };
  function noteItem(n) {
    const li = document.createElement('li');
    const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = (SP.NOTE_COLORS[n.color] || SP.NOTE_COLORS.yellow).bg;
    const tx = document.createElement('div'); tx.className = 'tx';
    const b = document.createElement('b'); b.textContent = (n.text || '').split('\n').find((l) => l.trim()) || '(empty note)';
    const sm = document.createElement('small'); sm.textContent = `${scopeLabel[n.scope] || n.scope} · ${n.host}${n.remind ? ' · ⏰' : ''}`;
    tx.append(b, sm);
    li.append(dot, tx);
    li.tabIndex = 0;
    li.title = 'Show this note';
    const go = async () => {
      if (page && SP.noteVisibleOn(n, page.url, page.host)) { await send({ type: 'cmd', cmd: 'focus-note', id: n.id }); closeUI(); }
      else chrome.tabs.create({ url: n.url });
    };
    li.addEventListener('click', go);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    return li;
  }
  function fillList(ul, list, emptyText) {
    ul.textContent = '';
    if (!list.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = emptyText; ul.append(li); return; }
    list.slice(0, 50).forEach((n) => ul.append(noteItem(n)));
  }
  let allNotes = [];
  async function loadNotes() {
    allNotes = await SP.getAllNotes();
    if (page) {
      fillList($('#notesHere'), allNotes.filter((n) => SP.noteVisibleOn(n, page.url, page.host)), 'No notes here yet.');
      $('#hideNotesHere').checked = !!page.notesHidden;
    }
    search();
  }
  function search() {
    const q = $('#noteSearch').value.trim().toLowerCase();
    const list = q ? allNotes.filter((n) => (n.text || '').toLowerCase().includes(q) || (n.host || '').includes(q)) : allNotes;
    fillList($('#notesAll'), list, q ? 'No notes match.' : 'You have no notes yet.');
  }
  $('#noteSearch').addEventListener('input', search);
  $('#hideNotesHere').addEventListener('change', async (e) => {
    const { hiddenNoteSites = [] } = await chrome.storage.local.get('hiddenNoteSites');
    const next = hiddenNoteSites.filter((h) => h !== page.host);
    if (e.target.checked) next.push(page.host);
    page.notesHidden = e.target.checked;
    chrome.storage.local.set({ hiddenNoteSites: next });
  });

  // ----- Snowman -----
  const prev = $('#smPreview'), pctx = prev.getContext('2d');
  function drawPreview() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    prev.width = 150 * dpr; prev.height = 190 * dpr; prev.style.width = '150px'; prev.style.height = '190px';
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pctx.clearRect(0, 0, 150, 190);
    SP.drawSnowman(pctx, 60, 165, 118, S.wardrobe, 0);
  }
  for (const k in SP.WARDROBE) {
    const lab = document.createElement('label');
    lab.textContent = k[0].toUpperCase() + k.slice(1);
    const sel = document.createElement('select'); sel.dataset.w = k; sel.setAttribute('aria-label', k);
    for (const [v, l] of SP.WARDROBE[k]) sel.append(new Option(l, v));
    sel.addEventListener('change', () => { setS({ wardrobe: Object.assign({}, S.wardrobe, { [k]: sel.value }) }); drawPreview(); });
    lab.append(sel);
    $('#wardrobe').append(lab);
  }
  function renderWardrobe() { $$('[data-w]').forEach((s) => { s.value = S.wardrobe[s.dataset.w]; }); drawPreview(); }
  $('#smRandom').addEventListener('click', () => { setS({ wardrobe: SP.randomWardrobe() }); renderWardrobe(); });
  $('#smPlace').addEventListener('click', () => send({ type: 'cmd', cmd: 'place-snowman', wardrobe: S.wardrobe }));
  $('#smRemove').addEventListener('click', () => send({ type: 'cmd', cmd: 'remove-snowmen' }));

  // ----- Settings -----
  chrome.commands.getAll().then((cmds) => {
    for (const c of cmds) {
      if (!c.description) continue;
      const li = document.createElement('li');
      const s = document.createElement('span'); s.textContent = c.description;
      const k = document.createElement('kbd'); k.textContent = c.shortcut || 'not set';
      li.append(s, k); $('#keys').append(li);
    }
  });
  $('#openShortcuts').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));
  function renderExcluded() {
    const ul = $('#exclList'); ul.textContent = '';
    if (!(S.excluded || []).length) { const li = document.createElement('li'); li.textContent = 'None. Snowpin runs everywhere.'; ul.append(li); return; }
    for (const h of S.excluded) {
      const li = document.createElement('li');
      const s = document.createElement('span'); s.textContent = h;
      const b = document.createElement('button'); b.textContent = 'Resume'; b.setAttribute('aria-label', 'Resume on ' + h);
      b.addEventListener('click', () => setS({ excluded: S.excluded.filter((x) => x !== h) }).then(render));
      li.append(s, b); ul.append(li);
    }
  }
  $('#addSite').addEventListener('submit', (e) => {
    e.preventDefault();
    let v = $('#siteInput').value.trim().toLowerCase();
    v = SP.hostOf(v.includes('://') ? v : 'https://' + v);
    if (!v || (S.excluded || []).includes(v)) return;
    $('#siteInput').value = '';
    setS({ excluded: [...(S.excluded || []), v] }).then(render);
  });
  $('#reset').addEventListener('click', async (e) => {
    if (e.target.dataset.sure !== '1') { e.target.dataset.sure = '1'; e.target.textContent = 'Click again to reset everything'; return; }
    await chrome.storage.sync.clear();
    S = await SP.getSettings();
    e.target.dataset.sure = ''; e.target.textContent = 'Reset all settings';
    render(); renderWardrobe();
  });

  render();
  renderWardrobe();
})();
