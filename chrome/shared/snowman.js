// Original snowman drawing on canvas. drawSnowman(ctx, x, baseY, h, wardrobe)
// h is the body height (base to top of head). Hats and buddies extend beyond it.
(function () {
  const SP = (globalThis.SP = globalThis.SP || {});

  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }

  function star(ctx, x, y, r, fill, points = 5, inner = 0.45) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / points, rr = i % 2 ? r * inner : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }

  function ball(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#f1f6fb'); g.addColorStop(1, '#cfdeec');
    circle(ctx, x, y, r, g, 'rgba(110,140,175,0.45)', Math.max(1, r * 0.03));
  }

  function line(ctx, pts, color, w) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  }

  function stripes(ctx, x, y, w, h, colors, band) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    for (let i = -h; i < w + h; i += band) {
      ctx.fillStyle = colors[Math.floor((i + h) / band) % colors.length];
      ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + band, y);
      ctx.lineTo(x + i + band - h, y + h); ctx.lineTo(x + i - h, y + h); ctx.fill();
    }
    ctx.restore();
  }

  const SCARF = {
    red: ['#d62839'], green: ['#1f8a4c'], blue: ['#2a6fdb'],
    candy: ['#e3253b', '#ffffff'], rainbow: ['#ff4d4d', '#ffb13b', '#ffe84d', '#4dd96b', '#4da3ff', '#a66bff']
  };

  function drawArms(ctx, x, my, r2, h, arms) {
    if (arms === 'none') return;
    const lw = Math.max(2, h * 0.018), brown = '#6b4426';
    const lx = x - r2 * 0.9, rx = x + r2 * 0.9;
    // left arm
    line(ctx, [lx, my, lx - r2 * 1.1, my - r2 * 0.7], brown, lw);
    line(ctx, [lx - r2 * 0.8, my - r2 * 0.5, lx - r2 * 0.95, my - r2 * 0.95], brown, lw * 0.7);
    if (arms === 'broom') {
      line(ctx, [rx, my, rx + r2 * 0.7, my - r2 * 0.2], brown, lw);
      line(ctx, [rx + r2 * 0.55, my + r2 * 1.4, rx + r2 * 0.75, my - r2 * 1.6], '#8a5a32', lw * 0.9);
      ctx.beginPath();
      const bx = rx + r2 * 0.52, by = my + r2 * 1.3;
      ctx.moveTo(bx - r2 * 0.25, by + r2 * 0.6); ctx.lineTo(bx + r2 * 0.35, by + r2 * 0.6);
      ctx.lineTo(bx + r2 * 0.08, by - r2 * 0.05); ctx.lineTo(bx - r2 * 0.02, by - r2 * 0.05);
      ctx.closePath(); ctx.fillStyle = '#d9a441'; ctx.fill();
      line(ctx, [bx - r2 * 0.05, by + r2 * 0.1, bx + r2 * 0.12, by + r2 * 0.1], '#a0312a', lw * 0.8);
    } else {
      line(ctx, [rx, my, rx + r2 * 1.1, my - r2 * 0.7], brown, lw);
      line(ctx, [rx + r2 * 0.8, my - r2 * 0.5, rx + r2 * 0.95, my - r2 * 0.95], brown, lw * 0.7);
    }
    if (arms === 'mittens') {
      for (const [mx, s] of [[lx - r2 * 1.1, -1], [rx + r2 * 1.1, 1]]) {
        circle(ctx, mx, my - r2 * 0.72, r2 * 0.2, '#d62839');
        circle(ctx, mx + s * r2 * 0.15, my - r2 * 0.85, r2 * 0.09, '#d62839');
        ctx.fillStyle = '#fff'; ctx.fillRect(mx - r2 * 0.18, my - r2 * 0.58, r2 * 0.36, r2 * 0.08);
      }
    }
  }

  function drawButtons(ctx, x, my, by, r1, r2, kind) {
    const pts = [[x, my - r2 * 0.35], [x, my + r2 * 0.05], [x, my + r2 * 0.45], [x, by - r1 * 0.3], [x, by + r1 * 0.15]];
    pts.forEach(([px, py], i) => {
      const r = (i < 3 ? r2 : r1) * 0.085;
      if (kind === 'gold') { circle(ctx, px, py, r, '#f5c542', '#a87b12', 1); circle(ctx, px - r * 0.3, py - r * 0.3, r * 0.3, '#fff6c9'); }
      else if (kind === 'candy') {
        circle(ctx, px, py, r, '#fff', '#e3253b', 1);
        ctx.save(); ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.clip();
        for (let k = 0; k < 3; k++) { ctx.fillStyle = '#e3253b'; ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, r, k * 2.09, k * 2.09 + 0.7); ctx.fill(); }
        ctx.restore();
      } else circle(ctx, px, py, r, '#2b2b33');
    });
  }

  function drawScarf(ctx, x, ny, r2, r3, kind, t) {
    if (kind === 'none') return;
    const cols = SCARF[kind] || SCARF.red, w = r3 * 2.3, hgt = r3 * 0.42;
    const sx = x - w / 2, sy = ny - hgt / 2;
    const fill = (px, py, pw, ph) => cols.length > 1 ? stripes(ctx, px, py, pw, ph, cols, Math.max(3, r3 * 0.25)) : (ctx.fillStyle = cols[0], ctx.fillRect(px, py, pw, ph));
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, ny, w / 2, hgt / 1.6, 0, 0, Math.PI * 2); ctx.clip();
    fill(sx, sy - hgt * 0.2, w, hgt * 1.4);
    ctx.restore();
    // tail
    const sway = Math.sin(t * 2) * r3 * 0.06;
    ctx.save();
    ctx.translate(x + r3 * 0.45, ny);
    ctx.rotate(0.12 + sway / r3);
    ctx.beginPath(); ctx.rect(0, 0, r3 * 0.42, r2 * 0.95); ctx.clip();
    fill(0, 0, r3 * 0.42, r2 * 0.95);
    ctx.restore();
  }

  function drawFace(ctx, x, hy, r3, face) {
    const e = r3 * 0.11, ex = r3 * 0.36, ey = hy - r3 * 0.2, dark = '#24242c';
    if (face === 'sleepy') {
      ctx.beginPath(); ctx.arc(x - ex, ey, e * 1.2, 0.1, Math.PI - 0.1);
      ctx.moveTo(x + ex + e * 1.2, ey); ctx.arc(x + ex, ey, e * 1.2, 0.1, Math.PI - 0.1);
      ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1.5, e * 0.5); ctx.stroke();
    } else if (face === 'wink') {
      circle(ctx, x - ex, ey, e, dark);
      line(ctx, [x + ex - e * 1.2, ey, x + ex + e * 1.2, ey], dark, Math.max(1.5, e * 0.5));
    } else {
      const s = face === 'surprised' ? 1.35 : 1;
      circle(ctx, x - ex, ey, e * s, dark); circle(ctx, x + ex, ey, e * s, dark);
      circle(ctx, x - ex - e * 0.3, ey - e * 0.3, e * 0.3, '#fff'); circle(ctx, x + ex - e * 0.3, ey - e * 0.3, e * 0.3, '#fff');
    }
    const my = hy + r3 * 0.42;
    if (face === 'surprised') circle(ctx, x, my, r3 * 0.12, null, dark, Math.max(1.5, e * 0.6));
    else if (face === 'grin') {
      ctx.beginPath(); ctx.arc(x, my - r3 * 0.12, r3 * 0.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.closePath();
      ctx.fillStyle = dark; ctx.fill();
      ctx.beginPath(); ctx.arc(x, my - r3 * 0.12, r3 * 0.4, 0.3 * Math.PI, 0.7 * Math.PI); ctx.lineTo(x, my - r3 * 0.02);
      ctx.fillStyle = '#e8566a'; ctx.fill();
    } else {
      const n = face === 'sleepy' ? 3 : 5, span = face === 'sleepy' ? 0.5 : 0.8;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (0.5 - span / 2 + (span * i) / (n - 1));
        circle(ctx, x + Math.cos(a) * r3 * 0.45, my - r3 * 0.3 + Math.sin(a) * r3 * 0.45, e * 0.7, dark);
      }
    }
  }

  function drawNose(ctx, x, hy, r3, nose) {
    const ny = hy + r3 * 0.08;
    if (nose === 'carrot') {
      ctx.beginPath(); ctx.moveTo(x - r3 * 0.05, ny - r3 * 0.11); ctx.lineTo(x + r3 * 0.75, ny + r3 * 0.06);
      ctx.lineTo(x - r3 * 0.05, ny + r3 * 0.11); ctx.closePath(); ctx.fillStyle = '#f2802a'; ctx.fill();
      line(ctx, [x + r3 * 0.2, ny - r3 * 0.05, x + r3 * 0.24, ny + r3 * 0.03], '#c05f15', 1);
    } else if (nose === 'button') circle(ctx, x, ny, r3 * 0.1, '#2b2b33');
    else if (nose === 'cherry') { circle(ctx, x, ny, r3 * 0.14, '#d1132f'); circle(ctx, x - r3 * 0.05, ny - r3 * 0.05, r3 * 0.04, '#ffb3be'); }
    else star(ctx, x, ny, r3 * 0.18, '#ffd23b');
  }

  function drawGlasses(ctx, x, hy, r3, g) {
    if (g === 'none') return;
    const ex = r3 * 0.36, ey = hy - r3 * 0.2, rr = r3 * 0.24, lw = Math.max(1.5, r3 * 0.05);
    if (g === 'round') {
      circle(ctx, x - ex, ey, rr, 'rgba(200,230,255,0.25)', '#3a3030', lw);
      circle(ctx, x + ex, ey, rr, 'rgba(200,230,255,0.25)', '#3a3030', lw);
      line(ctx, [x - ex + rr, ey, x + ex - rr, ey], '#3a3030', lw);
    } else if (g === 'shades') {
      ctx.fillStyle = '#16161c';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * ex, ey + rr * 0.1, rr * 1.15, rr * 0.8, 0, 0, Math.PI * 2); ctx.fill(); }
      line(ctx, [x - ex, ey - rr * 0.4, x + ex, ey - rr * 0.4], '#16161c', lw);
      circle(ctx, x - ex - rr * 0.4, ey - rr * 0.15, rr * 0.18, 'rgba(255,255,255,0.6)');
    } else {
      star(ctx, x - ex, ey, rr * 1.5, '#ff4fa3'); star(ctx, x + ex, ey, rr * 1.5, '#ff4fa3');
      star(ctx, x - ex, ey, rr * 0.8, 'rgba(255,240,250,0.6)'); star(ctx, x + ex, ey, rr * 0.8, 'rgba(255,240,250,0.6)');
      line(ctx, [x - ex + rr, ey, x + ex - rr, ey], '#ff4fa3', lw);
    }
  }

  function drawHat(ctx, x, top, r3, hat) {
    const w = r3 * 2;
    if (hat === 'top') {
      ctx.fillStyle = '#1d1d24';
      ctx.fillRect(x - w * 0.6, top - r3 * 0.12, w * 1.2, r3 * 0.2);
      ctx.fillRect(x - w * 0.38, top - r3 * 1.15, w * 0.76, r3 * 1.06);
      ctx.fillStyle = '#c4243a'; ctx.fillRect(x - w * 0.38, top - r3 * 0.38, w * 0.76, r3 * 0.22);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x - w * 0.3, top - r3 * 1.1, w * 0.1, r3 * 0.95);
    } else if (hat === 'beanie') {
      ctx.beginPath(); ctx.ellipse(x, top + r3 * 0.12, r3 * 0.95, r3 * 0.85, 0, Math.PI, 0); ctx.fillStyle = '#2a6fdb'; ctx.fill();
      stripes(ctx, x - r3 * 0.98, top - r3 * 0.05, r3 * 1.96, r3 * 0.28, ['#ffffff', '#d8e6ff'], r3 * 0.2);
      circle(ctx, x, top - r3 * 0.78, r3 * 0.24, '#ffffff');
    } else if (hat === 'santa') {
      ctx.beginPath(); ctx.moveTo(x - r3 * 0.95, top + r3 * 0.05);
      ctx.quadraticCurveTo(x - r3 * 0.2, top - r3 * 1.6, x + r3 * 1.1, top - r3 * 0.6);
      ctx.quadraticCurveTo(x + r3 * 0.5, top - r3 * 0.7, x + r3 * 0.95, top + r3 * 0.05);
      ctx.closePath(); ctx.fillStyle = '#d42a35'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, top + r3 * 0.02, r3 * 1.05, r3 * 0.24, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      circle(ctx, x + r3 * 1.12, top - r3 * 0.58, r3 * 0.22, '#fff');
    } else if (hat === 'crown') {
      ctx.beginPath(); ctx.moveTo(x - r3 * 0.7, top + r3 * 0.05);
      const pts = [-0.7, -0.75, -0.35, -0.35, 0, -0.9, 0.35, -0.35, 0.7, -0.75];
      for (let i = 0; i < pts.length; i += 2) ctx.lineTo(x + pts[i] * r3, top + pts[i + 1] * r3);
      ctx.lineTo(x + r3 * 0.7, top + r3 * 0.05); ctx.closePath();
      ctx.fillStyle = '#f5c542'; ctx.fill(); ctx.strokeStyle = '#b38412'; ctx.lineWidth = 1.5; ctx.stroke();
      circle(ctx, x, top - r3 * 0.2, r3 * 0.1, '#d1132f'); circle(ctx, x - r3 * 0.4, top - r3 * 0.12, r3 * 0.07, '#2a6fdb'); circle(ctx, x + r3 * 0.4, top - r3 * 0.12, r3 * 0.07, '#1f8a4c');
    } else if (hat === 'earmuffs') {
      ctx.beginPath(); ctx.arc(x, top + r3 * 0.75, r3 * 0.98, Math.PI * 1.08, Math.PI * 1.92);
      ctx.strokeStyle = '#6a3fb5'; ctx.lineWidth = Math.max(2, r3 * 0.12); ctx.stroke();
      for (const s of [-1, 1]) {
        circle(ctx, x + s * r3 * 0.95, top + r3 * 0.85, r3 * 0.3, '#ff7eb6');
        circle(ctx, x + s * r3 * 0.9, top + r3 * 0.78, r3 * 0.12, 'rgba(255,255,255,0.6)');
      }
    } else if (hat === 'antlers') {
      ctx.beginPath(); ctx.arc(x, top + r3 * 0.8, r3 * 0.95, Math.PI * 1.15, Math.PI * 1.85);
      ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = Math.max(2, r3 * 0.08); ctx.stroke();
      const brown = '#8b5a2b', lw = Math.max(2, r3 * 0.1);
      for (const s of [-1, 1]) {
        const bx = x + s * r3 * 0.55, by = top + r3 * 0.05;
        line(ctx, [bx, by, bx + s * r3 * 0.35, by - r3 * 0.8, bx + s * r3 * 0.6, by - r3 * 1.15], brown, lw);
        line(ctx, [bx + s * r3 * 0.25, by - r3 * 0.55, bx - s * r3 * 0.05, by - r3 * 0.95], brown, lw * 0.8);
        line(ctx, [bx + s * r3 * 0.4, by - r3 * 0.85, bx + s * r3 * 0.8, by - r3 * 0.8], brown, lw * 0.8);
      }
    } else if (hat === 'elf') {
      ctx.beginPath(); ctx.moveTo(x - r3 * 0.85, top + r3 * 0.05);
      ctx.quadraticCurveTo(x - r3 * 0.1, top - r3 * 1.2, x - r3 * 0.9, top - r3 * 1.6);
      ctx.quadraticCurveTo(x + r3 * 0.5, top - r3 * 1.1, x + r3 * 0.85, top + r3 * 0.05);
      ctx.closePath(); ctx.fillStyle = '#1f8a4c'; ctx.fill();
      stripes(ctx, x - r3 * 0.9, top - r3 * 0.12, r3 * 1.8, r3 * 0.24, ['#e3253b', '#ffffff'], r3 * 0.2);
      circle(ctx, x - r3 * 0.9, top - r3 * 1.6, r3 * 0.16, '#ffd23b', '#b38412', 1);
    }
  }

  function drawBuddy(ctx, x, baseY, h, kind, t) {
    if (kind === 'none') return;
    const s = h * 0.3, bob = Math.sin(t * 3) * s * 0.03, y = baseY + bob;
    if (kind === 'penguin') {
      ctx.beginPath(); ctx.ellipse(x, y - s * 0.45, s * 0.3, s * 0.45, 0, 0, Math.PI * 2); ctx.fillStyle = '#1e2430'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + s * 0.03, y - s * 0.38, s * 0.2, s * 0.34, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      circle(ctx, x - s * 0.02, y - s * 0.7, s * 0.04, '#fff'); circle(ctx, x - s * 0.01, y - s * 0.7, s * 0.02, '#111');
      ctx.beginPath(); ctx.moveTo(x - s * 0.12, y - s * 0.62); ctx.lineTo(x - s * 0.28, y - s * 0.6); ctx.lineTo(x - s * 0.12, y - s * 0.56); ctx.fillStyle = '#f2a02a'; ctx.fill();
      ctx.fillStyle = '#f2a02a'; ctx.fillRect(x - s * 0.18, y - s * 0.03, s * 0.14, s * 0.05); ctx.fillRect(x + s * 0.04, y - s * 0.03, s * 0.14, s * 0.05);
      ctx.fillStyle = '#d62839'; ctx.fillRect(x - s * 0.26, y - s * 0.56, s * 0.52, s * 0.07);
    } else if (kind === 'robin') {
      const by = y - s * 0.3;
      ctx.beginPath(); ctx.ellipse(x, by, s * 0.25, s * 0.2, 0, 0, Math.PI * 2); ctx.fillStyle = '#7a5235'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(x - s * 0.06, by + s * 0.04, s * 0.15, s * 0.13, 0, 0, Math.PI * 2); ctx.fillStyle = '#e8572a'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + s * 0.2, by - s * 0.05); ctx.lineTo(x + s * 0.42, by - s * 0.15); ctx.lineTo(x + s * 0.24, by + s * 0.06); ctx.fillStyle = '#5c3b24'; ctx.fill();
      circle(ctx, x - s * 0.13, by - s * 0.08, s * 0.03, '#111');
      ctx.beginPath(); ctx.moveTo(x - s * 0.25, by - s * 0.06); ctx.lineTo(x - s * 0.34, by - s * 0.03); ctx.lineTo(x - s * 0.25, by); ctx.fillStyle = '#f2b02a'; ctx.fill();
      line(ctx, [x - s * 0.04, by + s * 0.18, x - s * 0.06, y], '#5c3b24', 1.5); line(ctx, [x + s * 0.06, by + s * 0.18, x + s * 0.06, y], '#5c3b24', 1.5);
    } else if (kind === 'bunny') {
      ctx.fillStyle = '#f4f1f6';
      ctx.beginPath(); ctx.ellipse(x, y - s * 0.25, s * 0.28, s * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x - s * 0.18, y - s * 0.55, s * 0.16, s * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      for (const dx of [-0.26, -0.12]) {
        ctx.beginPath(); ctx.ellipse(x + dx * s, y - s * 0.82, s * 0.05, s * 0.18, dx * 0.6, 0, Math.PI * 2); ctx.fillStyle = '#f4f1f6'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(x + dx * s, y - s * 0.82, s * 0.025, s * 0.12, dx * 0.6, 0, Math.PI * 2); ctx.fillStyle = '#ffb6c8'; ctx.fill();
      }
      circle(ctx, x - s * 0.24, y - s * 0.57, s * 0.025, '#222'); circle(ctx, x - s * 0.33, y - s * 0.52, s * 0.025, '#ff8fab');
      circle(ctx, x + s * 0.27, y - s * 0.28, s * 0.07, '#fff');
    } else if (kind === 'reindeer') {
      const body = '#9a6a3f';
      ctx.beginPath(); ctx.ellipse(x, y - s * 0.4, s * 0.32, s * 0.18, 0, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill();
      for (const dx of [-0.2, -0.08, 0.1, 0.22]) line(ctx, [x + dx * s, y - s * 0.3, x + dx * s, y], '#6e4a2a', Math.max(2, s * 0.05));
      line(ctx, [x - s * 0.25, y - s * 0.48, x - s * 0.35, y - s * 0.7], body, Math.max(3, s * 0.1));
      ctx.beginPath(); ctx.ellipse(x - s * 0.42, y - s * 0.74, s * 0.13, s * 0.09, -0.3, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill();
      circle(ctx, x - s * 0.53, y - s * 0.72, s * 0.04, '#2b1d14');
      circle(ctx, x - s * 0.4, y - s * 0.78, s * 0.025, '#111');
      line(ctx, [x - s * 0.38, y - s * 0.82, x - s * 0.32, y - s * 1.02, x - s * 0.22, y - s * 1.06], '#5c3b24', Math.max(1.5, s * 0.03));
      line(ctx, [x - s * 0.34, y - s * 0.95, x - s * 0.42, y - s * 1.04], '#5c3b24', Math.max(1.5, s * 0.03));
      circle(ctx, x + s * 0.3, y - s * 0.45, s * 0.06, '#f4efe6');
    }
  }

  SP.drawSnowman = function (ctx, x, baseY, h, w, t = 0) {
    w = Object.assign({}, SP.DEFAULT_WARDROBE, w);
    const r1 = h * 0.22, r2 = h * 0.16, r3 = h * 0.12;
    const by = baseY - r1, my = by - r1 - r2 * 0.65, hy = my - r2 - r3 * 0.7;
    ctx.save();
    // soft shadow
    ctx.beginPath(); ctx.ellipse(x, baseY, r1 * 1.15, r1 * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(60,90,130,0.18)'; ctx.fill();
    drawArms(ctx, x, my - r2 * 0.1, r2, h, w.arms);
    ball(ctx, x, by, r1); ball(ctx, x, my, r2);
    drawButtons(ctx, x, my, by, r1, r2, w.buttons);
    ball(ctx, x, hy, r3);
    drawScarf(ctx, x, hy + r3 * 0.88, r2, r3, w.scarf, t);
    drawFace(ctx, x, hy, r3, w.face);
    drawNose(ctx, x, hy, r3, w.nose);
    drawGlasses(ctx, x, hy, r3, w.glasses);
    drawHat(ctx, x, hy - r3 * 0.78, r3, w.hat);
    drawBuddy(ctx, x + r1 * 1.75, baseY, h, w.buddy, t);
    ctx.restore();
  };

  // Snowman is about h wide (with buddy ~1.3h) and up to 1.45h tall with a hat.
  SP.snowmanSprite = function (h, w, dpr = 1) {
    const cw = Math.ceil(h * 1.5), ch = Math.ceil(h * 1.55);
    const c = document.createElement('canvas');
    c.width = Math.ceil(cw * dpr); c.height = Math.ceil(ch * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    SP.drawSnowman(x, cw * 0.4, ch - 2, h, w, 0);
    return { canvas: c, w: cw, h: ch, ax: cw * 0.4, ay: ch - 2 };
  };
})();
