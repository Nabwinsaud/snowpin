// Sticky notes, rendered inside a Shadow DOM so page CSS never touches them.
// Each note is stored as its own key "note:<id>" in chrome.storage.local.
(function () {
  const SP = (globalThis.SP = globalThis.SP || {});
  const TAB = Math.random().toString(36).slice(2);
  const notes = new Map(); // id -> { d: data, el, saveT }
  const forced = new Set(); // reminder notes shown here regardless of scope
  let fab = null, fabOn = true;
  let shadow = null, layer = null, enabled = true, hiddenSites = [], lastUrl = location.href, opts = {};

  const PIN_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14.5 2.5l7 7-2.2.6-3.6 3.6.4 4.8-1.8 1.8-4.2-4.2-5.4 5.4-1.1-1.1 5.4-5.4-4.2-4.2 1.8-1.8 4.8.4 3.6-3.6z" fill="currentColor"/></svg>';

  const CSS = `
  :host { all: initial; }
  .layer { position: fixed; inset: 0; pointer-events: none; font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  .note { position: fixed; pointer-events: auto; display: flex; flex-direction: column; min-width: 210px; min-height: 150px;
    max-width: 90vw; max-height: 85vh; border-radius: 10px; overflow: hidden; resize: both;
    box-shadow: 0 10px 30px rgba(0,0,0,.22), 0 2px 6px rgba(0,0,0,.12); background: var(--bg); color: var(--fg); }
  .note.flash { animation: flash 1.2s ease-out; }
  @keyframes flash { 0%,40% { box-shadow: 0 0 0 4px #ffd23b, 0 10px 30px rgba(0,0,0,.25); } }
  .bar { display: flex; align-items: center; gap: 2px; padding: 4px 4px 4px 8px; background: var(--bar); cursor: grab; user-select: none; touch-action: none; }
  .bar:active { cursor: grabbing; }
  .grip { display: flex; opacity: .7; padding: 4px 8px 4px 2px; }
  select, button { font: inherit; color: inherit; }
  .scope { font-size: 11px; border: 0; background: rgba(255,255,255,.35); border-radius: 6px; padding: 2px 4px; cursor: pointer; max-width: 92px; }
  .sp { flex: 1; }
  .ib { all: unset; display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 24px; border-radius: 6px;
    cursor: pointer; font-size: 14px; line-height: 1; padding: 0 3px; }
  .ib:hover { background: rgba(0,0,0,.1); }
  .ib:focus-visible, .scope:focus-visible { outline: 2px solid #2a6fdb; }
  .ib.del.confirm { background: #c4243a; color: #fff; font-size: 11px; padding: 0 6px; }
  .ib.on { color: #c4243a; }
  .body { flex: 1; position: relative; overflow: auto; }
  .view { padding: 10px 12px; white-space: pre-wrap; word-break: break-word; min-height: 100%; cursor: text; outline: none; }
  .view .ph { opacity: .5; font-style: italic; }
  .view label { display: flex; gap: 6px; align-items: flex-start; cursor: pointer; }
  .view label input { margin: 3px 0 0; accent-color: #c4243a; cursor: pointer; }
  .view label.done span { text-decoration: line-through; opacity: .6; }
  .view a { color: inherit; text-decoration: underline; }
  textarea { display: block; box-sizing: border-box; width: 100%; height: 100%; min-height: 100%; border: 0; padding: 10px 12px;
    background: transparent; color: inherit; font: inherit; resize: none; outline: none; }
  .pop { position: absolute; left: 6px; right: 6px; top: 6px; padding: 8px; border-radius: 8px; background: #fff; color: #17324d;
    box-shadow: 0 6px 20px rgba(0,0,0,.2); z-index: 2; font-size: 12px; }
  .swatches { display: grid; grid-template-columns: repeat(9, 1fr); gap: 4px; }
  .sw { all: unset; aspect-ratio: 1; border-radius: 50%; cursor: pointer; border: 2px solid rgba(0,0,0,.15); }
  .sw.cur { border-color: #17324d; }
  .sw:focus-visible { outline: 2px solid #2a6fdb; }
  .pop input[type=datetime-local] { width: 100%; box-sizing: border-box; margin: 6px 0; font: inherit; padding: 4px; }
  .pop .row { display: flex; gap: 6px; }
  .pop .row button { flex: 1; border: 0; border-radius: 6px; padding: 5px; cursor: pointer; background: #e8eef5; }
  .pop .row button.pri { background: #c4243a; color: #fff; }
  .rem { font-size: 11px; padding: 3px 10px; background: rgba(0,0,0,.06); }
  .pin { position: fixed; pointer-events: auto; width: 36px; height: 36px; border-radius: 50% 50% 50% 4px; display: flex;
    align-items: center; justify-content: center; cursor: pointer; background: var(--bg); color: var(--fg);
    box-shadow: 0 4px 14px rgba(0,0,0,.28); border: 2px solid var(--bar); touch-action: none; }
  .pin:focus-visible { outline: 2px solid #2a6fdb; }
  .fab { position: fixed; right: -12px; top: 62%; height: 46px; padding: 0 22px 0 12px; display: flex; align-items: center; gap: 8px;
    border: 2px solid #fff; border-right: 0; border-radius: 23px 0 0 23px; background: #c4243a; color: #fff; cursor: pointer;
    pointer-events: auto; box-shadow: -3px 4px 14px rgba(0,0,0,.3); font: 600 13px system-ui, sans-serif; transition: right .18s ease; }
  .fab svg { width: 20px; height: 20px; flex: none; }
  .fab span { max-width: 0; overflow: hidden; white-space: nowrap; transition: max-width .18s ease; }
  .fab:hover, .fab:focus-visible { right: 0; }
  .fab:hover span, .fab:focus-visible span { max-width: 140px; }
  .fab:focus-visible { outline: 2px solid #2a6fdb; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .fab, .fab span { transition: none; } }
  [hidden] { display: none !important; }
  `;

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    for (const c of kids) if (c) e.append(c);
    return e;
  }

  const pageUrl = () => SP.pageKey(location.href);
  const visible = (d) => forced.has(d.id) || SP.noteVisibleOn(d, location.href, location.hostname);
  const show = () => enabled && !hiddenSites.includes(location.hostname);

  function init(o) {
    opts = o || {};
    const hostEl = h('div', { id: 'sp-notes-host' });
    shadow = hostEl.attachShadow({ mode: 'open' });
    shadow.append(h('style', { text: CSS }));
    layer = h('div', { class: 'layer' });
    shadow.append(layer);
    opts.container.append(hostEl);

    // Snowpin button on the right edge of the page: opens the settings panel.
    fab = h('button', { class: 'fab', title: 'Snowpin settings', 'aria-label': 'Open Snowpin settings', 'aria-expanded': 'false' });
    fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10"/><path d="M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3 10.2l3.3.8-.8 3.3M21 13.8l-3.3-.8.8-3.3M3 13.8l3.3-.8-.8-3.3M21 10.2l-3.3.8.8 3.3"/></g></svg><span>Snowpin</span>';
    // keep the page selection, so "New note" in the panel can still quote it
    fab.addEventListener('pointerdown', (e) => e.preventDefault());
    fab.addEventListener('click', () => opts.onFab && opts.onFab());
    layer.append(fab);

    chrome.storage.local.get(null).then((all) => {
      hiddenSites = all.hiddenNoteSites || [];
      for (const k in all) if (k.startsWith('note:')) upsert(all[k]);
      checkPending();
    });

    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== 'local') return;
      if (ch.hiddenNoteSites) { hiddenSites = ch.hiddenNoteSites.newValue || []; renderAll(); }
      for (const k in ch) {
        if (!k.startsWith('note:')) continue;
        const nv = ch[k].newValue;
        if (!nv) remove(k.slice(5), false);
        else if (nv.by !== TAB) upsert(nv);
      }
      checkPending();
    });

    window.addEventListener('resize', () => { for (const n of notes.values()) place(n); });
    // SPA navigation: re-filter notes when the URL changes without a reload.
    setInterval(() => { if (location.href !== lastUrl) { lastUrl = location.href; renderAll(); } }, 1000);
  }

  function checkPending() {
    if (!opts.onReminderDue) return;
    for (const n of notes.values()) if (n.d.dropPending) opts.onReminderDue(n.d.id);
  }

  function save(n, now) {
    clearTimeout(n.saveT);
    const go = () => {
      n.d.updated = Date.now(); n.d.by = TAB;
      chrome.storage.local.set({ ['note:' + n.d.id]: n.d });
    };
    if (now) go(); else n.saveT = setTimeout(go, 400);
  }

  function upsert(d) {
    let n = notes.get(d.id);
    if (!n) { n = { d }; notes.set(d.id, n); }
    else {
      const editing = n.el && shadow.activeElement && n.el.contains(shadow.activeElement);
      const text = n.d.text;
      n.d = d;
      if (editing) n.d.text = text; // don't clobber what the user is typing here
    }
    render(n);
  }

  function remove(id, persist) {
    const n = notes.get(id);
    if (n && n.el) n.el.remove();
    notes.delete(id); forced.delete(id);
    if (persist) {
      chrome.storage.local.remove('note:' + id);
      chrome.runtime.sendMessage({ type: 'clearReminder', id }).catch(() => {});
    }
  }

  function renderAll() { for (const n of notes.values()) render(n); if (fab) fab.hidden = !fabOn; }

  function place(n) {
    if (!n.el) return;
    const w = n.d.collapsed ? 36 : n.el.offsetWidth || n.d.w || 260;
    const hh = n.d.collapsed ? 36 : n.el.offsetHeight || n.d.h || 200;
    const x = Math.min(Math.max(0, n.d.x * innerWidth), Math.max(0, innerWidth - w));
    const y = Math.min(Math.max(0, n.d.y * innerHeight), Math.max(0, innerHeight - hh));
    n.el.style.left = x + 'px'; n.el.style.top = y + 'px';
  }

  function colorVars(el, color) {
    const c = SP.NOTE_COLORS[color] || SP.NOTE_COLORS.yellow;
    el.style.setProperty('--bg', c.bg); el.style.setProperty('--fg', c.fg); el.style.setProperty('--bar', c.bar);
  }

  function render(n) {
    const d = n.d;
    if (!show() || !visible(d)) { if (n.el) { n.el.remove(); n.el = null; } return; }
    const wasEditing = n.el && n.el.querySelector('textarea:not([hidden])');
    if (wasEditing && shadow.activeElement === wasEditing) {
      // Keep the editor alive; only refresh position/colour.
      colorVars(n.el, d.color); place(n); return;
    }
    const old = n.el;
    n.el = d.collapsed ? buildPin(n) : buildNote(n);
    if (old) old.replaceWith(n.el); else layer.append(n.el);
    place(n);
  }

  function dragify(n, handle, onClick) {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button, select, input')) return;
      e.preventDefault();
      const el = n.el, r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
      let moved = false;
      handle.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const x = Math.min(Math.max(0, ev.clientX - ox), innerWidth - r.width);
        const y = Math.min(Math.max(0, ev.clientY - oy), innerHeight - r.height);
        if (Math.abs(ev.clientX - e.clientX) + Math.abs(ev.clientY - e.clientY) > 3) moved = true;
        el.style.left = x + 'px'; el.style.top = y + 'px';
      };
      const up = () => {
        handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up);
        if (moved) {
          n.d.x = parseFloat(el.style.left) / innerWidth; n.d.y = parseFloat(el.style.top) / innerHeight;
          if (!forced.has(n.d.id)) save(n, true);
        } else if (onClick) onClick();
      };
      handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up);
    });
  }

  function buildPin(n) {
    const el = h('div', { class: 'pin', tabindex: '0', role: 'button', title: firstLine(n.d.text) || 'Snowpin note', 'aria-label': 'Expand note' });
    el.innerHTML = PIN_SVG;
    colorVars(el, n.d.color);
    const expand = () => { n.d.collapsed = false; save(n, true); render(n); };
    dragify(n, el, expand);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); expand(); } });
    return el;
  }

  function firstLine(t) { return (t || '').split('\n').find((l) => l.trim()) || ''; }

  function renderView(view, n) {
    view.textContent = '';
    const text = n.d.text || '';
    if (!text.trim()) { view.append(h('span', { class: 'ph', text: 'Click to write… use "[ ]" for a checklist' })); return; }
    text.split('\n').forEach((line, i, arr) => {
      const m = /^(\s*)\[( |x|X)\]\s?(.*)$/.exec(line);
      if (m) {
        const done = m[2] !== ' ';
        const cb = h('input', { type: 'checkbox' }); cb.checked = done;
        cb.addEventListener('change', () => {
          const lines = n.d.text.split('\n');
          lines[i] = m[1] + (cb.checked ? '[x] ' : '[ ] ') + m[3];
          n.d.text = lines.join('\n'); save(n); renderView(view, n);
        });
        const span = h('span'); linkify(span, m[3]);
        view.append(h('label', { class: done ? 'done' : '' }, cb, span));
      } else {
        const span = h('span'); linkify(span, line);
        view.append(span);
        if (i < arr.length - 1) view.append('\n');
      }
    });
  }

  function linkify(el, text) {
    const re = /https?:\/\/[^\s<>"]+/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      el.append(text.slice(last, m.index));
      el.append(h('a', { href: m[0], target: '_blank', rel: 'noopener noreferrer', text: m[0] }));
      last = m.index + m[0].length;
    }
    el.append(text.slice(last));
  }

  function buildNote(n) {
    const d = n.d;
    const el = h('div', { class: 'note', role: 'dialog', 'aria-label': 'Snowpin sticky note' });
    colorVars(el, d.color);
    el.style.width = (d.w || 260) + 'px'; el.style.height = (d.h || 200) + 'px';

    const scope = h('select', { class: 'scope', title: 'Where this note shows', 'aria-label': 'Note scope' });
    for (const [v, l] of [['page', 'This page'], ['site', 'This site'], ['all', 'Everywhere']]) {
      const o = h('option', { value: v, text: l }); if (d.scope === v) o.selected = true; scope.append(o);
    }
    scope.addEventListener('change', () => {
      d.scope = scope.value; d.url = pageUrl(); d.host = location.hostname; save(n, true);
      opts.toast && opts.toast(scope.value === 'all' ? 'This note now shows on every site.' : scope.value === 'site' ? 'This note now shows across ' + location.hostname + '.' : 'This note now shows only on this page.');
    });

    const colorBtn = h('button', { class: 'ib', title: 'Colour', 'aria-label': 'Change colour', text: '🎨' });
    const remBtn = h('button', { class: 'ib' + (d.remind ? ' on' : ''), title: 'Reminder', 'aria-label': 'Set reminder', text: '⏰' });
    const colBtn = h('button', { class: 'ib', title: 'Collapse to a pin', 'aria-label': 'Collapse', text: '–' });
    const delBtn = h('button', { class: 'ib del', title: 'Delete', 'aria-label': 'Delete note', text: '✕' });
    const grip = h('span', { class: 'grip' }); grip.innerHTML = PIN_SVG;
    const bar = h('div', { class: 'bar' }, grip, scope, h('span', { class: 'sp' }), colorBtn, remBtn, colBtn, delBtn);

    const view = h('div', { class: 'view', tabindex: '0' });
    const ta = h('textarea', { 'aria-label': 'Note text', spellcheck: 'true' });
    ta.hidden = true; ta.value = d.text || '';
    const body = h('div', { class: 'body' }, view, ta);
    renderView(view, n);

    const edit = () => { view.hidden = true; ta.hidden = false; ta.value = d.text || ''; ta.focus(); };
    view.addEventListener('click', (e) => { if (!e.target.closest('input, a')) edit(); });
    view.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); edit(); } });
    ta.addEventListener('input', () => { d.text = ta.value; save(n); });
    ta.addEventListener('blur', () => { save(n, true); ta.hidden = true; view.hidden = false; renderView(view, n); });
    ta.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') ta.blur(); });
    ta.addEventListener('keyup', (e) => e.stopPropagation());
    ta.addEventListener('keypress', (e) => e.stopPropagation());

    // Colour popover
    const colPop = h('div', { class: 'pop' }); colPop.hidden = true;
    const sws = h('div', { class: 'swatches' });
    for (const c in SP.NOTE_COLORS) {
      const sw = h('button', { class: 'sw' + (c === d.color ? ' cur' : ''), title: c, 'aria-label': c + ' note' });
      sw.style.background = SP.NOTE_COLORS[c].bg;
      sw.addEventListener('click', () => { d.color = c; save(n, true); render(n); });
      sws.append(sw);
    }
    colPop.append(sws);
    colorBtn.addEventListener('click', () => { colPop.hidden = !colPop.hidden; remPop.hidden = true; });

    // Reminder popover
    const remPop = h('div', { class: 'pop' }); remPop.hidden = true;
    const dt = h('input', { type: 'datetime-local', 'aria-label': 'Reminder time' });
    const toLocal = (ts) => { const x = new Date(ts - new Date(ts).getTimezoneOffset() * 60000); return x.toISOString().slice(0, 16); };
    dt.value = toLocal(d.remind || Date.now() + 3600000);
    const setB = h('button', { class: 'pri', text: 'Remind me' });
    const clrB = h('button', { text: 'No reminder' });
    remPop.append(h('div', { text: 'Santa will drop this note on your screen at:' }), dt, h('div', { class: 'row' }, clrB, setB));
    setB.addEventListener('click', () => {
      const ts = new Date(dt.value).getTime();
      if (!ts || ts < Date.now()) { opts.toast && opts.toast('Pick a time in the future.'); return; }
      d.remind = ts; d.dropPending = false; save(n, true);
      chrome.runtime.sendMessage({ type: 'setReminder', id: d.id, when: ts }).catch(() => {});
      opts.toast && opts.toast('Reminder set for ' + new Date(ts).toLocaleString() + '.');
      render(n);
    });
    clrB.addEventListener('click', () => {
      d.remind = null; d.dropPending = false; save(n, true);
      chrome.runtime.sendMessage({ type: 'clearReminder', id: d.id }).catch(() => {});
      render(n);
    });
    remBtn.addEventListener('click', () => { remPop.hidden = !remPop.hidden; colPop.hidden = true; });
    body.append(colPop, remPop);

    colBtn.addEventListener('click', () => { d.collapsed = true; forced.delete(d.id); save(n, true); render(n); });
    let delT = 0;
    delBtn.addEventListener('click', () => {
      if (!(d.text || '').trim() || delBtn.classList.contains('confirm')) { remove(d.id, true); return; }
      delBtn.classList.add('confirm'); delBtn.textContent = 'Delete?';
      clearTimeout(delT); delT = setTimeout(() => { delBtn.classList.remove('confirm'); delBtn.textContent = '✕'; }, 3000);
    });

    el.append(bar);
    if (d.remind) el.append(h('div', { class: 'rem', text: '⏰ ' + new Date(d.remind).toLocaleString() + (d.dropPending ? ' (due!)' : '') }));
    el.append(body);
    dragify(n, bar);

    // Save size after the user resizes with the corner handle.
    let ro = 0;
    new ResizeObserver(() => {
      if (!el.isConnected) return;
      const w = Math.round(el.offsetWidth), hh = Math.round(el.offsetHeight);
      if (w === d.w && hh === d.h) return;
      clearTimeout(ro);
      ro = setTimeout(() => { d.w = w; d.h = hh; if (!forced.has(d.id)) save(n, true); }, 300);
    }).observe(el);
    return el;
  }

  function create(o = {}) {
    if (!show()) { enabled = true; }
    if (hiddenSites.includes(location.hostname)) {
      hiddenSites = hiddenSites.filter((x) => x !== location.hostname);
      chrome.storage.local.set({ hiddenNoteSites: hiddenSites });
    }
    const k = [...notes.values()].filter((n) => n.el).length % 6;
    const d = {
      id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      text: o.text || '', color: o.color || 'yellow', scope: o.scope || 'page',
      url: pageUrl(), host: location.hostname, title: document.title.slice(0, 120),
      x: Math.max(0, (innerWidth - 300 - k * 26) / innerWidth), y: (90 + k * 26) / innerHeight,
      w: 260, h: 200, collapsed: false, created: Date.now(), updated: Date.now(), remind: null
    };
    const n = { d };
    notes.set(d.id, n);
    save(n, true);
    render(n);
    if (n.el) {
      if (d.text) { const ta = n.el.querySelector('textarea'); n.el.querySelector('.view').hidden = true; ta.hidden = false; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
      else n.el.querySelector('.view').click();
    }
    return d.id;
  }

  function focus(id) {
    const n = notes.get(id);
    if (!n) return false;
    if (n.d.collapsed) { n.d.collapsed = false; save(n, true); }
    render(n);
    if (!n.el) return false;
    n.el.classList.remove('flash'); void n.el.offsetWidth; n.el.classList.add('flash');
    return true;
  }

  // Show a reminder note here (even if its scope is another page) where Santa dropped it.
  function reveal(id, x, y) {
    const n = notes.get(id);
    if (!n) return;
    forced.add(id);
    n.d.collapsed = false; n.d.dropPending = false; n.d.remindedAt = Date.now();
    save(n, true);
    render(n);
    if (n.el) {
      n.el.style.left = Math.max(0, Math.min(x - 130, innerWidth - n.el.offsetWidth)) + 'px';
      n.el.style.top = Math.max(0, Math.min(y - 160, innerHeight - n.el.offsetHeight)) + 'px';
      focus(id);
    }
  }

  function has(id) { return notes.has(id); }
  function setEnabled(on) { enabled = on; renderAll(); }
  function setButton(on) { fabOn = on; renderAll(); }
  function countHere() { return [...notes.values()].filter((n) => SP.noteVisibleOn(n.d, location.href, location.hostname)).length; }

  SP.Notes = { get fab() { return fab; }, init, create, focus, reveal, has, setEnabled, setButton, countHere, get hiddenHere() { return hiddenSites.includes(location.hostname); } };
})();
