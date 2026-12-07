// Particle effects: fireworks, confetti and sparkle bursts. Time-based, drawn on a 2D canvas.
(function () {
  const SP = (globalThis.SP = globalThis.SP || {});
  const FIRE_COLORS = [['#ff4d4d', '#ffb3b3'], ['#ffd23b', '#fff3b0'], ['#4dd96b', '#c8ffd4'],
    ['#4da3ff', '#cfe6ff'], ['#c86bff', '#f0d6ff'], ['#ff8c1a', '#ffd9b0'], ['#ffffff', '#dff3ff']];
  const CONFETTI = ['#e3253b', '#1f8a4c', '#ffd23b', '#2a6fdb', '#ff7eb6', '#ffffff'];

  class FX {
    constructor() { this.p = []; this.rockets = []; this.queue = []; this.t = 0; this.onBoom = null; }

    burst(x, y, o = {}) {
      const n = o.count || 60, cols = o.colors || FIRE_COLORS[Math.floor(Math.random() * FIRE_COLORS.length)];
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = (o.speed || 260) * (0.35 + Math.random() * 0.65);
        this.p.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: (o.life || 1.4) * (0.7 + Math.random() * 0.5),
          size: (o.size || 2.2) * (0.6 + Math.random() * 0.8), color: cols[i % cols.length],
          g: o.gravity == null ? 220 : o.gravity, drag: o.drag || 1.6, kind: o.kind || 'spark', rot: 0, vr: 0
        });
      }
      if (this.p.length > 2500) this.p.splice(0, this.p.length - 2500);
    }

    rocket(x, groundY, targetY) {
      this.rockets.push({ x, y: groundY, vy: -Math.sqrt(2 * 300 * (groundY - targetY)), ty: targetY, trail: 0 });
    }

    fireworks(w, h, n = 8, spread = 4) {
      for (let i = 0; i < n; i++) this.queue.push({ at: this.t + Math.random() * spread, w, h });
    }

    confetti(w, n = 180) {
      for (let i = 0; i < n; i++) {
        this.p.push({
          x: Math.random() * w, y: -20 - Math.random() * 300, vx: (Math.random() - 0.5) * 80, vy: 60 + Math.random() * 120,
          life: 0, max: 6 + Math.random() * 3, size: 4 + Math.random() * 5, color: CONFETTI[i % CONFETTI.length],
          g: 30, drag: 0.4, kind: 'confetti', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10
        });
      }
    }

    sparkle(x, y, n = 40) {
      this.burst(x, y, { count: n, colors: ['#ffffff', '#fff3b0', '#cfe6ff', '#ffd23b'], speed: 180, life: 1, gravity: 40, kind: 'star', size: 3 });
    }

    get active() { return this.p.length > 0 || this.rockets.length > 0 || this.queue.length > 0; }
    clear() { this.p = []; this.rockets = []; this.queue = []; }

    update(dt) {
      this.t += dt;
      for (let i = this.queue.length - 1; i >= 0; i--) {
        const q = this.queue[i];
        if (q.at <= this.t) {
          this.queue.splice(i, 1);
          this.rocket(q.w * (0.15 + Math.random() * 0.7), q.h, q.h * (0.12 + Math.random() * 0.35));
        }
      }
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        r.vy += 300 * dt; r.y += r.vy * dt;
        if ((r.trail += dt) > 0.02) {
          r.trail = 0;
          this.p.push({ x: r.x + (Math.random() - 0.5) * 2, y: r.y, vx: 0, vy: 20, life: 0, max: 0.4, size: 1.6, color: '#ffe9b0', g: 0, drag: 0, kind: 'spark', rot: 0, vr: 0 });
        }
        if (r.vy >= 0 || r.y <= r.ty) {
          this.rockets.splice(i, 1);
          this.burst(r.x, r.y, { count: 70 + Math.floor(Math.random() * 40) });
          if (this.onBoom) this.onBoom();
        }
      }
      const p = this.p;
      for (let i = p.length - 1; i >= 0; i--) {
        const q = p[i];
        q.life += dt;
        if (q.life >= q.max) { p[i] = p[p.length - 1]; p.pop(); continue; }
        const d = Math.max(0, 1 - q.drag * dt);
        q.vx *= d; q.vy = q.vy * d + q.g * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
      }
    }

    draw(ctx) {
      if (!this.p.length) return;
      ctx.save();
      for (const q of this.p) {
        const a = 1 - q.life / q.max;
        ctx.globalAlpha = q.kind === 'confetti' ? Math.min(1, a * 3) : a;
        ctx.fillStyle = q.color;
        if (q.kind === 'confetti') {
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
          ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2 * (0.4 + Math.abs(Math.sin(q.rot * 2))));
          ctx.restore();
        } else if (q.kind === 'star') {
          const s = q.size;
          ctx.fillRect(q.x - s, q.y - s * 0.2, s * 2, s * 0.4);
          ctx.fillRect(q.x - s * 0.2, q.y - s, s * 0.4, s * 2);
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2); ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }
      }
      ctx.restore();
    }
  }

  SP.FX = FX;
})();
