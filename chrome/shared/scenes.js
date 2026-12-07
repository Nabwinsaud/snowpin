// Five animated canvas scenes for the New Tab page and postcards.
// Each scene: init(w, h, dpr) -> state (with a pre-rendered static background), draw(ctx, w, h, t, state).
(function () {
  const SP = (globalThis.SP = globalThis.SP || {});

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function layer(w, h, dpr, draw) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
    const x = c.getContext('2d'); x.scale(dpr, dpr); draw(x);
    return c;
  }
  function sky(x, w, h, stops) {
    const g = x.createLinearGradient(0, 0, 0, h);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  function stars(x, w, h, n, r, maxY) {
    for (let i = 0; i < n; i++) {
      x.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`;
      const s = r() < 0.1 ? 1.8 : 1;
      x.fillRect(r() * w, r() * h * maxY, s, s);
    }
  }
  function moon(x, mx, my, mr) {
    const g = x.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 4);
    g.addColorStop(0, 'rgba(255,250,220,0.35)'); g.addColorStop(1, 'rgba(255,250,220,0)');
    x.fillStyle = g; x.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
    x.fillStyle = '#fdf6dc'; x.beginPath(); x.arc(mx, my, mr, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(220,210,180,0.5)';
    [[-0.3, -0.2, 0.18], [0.25, 0.15, 0.12], [-0.05, 0.35, 0.1]].forEach(([a, b, c]) => { x.beginPath(); x.arc(mx + a * mr, my + b * mr, c * mr, 0, 7); x.fill(); });
  }
  function hills(x, w, h, baseY, amp, color, r, snowCap) {
    x.fillStyle = color; x.beginPath(); x.moveTo(0, h);
    const p1 = r() * 6, p2 = r() * 6;
    for (let i = 0; i <= w; i += 8) x.lineTo(i, baseY - Math.sin(i / w * 3 + p1) * amp - Math.sin(i / w * 7 + p2) * amp * 0.4);
    x.lineTo(w, h); x.closePath(); x.fill();
    if (snowCap) { x.strokeStyle = snowCap; x.lineWidth = 2; x.stroke(); }
  }
  function mountains(x, w, baseY, hgt, r, col, snow) {
    let px = -50;
    while (px < w + 50) {
      const mw = 160 + r() * 260, mh = hgt * (0.6 + r() * 0.5), cx = px + mw / 2;
      x.fillStyle = col; x.beginPath(); x.moveTo(px, baseY); x.lineTo(cx, baseY - mh); x.lineTo(px + mw, baseY); x.fill();
      x.fillStyle = snow; x.beginPath(); x.moveTo(cx, baseY - mh);
      x.lineTo(cx - mw * 0.14, baseY - mh * 0.72); x.lineTo(cx - mw * 0.05, baseY - mh * 0.78); x.lineTo(cx + mw * 0.03, baseY - mh * 0.7);
      x.lineTo(cx + mw * 0.14, baseY - mh * 0.72); x.closePath(); x.fill();
      px += mw * (0.5 + r() * 0.3);
    }
  }
  function pine(x, cx, by, th, col, snow) {
    const tw = th * 0.42;
    x.fillStyle = '#3b2a1e'; x.fillRect(cx - th * 0.03, by - th * 0.12, th * 0.06, th * 0.12);
    for (let k = 0; k < 4; k++) {
      const y1 = by - th * 0.1 - k * th * 0.22, y0 = y1 - th * 0.36, ww = tw * (1 - k * 0.2);
      x.fillStyle = col; x.beginPath(); x.moveTo(cx, y0); x.lineTo(cx - ww / 2, y1); x.lineTo(cx + ww / 2, y1); x.fill();
      if (snow) {
        x.fillStyle = snow; x.beginPath();
        x.moveTo(cx - ww / 2, y1); x.quadraticCurveTo(cx - ww * 0.2, y1 - th * 0.06, cx, y1 - th * 0.02);
        x.quadraticCurveTo(cx + ww * 0.2, y1 - th * 0.07, cx + ww / 2, y1); x.lineTo(cx + ww * 0.42, y1 - th * 0.03);
        x.lineTo(cx - ww * 0.42, y1 - th * 0.03); x.fill();
        x.beginPath(); x.moveTo(cx, y0); x.lineTo(cx - ww * 0.12, y0 + th * 0.08); x.lineTo(cx + ww * 0.12, y0 + th * 0.08); x.fill();
      }
    }
  }
  function ground(x, w, h, gy, c1, c2) {
    const g = x.createLinearGradient(0, gy, 0, h);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    x.fillStyle = g; x.beginPath(); x.moveTo(0, gy);
    for (let i = 0; i <= w; i += 10) x.lineTo(i, gy + Math.sin(i * 0.008) * 6 + Math.sin(i * 0.021) * 3);
    x.lineTo(w, h); x.lineTo(0, h); x.fill();
  }

  // Falling snow shared by scenes.
  function mkSnow(n, w, h, r) { const a = []; for (let i = 0; i < n; i++) a.push({ x: r() * w, y: r() * h, r: 0.6 + r() * 2.4, v: 18 + r() * 40, p: r() * 6 }); return a; }
  function snow(x, s, w, h, t, dt, wind = 8) {
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath();
    for (const f of s.snow) {
      f.y += f.v * dt * (f.r / 2); f.x += (Math.sin(t * 0.8 + f.p) * 14 + wind) * dt;
      if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
      if (f.x > w + 4) f.x = -4; else if (f.x < -4) f.x = w + 4;
      x.moveTo(f.x + f.r, f.y); x.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    }
    x.fill();
  }
  function snowCount(w, h, k = 1) { return Math.round(Math.min(500, (w * h) / 6000) * k * (SP.reducedMotion ? 0.3 : 1)); }
  function dtOf(s, t) { const d = s.lastT == null ? 0 : Math.min(0.05, Math.max(0, t - s.lastT)); s.lastT = t; return d; }

  function twinkles(x, s, t) {
    for (const st of s.tw) { const a = 0.4 + 0.6 * Math.abs(Math.sin(t * st.s + st.p)); x.fillStyle = `rgba(255,255,240,${a})`; x.fillRect(st.x, st.y, 2, 2); }
  }
  function mkTw(n, w, h, maxY, r) { const a = []; for (let i = 0; i < n; i++) a.push({ x: r() * w, y: r() * h * maxY, s: 0.5 + r() * 2, p: r() * 6 }); return a; }

  const SCENES = {};

  SCENES.forest = {
    name: 'Snowy forest', ground: 0.86,
    init(w, h, dpr) {
      const r = rng(7), gy = h * 0.8;
      const bg = layer(w, h, dpr, (x) => {
        sky(x, w, h, ['#0a1730', '#173a62', '#3f6f97', '#88aecb']);
        stars(x, w, h, 220, r, 0.5);
        moon(x, w * 0.8, h * 0.17, Math.min(w, h) * 0.05);
        mountains(x, w, h * 0.62, h * 0.3, r, '#5c7d9d', '#e6f0fa');
        const rows = [[0.66, 0.16, '#24485a', 'rgba(220,235,250,0.8)'], [0.74, 0.22, '#1b3d34', 'rgba(235,245,255,0.9)'], [0.84, 0.32, '#12302a', '#f4f9ff']];
        rows.forEach(([yy, th, col, sn], ri) => {
          if (ri === 2) ground(x, w, h, gy, '#f2f7fc', '#c9dced');
          let px = -20;
          while (px < w + 40) {
            const tth = h * th * (0.7 + r() * 0.5);
            if (!(ri === 2 && px > w * 0.3 && px < w * 0.7)) pine(x, px, h * yy + (ri === 2 ? 10 : 0), tth, col, sn);
            px += tth * (0.25 + r() * 0.3);
          }
          if (ri === 0) hills(x, w, h, h * 0.7, 14, '#c2d6e8', r);
          if (ri === 1) hills(x, w, h, h * 0.78, 10, '#dce9f5', r);
        });
      });
      return { bg, tw: mkTw(30, w, h, 0.4, r), snow: mkSnow(snowCount(w, h), w, h, r) };
    },
    draw(x, w, h, t, s) {
      const dt = dtOf(s, t);
      x.drawImage(s.bg, 0, 0, w, h); twinkles(x, s, t); snow(x, s, w, h, t, dt);
    }
  };

  SCENES.aurora = {
    name: 'Northern lights', ground: 0.88,
    init(w, h, dpr) {
      const r = rng(21);
      const bg = layer(w, h, dpr, (x) => {
        sky(x, w, h, ['#020611', '#06162a', '#0c2a3e', '#164056']);
        stars(x, w, h, 320, r, 0.75);
      });
      const fg = layer(w, h, dpr, (x) => {
        hills(x, w, h, h * 0.8, 24, '#0e2433', r);
        hills(x, w, h, h * 0.86, 12, '#d8e6f2', r, '#ffffff');
        ground(x, w, h, h * 0.86, '#e8f1f9', '#b7cde0');
        let px = -10;
        while (px < w + 20) { const th = h * (0.12 + r() * 0.12); pine(x, px, h * 0.83, th, '#081a22', null); px += th * (0.2 + r() * 0.5) + (r() < 0.2 ? 120 : 0); }
      });
      const strip = (col) => layer(4, 128, 1, (x) => {
        const g = x.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, col); g.addColorStop(0.8, col.replace(/[\d.]+\)$/, '0.9)')); g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g; x.fillRect(0, 0, 4, 128);
      });
      return {
        bg, fg, tw: mkTw(40, w, h, 0.6, r), snow: mkSnow(snowCount(w, h, 0.4), w, h, r),
        ribbons: [
          { s: strip('rgba(80,255,170,0.22)'), y: 0.22, a: 0.07, f: 2.2, sp: 0.25, len: 0.28, ph: 0 },
          { s: strip('rgba(60,220,255,0.16)'), y: 0.3, a: 0.06, f: 3.1, sp: -0.18, len: 0.22, ph: 2 },
          { s: strip('rgba(190,110,255,0.14)'), y: 0.16, a: 0.05, f: 1.6, sp: 0.12, len: 0.2, ph: 4 }
        ]
      };
    },
    draw(x, w, h, t, s) {
      const dt = dtOf(s, t), tt = SP.reducedMotion ? t * 0.2 : t;
      x.drawImage(s.bg, 0, 0, w, h); twinkles(x, s, t);
      x.save(); x.globalCompositeOperation = 'lighter';
      for (const rb of s.ribbons) {
        for (let px = 0; px < w; px += 4) {
          const u = px / w;
          const y = h * (rb.y + Math.sin(u * rb.f * 6.28 + tt * rb.sp + rb.ph) * rb.a + Math.sin(u * 13 - tt * 0.4 + rb.ph) * rb.a * 0.3);
          const len = h * rb.len * (0.6 + 0.4 * Math.sin(u * 20 + tt * 0.7 + rb.ph));
          x.globalAlpha = 0.5 + 0.5 * Math.sin(u * 9 + tt * 0.5 + rb.ph);
          x.drawImage(rb.s, px, y - len * 0.6, 5, len);
        }
      }
      x.restore();
      x.drawImage(s.fg, 0, 0, w, h);
      snow(x, s, w, h, t, dt, 4);
    }
  };

  SCENES.cabin = {
    name: 'Cozy cabin', ground: 0.88,
    init(w, h, dpr) {
      const r = rng(5), gy = h * 0.78, cw = Math.min(w * 0.3, h * 0.45), cx = w * 0.5, ch = cw * 0.55, top = gy - ch + 10;
      const cab = { cx, cw, ch, gy, top, chimX: cx + cw * 0.22, chimY: top - cw * 0.32 };
      cab.wins = [[cx - cw * 0.36, top + ch * 0.3, cw * 0.18, ch * 0.32], [cx + cw * 0.18, top + ch * 0.3, cw * 0.18, ch * 0.32]];
      const bg = layer(w, h, dpr, (x) => {
        sky(x, w, h, ['#140f2e', '#2b2457', '#5a4d86', '#b48fb0']);
        stars(x, w, h, 160, r, 0.45);
        moon(x, w * 0.18, h * 0.16, Math.min(w, h) * 0.035);
        mountains(x, w, h * 0.66, h * 0.22, r, '#4b4f7a', '#dcd8f0');
        hills(x, w, h, h * 0.74, 16, '#cdd5ea', r);
        ground(x, w, h, gy, '#f1f4fb', '#c6cfe6');
        let px = -20;
        while (px < w + 40) { const th = h * (0.18 + r() * 0.14); if (Math.abs(px - cx) > cw * 0.85) pine(x, px, gy + 6, th, '#1c2f2c', '#eef3fb'); px += th * (0.3 + r() * 0.4); }
        // chimney
        x.fillStyle = '#7a3b2e'; x.fillRect(cab.chimX - cw * 0.05, cab.chimY, cw * 0.1, cw * 0.3);
        x.fillStyle = '#fff'; x.fillRect(cab.chimX - cw * 0.065, cab.chimY - 6, cw * 0.13, 8);
        // walls
        x.fillStyle = '#6b4128'; x.fillRect(cx - cw / 2, top, cw, ch);
        x.strokeStyle = '#4e2e1b'; x.lineWidth = 2;
        for (let yy = top + 10; yy < top + ch; yy += 12) { x.beginPath(); x.moveTo(cx - cw / 2, yy); x.lineTo(cx + cw / 2, yy); x.stroke(); }
        // door
        x.fillStyle = '#3e2414'; x.fillRect(cx - cw * 0.07, top + ch * 0.35, cw * 0.14, ch * 0.65);
        x.fillStyle = '#e8b33d'; x.beginPath(); x.arc(cx + cw * 0.04, top + ch * 0.7, 2.5, 0, 7); x.fill();
        // wreath
        x.strokeStyle = '#1f6b45'; x.lineWidth = 5; x.beginPath(); x.arc(cx, top + ch * 0.48, cw * 0.035, 0, 7); x.stroke();
        x.fillStyle = '#d62839'; x.fillRect(cx - 3, top + ch * 0.48 + cw * 0.03, 6, 5);
        // roof with snow
        x.fillStyle = '#3d2a24'; x.beginPath(); x.moveTo(cx - cw * 0.62, top + 4); x.lineTo(cx, top - cw * 0.38); x.lineTo(cx + cw * 0.62, top + 4); x.fill();
        x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(cx - cw * 0.66, top + 6); x.lineTo(cx, top - cw * 0.42);
        x.lineTo(cx + cw * 0.66, top + 6);
        for (let k = 0; k <= 10; k++) x.lineTo(cx + cw * 0.66 - k * cw * 0.132, top + 6 + (k % 2 ? 7 : 2));
        x.fill();
        // window frames
        for (const [wx, wy, ww, wh] of cab.wins) { x.fillStyle = '#2a1a10'; x.fillRect(wx - 3, wy - 3, ww + 6, wh + 6); }
        // path in snow
        x.fillStyle = 'rgba(170,185,215,0.35)'; x.beginPath(); x.moveTo(cx - cw * 0.07, gy + 8); x.quadraticCurveTo(cx - cw * 0.3, h * 0.9, cx - cw * 0.5, h); x.lineTo(cx + cw * 0.2, h); x.quadraticCurveTo(cx, h * 0.9, cx + cw * 0.07, gy + 8); x.fill();
      });
      return { bg, cab, tw: mkTw(20, w, h, 0.4, r), snow: mkSnow(snowCount(w, h, 0.8), w, h, r), smoke: [], sAcc: 0 };
    },
    draw(x, w, h, t, s) {
      const dt = dtOf(s, t), c = s.cab;
      x.drawImage(s.bg, 0, 0, w, h); twinkles(x, s, t);
      // glowing windows
      const fl = SP.reducedMotion ? 0.9 : 0.82 + 0.1 * Math.sin(t * 7) + 0.08 * Math.sin(t * 13.3);
      for (const [wx, wy, ww, wh] of c.wins) {
        const g = x.createRadialGradient(wx + ww / 2, wy + wh / 2, 2, wx + ww / 2, wy + wh / 2, ww * 2.2);
        g.addColorStop(0, `rgba(255,190,90,${0.35 * fl})`); g.addColorStop(1, 'rgba(255,170,60,0)');
        x.fillStyle = g; x.fillRect(wx - ww * 2, wy - wh * 2, ww * 5, wh * 5);
        x.fillStyle = `rgba(255,${190 + 30 * fl | 0},110,${fl})`; x.fillRect(wx, wy, ww, wh);
        x.fillStyle = '#2a1a10'; x.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); x.fillRect(wx, wy + wh / 2 - 1.5, ww, 3);
      }
      // smoke
      s.sAcc += dt;
      if (s.sAcc > 0.18) { s.sAcc = 0; s.smoke.push({ x: c.chimX, y: c.chimY - 6, r: 6, a: 0.45, vx: 6 + Math.random() * 6 }); }
      for (const p of s.smoke) { p.y -= 22 * dt; p.x += p.vx * dt; p.r += 7 * dt; p.a -= 0.06 * dt; }
      s.smoke = s.smoke.filter((p) => p.a > 0);
      for (const p of s.smoke) { x.fillStyle = `rgba(210,205,225,${p.a})`; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
      snow(x, s, w, h, t, dt, 6);
    }
  };

  SCENES.village = {
    name: 'Snowy village', ground: 0.9,
    init(w, h, dpr) {
      const r = rng(11), gy = h * 0.8;
      const lamps = [], lit = [];
      const bg = layer(w, h, dpr, (x) => {
        sky(x, w, h, ['#071228', '#14305a', '#2c5682', '#5d86ad']);
        stars(x, w, h, 200, r, 0.45);
        moon(x, w * 0.7, h * 0.14, Math.min(w, h) * 0.04);
        hills(x, w, h, h * 0.62, 18, '#6584a6', r, '#e4eef8');
        // back row
        let px = -20;
        while (px < w) { const hw = 50 + r() * 50, hh = 40 + r() * 50; x.fillStyle = '#2e4566'; x.fillRect(px, h * 0.7 - hh, hw, hh + 20); x.fillStyle = '#d6e3f0'; x.beginPath(); x.moveTo(px - 4, h * 0.7 - hh); x.lineTo(px + hw / 2, h * 0.7 - hh - hw * 0.4); x.lineTo(px + hw + 4, h * 0.7 - hh); x.fill(); px += hw + 4; }
        ground(x, w, h, gy, '#f0f5fb', '#c3d5e8');
        // church
        const chx = w * 0.62, chw = Math.min(110, w * 0.08);
        x.fillStyle = '#e9e1d4'; x.fillRect(chx, gy - 120, chw, 130);
        x.fillStyle = '#d9cfbe'; x.fillRect(chx + chw * 0.3, gy - 200, chw * 0.4, 90);
        x.fillStyle = '#fff'; x.beginPath(); x.moveTo(chx + chw * 0.25, gy - 200); x.lineTo(chx + chw / 2, gy - 270); x.lineTo(chx + chw * 0.75, gy - 200); x.fill();
        x.fillStyle = '#e8b33d'; x.fillRect(chx + chw / 2 - 1.5, gy - 292, 3, 22); x.fillRect(chx + chw / 2 - 7, gy - 285, 14, 3);
        x.fillStyle = '#fff'; x.beginPath(); x.moveTo(chx - 8, gy - 118); x.lineTo(chx + chw / 2, gy - 150); x.lineTo(chx + chw + 8, gy - 118); x.fill();
        lit.push([chx + chw * 0.4, gy - 180, chw * 0.2, 26, 1]);
        lit.push([chx + chw * 0.38, gy - 90, chw * 0.24, 50, 1]);
        // front houses
        const cols = ['#a33a3a', '#3b6e8f', '#7a5a3a', '#2f6b4f', '#8a4f7a', '#c2843a'];
        px = 10;
        while (px < w - 40) {
          const hw = 90 + r() * 70, hh = 70 + r() * 60;
          if (px + hw > chx - 20 && px < chx + chw + 20) { px = chx + chw + 30; continue; }
          x.fillStyle = cols[Math.floor(r() * cols.length)]; x.fillRect(px, gy - hh, hw, hh + 8);
          x.fillStyle = '#3a2b2b'; x.beginPath(); x.moveTo(px - 8, gy - hh); x.lineTo(px + hw / 2, gy - hh - hw * 0.45); x.lineTo(px + hw + 8, gy - hh); x.fill();
          x.fillStyle = '#fff'; x.beginPath(); x.moveTo(px - 10, gy - hh + 2); x.lineTo(px + hw / 2, gy - hh - hw * 0.48); x.lineTo(px + hw + 10, gy - hh + 2); x.lineTo(px + hw / 2, gy - hh - hw * 0.36); x.fill();
          const nw = hw > 130 ? 3 : 2;
          for (let i = 0; i < nw; i++) {
            const wx = px + (hw / nw) * i + hw / nw / 2 - 10, wy = gy - hh + hh * 0.25;
            if (r() < 0.75) lit.push([wx, wy, 20, 22, 0.7 + r() * 0.3]); else { x.fillStyle = '#1c2a3d'; x.fillRect(wx, wy, 20, 22); }
          }
          x.fillStyle = '#2a1a10'; x.fillRect(px + hw * 0.4, gy - hh * 0.4, hw * 0.2, hh * 0.4 + 8);
          if (r() < 0.6) lamps.push([px + hw + 18, gy + 6]);
          px += hw + 30 + r() * 40;
        }
        for (const [lx, ly] of lamps) { x.fillStyle = '#1b1b22'; x.fillRect(lx - 2, ly - 70, 4, 70); x.fillRect(lx - 7, ly - 78, 14, 9); }
      });
      return { bg, lamps, lit, tw: mkTw(25, w, h, 0.4, r), snow: mkSnow(snowCount(w, h), w, h, r) };
    },
    draw(x, w, h, t, s) {
      const dt = dtOf(s, t);
      x.drawImage(s.bg, 0, 0, w, h); twinkles(x, s, t);
      s.lit.forEach(([wx, wy, ww, wh, k], i) => {
        const f = SP.reducedMotion ? 1 : 0.9 + 0.1 * Math.sin(t * (1 + i % 3) + i);
        x.fillStyle = `rgba(255,${200 + (i % 4) * 10},${110 + (i % 3) * 20},${k * f})`; x.fillRect(wx, wy, ww, wh);
        x.fillStyle = 'rgba(60,40,20,0.6)'; x.fillRect(wx + ww / 2 - 1, wy, 2, wh); x.fillRect(wx, wy + wh / 2 - 1, ww, 2);
      });
      for (const [lx, ly] of s.lamps) {
        const g = x.createRadialGradient(lx, ly - 74, 2, lx, ly - 74, 70);
        g.addColorStop(0, 'rgba(255,220,140,0.6)'); g.addColorStop(1, 'rgba(255,200,120,0)');
        x.fillStyle = g; x.fillRect(lx - 70, ly - 144, 140, 140);
        x.fillStyle = '#ffe7a8'; x.fillRect(lx - 5, ly - 76, 10, 6);
      }
      snow(x, s, w, h, t, dt);
    }
  };

  SCENES.globe = {
    name: 'Snow globe', ground: 0.93,
    init(w, h, dpr) {
      const r = rng(3), R = Math.min(w, h) * 0.3, cx = w / 2, cy = h * 0.45;
      const bokeh = [];
      for (let i = 0; i < 26; i++) bokeh.push({ x: r() * w, y: r() * h * 0.7, r: 10 + r() * 40, c: ['255,200,120', '255,120,120', '140,220,160', '160,190,255'][i % 4], p: r() * 6 });
      const bg = layer(w, h, dpr, (x) => {
        sky(x, w, h, ['#1b0f14', '#2d1820', '#3b2026']);
        x.fillStyle = '#4a2a1c'; x.fillRect(0, h * 0.86, w, h * 0.14);
        x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, h * 0.86, w, 4);
      });
      const inner = layer(w, h, dpr, (x) => {
        x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip();
        sky(x, w, h, ['#0d2547', '#1f4f80', '#6c9cc4']);
        x.fillStyle = '#f5f9ff'; x.beginPath(); x.ellipse(cx, cy + R * 0.75, R * 1.1, R * 0.45, 0, 0, 7); x.fill();
        pine(x, cx - R * 0.45, cy + R * 0.55, R * 0.7, '#1c4a37', '#ffffff');
        pine(x, cx + R * 0.5, cy + R * 0.5, R * 0.5, '#1c4a37', '#ffffff');
        // little house
        const hx = cx - R * 0.05, hy = cy + R * 0.45, hw = R * 0.42;
        x.fillStyle = '#b8473a'; x.fillRect(hx - hw / 2, hy - hw * 0.5, hw, hw * 0.55);
        x.fillStyle = '#fff'; x.beginPath(); x.moveTo(hx - hw * 0.62, hy - hw * 0.48); x.lineTo(hx, hy - hw * 0.95); x.lineTo(hx + hw * 0.62, hy - hw * 0.48); x.fill();
        x.fillStyle = '#ffd27a'; x.fillRect(hx - hw * 0.32, hy - hw * 0.35, hw * 0.2, hw * 0.18); x.fillRect(hx + hw * 0.12, hy - hw * 0.35, hw * 0.2, hw * 0.18);
        x.fillStyle = '#4a2a1c'; x.fillRect(hx - hw * 0.07, hy - hw * 0.25, hw * 0.14, hw * 0.3);
        SP.drawSnowman && SP.drawSnowman(x, cx + R * 0.15, cy + R * 0.62, R * 0.32, SP.DEFAULT_WARDROBE, 0);
        x.restore();
      });
      const glass = layer(w, h, dpr, (x) => {
        // base
        x.fillStyle = '#6b3a22'; x.beginPath();
        x.moveTo(cx - R * 0.8, cy + R * 0.85); x.lineTo(cx + R * 0.8, cy + R * 0.85); x.lineTo(cx + R * 1.0, h * 0.88); x.lineTo(cx - R * 1.0, h * 0.88); x.fill();
        x.fillStyle = '#e8b33d'; x.fillRect(cx - R * 0.86, cy + R * 0.98, R * 1.72, R * 0.08);
        // glass highlight
        const g = x.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R);
        g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(0.8, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(200,230,255,0.25)');
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
        x.strokeStyle = 'rgba(220,240,255,0.5)'; x.lineWidth = 2; x.stroke();
        x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 5; x.lineCap = 'round';
        x.beginPath(); x.arc(cx, cy, R * 0.85, Math.PI * 1.1, Math.PI * 1.35); x.stroke();
      });
      const flakes = [];
      for (let i = 0; i < (SP.reducedMotion ? 60 : 200); i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R * 0.95; flakes.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: 0, vy: 10 + r() * 20, r: 0.8 + r() * 2 }); }
      return { bg, inner, glass, bokeh, flakes, R, cx, cy, shake: 0, snow: mkSnow(snowCount(w, h, 0.25), w, h, r) };
    },
    shake(s) { for (const f of s.flakes) { f.vx = (Math.random() - 0.5) * 400; f.vy = -Math.random() * 400; } s.shake = 1; },
    draw(x, w, h, t, s) {
      const dt = dtOf(s, t);
      x.drawImage(s.bg, 0, 0, w, h);
      for (const b of s.bokeh) {
        const a = 0.12 + 0.08 * Math.sin(t * 0.8 + b.p);
        const g = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, `rgba(${b.c},${a})`); g.addColorStop(1, `rgba(${b.c},0)`);
        x.fillStyle = g; x.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      }
      x.drawImage(s.inner, 0, 0, w, h);
      x.save(); x.beginPath(); x.arc(s.cx, s.cy, s.R, 0, 7); x.clip();
      x.fillStyle = 'rgba(255,255,255,0.92)'; x.beginPath();
      const floor = s.cy + s.R * 0.7;
      for (const f of s.flakes) {
        f.vx *= 1 - 1.5 * dt; f.vy += (25 - f.vy) * dt * 0.8;
        f.x += (f.vx + Math.sin(t + f.r * 3) * 6) * dt; f.y += f.vy * dt;
        const dx = f.x - s.cx, dy = f.y - s.cy, d = Math.hypot(dx, dy);
        if (d > s.R * 0.97) { f.x = s.cx + (dx / d) * s.R * 0.96; f.y = s.cy + (dy / d) * s.R * 0.96; f.vx *= -0.3; }
        if (f.y > floor + Math.abs(dx) * 0.0 && s.shake <= 0.01 && Math.random() < 0.01) { const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * s.R * 0.8; f.x = s.cx + Math.cos(a) * rr; f.y = s.cy - s.R * 0.8 + Math.random() * s.R * 0.4; }
        x.moveTo(f.x + f.r, f.y); x.arc(f.x, f.y, f.r, 0, 7);
      }
      x.fill(); x.restore();
      s.shake = Math.max(0, s.shake - dt * 0.5);
      x.drawImage(s.glass, 0, 0, w, h);
      snow(x, s, w, h, t, dt, 3);
    }
  };

  SP.SCENES = SCENES;
  SP.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
})();
