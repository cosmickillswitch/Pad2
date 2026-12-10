/* Psi Phi Studio · the sticker pack: animated effect stickers (fire, water, air, sound, music and more).
   New stickers only ever need this one file: add a kind to FX and a line to PACK at the bottom.
   Each kind draws itself at time t, so it loops, scrubs and exports like everything else. */
(function () {
  'use strict';
  const A = window.Animath; if (!A || !A.TYPES) return;
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const col = c => A.color(c) || c || '#FFFFFF';
  // a fixed random number for particle i (so every frame agrees with the last)
  const rnd = (i, k) => { const x = Math.sin(i * 127.1 + (k || 0) * 311.7) * 43758.5453; return x - Math.floor(x); };
  const rgba = (hex, a) => { const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };
  const hexOf = c => { c = col(c); return /^#[0-9a-f]{6}/i.test(c) ? c : '#FFFFFF'; };

  function note(ctx, x, y, s, kind, c) {
    // a music note drawn as shapes: head, stem, and flags or a beam
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 0.09; ctx.lineCap = 'round';
    const head = (hx, hy) => { ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.4); ctx.beginPath(); ctx.ellipse(0, 0, 0.22, 0.15, 0, 0, TAU); ctx.fill(); ctx.restore(); };
    if (kind === 2) { head(-0.3, 0.3); head(0.3, 0.2); ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(-0.11, 0.25); ctx.lineTo(-0.11, -0.55); ctx.moveTo(0.49, 0.15); ctx.lineTo(0.49, -0.65); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-0.14, -0.55); ctx.lineTo(0.52, -0.65); ctx.lineTo(0.52, -0.5); ctx.lineTo(-0.14, -0.4); ctx.closePath(); ctx.fill(); }
    else { head(0, 0.3); ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(0.19, 0.25); ctx.lineTo(0.19, -0.55); ctx.stroke(); if (kind === 1) { ctx.beginPath(); ctx.moveTo(0.19, -0.55); ctx.quadraticCurveTo(0.5, -0.35, 0.42, -0.05); ctx.quadraticCurveTo(0.42, -0.3, 0.19, -0.35); ctx.fill(); } }
    ctx.restore();
  }

  // a jagged electric bolt from a to b (midpoint displacement); seed changes it, so it can flicker
  function boltPts(a, b, rough, seed, depth) {
    let pts = [a, b];
    for (let d = 0; d < (depth || 6); d++) {
      const out = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i], p1 = pts[i + 1], mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy), off = (rnd(seed * 97 + d * 13 + i, 5) - 0.5) * L * rough; out.push([mx - dy / (L || 1) * off, my + dx / (L || 1) * off], p1); }
      pts = out;
    }
    return pts;
  }
  function glowLine(ctx, pts, core, glow, w) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [lw, c] of [[w * 6, rgba(glow, 0.12)], [w * 3, rgba(glow, 0.3)], [w, core]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
    ctx.restore();
  }

  // each kind: draw(ctx, t, size, colour, intensity); y points down; the sticker sits in a box size wide and size tall around (0, 0)
  const FX = {
    fire(ctx, t, S, c, k) {
      ctx.globalCompositeOperation = 'lighter';
      const n = Math.round(90 * k);
      for (let i = 0; i < n; i++) {
        const life = 0.9 + rnd(i) * 0.6, u = ((t * 1.1 + rnd(i, 1) * life) % life) / life, x0 = (rnd(i, 2) - 0.5) * S * 0.45 * (1 - u * 0.7);
        const x = x0 + Math.sin(t * 6 + i) * S * 0.03 * u, y = S * 0.45 - u * S * 0.9 * (0.7 + rnd(i, 3) * 0.4), r = S * (0.13 * (1 - u) + 0.03);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r), hot = u < 0.25 ? '#fff6c8' : u < 0.55 ? '#ffb23e' : '#ff4a1c';
        g.addColorStop(0, rgba(c ? hexOf(c) : hot, 0.55 * (1 - u))); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    },
    candle(ctx, t, S, c, k) {
      ctx.fillStyle = '#f3ead8'; ctx.fillRect(-S * 0.1, S * 0.05, S * 0.2, S * 0.45); ctx.strokeStyle = '#333'; ctx.lineWidth = S * 0.015; ctx.beginPath(); ctx.moveTo(0, S * 0.05); ctx.lineTo(0, -S * 0.02); ctx.stroke();
      const fl = 1 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.04, sway = Math.sin(t * 3.1) * S * 0.015;
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(0, -S * 0.12, 0, 0, -S * 0.12, S * 0.45); halo.addColorStop(0, 'rgba(255,190,90,.35)'); halo.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, -S * 0.12, S * 0.45, 0, TAU); ctx.fill();
      for (const [w, h, cc] of [[0.09, 0.26, '#ff8a2a'], [0.06, 0.2, '#ffd36b'], [0.03, 0.11, '#fffbe6']]) { ctx.fillStyle = cc; ctx.beginPath(); ctx.moveTo(sway * 2, -S * (0.02 + h * fl)); ctx.bezierCurveTo(S * w, -S * 0.1, S * w, 0, 0, S * 0.01); ctx.bezierCurveTo(-S * w, 0, -S * w, -S * 0.1, sway * 2, -S * (0.02 + h * fl)); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
    },
    explosion(ctx, t, S, c, k) {
      const P = 2.2, u = (t % P) / P, e = 1 - Math.pow(1 - Math.min(1, u * 2.2), 3);
      ctx.globalCompositeOperation = 'lighter';
      const R = S * 0.48 * e; const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(0.01, R)); g.addColorStop(0, rgba('#fff3c4', 0.9 * (1 - u))); g.addColorStop(0.4, rgba('#ff9a2e', 0.7 * (1 - u))); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, Math.max(0.01, R), 0, TAU); ctx.fill();
      for (let i = 0; i < 40 * k; i++) { const a = rnd(i) * TAU, d = S * 0.5 * e * (0.6 + rnd(i, 1) * 0.6); ctx.fillStyle = rgba(i % 3 ? '#ffcf5a' : '#ff5a2a', 1 - u); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d + u * u * S * 0.2, S * 0.02 * (1 - u), 0, TAU); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
    },
    waves(ctx, t, S, c, k) {
      const base = hexOf(c || '#2f8fd8');
      for (let L = 0; L < 4; L++) {
        const y0 = -S * 0.15 + L * S * 0.13, amp = S * (0.05 - L * 0.006), sp = 1.2 + L * 0.35, f = 5 + L;
        ctx.fillStyle = rgba(base, 0.45 + L * 0.15); ctx.beginPath(); ctx.moveTo(-S / 2, S / 2);
        for (let i = 0; i <= 60; i++) { const x = -S / 2 + i / 60 * S, y = y0 + Math.sin(x / S * f + t * sp + L) * amp + Math.sin(x / S * f * 2.1 - t * sp * 0.7) * amp * 0.35; ctx.lineTo(x, y); }
        ctx.lineTo(S / 2, S / 2); ctx.closePath(); ctx.fill();
        if (L === 0) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = S * 0.012; ctx.beginPath(); for (let i = 0; i <= 60; i++) { const x = -S / 2 + i / 60 * S, y = y0 + Math.sin(x / S * f + t * sp) * amp + Math.sin(x / S * f * 2.1 - t * sp * 0.7) * amp * 0.35; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      }
    },
    splash(ctx, t, S, c, k) {
      const base = hexOf(c || '#6ec3ff'), P = 1.6, u = (t % P) / P;
      ctx.fillStyle = rgba(base, 0.35); ctx.beginPath(); ctx.ellipse(0, S * 0.38, S * 0.45, S * 0.07, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 26 * k; i++) { const a = -Math.PI / 2 + (rnd(i) - 0.5) * 2.2, v = S * (1.1 + rnd(i, 1) * 0.8), tt = u * 0.9, x = Math.cos(a) * v * tt * 0.6, y = S * 0.35 + Math.sin(a) * v * tt + 2.6 * S * tt * tt; if (y > S * 0.4) continue; ctx.fillStyle = rgba(base, 0.9); ctx.beginPath(); ctx.ellipse(x, y, S * 0.025, S * 0.035, a + Math.PI / 2, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = rgba('#ffffff', 0.8 * (1 - u)); ctx.lineWidth = S * 0.012; ctx.beginPath(); ctx.ellipse(0, S * 0.38, S * 0.45 * u, S * 0.07 * u, 0, 0, TAU); ctx.stroke();
    },
    rain(ctx, t, S, c, k) {
      const base = hexOf(c || '#9fd3ff'); ctx.strokeStyle = rgba(base, 0.75); ctx.lineWidth = S * 0.01; ctx.lineCap = 'round';
      for (let i = 0; i < 70 * k; i++) { const x = (rnd(i) - 0.5) * S, sp = 1.4 + rnd(i, 1), y = -S / 2 + (((t * sp + rnd(i, 2)) % 1) * S); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - S * 0.02, y + S * 0.07); ctx.stroke(); }
    },
    drip(ctx, t, S, c, k) {
      const base = hexOf(c || '#6ec3ff'), P = 1.8, u = (t % P) / P, fall = Math.min(1, u / 0.5);
      if (u < 0.5) { const y = -S * 0.45 + fall * fall * S * 0.8; ctx.fillStyle = base; ctx.beginPath(); ctx.moveTo(0, y - S * 0.07); ctx.quadraticCurveTo(S * 0.05, y, 0, y + S * 0.04); ctx.quadraticCurveTo(-S * 0.05, y, 0, y - S * 0.07); ctx.fill(); }
      for (let r = 0; r < 3; r++) { const v = (u - 0.5) * 2 - r * 0.18; if (v <= 0 || v > 1) continue; ctx.strokeStyle = rgba(base, 1 - v); ctx.lineWidth = S * 0.012; ctx.beginPath(); ctx.ellipse(0, S * 0.38, S * 0.45 * v, S * 0.08 * v, 0, 0, TAU); ctx.stroke(); }
    },
    bubbles(ctx, t, S, c, k) {
      const base = hexOf(c || '#bfe9ff');
      for (let i = 0; i < 24 * k; i++) { const sp = 0.25 + rnd(i) * 0.35, u = (t * sp + rnd(i, 1)) % 1, r = S * (0.02 + rnd(i, 2) * 0.05), x = (rnd(i, 3) - 0.5) * S * 0.8 + Math.sin(t * 2 + i) * S * 0.03, y = S / 2 - u * S; ctx.globalAlpha *= 1 - u * 0.6; ctx.strokeStyle = rgba(base, 0.9); ctx.lineWidth = S * 0.008; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, TAU); ctx.fill(); ctx.globalAlpha /= 1 - u * 0.6; }
    },
    wind(ctx, t, S, c, k) {
      const base = hexOf(c || '#dfe8f2'); ctx.lineCap = 'round';
      for (let i = 0; i < 9 * k; i++) {
        const y0 = (rnd(i) - 0.5) * S * 0.8, sp = 0.7 + rnd(i, 1) * 0.6, u = (t * sp + rnd(i, 2)) % 1, len = S * (0.3 + rnd(i, 3) * 0.35), x1 = -S / 2 + u * (S + len), x0 = x1 - len;
        ctx.strokeStyle = rgba(base, Math.sin(Math.PI * u) * 0.9); ctx.lineWidth = S * 0.018; ctx.beginPath();
        for (let j = 0; j <= 20; j++) { const x = x0 + j / 20 * len, y = y0 + Math.sin(x / S * 7 + t * 2 + i) * S * 0.03; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        if (i % 3 === 0) { const r = S * 0.05; ctx.arc(x1 + r * 0.2, y0 - r + Math.sin(x1 / S * 7 + t * 2 + i) * S * 0.03, r, Math.PI / 2, -Math.PI * 0.9, true); }
        ctx.stroke();
      }
    },
    blow(ctx, t, S, c, k) {
      // a puff of breath (or a fan): a cone of air streaming to the right
      const base = hexOf(c || '#e8f2ff'); ctx.lineCap = 'round';
      for (let i = 0; i < 16 * k; i++) { const a = (rnd(i) - 0.5) * 0.7, u = (t * (0.9 + rnd(i, 1) * 0.5) + rnd(i, 2)) % 1, d0 = S * 0.05 + u * S * 0.75, d1 = d0 + S * 0.14; ctx.strokeStyle = rgba(base, (1 - u) * 0.9); ctx.lineWidth = S * 0.014; ctx.beginPath(); ctx.moveTo(-S * 0.45 + Math.cos(a) * d0, Math.sin(a) * d0); ctx.lineTo(-S * 0.45 + Math.cos(a) * d1, Math.sin(a) * d1); ctx.stroke(); }
    },
    swirl(ctx, t, S, c, k) {
      const base = hexOf(c || '#cfe3f7'); ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = rgba(base, 0.85 - i * 0.15); ctx.lineWidth = S * 0.018; ctx.beginPath(); for (let j = 0; j <= 80; j++) { const a = j / 80 * TAU * 1.6 - t * (1.5 + i * 0.3) + i * 1.6, r = S * (0.08 + j / 80 * 0.34); j ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.65) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.65); } ctx.stroke(); }
    },
    tornado(ctx, t, S, c, k) {
      const base = hexOf(c || '#b9c3cf');
      for (let i = 0; i < 18; i++) { const v = i / 17, y = S / 2 - v * S, r = S * (0.05 + v * v * 0.4), sx = Math.sin(t * 2 + v * 3) * S * 0.06 * v; ctx.strokeStyle = rgba(base, 0.4 + v * 0.4); ctx.lineWidth = S * 0.014; ctx.beginPath(); ctx.ellipse(sx, y, r, r * 0.22, 0, (t * 4 + i) % TAU, (t * 4 + i) % TAU + Math.PI * 1.4); ctx.stroke(); }
    },
    soundwaves(ctx, t, S, c, k) {
      // a speaker sending out rings of sound
      const base = hexOf(c || '#ffffff');
      ctx.fillStyle = '#9aa3b2'; ctx.beginPath(); ctx.moveTo(-S * 0.42, -S * 0.08); ctx.lineTo(-S * 0.32, -S * 0.08); ctx.lineTo(-S * 0.2, -S * 0.2); ctx.lineTo(-S * 0.2, S * 0.2); ctx.lineTo(-S * 0.32, S * 0.08); ctx.lineTo(-S * 0.42, S * 0.08); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 5; i++) { const u = ((t * 0.8 + i / 5) % 1), r = S * (0.1 + u * 0.55); ctx.strokeStyle = rgba(base, 1 - u); ctx.lineWidth = S * 0.022; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-S * 0.2, 0, r, -0.7, 0.7); ctx.stroke(); }
    },
    rings(ctx, t, S, c, k) {
      const base = hexOf(c || '#58C4DD');
      for (let i = 0; i < 6; i++) { const u = ((t * 0.6 + i / 6) % 1); ctx.strokeStyle = rgba(base, 1 - u); ctx.lineWidth = S * 0.015 * (1 - u * 0.5); ctx.beginPath(); ctx.arc(0, 0, S * 0.48 * u, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = base; ctx.beginPath(); ctx.arc(0, 0, S * 0.03, 0, TAU); ctx.fill();
    },
    waveform(ctx, t, S, c, k) {
      const base = hexOf(c || '#83C167'); ctx.strokeStyle = base; ctx.lineWidth = S * 0.016; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let i = 0; i <= 160; i++) { const x = -S / 2 + i / 160 * S, u = i / 160, env = Math.sin(Math.PI * u), y = env * S * 0.18 * (Math.sin(u * 40 - t * 8) * 0.6 + Math.sin(u * 97 - t * 13) * 0.3 + Math.sin(u * 13 + t * 3) * 0.4) * (0.6 + 0.4 * Math.sin(t * 2.3)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    },
    equaliser(ctx, t, S, c, k) {
      const n = 12, w = S / n;
      for (let i = 0; i < n; i++) { const h = S * (0.15 + 0.75 * Math.abs(Math.sin(t * (2 + rnd(i) * 3) + i * 1.3) * (0.5 + 0.5 * Math.sin(t * 1.1 + i)))), segs = Math.max(1, Math.round(h / (S * 0.06)));
        for (let s = 0; s < segs; s++) { const v = s / 12; ctx.fillStyle = c ? hexOf(c) : v < 0.5 ? '#83C167' : v < 0.8 ? '#F7C948' : '#FC6255'; ctx.fillRect(-S / 2 + i * w + w * 0.12, S / 2 - (s + 1) * S * 0.06, w * 0.76, S * 0.045); } }
    },
    notes(ctx, t, S, c, k) {
      const base = hexOf(c || '#ffffff');
      for (let i = 0; i < 7 * k; i++) { const sp = 0.25 + rnd(i) * 0.2, u = (t * sp + rnd(i, 1)) % 1, x = (rnd(i, 2) - 0.5) * S * 0.7 + Math.sin(t * 1.8 + i * 2) * S * 0.08, y = S * 0.45 - u * S * 0.95; ctx.save(); ctx.globalAlpha *= Math.sin(Math.PI * u); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + i) * 0.25); note(ctx, 0, 0, S * (0.09 + rnd(i, 3) * 0.05), i % 3, i % 4 === 3 ? '#F7C948' : base); ctx.restore(); }
    },
    stave(ctx, t, S, c, k) {
      // a stave with notes scrolling past, bobbing to the beat
      const base = hexOf(c || '#ffffff'), gap = S * 0.07; ctx.strokeStyle = rgba(base, 0.8); ctx.lineWidth = S * 0.006;
      for (let l = 0; l < 5; l++) { ctx.beginPath(); ctx.moveTo(-S / 2, (l - 2) * gap); ctx.lineTo(S / 2, (l - 2) * gap); ctx.stroke(); }
      ctx.save(); ctx.beginPath(); ctx.rect(-S / 2, -S / 2, S, S); ctx.clip();
      for (let i = -2; i < 10; i++) { const x = S / 2 - ((t * 0.18 * S + i * S * 0.16) % (S * 1.6)) + S * 0.3, step = Math.floor(rnd(i + Math.floor(t * 0.18 * S / (S * 1.6)) * 13) * 7) - 3, bob = Math.abs(Math.sin(t * 4 + i)) * gap * 0.3; note(ctx, x, step * gap / 2 - gap * 0.6 - bob, gap * 1.6, i % 3, base); }
      ctx.restore();
    },
    sparkles(ctx, t, S, c, k) {
      const base = hexOf(c || '#ffe680');
      for (let i = 0; i < 14 * k; i++) { const P = 1 + rnd(i) * 1.2, u = ((t + rnd(i, 1) * P) % P) / P, s = Math.sin(Math.PI * u) * S * (0.05 + rnd(i, 2) * 0.06), x = (rnd(i, 3) - 0.5) * S * 0.9, y = (rnd(i, 4) - 0.5) * S * 0.9; if (s <= 0) continue; ctx.fillStyle = base; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill(); }
    },
    lightning(ctx, t, S, c, k) {
      const P = 1.4, u = (t % P) / P, seed = Math.floor(t / P); if (u > 0.35) return;
      const flash = u < 0.08 ? 1 : (0.35 - u) / 0.27, base = hexOf(c || '#cfe6ff');
      ctx.strokeStyle = rgba(base, flash); ctx.lineWidth = S * 0.025; ctx.lineJoin = 'round'; ctx.shadowColor = base; ctx.shadowBlur = 12;
      const bolt = (x, y, len, ang, d) => { ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 8; j++) { x += Math.cos(ang) * len / 8 + (rnd(seed * 31 + j + d * 7) - 0.5) * S * 0.12; y += Math.sin(ang) * len / 8; ctx.lineTo(x, y); if (d < 2 && rnd(seed + j * 3 + d) > 0.82) { const sx = x, sy = y; ctx.stroke(); ctx.lineWidth *= 0.6; bolt(sx, sy, len * 0.4, ang + (rnd(seed + j) - 0.5) * 1.4, d + 1); ctx.lineWidth /= 0.6; ctx.beginPath(); ctx.moveTo(x, y); } } ctx.stroke(); };
      bolt(0, -S / 2, S, Math.PI / 2, 0); ctx.shadowBlur = 0;
    },
    smoke(ctx, t, S, c, k) {
      const base = hexOf(c || '#9aa0aa');
      for (let i = 0; i < 18 * k; i++) { const u = (t * 0.35 + rnd(i)) % 1, x = Math.sin(t * 0.8 + i) * S * 0.08 * u + (rnd(i, 1) - 0.5) * S * 0.1, y = S * 0.45 - u * S * 0.9, r = S * (0.05 + u * 0.2); const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(base, 0.35 * (1 - u))); g.addColorStop(1, rgba(base, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    },
    snow(ctx, t, S, c, k) {
      const base = hexOf(c || '#ffffff');
      for (let i = 0; i < 50 * k; i++) { const sp = 0.12 + rnd(i) * 0.15, u = (t * sp + rnd(i, 1)) % 1, x = (rnd(i, 2) - 0.5) * S + Math.sin(t * 1.3 + i) * S * 0.04, y = -S / 2 + u * S; ctx.fillStyle = rgba(base, 0.9); ctx.beginPath(); ctx.arc(x, y, S * (0.006 + rnd(i, 3) * 0.012), 0, TAU); ctx.fill(); }
    },
    strike(ctx, t, S, c, k) {
      // a lightning strike from the cloud to the ground: flash, main bolt with branches, afterglow
      const P = 2.4, u = (t % P) / P, seed = Math.floor(t / P) * 7 + 3, glow = hexOf(c || '#b9d8ff');
      ctx.fillStyle = 'rgba(70,76,92,.9)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-S * 0.42 + i * S * 0.14, -S * 0.44 + Math.sin(i * 2.1) * S * 0.03, S * 0.1, 0, TAU); ctx.fill(); }
      if (u < 0.3) {
        const on = u < 0.04 || (u > 0.08 && u < 0.14) || (u > 0.2 && u < 0.24);
        if (on) { ctx.fillStyle = rgba(glow, 0.18); ctx.fillRect(-S / 2, -S / 2, S, S); }
        const a = [(rnd(seed) - 0.5) * S * 0.3, -S * 0.38], b = [(rnd(seed, 1) - 0.5) * S * 0.4, S * 0.46], main = boltPts(a, b, 0.35, seed, 6), f = on ? 1 : 0.45;
        glowLine(ctx, main, rgba('#ffffff', f), glow, S * 0.012);
        for (let j = 0; j < 4 * k; j++) { const at = main[Math.floor(main.length * (0.15 + rnd(seed, j + 2) * 0.55))], end = [at[0] + (rnd(seed, j + 9) - 0.5) * S * 0.45, at[1] + S * (0.1 + rnd(seed, j + 11) * 0.2)]; glowLine(ctx, boltPts(at, end, 0.4, seed + j * 5, 4), rgba('#ffffff', f * 0.7), glow, S * 0.006); }
        ctx.fillStyle = rgba(glow, 0.5 * f); ctx.beginPath(); ctx.ellipse(b[0], S * 0.46, S * 0.12, S * 0.025, 0, 0, TAU); ctx.fill();
      }
    },
    plasma(ctx, t, S, c, k) {
      // a plasma globe: glass sphere, a glowing electrode, purple filaments wandering to the glass
      const R = S * 0.36, cy = -S * 0.08, glow = hexOf(c || '#d07bff');
      ctx.fillStyle = '#20232b'; ctx.beginPath(); ctx.moveTo(-S * 0.22, S * 0.48); ctx.lineTo(S * 0.22, S * 0.48); ctx.lineTo(S * 0.13, cy + R * 0.92); ctx.lineTo(-S * 0.13, cy + R * 0.92); ctx.closePath(); ctx.fill();
      const g = ctx.createRadialGradient(0, cy, 0, 0, cy, R); g.addColorStop(0, rgba(glow, 0.18)); g.addColorStop(1, rgba('#1a1030', 0.55)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, cy, R, 0, TAU); ctx.fill();
      for (let i = 0; i < 9 * k; i++) {
        const a = rnd(i) * TAU + t * (0.4 + rnd(i, 1) * 0.6) * (i % 2 ? 1 : -1) + Math.sin(t * 1.3 + i) * 0.5, end = [Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97];
        const pts = []; for (let j = 0; j <= 16; j++) { const v = j / 16, w = Math.sin(v * Math.PI) * S * 0.04 * Math.sin(t * 5 + i * 3 + j * 0.7); pts.push([end[0] * v - Math.sin(a) * w, cy + (end[1] - cy) * v + Math.cos(a) * w]); }
        glowLine(ctx, pts, rgba('#ffe9ff', 0.85), glow, S * 0.006);
        ctx.fillStyle = rgba(glow, 0.6); ctx.beginPath(); ctx.arc(end[0], end[1], S * 0.02, 0, TAU); ctx.fill();
      }
      const core = ctx.createRadialGradient(0, cy, 0, 0, cy, S * 0.08); core.addColorStop(0, '#ffffff'); core.addColorStop(0.4, rgba(glow, 0.9)); core.addColorStop(1, rgba(glow, 0)); ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, cy, S * 0.08, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = S * 0.008; ctx.beginPath(); ctx.arc(0, cy, R, 0, TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = S * 0.02; ctx.beginPath(); ctx.arc(0, cy, R * 0.82, -2.6, -1.9); ctx.stroke();
    },
    tesla(ctx, t, S, c, k) {
      // a Tesla coil: base, copper secondary, a toroid on top, arcs crackling out into the air
      const glow = hexOf(c || '#a9c8ff'), top = -S * 0.12;
      ctx.fillStyle = '#2a2e38'; ctx.fillRect(-S * 0.2, S * 0.4, S * 0.4, S * 0.08);
      const cu = ctx.createLinearGradient(-S * 0.06, 0, S * 0.06, 0); cu.addColorStop(0, '#8a4b1f'); cu.addColorStop(0.5, '#e09a5a'); cu.addColorStop(1, '#7a3f18'); ctx.fillStyle = cu; ctx.fillRect(-S * 0.06, top + S * 0.05, S * 0.12, S * 0.35);
      ctx.strokeStyle = 'rgba(60,25,8,.6)'; ctx.lineWidth = S * 0.003; for (let y = top + S * 0.06; y < S * 0.4; y += S * 0.012) { ctx.beginPath(); ctx.moveTo(-S * 0.06, y); ctx.lineTo(S * 0.06, y); ctx.stroke(); }
      const tg = ctx.createLinearGradient(0, top - S * 0.05, 0, top + S * 0.05); tg.addColorStop(0, '#e6e9ef'); tg.addColorStop(1, '#7c8494'); ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(0, top, S * 0.17, S * 0.055, 0, 0, TAU); ctx.fill();
      const seed = Math.floor(t * 14);
      for (let i = 0; i < 5 * k; i++) { if (rnd(seed, i + 40) < 0.3) continue; const a = -Math.PI * (0.05 + rnd(seed, i) * 0.9), L = S * (0.22 + rnd(seed, i + 7) * 0.25), from = [Math.cos(a) * S * 0.16, top + Math.sin(a) * S * 0.04], to = [from[0] + Math.cos(a) * L, from[1] + Math.sin(a) * L]; const pts = boltPts(from, to, 0.45, seed * 5 + i, 5); glowLine(ctx, pts, 'rgba(255,255,255,.95)', glow, S * 0.007); for (let j = 0; j < 2; j++) { const at = pts[Math.floor(pts.length * (0.4 + rnd(seed, i * 3 + j) * 0.5))]; glowLine(ctx, boltPts(at, [at[0] + (rnd(seed, i + j + 20) - 0.5) * S * 0.2, at[1] - rnd(seed, i + j + 30) * S * 0.12], 0.5, seed + i + j * 9, 3), 'rgba(255,255,255,.7)', glow, S * 0.004); } }
    },
    arc(ctx, t, S, c, k) {
      // an electric arc jumping between two electrodes
      const glow = hexOf(c || '#9fd0ff'), seed = Math.floor(t * 18);
      for (const sx of [-1, 1]) { ctx.fillStyle = '#9aa3b2'; ctx.fillRect(sx * S * 0.46 - S * 0.04, -S * 0.04, S * 0.08, S * 0.08); ctx.fillStyle = '#6b7383'; ctx.fillRect(sx * S * 0.5 - (sx > 0 ? 0 : S * 0.0) - S * 0.02, -S * 0.12, S * 0.04, S * 0.24); }
      for (let i = 0; i < 2 + k; i++) glowLine(ctx, boltPts([-S * 0.42, 0], [S * 0.42, 0], 0.3, seed * 3 + i, 6), i ? 'rgba(255,255,255,.6)' : '#ffffff', glow, S * (i ? 0.005 : 0.01));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const sx of [-1, 1]) { const g = ctx.createRadialGradient(sx * S * 0.42, 0, 0, sx * S * 0.42, 0, S * 0.1); g.addColorStop(0, rgba(glow, 0.8)); g.addColorStop(1, rgba(glow, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx * S * 0.42, 0, S * 0.1, 0, TAU); ctx.fill(); } ctx.restore();
    },
    jacobs(ctx, t, S, c, k) {
      // Jacob's ladder: an arc climbing between two diverging wires, breaking at the top and starting again
      const glow = hexOf(c || '#c9b6ff'), P = 1.8, u = (t % P) / P, w = (y) => S * (0.04 + (S * 0.45 - y) / S * 0.28);
      ctx.strokeStyle = '#b8bec9'; ctx.lineWidth = S * 0.012; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * S * 0.04, S * 0.45); ctx.lineTo(sx * S * 0.32, -S * 0.45); ctx.stroke(); }
      const y = S * 0.42 - u * S * 0.82, hw = w(y), seed = Math.floor(t * 20);
      const pts = []; for (let j = 0; j <= 20; j++) { const v = j / 20; pts.push([-hw + v * 2 * hw, y - Math.sin(v * Math.PI) * S * 0.06 * (0.6 + u) + (rnd(seed, j) - 0.5) * S * 0.02]); }
      glowLine(ctx, pts, '#ffffff', glow, S * 0.01);
    },
    sparks(ctx, t, S, c, k) {
      // a shower of electric sparks from a point
      const glow = hexOf(c || '#ffe08a');
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 40 * k; i++) { const life = 0.5 + rnd(i) * 0.5, u = ((t + rnd(i, 1) * life) % life) / life, a = -Math.PI / 2 + (rnd(i, 2) - 0.5) * 2.6, v = S * (0.7 + rnd(i, 3) * 0.8), x = Math.cos(a) * v * u * 0.6, y = Math.sin(a) * v * u * 0.6 + S * 1.2 * u * u * 0.5, x0 = x - Math.cos(a) * S * 0.05, y0 = y - Math.sin(a) * S * 0.05 - S * 0.02 * u; ctx.strokeStyle = rgba(u < 0.3 ? '#ffffff' : glow, 1 - u); ctx.lineWidth = S * 0.008; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); }
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, S * 0.1); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, rgba(glow, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, S * 0.1, 0, TAU); ctx.fill();
      ctx.restore();
    },
    current(ctx, t, S, c, k) {
      // electrons flowing round a circuit: battery, wire, bulb glowing
      const glow = hexOf(c || '#58C4DD'), W = S * 0.42, H = S * 0.3;
      ctx.strokeStyle = '#c89b5c'; ctx.lineWidth = S * 0.014; ctx.strokeRect(-W, -H, 2 * W, 2 * H);
      ctx.fillStyle = '#1b1e26'; ctx.fillRect(-S * 0.08, H - S * 0.05, S * 0.16, S * 0.1); ctx.fillStyle = '#e8e8e8'; ctx.fillRect(-S * 0.02, H - S * 0.07, S * 0.012, S * 0.14); ctx.fillRect(S * 0.02, H - S * 0.04, S * 0.012, S * 0.08);
      const bg = ctx.createRadialGradient(0, -H, 0, 0, -H, S * 0.14); bg.addColorStop(0, 'rgba(255,240,170,.95)'); bg.addColorStop(1, 'rgba(255,200,80,0)'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, -H, S * 0.14 * (0.9 + 0.1 * Math.sin(t * 20)), 0, TAU); ctx.fill();
      ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = S * 0.008; ctx.beginPath(); ctx.arc(0, -H, S * 0.05, 0, TAU); ctx.stroke();
      const per = 4 * (W + H), n = Math.round(22 * k);
      for (let i = 0; i < n; i++) { let d = ((i / n) * per + t * S * 0.35) % per, x, y; if (d < 2 * W) { x = -W + d; y = H; } else if ((d -= 2 * W) < 2 * H) { x = W; y = H - d; } else if ((d -= 2 * H) < 2 * W) { x = W - d; y = -H; } else { d -= 2 * W; x = -W; y = -H + d; } if (Math.abs(x) < S * 0.09 && Math.abs(y - H) < 0.01) continue; ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, S * 0.018, 0, TAU); ctx.fill(); }
    },
    static(ctx, t, S, c, k) {
      // a static shock: a fingertip near a door handle, a tiny spark snapping across
      const glow = hexOf(c || '#cfe4ff'), P = 1.5, u = (t % P) / P, gap = S * (0.12 - Math.min(u, 0.5) * 0.12);
      ctx.fillStyle = '#e7c4a6'; ctx.beginPath(); ctx.ellipse(-S * 0.25 - gap / 2, 0, S * 0.22, S * 0.08, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b9bfca'; ctx.beginPath(); ctx.arc(S * 0.12 + gap / 2, 0, S * 0.1, 0, TAU); ctx.fill(); ctx.fillRect(S * 0.12 + gap / 2, -S * 0.03, S * 0.35, S * 0.06);
      if (u > 0.42 && u < 0.56) { const sd = Math.floor(t * 30); glowLine(ctx, boltPts([-S * 0.03 - gap / 2, 0], [S * 0.02 + gap / 2, 0], 0.5, sd, 4), '#ffffff', glow, S * 0.008); for (let i = 0; i < 6; i++) { const a = rnd(sd, i) * TAU; ctx.strokeStyle = rgba(glow, 0.8); ctx.lineWidth = S * 0.005; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * S * 0.08, Math.sin(a) * S * 0.08); ctx.stroke(); } }
    },
    hearts(ctx, t, S, c, k) {
      for (let i = 0; i < 8 * k; i++) { const u = (t * (0.3 + rnd(i) * 0.2) + rnd(i, 1)) % 1, x = (rnd(i, 2) - 0.5) * S * 0.7 + Math.sin(t * 2 + i) * S * 0.05, y = S * 0.45 - u * S * 0.9, s = S * (0.05 + rnd(i, 3) * 0.05); ctx.save(); ctx.globalAlpha *= Math.sin(Math.PI * u); ctx.translate(x, y); ctx.scale(s / 30, s / 30); ctx.fillStyle = c ? hexOf(c) : '#ff4d6d'; ctx.beginPath(); ctx.moveTo(0, 20); ctx.bezierCurveTo(-18, 8, -28, -4, -23, -15); ctx.bezierCurveTo(-18, -26, -4, -26, 0, -15); ctx.bezierCurveTo(4, -26, 18, -26, 23, -15); ctx.bezierCurveTo(28, -4, 18, 8, 0, 20); ctx.fill(); ctx.restore(); }
    }
  };
  const LABELS = { fire: 'Fire', candle: 'Candle flame', explosion: 'Explosion', waves: 'Water waves', splash: 'Splash', rain: 'Rain', drip: 'Drip and ripples', bubbles: 'Bubbles', wind: 'Wind', blow: 'Air blowing', swirl: 'Swirling air', tornado: 'Tornado', soundwaves: 'Sound from a speaker', rings: 'Sound rings', waveform: 'Sound wave (waveform)', equaliser: 'Music equaliser', notes: 'Music notes', stave: 'Notes on a stave', sparkles: 'Sparkles', lightning: 'Lightning', strike: 'Lightning strike', plasma: 'Plasma globe', tesla: 'Tesla coil', arc: 'Electric arc', jacobs: 'Jacob’s ladder', sparks: 'Electric sparks', current: 'Current in a circuit', static: 'Static shock', smoke: 'Smoke', snow: 'Snow', hearts: 'Floating hearts' };

  A.TYPES.fx = {
    label: 'Effect sticker', icon: '✺',
    defaults: { kind: 'fire', size: 2, speed: 1, amount: 1, color: '' },
    fields: [['kind', 'Effect', 'select', Object.keys(FX).map(k => [k, LABELS[k]])], ['size', 'Size', 'num', 0.1], ['speed', 'Speed (×)', 'num', 0.1], ['amount', 'How much (×)', 'num', 0.1], ['color', 'Colour (blank = natural)', 'color']],
    build: p => {
      const S = Math.max(0.2, p.size || 2), f = FX[p.kind] || FX.fire;
      return [{ k: 'dyn', bb: [-S / 2, -S / 2, S / 2, S / 2], draw: (ctx, lt, pi) => {
        ctx.save(); ctx.globalAlpha *= clamp(pi == null ? 1 : pi, 0, 1);
        try { f(ctx, Math.max(0, lt || 0) * (p.speed || 1), S, p.color || '', clamp(p.amount || 1, 0.1, 4)); } catch (e) { }
        ctx.restore();
      } }];
    }
  };

  // what the Stickers menu shows from this pack (format: [type, { name, props }, label, icon])
  const S = (kind, label, icon, extra) => ['fx', { name: label, props: Object.assign({ kind }, extra || {}) }, label, icon];
  window.PsiStickerPack = [
    S('fire', 'Fire', '🔥'), S('candle', 'Candle flame', '🕯'), S('explosion', 'Explosion', '💥'), S('smoke', 'Smoke', '💨'),
    S('waves', 'Water waves', '🌊'), S('splash', 'Splash', '💦'), S('drip', 'Drip and ripples', '💧'), S('rain', 'Rain', '🌧'), S('bubbles', 'Bubbles', '🫧'),
    S('wind', 'Wind', '🌬'), S('blow', 'Air blowing', '🌬'), S('swirl', 'Swirling air', '🌀'), S('tornado', 'Tornado', '🌪'),
    S('soundwaves', 'Sound from a speaker', '🔊'), S('rings', 'Sound rings', '◎'), S('waveform', 'Sound wave', '〰'), S('equaliser', 'Music equaliser', '📶'),
    S('notes', 'Music notes', '🎵'), S('stave', 'Notes on a stave', '🎼'),
    S('strike', 'Lightning strike', '🌩'), S('plasma', 'Plasma globe', '🔮'), S('tesla', 'Tesla coil', '⚡'), S('arc', 'Electric arc', '⚡'), S('jacobs', 'Jacob’s ladder', '⚡'), S('sparks', 'Electric sparks', '✴'), S('current', 'Current in a circuit', '🔋'), S('static', 'Static shock', '⚡'),
    S('sparkles', 'Sparkles', '✨'), S('lightning', 'Lightning', '⚡'), S('snow', 'Snow', '❄'), S('hearts', 'Floating hearts', '💕')
  ];
  window.PsiFX = { FX, LABELS };
})();
