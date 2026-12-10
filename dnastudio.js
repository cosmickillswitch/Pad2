/* DNA Studio: shape a DNA double helix like a curve, at atomic detail, and animate what happens to it:
   unzipping, replication, transcription, winding round histones. Records videos and frames, and sends
   3D models to Psi Phi Studio and ClayForm. Runs on CellaGL (no outside libraries). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const D = window.DNAS, GL = window.CellaGL;
  const clone = v => JSON.parse(JSON.stringify(v));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function h(tag, a, ...kids) {
    const el = document.createElement(tag);
    if (a) for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat(5)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
    return el;
  }
  const err = (where, e) => { console.error(where, e); if (window.PsiError) window.PsiError(where + ': ' + (e && e.message || e)); };
  let toastT = 0; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };

  // ---------- the renderer ----------
  const canvas = $('#gl'), R = GL.create(canvas, { keep: true });
  if (!R) { $('#status').textContent = 'This device can’t draw 3D here (WebGL 2 is off).'; return; }
  R.bg = [0.043, 0.059, 0.071];

  // ---------- shapes: every curve has the same number of control points, so any shape can morph into any other ----------
  const K = 9;
  function resample(pts, n) { const d = D.curvePoints(pts), out = []; for (let k = 0; k < n; k++) out.push(d[Math.round(k / (n - 1) * (d.length - 1))].map(v => Math.round(v * 10) / 10)); return out; }
  const shapeOf = (name, nbp) => resample(D.preset(name, nbp), K);
  const SHAPES = [['straight', 'Straight'], ['s', 'S-bend'], ['arch', 'Arch'], ['wave', 'Wave'], ['loop', 'Loop'], ['coil', 'Coil']];

  // ---------- scenes to start from, each with a little animation already on its timeline ----------
  const baseSpec = n => ({ seq: D.DEFAULT_SEQ.slice(0, n), curve: shapeOf('straight', n), twist: 1, apart: 0, phase: 0, grow: 1, style: 'molecular', colorBy: 'base', show1: true, show2: true, labels: true, ends: true, enzymes: {}, fork: { on: false, at: 0.5, open: 1, copy: 0, angle: 50 }, tx: { on: false, at: 0.5, start: 0.15 }, histone: { on: false, at: 0.5, wrap: 1, side: 0 } });
  // starting points (no animation on them: the timeline starts empty, yours to fill)
  const SCENES = [
    { id: 'helix', em: '🧬', name: 'Double helix', sub: 'Straight B-DNA, atom by atom', make() { return { spec: baseSpec(36) }; } },
    { id: 'bend', em: '〰️', name: 'Bent DNA', sub: 'An S-bend to reshape with the dots', make() { const s = baseSpec(90); s.curve = shapeOf('s', 90); s.colorBy = 'strand'; return { spec: s }; } },
    { id: 'unzip', em: '🤐', name: 'Unzipped DNA', sub: 'Untwisted, strands pulled apart', make() { const s = baseSpec(40); s.twist = 0.3; s.apart = 16; return { spec: s }; } },
    { id: 'fork', em: '🍴', name: 'Replication fork', sub: 'Helicase, polymerases, primers', make() { const s = baseSpec(70); Object.assign(s.fork, { on: true, at: 0.45, open: 1, copy: 0.5 }); s.colorBy = 'strand'; return { spec: s }; } },
    { id: 'tx', em: '📜', name: 'Transcription', sub: 'RNA polymerase making RNA', make() { const s = baseSpec(80); Object.assign(s.tx, { on: true, at: 0.55 }); s.colorBy = 'strand'; return { spec: s }; } },
    { id: 'nuc', em: '🧶', name: 'Nucleosome', sub: '147 bp round a histone octamer', make() { const s = baseSpec(146); s.histone.on = true; s.colorBy = 'strand'; return { spec: s }; } }
  ];

  // ---------- the project ----------
  let P = null, built = null, dirty = true, camDirty = true, saveT = 0;
  const spec = () => P.spec;
  function newProject(sceneId) {
    const sc = SCENES.find(s => s.id === sceneId);
    if (!sc) { const sp = baseSpec(0); sp.seq = ''; return { id: uid(), name: 'Untitled DNA', scene: 'blank', created: Date.now(), updated: Date.now(), spec: sp, cam: null, anim: { dur: 8, keys: {} } }; }
    const m = sc.make();
    return { id: uid(), name: sc.name, scene: sc.id, created: Date.now(), updated: Date.now(), spec: m.spec, cam: null, anim: { dur: 8, keys: m.keys || {} } };
  }

  // ---------- storage ----------
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('psiphi-dnastudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('projects', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const store = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('projects', mode), q = fn(t.objectStore('projects')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveNow, 700); }
  async function saveNow() {
    clearTimeout(saveT); if (!P || !P.spec.seq) return;
    try { P.updated = Date.now(); P.cam = camState(); P.thumb = thumb(); await store('readwrite', s => s.put(clone(P))); localStorage.setItem('dnastudio.last', P.id); } catch (e) { err('Saving', e); }
  }
  function thumb() { try { const c = capture(320); return c.toDataURL('image/jpeg', 0.7); } catch (e) { return ''; } }

  // ---------- undo ----------
  let undo = [], redo = [], lastSnap = '';
  function commit() { const s = JSON.stringify({ spec: P.spec, anim: P.anim }); if (s === lastSnap) return; if (lastSnap) undo.push(lastSnap); if (undo.length > 80) undo.shift(); redo = []; lastSnap = s; saveSoon(); undoBtns(); }
  function restore(s) { const o = JSON.parse(s); P.spec = o.spec; P.anim.keys = o.anim.keys; P.anim.dur = o.anim.dur; lastSnap = s; tl.setAnim(P.anim); dirty = true; fillRight(); fillLeft(); saveSoon(); undoBtns(); }
  function undoBtns() { $('#undoBtn').disabled = !undo.length; $('#redoBtn').disabled = !redo.length; }
  $('#undoBtn').onclick = () => { if (!undo.length) return; redo.push(lastSnap); restore(undo.pop()); };
  $('#redoBtn').onclick = () => { if (!redo.length) return; undo.push(lastSnap); restore(redo.pop()); };

  // ---------- building what's drawn ----------
  const items = new Map();   // group name → sphere item
  const rgb = hex => { const n = parseInt(String(hex).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  function sphereData(g) {
    const out = [];
    const put = (x, y, z, r, c) => { const k = rgb(c); out.push(x, y, z, r, k[0], k[1], k[2]); };
    for (const s of g.spheres) put(s[0], s[1], s[2], s[3], s[4]);
    // sticks and tubes become rows of small spheres, so everything is one kind of thing (fast, and it exports)
    for (const s of g.sticks) { const a = s.slice(0, 3), b = s.slice(3, 6), r = s[6], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(L / (r * 0.7))); for (let i = 0; i <= n; i++) { const u = i / n; put(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, r, s[7]); } }
    for (const t of g.tubes) { const pts = D.curvePoints(t.pts), step = Math.max(1, Math.round(t.r * 0.6)); for (let i = 0; i < pts.length; i += step) put(pts[i][0], pts[i][1], pts[i][2], t.r, t.c); }
    return new Float32Array(out);
  }
  function rebuild() {
    try {
      const S = spec();
      if (!S.seq) { built = { N: 0, seq: '', shown: 0, groups: {}, anchors: [], ends: [], handles: [], bbox: [[-60, -40, -40], [60, 40, 40]], end: [0, 0, 0] }; for (const [, it] of items) it.hidden = true; legend(); status(); empty(true); dirty = false; camDirty = true; return; }
      empty(false); built = D.build(S);
      const seen = new Set();
      for (const [name, g] of Object.entries(built.groups)) {
        const data = sphereData(g); if (!data.length) continue; seen.add(name);
        let it = items.get(name); if (!it) { it = { kind: 'spheres', set: { data, version: 1 }, group: name }; items.set(name, it); R.items.push(it); } else { it.set.data = data; it.set.version++; }
        it.hidden = false;
      }
      for (const [name, it] of items) if (!seen.has(name)) it.hidden = true;
      legend(); status();
    } catch (e) { err('Building the DNA', e); }
    dirty = false; camDirty = true;
  }
  // a blank canvas: say what to do, with the ways to add DNA right there
  function empty(on) {
    let el = $('#emptyMsg');
    if (!on) { if (el) el.remove(); return; }
    if (el) return;
    el = h('div', { id: 'emptyMsg', style: { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center', maxWidth: '440px', padding: '18px', background: 'rgba(23,29,35,.92)', border: '1px solid #2c3740', borderRadius: '14px' } },
      h('div', { style: { fontSize: '17px', fontWeight: 600, marginBottom: '6px' } }, 'Blank canvas'), h('div', { class: 'note', style: { marginBottom: '10px' } }, 'Add some DNA to start, or type or paste a sequence in Sequence on the right.'),
      h('div', { class: 'acts', style: { justifyContent: 'center' } }, SCENES.map(sc => h('button', { class: 'btn', onclick: () => loadScene(sc.id) }, sc.em + ' ' + sc.name))));
    $('#stage').append(el);
  }
  function status() {
    if (!spec().seq) { $('#status').textContent = 'Blank canvas'; return; }
    const S = spec(), n = built ? built.N : 0, bits = [n + ' bp', (n * D.RISE / 10).toFixed(1) + ' nm long'];
    if (S.fork.on) bits.push('replicating'); if (S.tx.on) bits.push('transcribing'); if (S.histone.on) bits.push('on a histone octamer');
    $('#status').textContent = bits.join(' · ');
  }
  function legend() {
    const S = spec(), L = $('#legend'); L.innerHTML = ''; const add = (c, t) => L.append(h('span', null, h('i', { style: { background: c } }), t));
    if (S.colorBy === 'base') { add(D.BASE.A.c, 'A'); add(D.BASE.T.c, 'T'); add(D.BASE.G.c, 'G'); add(D.BASE.C.c, 'C'); if (S.tx.on || S.fork.on) add(D.BASE.U.c, 'U'); }
    else if (S.colorBy === 'element') { add('#909090', 'C'); add('#3b5bdb', 'N'); add('#e03131', 'O'); add('#ff8c1a', 'P'); }
    else { add('#5bb8d6', 'Strand 1'); add('#b08fd8', 'Strand 2'); if (S.fork.on) add('#f0ac5f', 'New DNA'); if (S.tx.on || S.fork.on) add('#ff6b8a', 'RNA'); }
  }

  // ---------- camera ----------
  const camState = () => ({ yaw: R.cam.yaw, pitch: R.cam.pitch, dist: R.cam.dist, target: R.cam.target.slice() });
  function setCam(c) { if (!c) return; R.cam.yaw = c.yaw; R.cam.pitch = c.pitch; R.cam.dist = c.dist; R.cam.target = c.target.slice(); camDirty = true; }
  function frameAll(animate) {
    if (!built) rebuild(); const [lo, hi] = built.bbox, c = lo.map((v, i) => (v + hi[i]) / 2), r = Math.max(30, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2);
    const to = { yaw: R.cam.yaw, pitch: R.cam.pitch, dist: r / Math.tan(R.cam.fov / 2) * 1.08, target: c };
    if (!animate) return setCam(to);
    const from = camState(), t0 = performance.now(); const step = now => { const u = Math.min(1, (now - t0) / 350), e = u * u * (3 - 2 * u); setCam(PsiTL.mix(from, to, e)); if (u < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }

  // ---------- handles: the curve's control points (and the fork arms) you drag in the view ----------
  let handlesOn = true, dragH = null, hover = -1;
  const svg = $('#over'), NS = 'http://www.w3.org/2000/svg';
  function drawOverlay() {
    svg.innerHTML = ''; if (!built || !R.last) return;
    if (!handlesOn) return;
    const hs = handleList();
    const pts = hs.map(x => ({ x, s: R.project(x.p) })).filter(o => o.s);
    const cps = pts.filter(o => o.x.kind === 'curve');
    if (cps.length > 1) { const pl = document.createElementNS(NS, 'polyline'); pl.setAttribute('points', cps.map(o => o.s.x + ',' + o.s.y).join(' ')); pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', 'rgba(255,143,171,.55)'); pl.setAttribute('stroke-width', '1.5'); pl.setAttribute('stroke-dasharray', '5 5'); svg.append(pl); }
    for (const o of pts) {
      if (!o.s.front) continue;
      const c = document.createElementNS(NS, 'circle'), on = dragH && dragH.h.kind === o.x.kind && dragH.h.i === o.x.i;
      c.setAttribute('cx', o.s.x); c.setAttribute('cy', o.s.y); c.setAttribute('r', on ? 11 : 8);
      c.setAttribute('fill', o.x.kind === 'curve' ? (on ? '#fff' : '#ff8fab') : '#f0ac5f'); c.setAttribute('stroke', '#101418'); c.setAttribute('stroke-width', '2.5'); svg.append(c);
    }
  }
  // the shape dots (hidden while the DNA is wound round histones, which sets its own shape there)
  const handleList = () => built.handles.filter(x => x.kind !== 'histone' && !(x.kind === 'curve' && spec().histone.on && spec().histone.wrap > 0.3));
  function hitHandle(x, y) {
    if (!handlesOn || !built) return null; const r = canvas.getBoundingClientRect(); let best = null, bd = 26;
    for (const hd of handleList()) { const s = R.project(hd.p); if (!s || !s.front) continue; const d = Math.hypot(s.x - (x - r.left), s.y - (y - r.top)); if (d < bd) { bd = d; best = hd; } }
    return best;
  }
  // move a point in the plane facing the camera
  function dragTo(p0, x, y) {
    const ray = R.ray(x, y), e = R.eye(), fwd = [R.cam.target[0] - e[0], R.cam.target[1] - e[1], R.cam.target[2] - e[2]], l = Math.hypot(...fwd), n = fwd.map(v => v / l);
    const den = n[0] * ray.d[0] + n[1] * ray.d[1] + n[2] * ray.d[2]; if (Math.abs(den) < 1e-6) return p0;
    const t = ((p0[0] - ray.o[0]) * n[0] + (p0[1] - ray.o[1]) * n[1] + (p0[2] - ray.o[2]) * n[2]) / den;
    return [ray.o[0] + ray.d[0] * t, ray.o[1] + ray.d[1] * t, ray.o[2] + ray.d[2] * t].map(v => Math.round(v * 10) / 10);
  }

  // ---------- touch: drag a dot to shape it; one finger turns the view, two fingers zoom and move it ----------
  const ptrs = new Map(); let gest = null;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) {
      const hd = hitHandle(e.clientX, e.clientY);
      if (hd) { tl.stop(); dragH = { h: hd, id: e.pointerId }; hintbar(hd.kind === 'curve' ? 'Shaping the DNA: drag the dot. Turn the view to move it in depth.' : 'Moving a fork arm'); return; }
      gest = { kind: 'orbit', x: e.clientX, y: e.clientY, yaw: R.cam.yaw, pitch: R.cam.pitch };
    } else if (ptrs.size === 2) {
      dragH = null; const [a, b] = [...ptrs.values()];
      gest = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), dist: R.cam.dist, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, target: R.cam.target.slice() };
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) { const hd = hitHandle(e.clientX, e.clientY); canvas.style.cursor = hd ? 'grab' : ''; return; }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dragH && dragH.id === e.pointerId) {
      const S = spec(), hd = dragH.h, np = dragTo(hd.p, e.clientX, e.clientY);
      if (hd.kind === 'curve') { S.curve[hd.i] = np; hd.p = np; }
      else { const end = built.end; S.fork[hd.kind] = [np[0] - end[0], np[1] - end[1], np[2] - end[2]]; hd.p = np; }
      dirty = true; dragH.moved = true; return;
    }
    if (!gest) return;
    if (gest.kind === 'orbit' && ptrs.size === 1) { R.cam.yaw = gest.yaw - (e.clientX - gest.x) * 0.008; R.cam.pitch = Math.max(-1.5, Math.min(1.5, gest.pitch + (e.clientY - gest.y) * 0.008)); camDirty = true; camMoved(); }
    else if (gest.kind === 'pinch' && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      R.cam.dist = Math.max(20, Math.min(5000, gest.dist * gest.d / Math.max(10, d)));
      panBy(mx - gest.mx, my - gest.my, gest.target); camDirty = true; camMoved();
    }
  });
  function panBy(dx, dy, from) {
    const e = R.eye(), f = [R.cam.target[0] - e[0], R.cam.target[1] - e[1], R.cam.target[2] - e[2]], l = Math.hypot(...f), fw = f.map(v => v / l);
    const right = (() => { const r = [-fw[2], 0, fw[0]], k = Math.hypot(...r) || 1; return r.map(v => v / k); })(), up = [right[1] * fw[2] - right[2] * fw[1], right[2] * fw[0] - right[0] * fw[2], right[0] * fw[1] - right[1] * fw[0]];
    const k = 2 * R.cam.dist * Math.tan(R.cam.fov / 2) / Math.max(1, canvas.clientHeight);
    R.cam.target = from.map((v, i) => v - right[i] * dx * k + up[i] * dy * k);
  }
  const endPtr = e => {
    ptrs.delete(e.pointerId);
    if (dragH && dragH.id === e.pointerId) { if (dragH.moved) { tl.touched(dragH.h.kind === 'curve' ? 'curve' : 'fork'); commit(); } dragH = null; hintbar(''); camDirty = true; }
    if (!ptrs.size) gest = null; else if (ptrs.size === 1) { const [p] = [...ptrs.values()]; gest = { kind: 'orbit', x: p.x, y: p.y, yaw: R.cam.yaw, pitch: R.cam.pitch }; }
  };
  canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey) { R.cam.dist = Math.max(20, Math.min(5000, R.cam.dist * Math.exp(e.deltaY * 0.01))); } else if (e.shiftKey) panBy(-e.deltaX, -e.deltaY, R.cam.target); else R.cam.dist = Math.max(20, Math.min(5000, R.cam.dist * Math.exp(e.deltaY * 0.0015))); camDirty = true; camMoved(); }, { passive: false });
  canvas.addEventListener('dblclick', () => frameAll(true));
  let camT = 0; function camMoved() { clearTimeout(camT); camT = setTimeout(() => { tl.touched('cam'); saveSoon(); }, 400); }
  function hintbar(t) { const b = $('#hintbar'); b.textContent = t; b.classList.toggle('on', !!t); }

  // ---------- labels ----------
  let lastLabels = [];
  function drawLabels() {
    const L = $('#labels'); L.innerHTML = ''; lastLabels = []; if (!built || !R.last) return; const S = spec();
    const placed = [], e = R.eye(), W = canvas.clientWidth, H = canvas.clientHeight;
    const free = (x, y, w) => placed.every(p => Math.abs(p.x - x) > (p.w + w) / 2 + 6 || Math.abs(p.y - y) > 24);
    if (S.labels) for (const a of built.anchors) {
      let best = null, bd = 1e18;
      for (const p of a.pts) { const s = R.project(p); if (!s || !s.front || s.x < 20 || s.y < 30 || s.x > W - 20 || s.y > H - 20) continue; const d = (p[0] - e[0]) ** 2 + (p[1] - e[1]) ** 2 + (p[2] - e[2]) ** 2; if (d < bd) { bd = d; best = s; } }
      if (!best) continue; const w = a.name.length * 7 + 16, y = best.y - 14; if (!free(best.x, y, w)) continue;
      placed.push({ x: best.x, y, w }); lastLabels.push({ kind: 'lab', text: a.name, x: best.x, y, ax: best.x, ay: best.y });
      L.append(h('div', { class: 'lab', style: { left: best.x + 'px', top: y + 'px' } }, a.name));
    }
    if (S.ends) for (const en of built.ends) { const s = R.project(en.p); if (!s || !s.front) continue; lastLabels.push({ kind: 'end', text: en.name, x: s.x, y: s.y - 12 }); L.append(h('div', { class: 'end', style: { left: s.x + 'px', top: (s.y - 12) + 'px', color: en.s === 1 ? '#8fd6ec' : '#cdb6ee' } }, en.name)); }
  }

  // ---------- drawing loop ----------
  function frame() {
    if (P) {
      if (dirty) rebuild();
      if (camDirty) { try { R.render(); } catch (e) { err('Drawing', e); } drawOverlay(); drawLabels(); camDirty = false; }
    }
    requestAnimationFrame(frame);
  }
  new ResizeObserver(() => { camDirty = true; }).observe($('#stage'));

  // a still of the view, labels included, for recording and pictures
  function capture(maxW) {
    if (dirty) rebuild(); R.render(); drawOverlay(); drawLabels();
    const s = canvas, k = Math.min(1, maxW / s.width), w = Math.round(s.width * k / 2) * 2, hh = Math.round(s.height * k / 2) * 2;
    const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.drawImage(s, 0, 0, w, hh);
    const sc = w / canvas.clientWidth; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const l of lastLabels) {
      if (l.kind === 'lab') { x.font = (12.5 * sc) + 'px -apple-system,system-ui,sans-serif'; const tw = x.measureText(l.text).width + 16 * sc, th = 22 * sc, X = l.x * sc, Y = (l.y - 11) * sc; x.fillStyle = 'rgba(16,20,24,.84)'; x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = sc; if (x.roundRect) { x.beginPath(); x.roundRect(X - tw / 2, Y - th / 2, tw, th, 7 * sc); x.fill(); x.stroke(); } else x.fillRect(X - tw / 2, Y - th / 2, tw, th); x.fillStyle = '#e9eef2'; x.fillText(l.text, X, Y); }
      else { x.font = 'bold ' + (13 * sc) + 'px -apple-system,system-ui,sans-serif'; x.lineWidth = 3 * sc; x.strokeStyle = '#000'; x.strokeText(l.text, l.x * sc, l.y * sc); x.fillStyle = '#fff'; x.fillText(l.text, l.x * sc, l.y * sc); }
    }
    return c;
  }

  // ---------- the timeline ----------
  const TRACKS = [
    ['cam', 'Camera', () => camState(), v => setCam(v)],
    ['curve', 'Shape', () => spec().curve, v => { if (Array.isArray(v) && v.length === spec().curve.length) spec().curve = v; }],
    ['twist', 'Twist', () => spec().twist, v => spec().twist = v],
    ['phase', 'Spin', () => spec().phase, v => spec().phase = v],
    ['apart', 'Unzip', () => spec().apart, v => spec().apart = v],
    ['grow', 'Grow', () => spec().grow, v => spec().grow = v],
    ['fork', 'Replication', () => spec().fork, v => spec().fork = Object.assign(spec().fork, v)],
    ['tx', 'Transcription', () => spec().tx, v => spec().tx = Object.assign(spec().tx, v)],
    ['histone', 'Nucleosome', () => spec().histone, v => spec().histone = Object.assign(spec().histone, v)],
    ['vis', 'Show / hide', () => ({ show1: spec().show1, show2: spec().show2, enzymes: spec().enzymes }), v => { spec().show1 = v.show1; spec().show2 = v.show2; spec().enzymes = v.enzymes || {}; }]
  ];
  let tl = null;
  function makeTimeline() {
    $('#tl').innerHTML = '';
    tl = PsiTL.create({
      host: $('#tl'), anim: P.anim,
      tracks: () => TRACKS.map(([id, label, get, set]) => ({ id, label, get, set })),
      apply: () => { dirty = true; rebuild(); camDirty = true; if (!tl || !tl.playing) syncRight(); },
      onChange: () => { commit(); syncRight(); },
      capture, name: () => P.name
    });
  }

  // ---------- left panel: scenes and what to show ----------
  function fillLeft() {
    const L = $('#left'), S = spec(); L.innerHTML = '';
    L.append(h('div', { class: 'cat' }, spec().seq ? 'Replace with' : 'Add DNA'));
    for (const sc of SCENES) L.append(h('button', { class: 'scene' + (P.scene === sc.id ? ' on' : ''), onclick: () => loadScene(sc.id) }, h('span', { class: 'em' }, sc.em), h('span', null, h('b', null, sc.name), h('small', null, sc.sub))));
    L.append(h('div', { class: 'cat' }, 'Show'));
    const chk = (label, on, set, col) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!on, onchange: e => { set(e.target.checked); dirty = true; tl.touched('vis'); commit(); } }), col ? h('span', { class: 'sw', style: { background: col } }) : null, label);
    L.append(chk('Strand 1', S.show1 !== false, v => S.show1 = v, S.c1 || '#5bb8d6'), chk('Strand 2', S.show2 !== false, v => S.show2 = v, S.c2 || '#b08fd8'));
    const en = [['helicase', 'Helicase'], ['polymerase', 'DNA polymerase'], ['clamp', 'Sliding clamp'], ['primase', 'Primase'], ['topo', 'Topoisomerase'], ['rnap', 'RNA polymerase'], ['histone', 'Histones']];
    for (const [k, nm] of en) L.append(chk(nm, (S.enzymes || {})[k] !== false, v => { S.enzymes = Object.assign({}, S.enzymes, { [k]: v }); }, D.COL[k === 'histone' ? 'H3' : k]));
    L.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!S.labels, onchange: e => { S.labels = e.target.checked; camDirty = true; commit(); } }), 'Labels'));
    L.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!S.ends, onchange: e => { S.ends = e.target.checked; camDirty = true; commit(); } }), '5′ and 3′ ends'));
    L.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: handlesOn, onchange: e => { handlesOn = e.target.checked; camDirty = true; } }), 'Shape dots'));
    L.append(h('div', { class: 'cat' }, 'Look'));
    const seg = (opts, cur, set) => h('div', { class: 'seg' }, opts.map(([v, t]) => h('button', { class: cur === v ? 'on' : '', onclick: () => { set(v); dirty = true; commit(); fillLeft(); } }, t)));
    L.append(seg([['molecular', 'Atoms'], ['cartoon', 'Cartoon'], ['ladder', 'Ladder']], S.style, v => S.style = v));
    L.append(seg([['base', 'Bases'], ['strand', 'Strands'], ['element', 'Elements']], S.colorBy, v => S.colorBy = v));
    L.append(h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => frameAll(true) }, '⤢ Fit view')));
  }

  // ---------- right panel: everything you can change and key ----------
  const syncers = [];
  function syncRight() { for (const f of syncers) f(); }
  function fillRight() {
    const Rt = $('#right'), S = spec(); Rt.innerHTML = ''; syncers.length = 0;
    const kb = id => { const b = h('button', { class: 'kbtn', title: 'Key this at the playhead', onclick: () => { tl.key(id); syncRight(); } }, '◆'); syncers.push(() => b.classList.toggle('has', !!(P.anim.keys[id] && P.anim.keys[id].length))); return b; };
    const sec = (title, id, toggle, ...kids) => h('div', { class: 'sec' }, h('h3', null, title, h('span', { class: 'grow' }), toggle || null, id ? kb(id) : null), kids);
    const tog = (get, set, track) => { const t = h('span', { class: 'tog', role: 'switch', onclick: () => { set(!get()); t.classList.toggle('on', get()); dirty = true; if (track) tl.touched(track); commit(); fillRight(); } }); syncers.push(() => t.classList.toggle('on', !!get())); return t; };
    const slider = (label, min, max, step, get, set, track, fmt) => {
      const out = h('output'), inp = h('input', { type: 'range', min, max, step });
      const show = () => { inp.value = get(); out.textContent = fmt ? fmt(+get()) : (+get()).toFixed(step < 1 ? 2 : 0); };
      inp.addEventListener('input', () => { tl.stop(); set(+inp.value); out.textContent = fmt ? fmt(+inp.value) : (+inp.value).toFixed(step < 1 ? 2 : 0); dirty = true; });
      inp.addEventListener('change', () => { tl.touched(track); commit(); });
      syncers.push(show); show();
      return h('label', { class: 'f' }, h('span', null, label, out), inp);
    };
    const pct = v => Math.round(v * 100) + '%';
    // shape
    Rt.append(sec('Shape', 'curve', null,
      h('div', { class: 'note' }, 'Drag the pink dots in the view to bend the DNA. Turn the view to move them in depth. Key different shapes and it morphs between them.'),
      h('div', { class: 'acts' }, SHAPES.map(([id, nm]) => h('button', { class: 'btn', onclick: () => { tl.stop(); S.curve = shapeOf(id, S.seq.length); dirty = true; tl.touched('curve'); commit(); setTimeout(() => frameAll(true), 30); } }, nm))),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { S.curve = S.curve.map(p => [p[0], p[1], -p[2]]); dirty = true; tl.touched('curve'); commit(); } }, '⇋ Mirror depth'), h('button', { class: 'btn', onclick: () => { S.curve = S.curve.map(p => [p[0], -p[1], p[2]]); dirty = true; tl.touched('curve'); commit(); } }, '⇅ Flip'))));
    // helix
    Rt.append(sec('Helix', null, null,
      h('div', { style: { display: 'flex', alignItems: 'center' } }, h('div', { style: { flex: 1 } }, slider('Twist', 0, 1.6, 0.01, () => S.twist, v => S.twist = v, 'twist', pct)), kb('twist')),
      h('div', { style: { display: 'flex', alignItems: 'center' } }, h('div', { style: { flex: 1 } }, slider('Spin', -720, 720, 1, () => S.phase, v => S.phase = v, 'phase', v => Math.round(v) + '°')), kb('phase')),
      h('div', { style: { display: 'flex', alignItems: 'center' } }, h('div', { style: { flex: 1 } }, slider('Unzip (pull strands apart)', 0, 60, 0.5, () => S.apart, v => S.apart = v, 'apart', v => v.toFixed(1) + ' Å')), kb('apart')),
      h('div', { style: { display: 'flex', alignItems: 'center' } }, h('div', { style: { flex: 1 } }, slider('Grow (build it base by base)', 0, 1, 0.01, () => S.grow, v => S.grow = v, 'grow', pct)), kb('grow'))));
    // replication
    const F = S.fork;
    Rt.append(sec('Replication', 'fork', tog(() => F.on, v => F.on = v, 'fork'),
      F.on ? [
        slider('Fork position', 0, 1, 0.01, () => F.at, v => F.at = v, 'fork', pct),
        slider('Opened', 0, 1, 0.01, () => F.open, v => F.open = v, 'fork', pct),
        slider('Copied (new strands)', 0, 1, 0.01, () => F.copy, v => F.copy = v, 'fork', pct),
        slider('Arm angle', 10, 150, 1, () => F.angle, v => F.angle = v, 'fork', v => Math.round(v) + '°'),
        h('div', { class: 'note' }, 'Drag the orange dots to swing the arms. The newest bit of each new strand is an RNA primer (pink, U).'),
        h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { delete F.arm1; delete F.arm2; dirty = true; tl.touched('fork'); commit(); } }, 'Reset arms'))
      ] : h('div', { class: 'note' }, 'Helicase opens a fork; polymerases copy each strand; primase lays RNA primers; topoisomerase relieves the twist ahead.')));
    // transcription
    const T = S.tx;
    Rt.append(sec('Transcription', 'tx', tog(() => T.on, v => T.on = v, 'tx'),
      T.on ? [slider('RNA polymerase position', 0, 1, 0.01, () => T.at, v => T.at = v, 'tx', pct), slider('Started at', 0, 1, 0.01, () => T.start, v => T.start = v, 'tx', pct),
        h('div', { class: 'note' }, 'RNA (pink, U for T) pairs with strand 2 inside the bubble, then peels away as the transcript.')]
        : h('div', { class: 'note' }, 'RNA polymerase opens a bubble and copies one strand into RNA as it travels.')));
    // nucleosome
    const Hs = S.histone;
    Rt.append(sec('Nucleosome', 'histone', tog(() => Hs.on, v => Hs.on = v, 'histone'),
      Hs.on ? [slider('Wound round', 0, 1, 0.01, () => Hs.wrap, v => Hs.wrap = v, 'histone', pct), slider('Where on the DNA', 0, 1, 0.01, () => Hs.at, v => Hs.at = v, 'histone', pct), slider('Turn the octamer', -180, 180, 1, () => Hs.side, v => Hs.side = v, 'histone', v => Math.round(v) + '°'),
        h('div', { class: 'note' }, '147 bp wrap 1.65 left-handed turns round the octamer (two each of H2A, H2B, H3, H4), as in the nucleosome structure 1KX5.')]
        : h('div', { class: 'note' }, 'Wind the DNA round a histone octamer. Works best with 147 bp or more.')));
    // sequence
    const ta = h('textarea', { spellcheck: false, onchange: () => { setSeq(ta.value); } }); ta.value = S.seq;
    const nIn = h('input', { type: 'text', value: String(S.seq.length), style: { width: '64px' }, inputmode: 'numeric' });
    Rt.append(sec('Sequence', null, null,
      h('label', { class: 'f' }, h('span', null, 'Strand 1, 5′ → 3′', h('output', null, S.seq.length + ' bp')), ta),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => setSeq(D.DEFAULT_SEQ) }, 'Nucleosome DNA (146 bp)'), h('button', { class: 'btn', onclick: () => setSeq(D.random(Math.max(8, Math.min(400, +nIn.value || 40)))) }, '🎲 Random'), nIn, h('span', { class: 'note', style: { padding: 0 } }, 'bp')),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => $('#pdbFile').click() }, '📄 From a PDB file…')),
      h('div', { class: 'note' }, 'A .pdb or .cif file from the Protein Data Bank (e.g. 1KX5, 1BNA) gives its DNA sequence; the shape stays yours to bend.')));
    // out
    Rt.append(sec('Send and record', null, null, h('div', { class: 'acts' },
      h('button', { class: 'btn primary', onclick: () => tl.recordMenu() }, '⏺ Record…'),
      window.PsiHub ? h('button', { class: 'btn', onclick: () => sendModel('studio') }, 'Ψ 3D model to Studio') : null,
      window.PsiHub ? h('button', { class: 'btn', onclick: () => sendModel('clayform') }, '◕ 3D model to ClayForm') : null,
      h('button', { class: 'btn', onclick: savePicture }, '🖼 Save picture'),
      h('button', { class: 'btn', onclick: saveOBJ }, '⤓ OBJ file'))));
    syncRight();
  }
  function setSeq(s) {
    const S = spec(), q = D.clean(s); if (q.length < 4) { toast('That needs at least 4 bases (A, C, G, T)'); return; }
    const old = S.seq.length; S.seq = q.slice(0, 600);
    if (!old) { S.curve = shapeOf('straight', S.seq.length); dirty = true; commit(); fillLeft(); fillRight(); setTimeout(() => frameAll(true), 30); return; }
    // stretch the shape so it still fits the DNA
    const k = S.seq.length / Math.max(1, old), c = S.curve.reduce((a, p) => a.map((v, i) => v + p[i] / S.curve.length), [0, 0, 0]);
    S.curve = S.curve.map(p => p.map((v, i) => Math.round((c[i] + (v - c[i]) * k) * 10) / 10));
    if (P.anim.keys.curve) P.anim.keys.curve.forEach(kf => kf.v = kf.v.map(p => p.map((v, i) => Math.round((c[i] + (v - c[i]) * k) * 10) / 10)));
    dirty = true; commit(); fillRight(); setTimeout(() => frameAll(true), 30);
  }
  $('#pdbFile').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const txt = await f.text(), seq = pdbSeq(txt);
      if (!seq) throw new Error('No DNA found in that file');
      setSeq(seq); toast('Took ' + seq.length + ' bp of DNA from ' + f.name);
    } catch (x) { err('Reading the PDB file', x); }
  });
  // the first DNA chain's sequence, from ATOM/HETATM lines (PDB) or atom_site rows (mmCIF)
  function pdbSeq(txt) {
    const NA = { DA: 'A', DC: 'C', DG: 'G', DT: 'T', DU: 'U', A: 'A', C: 'C', G: 'G', U: 'U', T: 'T' }, chains = new Map();
    const take = (chain, res, num) => { const b = NA[res]; if (!b) return; if (!chains.has(chain)) chains.set(chain, new Map()); const m = chains.get(chain); if (!m.has(num)) m.set(num, b); };
    if (/^data_/m.test(txt) && /_atom_site\./.test(txt)) {
      const lines = txt.split(/\r?\n/), cols = []; let i = 0;
      for (; i < lines.length; i++) if (lines[i].startsWith('_atom_site.')) { cols.push(lines[i].trim().slice(11)); } else if (cols.length) break;
      const ci = n => cols.indexOf(n), cR = ci('label_comp_id'), cC = ci('auth_asym_id') >= 0 ? ci('auth_asym_id') : ci('label_asym_id'), cN = ci('auth_seq_id') >= 0 ? ci('auth_seq_id') : ci('label_seq_id');
      for (; i < lines.length; i++) { const l = lines[i]; if (!/^(ATOM|HETATM)/.test(l)) { if (l.startsWith('#')) break; continue; } const p = l.trim().split(/\s+/); take(p[cC], p[cR], p[cN]); }
    } else for (const l of txt.split(/\r?\n/)) if (/^(ATOM  |HETATM)/.test(l)) take(l.slice(21, 22), l.slice(17, 20).trim(), l.slice(22, 27).trim());
    let best = ''; for (const [, m] of chains) { const s = [...m.values()].join(''); if (/[ACGT]/.test(s) && s.length > best.length) best = s.replace(/U/g, 'T'); }
    return best;
  }

  // ---------- out: 3D models, pictures ----------
  function parts(budget) { if (dirty) rebuild(); return PsiExport.parts(R, it => it.group || null, { budget: budget || 110000 }); }
  async function sendModel(to) {
    try { const ps = parts(to === 'clayform' ? 80000 : 110000); if (!ps.length) throw new Error('Nothing to send'); await PsiHub.send(to, { kind: 'obj', parts: ps, text: ps[0].text, name: P.name }); }
    catch (e) { err('Sending the model', e); }
  }
  function saveOBJ() {
    try { if (dirty) rebuild(); const items2 = R.items.filter(i => !i.hidden), r = PsiExport.objOf(R, items2, null, 200000); download(new Blob([r.text], { type: 'text/plain' }), P.name + '.obj'); } catch (e) { err('Making the OBJ', e); }
  }
  function savePicture() { capture(2400).toBlob(b => download(b, P.name + '.png'), 'image/png'); }
  function download(blob, name) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

  // ---------- projects ----------
  async function openProject(p) {
    P = p; P.anim = P.anim || { dur: 8, keys: {} }; P.spec = Object.assign(baseSpec(D.clean(P.spec && P.spec.seq).length || 36), P.spec || {});
    $('#name').textContent = P.name; undo = []; redo = []; lastSnap = ''; commit(); undo = []; undoBtns();
    makeTimeline(); dirty = true; rebuild();
    if (P.cam) setCam(P.cam); else { R.cam.yaw = 0; R.cam.pitch = 0.25; R.cam.target = [0, 0, 0]; frameAll(false); }
    fillLeft(); fillRight(); camDirty = true;
    try { localStorage.setItem('dnastudio.last', P.id); } catch (e) { }
  }
  // put a starting point on the canvas (replacing the DNA there, keeping your animation and view)
  function loadScene(id) {
    if (P.spec.seq && !confirm('Replace the DNA on this canvas with “' + SCENES.find(s => s.id === id).name + '”?')) return;
    tl.stop(); const was = !P.spec.seq, n = newProject(id);
    P.spec = n.spec; P.scene = id; if (P.name === 'Untitled DNA') { P.name = n.name; $('#name').textContent = P.name; }
    dirty = true; rebuild(); commit(); fillLeft(); fillRight(); if (was || !P.cam) frameAll(true);
  }
  $('#name').onclick = () => { const n = prompt('Name', P.name); if (n && n.trim()) { P.name = n.trim(); $('#name').textContent = P.name; saveSoon(); } };
  $('#projBtn').onclick = projectsDialog;
  async function projectsDialog() {
    await saveNow();
    const all = ((await store('readonly', s => s.getAll()).catch(() => [])) || []).sort((a, b) => b.updated - a.updated);
    const d = h('dialog', null, h('h2', null, 'DNA projects'));
    const list = h('div', { class: 'plist' });
    for (const p of all) list.append(h('div', { class: 'pcard', onclick: () => { d.close(); openProject(p); } }, h('img', { src: p.thumb || '', alt: '' }), h('div', null, p.name), h('button', { title: 'Delete', onclick: async e => { e.stopPropagation(); if (!confirm('Delete “' + p.name + '”?')) return; await store('readwrite', s => s.delete(p.id)); e.target.closest('.pcard').remove(); if (p.id === P.id) { openProject(newProject('helix')); } } }, '✕')));
    d.append(h('div', { class: 'cat' }, 'New'), h('div', { class: 'acts' }, h('button', { class: 'btn primary', onclick: async () => { d.close(); await saveNow(); openProject(newProject('blank')); } }, '＋ Blank canvas'), SCENES.map(sc => h('button', { class: 'btn', onclick: async () => { d.close(); await saveNow(); openProject(newProject(sc.id)); saveNow(); } }, sc.em + ' ' + sc.name))), list,
      h('div', { class: 'acts', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn primary', onclick: () => d.close() }, 'Done')));
    d.addEventListener('close', () => setTimeout(() => d.remove(), 50)); document.body.append(d); d.showModal();
  }
  $('#leftBtn').onclick = () => { $('#left').classList.toggle('hide'); camDirty = true; };
  $('#rightBtn').onclick = () => { $('#right').classList.toggle('hide'); camDirty = true; };
  if (innerWidth < 760) $('#left').classList.add('hide');
  // phones: both panels start closed and slide over the view; tapping the view closes them
  if (innerWidth <= 600 || innerHeight <= 500) { $('#left').classList.add('hide'); $('#right').classList.add('hide'); }
  canvas.addEventListener('pointerdown', () => { if (innerWidth <= 600 || innerHeight <= 500) { $('#left').classList.add('hide'); $('#right').classList.add('hide'); } }, true);

  // ---------- inside another app (Studio, ClayForm): hand back what's made ----------
  const TOOL = window.PsiHub && PsiHub.toolFor && PsiHub.toolFor();
  if (TOOL) {
    const host = TOOL.short || 'the app', give = async (what) => {
      try {
        if (!P.spec.seq) throw new Error('Add some DNA first');
        if (what === 'model') { const ps = parts(TOOL.id === 'clayform' ? 80000 : 110000); if (!ps.length) throw new Error('Nothing to put in'); PsiHub.toolGive({ kind: 'obj', parts: ps, text: ps[0].text, name: P.name, here: true }); }
        else if (what === 'frames') { toast('Making frames…'); const r = await tl.frames(); PsiHub.toolGive({ kind: 'frames', blobs: r.blobs, fps: r.fps, name: P.name + ' animation' }); }
        else { const b = await new Promise(r => capture(1800).toBlob(r, 'image/png')); PsiHub.toolGive({ kind: 'image', blob: b, name: P.name }); }
      } catch (e) { err('Putting it in ' + host, e); }
    };
    const putBtn = h('button', { class: 'btn primary', onclick: () => {
      const d = h('dialog', null, h('h2', null, 'Put this in ' + host),
        h('div', { class: 'acts', style: { flexDirection: 'column', alignItems: 'stretch' } },
          h('button', { class: 'btn', onclick: () => { d.close(); give('model'); } }, '🧊 As a 3D model (each strand and protein its own part)'),
          TOOL.id === 'studio' ? h('button', { class: 'btn', onclick: () => { d.close(); give('frames'); } }, '🎞 As the animation (frames on the timeline)') : null,
          TOOL.id === 'studio' ? h('button', { class: 'btn', onclick: () => { d.close(); give('image'); } }, '🖼 As a picture of this view') : null,
          h('button', { class: 'btn', onclick: () => d.close() }, 'Cancel')));
      d.addEventListener('close', () => setTimeout(() => d.remove(), 50)); document.body.append(d); d.showModal();
    } }, '✓ Put in ' + host);
    $('#top').append(putBtn, h('button', { class: 'btn ic', title: 'Close', onclick: () => { saveNow(); PsiHub.toolClose(); } }, '✕'));
  }

  // items for the File / Edit / Insert menus at the top
  window.PsiMenus = () => ({
    file: [{ label: 'Save a picture', fn: savePicture }, { label: 'Save an OBJ 3D model', fn: saveOBJ }, { label: 'Record a video or frames…', fn: () => tl.recordMenu() }],
    edit: [{ label: 'Fit the view', fn: () => frameAll(true) }, { label: 'Key everything at the playhead', fn: () => tl.keyAll() }],
    insert: [...SCENES.map(sc => ({ label: sc.em + ' ' + sc.name, fn: () => loadScene(sc.id) })), { label: '📄 Sequence from a PDB file…', fn: () => $('#pdbFile').click() }, { label: '🎲 Random sequence (40 bp)', fn: () => setSeq(D.random(40)) }]
  });

  // ---------- Psi Phi ----------
  if (window.PsiHub && !PsiHub.EMBED) {
    PsiHub.mountHome($('#top'), $('#top').firstElementChild);
    PsiHub.mountSend($('#top'), () => [
      { to: 'studio', label: 'This DNA as a 3D model (each strand and protein its own part)', make: () => { const ps = parts(110000); if (!ps.length) throw new Error('Nothing to send'); return { kind: 'obj', parts: ps, text: ps[0].text, name: P.name }; } },
      { to: 'studio', label: 'The animation, as frames on Studio’s timeline', run: () => tl.recordMenu() },
      { to: 'clayform', label: 'This DNA as a 3D model, to sculpt or pose', make: () => { const ps = parts(80000); if (!ps.length) throw new Error('Nothing to send'); return { kind: 'obj', parts: ps, text: ps[0].text, name: P.name }; } },
      { to: 'final', label: 'A video of the animation', run: () => tl.recordMenu() },
      { to: 'studio', label: 'A picture of this view', make: () => new Promise(r => capture(1800).toBlob(b => r({ kind: 'image', blob: b, name: P.name }), 'image/png')) },
      { to: 'notes', label: 'A picture of this view', make: () => new Promise(r => capture(1800).toBlob(b => r({ kind: 'image', blob: b, name: P.name }), 'image/png')) },
      { to: 'tabula', label: 'A picture of this view, to paint over', make: () => new Promise(r => capture(1800).toBlob(b => r({ kind: 'image', blob: b, name: P.name }), 'image/png')) }
    ], $('#leftBtn'));
    window.PsiHubBeforeLeave = () => saveNow();
  }
  addEventListener('pagehide', () => { saveNow(); });
  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); tl.play(); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? $('#redoBtn') : $('#undoBtn')).click(); }
    else if (e.key === 'k') tl.keyAll();
    else if (e.key === 'f') frameAll(true);
  });

  // ---------- start ----------
  (async () => {
    const QS = new URLSearchParams(location.search); let p = null;
    try { const id = QS.get('proj') || (TOOL ? null : localStorage.getItem('dnastudio.last')); if (id && !QS.get('new')) p = await store('readonly', s => s.get(id)); } catch (e) { }
    if (TOOL) p = null;   // inside another app: always a fresh canvas
    if (!p) p = newProject(QS.get('new') || 'blank');
    await openProject(p);
    requestAnimationFrame(frame);
  })();
  window.DNAStudio = { get P() { return P; }, R, rebuild, capture, parts, get tl() { return tl; }, get built() { return built; }, loadScene: id => { openProject(newProject(id)); }, setSeq, frameAll };
})();
