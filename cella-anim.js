/* Cella: animate what's on screen (turns, zooms, cut-aways, and DNA building, untwisting, separating and copying),
   then record it as a video, send it to Studio as an animation, or send the scene as a 3D model to Studio or ClayForm. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), C = () => window.Cella, { M } = window.CellaGL;
  function h(tag, a, ...kids) {
    const el = document.createElement(tag);
    if (a) for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); else if (k === 'value') el.value = v; else el.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat(5)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
    return el;
  }
  const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u), lerp = (a, b, u) => a + (b - a) * u, seg = (u, a, b) => ease((u - a) / (b - a));
  const dnas = () => C().cell.parts.filter(p => p.type === 'dna' && !p.hidden);

  // ---------- the moves: each runs from whatever state the one before it left ----------
  const MOVES = {
    hold: { label: 'Hold still', icon: '⏸', dur: 1, views: ['cell', 'mol', 'dna'], apply() { } },
    orbit: { label: 'Turn all the way round', icon: '⟳', dur: 6, views: ['cell', 'mol', 'dna'], apply(u, s) { C().R.cam.yaw = s.cam.yaw + Math.PI * 2 * ease(u); } },
    swing: { label: 'Swing to and fro', icon: '↔', dur: 4, views: ['cell', 'mol', 'dna'], apply(u, s) { C().R.cam.yaw = s.cam.yaw + Math.sin(u * Math.PI * 2) * 0.55; } },
    tilt: { label: 'Look from above', icon: '⤒', dur: 3, views: ['cell', 'mol', 'dna'], apply(u, s) { C().R.cam.pitch = lerp(s.cam.pitch, 1.1, ease(u)); } },
    level: { label: 'Back to eye level', icon: '⤓', dur: 3, views: ['cell', 'mol', 'dna'], apply(u, s) { C().R.cam.pitch = lerp(s.cam.pitch, 0.15, ease(u)); } },
    zoomin: { label: 'Zoom in (on the selected part)', icon: '🔍', dur: 3, views: ['cell', 'mol', 'dna'], apply(u, s) {
      const R = C().R; R.cam.dist = s.cam.dist * lerp(1, 0.4, ease(u));
      if (s.focus) R.cam.target = s.cam.target.map((v, i) => lerp(v, s.focus[i], ease(u)));
    }, start(s) { const p = C().cell.parts.find(q => q.id === C().sel); if (p && C().view === 'cell') s.focus = C().anchorOf(p); } },
    zoomout: { label: 'Zoom back out', icon: '🔭', dur: 3, views: ['cell', 'mol', 'dna'], apply(u, s) { const R = C().R; R.cam.dist = lerp(s.cam.dist, s.home.dist, ease(u)); R.cam.target = s.cam.target.map((v, i) => lerp(v, s.home.target[i], ease(u))); } },
    cut: { label: 'Cut it open', icon: '✂', dur: 3, views: ['cell', 'mol', 'dna'], apply(u) { const c = C().cut; c.on = true; c.pos = lerp(1, 0, ease(u)); C().applyCut(); } },
    close: { label: 'Close the cut', icon: '◍', dur: 2.5, views: ['cell', 'mol', 'dna'], apply(u, s) { const c = C().cut; c.pos = lerp(s.cutPos, 1, ease(u)); c.on = u < 1; C().applyCut(); }, start(s) { s.cutPos = C().cut.on ? C().cut.pos : 1; } },
    build: { label: 'Build the DNA, base pair by base pair', icon: '🧱', dur: 4, views: ['dna'], dna: true, apply(u) { for (const p of dnas()) p.grow = ease(u); } },
    untwist: { label: 'Untwist into a ladder', icon: '〰', dur: 2.5, views: ['dna'], dna: true, apply(u, s) { for (const p of dnas()) p.twist = lerp(s.dna[p.id].twist, 0, ease(u)); } },
    twist: { label: 'Twist back into a helix', icon: '🌀', dur: 2.5, views: ['dna'], dna: true, apply(u, s) { for (const p of dnas()) p.twist = lerp(s.dna[p.id].twist, 1, ease(u)); } },
    apart: { label: 'Pull the strands apart', icon: '⇕', dur: 2, views: ['dna'], dna: true, apply(u, s) { for (const p of dnas()) p.apart = lerp(s.dna[p.id].apart, 60, ease(u)); } },
    together: { label: 'Bring the strands together', icon: '⇳', dur: 2, views: ['dna'], dna: true, apply(u, s) { for (const p of dnas()) p.apart = lerp(s.dna[p.id].apart, 0, ease(u)); } },
    copy: { label: 'Copy both strands (polymerase)', icon: '⧉', dur: 6, views: ['dna'], dna: true, apply(u) { for (const p of dnas()) { if (!(p.apart > 3) && !p.fork) p.apart = 60 * seg(u, 0, 0.2); p.copyAt = lerp(1, 0, seg(u, 0.15, 1)); } } },
    replicate: { label: 'Replicate: untwist, separate, copy', icon: '🧬', dur: 10, views: ['dna'], dna: true, apply(u, s) { for (const p of dnas()) { const a = s.dna[p.id]; p.twist = lerp(a.twist, 0, seg(u, 0, 0.2)); p.apart = lerp(a.apart, 60, seg(u, 0.2, 0.35)); p.copyAt = lerp(1, 0, seg(u, 0.38, 1)); } } },
    bubble: { label: 'Open a bubble (transcription)', icon: '◌', dur: 2.5, views: ['dna'], dna: true, apply(u) { for (const p of dnas()) { p.bubble = true; p.bubbleOpen = ease(u); } } },
    fork: { label: 'Run a replication fork along it', icon: '⑂', dur: 6, views: ['dna'], dna: true, apply(u) { for (const p of dnas()) { p.fork = true; p.forkOpen = Math.min(1, u * 6); p.forkAt = lerp(0.95, 0.1, ease(u)); } } },
    bend: { label: 'Bend it', icon: '⌒', dur: 2.5, views: ['dna'], dna: true, apply(u, s) { for (const p of dnas()) { if (p.path === 'straight' || p.path === 'bend') p.bend = lerp(s.dna[p.id].bend || 0, 160, ease(u)); else if (p.path === 'curve') p.curl = ease(u); } } },
    spinhelix: { label: 'Spin the helix', icon: '🔄', dur: 4, views: ['dna'], dna: true, apply(u, s) { for (const p of dnas()) p.phase = (s.dna[p.id].phase || 0) + 360 * u; } }
  };
  const PRESETS = {
    cell: [['swing', 4], ['cut', 3], ['zoomin', 3], ['orbit', 6], ['zoomout', 3]],
    mol: [['orbit', 8]],
    dna: [['build', 3], ['replicate', 10], ['zoomout', 2]]
  };

  // ---------- running a sequence ----------
  let seq = null, running = false;
  function snapshot() {
    const R = C().R, s = { cam: { target: R.cam.target.slice(), yaw: R.cam.yaw, pitch: R.cam.pitch, dist: R.cam.dist }, cut: { on: C().cut.on, pos: C().cut.pos }, dna: {} };
    for (const p of dnas()) s.dna[p.id] = { twist: p.twist == null ? 1 : p.twist, apart: p.apart || 0, copyAt: p.copyAt == null ? 1 : p.copyAt, grow: p.grow == null ? 1 : p.grow, bend: p.bend || 0, phase: p.phase || 0, curl: p.curl == null ? 1 : p.curl };
    return s;
  }
  // where everything stands at time t (seconds into the sequence)
  function makePlayer() {
    const start = snapshot(), saved = JSON.stringify(C().cell.parts.filter(p => p.type === 'dna').map(p => [p.id, { twist: p.twist, apart: p.apart, copyAt: p.copyAt, grow: p.grow, bubble: p.bubble, bubbleOpen: p.bubbleOpen, fork: p.fork, forkOpen: p.forkOpen, forkAt: p.forkAt, bend: p.bend, phase: p.phase, curl: p.curl }]));
    const total = seq.reduce((a, s) => a + s.dur, 0);
    let idx = -1, st = null, done = 0;
    return {
      total,
      at(t) {
        let acc = 0, i = 0; for (; i < seq.length - 1 && t >= acc + seq[i].dur; i++) acc += seq[i].dur;
        while (idx < i) { if (idx >= 0) { MOVES[seq[idx].id].apply(1, st); } idx++; st = snapshot(); st.home = start.cam; const m = MOVES[seq[idx].id]; if (m.start) m.start(st); done = acc; }
        const m = MOVES[seq[i].id]; m.apply(Math.max(0, Math.min(1, (t - acc) / seq[i].dur)), st);
        if (seq.some(s => MOVES[s.id].dna)) C().rebuild();
        C().redraw();
      },
      restore() {
        const R = C().R; Object.assign(R.cam, start.cam); Object.assign(C().cut, start.cut); C().applyCut();
        for (const [id, v] of JSON.parse(saved)) { const p = C().cell.parts.find(q => q.id === id); if (p) { for (const k in v) if (v[k] === undefined) delete p[k]; Object.assign(p, v); } }
        C().rebuild(); C().redraw();
      }
    };
  }

  // ---------- a frame: the 3D view plus its labels, drawn into an ordinary canvas ----------
  function capture(maxW) {
    const gl = $('#gl'), k = Math.min(1, (maxW || gl.width) / gl.width), c = document.createElement('canvas');
    c.width = Math.round(gl.width * k / 2) * 2; c.height = Math.round(gl.height * k / 2) * 2;
    const x = c.getContext('2d'); x.drawImage(gl, 0, 0, c.width, c.height);
    if (C().labelsOn) drawLabels(x, c.width / $('#stage').clientWidth);
    return c;
  }
  function drawLabels(x, s) {
    const box = $('#labels'), r0 = box.getBoundingClientRect(); x.save(); x.scale(s, s);
    for (const p of box.querySelectorAll('svg path')) { x.strokeStyle = p.getAttribute('stroke'); x.lineWidth = +p.getAttribute('stroke-width') || 1.2; x.stroke(new Path2D(p.getAttribute('d'))); }
    for (const c of box.querySelectorAll('svg circle')) { x.fillStyle = c.getAttribute('fill'); x.beginPath(); x.arc(+c.getAttribute('cx'), +c.getAttribute('cy'), +c.getAttribute('r'), 0, 7); x.fill(); }
    for (const el of box.querySelectorAll('.lab, .dnatag')) {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el), X = r.left - r0.left, Y = r.top - r0.top, rad = 6;
      x.fillStyle = cs.backgroundColor; x.beginPath(); x.moveTo(X + rad, Y); x.arcTo(X + r.width, Y, X + r.width, Y + r.height, rad); x.arcTo(X + r.width, Y + r.height, X, Y + r.height, rad); x.arcTo(X, Y + r.height, X, Y, rad); x.arcTo(X, Y, X + r.width, Y, rad); x.fill();
      x.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; x.fillStyle = cs.color; x.textBaseline = 'middle'; x.fillText(el.textContent, X + parseFloat(cs.paddingLeft || 6), Y + r.height / 2);
    }
    x.restore();
  }
  const blobOf = (c, type = 'image/jpeg', q = 0.88) => new Promise(r => c.toBlob(r, type, q));
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

  // ---------- preview, record a video, or make frames for Studio ----------
  async function preview(onT) {
    if (running) return; running = true; const P = makePlayer(), t0 = performance.now();
    try { for (; ;) { const t = (performance.now() - t0) / 1000; if (t > P.total || !running) break; P.at(t); onT && onT(t, P.total); await nextFrame(); } P.at(P.total); await new Promise(r => setTimeout(r, 400)); }
    finally { P.restore(); running = false; onT && onT(0, P.total); }
  }
  function videoType() { const T = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']; return window.MediaRecorder ? T.find(t => MediaRecorder.isTypeSupported(t)) : null; }
  async function recordVideo(onT) {
    const type = videoType(); if (!type) throw new Error('This browser can’t record video; use “To Studio” instead');
    running = true; const P = makePlayer(), first = capture(1280), rc = document.createElement('canvas'); rc.width = first.width; rc.height = first.height;
    const x = rc.getContext('2d'), stream = rc.captureStream(30), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 }), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const stopped = new Promise(r => rec.onstop = r);
    x.drawImage(first, 0, 0); rec.start(250);
    const t0 = performance.now();
    try { for (; ;) { const t = (performance.now() - t0) / 1000; if (t > P.total + 0.3 || !running) break; P.at(Math.min(t, P.total)); x.drawImage(capture(rc.width), 0, 0, rc.width, rc.height); onT && onT(t, P.total); await nextFrame(); } }
    finally { rec.stop(); await stopped; P.restore(); running = false; }
    return new Blob(chunks, { type: type.split(';')[0] });
  }
  async function frames(onT) {
    running = true; const P = makePlayer(), fps = P.total > 10 ? Math.max(6, Math.floor(120 / P.total)) : 12, n = Math.max(2, Math.round(P.total * fps)), blobs = [];
    try { for (let i = 0; i <= n && running; i++) { const t = i / n * P.total; P.at(t); blobs.push(await blobOf(capture(960))); onT && onT(t, P.total); if (i % 4 === 0) await nextFrame(); } }
    finally { P.restore(); running = false; }
    return { blobs, fps };
  }

  // ---------- the scene as a 3D model (OBJ, with colours): for Studio or ClayForm ----------
  const ICO = (() => { const t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(p => { const l = Math.hypot(...p); return p.map(c => c / l); }); const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]; return { v, f }; })();
  function objText(opt = {}) {
    const R = C().R, out = ['# Psi Phi Cella: ' + (C().cell.name || 'cell') + ' (' + (C().view === 'cell' ? 'micrometres' : 'nanometres') + ')'], pl = R.clip.on ? R.clip.plane : null;
    const ok = p => !pl || p[0] * pl[0] + p[1] * pl[1] + p[2] * pl[2] + pl[3] <= 0, f3 = v => (Math.round(v * 100) / 100).toString(), col = c => c.map(v => (Math.round(v * 100) / 100).toString()).join(' ');
    let nv = 0, budget = opt.budget || 90000;
    const items = R.items.filter(it => !it.hidden);
    let nSph = 0; for (const it of items) if (it.kind === 'spheres') nSph += it.set.data.length / 7;
    let nMesh = 0; for (const it of items) if (it.kind === 'mesh') nMesh += it.geo.pos.length / 3;
    const stride = Math.max(1, Math.ceil(nSph * 12 / Math.max(12, budget - nMesh)));
    const shell = it => it.kind === 'mesh' && it.opacity != null && it.opacity < 0.6;
    // two tiny triangles at opposite corners of the whole scene, so every part sent separately lines up exactly
    if (opt.box) for (const c of opt.box) { const e = 1e-3, base = nv; out.push(...[[0, 0, 0], [e, 0, 0], [0, e, 0]].map(d => 'v ' + c.map((v, i) => f3(v + d[i])).join(' ') + ' 0 0 0'), 'f ' + (base + 1) + ' ' + (base + 2) + ' ' + (base + 3)); nv += 3; }
    for (const it of items) {
      if (opt.part === 'shells' ? !shell(it) : opt.part === 'solid' ? shell(it) : (!opt.seeThrough && shell(it))) continue;
      if (it.kind === 'mesh') {
        const m = it.model || M.ident(), nm = M.normal4(m), g = it.geo, c = col(window.CellaGL.hex(it.color)), base = nv, n = g.pos.length / 3, W = [];
        for (let i = 0; i < n; i++) { const p = M.xf(m, [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]), q = M.xd(nm, [g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]]), l = Math.hypot(...q) || 1; W.push(p); out.push('v ' + p.map(f3).join(' ') + ' ' + c, 'vn ' + q.map(v => f3(v / l)).join(' ')); }
        nv += n;
        for (let k = 0; k < g.idx.length; k += 3) { const a = g.idx[k], b = g.idx[k + 1], d = g.idx[k + 2]; if (pl && !(ok(W[a]) && ok(W[b]) && ok(W[d]))) continue; out.push('f ' + [a, b, d].map(i => (base + i + 1) + '//' + (base + i + 1)).join(' ')); }
      } else if (it.kind === 'spheres') {
        const D = it.set.data, m = it.model || null, sc = it.scale || 1;
        for (let i = 0; i < D.length / 7; i += stride) {
          let p = [D[i * 7], D[i * 7 + 1], D[i * 7 + 2]]; if (m) p = M.xf(m, p); if (!ok(p)) continue;
          const r = D[i * 7 + 3] * sc * (stride > 1 ? Math.min(1.6, Math.cbrt(stride)) : 1), c = col([D[i * 7 + 4], D[i * 7 + 5], D[i * 7 + 6]]), base = nv;
          for (const v of ICO.v) out.push('v ' + [p[0] + v[0] * r, p[1] + v[1] * r, p[2] + v[2] * r].map(f3).join(' ') + ' ' + c, 'vn ' + v.map(f3).join(' '));
          for (const f of ICO.f) out.push('f ' + f.map(j => (base + j + 1) + '//' + (base + j + 1)).join(' '));
          nv += 12;
        }
      }
    }
    return { text: out.join('\n') + '\n', verts: nv - (opt.box ? opt.box.length * 3 : 0) };
  }
  // the box round everything on screen (cut-away respected)
  function sceneBox() {
    const R = C().R, pl = R.clip.on ? R.clip.plane : null, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    const take = p => { if (pl && p[0] * pl[0] + p[1] * pl[1] + p[2] * pl[2] + pl[3] > 0) return; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } };
    for (const it of R.items) {
      if (it.hidden) continue;
      if (it.kind === 'mesh') { const m = it.model || M.ident(), g = it.geo, n = g.pos.length / 3, step = Math.max(1, Math.floor(n / 4000)); for (let i = 0; i < n; i += step) take(M.xf(m, [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]])); }
      else if (it.kind === 'spheres') { const D = it.set.data; for (let i = 0; i < D.length / 7; i++) { const p = [D[i * 7], D[i * 7 + 1], D[i * 7 + 2]]; take(it.model ? M.xf(it.model, p) : p); } }
    }
    return lo[0] > hi[0] ? null : [lo, hi];
  }
  // the see-through parts (membrane, wall, vacuole) and everything else, as separate models that line up
  function objParts(budget = 90000) {
    const box = sceneBox(); if (!box) return [];
    const solid = objText({ part: 'solid', box, budget }), shells = objText({ part: 'shells', box, budget }), nm = C().cell.name || 'Cell', out = [];
    if (solid.verts) out.push({ name: nm + (C().view === 'cell' ? ' (inside)' : ''), text: solid.text });
    if (shells.verts) out.push({ name: nm + ' (membrane)', text: shells.text, shell: true });
    return out;
  }

  // ---------- the panel ----------
  let panel = null;
  function open() {
    if (panel) { panel.remove(); panel = null; }
    const view = C().view; seq = (PRESETS[view] || PRESETS.cell).map(([id, dur]) => ({ id, dur }));
    if (view === 'dna' && !dnas().length) { C().toast('Add some DNA first'); return; }
    const list = h('div', { class: 'animseq' }), time = h('span', { class: 'hint', style: { padding: 0 } }), status = h('span', { class: 'hint', style: { padding: 0 } });
    const total = () => seq.reduce((a, s) => a + s.dur, 0);
    const render = () => {
      list.textContent = '';
      seq.forEach((s, i) => { const m = MOVES[s.id]; list.append(h('div', { class: 'animrow' }, h('span', { class: 'i' }, m.icon), h('span', { class: 'nm' }, m.label),
        h('input', { type: 'number', min: 0.5, max: 30, step: 0.5, value: s.dur, 'aria-label': 'Seconds', onchange: e => { s.dur = Math.max(0.5, +e.target.value || 1); render(); } }), h('span', { class: 'ct' }, 's'),
        h('button', { class: 'eye', title: 'Earlier', 'aria-label': 'Move earlier', onclick: () => { if (i) { [seq[i - 1], seq[i]] = [seq[i], seq[i - 1]]; render(); } } }, '↑'),
        h('button', { class: 'eye', title: 'Remove', 'aria-label': 'Remove', onclick: () => { seq.splice(i, 1); render(); } }, '✕'))); });
      if (!seq.length) list.append(h('p', { class: 'hint' }, 'Add moves below.'));
      time.textContent = 'Total ' + total().toFixed(1) + ' s';
    };
    const add = h('select', { onchange: e => { if (e.target.value) { seq.push({ id: e.target.value, dur: MOVES[e.target.value].dur }); render(); } e.target.value = ''; } }, h('option', { value: '' }, '＋ Add a move…'), ...Object.entries(MOVES).filter(([, m]) => m.views.includes(view)).map(([k, m]) => h('option', { value: k }, m.icon + ' ' + m.label)));
    const prog = (t, T) => { status.textContent = running ? Math.min(t, T).toFixed(1) + ' / ' + T.toFixed(1) + ' s' : ''; };
    const guard = async fn => { if (running) { running = false; return; } if (!seq.length) return C().toast('Add a move first'); try { await fn(); } catch (e) { C().toast(e.message || String(e), 6000); } status.textContent = ''; C().busy(false); };
    const playBtn = h('button', { class: 'btn primary', onclick: () => guard(() => preview(prog)) }, '▶ Play');
    const vidBtn = h('button', { class: 'btn', onclick: () => guard(async () => { const blob = await recordVideo(prog); afterVideo(blob); }) }, '⏺ Record a video');
    const studioBtn = h('button', { class: 'btn', onclick: () => guard(async () => { C().busy('Making the frames…'); const r = await frames(prog); C().busy(false); if (!window.PsiHub) return; await PsiHub.send('studio', { kind: 'frames', blobs: r.blobs, fps: r.fps, name: (C().cell.name || 'Cella') + ' animation' }); }) }, 'Ψ To Studio (as an animation)');
    panel = h('div', { id: 'animPanel' },
      h('div', { class: 'ah' }, h('b', {}, '🎬 Animate this view'), time, h('button', { class: 'btn ic', 'aria-label': 'Close', onclick: () => { running = false; panel.remove(); panel = null; } }, '✕')),
      h('p', { class: 'hint', style: { paddingTop: 0 } }, 'Moves play one after another, each starting where the last one left off. Turn the view to where you want it to start first. Labels are included if they’re showing.'),
      list, h('div', { class: 'acts' }, add), h('div', { class: 'acts' }, playBtn, vidBtn, studioBtn, status));
    document.body.append(panel); render();
  }
  function afterVideo(blob) {
    const ext = /mp4/.test(blob.type) ? '.mp4' : '.webm', name = (C().cell.name || 'Cella') + ' animation';
    const d = h('dialog', { style: { width: 'min(520px,95vw)' } });
    const url = URL.createObjectURL(blob);
    d.append(h('div', { class: 'dlg' }, h('h2', {}, 'Your video'), h('video', { src: url, controls: true, playsinline: true, style: { width: '100%', borderRadius: '10px', background: '#000' } }),
      h('div', { class: 'acts' },
        h('a', { class: 'btn', href: url, download: name + ext }, '⤓ Save it'),
        window.PsiHub ? h('button', { class: 'btn', onclick: async () => { d.close(); await PsiHub.send('final', { kind: 'video', blob, name }); } }, '🎬 To Final Stage') : null,
        h('button', { class: 'btn primary', onclick: () => d.close() }, 'Done'))));
    d.addEventListener('close', () => setTimeout(() => { d.remove(); URL.revokeObjectURL(url); }, 60000)); document.body.append(d); d.showModal();
  }
  const st = document.createElement('style');
  st.textContent = `#animPanel{position:fixed;left:50%;transform:translateX(-50%);bottom:12px;width:min(640px,96vw);max-height:55vh;overflow:auto;background:#1b2228;border:1px solid var(--rule);border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.5);z-index:40;padding:4px 8px 8px}
  #animPanel .ah{padding:8px 4px}#animPanel .ah b{flex:1;font-size:15px;text-transform:none;letter-spacing:0;color:var(--ink)}
  .animrow{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;background:var(--panel);margin:4px 2px}.animrow .nm{flex:1}.animrow .i{width:22px;text-align:center}
  .animrow input{width:56px;background:var(--panel2);border:1px solid var(--rule);border-radius:7px;padding:4px 6px;color:var(--ink)}.animrow .eye{border:none;background:transparent;color:var(--muted);cursor:pointer;width:26px;height:26px}
  #animPanel select{background:var(--panel2);border:1px solid var(--rule);border-radius:8px;padding:7px 9px;color:var(--ink)}`;
  document.head.append(st);
  $('#animBtn').addEventListener('click', () => open());
  window.CellaAnim = { open, MOVES, objText, objParts, sceneBox, preview, recordVideo, frames, capture, get seq() { return seq; }, set seq(v) { seq = v; } };
})();
