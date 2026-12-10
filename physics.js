/* Psi Phi Studio · physics: the Standard Model chart, gravity (n-body), collisions, a gas in a box, a 2D fluid,
   spacetime diagrams (Minkowski, and curved spacetime as a stretched sheet), empty grids, and vector fields
   with field lines. Every simulation is worked out step by step from t = 0, so scrubbing, looping and exporting
   always show the same thing. The stage's y axis points down; 1 unit is 1/8 of the picture's height. */
(function () {
  'use strict';
  const A = window.Animath; if (!A || !A.TYPES) return;
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const col = c => A.color(c) || c || '#FFFFFF';
  const CF = (cf, c) => cf ? cf(col(c)) : col(c);
  function seeded(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  const gauss = r => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  const P = (pts, closed, stroke, sw, fill, fo) => ({ k: 'p', pts, closed: !!closed, stroke: stroke ? col(stroke) : null, sw: (sw == null ? 4 : sw) * 0.0075, fill: fill ? col(fill) : null, fo: fill ? (fo == null ? 1 : fo) : 0 });
  // text drawn straight onto the stage, size in stage units
  function txt(ctx, s, x, y, size, c, align, weight, font) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 40, size / 40);
    ctx.font = (weight || 500) + ' 40px ' + (font || '"IBM Plex Sans", system-ui, sans-serif'); ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c; ctx.fillText(s, 0, 0); ctx.restore();
  }
  function arrow(ctx, x0, y0, x1, y1, c, w, head) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 1e-4) return;
    const hd = Math.min(head || 0.14, L * 0.45), ux = dx / L, uy = dy / L;
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * hd * 0.8, y1 - uy * hd * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * hd - uy * hd * 0.5, y1 - uy * hd + ux * hd * 0.5); ctx.lineTo(x1 - ux * hd + uy * hd * 0.5, y1 - uy * hd - ux * hd * 0.5); ctx.closePath(); ctx.fill();
  }
  const heat = u => { u = clamp(u, 0, 1); const s = [[40, 90, 220], [60, 200, 230], [120, 220, 120], [250, 210, 60], [240, 80, 60]], f = u * 4, i = Math.min(3, Math.floor(f)), k = f - i, a = s[i], b = s[i + 1]; return 'rgb(' + a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',') + ')'; };

  /* ---------- a run of a simulation: stepped from the start, with snapshots so any moment can be reached quickly ---------- */
  const RUNS = new Map();
  function run(key, make) {
    let R = RUNS.get(key); if (R) return R;
    const m = make(), every = m.every || 1;
    R = { snaps: [m.clone(m.init)], cur: m.clone(m.init), k: 0, at(k) {
      k = Math.max(0, Math.floor(k));
      if (k < this.k) { const s = Math.min(Math.floor(k / every), this.snaps.length - 1); this.cur = m.clone(this.snaps[s]); this.k = s * every; }
      while (this.k < k) { m.step(this.cur, this.k); this.k++; if (this.k % every === 0 && this.k / every === this.snaps.length) this.snaps.push(m.clone(this.cur)); }
      return this.cur;
    } };
    RUNS.set(key, R); if (RUNS.size > 16) RUNS.delete(RUNS.keys().next().value);
    return R;
  }
  const cloneArrays = s => { const o = {}; for (const k in s) o[k] = s[k] && s[k].slice ? s[k].slice() : s[k]; return o; };

  /* ================= the Standard Model of particle physics ================= */
  const SM = [
    // [symbol, name, mass, charge, spin, group, column, row]
    ['u', 'up', '2.2 MeV', '+2/3', '1/2', 'q', 0, 0], ['c', 'charm', '1.27 GeV', '+2/3', '1/2', 'q', 1, 0], ['t', 'top', '172.7 GeV', '+2/3', '1/2', 'q', 2, 0],
    ['d', 'down', '4.7 MeV', '−1/3', '1/2', 'q', 0, 1], ['s', 'strange', '93 MeV', '−1/3', '1/2', 'q', 1, 1], ['b', 'bottom', '4.18 GeV', '−1/3', '1/2', 'q', 2, 1],
    ['e', 'electron', '0.511 MeV', '−1', '1/2', 'l', 0, 2], ['μ', 'muon', '105.7 MeV', '−1', '1/2', 'l', 1, 2], ['τ', 'tau', '1.777 GeV', '−1', '1/2', 'l', 2, 2],
    ['νₑ', 'electron neutrino', '< 0.8 eV', '0', '1/2', 'l', 0, 3], ['ν_μ', 'muon neutrino', '< 0.17 MeV', '0', '1/2', 'l', 1, 3], ['ν_τ', 'tau neutrino', '< 18.2 MeV', '0', '1/2', 'l', 2, 3],
    ['g', 'gluon', '0', '0', '1', 'g', 3, 0], ['γ', 'photon', '0', '0', '1', 'g', 3, 1], ['Z', 'Z boson', '91.19 GeV', '0', '1', 'g', 3, 2], ['W', 'W boson', '80.37 GeV', '±1', '1', 'g', 3, 3],
    ['H', 'Higgs boson', '125.1 GeV', '0', '0', 'h', 4, 0]
  ];
  const SMCOL = { q: '#9A72AC', l: '#83C167', g: '#FC6255', h: '#F7C948' };
  A.TYPES.smodel = {
    label: 'Standard Model', icon: '⚛',
    defaults: { card: 1.15, labels: true, details: true, legend: true, highlight: 'none' },
    fields: [['card', 'Card size', 'num', 0.05], ['details', 'Mass, charge and spin', 'bool'], ['labels', 'Group labels', 'bool'], ['legend', 'Generations', 'bool'],
      ['highlight', 'Highlight', 'select', [['none', 'Nothing'], ['q', 'Quarks'], ['l', 'Leptons'], ['g', 'Gauge bosons'], ['h', 'Higgs'], ['1', 'Generation I'], ['2', 'Generation II'], ['3', 'Generation III']]]],
    build: p => {
      const S = Math.max(0.4, p.card), gap = S * 0.1, W = 5 * S + 4 * gap + S * 0.25, H = 4 * S + 3 * gap, x0 = -W / 2, y0 = -H / 2 + (p.legend ? S * 0.25 : 0);
      return [{ k: 'dyn', bb: [x0 - (p.labels ? S * 0.5 : 0), y0 - (p.legend ? S * 0.45 : 0), W / 2, y0 + H + (p.labels ? S * 0.35 : 0)], draw: (ctx, lt, pi, cf) => {
        const fade = clamp(pi, 0, 1);
        for (let i = 0; i < SM.length; i++) {
          const [sym, name, mass, ch, spin, grp, c, r] = SM[i];
          const a = clamp(pi * SM.length - i, 0, 1); if (a <= 0) continue;
          const hl = p.highlight === 'none' || p.highlight === grp || (p.highlight === String(c + 1) && c < 3);
          const x = x0 + c * (S + gap) + (c >= 3 ? S * 0.25 : 0), y = y0 + r * (S + gap), cc = CF(cf, SMCOL[grp]);
          ctx.save(); ctx.globalAlpha *= a * (hl ? 1 : 0.25);
          ctx.fillStyle = cc; ctx.globalAlpha *= 0.18; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, S, S, S * 0.12) : ctx.rect(x, y, S, S); ctx.fill(); ctx.globalAlpha /= 0.18;
          ctx.strokeStyle = cc; ctx.lineWidth = S * 0.025; ctx.stroke();
          const ink = CF(cf, 'WHITE');
          txt(ctx, sym.replace('_μ', 'μ').replace('_τ', 'τ'), x + S / 2, y + S * 0.46, S * 0.38, ink, 'center', 600, '"LM","Times New Roman",serif');
          txt(ctx, name, x + S / 2, y + S * 0.84, S * (name.length > 12 ? 0.085 : 0.11), ink, 'center', 500);
          if (p.details) { txt(ctx, mass, x + S * 0.07, y + S * 0.12, S * 0.095, cc, 'left', 600); txt(ctx, ch, x + S * 0.07, y + S * 0.25, S * 0.095, ink, 'left'); txt(ctx, spin, x + S * 0.07, y + S * 0.37, S * 0.095, ink, 'left'); }
          ctx.restore();
        }
        ctx.save(); ctx.globalAlpha *= fade;
        if (p.legend) ['I', 'II', 'III'].forEach((g, c) => txt(ctx, 'Generation ' + g, x0 + c * (S + gap) + S / 2, y0 - S * 0.22, S * 0.12, CF(cf, 'GREY'), 'center', 600));
        if (p.labels) {
          const side = (t, r0, r1, c) => { ctx.save(); ctx.translate(x0 - S * 0.2, y0 + (r0 + r1 + 1) / 2 * (S + gap) - gap / 2); ctx.rotate(-Math.PI / 2); txt(ctx, t, 0, 0, S * 0.13, CF(cf, c), 'center', 700); ctx.restore(); };
          side('QUARKS', 0, 1, SMCOL.q); side('LEPTONS', 2, 3, SMCOL.l);
          txt(ctx, 'GAUGE BOSONS', x0 + 3 * (S + gap) + S * 0.75, y0 + H + S * 0.2, S * 0.12, CF(cf, SMCOL.g), 'center', 700);
          txt(ctx, 'SCALAR BOSON', x0 + 4 * (S + gap) + S * 0.75, y0 + S + S * 0.2, S * 0.12, CF(cf, SMCOL.h), 'center', 700);
          txt(ctx, 'mass · charge · spin', x0 + 4 * (S + gap) + S * 0.75, y0 + H - S * 0.1, S * 0.1, CF(cf, 'GREY'), 'center');
        }
        ctx.restore();
      } }];
    }
  };

  /* ================= gravity: bodies pulling on each other ================= */
  const NB_PRESETS = {
    orbit: () => [{ m: 40, x: 0, y: 0, vx: 0, vy: 0, c: '#F7C948', name: 'Star' }, { m: 0.4, x: 2.4, y: 0, vx: 0, vy: -Math.sqrt(40 / 2.4), c: '#58C4DD', name: 'Planet' }],
    ellipse: () => [{ m: 40, x: -1, y: 0, vx: 0, vy: 0, c: '#F7C948', name: 'Star' }, { m: 0.4, x: 2.6, y: 0, vx: 0, vy: -Math.sqrt(40 / 3.6) * 0.62, c: '#58C4DD', name: 'Comet' }],
    moon: () => [{ m: 60, x: 0, y: 0, vx: 0, vy: 0, c: '#F7C948', name: 'Sun' }, { m: 2, x: 2.8, y: 0, vx: 0, vy: -Math.sqrt(60 / 2.8), c: '#58C4DD', name: 'Earth' }, { m: 0.02, x: 3.15, y: 0, vx: 0, vy: -Math.sqrt(60 / 2.8) - Math.sqrt(2 / 0.35), c: '#CCCCCC', name: 'Moon' }],
    solar: () => { const out = [{ m: 80, x: 0, y: 0, vx: 0, vy: 0, c: '#F7C948', name: 'Sun' }]; [[1, '#B0B0B0'], [1.6, '#F0AC5F'], [2.3, '#58C4DD'], [3.3, '#FC6255']].forEach(([r, c], i) => out.push({ m: 0.05, x: r, y: 0, vx: 0, vy: -Math.sqrt(80 / r), c, name: ['Mercury', 'Venus', 'Earth', 'Mars'][i] })); return out; },
    binary: () => { const v = Math.sqrt(30 / 4 / 1.2) ; return [{ m: 30, x: -0.6, y: 0, vx: 0, vy: v * 0.71, c: '#F7C948', name: 'Star A' }, { m: 30, x: 0.6, y: 0, vx: 0, vy: -v * 0.71, c: '#FF862F', name: 'Star B' }, { m: 0.05, x: 3.2, y: 0, vx: 0, vy: -Math.sqrt(60 / 3.2), c: '#58C4DD', name: 'Planet' }]; },
    figure8: () => { const s = 1.9, k = 1 / Math.sqrt(s), m = 1 * 1; const v3 = [-0.93240737, -0.86473146]; return [
      { m: 1, x: 0.97000436 * s, y: -0.24308753 * s, vx: -v3[0] / 2 * k, vy: -v3[1] / 2 * k, c: '#58C4DD', name: 'A' }, { m: 1, x: -0.97000436 * s, y: 0.24308753 * s, vx: -v3[0] / 2 * k, vy: -v3[1] / 2 * k, c: '#FC6255', name: 'B' }, { m: m, x: 0, y: 0, vx: v3[0] * k, vy: v3[1] * k, c: '#83C167', name: 'C' }]; },
    slingshot: () => [{ m: 50, x: 0, y: 0, vx: 0, vy: 0, c: '#F0AC5F', name: 'Planet' }, { m: 0.01, x: -6, y: -1.2, vx: 4.2, vy: 0, c: '#FFFFFF', name: 'Probe' }],
    chaos: () => [{ m: 12, x: -1.5, y: 0.5, vx: 0.3, vy: 1.2, c: '#58C4DD', name: 'A' }, { m: 12, x: 1.6, y: 0.4, vx: -0.4, vy: -1.1, c: '#FC6255', name: 'B' }, { m: 12, x: 0, y: -1.6, vx: 0.2, vy: 0.1, c: '#83C167', name: 'C' }]
  };
  const NBDT = 1 / 60;
  function nbodyRun(p) {
    return run('nb|' + [p.preset, p.G].join('|'), () => {
      const B = (NB_PRESETS[p.preset] || NB_PRESETS.orbit)(), n = B.length, G = p.G || 1;
      const init = { x: Float64Array.from(B.map(b => b.x)), y: Float64Array.from(B.map(b => b.y)), vx: Float64Array.from(B.map(b => b.vx)), vy: Float64Array.from(B.map(b => b.vy)) };
      // with G scaled, keep the same orbits by scaling speeds
      if (G !== 1) for (let i = 0; i < n; i++) { init.vx[i] *= Math.sqrt(G); init.vy[i] *= Math.sqrt(G); }
      const m = B.map(b => b.m), eps2 = 0.01, acc = (s, ax, ay) => { ax.fill(0); ay.fill(0); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const dx = s.x[j] - s.x[i], dy = s.y[j] - s.y[i], r2 = dx * dx + dy * dy + eps2, f = G / (r2 * Math.sqrt(r2)); ax[i] += f * m[j] * dx; ay[i] += f * m[j] * dy; ax[j] -= f * m[i] * dx; ay[j] -= f * m[i] * dy; } };
      const ax = new Float64Array(n), ay = new Float64Array(n);
      return { init, every: 1, clone: cloneArrays, bodies: B, step(s) {
        const sub = 8, h = NBDT / sub;
        for (let k = 0; k < sub; k++) {
          acc(s, ax, ay); for (let i = 0; i < n; i++) { s.vx[i] += ax[i] * h / 2; s.vy[i] += ay[i] * h / 2; s.x[i] += s.vx[i] * h; s.y[i] += s.vy[i] * h; }
          acc(s, ax, ay); for (let i = 0; i < n; i++) { s.vx[i] += ax[i] * h / 2; s.vy[i] += ay[i] * h / 2; }
        }
      } };
    });
  }
  A.TYPES.nbody = {
    label: 'Gravity', icon: '☉',
    defaults: { preset: 'orbit', speed: 1, trail: 3, G: 1, velocity: false, force: false, names: true, zoom: 1, grid: false },
    fields: [['preset', 'System', 'select', [['orbit', 'A planet in orbit'], ['ellipse', 'An elliptical orbit (Kepler)'], ['moon', 'Sun, Earth and Moon'], ['solar', 'Inner solar system'], ['binary', 'Binary stars and a planet'], ['figure8', 'Three bodies: figure of eight'], ['chaos', 'Three bodies: chaos'], ['slingshot', 'Gravity assist (slingshot)']]],
      ['speed', 'Speed (×)', 'num', 0.1], ['trail', 'Trail length (s)', 'num', 0.5], ['zoom', 'Zoom', 'num', 0.1], ['velocity', 'Velocity arrows', 'bool'], ['force', 'Force arrows', 'bool'], ['names', 'Names', 'bool'], ['grid', 'Grid behind', 'bool']],
    build: p => {
      const R0 = 3.8 / Math.max(0.2, p.zoom);
      return [{ k: 'dyn', bb: [-R0 * 1.4, -R0, R0 * 1.4, R0], draw: (ctx, lt, pi, cf) => {
        const Rn = nbodyRun(p), B = (NB_PRESETS[p.preset] || NB_PRESETS.orbit)(), z = Math.max(0.2, p.zoom), t = Math.max(0, lt) * (p.speed || 1), K = Math.floor(t / NBDT);
        ctx.save(); ctx.globalAlpha *= clamp(pi, 0, 1); ctx.scale(z, z);
        if (p.grid) { ctx.strokeStyle = CF(cf, '#2A2F3A'); ctx.lineWidth = 0.01 / z; for (let g = -8; g <= 8; g++) { ctx.beginPath(); ctx.moveTo(g * 0.5, -4); ctx.lineTo(g * 0.5, 4); ctx.moveTo(-6, g * 0.5); ctx.lineTo(6, g * 0.5); ctx.stroke(); } }
        // trails: where each body was, fading out
        const steps = Math.min(K, Math.round((p.trail || 0) / NBDT)), stride = Math.max(1, Math.round(steps / 160));
        if (steps > 1) for (let i = 0; i < B.length; i++) {
          const pts = []; for (let k = K - steps; k <= K; k += stride) { const s = Rn.at(k); pts.push([s.x[i], s.y[i]]); }
          ctx.strokeStyle = CF(cf, B[i].c); ctx.lineWidth = 0.025 / z;
          for (let j = 1; j < pts.length; j++) { ctx.globalAlpha = clamp(pi, 0, 1) * (j / pts.length) * 0.8; ctx.beginPath(); ctx.moveTo(pts[j - 1][0], pts[j - 1][1]); ctx.lineTo(pts[j][0], pts[j][1]); ctx.stroke(); }
          ctx.globalAlpha = clamp(pi, 0, 1);
        }
        const s = Rn.at(K);
        for (let i = 0; i < B.length; i++) {
          const r = clamp(0.06 + Math.cbrt(B[i].m) * 0.045, 0.06, 0.32) / Math.sqrt(z), c = CF(cf, B[i].c);
          if (B[i].m > 10) { const g = ctx.createRadialGradient(s.x[i], s.y[i], r * 0.3, s.x[i], s.y[i], r * 2.4); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.globalAlpha *= 0.35; ctx.beginPath(); ctx.arc(s.x[i], s.y[i], r * 2.4, 0, TAU); ctx.fill(); ctx.globalAlpha /= 0.35; }
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(s.x[i], s.y[i], r, 0, TAU); ctx.fill();
          if (p.velocity) arrow(ctx, s.x[i], s.y[i], s.x[i] + s.vx[i] * 0.25, s.y[i] + s.vy[i] * 0.25, CF(cf, 'GREEN'), 0.025 / z, 0.12 / z);
          if (p.force) { let fx = 0, fy = 0; for (let j = 0; j < B.length; j++) if (j !== i) { const dx = s.x[j] - s.x[i], dy = s.y[j] - s.y[i], r2 = dx * dx + dy * dy + 0.01, f = (p.G || 1) * B[j].m / (r2 * Math.sqrt(r2)); fx += f * dx; fy += f * dy; } const L = Math.hypot(fx, fy) || 1, sc = Math.min(1, 0.15 * Math.log1p(L)) / L; arrow(ctx, s.x[i], s.y[i], s.x[i] + fx * sc * 4, s.y[i] + fy * sc * 4, CF(cf, 'RED'), 0.025 / z, 0.12 / z); }
          if (p.names) txt(ctx, B[i].name, s.x[i], s.y[i] - r - 0.16 / z, 0.18 / z, CF(cf, 'WHITE'), 'center', 500);
        }
        ctx.restore();
      } }];
    }
  };

  /* ================= collisions: carts on a track, Newton's cradle, billiards, a box of balls ================= */
  const CDT = 1 / 120;
  function collideSetup(p) {
    const e = clamp(p.e == null ? 1 : p.e, 0, 1), m1 = Math.max(0.1, p.m1 || 1), m2 = Math.max(0.1, p.m2 || 1);
    switch (p.preset) {
      case 'carts': return { W: 11, H: 1.2, oneD: true, balls: [{ x: -3.5, y: 0, vx: p.v1 == null ? 2 : p.v1, vy: 0, m: m1, r: 0.25 + 0.12 * Math.cbrt(m1), c: '#58C4DD' }, { x: 1.5, y: 0, vx: p.v2 == null ? 0 : p.v2, vy: 0, m: m2, r: 0.25 + 0.12 * Math.cbrt(m2), c: '#FC6255' }], e, carts: true };
      case 'cradle': { const n = 5, r = 0.3, balls = []; for (let i = 0; i < n; i++) balls.push({ x: (i - 2) * 2 * r, y: 0, vx: 0, vy: 0, m: 1, r, c: '#C0C6D0', home: (i - 2) * 2 * r }); balls[0].x -= 1.4; return { W: 8, H: 3, oneD: true, cradle: true, balls, e: Math.max(0.97, e), L: 2.6 }; }
      case 'billiards': { const r = 0.16, balls = [{ x: -3.2, y: 0.04, vx: 7, vy: 0, m: 1, r, c: '#FFFFFF' }], cs = ['#F7C948', '#58C4DD', '#FC6255', '#9A72AC', '#FF862F', '#83C167', '#C55F73', '#222222', '#F7C948', '#58C4DD']; let k = 0; for (let row = 0; row < 4; row++) for (let j = 0; j <= row; j++) balls.push({ x: 1.2 + row * r * 1.75, y: (j - row / 2) * r * 2.02, vx: 0, vy: 0, m: 1, r, c: cs[k++ % cs.length] }); return { W: 8.4, H: 4.2, balls, e: Math.min(e, 0.96), friction: 0.25, table: true }; }
      default: { const r = seeded(p.seed || 3), balls = []; for (let i = 0; i < 14; i++) { const m = i % 4 === 0 ? 3 : 1; balls.push({ x: -3 + (i % 5) * 1.5, y: -1.2 + Math.floor(i / 5) * 1.2, vx: gauss(r) * 1.5, vy: gauss(r) * 1.5, m, r: m > 1 ? 0.3 : 0.18, c: m > 1 ? '#F0AC5F' : '#58C4DD' }); } return { W: 8, H: 4, balls, e }; }
    }
  }
  function collideRun(p) {
    return run('co|' + [p.preset, p.e, p.m1, p.m2, p.v1, p.v2, p.seed].join('|'), () => {
      const S = collideSetup(p), n = S.balls.length, b = S.balls;
      const init = { x: Float64Array.from(b.map(q => q.x)), y: Float64Array.from(b.map(q => q.y)), vx: Float64Array.from(b.map(q => q.vx)), vy: Float64Array.from(b.map(q => q.vy)), hits: 0 };
      return { init, every: 1, clone: cloneArrays, S, step(s) {
        const h = CDT;
        for (let i = 0; i < n; i++) {
          if (S.cradle) s.vx[i] += -(9.8 / S.L) * (s.x[i] - b[i].home) * h;   // each ball swings back on its string
          if (S.friction) { const v = Math.hypot(s.vx[i], s.vy[i]); if (v > 0) { const k = Math.max(0, 1 - S.friction * h / Math.max(v, 1e-6)); s.vx[i] *= k; s.vy[i] *= k; } }
          s.x[i] += s.vx[i] * h; s.y[i] += s.vy[i] * h;
          if (!S.cradle) {
            if (s.x[i] < -S.W / 2 + b[i].r) { s.x[i] = -S.W / 2 + b[i].r; s.vx[i] = Math.abs(s.vx[i]) * (S.oneD ? 1 : S.e); }
            if (s.x[i] > S.W / 2 - b[i].r) { s.x[i] = S.W / 2 - b[i].r; s.vx[i] = -Math.abs(s.vx[i]) * (S.oneD ? 1 : S.e); }
            if (!S.oneD) { if (s.y[i] < -S.H / 2 + b[i].r) { s.y[i] = -S.H / 2 + b[i].r; s.vy[i] = Math.abs(s.vy[i]) * S.e; } if (s.y[i] > S.H / 2 - b[i].r) { s.y[i] = S.H / 2 - b[i].r; s.vy[i] = -Math.abs(s.vy[i]) * S.e; } }
          }
        }
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
          const dx = s.x[j] - s.x[i], dy = s.y[j] - s.y[i], d = Math.hypot(dx, dy), R = b[i].r + b[j].r;
          if (d >= R || d === 0) continue;
          const nx = dx / d, ny = dy / d, rv = (s.vx[j] - s.vx[i]) * nx + (s.vy[j] - s.vy[i]) * ny, mi = b[i].m, mj = b[j].m;
          // push apart, then exchange momentum along the line of centres
          const over = (R - d) / (mi + mj); s.x[i] -= nx * over * mj; s.y[i] -= ny * over * mj; s.x[j] += nx * over * mi; s.y[j] += ny * over * mi;
          if (rv < 0) { const J = -(1 + S.e) * rv / (1 / mi + 1 / mj); s.vx[i] -= J * nx / mi; s.vy[i] -= J * ny / mi; s.vx[j] += J * nx / mj; s.vy[j] += J * ny / mj; s.hits++; }
        }
      } };
    });
  }
  A.TYPES.collide = {
    label: 'Collisions', icon: '⚆',
    defaults: { preset: 'carts', e: 1, m1: 1, m2: 1, v1: 2, v2: 0, speed: 1, arrows: true, readout: true, seed: 3 },
    fields: [['preset', 'Set-up', 'select', [['carts', 'Two carts on a track'], ['cradle', 'Newton’s cradle'], ['billiards', 'Billiards break'], ['box', 'A box of bouncing balls']]],
      ['e', 'Bounciness (1 = elastic, 0 = sticks)', 'num', 0.05], ['m1', 'Mass of cart 1', 'num', 0.5, p => p.preset === 'carts'], ['m2', 'Mass of cart 2', 'num', 0.5, p => p.preset === 'carts'],
      ['v1', 'Speed of cart 1', 'num', 0.25, p => p.preset === 'carts'], ['v2', 'Speed of cart 2', 'num', 0.25, p => p.preset === 'carts'], ['speed', 'Speed (×)', 'num', 0.1], ['arrows', 'Velocity arrows', 'bool'], ['readout', 'Momentum and energy', 'bool'], ['seed', 'Random seed', 'num', 1, p => p.preset === 'box']],
    build: p => {
      const S = collideSetup(p), W = S.W, H = S.cradle ? S.L + 1 : S.H;
      return [{ k: 'dyn', bb: [-W / 2, -H / 2 - 0.6, W / 2, H / 2 + 0.7], draw: (ctx, lt, pi, cf) => {
        const Rn = collideRun(p), s = Rn.at(Math.max(0, lt) * (p.speed || 1) / CDT), b = S.balls, ink = CF(cf, 'WHITE');
        ctx.save(); ctx.globalAlpha *= clamp(pi, 0, 1);
        if (S.table) { ctx.fillStyle = CF(cf, '#1F5F3A'); ctx.fillRect(-W / 2 - 0.15, -S.H / 2 - 0.15, W + 0.3, S.H + 0.3); ctx.strokeStyle = CF(cf, '#6B4226'); ctx.lineWidth = 0.18; ctx.strokeRect(-W / 2 - 0.15, -S.H / 2 - 0.15, W + 0.3, S.H + 0.3); }
        else if (S.oneD && !S.cradle) { ctx.strokeStyle = CF(cf, 'GREY'); ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(-W / 2, 0.45); ctx.lineTo(W / 2, 0.45); ctx.stroke(); }
        else if (!S.cradle) { ctx.strokeStyle = CF(cf, 'GREY'); ctx.lineWidth = 0.03; ctx.strokeRect(-W / 2, -S.H / 2, W, S.H); }
        const top = -S.L / 2 - 0.3;
        if (S.cradle) { ctx.strokeStyle = CF(cf, '#8890A0'); ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(-2.2, top); ctx.lineTo(2.2, top); ctx.stroke(); }
        for (let i = 0; i < b.length; i++) {
          let x = s.x[i], y = s.y[i];
          if (S.cradle) { const ang = Math.asin(clamp((x - b[i].home) / S.L, -1, 1)); x = b[i].home + Math.sin(ang) * S.L; y = top + Math.cos(ang) * S.L; ctx.strokeStyle = CF(cf, '#8890A0'); ctx.lineWidth = 0.015; ctx.beginPath(); ctx.moveTo(b[i].home, top); ctx.lineTo(x, y); ctx.stroke(); }
          const c = CF(cf, b[i].c);
          if (S.carts) { const w = b[i].r * 2.4, h = b[i].r * 1.4; ctx.fillStyle = c; ctx.fillRect(x - w / 2, 0.3 - h, w, h); ctx.fillStyle = '#222'; for (const k of [-0.3, 0.3]) { ctx.beginPath(); ctx.arc(x + k * w, 0.33, 0.09, 0, TAU); ctx.fill(); } txt(ctx, b[i].m + ' kg', x, 0.3 - h / 2, 0.17, '#0b0b0f', 'center', 700); y = 0.3 - h - 0.12; }
          else { const g = ctx.createRadialGradient(x - b[i].r * 0.35, y - b[i].r * 0.35, b[i].r * 0.1, x, y, b[i].r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, c); g.addColorStop(1, c); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, b[i].r, 0, TAU); ctx.fill(); }
          if (p.arrows && Math.hypot(s.vx[i], s.vy[i]) > 0.05) arrow(ctx, x, y - (S.carts ? 0.05 : 0), x + s.vx[i] * 0.35, y + s.vy[i] * 0.35 - (S.carts ? 0.05 : 0), CF(cf, 'GREEN'), 0.03, 0.13);
        }
        if (p.readout) {
          let px = 0, py = 0, KE = 0; for (let i = 0; i < b.length; i++) { px += b[i].m * s.vx[i]; py += b[i].m * s.vy[i]; KE += 0.5 * b[i].m * (s.vx[i] ** 2 + s.vy[i] ** 2); }
          const y = S.cradle ? S.L / 2 + 0.6 : S.H / 2 + 0.45, pm = S.oneD ? px.toFixed(2) + ' kg·m/s' : Math.hypot(px, py).toFixed(2) + ' kg·m/s';
          txt(ctx, 'total momentum ' + pm + '    kinetic energy ' + KE.toFixed(2) + ' J', 0, y, 0.2, ink, 'center', 500);
        }
        ctx.restore();
      } }];
    }
  };

  /* ================= a gas in a box: speeds, pressure, mixing, Brownian motion ================= */
  const GDT = 1 / 60;
  function gasSetup(p) {
    const r = seeded(p.seed || 5), n = clamp(Math.round(p.n || 120), 10, 400), W = p.w || 7, H = p.h || 3.6, T = Math.max(0.05, p.T || 1), out = [];
    for (let i = 0; i < n; i++) {
      let x = (r() - 0.5) * (W - 0.3), y = (r() - 0.5) * (H - 0.3), m = 1, kind = 0, sp = Math.sqrt(T);
      if (p.preset === 'mix') { kind = i % 2; x = (kind ? 1 : -1) * (0.1 + r() * (W / 2 - 0.3)); m = kind ? 4 : 1; }
      if (p.preset === 'heat') { kind = x < 0 ? 0 : 1; sp = Math.sqrt(T) * (kind ? 0.45 : 1.6); }
      out.push({ x, y, vx: gauss(r) * sp * 1.2 / Math.sqrt(m), vy: gauss(r) * sp * 1.2 / Math.sqrt(m), m, rad: 0.05, kind });
    }
    if (p.preset === 'brownian') out.push({ x: 0, y: 0, vx: 0, vy: 0, m: 60, rad: 0.32, kind: 2 });
    return { W, H, parts: out };
  }
  function gasRun(p) {
    return run('gas|' + [p.preset, p.n, p.w, p.h, p.T, p.seed].join('|'), () => {
      const S = gasSetup(p), q = S.parts, n = q.length, W = S.W, H = S.H;
      const init = { x: Float64Array.from(q.map(a => a.x)), y: Float64Array.from(q.map(a => a.y)), vx: Float64Array.from(q.map(a => a.vx)), vy: Float64Array.from(q.map(a => a.vy)), imp: new Float64Array(120), tk: 0 };
      const cell = 0.35, gx = Math.ceil(W / cell), gy = Math.ceil(H / cell);
      return { init, every: 6, clone: cloneArrays, S, step(s, k) {
        const h = GDT, divider = p.preset === 'mix' && k * GDT < 1; let imp = 0;
        for (let i = 0; i < n; i++) {
          s.x[i] += s.vx[i] * h; s.y[i] += s.vy[i] * h; const r = q[i].rad;
          if (s.x[i] < -W / 2 + r) { s.x[i] = -W / 2 + r; imp += 2 * q[i].m * Math.abs(s.vx[i]); s.vx[i] = Math.abs(s.vx[i]); }
          if (s.x[i] > W / 2 - r) { s.x[i] = W / 2 - r; imp += 2 * q[i].m * Math.abs(s.vx[i]); s.vx[i] = -Math.abs(s.vx[i]); }
          if (s.y[i] < -H / 2 + r) { s.y[i] = -H / 2 + r; imp += 2 * q[i].m * Math.abs(s.vy[i]); s.vy[i] = Math.abs(s.vy[i]); }
          if (s.y[i] > H / 2 - r) { s.y[i] = H / 2 - r; imp += 2 * q[i].m * Math.abs(s.vy[i]); s.vy[i] = -Math.abs(s.vy[i]); }
          if (divider && Math.sign(s.x[i]) !== Math.sign(q[i].x || 1e-9) && Math.abs(s.x[i]) < 0.2) { s.x[i] = Math.sign(q[i].x || 1) * 0.06; s.vx[i] = -s.vx[i]; }
        }
        // collisions between particles, found through a grid of cells
        const grid = new Map();
        for (let i = 0; i < n; i++) { const cx = Math.floor((s.x[i] + W / 2) / cell), cy = Math.floor((s.y[i] + H / 2) / cell); const key = cx * 1000 + cy; (grid.get(key) || grid.set(key, []).get(key)).push(i); }
        for (const [key, list] of grid) {
          const cx = Math.floor(key / 1000), cy = key % 1000;
          for (let ox = 0; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
            if (ox === 0 && oy < 0) continue; const other = grid.get((cx + ox) * 1000 + cy + oy); if (!other) continue;
            for (const i of list) for (const j of other) {
              if (other === list && j <= i) continue;
              const dx = s.x[j] - s.x[i], dy = s.y[j] - s.y[i], R = q[i].rad + q[j].rad, d2 = dx * dx + dy * dy; if (d2 >= R * R || d2 === 0) continue;
              const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rv = (s.vx[j] - s.vx[i]) * nx + (s.vy[j] - s.vy[i]) * ny; if (rv >= 0) continue;
              const mi = q[i].m, mj = q[j].m, J = -2 * rv / (1 / mi + 1 / mj); s.vx[i] -= J * nx / mi; s.vy[i] -= J * ny / mi; s.vx[j] += J * nx / mj; s.vy[j] += J * ny / mj;
            }
          }
        }
        s.imp[s.tk % 120] = imp; s.tk++;
      } };
    });
  }
  A.TYPES.gas = {
    label: 'Gas in a box', icon: '∴',
    defaults: { preset: 'ideal', n: 140, T: 1, w: 7, h: 3.6, speedColour: true, hist: true, readout: true, trail: true, seed: 5 },
    fields: [['preset', 'Set-up', 'select', [['ideal', 'An ideal gas'], ['mix', 'Two gases mixing (wall lifts at 1 s)'], ['heat', 'Hot meets cold'], ['brownian', 'Brownian motion (one big particle)']]],
      ['n', 'Particles', 'num', 10], ['T', 'Temperature', 'num', 0.1], ['w', 'Width', 'num', 0.25], ['h', 'Height', 'num', 0.25], ['speedColour', 'Colour by speed', 'bool'], ['hist', 'Speed distribution', 'bool'], ['readout', 'Pressure and temperature', 'bool'], ['trail', 'Trail (Brownian)', 'bool', null, p => p.preset === 'brownian'], ['seed', 'Random seed', 'num', 1]],
    build: p => {
      const W = p.w || 7, H = p.h || 3.6, hh = p.hist ? 1.3 : 0;
      return [{ k: 'dyn', bb: [-W / 2, -H / 2 - (p.readout ? 0.45 : 0), W / 2, H / 2 + (p.hist ? 0.25 + hh : 0)], draw: (ctx, lt, pi, cf) => {
        const Rn = gasRun(p), S = gasSetup(p), q = S.parts, K = Math.floor(Math.max(0, lt) / GDT), s = Rn.at(K), ink = CF(cf, 'WHITE');
        ctx.save(); ctx.globalAlpha *= clamp(pi, 0, 1);
        ctx.strokeStyle = CF(cf, 'GREY'); ctx.lineWidth = 0.04; ctx.strokeRect(-W / 2, -H / 2, W, H);
        if (p.preset === 'mix' && K * GDT < 1) { ctx.strokeStyle = CF(cf, 'GOLD'); ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(0, -H / 2); ctx.lineTo(0, H / 2); ctx.stroke(); }
        let vmax = 0; const sp = new Float64Array(q.length); let KE = 0, nn = 0;
        for (let i = 0; i < q.length; i++) { sp[i] = Math.hypot(s.vx[i], s.vy[i]); if (q[i].kind !== 2) { KE += 0.5 * q[i].m * sp[i] * sp[i]; nn++; vmax = Math.max(vmax, sp[i]); } }
        const Tnow = KE / Math.max(1, nn), vref = Math.sqrt(2 * Math.max(0.05, p.T || 1)) * 2.2;
        if (p.preset === 'brownian' && p.trail) { const big = q.length - 1; ctx.strokeStyle = CF(cf, 'GOLD'); ctx.lineWidth = 0.025; ctx.beginPath(); for (let k = Math.max(0, K - 900); k <= K; k += 6) { const t = Rn.at(k); k === Math.max(0, K - 900) ? ctx.moveTo(t.x[big], t.y[big]) : ctx.lineTo(t.x[big], t.y[big]); } ctx.stroke(); Rn.at(K); }
        const s2 = Rn.at(K);
        for (let i = 0; i < q.length; i++) {
          const c = q[i].kind === 2 ? CF(cf, 'GOLD') : p.preset === 'mix' ? CF(cf, q[i].kind ? 'RED' : 'BLUE') : p.speedColour ? heat(sp[i] / vref) : CF(cf, 'TEAL');
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(s2.x[i], s2.y[i], q[i].kind === 2 ? q[i].rad : 0.06, 0, TAU); ctx.fill();
        }
        if (p.hist) {
          const bins = 20, cnt = new Array(bins).fill(0), top = H / 2 + 0.25, mx0 = vref;
          for (let i = 0; i < q.length; i++) if (q[i].kind !== 2) cnt[clamp(Math.floor(sp[i] / mx0 * bins), 0, bins - 1)]++;
          const mx = Math.max(3, ...cnt);
          for (let b = 0; b < bins; b++) { const bh = cnt[b] / mx * hh; ctx.fillStyle = p.speedColour ? heat((b + 0.5) / bins) : CF(cf, 'TEAL'); ctx.fillRect(-W / 2 + b * W / bins + 0.02, top + hh - bh, W / bins - 0.04, bh); }
          // the Maxwell–Boltzmann curve (2D) for the temperature the particles have now
          ctx.strokeStyle = ink; ctx.lineWidth = 0.025; ctx.beginPath(); let peak = 0; const f = v => v / Tnow * Math.exp(-v * v / (2 * Tnow)); for (let k = 0; k <= 60; k++) peak = Math.max(peak, f(k / 60 * mx0));
          const scale = nn * (mx0 / bins) * peak / mx; for (let k = 0; k <= 60; k++) { const v = k / 60 * mx0, y = top + hh - f(v) / peak * hh * Math.min(1.6, scale); k ? ctx.lineTo(-W / 2 + k / 60 * W, y) : ctx.moveTo(-W / 2, y); } ctx.stroke();
          txt(ctx, 'speed →', W / 2 - 0.5, top + hh + 0.15, 0.15, CF(cf, 'GREY'));
        }
        if (p.readout) { let imp = 0; for (let k = 0; k < Math.min(120, s.tk); k++) imp += s.imp[k]; const Pn = imp / (Math.min(120, s.tk) * GDT || 1) / (2 * (W + H)); txt(ctx, 'T ≈ ' + Tnow.toFixed(2) + '    P ≈ ' + Pn.toFixed(2) + '    N = ' + nn + '    PV ⁄ NT ≈ ' + (Pn * W * H / (nn * Tnow || 1)).toFixed(2), 0, -H / 2 - 0.25, 0.19, ink); }
        ctx.restore();
      } }];
    }
  };

  /* ================= a 2D fluid (stable fluids): smoke, jets, flow past a cylinder, stirring ================= */
  const FDT = 1 / 30;
  function fluidRun(p) {
    const N = clamp(Math.round(p.res || 64), 32, 96), key = 'fl|' + [p.preset, N, p.visc, p.swirl].join('|');
    return run(key, () => {
      const W = N + 2, sz = W * W, IX = (i, j) => i + W * j;
      const init = { u: new Float32Array(sz), v: new Float32Array(sz), d: new Float32Array(sz), d2: new Float32Array(sz) };
      const u0 = new Float32Array(sz), v0 = new Float32Array(sz), tmp = new Float32Array(sz), p0 = new Float32Array(sz), div = new Float32Array(sz), curl = new Float32Array(sz);
      const obst = new Uint8Array(sz), cx = N * 0.3, cy = N * 0.5, cr = N * 0.09;
      if (p.preset === 'cylinder') for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) if ((i - cx) ** 2 + (j - cy) ** 2 < cr * cr) obst[IX(i, j)] = 1;
      const bnd = (b, x) => { for (let i = 1; i <= N; i++) { x[IX(0, i)] = b === 1 ? -x[IX(1, i)] : x[IX(1, i)]; x[IX(N + 1, i)] = b === 1 ? -x[IX(N, i)] : x[IX(N, i)]; x[IX(i, 0)] = b === 2 ? -x[IX(i, 1)] : x[IX(i, 1)]; x[IX(i, N + 1)] = b === 2 ? -x[IX(i, N)] : x[IX(i, N)]; }
        if (p.preset === 'cylinder' && b === 1) for (let i = 1; i <= N; i++) { x[IX(0, i)] = 2.2; x[IX(N + 1, i)] = x[IX(N, i)]; }   // flow in from the left, out at the right
        for (let k = 0; k < sz; k++) if (obst[k]) x[k] = 0; };
      const advect = (b, d, d0, u, v, dt) => { const dt0 = dt * N; for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) { let x = i - dt0 * u[IX(i, j)], y = j - dt0 * v[IX(i, j)]; x = clamp(x, 0.5, N + 0.5); y = clamp(y, 0.5, N + 0.5); const i0 = Math.floor(x), j0 = Math.floor(y), s1 = x - i0, t1 = y - j0; d[IX(i, j)] = (1 - s1) * ((1 - t1) * d0[IX(i0, j0)] + t1 * d0[IX(i0, j0 + 1)]) + s1 * ((1 - t1) * d0[IX(i0 + 1, j0)] + t1 * d0[IX(i0 + 1, j0 + 1)]); } bnd(b, d); };
      const diffuse = (b, x, x0, k) => { if (k <= 0) { x.set(x0); return; } const a = FDT * k * N * N; for (let it = 0; it < 10; it++) { for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) x[IX(i, j)] = (x0[IX(i, j)] + a * (x[IX(i - 1, j)] + x[IX(i + 1, j)] + x[IX(i, j - 1)] + x[IX(i, j + 1)])) / (1 + 4 * a); bnd(b, x); } };
      const project = (u, v) => { const h = 1 / N; for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) { div[IX(i, j)] = -0.5 * h * (u[IX(i + 1, j)] - u[IX(i - 1, j)] + v[IX(i, j + 1)] - v[IX(i, j - 1)]); p0[IX(i, j)] = 0; } bnd(0, div); bnd(0, p0);
        for (let it = 0; it < 20; it++) { for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) p0[IX(i, j)] = (div[IX(i, j)] + p0[IX(i - 1, j)] + p0[IX(i + 1, j)] + p0[IX(i, j - 1)] + p0[IX(i, j + 1)]) / 4; bnd(0, p0); }
        for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) { u[IX(i, j)] -= 0.5 * (p0[IX(i + 1, j)] - p0[IX(i - 1, j)]) / h; v[IX(i, j)] -= 0.5 * (p0[IX(i, j + 1)] - p0[IX(i, j - 1)]) / h; } bnd(1, u); bnd(2, v); };
      const confine = (u, v, eps) => { if (!eps) return; for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) curl[IX(i, j)] = 0.5 * ((v[IX(i + 1, j)] - v[IX(i - 1, j)]) - (u[IX(i, j + 1)] - u[IX(i, j - 1)])) * N;
        for (let j = 2; j < N; j++) for (let i = 2; i < N; i++) { const dx = (Math.abs(curl[IX(i + 1, j)]) - Math.abs(curl[IX(i - 1, j)])) * 0.5, dy = (Math.abs(curl[IX(i, j + 1)]) - Math.abs(curl[IX(i, j - 1)])) * 0.5, L = Math.hypot(dx, dy) + 1e-5, w = curl[IX(i, j)]; u[IX(i, j)] += eps * FDT * (dy / L) * w / N; v[IX(i, j)] -= eps * FDT * (dx / L) * w / N; } };
      const src = (s, k) => {
        const t = k * FDT, put = (i, j, r, du, dv, dd, dd2) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (x * x + y * y > r * r) continue; const q = IX(clamp(Math.round(i + x), 1, N), clamp(Math.round(j + y), 1, N)); s.u[q] += du; s.v[q] += dv; s.d[q] = Math.min(3, s.d[q] + dd); if (dd2) s.d2[q] = Math.min(3, s.d2[q] + dd2); } };
        if (p.preset === 'smoke') { put(N / 2 + Math.sin(t * 1.3) * N * 0.06, N - 4, N * 0.06, Math.sin(t * 2) * 0.05, -0.55, 0.45); for (let q = 0; q < sz; q++) s.v[q] -= s.d[q] * 0.012; }
        else if (p.preset === 'jets') { put(4, N * 0.5 - 2, N * 0.05, 1.1, 0, 0.5, 0); put(N - 3, N * 0.5 + 2, N * 0.05, -1.1, 0, 0, 0.5); }
        else if (p.preset === 'cylinder') { for (let j = 2; j < N; j += 6) put(2, j, 1, 0, 0, (Math.floor(j / 6) % 2) ? 0.7 : 0, (Math.floor(j / 6) % 2) ? 0 : 0.7); }
        else if (p.preset === 'stir') { const a = t * 2.4, x = N / 2 + Math.cos(a) * N * 0.28, y = N / 2 + Math.sin(a) * N * 0.28; put(x, y, N * 0.05, -Math.sin(a) * 0.9, Math.cos(a) * 0.9, k < 12 ? 0 : 0.35, 0); if (k === 0) for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) if (j > N * 0.5) s.d2[IX(i, j)] = 1; }
      };
      return { init, every: 15, clone: cloneArrays, step(s, k) {
        src(s, k);
        u0.set(s.u); v0.set(s.v); diffuse(1, s.u, u0, (p.visc || 0) * 1e-4); diffuse(2, s.v, v0, (p.visc || 0) * 1e-4); project(s.u, s.v);
        u0.set(s.u); v0.set(s.v); advect(1, s.u, u0, u0, v0, FDT); advect(2, s.v, v0, u0, v0, FDT); confine(s.u, s.v, p.swirl == null ? 3 : p.swirl); project(s.u, s.v);
        tmp.set(s.d); advect(0, s.d, tmp, s.u, s.v, FDT); tmp.set(s.d2); advect(0, s.d2, tmp, s.u, s.v, FDT);
        for (let q = 0; q < sz; q++) { s.d[q] *= 0.998; s.d2[q] *= 0.998; }
      }, N, obst };
    });
  }
  A.TYPES.fluid = {
    label: 'Fluid', icon: '≋',
    defaults: { preset: 'smoke', w: 6, h: 4.5, res: 64, visc: 0, swirl: 3, color: '#9AD8FF', color2: '#FF9AB0', bg: '#0B0E14', arrows: false, speed: 1 },
    fields: [['preset', 'Flow', 'select', [['smoke', 'Rising smoke'], ['jets', 'Two jets meeting'], ['cylinder', 'Flow past a cylinder (vortex street)'], ['stir', 'Stirring two layers']]],
      ['w', 'Width', 'num', 0.25], ['h', 'Height', 'num', 0.25], ['res', 'Detail (cells across)', 'num', 8], ['visc', 'Viscosity', 'num', 0.5], ['swirl', 'Swirl (vorticity)', 'num', 0.5], ['speed', 'Speed (×)', 'num', 0.1], ['color', 'Dye', 'color'], ['color2', 'Second dye', 'color'], ['bg', 'Water', 'color'], ['arrows', 'Velocity arrows', 'bool']],
    build: p => {
      const W = p.w || 6, H = p.h || 4.5, cv = document.createElement('canvas');
      return [{ k: 'dyn', bb: [-W / 2, -H / 2, W / 2, H / 2], draw: (ctx, lt, pi, cf) => {
        const Rn = fluidRun(p), s = Rn.at(Math.max(0, lt) * (p.speed || 1) / FDT), N = clamp(Math.round(p.res || 64), 32, 96), Wd = N + 2;
        if (cv.width !== N) { cv.width = N; cv.height = N; }
        const c = cv.getContext('2d'), im = c.createImageData(N, N), a = rgbOf(CF(cf, p.color)), b = rgbOf(CF(cf, p.color2)), g = rgbOf(CF(cf, p.bg));
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const q = (i + 1) + Wd * (j + 1), d1 = clamp(s.d[q], 0, 1), d2 = clamp(s.d2[q], 0, 1), o = (i + N * j) * 4;
          for (let k = 0; k < 3; k++) im.data[o + k] = clamp(g[k] * (1 - d1 - d2 * (1 - d1)) + a[k] * d1 + b[k] * d2 * (1 - d1), 0, 255);
          im.data[o + 3] = 255;
        }
        c.putImageData(im, 0, 0);
        ctx.save(); ctx.globalAlpha *= clamp(pi, 0, 1); ctx.imageSmoothingEnabled = true; ctx.drawImage(cv, -W / 2, -H / 2, W, H);
        if (p.preset === 'cylinder') { ctx.fillStyle = CF(cf, '#C8CED8'); ctx.beginPath(); ctx.ellipse(-W / 2 + W * 0.3, 0, W * 0.09, H * 0.09, 0, 0, TAU); ctx.fill(); }
        if (p.arrows) { const st = Math.max(4, Math.round(N / 14)); for (let j = st / 2; j < N; j += st) for (let i = st / 2; i < N; i += st) { const q = (i + 1) + Wd * (j + 1), x = -W / 2 + (i + 0.5) / N * W, y = -H / 2 + (j + 0.5) / N * H; arrow(ctx, x, y, x + s.u[q] * 0.18 * W, y + s.v[q] * 0.18 * H, 'rgba(255,255,255,.7)', 0.012, 0.06); } }
        ctx.strokeStyle = CF(cf, 'GREY'); ctx.lineWidth = 0.03; ctx.strokeRect(-W / 2, -H / 2, W, H);
        ctx.restore();
      } }];
    }
  };
  function rgbOf(c) { if (/^#/.test(c)) { const n = parseInt(c.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; } const m = String(c).match(/\d+(\.\d+)?/g); return m ? m.slice(0, 3).map(Number) : [255, 255, 255]; }

  /* ================= spacetime diagrams ================= */
  A.TYPES.spacetime = {
    label: 'Spacetime diagram', icon: '⧖',
    defaults: { beta: 0.5, range: 4, size: 6.4, cone: true, prime: true, grid: true, hyper: false, events: true, worldlines: true, sweep: true, labels: true },
    fields: [['beta', 'Speed of the moving frame (v/c)', 'num', 0.05], ['range', 'Range (light-seconds)', 'num', 0.5], ['size', 'Size', 'num', 0.2], ['cone', 'Light cone', 'bool'], ['grid', 'Grid', 'bool'], ['prime', 'Moving frame’s axes (x′, ct′)', 'bool'],
      ['hyper', 'Invariant hyperbolae', 'bool'], ['worldlines', 'Worldlines', 'bool'], ['events', 'Two events, and lines of “now”', 'bool'], ['sweep', 'Time ticks up as it plays', 'bool'], ['labels', 'Labels', 'bool']],
    build: p => {
      const S = p.size / 2, R = Math.max(1, p.range), k = S / R;
      return [{ k: 'dyn', bb: [-S - 0.4, -S - 0.4, S + 0.4, S + 0.4], draw: (ctx, lt, pi, cf) => {
        const b = clamp(p.beta, -0.95, 0.95), ink = CF(cf, 'WHITE'), grey = CF(cf, '#3A4150'), Y = ct => -ct * k, X = x => x * k, g = 1 / Math.sqrt(1 - b * b);
        ctx.save(); ctx.globalAlpha *= clamp(pi, 0, 1); ctx.beginPath(); ctx.rect(-S, -S, 2 * S, 2 * S); ctx.clip();
        if (p.grid) { ctx.strokeStyle = grey; ctx.lineWidth = 0.012; for (let i = -Math.floor(R); i <= R; i++) { ctx.beginPath(); ctx.moveTo(X(i), -S); ctx.lineTo(X(i), S); ctx.moveTo(-S, Y(i)); ctx.lineTo(S, Y(i)); ctx.stroke(); } }
        if (p.cone) { ctx.fillStyle = CF(cf, '#F7C948'); ctx.globalAlpha *= 0.09; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-S, -S); ctx.lineTo(S, -S); ctx.closePath(); ctx.moveTo(0, 0); ctx.lineTo(-S, S); ctx.lineTo(S, S); ctx.closePath(); ctx.fill(); ctx.globalAlpha /= 0.09;
          ctx.strokeStyle = CF(cf, '#F7C948'); ctx.lineWidth = 0.025; ctx.setLineDash([0.12, 0.08]); ctx.beginPath(); ctx.moveTo(-S, S); ctx.lineTo(S, -S); ctx.moveTo(-S, -S); ctx.lineTo(S, S); ctx.stroke(); ctx.setLineDash([]); }
        if (p.hyper) { ctx.strokeStyle = CF(cf, '#9A72AC'); ctx.lineWidth = 0.018; for (const s0 of [1, 2, 3]) for (const sg of [1, -1]) { ctx.beginPath(); for (let u = -3; u <= 3; u += 0.05) { const x = s0 * Math.sinh(u), ct = sg * s0 * Math.cosh(u); u === -3 ? ctx.moveTo(X(x), Y(ct)) : ctx.lineTo(X(x), Y(ct)); } ctx.stroke(); ctx.beginPath(); for (let u = -3; u <= 3; u += 0.05) { const ct = s0 * Math.sinh(u), x = sg * s0 * Math.cosh(u); u === -3 ? ctx.moveTo(X(x), Y(ct)) : ctx.lineTo(X(x), Y(ct)); } ctx.stroke(); } }
        // our axes
        arrow(ctx, -S, 0, S - 0.02, 0, ink, 0.03, 0.16); arrow(ctx, 0, S, 0, -S + 0.02, ink, 0.03, 0.16);
        if (p.prime) {
          // the moving frame: ct′ tilts towards the light cone by atan(β), x′ by the same angle the other way; ticks every unit of proper time
          const pc = CF(cf, '#58C4DD'), L = R * 1.5; ctx.strokeStyle = pc; ctx.lineWidth = 0.028;
          ctx.beginPath(); ctx.moveTo(X(-b * L), Y(-L)); ctx.lineTo(X(b * L), Y(L)); ctx.moveTo(X(-L), Y(-b * L)); ctx.lineTo(X(L), Y(b * L)); ctx.stroke();
          if (p.grid) { ctx.globalAlpha *= 0.35; ctx.lineWidth = 0.012; for (let i = -Math.floor(R * 1.5); i <= R * 1.5; i++) { if (!i) continue; ctx.beginPath(); ctx.moveTo(X(g * (i - b * L)), Y(g * (b * i - L))); ctx.lineTo(X(g * (i + b * L)), Y(g * (b * i + L))); ctx.moveTo(X(g * (b * i - L)), Y(g * (i - b * L))); ctx.lineTo(X(g * (b * i + L)), Y(g * (i + b * L))); ctx.stroke(); } ctx.globalAlpha /= 0.35; }
          for (let i = -Math.floor(R); i <= R; i++) { if (!i) continue; const t1 = [g * b * i, g * i], x1 = [g * i, g * b * i]; ctx.fillStyle = pc; ctx.beginPath(); ctx.arc(X(t1[0]), Y(t1[1]), 0.04, 0, TAU); ctx.arc(X(x1[0]), Y(x1[1]), 0.04, 0, TAU); ctx.fill(); }
          if (p.labels) { txt(ctx, 'ct′', X(b * R * 0.92) + 0.22, Y(R * 0.92), 0.22, pc, 'center', 600, '"LM",serif'); txt(ctx, 'x′', X(R * 0.92), Y(b * R * 0.92) - 0.2, 0.22, pc, 'center', 600, '"LM",serif'); }
        }
        const tnow = p.sweep ? (Math.max(0, lt) % (2 * R)) - R * 0.05 : R;
        if (p.worldlines) {
          // someone at rest, someone moving at β, and a flash of light, drawn up to “now”
          const lines = [[0, 0, CF(cf, '#83C167'), 'at rest'], [b, 0, CF(cf, '#58C4DD'), 'moving, v = ' + b.toFixed(2) + 'c'], [1, 0, CF(cf, '#F7C948'), 'light']];
          for (const [v, x0, c, name] of lines) { const t1 = Math.min(R, Math.max(0, tnow)); ctx.strokeStyle = c; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(X(x0 - v * R), Y(-R)); ctx.lineTo(X(x0 + v * t1), Y(t1)); ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(x0 + v * t1), Y(t1), 0.08, 0, TAU); ctx.fill(); if (p.labels && t1 > R * 0.3) txt(ctx, name, X(x0 + v * t1) + 0.15, Y(t1) + 0.18, 0.15, c, 'left', 500); }
        }
        if (p.events) {
          // A and B: simultaneous for us (same ct), not for the moving frame — its lines of “now” are tilted
          const A2 = [-R * 0.5, R * 0.45], B2 = [R * 0.5, R * 0.45], pc = CF(cf, '#FC6255');
          ctx.strokeStyle = CF(cf, '#83C167'); ctx.lineWidth = 0.015; ctx.setLineDash([0.06, 0.06]); ctx.beginPath(); ctx.moveTo(-S, Y(A2[1])); ctx.lineTo(S, Y(A2[1])); ctx.stroke();
          if (p.prime) { ctx.strokeStyle = CF(cf, '#58C4DD'); for (const E of [A2, B2]) { ctx.beginPath(); ctx.moveTo(X(E[0] - 2 * R), Y(E[1] - 2 * R * b)); ctx.lineTo(X(E[0] + 2 * R), Y(E[1] + 2 * R * b)); ctx.stroke(); } }
          ctx.setLineDash([]);
          for (const [E, n] of [[A2, 'A'], [B2, 'B']]) { ctx.fillStyle = pc; ctx.beginPath(); ctx.arc(X(E[0]), Y(E[1]), 0.09, 0, TAU); ctx.fill(); if (p.labels) txt(ctx, n, X(E[0]) - 0.18, Y(E[1]) - 0.18, 0.22, pc, 'center', 700); }
        }
        if (p.labels) { txt(ctx, 'x', S - 0.2, 0.22, 0.24, ink, 'center', 600, '"LM",serif'); txt(ctx, 'ct', 0.28, -S + 0.2, 0.24, ink, 'center', 600, '"LM",serif'); if (p.cone) txt(ctx, 'light cone', X(R * 0.62) + 0.1, Y(R * 0.72), 0.15, CF(cf, '#F7C948'), 'left'); txt(ctx, 'γ = ' + g.toFixed(3), -S + 0.12, -S + 0.25, 0.17, ink, 'left'); }
        ctx.restore();
      } }];
    }
  };
  // curved spacetime as a stretched sheet: masses sink into it; a small mass rolls round the dip
  A.TYPES.warp = {
    label: 'Curved spacetime', icon: '⌣',
    defaults: { preset: 'single', depth: 1.4, size: 7, lines: 26, orbiter: true, spin: 0.1, tilt: 0.55, color: '#58C4DD', mass: '#F7C948' },
    fields: [['preset', 'Masses', 'select', [['single', 'One mass'], ['binary', 'Two masses orbiting'], ['pass', 'A mass passing through'], ['flat', 'Flat (no mass)']]], ['depth', 'How deep the dip', 'num', 0.1], ['size', 'Size', 'num', 0.25],
      ['lines', 'Grid lines', 'num', 1], ['orbiter', 'A small mass orbiting', 'bool'], ['spin', 'Turn the view', 'num', 0.05], ['tilt', 'View from above (0–1)', 'num', 0.05], ['color', 'Grid', 'color'], ['mass', 'Masses', 'color']],
    build: p => {
      const S = p.size / 2;
      return [{ k: 'dyn', bb: [-S * 1.1, -S * 0.8, S * 1.1, S * 0.9], draw: (ctx, lt, pi, cf) => {
        const t = Math.max(0, lt), tilt = clamp(p.tilt, 0.1, 1), rot = t * (p.spin || 0), n = clamp(Math.round(p.lines), 8, 60), D = p.depth;
        const masses = p.preset === 'flat' ? [] : p.preset === 'binary' ? [0, Math.PI].map(a => ({ x: Math.cos(a + t * 0.8) * 0.28, y: Math.sin(a + t * 0.8) * 0.28, m: 0.6 })) : p.preset === 'pass' ? [{ x: -1.2 + ((t * 0.25) % 2.4), y: 0.1, m: 1 }] : [{ x: 0, y: 0, m: 1 }];
        const z = (x, y) => { let s = 0; for (const M of masses) s -= M.m * D / Math.sqrt((x - M.x) ** 2 + (y - M.y) ** 2 + 0.03) * 0.12; return Math.max(-D * 2.5, s); };
        const proj = (x, y) => { const c = Math.cos(rot), s = Math.sin(rot), xr = x * c - y * s, yr = x * s + y * c; return [xr * S, yr * S * tilt - z(x, y) * S * Math.sqrt(1 - tilt * tilt) * -1]; };
        ctx.save(); ctx.globalAlpha *= clamp(pi, 0, 1); ctx.strokeStyle = CF(cf, p.color); ctx.lineWidth = 0.014;
        for (let a = 0; a <= n; a++) { const u = -1 + 2 * a / n; for (const dir of [0, 1]) { ctx.beginPath(); for (let b = 0; b <= 80; b++) { const v = -1 + 2 * b / 80, [x, y] = dir ? proj(u, v) : proj(v, u); b ? ctx.lineTo(x, -y) : ctx.moveTo(x, -y); } ctx.stroke(); } }
        const mc = CF(cf, p.mass);
        for (const M of masses) { const [x, y] = proj(M.x, M.y), r = 0.16 + 0.14 * M.m; const g = ctx.createRadialGradient(x - r * 0.3, -y - r * 0.3 - r, r * 0.1, x, -y - r, r); g.addColorStop(0, '#fff'); g.addColorStop(0.3, mc); g.addColorStop(1, mc); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, -y - r * 0.6, r, 0, TAU); ctx.fill(); }
        if (p.orbiter && masses.length) { const a = t * 1.3, rr = 0.55, ox = Math.cos(a) * rr, oy = Math.sin(a) * rr * 0.85, [x, y] = proj(ox, oy); ctx.fillStyle = CF(cf, '#83C167'); ctx.beginPath(); ctx.arc(x, -y - 0.08, 0.09, 0, TAU); ctx.fill(); }
        ctx.restore();
      } }];
    }
  };

  /* ================= empty grids ================= */
  A.TYPES.grid = {
    label: 'Grid', icon: '#',
    defaults: { kind: 'square', w: 10, h: 6, step: 0.5, major: 4, axes: true, numbers: false, color: '#3A4150', major_color: '#5A6478', axis: 'WHITE' },
    fields: [['kind', 'Kind', 'select', [['square', 'Square (graph paper)'], ['dots', 'Dot grid'], ['polar', 'Polar'], ['iso', 'Isometric'], ['hex', 'Hexagonal'], ['tri', 'Triangular'], ['log', 'Log–log'], ['line', 'Number line']]],
      ['w', 'Width', 'num', 0.5], ['h', 'Height', 'num', 0.5], ['step', 'Spacing', 'num', 0.05], ['major', 'Major line every', 'num', 1], ['axes', 'Axes', 'bool'], ['numbers', 'Numbers on the axes', 'bool'], ['color', 'Lines', 'color'], ['major_color', 'Major lines', 'color'], ['axis', 'Axes colour', 'color']],
    build: p => {
      const W = Math.max(1, p.w), H = Math.max(1, p.h), st = Math.max(0.05, p.step), out = [], mj = Math.max(1, Math.round(p.major || 4));
      const L = (pts, c, w) => out.push(P(pts, false, c, w));
      if (p.kind === 'square' || p.kind === 'dots') {
        for (let i = 0, x = 0; x <= W / 2 + 1e-9; i++, x = i * st) for (const sx of i ? [1, -1] : [1]) { const X = sx * x, maj = i % mj === 0; if (p.kind === 'square') L([[X, -H / 2], [X, H / 2]], maj ? p.major_color : p.color, maj ? 2 : 1); }
        for (let i = 0, y = 0; y <= H / 2 + 1e-9; i++, y = i * st) for (const sy of i ? [1, -1] : [1]) { const Y = sy * y, maj = i % mj === 0; if (p.kind === 'square') L([[-W / 2, Y], [W / 2, Y]], maj ? p.major_color : p.color, maj ? 2 : 1); }
        if (p.kind === 'dots') for (let x = -Math.floor(W / 2 / st) * st; x <= W / 2 + 1e-9; x += st) for (let y = -Math.floor(H / 2 / st) * st; y <= H / 2 + 1e-9; y += st) { const r = 0.022; out.push(P([[x - r, y], [x, y - r], [x + r, y], [x, y + r]], true, null, 0, p.major_color)); }
      } else if (p.kind === 'polar') {
        const R = Math.min(W, H) / 2; for (let r = st, i = 1; r <= R + 1e-9; r += st, i++) { const pts = []; for (let k = 0; k <= 96; k++) pts.push([Math.cos(k / 96 * TAU) * r, Math.sin(k / 96 * TAU) * r]); L(pts, i % mj === 0 ? p.major_color : p.color, i % mj === 0 ? 2 : 1); }
        for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; L([[0, 0], [Math.cos(a) * R, Math.sin(a) * R]], k % 6 === 0 ? p.major_color : p.color, k % 6 === 0 ? 2 : 1); }
      } else if (p.kind === 'iso' || p.kind === 'tri') {
        const h = st * Math.sqrt(3) / 2;
        for (let y = -Math.floor(H / 2 / h) * h; y <= H / 2 + 1e-9; y += h) L([[-W / 2, y], [W / 2, y]], p.color, 1);
        for (const sgn of [1, -1]) for (let c = -W - H; c <= W + H; c += st) { const pts = [[c - sgn * H / Math.sqrt(3) / 2 * 1, -H / 2], [c + sgn * H / Math.sqrt(3) / 2, H / 2]].map(([x, y]) => [x, y]); const clip = clipSeg(pts[0], pts[1], W / 2, H / 2); if (clip) L(clip, p.color, 1); }
        if (p.kind === 'iso') for (let x = -Math.floor(W / 2 / st) * st; x <= W / 2 + 1e-9; x += st) L([[x, -H / 2], [x, H / 2]], p.color, 0.6);
      } else if (p.kind === 'hex') {
        const r = st, w = Math.sqrt(3) * r;
        for (let row = -Math.ceil(H / (1.5 * r)); row <= Math.ceil(H / (1.5 * r)); row++) for (let colm = -Math.ceil(W / w); colm <= Math.ceil(W / w); colm++) {
          const cx = colm * w + (row & 1 ? w / 2 : 0), cy = row * 1.5 * r; if (Math.abs(cx) > W / 2 - w / 2 || Math.abs(cy) > H / 2 - r) continue;
          const pts = []; for (let k = 0; k < 6; k++) pts.push([cx + Math.cos(Math.PI / 6 + k * TAU / 6) * r, cy + Math.sin(Math.PI / 6 + k * TAU / 6) * r]); out.push(P(pts, true, p.color, 1));
        }
      } else if (p.kind === 'log') {
        const decX = Math.max(1, Math.round(W / 2.5)), decY = Math.max(1, Math.round(H / 2.5)), x0 = -W / 2, y0 = H / 2;
        for (let d = 0; d < decX; d++) for (let m = 1; m <= 9; m++) { const x = x0 + (d + Math.log10(m)) / decX * W; L([[x, -H / 2], [x, H / 2]], m === 1 ? p.major_color : p.color, m === 1 ? 2 : 1); }
        for (let d = 0; d < decY; d++) for (let m = 1; m <= 9; m++) { const y = y0 - (d + Math.log10(m)) / decY * H; L([[-W / 2, y], [W / 2, y]], m === 1 ? p.major_color : p.color, m === 1 ? 2 : 1); }
        L([[W / 2, -H / 2], [W / 2, H / 2]], p.major_color, 2); L([[-W / 2, -H / 2], [W / 2, -H / 2]], p.major_color, 2);
      } else if (p.kind === 'line') {
        L([[-W / 2, 0], [W / 2, 0]], p.axis, 3); out.push(P([[W / 2, 0], [W / 2 - 0.2, -0.1], [W / 2 - 0.2, 0.1]], true, null, 0, p.axis));
        for (let i = 0, x = 0; x <= W / 2 - 0.3; i++, x = i * st) for (const sx of i ? [1, -1] : [1]) L([[sx * x, -0.1], [sx * x, 0.1]], p.axis, 2);
      }
      if (p.axes && p.kind !== 'line' && p.kind !== 'log') { L([[-W / 2, 0], [W / 2, 0]], p.axis, 3); L([[0, -H / 2], [0, H / 2]], p.axis, 3); }
      if (p.numbers && (p.kind === 'square' || p.kind === 'line' || p.kind === 'dots')) {
        const sz = 0.2; return out.concat([{ k: 'dyn', bb: [-W / 2, -H / 2, W / 2, H / 2], draw: (ctx, lt, pi, cf) => {
          ctx.save(); ctx.globalAlpha *= clamp(pi, 0, 1); const c = CF(cf, p.axis), stp = st * mj;
          for (let x = stp; x <= W / 2 - 0.2; x += stp) for (const sx of [1, -1]) txt(ctx, fmtN(sx * x / st), sx * x, 0.28, sz, c);
          if (p.kind !== 'line') for (let y = stp; y <= H / 2 - 0.1; y += stp) for (const sy of [1, -1]) txt(ctx, fmtN(-sy * y / st), -0.18, sy * y, sz, c, 'right');
          ctx.restore();
        } }]);
      }
      return out;
    }
  };
  const fmtN = v => (Math.round(v * 100) / 100).toString().replace('-', '−');
  function clipSeg(a, b, hw, hh) { // Liang–Barsky against the box ±hw, ±hh
    let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
    for (const [pp, q] of [[-dx, a[0] + hw], [dx, hw - a[0]], [-dy, a[1] + hh], [dy, hh - a[1]]]) { if (pp === 0) { if (q < 0) return null; continue; } const r = q / pp; if (pp < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; } }
    return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
  }

  /* ================= vector fields: charges, magnets, currents, gravity, or your own ================= */
  const FIELD_PRESETS = {
    dipole: [[-1.2, 0, 1], [1.2, 0, -1]], like: [[-1.2, 0, 1], [1.2, 0, 1]], single: [[0, 0, 1]], negative: [[0, 0, -1]], quad: [[-1, -1, 1], [1, -1, -1], [1, 1, 1], [-1, 1, -1]],
    plates: (() => { const o = []; for (let i = -6; i <= 6; i++) { o.push([i * 0.35, -1.2, 0.25]); o.push([i * 0.35, 1.2, -0.25]); } return o; })()
  };
  A.TYPES.field = {
    label: 'Vector field', icon: '⇶',
    defaults: { kind: 'electric', preset: 'dipole', w: 8, h: 5, arrows: true, lines: true, potential: false, flow: true, fx: 'y', fy: '-x', density: 18, color: '#58C4DD', pos: '#FC6255', neg: '#58C4DD' },
    fields: [['kind', 'Field', 'select', [['electric', 'Electric (charges)'], ['magnet', 'Magnetic (bar magnet)'], ['current', 'Magnetic (wires, current into / out of the page)'], ['gravity', 'Gravitational (masses)'], ['custom', 'Your own: F = (fx, fy)']]],
      ['preset', 'Arrangement', 'select', [['dipole', 'A dipole (+ and −)'], ['like', 'Two like charges'], ['single', 'One positive'], ['negative', 'One negative'], ['quad', 'Quadrupole'], ['plates', 'Parallel plates (capacitor)']], p => p.kind === 'electric' || p.kind === 'gravity' || p.kind === 'current'],
      ['fx', 'fx (use x and y)', 'text', null, p => p.kind === 'custom'], ['fy', 'fy (use x and y)', 'text', null, p => p.kind === 'custom'],
      ['w', 'Width', 'num', 0.5], ['h', 'Height', 'num', 0.5], ['arrows', 'Arrows', 'bool'], ['lines', 'Field lines', 'bool'], ['potential', 'Shade the potential', 'bool', null, p => p.kind === 'electric' || p.kind === 'gravity'], ['flow', 'Particles flowing along it', 'bool'], ['density', 'Arrows across', 'num', 1], ['color', 'Arrows and lines', 'color'], ['pos', 'Positive', 'color'], ['neg', 'Negative', 'color']],
    build: p => {
      const W = p.w, H = p.h;
      let fxF = null, fyF = null; if (p.kind === 'custom') { try { fxF = A.compileFn(p.fx, ['y']); fyF = A.compileFn(p.fy, ['y']); } catch (e) { fxF = fyF = null; } }
      const sources = () => p.kind === 'magnet' ? [[-1.1, 0, 1], [1.1, 0, -1]] : (FIELD_PRESETS[p.preset] || FIELD_PRESETS.dipole);
      // the field at a point (y down on screen, so the custom field flips y to read naturally)
      const E = (x, y) => {
        if (p.kind === 'custom') { if (!fxF) return [0, 0]; const V = { y: -y }; let a = +fxF(x, V), b = +fyF(x, V); return [isFinite(a) ? a : 0, isFinite(b) ? -b : 0]; }
        let ex = 0, ey = 0;
        for (const [sx, sy, q] of sources()) {
          const dx = x - sx, dy = y - sy, r2 = dx * dx + dy * dy + 0.004, r = Math.sqrt(r2);
          if (p.kind === 'current') { ex += -q * dy / r2; ey += q * dx / r2; }
          else if (p.kind === 'gravity') { ex -= Math.abs(q) * dx / (r2 * r); ey -= Math.abs(q) * dy / (r2 * r); }
          else { ex += q * dx / (r2 * r); ey += q * dy / (r2 * r); }
        }
        return [ex, ey];
      };
      const pot = (x, y) => { let v = 0; for (const [sx, sy, q] of sources()) v += (p.kind === 'gravity' ? -Math.abs(q) : q) / Math.sqrt((x - sx) ** 2 + (y - sy) ** 2 + 0.01); return v; };
      // field lines: traced from around each positive source (or from a grid of seeds for custom fields and currents)
      const lines = [];
      const trace = (x, y, dir) => { const pts = [[x, y]]; for (let k = 0; k < 600; k++) { const [a, b] = E(x, y), L = Math.hypot(a, b); if (L < 1e-6) break; x += dir * a / L * 0.04; y += dir * b / L * 0.04; if (Math.abs(x) > W / 2 || Math.abs(y) > H / 2) break; if (sources().some(([sx, sy, q]) => (x - sx) ** 2 + (y - sy) ** 2 < 0.01 && k > 3) && p.kind !== 'custom' && p.kind !== 'current') { pts.push([x, y]); break; } pts.push([x, y]); } return pts; };
      if (p.lines) {
        if (p.kind === 'electric' || p.kind === 'magnet' || p.kind === 'gravity') { const S0 = sources(), pos = S0.filter(s => p.kind === 'gravity' ? true : s[2] > 0), dir = p.kind === 'gravity' ? -1 : 1; const per = p.preset === 'plates' ? 2 : 16; for (const [sx, sy] of pos) for (let k = 0; k < per; k++) { const a = (k + 0.5) / per * TAU; lines.push(trace(sx + Math.cos(a) * 0.12, sy + Math.sin(a) * 0.12, dir)); } if (S0.every(s => s[2] < 0) && p.kind === 'electric') for (const [sx, sy] of S0) for (let k = 0; k < 16; k++) { const a = (k + 0.5) / 16 * TAU; lines.push(trace(sx + Math.cos(a) * 0.12, sy + Math.sin(a) * 0.12, -1)); } }
        else if (p.kind === 'current') { for (const [sx, sy] of sources().slice(0, 4)) for (let r = 0.35; r < Math.min(W, H) / 2; r += 0.45) lines.push(trace(sx + r, sy, 1).slice(0, 400)); }
        else for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const x = -W / 2 + (i + 0.5) / 9 * W, y = -H / 2 + (j + 0.5) / 5 * H; lines.push(trace(x, y, 1).slice(0, 120)); }
      }
      const flowSeeds = []; { const r = seeded(9); for (let i = 0; i < 70; i++) flowSeeds.push([(r() - 0.5) * W, (r() - 0.5) * H, r()]); }
      let potImg = null;
      return [{ k: 'dyn', bb: [-W / 2, -H / 2, W / 2, H / 2], draw: (ctx, lt, pi, cf) => {
        ctx.save(); ctx.globalAlpha *= clamp(pi, 0, 1); ctx.beginPath(); ctx.rect(-W / 2, -H / 2, W, H); ctx.clip();
        const c = CF(cf, p.color);
        if (p.potential && (p.kind === 'electric' || p.kind === 'gravity')) {
          if (!potImg) { potImg = document.createElement('canvas'); const n = 120, m = Math.round(n * H / W); potImg.width = n; potImg.height = m; const x = potImg.getContext('2d'), im = x.createImageData(n, m);
            for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const v = pot(-W / 2 + (i + 0.5) / n * W, -H / 2 + (j + 0.5) / m * H), u = Math.tanh(v * 0.6), o = (i + n * j) * 4, a = rgbOf(CF(cf, p.pos)), b = rgbOf(CF(cf, p.neg)), cc = u > 0 ? a : b, k = Math.abs(u) * 0.55; const band = Math.abs(Math.sin(v * 6)) < 0.08 ? 0.25 : 0; for (let q = 0; q < 3; q++) im.data[o + q] = 11 + (cc[q] - 11) * (k + band); im.data[o + 3] = 255; }
            x.putImageData(im, 0, 0); }
          ctx.imageSmoothingEnabled = true; ctx.drawImage(potImg, -W / 2, -H / 2, W, H);
        }
        if (p.lines) { ctx.strokeStyle = c; ctx.lineWidth = 0.02; ctx.globalAlpha *= 0.85; for (const L of lines) { if (L.length < 2) continue; ctx.beginPath(); L.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); } ctx.globalAlpha /= 0.85; }
        if (p.arrows) { const n = clamp(Math.round(p.density), 6, 40), st = W / n; for (let x = -W / 2 + st / 2; x < W / 2; x += st) for (let y = -H / 2 + st / 2; y < H / 2; y += st) { const [a, b] = E(x, y), L = Math.hypot(a, b); if (!L) continue; const len = st * 0.85 * clamp(Math.log1p(L * 4) / 2, 0.45, 1); ctx.globalAlpha = clamp(pi, 0, 1) * clamp(0.55 + Math.log1p(L) * 0.4, 0.55, 1); arrow(ctx, x - a / L * len / 2, y - b / L * len / 2, x + a / L * len / 2, y + b / L * len / 2, c, 0.016, st * 0.22); } ctx.globalAlpha = clamp(pi, 0, 1); }
        if (p.flow) { const t = Math.max(0, lt); ctx.fillStyle = CF(cf, 'WHITE'); for (const [sx0, sy0, ph] of flowSeeds) { let x = sx0, y = sy0; const steps = Math.floor(((t * 0.6 + ph * 3) % 3) / 0.04); for (let k = 0; k < steps; k++) { const [a, b] = E(x, y), L = Math.hypot(a, b); if (L < 1e-6) break; x += a / L * 0.04; y += b / L * 0.04; } if (Math.abs(x) < W / 2 && Math.abs(y) < H / 2) { ctx.beginPath(); ctx.arc(x, y, 0.035, 0, TAU); ctx.fill(); } } }
        // the sources themselves
        if (p.kind === 'magnet') { ctx.fillStyle = CF(cf, p.pos); ctx.fillRect(-1.3, -0.3, 1.3, 0.6); ctx.fillStyle = CF(cf, p.neg); ctx.fillRect(0, -0.3, 1.3, 0.6); txt(ctx, 'N', -0.65, 0, 0.32, '#fff', 'center', 700); txt(ctx, 'S', 0.65, 0, 0.32, '#fff', 'center', 700); }
        else if (p.kind !== 'custom') for (const [sx, sy, q] of sources()) {
          const pc = CF(cf, q > 0 ? p.pos : p.neg), r = p.preset === 'plates' ? 0.1 : 0.2; ctx.fillStyle = pc; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
          if (p.preset !== 'plates') txt(ctx, p.kind === 'current' ? (q > 0 ? '⊙' : '⊗') : p.kind === 'gravity' ? 'm' : q > 0 ? '+' : '−', sx, sy + 0.01, 0.3, '#fff', 'center', 700);
        }
        ctx.restore();
      } }];
    }
  };

  /* ---------- tables of units and constants, for the Insert menu ---------- */
  window.PsiPhysicsTables = {
    base: 'Quantity,Unit,Symbol,Defined by fixing\nTime,second,s,caesium-133 frequency ΔνCs\nLength,metre,m,speed of light c\nMass,kilogram,kg,Planck constant h\nElectric current,ampere,A,elementary charge e\nTemperature,kelvin,K,Boltzmann constant k\nAmount of substance,mole,mol,Avogadro constant N_A\nLuminous intensity,candela,cd,luminous efficacy K_cd',
    derived: 'Quantity,Unit,Symbol,In base units\nForce,newton,N,kg·m·s⁻²\nEnergy,joule,J,kg·m²·s⁻²\nPower,watt,W,kg·m²·s⁻³\nPressure,pascal,Pa,kg·m⁻¹·s⁻²\nFrequency,hertz,Hz,s⁻¹\nCharge,coulomb,C,A·s\nVoltage,volt,V,kg·m²·s⁻³·A⁻¹\nResistance,ohm,Ω,kg·m²·s⁻³·A⁻²\nCapacitance,farad,F,kg⁻¹·m⁻²·s⁴·A²\nMagnetic flux density,tesla,T,kg·s⁻²·A⁻¹\nMagnetic flux,weber,Wb,kg·m²·s⁻²·A⁻¹\nInductance,henry,H,kg·m²·s⁻²·A⁻²\nRadioactivity,becquerel,Bq,s⁻¹\nAbsorbed dose,gray,Gy,m²·s⁻²',
    prefixes: 'Prefix,Symbol,Factor\nquetta,Q,10³⁰\nronna,R,10²⁷\nyotta,Y,10²⁴\nzetta,Z,10²¹\nexa,E,10¹⁸\npeta,P,10¹⁵\ntera,T,10¹²\ngiga,G,10⁹\nmega,M,10⁶\nkilo,k,10³\nmilli,m,10⁻³\nmicro,µ,10⁻⁶\nnano,n,10⁻⁹\npico,p,10⁻¹²\nfemto,f,10⁻¹⁵\natto,a,10⁻¹⁸\nzepto,z,10⁻²¹\nyocto,y,10⁻²⁴\nronto,r,10⁻²⁷\nquecto,q,10⁻³⁰',
    constants: 'Constant,Symbol,Value\nSpeed of light,c,299 792 458 m/s (exact)\nPlanck constant,h,6.626 070 15 × 10⁻³⁴ J·s (exact)\nElementary charge,e,1.602 176 634 × 10⁻¹⁹ C (exact)\nBoltzmann constant,k,1.380 649 × 10⁻²³ J/K (exact)\nAvogadro constant,N_A,6.022 140 76 × 10²³ mol⁻¹ (exact)\nGravitational constant,G,6.674 30 × 10⁻¹¹ m³·kg⁻¹·s⁻²\nElectron mass,mₑ,9.109 383 7 × 10⁻³¹ kg\nProton mass,mₚ,1.672 621 9 × 10⁻²⁷ kg\nVacuum permittivity,ε₀,8.854 187 8 × 10⁻¹² F/m\nFine-structure constant,α,1 ⁄ 137.035 999'
  };
})();
