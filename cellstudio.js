/* Cell Studio: build a cell from parts you can grab and move, then animate it; or zoom to the molecules —
   a living membrane, a crowded cytoplasm, kinesin walking a microtubule, ATP synthase turning.
   Sends 3D models (part by part) to Psi Phi Studio and ClayForm, and records videos and frames. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const GL = window.CellaGL, { M } = GL, CP = window.CellaParts, MOL = window.CSMol;
  const clone = v => JSON.parse(JSON.stringify(v));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function h(tag, a, ...kids) {
    const el = document.createElement(tag);
    if (a) for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); else if (k in el && typeof v !== 'string') el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat(5)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
    return el;
  }
  const err = (where, e) => { console.error(where, e); if (window.PsiError) window.PsiError(where + ': ' + (e && e.message || e)); };
  let toastT = 0; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };

  const canvas = $('#gl'), R = GL.create(canvas, { keep: true });
  if (!R) { $('#status').textContent = 'This device can’t draw 3D here (WebGL 2 is off).'; return; }
  R.bg = [0.043, 0.059, 0.071];

  // ---------- the project ----------
  let P = null, mode = 'cell', dirty = true, camDirty = true, saveT = 0, sel = null;
  const anim = () => P.anim[mode];
  function newProject(tpl) {
    const T = CP.TEMPLATES[tpl], parts = T ? T.make().filter(p => p.type !== 'dna') : [], mol = MOL.DEFAULTS();
    if (!T) for (const k of Object.keys(MOL.NAMES)) mol[k].on = false;   // a blank canvas: nothing in either view
    return {
      id: uid(), name: T ? T.label : 'Untitled cell', created: Date.now(), updated: Date.now(), mode: 'cell', cell: { parts }, mol, cut: { cell: 0, mol: 0 },
      cam: { cell: null, mol: null },
      anim: { cell: { dur: 8, keys: {} }, mol: { dur: 8, keys: { clock: [{ t: 0, v: 0, ease: 'linear' }, { t: 8, v: 8, ease: 'linear' }] } } }
    };
  }

  // ---------- storage ----------
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('psiphi-cellstudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('projects', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const store = async (mode2, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('projects', mode2), q = fn(t.objectStore('projects')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  const strip = parts => parts.map(p => { const q = Object.assign({}, p); for (const k in q) if (k.startsWith('_')) delete q[k]; return q; });
  function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveNow, 800); }
  async function saveNow() {
    clearTimeout(saveT); if (!P || (!P.cell.parts.length && !Object.keys(MOL.NAMES).some(k => P.mol[k].on))) return;
    try { P.updated = Date.now(); P.mode = mode; P.cam[mode] = camState(); P.thumb = thumb(); const o = Object.assign({}, P, { cell: { parts: strip(P.cell.parts) } }); await store('readwrite', s => s.put(clone(o))); localStorage.setItem('cellstudio.last', P.id); } catch (e) { err('Saving', e); }
  }
  function thumb() { try { return capture(320).toDataURL('image/jpeg', 0.7); } catch (e) { return ''; } }

  // ---------- undo ----------
  let undo = [], redo = [], lastSnap = '';
  const snap = () => JSON.stringify({ parts: strip(P.cell.parts), mol: P.mol, anim: P.anim, cut: P.cut });
  function commit() { const s = snap(); if (s === lastSnap) return; if (lastSnap) undo.push(lastSnap); if (undo.length > 60) undo.shift(); redo = []; lastSnap = s; saveSoon(); undoBtns(); }
  function restore(s) { const o = JSON.parse(s); P.cell.parts = o.parts; P.mol = o.mol; P.anim = o.anim; P.cut = o.cut; lastSnap = s; tl.setAnim(anim()); needFull(); fillLeft(); fillRight(); saveSoon(); undoBtns(); }
  function undoBtns() { $('#undoBtn').disabled = !undo.length; $('#redoBtn').disabled = !redo.length; }
  $('#undoBtn').onclick = () => { if (!undo.length) return; redo.push(lastSnap); restore(undo.pop()); };
  $('#redoBtn').onclick = () => { if (!redo.length) return; undo.push(lastSnap); restore(redo.pop()); };

  // ================= CELL: parts built once, moved by matrices =================
  const built = new Map();   // part id → { key, items, model (the part's matrix when built) }
  let fullKey = '';
  const shapeKey = p => { const q = {}; for (const k in p) if (!/^(pos|rot|size|hidden|name|label|_.*)$/.test(k)) q[k] = p[k]; return JSON.stringify(q); };
  function needFull() { fullKey = ''; dirty = true; }
  function buildCell() {
    const parts = P.cell.parts, key = parts.map(shapeKey).join('|') + JSON.stringify(parts.filter(p => p.type === 'membrane' || p.type === 'nucleus').map(p => [p.pos, p.size, p.rot]));
    if (key !== fullKey) {
      for (const [, b] of built) for (const it of b.items) R.dispose(it);
      built.clear();
      const env = CP.envOf(parts); env.parts = parts;
      for (const p of parts) {
        const T = CP.TYPES[p.type]; if (!T) continue;
        let its = []; try { its = T.build(p, env) || []; } catch (e) { console.error(p.type, e); }
        its.forEach(it => { it.part = p.id; it.base = it.model ? new Float32Array(it.model) : null; });
        built.set(p.id, { items: its, model: CP.modelOf(p), inst: p._inst });
      }
      fullKey = key;
    }
    // where each part is now (moved, turned or resized since it was built): one matrix for all its pieces
    R.items = [];
    for (const p of parts) {
      const b = built.get(p.id); if (!b) continue;
      const d = M.mul(CP.modelOf(p), M.inv(b.model));
      for (const it of b.items) { it.hidden = !!p.hidden; it.model = it.base ? M.mul(d, it.base) : d; if (it.kind === 'mesh' && p.type === 'membrane' && p.opacity != null) it.opacity = p.opacity; R.items.push(it); }
      b.delta = d;
    }
    applyCut(); dirty = false; camDirty = true; status(); emptyMsg();
  }
  // proteins from the PDB arrive later: rebuild when they do
  function loadProteins() { for (const p of P.cell.parts) if (p.type === 'protein' && p.pdb && window.CellaMol && !CellaMol.blobOf(p.pdb)) CellaMol.load(p.pdb).then(() => needFull()).catch(() => { }); }

  // ================= MOLECULES =================
  const molItems = new Map(); let molBuilt = null;
  function buildMol() {
    try {
      molBuilt = MOL.build(P.mol);
      const seen = new Set();
      for (const [name, data] of Object.entries(molBuilt.groups)) { seen.add(name); let it = molItems.get(name); if (!it) { it = { kind: 'spheres', set: { data, version: 1 }, group: name }; molItems.set(name, it); } else { it.set.data = data; it.set.version++; } it.hidden = false; }
      for (const [n, it] of molItems) if (!seen.has(n)) it.hidden = true;
      R.items = [...molItems.values()];
    } catch (e) { err('Building the molecules', e); }
    applyCut(); dirty = false; camDirty = true; status(); emptyMsg();
  }
  const rebuild = () => mode === 'cell' ? buildCell() : buildMol();

  // ---------- cutting open: a plane that sweeps in from the front ----------
  let sceneBox = null;
  function applyCut() {
    const c = P.cut[mode] || 0; if (!c) { R.clip.on = false; return; }
    if (!sceneBox) sceneBox = PsiExport.box({ clip: { on: false } }, R.items.filter(i => !i.hidden));
    if (!sceneBox) return; const z0 = sceneBox[1][2], z1 = sceneBox[0][2];
    R.clip.on = true; R.clip.plane = [0, 0, 1, -(z0 + (z1 - z0) * c * 0.98)];
  }
  function status() {
    if (mode === 'cell') { const n = P.cell.parts.filter(p => !p.hidden).length; $('#status').textContent = n + ' parts · drag a part to move it · tap empty space and drag to turn'; }
    else $('#status').textContent = 'Patch of cell, ' + P.mol.bilayer.w + ' × ' + P.mol.bilayer.d + ' nm · ' + (+P.mol.clock).toFixed(1) + ' s';
  }

  // ---------- camera ----------
  const camState = () => ({ yaw: R.cam.yaw, pitch: R.cam.pitch, dist: R.cam.dist, target: R.cam.target.slice() });
  function setCam(c) { if (!c || !c.dist) return; R.cam.yaw = c.yaw; R.cam.pitch = c.pitch; R.cam.dist = c.dist; R.cam.target = c.target.slice(); camDirty = true; }
  function frameAll(animate) {
    if (dirty) rebuild(); const bx = PsiExport.box({ clip: { on: false } }, R.items.filter(i => !i.hidden));
    if (!bx) { setCam({ yaw: R.cam.yaw, pitch: R.cam.pitch, dist: mode === 'cell' ? 40 : 170, target: mode === 'cell' ? [0, 0, 0] : [0, 15, 0] }); return; }
    const [lo, hi] = bx, c = lo.map((v, i) => (v + hi[i]) / 2), r = Math.max(0.5, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2);
    const to = { yaw: R.cam.yaw, pitch: R.cam.pitch, dist: r / Math.tan(R.cam.fov / 2) * 1.02, target: c };
    if (!animate) return setCam(to);
    const from = camState(), t0 = performance.now(); const step = now => { const u = Math.min(1, (now - t0) / 350), e = u * u * (3 - 2 * u); setCam(PsiTL.mix(from, to, e)); if (u < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  const minD = () => mode === 'cell' ? 0.5 : 5, maxD = () => mode === 'cell' ? 400 : 3000;

  // ---------- picking and moving things in the view ----------
  // candidates: each visible part (its pieces, if it has several) or each molecular system
  function pickables() {
    const out = [];
    if (mode === 'cell') for (const p of P.cell.parts) {
      if (p.hidden) continue; const b = built.get(p.id); if (!b) continue;
      if (b.inst && b.inst.length && CP.TYPES[p.type] && CP.TYPES[p.type].count) for (const [c, r] of b.inst.slice(0, 400)) out.push({ id: p.id, c: M.xf(b.delta || M.ident(), c), r });
      else out.push({ id: p.id, c: p.pos, r: Math.max(...p.size.map(Math.abs)) * (p.type === 'membrane' ? 1 : 0.8) });
    } else if (molBuilt) for (const hd of molBuilt.handles) out.push({ id: hd.sys, c: hd.p, r: hd.sys === 'bilayer' ? 26 : hd.sys === 'mt' ? 14 : 8 });
    return out;
  }
  function pickAt(x, y) {
    const rc = canvas.getBoundingClientRect(), px = x - rc.left, py = y - rc.top; let best = null, bs = 1;
    for (const q of pickables()) {
      const s = R.project(q.c); if (!s || !s.front) continue;
      const e = R.project([q.c[0] + R.cam.dist * 0.001, q.c[1], q.c[2]]), k = e ? Math.hypot(e.x - s.x, e.y - s.y) / (R.cam.dist * 0.001) : 1, rp = Math.max(14, q.r * k);
      const sc = Math.hypot(s.x - px, s.y - py) / rp; if (sc < bs) { bs = sc; best = q.id; }
    }
    return best;
  }
  const selPart = () => mode === 'cell' ? P.cell.parts.find(p => p.id === sel) : null;
  function selCentre() { if (mode === 'cell') { const p = selPart(); return p ? p.pos : null; } const s = P.mol[sel]; return s && s.pos ? s.pos : null; }
  function dragTo(p0, x, y) {
    const ray = R.ray(x, y), e = R.eye(), f = [R.cam.target[0] - e[0], R.cam.target[1] - e[1], R.cam.target[2] - e[2]], l = Math.hypot(...f), n = f.map(v => v / l);
    const den = n[0] * ray.d[0] + n[1] * ray.d[1] + n[2] * ray.d[2]; if (Math.abs(den) < 1e-6) return p0;
    const t = ((p0[0] - ray.o[0]) * n[0] + (p0[1] - ray.o[1]) * n[1] + (p0[2] - ray.o[2]) * n[2]) / den;
    return [ray.o[0] + ray.d[0] * t, ray.o[1] + ray.d[1] * t, ray.o[2] + ray.d[2] * t];
  }
  const rnd2 = v => Math.round(v * 100) / 100;
  // gizmo: the move dot at the centre, and a size dot to its right
  const svg = $('#over'), NS = 'http://www.w3.org/2000/svg';
  function gizmo() {
    const c = selCentre(); if (!c || !R.last) return null; const s = R.project(c); if (!s || !s.front) return null;
    return { c, s, size: mode === 'cell' ? { x: s.x + 64, y: s.y } : null };
  }
  function drawOverlay() {
    svg.innerHTML = ''; const g = gizmo(); if (!g) return;
    const el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); return e; };
    if (g.size) { el('line', { x1: g.s.x, y1: g.s.y, x2: g.size.x, y2: g.size.y, stroke: 'rgba(240,172,95,.7)', 'stroke-width': 2 }); el('rect', { x: g.size.x - 9, y: g.size.y - 9, width: 18, height: 18, rx: 4, fill: '#f0ac5f', stroke: '#101418', 'stroke-width': 2.5 }); }
    el('circle', { cx: g.s.x, cy: g.s.y, r: 13, fill: 'rgba(111,211,168,.25)', stroke: '#6fd3a8', 'stroke-width': 2.5 });
    el('circle', { cx: g.s.x, cy: g.s.y, r: 4, fill: '#6fd3a8' });
  }

  const ptrs = new Map(); let gest = null;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    if (ptrs.size === 1) {
      const g = gizmo(), rc = canvas.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top;
      if (g && g.size && Math.hypot(px - g.size.x, py - g.size.y) < 20) { const p = selPart(); gest = { kind: 'size', x: e.clientX, size: p.size.slice() }; tl.stop(); return; }
      if (g && Math.hypot(px - g.s.x, py - g.s.y) < 24) { gest = { kind: 'move', c0: g.c.slice(), grab: dragTo(g.c, e.clientX, e.clientY) }; tl.stop(); return; }
      gest = { kind: 'orbit', x: e.clientX, y: e.clientY, yaw: R.cam.yaw, pitch: R.cam.pitch, tap: true };
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()]; gest = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), dist: R.cam.dist, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, target: R.cam.target.slice() };
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; const pt = ptrs.get(e.pointerId); pt.x = e.clientX; pt.y = e.clientY;
    if (!gest) return;
    if (gest.kind === 'move') {
      const q = dragTo(gest.c0, e.clientX, e.clientY), np = gest.c0.map((v, i) => rnd2(v + q[i] - gest.grab[i]));
      if (mode === 'cell') { selPart().pos = np; } else { const s = P.mol[sel]; if (sel === 'atp' || sel === 'chan') np[1] = s.pos[1]; s.pos = np; }
      gest.moved = true; dirty = true; return;
    }
    if (gest.kind === 'size') { const k = Math.exp((e.clientX - gest.x) / 140), p = selPart(); p.size = gest.size.map(v => rnd2(v * k)); gest.moved = true; dirty = true; return; }
    if (gest.kind === 'orbit' && ptrs.size === 1) { if (Math.hypot(e.clientX - pt.x0, e.clientY - pt.y0) > 6) gest.tap = false; if (!gest.tap) { R.cam.yaw = gest.yaw - (e.clientX - gest.x) * 0.008; R.cam.pitch = Math.max(-1.5, Math.min(1.5, gest.pitch + (e.clientY - gest.y) * 0.008)); camDirty = true; camMoved(); } }
    else if (gest.kind === 'pinch' && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      R.cam.dist = Math.max(minD(), Math.min(maxD(), gest.dist * gest.d / Math.max(10, d))); panBy((a.x + b.x) / 2 - gest.mx, (a.y + b.y) / 2 - gest.my, gest.target); camDirty = true; camMoved();
    }
  });
  function panBy(dx, dy, from) {
    const e = R.eye(), f = [R.cam.target[0] - e[0], R.cam.target[1] - e[1], R.cam.target[2] - e[2]], l = Math.hypot(...f), fw = f.map(v => v / l);
    const rr = [-fw[2], 0, fw[0]], kk = Math.hypot(...rr) || 1, right = rr.map(v => v / kk), up = [right[1] * fw[2] - right[2] * fw[1], right[2] * fw[0] - right[0] * fw[2], right[0] * fw[1] - right[1] * fw[0]];
    const k = 2 * R.cam.dist * Math.tan(R.cam.fov / 2) / Math.max(1, canvas.clientHeight);
    R.cam.target = from.map((v, i) => v - right[i] * dx * k + up[i] * dy * k);
  }
  const endPtr = e => {
    const pt = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
    if (gest && (gest.kind === 'move' || gest.kind === 'size') && gest.moved) { tl.touched(mode === 'cell' ? 'part:' + sel : 'sys:' + sel); commit(); fillRight(); }
    else if (gest && gest.kind === 'orbit' && gest.tap && pt) { select(pickAt(pt.x, pt.y)); }
    if (!ptrs.size) gest = null; else if (ptrs.size === 1) { const [p] = [...ptrs.values()]; gest = { kind: 'orbit', x: p.x, y: p.y, yaw: R.cam.yaw, pitch: R.cam.pitch }; }
    camDirty = true;
  };
  canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (e.shiftKey) panBy(-e.deltaX, -e.deltaY, R.cam.target); else R.cam.dist = Math.max(minD(), Math.min(maxD(), R.cam.dist * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)))); camDirty = true; camMoved(); }, { passive: false });
  canvas.addEventListener('dblclick', () => frameAll(true));
  let camT = 0; function camMoved() { clearTimeout(camT); camT = setTimeout(() => { tl.touched('cam'); saveSoon(); }, 400); }
  function select(id) { sel = id || null; fillLeft(); fillRight(); camDirty = true; }

  // ---------- labels ----------
  let lastLabels = [];
  function drawLabels() {
    const L = $('#labels'); L.innerHTML = ''; lastLabels = []; if (!R.last || P.labels === false) return;
    const W = canvas.clientWidth, H = canvas.clientHeight, placed = [], e = R.eye();
    const cands = [];
    if (mode === 'cell') for (const p of P.cell.parts) { if (p.hidden || p.label === false) continue; const b = built.get(p.id); const pts = b && b.inst && b.inst.length ? b.inst.slice(0, 30).map(([c, r]) => M.xf(b.delta || M.ident(), [c[0], c[1] + r, c[2]])) : [[p.pos[0], p.pos[1] + (p.type === 'membrane' ? p.size[1] : p.size[1] * 0.6), p.pos[2]]]; cands.push({ name: p.name, pts, sel: p.id === sel }); }
    else if (molBuilt) for (const a of molBuilt.anchors) cands.push({ name: a.name, pts: a.pts });
    const plane = R.clip.on ? R.clip.plane : null;
    for (const a of cands.sort((x, y) => (y.sel ? 1 : 0) - (x.sel ? 1 : 0))) {
      let best = null, bd = 1e18;
      for (const p of a.pts) { if (plane && p[0] * plane[0] + p[1] * plane[1] + p[2] * plane[2] + plane[3] > 0) continue; const s = R.project(p); if (!s || !s.front || s.x < 16 || s.y < 24 || s.x > W - 16 || s.y > H - 16) continue; const d = (p[0] - e[0]) ** 2 + (p[1] - e[1]) ** 2 + (p[2] - e[2]) ** 2; if (d < bd) { bd = d; best = s; } }
      if (!best) continue; const w = a.name.length * 7 + 16, y = best.y - 8;
      if (!placed.every(q => Math.abs(q.x - best.x) > (q.w + w) / 2 + 6 || Math.abs(q.y - y) > 24)) continue;
      placed.push({ x: best.x, y, w }); lastLabels.push({ text: a.name, x: best.x, y });
      L.append(h('div', { class: 'lab', style: { left: best.x + 'px', top: y + 'px', borderColor: a.sel ? '#6fd3a8' : '' } }, a.name));
    }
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
  function capture(maxW) {
    if (dirty) rebuild(); R.render(); drawLabels();
    const s = canvas, k = Math.min(1, maxW / s.width), w = Math.round(s.width * k / 2) * 2, hh = Math.round(s.height * k / 2) * 2;
    const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.drawImage(s, 0, 0, w, hh);
    const sc = w / canvas.clientWidth; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const l of lastLabels) { x.font = (12.5 * sc) + 'px -apple-system,system-ui,sans-serif'; const tw = x.measureText(l.text).width + 16 * sc, th = 22 * sc, X = l.x * sc, Y = (l.y - 11) * sc; x.fillStyle = 'rgba(16,20,24,.84)'; x.fillRect(X - tw / 2, Y - th / 2, tw, th); x.fillStyle = '#e9eef2'; x.fillText(l.text, X, Y); }
    return c;
  }

  // ---------- the timeline: the camera, the cut, every part (or every molecular system), and the clock ----------
  const pickVals = p => ({ pos: p.pos, rot: p.rot, size: p.size, hidden: !!p.hidden, ...(p.opacity != null ? { opacity: p.opacity } : {}) });
  function tracks() {
    const T = [{ id: 'cam', label: 'Camera', get: camState, set: setCam }, { id: 'cut', label: 'Cut open', get: () => P.cut[mode], set: v => { P.cut[mode] = v; } }];
    if (mode === 'cell') for (const p of P.cell.parts) T.push({ id: 'part:' + p.id, label: p.name, get: () => pickVals(p), set: v => { Object.assign(p, v); } });
    else {
      T.push({ id: 'clock', label: 'Clock (molecules move)', get: () => P.mol.clock, set: v => P.mol.clock = v });
      for (const k of Object.keys(MOL.NAMES)) T.push({ id: 'sys:' + k, label: MOL.NAMES[k], get: () => P.mol[k], set: v => { P.mol[k] = Object.assign(P.mol[k], v); } });
    }
    return T;
  }
  let tl = null;
  function makeTimeline() {
    $('#tl').innerHTML = '';
    tl = PsiTL.create({ host: $('#tl'), anim: anim(), tracks, apply: () => { dirty = true; rebuild(); if (!tl || !tl.playing) syncRight(); }, onChange: () => { commit(); syncRight(); }, capture, name: () => P.name });
  }

  // ---------- left panel ----------
  function fillLeft() {
    const L = $('#left'); L.innerHTML = '';
    if (mode === 'cell') {
      L.append(h('div', { class: 'acts' }, h('button', { class: 'btn primary', onclick: addMenu }, '＋ Add part'), h('button', { class: 'btn', onclick: () => frameAll(true) }, '⤢ Fit')));
      if (!P.cell.parts.length) { L.append(h('div', { class: 'cat' }, 'Or start from a whole cell')); for (const [k, T] of Object.entries(CP.TEMPLATES)) L.append(h('button', { class: 'scene', onclick: () => useTemplate(k) }, h('span', { class: 'em' }, T.icon || '◍'), h('span', null, h('b', null, T.label)))); }
      const cats = new Map(); for (const p of P.cell.parts) { const c = (CP.TYPES[p.type] || {}).cat || 'Other'; if (!cats.has(c)) cats.set(c, []); cats.get(c).push(p); }
      for (const [c, list] of cats) { L.append(h('div', { class: 'cat' }, c)); for (const p of list) L.append(partRow(p)); }
      L.append(h('div', { class: 'cat' }, 'DNA'), h('div', { class: 'note' }, 'DNA has its own studio now, at atomic detail.'), h('div', { class: 'acts' }, h('a', { class: 'btn', href: 'dnastudio.html', onclick: e => { e.preventDefault(); saveNow().finally(() => location.href = 'dnastudio.html'); } }, '🧬 Open DNA Studio')));
    } else {
      L.append(h('div', { class: 'cat' }, 'In this patch'));
      for (const k of Object.keys(MOL.NAMES)) { const s = P.mol[k], col = { bilayer: '#f0ac5f', crowd: '#a3c4f3', mt: '#219ebc', atp: '#e76f51', chan: '#5cd0b3' }[k]; L.append(h('div', { class: 'prow' + (sel === k ? ' sel' : '') + (s.on ? '' : ' off'), onclick: () => select(k) }, h('span', { class: 'sw', style: { background: col } }), h('span', { class: 'nm' }, MOL.NAMES[k]), h('button', { class: 'eye', title: s.on ? 'Hide' : 'Show', onclick: e => { e.stopPropagation(); s.on = !s.on; dirty = true; tl.touched('sys:' + k); commit(); fillLeft(); } }, s.on ? '👁' : '–'))); }
      L.append(h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => frameAll(true) }, '⤢ Fit view'), h('button', { class: 'btn', onclick: () => { P.mol = MOL.DEFAULTS(); dirty = true; commit(); fillLeft(); fillRight(); } }, '↺ Reset patch')));
      L.append(h('div', { class: 'note' }, 'Tap something to select it, then drag its green dot to move it. Press ▶: the clock makes everything move.'));
    }
    L.append(h('div', { class: 'cat' }, 'View'));
    L.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: P.labels !== false, onchange: e => { P.labels = e.target.checked; camDirty = true; saveSoon(); } }), 'Labels'));
    const cut = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: P.cut[mode] || 0, oninput: () => { P.cut[mode] = +cut.value; sceneBox = null; applyCut(); camDirty = true; }, onchange: () => { tl.touched('cut'); commit(); } });
    L.append(h('label', { class: 'f' }, h('span', null, 'Cut open (from the front)', h('button', { class: 'kbtn', onclick: e => { e.preventDefault(); tl.key('cut'); } }, '◆')), cut));
    cutInp = cut;
  }
  function useTemplate(k) {
    const T = CP.TEMPLATES[k]; P.cell.parts = T.make().filter(p => p.type !== 'dna'); if (P.name === 'Untitled cell') { P.name = T.label; $('#name').textContent = P.name; }
    needFull(); loadProteins(); commit(); fillLeft(); fillRight(); setTimeout(() => frameAll(true), 50);
  }
  function emptyMsg() {
    const none = mode === 'cell' ? !P.cell.parts.length : !Object.keys(MOL.NAMES).some(k => P.mol[k].on);
    let el = $('#emptyMsg'); if (!none) { if (el) el.remove(); return; } if (el) el.remove();
    el = h('div', { id: 'emptyMsg', style: { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center', maxWidth: '460px', padding: '18px', background: 'rgba(23,29,35,.92)', border: '1px solid #2c3740', borderRadius: '14px' } },
      h('div', { style: { fontSize: '17px', fontWeight: 600, marginBottom: '6px' } }, 'Blank canvas'),
      mode === 'cell' ? [h('div', { class: 'note', style: { marginBottom: '10px' } }, 'Add parts one by one, or start from a whole cell.'), h('div', { class: 'acts', style: { justifyContent: 'center' } }, h('button', { class: 'btn primary', onclick: e => addMenu(e) }, '＋ Add part'), Object.entries(CP.TEMPLATES).slice(0, 4).map(([k, T]) => h('button', { class: 'btn', onclick: () => useTemplate(k) }, (T.icon || '') + ' ' + T.label)))]
        : [h('div', { class: 'note', style: { marginBottom: '10px' } }, 'Add what you want in this patch of cell:'), h('div', { class: 'acts', style: { justifyContent: 'center' } }, Object.keys(MOL.NAMES).map(k => h('button', { class: 'btn', onclick: () => { P.mol[k].on = true; dirty = true; commit(); fillLeft(); select(k); setTimeout(() => frameAll(true), 50); } }, '＋ ' + MOL.NAMES[k])))]);
    $('#stage').append(el);
  }
  function partRow(p) {
    const T = CP.TYPES[p.type] || {};
    return h('div', { class: 'prow' + (sel === p.id ? ' sel' : '') + (p.hidden ? ' off' : ''), onclick: () => select(p.id) },
      h('span', { class: 'sw', style: { background: p.color } }), h('span', { class: 'nm' }, (T.icon ? T.icon + ' ' : '') + p.name),
      h('button', { class: 'eye', title: p.hidden ? 'Show' : 'Hide', onclick: e => { e.stopPropagation(); p.hidden = !p.hidden; dirty = true; tl.touched('part:' + p.id); commit(); fillLeft(); } }, p.hidden ? '–' : '👁'));
  }
  function addMenu(e) {
    if (!e || !e.currentTarget) e = { currentTarget: document.querySelector('.hub-mbar') || $('#top') };
    const m = h('div', { class: 'menu' }), cats = new Map();
    for (const [k, T] of Object.entries(CP.TYPES)) { if (k === 'dna') continue; if (T.single && P.cell.parts.some(p => p.type === k)) continue; const c = T.cat || 'Other'; if (!cats.has(c)) cats.set(c, []); cats.get(c).push([k, T]); }
    for (const [c, list] of cats) { m.append(h('div', { class: 'cat' }, c)); for (const [k, T] of list) m.append(h('button', { onclick: () => { close(); addPart(k); } }, h('span', null, T.icon || '•'), T.label)); }
    const r = e.currentTarget.getBoundingClientRect(); m.style.left = r.left + 'px'; m.style.top = (r.bottom + 6) + 'px'; document.body.append(m);
    const close = () => { m.remove(); removeEventListener('pointerdown', out, true); }, out = ev => { if (!m.contains(ev.target)) close(); };
    setTimeout(() => addEventListener('pointerdown', out, true), 0);
  }
  function addPart(type) {
    const cell = P.cell.parts.find(p => p.type === 'membrane'), p = CP.part(type, {});
    if (!CP.TYPES[type].count && cell && type !== 'membrane' && type !== 'wall') p.pos = [rnd2(cell.pos[0] + cell.size[0] * 0.3), cell.pos[1], rnd2(cell.pos[2])];
    P.cell.parts.push(p); needFull(); loadProteins(); commit(); select(p.id); toast(p.name + ' added: drag its green dot to place it');
  }

  // ---------- right panel: the selected thing ----------
  const syncers = []; let cutInp = null;
  function syncRight() { for (const f of syncers) try { f(); } catch (e) { } if (cutInp) cutInp.value = P.cut[mode] || 0; }
  function fillRight() {
    const Rt = $('#right'); Rt.innerHTML = ''; syncers.length = 0;
    const slider = (label, min, max, step, get, set, track, fmt) => {
      const out = h('output'), inp = h('input', { type: 'range', min, max, step });
      const show = () => { inp.value = get(); out.textContent = fmt ? fmt(+get()) : (+get()).toFixed(step < 1 ? 2 : 0); };
      inp.addEventListener('input', () => { tl.stop(); set(+inp.value); out.textContent = fmt ? fmt(+inp.value) : (+inp.value).toFixed(step < 1 ? 2 : 0); dirty = true; });
      inp.addEventListener('change', () => { tl.touched(track); commit(); });
      syncers.push(show); show(); return h('label', { class: 'f' }, h('span', null, label, out), inp);
    };
    const keyBtn = id => { const b = h('button', { class: 'kbtn', title: 'Key this at the playhead', onclick: () => { tl.key(id); syncRight(); } }, '◆'); syncers.push(() => b.classList.toggle('has', !!(anim().keys[id] && anim().keys[id].length))); return b; };
    const xyz = (label, get, set, track, step) => { const ins = [0, 1, 2].map(i => h('input', { type: 'number', step: step || 0.1, onchange: () => { const v = get().slice(); v[i] = +ins[i].value || 0; set(v); dirty = true; tl.touched(track); commit(); } })); syncers.push(() => { const v = get(); ins.forEach((n, i) => { if (document.activeElement !== n) n.value = rnd2(v[i]); }); }); return h('div', null, h('div', { class: 'note' }, label), h('div', { class: 'xyz' }, ['x', 'y', 'z'].map((a, i) => h('label', null, a, ins[i])))); };
    if (mode === 'cell') {
      const p = selPart();
      if (!p) { Rt.append(h('div', { class: 'sec' }, h('h3', null, 'Nothing selected'), h('div', { class: 'note' }, 'Tap a part in the view or the list. Drag its green dot to move it and the orange square to resize it. Turn on ● Auto-key on the timeline and every move becomes a keyframe.'))); syncRight(); return; }
      const T = CP.TYPES[p.type] || {}, id = 'part:' + p.id;
      const nm = h('input', { type: 'text', value: p.name, onchange: () => { p.name = nm.value || p.name; commit(); fillLeft(); } });
      Rt.append(h('div', { class: 'sec' }, h('h3', null, (T.icon || '') + ' ' + (T.label || p.type), h('span', { class: 'grow' }), keyBtn(id)), h('label', { class: 'f' }, h('span', null, 'Name'), nm),
        h('label', { class: 'f' }, h('span', null, 'Colour'), h('input', { type: 'color', value: p.color, onchange: e => { p.color = e.target.value; needFull(); commit(); fillLeft(); } })),
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: p.label !== false, onchange: e => { p.label = e.target.checked; camDirty = true; commit(); } }), 'Label it')));
      const sz = () => Math.cbrt(Math.abs(p.size[0] * p.size[1] * p.size[2])) || 1;
      Rt.append(h('div', { class: 'sec' }, h('h3', null, 'Place', h('span', { class: 'grow' }), keyBtn(id)),
        xyz('Position (µm)', () => p.pos, v => p.pos = v, id, 0.1),
        slider('Size', 0.1, 30, 0.01, () => sz(), v => { const k = v / sz(); p.size = p.size.map(s => rnd2(s * k)); }, id, v => v.toFixed(2) + ' µm'),
        xyz('Stretch x, y, z (µm)', () => p.size, v => p.size = v.map(x => Math.max(0.02, x)), id, 0.1),
        slider('Turn x', -180, 180, 1, () => p.rot[0], v => p.rot = [v, p.rot[1], p.rot[2]], id, v => Math.round(v) + '°'),
        slider('Turn y', -180, 180, 1, () => p.rot[1], v => p.rot = [p.rot[0], v, p.rot[2]], id, v => Math.round(v) + '°'),
        slider('Turn z', -180, 180, 1, () => p.rot[2], v => p.rot = [p.rot[0], p.rot[1], v], id, v => Math.round(v) + '°'),
        p.opacity != null ? slider('See-through', 0.03, 1, 0.01, () => p.opacity, v => p.opacity = v, id) : null));
      // the part's own settings (these rebuild it)
      const F = (T.fields || []).filter(f => !(f[4] && !f[4](p)));
      if (F.length) {
        const box = h('div', { class: 'sec' }, h('h3', null, 'Settings'));
        if (T.count) box.append(slider('How many', 1, T.count === true ? Math.max(200, (p.count || 1) * 3) : 200, 1, () => p.count || 1, v => { p.count = v; needFull(); }, id));
        for (const [k, label, kind, extra] of F) {
          if (k === 'opacity') continue;
          if (kind === 'num') box.append(slider(label, extra[0], extra[1], extra[2], () => p[k], v => { p[k] = v; needFull(); }, id));
          else if (kind === 'bool') box.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!p[k], onchange: e => { p[k] = e.target.checked; needFull(); commit(); } }), label));
          else if (kind === 'select') { const s = h('select', { onchange: () => { p[k] = s.value; needFull(); commit(); fillRight(); } }, extra.map(([v, l]) => h('option', { value: v, selected: p[k] === v }, l))); box.append(h('label', { class: 'f' }, h('span', null, label), s)); }
          else if (kind === 'color') box.append(h('label', { class: 'f' }, h('span', null, label), h('input', { type: 'color', value: p[k] || '#ffffff', onchange: e => { p[k] = e.target.value; needFull(); commit(); } })));
          else if (kind === 'text') { const t = h('input', { type: 'text', value: p[k] || '', onchange: () => { p[k] = t.value; needFull(); loadProteins(); commit(); } }); box.append(h('label', { class: 'f' }, h('span', null, label), t)); }
        }
        Rt.append(box);
      }
      Rt.append(h('div', { class: 'acts' },
        h('button', { class: 'btn', onclick: () => { const q = Object.assign(clone(strip([p])[0]), { id: 'p' + uid(), name: p.name + ' copy', pos: p.pos.map((v, i) => i ? v : rnd2(v + 1)) }); P.cell.parts.push(q); needFull(); commit(); select(q.id); } }, '⧉ Duplicate'),
        h('button', { class: 'btn', onclick: () => { if (!confirm('Delete “' + p.name + '”?')) return; P.cell.parts = P.cell.parts.filter(q => q !== p); delete anim().keys[id]; needFull(); commit(); select(null); } }, '🗑 Delete')));
    } else {
      const k = sel, s = k && P.mol[k];
      Rt.append(h('div', { class: 'sec' }, h('h3', null, 'Time', h('span', { class: 'grow' }), keyBtn('clock')), slider('Clock', 0, 60, 0.05, () => P.mol.clock, v => P.mol.clock = v, 'clock', v => v.toFixed(2) + ' s'), h('div', { class: 'note' }, 'The timeline runs the clock from 0 to 8 s: everything moves with it. Key it faster or slower to change the pace.')));
      if (!s) { Rt.append(h('div', { class: 'sec' }, h('h3', null, 'Nothing selected'), h('div', { class: 'note' }, 'Tap the membrane, the microtubule, ATP synthase or the channel to change it.'))); syncRight(); return; }
      const id = 'sys:' + k, sec = h('div', { class: 'sec' }, h('h3', null, MOL.NAMES[k], h('span', { class: 'grow' }), keyBtn(id)));
      sec.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: s.on, onchange: e => { s.on = e.target.checked; dirty = true; tl.touched(id); commit(); fillLeft(); } }), 'Show'));
      if (s.pos) sec.append(xyz('Position (nm)', () => s.pos, v => s.pos = v, id, 1));
      const num = (key, label, min, max, step, fmt) => sec.append(slider(label, min, max, step, () => s[key], v => s[key] = v, id, fmt));
      const col = (key, label) => sec.append(h('label', { class: 'f' }, h('span', null, label), h('input', { type: 'color', value: s[key], onchange: e => { s[key] = e.target.value; dirty = true; commit(); } })));
      if (k === 'bilayer') { num('w', 'Width', 16, 90, 1, v => v + ' nm'); num('d', 'Depth', 16, 90, 1, v => v + ' nm'); num('chol', 'Cholesterol', 0, 0.5, 0.01, v => Math.round(v * 100) + '%'); num('wiggle', 'Wiggle', 0, 3, 0.05); col('head', 'Head (choline)'); col('phos', 'Phosphate'); col('tail', 'Tails'); sec.append(h('div', { class: 'note' }, 'About 0.65 nm² per lipid; the bilayer is about 4 nm thick. Big patches take longer to draw.')); }
      if (k === 'crowd') { num('density', 'How crowded', 0, 1.5, 0.01, v => Math.round(v * 100) + '%'); num('height', 'Height', 15, 80, 1, v => v + ' nm'); num('ribosomes', 'Ribosomes', 0, 8, 1); num('wiggle', 'Jiggle', 0, 3, 0.05); }
      if (k === 'mt') { num('length', 'Length', 30, 140, 1, v => v + ' nm'); num('speed', 'Kinesin speed', 0, 40, 0.5, v => v + ' nm/s'); num('cargoR', 'Cargo size', 5, 20, 0.5, v => v + ' nm'); sec.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: s.kinesin, onchange: e => { s.kinesin = e.target.checked; dirty = true; commit(); } }), 'Kinesin'), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: s.cargo, onchange: e => { s.cargo = e.target.checked; dirty = true; commit(); } }), 'Cargo vesicle'), h('div', { class: 'note' }, 'Each 8 nm step uses one ATP. Real kinesin walks about 800 nm/s; slower here so you can see the steps.')); }
      if (k === 'atp') { num('speed', 'Turns per second', -2, 2, 0.01); sec.append(h('div', { class: 'note' }, 'Protons flowing through turn the c-ring and the central stalk; each full turn makes 3 ATP in the head.')); }
      if (k === 'chan') { num('speed', 'Ion flow', 0, 5, 0.05); sec.append(h('div', { class: 'note' }, 'Four subunits around a narrow pore; K⁺ ions pass the selectivity filter in single file.')); }
      Rt.append(sec);
    }
    Rt.append(h('div', { class: 'sec' }, h('h3', null, 'Send and record'), h('div', { class: 'acts' },
      h('button', { class: 'btn primary', onclick: () => tl.recordMenu() }, '⏺ Record…'),
      window.PsiHub ? h('button', { class: 'btn', onclick: () => sendModel('studio') }, 'Ψ 3D model to Studio') : null,
      window.PsiHub ? h('button', { class: 'btn', onclick: () => sendModel('clayform') }, '◕ 3D model to ClayForm') : null,
      h('button', { class: 'btn', onclick: () => capture(2400).toBlob(b => download(b, P.name + '.png'), 'image/png') }, '🖼 Save picture'))));
    syncRight();
  }

  // ---------- out ----------
  function parts(budget) {
    if (dirty) rebuild();
    const nameOf = mode === 'cell' ? (it => { const p = P.cell.parts.find(q => q.id === it.part); return p ? p.name : null; }) : (it => it.group || null);
    return PsiExport.parts(R, nameOf, { budget });
  }
  async function sendModel(to) { try { const ps = parts((to === 'clayform' ? 80000 : 110000) * (mode === 'mol' ? 0.6 : 1)); if (!ps.length) throw new Error('Nothing to send in this view'); await PsiHub.send(to, { kind: 'obj', parts: ps, text: ps[0].text, name: P.name }); } catch (e) { err('Sending the model', e); } }
  function download(blob, name) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

  // ---------- modes ----------
  function setMode(m, first) {
    if (!first) { P.cam[mode] = camState(); }
    mode = m; P.mode = m; sel = null; sceneBox = null;
    document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    R.items = []; dirty = true; rebuild();
    if (P.cam[m] && P.cam[m].dist) setCam(P.cam[m]); else { R.cam.yaw = -0.5; R.cam.pitch = m === 'mol' ? 0.3 : 0.35; frameAll(false); }
    // a camera key with no distance yet is filled in from the first view
    const ck = anim().keys.cam; if (ck) for (const k of ck) if (!k.v.dist) k.v = Object.assign(camState(), { yaw: k.v.yaw });
    makeTimeline(); fillLeft(); fillRight(); camDirty = true;
  }
  document.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => { if (b.dataset.m !== mode) { setMode(b.dataset.m); saveSoon(); } });

  // ---------- projects ----------
  async function openProject(p) {
    P = p; P.cut = P.cut || { cell: 0, mol: 0 }; P.cam = P.cam || {}; P.mol = Object.assign(MOL.DEFAULTS(), P.mol || {}); P.anim = P.anim || { cell: { dur: 8, keys: {} }, mol: { dur: 8, keys: {} } };
    built.forEach(b => b.items.forEach(it => R.dispose(it))); built.clear(); fullKey = '';
    $('#name').textContent = P.name; undo = []; redo = []; lastSnap = ''; commit(); undo = []; undoBtns();
    setMode(P.mode || 'cell', true); loadProteins();
    try { localStorage.setItem('cellstudio.last', P.id); } catch (e) { }
  }
  $('#name').onclick = () => { const n = prompt('Name', P.name); if (n && n.trim()) { P.name = n.trim(); $('#name').textContent = P.name; saveSoon(); } };
  $('#projBtn').onclick = projectsDialog;
  async function projectsDialog() {
    await saveNow();
    const all = ((await store('readonly', s => s.getAll()).catch(() => [])) || []).sort((a, b) => b.updated - a.updated);
    const d = h('dialog', null, h('h2', null, 'Cell projects'));
    const list = h('div', { class: 'plist' });
    for (const p of all) list.append(h('div', { class: 'pcard', onclick: () => { d.close(); openProject(p); } }, h('img', { src: p.thumb || '', alt: '' }), h('div', null, p.name), h('button', { title: 'Delete', onclick: async e => { e.stopPropagation(); if (!confirm('Delete “' + p.name + '”?')) return; await store('readwrite', s => s.delete(p.id)); e.target.closest('.pcard').remove(); if (p.id === P.id) openProject(newProject('animal')); } }, '✕')));
    const fromCella = h('div', { class: 'acts' });
    if (window.CellaMol && CellaMol.idb) CellaMol.idb('cells', 'readonly', s => s.getAll()).then(cs => { if (cs && cs.length) { fromCella.append(h('div', { class: 'cat', style: { width: '100%' } }, 'Bring in a cell from Cella')); for (const c of cs) fromCella.append(h('button', { class: 'btn', onclick: async () => { d.close(); await saveNow(); const n = newProject('animal'); n.name = c.name; n.cell.parts = (c.parts || []).filter(q => q.type !== 'dna'); openProject(n); saveNow(); } }, '◍ ' + c.name)); } }).catch(() => { });
    d.append(h('div', { class: 'cat' }, 'New cell'), h('div', { class: 'acts' }, h('button', { class: 'btn primary', onclick: async () => { d.close(); await saveNow(); openProject(newProject('blank')); } }, '＋ Blank canvas'), Object.entries(CP.TEMPLATES).map(([k, T]) => h('button', { class: 'btn', onclick: async () => { d.close(); await saveNow(); openProject(newProject(k)); saveNow(); } }, (T.icon || '') + ' ' + T.label))), fromCella, list,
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
    const host = TOOL.short || 'the app', give = async what => {
      try {
        if (what === 'model') { const ps = parts((TOOL.id === 'clayform' ? 80000 : 110000) * (mode === 'mol' ? 0.6 : 1)); if (!ps.length) throw new Error('Nothing to put in yet'); PsiHub.toolGive({ kind: 'obj', parts: ps, text: ps[0].text, name: P.name, here: true }); }
        else if (what === 'frames') { toast('Making frames…'); const r = await tl.frames(); PsiHub.toolGive({ kind: 'frames', blobs: r.blobs, fps: r.fps, name: P.name + ' animation' }); }
        else { const b = await new Promise(r => capture(1800).toBlob(r, 'image/png')); PsiHub.toolGive({ kind: 'image', blob: b, name: P.name }); }
      } catch (e) { err('Putting it in ' + host, e); }
    };
    $('#top').append(h('button', { class: 'btn primary', onclick: () => {
      const d = h('dialog', null, h('h2', null, 'Put this in ' + host), h('div', { class: 'acts', style: { flexDirection: 'column', alignItems: 'stretch' } },
        h('button', { class: 'btn', onclick: () => { d.close(); give('model'); } }, '🧊 As a 3D model (each part its own model)'),
        TOOL.id === 'studio' ? h('button', { class: 'btn', onclick: () => { d.close(); give('frames'); } }, '🎞 As the animation (frames on the timeline)') : null,
        TOOL.id === 'studio' ? h('button', { class: 'btn', onclick: () => { d.close(); give('image'); } }, '🖼 As a picture of this view') : null,
        h('button', { class: 'btn', onclick: () => d.close() }, 'Cancel')));
      d.addEventListener('close', () => setTimeout(() => d.remove(), 50)); document.body.append(d); d.showModal();
    } }, '✓ Put in ' + host), h('button', { class: 'btn ic', title: 'Close', onclick: () => { saveNow(); PsiHub.toolClose(); } }, '✕'));
  }
  window.PsiMenus = () => ({
    file: [{ label: 'Save a picture', fn: () => capture(2400).toBlob(b => download(b, P.name + '.png'), 'image/png') }, { label: 'Record a video or frames…', fn: () => tl.recordMenu() }],
    edit: [{ label: 'Fit the view', fn: () => frameAll(true) }, { label: 'Key everything at the playhead', fn: () => tl.keyAll() }, ...(selPart() ? [{ label: 'Delete “' + selPart().name + '”', fn: () => { P.cell.parts = P.cell.parts.filter(q => q.id !== sel); needFull(); commit(); select(null); } }] : [])],
    insert: mode === 'cell' ? [{ label: '＋ A part…', fn: () => addMenu() }, ...Object.entries(CP.TEMPLATES).slice(0, 6).map(([k, T]) => ({ label: (T.icon || '') + ' Whole cell: ' + T.label, fn: () => useTemplate(k) }))]
      : Object.keys(MOL.NAMES).map(k => ({ label: (P.mol[k].on ? '✓ ' : '＋ ') + MOL.NAMES[k], fn: () => { P.mol[k].on = !P.mol[k].on; dirty = true; commit(); fillLeft(); } }))
  });
  if (window.PsiHub && !PsiHub.EMBED) {
    PsiHub.mountHome($('#top'), $('#top').firstElementChild);
    const pic = (to, label) => ({ to, label, make: () => new Promise(r => capture(1800).toBlob(b => r({ kind: 'image', blob: b, name: P.name }), 'image/png')) });
    PsiHub.mountSend($('#top'), () => [
      { to: 'studio', label: 'This view as a 3D model (each part its own model, lined up)', make: () => { const ps = parts(mode === 'mol' ? 66000 : 110000); if (!ps.length) throw new Error('Nothing to send in this view'); return { kind: 'obj', parts: ps, text: ps[0].text, name: P.name }; } },
      { to: 'studio', label: 'The animation, as frames on Studio’s timeline', run: () => tl.recordMenu() },
      { to: 'clayform', label: 'This view as a 3D model, to sculpt or pose', make: () => { const ps = parts(mode === 'mol' ? 48000 : 80000); if (!ps.length) throw new Error('Nothing to send in this view'); return { kind: 'obj', parts: ps, text: ps[0].text, name: P.name }; } },
      { to: 'final', label: 'A video of the animation', run: () => tl.recordMenu() },
      pic('studio', 'A picture of this view'), pic('notes', 'A picture of this view'), pic('tabula', 'A picture of this view, to paint over')
    ], $('#leftBtn'));
    window.PsiHubBeforeLeave = () => saveNow();
  }
  addEventListener('pagehide', () => { saveNow(); });
  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); tl.play(); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? $('#redoBtn') : $('#undoBtn')).click(); }
    else if (e.key === 'f') frameAll(true);
    else if ((e.key === 'Delete' || e.key === 'Backspace') && selPart()) { P.cell.parts = P.cell.parts.filter(q => q.id !== sel); needFull(); commit(); select(null); }
  });

  (async () => {
    const QS = new URLSearchParams(location.search); let p = null;
    try { const id = QS.get('proj') || (TOOL ? null : localStorage.getItem('cellstudio.last')); if (id && !QS.get('new')) p = await store('readonly', s => s.get(id)); } catch (e) { }
    if (!p) p = newProject(QS.get('new') || 'blank');
    await openProject(p);
    if (QS.get('mode') === 'mol' && mode !== 'mol') setMode('mol');
    requestAnimationFrame(frame);
  })();
  window.CellStudio = { get P() { return P; }, get mode() { return mode; }, setMode, R, capture, parts, get tl() { return tl; }, select, frameAll, pickAt, addPart, get molBuilt() { return molBuilt; } };
})();
