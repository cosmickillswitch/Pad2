/* PsiTL: a small keyframe timeline shared by Cell Studio and DNA Studio.
   Any value can be animated (numbers, vectors, whole curve shapes); keys ease smoothly. It plays, scrubs,
   auto-keys, and records what it plays as a video, as frames for Psi Phi Studio, or for Final Stage. */
(() => {
  'use strict';
  function h(tag, a, ...kids) {
    const el = document.createElement(tag);
    if (a) for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); else if (k === 'value') el.value = v; else el.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat(5)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
    return el;
  }
  const clone = v => JSON.parse(JSON.stringify(v));
  const ease = u => u * u * (3 - 2 * u);
  // in-between of two values of the same shape; anything else holds until the next key
  function mix(a, b, u) {
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * u;
    if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((x, i) => mix(x, b[i], u));
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)) { const o = {}; for (const k in a) o[k] = k in b ? mix(a[k], b[k], u) : a[k]; return o; }
    return u < 1 ? a : b;
  }
  function valueAt(keys, t) {
    if (!keys || !keys.length) return undefined;
    if (t <= keys[0].t) return keys[0].v;
    for (let i = 0; i < keys.length - 1; i++) { const a = keys[i], b = keys[i + 1]; if (t <= b.t) { const u = (t - a.t) / Math.max(1e-6, b.t - a.t); return mix(a.v, b.v, b.ease === 'linear' ? u : ease(u)); } }
    return keys[keys.length - 1].v;
  }
  const fmt = t => (Math.round(t * 10) / 10).toFixed(1);
  const css = `.ptl{background:#141a1f;border-top:1px solid var(--rule,#2c3740);color:var(--ink,#e9eef2);font:13px/1.3 -apple-system,system-ui,sans-serif;user-select:none;-webkit-user-select:none}
  .ptl .bar{display:flex;align-items:center;gap:6px;padding:6px 8px;flex-wrap:wrap}.ptl .bar .t{font-variant-numeric:tabular-nums;min-width:92px}
  .ptl button{height:32px;padding:0 10px;border-radius:9px;border:1px solid var(--rule,#2c3740);background:var(--panel,#1d252c);color:inherit;font:inherit;cursor:pointer;white-space:nowrap}
  .ptl button.on{border-color:#fc6255;color:#fc6255}.ptl button.pri{background:#58c4dd;color:#06232b;border-color:transparent;font-weight:600}
  .ptl input{width:54px;height:30px;background:var(--panel2,#26313a);border:1px solid var(--rule,#2c3740);border-radius:8px;color:inherit;padding:0 6px;font:inherit}
  .ptl .lanes{position:relative;max-height:118px;overflow:auto;touch-action:none}.ptl canvas{display:block;width:100%;touch-action:none}
  .ptl .grow{flex:1}.ptl .hint{color:var(--muted,#93a1ad);font-size:12px}`;
  function create(o) {
    if (!document.getElementById('ptl-css')) { const st = h('style', { id: 'ptl-css' }); st.textContent = css; document.head.append(st); }
    let A = o.anim; A.dur = A.dur || 8; A.keys = A.keys || {};
    let time = 0, playing = false, auto = false, selKey = null, raf = 0;
    const tracks = () => o.tracks();
    const label = id => (tracks().find(x => x.id === id) || { label: id }).label;
    // ---------- values ----------
    function seek(t, quiet) {
      time = Math.max(0, Math.min(A.dur, t));
      for (const tr of tracks()) { const ks = A.keys[tr.id]; if (ks && ks.length) { const v = valueAt(ks, time); if (v !== undefined) tr.set(clone(v)); } }
      if (!quiet) o.apply(time); drawLanes(); tEl.textContent = fmt(time) + ' / ' + fmt(A.dur) + ' s';
    }
    function setKey(id, t, v) { const ks = A.keys[id] || (A.keys[id] = []); const ex = ks.find(k => Math.abs(k.t - t) < 0.04); if (ex) ex.v = clone(v); else { ks.push({ t: Math.round(t * 100) / 100, v: clone(v) }); ks.sort((a, b) => a.t - b.t); } }
    function keyAll() { for (const tr of tracks()) if (!tr.noAll) setKey(tr.id, time, tr.get()); o.onChange(); drawLanes(); flash('Keyed everything at ' + fmt(time) + ' s'); }
    function key(id) { const tr = tracks().find(x => x.id === id); if (!tr) return; setKey(id, time, tr.get()); o.onChange(); drawLanes(); }
    // call after the user changes a value: with auto-key on it becomes a key at the playhead
    function touched(id) { if (auto) key(id); else if (A.keys[id] && A.keys[id].length) flash('“' + label(id) + '” is animated: press ◆ (or turn on ● auto-key) to keep this change'); }
    // ---------- playing ----------
    function play() { if (playing) return stop(); if (time >= A.dur - 0.01) seek(0, true); playing = true; playBtn.textContent = '❚❚'; let last = performance.now(); const step = now => { if (!playing) return; time += (now - last) / 1000; last = now; if (time >= A.dur) { if (loopOn) time = 0; else { time = A.dur; seek(time); stop(); return; } } seek(time); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
    function stop() { playing = false; cancelAnimationFrame(raf); playBtn.textContent = '▶'; }
    let loopOn = false;
    // ---------- recording ----------
    const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
    function videoType() { const T = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']; try { return window.MediaRecorder ? T.find(t => MediaRecorder.isTypeSupported(t)) : null; } catch (e) { return null; } }
    async function recordVideo(onP) {
      const type = videoType(); if (!type) throw new Error('This browser can’t record video here: use “To Studio” instead');
      stop(); seek(0); await nextFrame();
      const first = o.capture(1280), rc = h('canvas'); rc.width = first.width; rc.height = first.height;
      const x = rc.getContext('2d'); x.drawImage(first, 0, 0);
      if (!rc.captureStream) throw new Error('This browser can’t record a canvas: use “To Studio” instead');
      const rec = new MediaRecorder(rc.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 }), chunks = [];
      rec.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
      const stopped = new Promise(r => rec.onstop = r); rec.start(250);
      const t0 = performance.now(); recording = true;
      try { for (; recording;) { const t = (performance.now() - t0) / 1000; if (t > A.dur + 0.25) break; seek(Math.min(t, A.dur)); x.drawImage(o.capture(rc.width), 0, 0, rc.width, rc.height); onP && onP(t / A.dur); await nextFrame(); } }
      finally { recording = false; rec.stop(); await stopped; }
      return new Blob(chunks, { type: type.split(';')[0] });
    }
    async function frames(onP) {
      stop(); const fps = A.dur > 10 ? Math.max(6, Math.floor(120 / A.dur)) : 12, n = Math.max(2, Math.round(A.dur * fps)), blobs = []; recording = true;
      try { for (let i = 0; i <= n && recording; i++) { seek(i / n * A.dur); const c = o.capture(960); blobs.push(await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88))); onP && onP(i / n); if (i % 3 === 0) await nextFrame(); } }
      finally { recording = false; }
      return { blobs, fps };
    }
    let recording = false;
    async function recordMenu() {
      if (recording) { recording = false; return; }
      const d = h('dialog', { style: { width: 'min(460px,94vw)' } }), msg = h('p', { class: 'hint' }, 'Plays the whole timeline (' + fmt(A.dur) + ' s) and records it, labels included.');
      const run = fn => async () => { msg.textContent = 'Recording… 0%'; try { await fn(p => msg.textContent = 'Recording… ' + Math.round(p * 100) + '%'); } catch (e) { msg.textContent = e.message || String(e); if (window.PsiError) PsiError('Recording failed: ' + (e.message || e)); } };
      d.append(h('div', { class: 'dlg' }, h('h2', {}, '⏺ Record'), msg, h('div', { class: 'acts', style: { justifyContent: 'flex-start', flexWrap: 'wrap', display: 'flex', gap: '8px' } },
        h('button', { class: 'btn primary', onclick: run(async p => { const blob = await recordVideo(p); d.close(); showVideo(blob); }) }, '🎞 Video'),
        window.PsiHub ? h('button', { class: 'btn', onclick: run(async p => { const r = await frames(p); d.close(); await PsiHub.send('studio', { kind: 'frames', blobs: r.blobs, fps: r.fps, name: o.name() + ' animation' }); }) }, 'Ψ To Studio (an animation on its timeline)') : null,
        h('button', { class: 'btn', onclick: () => { recording = false; d.close(); } }, 'Cancel'))));
      d.addEventListener('close', () => setTimeout(() => d.remove(), 50)); document.body.append(d); d.showModal();
    }
    function showVideo(blob) {
      const ext = /mp4/.test(blob.type) ? '.mp4' : '.webm', url = URL.createObjectURL(blob), d = h('dialog', { style: { width: 'min(560px,95vw)' } });
      d.append(h('div', { class: 'dlg' }, h('h2', {}, 'Your video'), h('video', { src: url, controls: true, playsinline: true, style: { width: '100%', borderRadius: '10px', background: '#000' } }),
        h('div', { class: 'acts', style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, h('a', { class: 'btn', href: url, download: o.name() + ext }, '⤓ Save'),
          window.PsiHub ? h('button', { class: 'btn', onclick: async () => { d.close(); await PsiHub.send('final', { kind: 'video', blob, name: o.name() }); } }, '🎬 To Final Stage') : null,
          h('button', { class: 'btn primary', onclick: () => d.close() }, 'Done'))));
      d.addEventListener('close', () => setTimeout(() => { d.remove(); URL.revokeObjectURL(url); }, 120000)); document.body.append(d); d.showModal();
    }
    // ---------- the strip ----------
    const tEl = h('span', { class: 't' }), playBtn = h('button', { class: 'pri', title: 'Play', 'aria-label': 'Play', onclick: play }, '▶');
    const autoBtn = h('button', { title: 'Auto-key: every change you make becomes a key at the playhead', onclick: () => { auto = !auto; autoBtn.classList.toggle('on', auto); flash(auto ? 'Auto-key on: changes become keys at the playhead' : 'Auto-key off'); } }, '● Auto-key');
    const durIn = h('input', { type: 'number', min: 1, max: 120, step: 0.5, value: A.dur, title: 'Length (s)', onchange: () => { A.dur = Math.max(1, +durIn.value || 8); o.onChange(); seek(Math.min(time, A.dur)); } });
    const delBtn = h('button', { style: { display: 'none' }, onclick: () => { if (!selKey) return; const ks = A.keys[selKey.id]; ks.splice(ks.indexOf(selKey.k), 1); if (!ks.length) delete A.keys[selKey.id]; selKey = null; delBtn.style.display = 'none'; o.onChange(); seek(time); } }, '🗑 Key');
    const note = h('span', { class: 'hint grow' });
    let flashT = 0; function flash(m) { note.textContent = m; clearTimeout(flashT); flashT = setTimeout(() => note.textContent = '', 3500); }
    const cv = h('canvas', { height: 40 }), lanes = h('div', { class: 'lanes' }, cv);
    const strip = h('div', { class: 'ptl' }, h('div', { class: 'bar' }, playBtn, h('button', { title: 'Back to the start', 'aria-label': 'Back to the start', onclick: () => { stop(); seek(0); } }, '⏮'),
      h('button', { title: 'Loop', 'aria-label': 'Loop', onclick: e => { loopOn = !loopOn; e.currentTarget.classList.toggle('on', loopOn); } }, '↻'), tEl,
      h('button', { title: 'Put a key on everything at the playhead', onclick: keyAll }, '◆ Key all'), autoBtn, delBtn, note,
      h('span', { class: 'hint' }, 'Length'), durIn, h('button', { onclick: recordMenu, title: 'Record a video or send an animation' }, '⏺ Record')), lanes);
    o.host.append(strip);
    const LH = 18, LW = 110, RH = 22;
    const xOf = t => LW + (cv.clientWidth - LW - 12) * t / A.dur, tOf = x => (x - LW) / Math.max(1, cv.clientWidth - LW - 12) * A.dur;
    function ids() { return Object.keys(A.keys).filter(k => A.keys[k] && A.keys[k].length); }
    function drawLanes() {
      const L = ids(), H = RH + Math.max(1, L.length) * LH + 6, W = cv.clientWidth || 600, dpr = Math.min(2, devicePixelRatio || 1);
      if (cv.height !== Math.round(H * dpr) || cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; }
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      x.fillStyle = '#0e1317'; x.fillRect(0, 0, W, RH); x.fillStyle = '#93a1ad'; x.font = '11px -apple-system,system-ui,sans-serif'; x.textBaseline = 'middle';
      const step = A.dur > 30 ? 5 : A.dur > 12 ? 2 : 1;
      for (let s = 0; s <= A.dur + 1e-6; s += step) { const X = xOf(s); x.fillRect(X, RH - 6, 1, 6); x.fillText(s + 's', X + 3, 8); }
      if (!L.length) { x.fillStyle = '#6b7882'; x.fillText('No keys yet: set things up, then ◆ Key all; move the playhead, change things, ◆ again.', LW, RH + LH / 2); }
      L.forEach((id, i) => {
        const y = RH + i * LH + LH / 2; x.fillStyle = i % 2 ? '#161d23' : '#121820'; x.fillRect(0, y - LH / 2, W, LH);
        x.fillStyle = '#b9c4cc'; x.fillText(label(id).slice(0, 16), 6, y);
        const ks = A.keys[id]; x.strokeStyle = '#3a4a56'; x.beginPath(); x.moveTo(xOf(ks[0].t), y); x.lineTo(xOf(ks[ks.length - 1].t), y); x.stroke();
        for (const k of ks) { const X = xOf(k.t), sel = selKey && selKey.k === k; x.fillStyle = sel ? '#fc6255' : '#f0ac5f'; x.beginPath(); x.moveTo(X, y - 6); x.lineTo(X + 6, y); x.lineTo(X, y + 6); x.lineTo(X - 6, y); x.fill(); }
      });
      const X = xOf(time); x.fillStyle = '#58c4dd'; x.fillRect(X - 1, 0, 2, H);
    }
    let drag = null;
    cv.addEventListener('pointerdown', e => {
      const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; cv.setPointerCapture(e.pointerId);
      if (py > RH) { const L = ids(), i = Math.floor((py - RH) / LH), id = L[i]; if (id) { let best = null, bd = 12; for (const k of A.keys[id]) { const d = Math.abs(xOf(k.t) - px); if (d < bd) { bd = d; best = k; } } if (best) { selKey = { id, k: best }; delBtn.style.display = ''; drag = { kind: 'key', id, k: best }; drawLanes(); return; } } }
      selKey = null; delBtn.style.display = 'none'; stop(); drag = { kind: 'time' }; seek(tOf(px));
    });
    cv.addEventListener('pointermove', e => {
      if (!drag) return; const r = cv.getBoundingClientRect(), px = e.clientX - r.left, t = Math.max(0, Math.min(A.dur, tOf(px)));
      if (drag.kind === 'time') seek(t); else { drag.k.t = Math.round(t * 20) / 20; A.keys[drag.id].sort((a, b) => a.t - b.t); drag.moved = true; drawLanes(); }
    });
    const up = () => { if (drag && drag.kind === 'key' && drag.moved) { o.onChange(); seek(time); } drag = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    new ResizeObserver(() => drawLanes()).observe(lanes);
    seek(0, true);
    return { get time() { return time; }, get playing() { return playing; }, get auto() { return auto; }, seek, play, stop, key, keyAll, touched, setKey, recordVideo, frames, recordMenu, redraw: drawLanes, valueAt, setAnim(a) { A = a; A.dur = A.dur || 8; A.keys = A.keys || {}; durIn.value = A.dur; seek(0); }, el: strip, flash };
  }
  window.PsiTL = { create, valueAt, mix };
})();
