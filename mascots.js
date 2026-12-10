/* Ψ and Φ, the Psi Phi mascots, as animated stickers for Studio: a classic (smooth, drawn) look and an 8-bit (pixel) look.
   Each mood is a little loop: blinking and glancing, laughing, love hearts, sleepy z's, dizzy spirals and so on.
   Drawn fresh every frame onto a small canvas, then placed on the stage (so it records into videos like everything else). */
(() => {
  'use strict';
  const A = window.Animath; if (!A || !A.TYPES) return;
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = u => u * u * (3 - 2 * u);
  const MOODS = [['happy', 'Happy (blinks, glances)'], ['laugh', 'Laughing'], ['wink', 'Winking'], ['love', 'In love'], ['surprised', 'Surprised'], ['think', 'Thinking'], ['sad', 'Sad'], ['angry', 'Angry'], ['sleepy', 'Sleepy'], ['dizzy', 'Dizzy'], ['dance', 'Dancing'], ['jump', 'Jumping'], ['cool', 'Cool (shades)'], ['wave', 'Hello (bounce and wave)']];
  const STYLE = {
    classic: { psi: '#6aa3a9', phi: '#a76aa8', line: '#151518', eye: '#f3f6f8', pupil: '#141417' },
    pixel: { psi: '#56bfbf', phi: '#cf3a7a', line: '#1a0f1e', eye: '#eef8fb', pupil: '#140c18' }
  };
  const shade = (hex, k) => { const n = parseInt(String(hex).slice(1), 16), f = v => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); return 'rgb(' + f(n >> 16 & 255) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; };
  const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

  const FONT = '"Times New Roman", Times, Georgia, serif';
  // ---------- the letters, drawn as shapes (so they look the same on every device, whatever fonts it has) ----------
  // in a 100 × 100 box; Ψ is as wide as it is tall, Φ a little narrower
  const WIDE = { psi: 1, phi: 0.84 };
  function pathPsi(c) {
    c.beginPath();
    c.rect(43, 9, 14, 76); c.fill();                         // stem
    c.beginPath(); c.moveTo(32, 3); c.lineTo(68, 3); c.lineTo(64, 10); c.lineTo(36, 10); c.closePath(); c.fill();   // top serif
    c.beginPath(); c.moveTo(43, 78); c.bezierCurveTo(43, 90, 36, 92, 26, 95); c.lineTo(26, 99); c.lineTo(74, 99); c.lineTo(74, 95); c.bezierCurveTo(64, 92, 57, 90, 57, 78); c.closePath(); // foot
    c.fill();
    // the two arms: a thick U whose bottom meets the stem
    c.lineWidth = 11; c.lineCap = 'butt'; c.beginPath(); c.moveTo(11, 9); c.bezierCurveTo(11, 44, 22, 62, 50, 62); c.bezierCurveTo(78, 62, 89, 44, 89, 9); c.stroke();
    // little flicks at the arm tops
    c.beginPath(); c.moveTo(3, 4); c.lineTo(19, 4); c.lineTo(17, 10); c.lineTo(5, 10); c.closePath(); c.fill(); c.beginPath(); c.moveTo(81, 4); c.lineTo(97, 4); c.lineTo(95, 10); c.lineTo(83, 10); c.closePath(); c.fill();
  }
  function pathPhi(c) {
    c.beginPath();
    c.rect(43.5, 7, 13, 86); c.fill();                       // stem
    c.beginPath(); c.moveTo(30, 2); c.lineTo(70, 2); c.lineTo(66, 9); c.lineTo(34, 9); c.closePath(); c.fill();     // top serif
    c.beginPath(); c.moveTo(34, 91); c.lineTo(66, 91); c.lineTo(70, 98); c.lineTo(30, 98); c.closePath(); // bottom serif
    c.fill();
    // the ring: thick at the sides, thin at top and bottom, like a printed Φ
    c.beginPath(); c.ellipse(50, 50, 41, 31, 0, 0, TAU); c.ellipse(50, 50, 24, 27, 0, 0, TAU); c.fill('evenodd');
  }
  const glyphCache = new Map();
  // the letter, H pixels tall, filled (with a soft light on the classic look) and outlined; cached as a picture
  function glyphCanvas(who, H, fill, line, lw, soft) {
    const key = [who, H, fill, line, lw, soft].join('|'); if (glyphCache.has(key)) return glyphCache.get(key);
    const W = Math.ceil(H * WIDE[who]), pad = Math.ceil(lw + 2), cv = document.createElement('canvas'); cv.width = W + pad * 2; cv.height = H + pad * 2;
    const sil = document.createElement('canvas'); sil.width = cv.width; sil.height = cv.height; const sx = sil.getContext('2d');
    // the drawing is 100 units tall; Φ's shapes sit between x = 8 and 92, so it's shifted to start at the left edge
    sx.setTransform(H / 100, 0, 0, H / 100, pad - (who === 'phi' ? 8 * H / 100 : 0), pad);
    sx.fillStyle = '#000'; sx.strokeStyle = '#000'; (who === 'psi' ? pathPsi : pathPhi)(sx);
    const x = cv.getContext('2d');
    if (lw > 0) {
      // outline: the silhouette in the line colour, nudged all round
      const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const tx = t.getContext('2d');
      tx.drawImage(sil, 0, 0); tx.globalCompositeOperation = 'source-in'; tx.fillStyle = line; tx.fillRect(0, 0, t.width, t.height);
      for (let a = 0; a < 16; a++) x.drawImage(t, Math.cos(a / 16 * TAU) * lw, Math.sin(a / 16 * TAU) * lw);
    }
    const f = document.createElement('canvas'); f.width = cv.width; f.height = cv.height; const fx = f.getContext('2d');
    fx.drawImage(sil, 0, 0); fx.globalCompositeOperation = 'source-in';
    if (soft) { const g = fx.createLinearGradient(0, pad, 0, pad + H); g.addColorStop(0, shade(fill, 0.14)); g.addColorStop(1, shade(fill, -0.12)); fx.fillStyle = g; } else fx.fillStyle = fill;
    fx.fillRect(0, 0, f.width, f.height);
    x.drawImage(f, 0, 0);
    const out = { cv, pad, W };
    if (glyphCache.size > 60) glyphCache.clear(); glyphCache.set(key, out);
    return out;
  }
  function letter(c, who, cx, y0, H, fill, line, lw, soft) {
    const g = glyphCanvas(who, Math.round(H), fill, line, Math.round(lw), soft);
    c.drawImage(g.cv, Math.round(cx - g.W / 2 - g.pad), Math.round(y0 - g.pad));
  }

  // ---------- each mood: how the body moves and what the face does at time t ----------
  function pose(mood, t, seed, who) {
    const s = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, open: [1, 1], eyeK: 1, look: [0, 0], pupil: 'dot', brow: 0, mouth: null, closed: null, extras: [] };
    // everyone blinks and glances unless the mood says otherwise
    const bp = (t + seed * 1.7) % 3.4, blink = bp < 0.16 ? 1 - Math.sin(Math.PI * bp / 0.16) : 1;
    s.open = [blink, blink];
    s.look = [0.55 * Math.sin(t * 0.8 + seed * 2) * Math.cos(t * 0.31 + seed), 0.25 * Math.sin(t * 1.1 + seed * 3)];
    s.dy = -Math.abs(Math.sin(t * 2.2 + seed)) * 0.025;
    switch (mood) {
      case 'laugh': { s.closed = 'happy'; s.mouth = 'grin'; const q = Math.abs(Math.sin(t * 14)); s.dy = -q * 0.03; s.rot = Math.sin(t * 7) * 0.04; s.extras.push(['ha', t]); break; }
      case 'wink': { const ph = (t + seed) % 2.4, w = ph < 0.5 ? Math.sin(Math.PI * ph / 0.5) : 0; s.open = [1, 1 - w]; s.mouth = 'smile'; s.rot = -w * 0.06; s.look = [0.2, -0.1]; break; }
      case 'love': s.pupil = 'heart'; s.eyeK = 1.05; s.mouth = 'smile'; s.dy = -Math.abs(Math.sin(t * 3)) * 0.04; s.extras.push(['hearts', t + seed]); s.look = [0, 0]; break;
      case 'surprised': { const k = clamp(t * 3, 0, 1), hop = t < 0.6 ? Math.sin(Math.PI * t / 0.6) : 0; s.eyeK = 1 + 0.3 * ease(k); s.open = [1, 1]; s.pupil = 'small'; s.mouth = 'o'; s.dy = -hop * 0.12; s.sy = 1 + hop * 0.05; s.sx = 1 - hop * 0.03; s.extras.push(['bang', t]); s.look = [0, 0]; break; }
      case 'think': s.look = [0.55, -0.55]; s.brow = -0.25; s.extras.push(['dots', t]); s.rot = 0.04 * Math.sin(t * 0.8); s.dy = 0; break;
      case 'sad': s.look = [0, 0.5]; s.brow = -0.6; s.mouth = 'frown'; s.dy = 0.02; s.sy = 0.97; s.extras.push(['tear', t + seed]); s.open = s.open.map(v => v * 0.85); break;
      case 'angry': { s.brow = 0.75; s.mouth = 'frown'; s.dx = Math.sin(t * 40) * 0.012; s.dy = 0; s.look = [0, 0.1]; s.extras.push(['steam', t]); s.tint = 0.32 + 0.12 * Math.sin(t * 6); break; }
      case 'sleepy': { s.closed = (t % 6) < 4.5 ? 'sleep' : null; if (!s.closed) s.open = [0.35, 0.35]; s.rot = Math.sin(t * 0.9) * 0.06; s.dy = Math.sin(t * 1.8) * 0.01; s.extras.push(['zzz', t]); s.look = [0, 0.3]; break; }
      case 'dizzy': s.pupil = 'spiral'; s.spin = t * 6; s.rot = Math.sin(t * 2.4) * 0.14; s.dx = Math.sin(t * 2.4) * 0.03; s.mouth = 'wave'; s.extras.push(['stars', t]); break;
      case 'dance': { const b = t * 4.2 + (who === 'phi' ? Math.PI : 0); s.rot = Math.sin(b) * 0.16; s.dy = -Math.abs(Math.sin(b)) * 0.07; s.sx = 1 + 0.05 * Math.cos(b * 2); s.sy = 1 - 0.05 * Math.cos(b * 2); s.mouth = 'smile'; s.closed = Math.sin(b * 0.5) > 0.6 ? 'happy' : null; s.extras.push(['notes', t]); break; }
      case 'jump': { const P = 1.1, u = ((t + (who === 'phi' ? 0.3 : 0)) % P) / P; const air = u > 0.2 && u < 0.8 ? Math.sin(Math.PI * (u - 0.2) / 0.6) : 0, squash = u < 0.2 ? Math.sin(Math.PI * u / 0.2) : u > 0.8 ? Math.sin(Math.PI * (u - 0.8) / 0.2) : 0; s.dy = -air * 0.28; s.sy = 1 - squash * 0.14 + air * 0.05; s.sx = 1 + squash * 0.1; s.mouth = air > 0.5 ? 'o' : 'smile'; s.look = [0, -air * 0.5]; break; }
      case 'cool': s.shades = true; s.mouth = 'smirk'; s.rot = 0.03 * Math.sin(t * 1.2); s.dy = -Math.abs(Math.sin(t * 2.4)) * 0.02; break;
      case 'wave': { const b = t * 5; s.rot = Math.sin(b) * 0.12; s.dy = -Math.abs(Math.sin(b)) * 0.05; s.mouth = 'smile'; s.extras.push(['hi', t]); break; }
    }
    return s;
  }

  // ---------- one character ----------
  function drawChar(c, who, box, H, t, P, style, seed) {
    const C = STYLE[style] || STYLE.classic, col = (who === 'psi' ? P.psiColor : P.phiColor) || C[who];
    const s = pose(P.mood, t * (P.speed || 1), seed, who), cx = box.x + box.w / 2, base = box.y + H;
    c.save();
    c.translate(cx + s.dx * H, base + s.dy * H); c.rotate(s.rot); c.scale(s.sx, s.sy); c.translate(-cx, -base);
    const lw = style === 'pixel' ? 0 : Math.max(1, H * 0.018);
    const fill = s.tint ? mix(col, '#ff3b30', s.tint) : col;
    letter(c, who, cx, box.y, H, fill, C.line, lw, style === 'classic');
    // eyes sit where the arms meet the stem (Ψ), or high on the stem (Φ)
    const ey = box.y + H * (who === 'psi' ? 0.34 : 0.3), er = H * 0.105 * s.eyeK, ex = [cx - er * 0.98, cx + er * 0.98];
    for (let i = 0; i < 2; i++) eye(c, ex[i], ey, er, s, i, C, style, H);
    if (s.brow) brows(c, ex, ey, er, s.brow, C.line, H);
    if (s.shades) shades(c, ex, ey, er, C.line, H);
    if (s.mouth) mouth(c, cx, ey + er * 1.9, er, s.mouth, C.line, H);
    c.restore();
    for (const [k, tt] of s.extras) extra(c, k, tt, box, H, C, who);
    return true;
  }
  function mix(a, b, k) { const A2 = rgb(a), B = rgb(b); return '#' + A2.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
  function eye(c, x, y, r, s, i, C, style, H) {
    const lw = Math.max(1, H * 0.016), open = clamp(s.open[i], 0.04, 1);
    if (s.closed === 'happy' || s.closed === 'sleep' || open < 0.12) {
      c.strokeStyle = C.line; c.lineWidth = lw * 1.6; c.lineCap = 'round'; c.beginPath();
      if (s.closed === 'happy') c.arc(x, y + r * 0.35, r * 0.7, Math.PI * 1.15, Math.PI * 1.85);
      else c.arc(x, y - r * 0.2, r * 0.7, Math.PI * 0.15, Math.PI * 0.85);
      c.stroke(); return;
    }
    c.save(); c.translate(x, y); c.scale(1, open);
    c.beginPath(); c.ellipse(0, 0, r, r * 1.12, 0, 0, TAU); c.fillStyle = C.eye; c.fill(); c.lineWidth = lw / open; c.strokeStyle = C.line; c.stroke();
    c.clip();
    const px = s.look[0] * r * 0.45, py = s.look[1] * r * 0.5, pr = r * (s.pupil === 'small' ? 0.2 : 0.32);
    c.fillStyle = C.pupil;
    if (s.pupil === 'heart') { heart(c, px, py, r * 0.62, '#ff3b5c'); }
    else if (s.pupil === 'spiral') { c.strokeStyle = C.pupil; c.lineWidth = lw * 1.1; c.beginPath(); for (let k = 0; k <= 60; k++) { const a = k / 60 * TAU * 2.4 + (s.spin || 0) * (i ? -1 : 1), rr = k / 60 * r * 0.8; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.stroke(); }
    else { c.beginPath(); c.arc(px, py, pr, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(px - pr * 0.35, py - pr * 0.4, pr * 0.32, 0, TAU); c.fill(); }
    c.restore();
  }
  function brows(c, ex, ey, r, k, line, H) {
    c.strokeStyle = line; c.lineWidth = Math.max(1.5, H * 0.03); c.lineCap = 'round';
    for (let i = 0; i < 2; i++) { const sgn = i ? -1 : 1, x = ex[i], y = ey - r * 1.45; c.beginPath(); c.moveTo(x - sgn * r * 0.75, y - k * r * 0.3); c.lineTo(x + sgn * r * 0.6, y + k * r * 0.3); c.stroke(); }
  }
  function shades(c, ex, ey, r, line, H) {
    c.fillStyle = '#0d0d10'; c.strokeStyle = line; c.lineWidth = Math.max(1, H * 0.015);
    for (const x of ex) { c.beginPath(); c.roundRect ? c.roundRect(x - r * 1.05, ey - r * 0.6, r * 2.1, r * 1.25, r * 0.4) : c.rect(x - r * 1.05, ey - r * 0.6, r * 2.1, r * 1.25); c.fill(); }
    c.fillRect(ex[0], ey - r * 0.45, ex[1] - ex[0], r * 0.22);
    c.fillStyle = 'rgba(255,255,255,.55)'; for (const x of ex) c.fillRect(x - r * 0.7, ey - r * 0.4, r * 0.35, r * 0.18);
  }
  function mouth(c, x, y, r, kind, line, H) {
    c.strokeStyle = line; c.fillStyle = '#3a1014'; c.lineWidth = Math.max(1.2, H * 0.022); c.lineCap = 'round';
    c.beginPath();
    if (kind === 'smile') c.arc(x, y - r * 0.5, r * 0.55, Math.PI * 0.2, Math.PI * 0.8);
    else if (kind === 'smirk') { c.moveTo(x - r * 0.4, y); c.quadraticCurveTo(x + r * 0.1, y + r * 0.25, x + r * 0.5, y - r * 0.15); }
    else if (kind === 'frown') c.arc(x, y + r * 0.45, r * 0.5, Math.PI * 1.2, Math.PI * 1.8);
    else if (kind === 'o') { c.ellipse(x, y, r * 0.28, r * 0.36, 0, 0, TAU); c.fill(); }
    else if (kind === 'grin') { c.moveTo(x - r * 0.6, y - r * 0.15); c.quadraticCurveTo(x, y + r * 0.9, x + r * 0.6, y - r * 0.15); c.closePath(); c.fill(); }
    else if (kind === 'wave') { for (let k = 0; k <= 12; k++) { const u = k / 12; c.lineTo(x - r * 0.6 + u * r * 1.2, y + Math.sin(u * TAU * 1.5) * r * 0.12); } }
    c.stroke();
  }
  function heart(c, x, y, r, col) { c.save(); c.translate(x, y); c.scale(r / 50, r / 50); c.beginPath(); c.moveTo(0, 32); c.bezierCurveTo(-28, 12, -44, -6, -36, -24); c.bezierCurveTo(-28, -41, -7, -40, 0, -23); c.bezierCurveTo(7, -40, 28, -41, 36, -24); c.bezierCurveTo(44, -6, 28, 12, 0, 32); c.fillStyle = col; c.fill(); c.restore(); }
  function txt(c, s, x, y, size, col, line) { c.font = 'bold ' + size + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = Math.max(1, size * 0.12); c.strokeStyle = line; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  function extra(c, k, t, box, H, C, who) {
    const cx = box.x + box.w / 2, top = box.y;
    if (k === 'hearts') for (let i = 0; i < 3; i++) { const u = ((t * 0.55 + i / 3) % 1), x = cx + Math.sin(u * 6 + i * 2) * H * 0.18 + (i - 1) * H * 0.16, y = top - u * H * 0.32 + H * 0.02; c.globalAlpha = 1 - u; heart(c, x, y, H * (0.06 + 0.03 * (1 - u)), '#ff4d6d'); c.globalAlpha = 1; }
    else if (k === 'zzz') for (let i = 0; i < 3; i++) { const u = ((t * 0.35 + i / 3) % 1); c.globalAlpha = Math.sin(Math.PI * u); txt(c, 'z', cx + H * 0.2 + u * H * 0.2, top - u * H * 0.3 + H * 0.05, H * (0.08 + 0.08 * u), '#d6e4ff', C.line); c.globalAlpha = 1; }
    else if (k === 'dots') { const n = 1 + Math.floor(t * 2.2) % 3; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(cx + H * (0.22 + i * 0.09), top - H * (0.02 + i * 0.07), H * (0.022 + i * 0.012), 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1; c.strokeStyle = C.line; c.stroke(); } }
    else if (k === 'tear') { const u = (t * 0.5) % 1, x = cx + H * 0.15, y = top + H * (0.38 + u * 0.35); c.globalAlpha = 1 - u * 0.6; c.beginPath(); c.moveTo(x, y - H * 0.05); c.quadraticCurveTo(x + H * 0.035, y + H * 0.01, x, y + H * 0.025); c.quadraticCurveTo(x - H * 0.035, y + H * 0.01, x, y - H * 0.05); c.fillStyle = '#7fc8ff'; c.fill(); c.globalAlpha = 1; }
    else if (k === 'steam') for (let i = 0; i < 2; i++) { const u = ((t * 0.9 + i * 0.5) % 1), x = cx + (i ? 1 : -1) * H * 0.32, y = top + H * 0.05 - u * H * 0.18; c.globalAlpha = 1 - u; c.beginPath(); c.arc(x, y, H * (0.03 + u * 0.05), 0, TAU); c.fillStyle = '#e8e8ee'; c.fill(); c.globalAlpha = 1; }
    else if (k === 'bang') { const k2 = clamp(t * 4, 0, 1); c.globalAlpha = k2; txt(c, '!', cx + H * 0.34, top + H * 0.02 - ease(k2) * H * 0.06, H * 0.22, '#ffd43b', C.line); c.globalAlpha = 1; }
    else if (k === 'ha') { c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 9); txt(c, 'ha', cx + H * 0.35, top + H * 0.02, H * 0.12, '#fff3bf', C.line); c.globalAlpha = 1; }
    else if (k === 'stars') for (let i = 0; i < 3; i++) { const a = t * 3 + i * TAU / 3; txt(c, '✦', cx + Math.cos(a) * H * 0.3, top - H * 0.02 + Math.sin(a) * H * 0.06, H * 0.09, '#ffe066', C.line); }
    else if (k === 'notes') for (let i = 0; i < 2; i++) { const u = ((t * 0.6 + i * 0.5) % 1); c.globalAlpha = Math.sin(Math.PI * u); txt(c, i ? '♫' : '♪', cx + (i ? 1 : -1) * H * 0.35, top + H * 0.15 - u * H * 0.3, H * 0.12, '#ffd8a8', C.line); c.globalAlpha = 1; }
    else if (k === 'hi' && who === 'psi') { const u = (t % 2.5) / 2.5; c.globalAlpha = u < 0.8 ? 1 : (1 - u) * 5; txt(c, 'hi!', cx - H * 0.38, top + H * 0.02, H * 0.13, '#fff', C.line); c.globalAlpha = 1; }
  }

  // ---------- 8-bit: draw small, snap to whole pixels, outline and light them like a sprite ----------
  function pixelate(c, w, h, line) {
    const im = c.getImageData(0, 0, w, h), d = im.data, solid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { if (d[i * 4 + 3] >= 110) { solid[i] = 1; d[i * 4 + 3] = 255; } else d[i * 4 + 3] = 0; }
    const L = rgb(line);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) {
        // light from the top-left: a highlight on upper edges, a shade on lower ones
        const up = y > 0 && solid[i - w], dn = y < h - 1 && solid[i + w];
        if (!up) for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, d[i * 4 + k] + 70);
        else if (!dn) for (let k = 0; k < 3; k++) d[i * 4 + k] = d[i * 4 + k] * 0.6;
        continue;
      }
      if ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w])) { d[i * 4] = L[0]; d[i * 4 + 1] = L[1]; d[i * 4 + 2] = L[2]; d[i * 4 + 3] = 255; }
    }
    c.putImageData(im, 0, 0);
  }

  // ---------- the whole sticker at local time t ----------
  function render(cv, P, t) {
    const pixel = P.style === 'pixel', who = P.who === 'both' ? ['psi', 'phi'] : [P.who === 'phi' ? 'phi' : 'psi'];
    const H = pixel ? Math.max(24, Math.round(P.pixels || 52)) : 240, gap = H * 0.16, mx = H * 0.4, mt = H * 0.42, mb = H * 0.12;
    const widths = who.map(w => H * WIDE[w]), W = Math.ceil(mx * 2 + widths.reduce((a, b) => a + b, 0) + (who.length - 1) * gap), HH = Math.ceil(mt + H + mb);
    if (cv.width !== W || cv.height !== HH) { cv.width = W; cv.height = HH; }
    const c = cv.getContext('2d', { willReadFrequently: pixel }); c.clearRect(0, 0, W, HH); c.imageSmoothingEnabled = true;
    let x = mx; who.forEach((w, i) => { drawChar(c, w, { x, y: mt, w: widths[i] }, H, t, P, pixel ? 'pixel' : 'classic', i * 1.37 + (P.seed || 0)); x += widths[i] + gap; });
    if (pixel) pixelate(c, W, HH, STYLE.pixel.line);
    return { W, HH, H };
  }

  A.TYPES.mascot = {
    label: 'ΨΦ mascot', icon: 'Ψ',
    defaults: { who: 'both', style: 'classic', mood: 'happy', size: 2.4, speed: 1, pixels: 52, psiColor: '', phiColor: '', seed: 0 },
    fields: [['who', 'Who', 'select', [['both', 'Ψ and Φ'], ['psi', 'Ψ (Psi)'], ['phi', 'Φ (Phi)']]], ['style', 'Look', 'select', [['classic', 'Classic'], ['pixel', '8-bit']]], ['mood', 'Mood', 'select', MOODS],
      ['size', 'Size', 'num', 0.1], ['speed', 'Speed (×)', 'num', 0.1], ['pixels', 'Pixels tall (8-bit)', 'num', 2, p => p.style === 'pixel'], ['psiColor', 'Ψ colour (blank = usual)', 'color'], ['phiColor', 'Φ colour (blank = usual)', 'color']],
    build: p => {
      const cv = document.createElement('canvas'), probe = render(cv, p, 0), k = Math.max(0.2, p.size || 2.4) / probe.H, w = probe.W * k, h = probe.HH * k;
      return [{ k: 'dyn', bb: [-w / 2, -h / 2, w / 2, h / 2], draw: (ctx, lt, pi) => {
        const r = render(cv, p, Math.max(0, lt || 0)), ww = r.W * k, hh = r.HH * k;
        ctx.save(); ctx.globalAlpha *= clamp(pi == null ? 1 : pi, 0, 1); ctx.imageSmoothingEnabled = p.style !== 'pixel';
        ctx.drawImage(cv, -ww / 2, -hh / 2, ww, hh); ctx.restore();
      } }];
    }
  };
  window.PsiMascots = { MOODS, render };
})();
