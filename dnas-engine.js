/* DNA Studio engine: B-DNA built nucleotide by nucleotide along a curve you shape, at atomic detail, with the
   machinery that works on it: unzipping, replication forks (helicase, polymerases, primase and RNA primers,
   topoisomerase, sliding clamps), transcription (RNA polymerase and its growing RNA), and winding round a histone
   octamer the way DNA sits in a nucleosome (147 bp, 1.65 left-handed turns, radius 41.9 Å, as in PDB 1KX5).
   Everything is in ångströms; the output is spheres, sticks and tubes, plus the handles you can drag. */
(() => {
  'use strict';
  const RISE = 3.38, TWIST = 34.3, RP = 8.9, RS = 7.6, RC = 6.6, PHI = 140, D2R = Math.PI / 180;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, u) => add(a, scl(sub(b, a), u));
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const BASE = { A: { c: '#3cb44b', pur: 1, pair: 'T' }, T: { c: '#e6194b', pair: 'A' }, G: { c: '#f5b700', pur: 1, pair: 'C' }, C: { c: '#4363d8', pair: 'G' }, U: { c: '#f58231', pair: 'A' }, N: { c: '#9aa3b0', pair: 'N' } };
  const EL = { C: ['#909090', 1.55], N: ['#3b5bdb', 1.45], O: ['#e03131', 1.4], P: ['#ff8c1a', 1.7] };
  const clean = s => String(s || '').toUpperCase().replace(/[^ACGTUN]/g, '');
  function shade(hex, k) { const n = parseInt(String(hex).slice(1), 16); const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return '#' + [16, 8, 0].map(s => f((n >> s) & 255).toString(16).padStart(2, '0')).join(''); }
  function rnd(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  // ---------- curves: smooth through the control points, evenly spaced every 1 Å ----------
  function curvePoints(P) {
    const dense = [P[0]];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      const t01 = Math.pow(len(sub(p1, p0)) || 1e-3, 0.5), t12 = Math.pow(len(sub(p2, p1)) || 1e-3, 0.5), t23 = Math.pow(len(sub(p3, p2)) || 1e-3, 0.5);
      const m1 = scl(add(sub(scl(sub(p1, p0), 1 / t01), scl(sub(p2, p0), 1 / (t01 + t12))), scl(sub(p2, p1), 1 / t12)), t12), m2 = scl(add(sub(scl(sub(p2, p1), 1 / t12), scl(sub(p3, p1), 1 / (t12 + t23))), scl(sub(p3, p2), 1 / t23)), t12);
      const steps = Math.max(4, Math.ceil(len(sub(p2, p1)) / 2));
      for (let k = 1; k <= steps; k++) { const t = k / steps, t2 = t * t, t3 = t2 * t; dense.push(add(add(scl(p1, 2 * t3 - 3 * t2 + 1), scl(m1, t3 - 2 * t2 + t)), add(scl(p2, -2 * t3 + 3 * t2), scl(m2, t3 - t2)))); }
    }
    const out = [dense[0]]; let acc = 0;
    for (let i = 1; i < dense.length; i++) { let a = dense[i - 1]; const b = dense[i]; let d = len(sub(b, a)); while (acc + d >= 1) { const t = (1 - acc) / d; a = add(a, scl(sub(b, a), t)); out.push(a); d = len(sub(b, a)); acc = 0; } acc += d; }
    return out;
  }
  function frames(pts) {
    const n = pts.length, T = [], N = [], B = [];
    for (let i = 0; i < n; i++) T.push(norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
    let nn = norm(cross(T[0], Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); nn = norm(cross(nn, T[0]));
    // start with N pointing up (+y) where possible, so a straight helix opens up and down
    const up = sub([0, 1, 0], scl(T[0], T[0][1])); if (len(up) > 0.2) nn = norm(up);
    for (let i = 0; i < n; i++) { if (i) nn = norm(sub(nn, scl(T[i], dot(nn, T[i])))); N.push(nn); B.push(cross(T[i], nn)); }
    return { T, N, B };
  }
  const CURVES = {
    straight: [[-0.5, 0, 0], [-0.17, 0, 0], [0.17, 0, 0], [0.5, 0, 0]],
    s: [[-0.5, 0, 0], [-0.22, 0.12, 0], [0.05, -0.12, 0], [0.28, 0.1, 0], [0.5, 0, 0]],
    arch: [[-0.42, -0.18, 0], [-0.22, 0.08, 0], [0, 0.17, 0], [0.22, 0.08, 0], [0.42, -0.18, 0]],
    wave: [[-0.5, 0, 0], [-0.33, 0.08, 0], [-0.17, -0.08, 0], [0, 0.08, 0], [0.17, -0.08, 0], [0.33, 0.08, 0], [0.5, 0, 0]],
    loop: [[-0.5, -0.1, 0], [-0.18, -0.1, 0], [0.06, 0.02, 0.05], [0.02, 0.24, 0.1], [-0.18, 0.12, 0.1], [-0.06, -0.1, 0.05], [0.2, -0.1, 0], [0.5, -0.1, 0]],
    coil: [[-0.3, 0, 0.12], [-0.2, 0.12, 0], [-0.1, 0, -0.12], [0, -0.12, 0], [0.1, 0, 0.12], [0.2, 0.12, 0], [0.3, 0, -0.12]]
  };
  function preset(name, nbp) { const L = nbp * RISE, base = (CURVES[name] || CURVES.straight).map(p => p.map(v => v * 100)), k = L / Math.max(1, curvePoints(base).length - 1); return base.map(p => p.map(v => Math.round(v * k * 10) / 10)); }

  // ---------- the axis: one point and frame per base pair, with the histone wrap blended in ----------
  function axis(S, N) {
    const pts = curvePoints(S.curve && S.curve.length > 1 ? S.curve : preset('straight', N)), F = frames(pts), M = pts.length, out = [];
    for (let i = 0; i < N; i++) { const s = (i + 0.5) * RISE, j = Math.min(M - 1, Math.round(s)), over = s - (M - 1); out.push(over > 0 ? add(pts[M - 1], scl(F.T[M - 1], over)) : pts[j]); }
    let oct = null;
    const H = S.histone;
    if (H && H.on && N > 20) {
      // the same DNA wrapped round an octamer: 147 bp (or all of it, if shorter), left-handed, radius 41.9 Å, 25.9 Å per turn
      const c = Math.round(Math.max(0, Math.min(1, H.at == null ? 0.5 : H.at)) * (N - 1)), half = Math.min(73, Math.floor(N / 2) - 1), i0 = Math.max(0, c - half), i1 = Math.min(N - 1, i0 + 2 * half);
      const F2 = frames(out), R = 41.9, pitch = 25.9, cc = pitch / (2 * Math.PI), dd = R * R + cc * cc, k = R / dd, tau = -cc / dd;
      let t = F2.T[i0], n = F2.N[i0]; const side = (H.side || 0) * D2R; n = norm(add(scl(n, Math.cos(side)), scl(F2.B[i0], Math.sin(side)))); let b = cross(t, n), p = out[i0];
      const W = out.slice(); const centre = add(p, scl(n, R)), axisDir = norm(add(scl(t, tau), scl(b, k)));
      for (let i = i0 + 1; i < N; i++) {
        if (i <= i1) { for (let s = 0; s < 4; s++) { const ds = RISE / 4, w = add(scl(b, k), scl(t, tau)), wl = len(w), ax = scl(w, 1 / wl), a = wl * ds, rot = v => { const co = Math.cos(a), si = Math.sin(a); return add(add(scl(v, co), scl(cross(ax, v), si)), scl(ax, dot(ax, v) * (1 - co))); }; const nt = norm(rot(t)); n = norm(rot(n)); p = add(p, scl(add(t, nt), ds / 2)); t = nt; b = cross(t, n); } W[i] = p; }
        else W[i] = add(W[i - 1], scl(t, RISE));
      }
      const u = Math.max(0, Math.min(1, H.wrap == null ? 1 : H.wrap));
      for (let i = i0 + 1; i < N; i++) out[i] = lerp(out[i], W[i], u);
      // the octamer sits on the superhelix axis, halfway along the wrapped DNA
      let avg = [0, 0, 0]; for (let i = i0; i <= i1; i++) avg = add(avg, scl(W[i], 1 / (i1 - i0 + 1)));
      const cAx = add(centre, scl(axisDir, dot(sub(avg, centre), axisDir)));
      oct = { centre: lerp(add(out[Math.round((i0 + i1) / 2)], scl(F2.N[Math.round((i0 + i1) / 2)], R)), cAx, u), axis: axisDir, n: F2.N[i0], i0, i1, u };
    }
    // keep everything centred where it started
    return { pts: out, F: frames(out), oct };
  }

  // ---------- one nucleotide at atomic detail, around its C1′: u points at the partner base, t along the strand ----------
  // base atoms in the (u, w) plane (Å from C1′); purines have a five- and a six-membered ring, pyrimidines one six-membered ring
  const PYR = [['N', 1.47, 0], ['C', 2.15, -1.2], ['N', 3.54, -1.2], ['C', 4.24, 0], ['C', 3.56, 1.2], ['C', 2.17, 1.2], ['O', 1.53, -2.27]];
  const PUR = [['N', 1.47, 0], ['C', 2.0, 1.25], ['N', 3.3, 1.05], ['C', 3.45, -0.3], ['C', 2.25, -0.85], ['N', 2.05, -2.2], ['C', 3.2, -2.9], ['N', 4.45, -2.4], ['C', 4.65, -1.0]];
  const EXO = { A: [['N', 5.9, -0.5]], G: [['O', 5.9, -0.5], ['N', 3.25, -4.25]], C: [['N', 5.6, 0]], T: [['O', 5.6, 0], ['C', 4.3, 2.45]], U: [['O', 5.6, 0]], N: [] };
  function atomsOf(n, out, carbon, rna, colorBy) {
    const u = n.to, t = n.t, w = norm(cross(t, u)), at = (e, a, b, z) => add(n.C1, add(add(scl(u, a), scl(w, b)), scl(t, z || 0)));
    const ring = (BASE[n.base] || BASE.N).pur ? PUR : PYR, bc = (BASE[n.base] || BASE.N).c, tint = { C: 0, N: -0.22, O: 0.22, P: 0.4 };
    // element: classic atom colours (carbon tinted by strand); base: bases by letter, backbone by strand; strand: all by strand
    let inBase = true;
    const push = (e, p, k) => { const [c0, r] = EL[e]; const col = colorBy === 'element' ? (e === 'C' ? carbon : c0) : colorBy === 'base' && inBase ? shade(bc, tint[e] * 0.6) : shade(carbon, tint[e]); out.push([...p, r * (k || 1), col]); };
    for (const [e, a, b] of ring) push(e, at(e, a, b));
    for (const [e, a, b] of EXO[n.base] || []) push(e, at(e, a, b));
    inBase = false;
    // sugar ring between C1′ and the backbone, then the phosphate
    const toS = sub(n.S, n.C1), sl = len(toS), sd = scl(toS, 1 / (sl || 1)), sv = norm(cross(t, sd)), sc = add(n.C1, scl(sd, sl * 0.45));
    const sug = [0, 1, 2, 3, 4].map(k => { const a = k / 5 * Math.PI * 2 + Math.PI; return add(sc, add(scl(sd, Math.cos(a) * 1.25), scl(sv, Math.sin(a) * 1.25))); });
    push('C', n.C1, 0.95); push('C', sug[1]); push('C', sug[2]); push('C', sug[3]); push('O', sug[4]);
    if (rna) push('O', add(sug[1], scl(norm(sub(sug[1], sc)), 1.4)));
    push('C', lerp(sug[3], n.P, 0.45)); push('O', lerp(sug[3], n.P, 0.8));
    push('P', n.P); const op = norm(cross(sd, t)); push('O', add(n.P, scl(op, 1.5))); push('O', add(n.P, scl(op, -1.5)));
  }

  // ---------- proteins, as beads: a recognisable shape for each ----------
  function globule(out, c, R, col, seed, k = 40, sq = [1, 1, 1]) { const r = rnd(seed); for (let i = 0; i < k; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, rr = R * Math.cbrt(r()), s = Math.sqrt(1 - u * u); out.push([c[0] + s * Math.cos(a) * rr * sq[0], c[1] + u * rr * sq[1], c[2] + s * Math.sin(a) * rr * sq[2], Math.max(2.6, R * 0.22), shade(col, (r() - 0.5) * 0.25)]); } }
  function ring(out, c, axisDir, R, tube, col, n = 24, rows = 2) { const a = norm(axisDir), p = norm(cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), q = cross(a, p); for (let j = 0; j < n; j++) for (let k = 0; k < rows; k++) { const t = j / n * Math.PI * 2 + k * 0.13; out.push([...add(c, add(add(scl(p, Math.cos(t) * R), scl(q, Math.sin(t) * R)), scl(a, (k - (rows - 1) / 2) * tube * 1.1))), tube, shade(col, (j % 3) * 0.06)]); } }
  // body that sits at frame point o with axis t, opening n, side b (bead coordinates in that frame)
  function inFrame(o, t, n, b, list, col, out, seed) { const r = rnd(seed); for (const q of list) out.push([...add(o, add(add(scl(n, q[0]), scl(t, q[1])), scl(b, q[2]))), q[3], shade(col, (r() - 0.5) * 0.2)]); }
  function blobPts(seed, n, c, R, sq) { const r = rnd(seed), out = []; for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, rr = R * Math.cbrt(r()), s = Math.sqrt(1 - u * u); out.push([c[0] + s * Math.cos(a) * rr * sq[0], c[1] + u * rr * sq[1], c[2] + s * Math.sin(a) * rr * sq[2], Math.max(2.6, R * 0.2)]); } return out; }
  const SHAPES = {
    // DNA polymerase: a cupped "right hand" (palm, fingers, thumb) round the DNA, with a sliding clamp ring behind it
    polymerase: () => [...blobPts(3, 46, [16, 0, 0], 15, [1, 0.9, 1]), ...blobPts(4, 22, [10, 4, 16], 9, [1, 1, 0.8]), ...blobPts(5, 22, [10, 4, -16], 9, [1, 1, 0.8])],
    clamp: () => { const o = []; for (let j = 0; j < 30; j++) { const t = j / 30 * Math.PI * 2; o.push([Math.cos(t) * 17, -14 + (j % 2) * 4, Math.sin(t) * 17, 4.2]); } return o; },
    helicase: () => { const o = []; for (let s = 0; s < 6; s++) { const t = s / 6 * Math.PI * 2; o.push(...blobPts(20 + s, 10, [Math.cos(t) * 15, 0, Math.sin(t) * 15], 7, [1, 1.3, 1])); } return o; },
    primase: () => blobPts(31, 30, [0, 0, 0], 13, [1, 0.8, 1]),
    topo: () => [...blobPts(41, 34, [0, 0, 18], 13, [1.2, 1, 0.8]), ...blobPts(42, 34, [0, 0, -18], 13, [1.2, 1, 0.8])],
    rnap: () => [...blobPts(51, 90, [10, 0, 0], 30, [1, 0.9, 1]), ...blobPts(52, 30, [0, 0, 24], 14, [1.2, 1, 0.7]), ...blobPts(53, 30, [0, 0, -24], 14, [1.2, 1, 0.7])]
  };
  const COL = { polymerase: '#7b61ff', clamp: '#c084fc', helicase: '#f4c95d', primase: '#2ec4b6', topo: '#ff9f1c', rnap: '#e76f51', H3: '#4d7cfe', H4: '#43aa8b', H2A: '#f6c344', H2B: '#e5484d' };

  // ---------- building the whole scene ----------
  function build(S) {
    S = Object.assign({ twist: 1, apart: 0, style: 'molecular', colorBy: 'element', c1: '#5bb8d6', c2: '#b08fd8', c3: '#f0ac5f', rna: '#ff6b8a', labels: true }, S);
    const seq = clean(S.seq) || 'ACGT', N = seq.length;
    const AX = axis(S, N), F = AX.F, O = AX.pts;
    const fork = S.fork && S.fork.on ? S.fork : null, tx = S.tx && S.tx.on ? S.tx : null;
    // how open each base pair is, how far apart each strand is pushed, and which way
    const open = new Float32Array(N), off1 = Array.from({ length: N }, () => [0, 0, 0]), off2 = Array.from({ length: N }, () => [0, 0, 0]);
    const fc = fork ? Math.max(0, Math.min(1, fork.at == null ? 0.4 : fork.at)) * (N - 1) : N;
    const bub = tx ? { c: Math.max(0, Math.min(1, tx.at == null ? 0.5 : tx.at)) * (N - 1), h: 7 } : null;
    // twist first (opened DNA unwinds), so the separation can use each pair's angle
    const tw = S.twist == null ? 1 : +S.twist, th = new Float32Array(N); let acc = +S.phase || 0;
    for (let i = 0; i < N; i++) {
      if (fork) open[i] = Math.max(open[i], (fork.open == null ? 1 : fork.open) * sm(fc - 1, fc + 2, i));
      if (bub) open[i] = Math.max(open[i], sm(bub.c - bub.h - 1.5, bub.c - bub.h + 1.5, i) * (1 - sm(bub.c + bub.h - 1.5, bub.c + bub.h + 1.5, i)));
      if (S.apart > 3) open[i] = Math.max(open[i], Math.min(1, S.apart / 8));
      if (i) acc += TWIST * tw * (1 - 0.85 * (open[i] + open[i - 1]) / 2);
      th[i] = acc;
    }
    const dir = (i, a) => { const r = a * D2R; return add(scl(F.N[i], Math.cos(r)), scl(F.B[i], Math.sin(r))); };
    const end = O[N - 1], endF = { t: F.T[N - 1], n: F.N[N - 1], b: F.B[N - 1] };
    // fork arms: default open at an angle; or follow the ends you drag (a curve from the fork to each arm end)
    const armLen = fork ? (N - 1 - fc) * RISE : 0, tn = Math.tan((fork && fork.angle || 50) / 2 * D2R);
    const armEnd = (k, sgn) => fork && fork[k] ? fork[k] : scl(endF.n, sgn * armLen * tn * (fork ? (fork.open == null ? 1 : fork.open) : 0));
    const a1 = armEnd('arm1', 1), a2 = armEnd('arm2', -1);
    for (let i = 0; i < N; i++) {
      let o1 = [0, 0, 0], o2 = [0, 0, 0];
      if (S.apart > 0) { const d = dir(i, th[i] - 20); o1 = scl(d, S.apart / 2); o2 = scl(d, -S.apart / 2); }
      if (fork && i > fc) { const s = (i - fc) / Math.max(1, N - 1 - fc), p1 = (k, v) => add(scl(v, 2 * (1 - s) * s * 0.3), scl(v, s * s)); o1 = add(o1, add(p1(0, a1), scl(dir(i, 0), 5 * Math.min(1, (i - fc) / 3)))); o2 = add(o2, add(p1(0, a2), scl(dir(i, 0), -5 * Math.min(1, (i - fc) / 3)))); }
      if (bub && open[i] > 0) { const e = Math.min(13, 4 + 1.4 * Math.min(i - (bub.c - bub.h) + 1, bub.c + bub.h - i + 1)) * open[i]; o1 = add(o1, scl(dir(i, 0), e)); o2 = add(o2, scl(dir(i, 0), -e * 0.4)); }
      off1[i] = o1; off2[i] = o2;
    }
    // nucleotides: C1′, sugar and phosphate positions, and which way each base points
    const nt = { s1: [], s2: [], n1: [], n2: [], rna: [] };
    const mk = (i, sgn, a, off, base, extra) => { const f = { o: O[i], t: F.T[i] }, P = add(add(f.o, scl(dir(i, a), RP)), add(off, scl(f.t, -0.9 * sgn))), S2 = add(add(f.o, scl(dir(i, a + 9 * sgn), RS)), off), C1 = add(add(f.o, scl(dir(i, a + 22 * sgn), RC)), off); return Object.assign({ i, base, P, S: S2, C1, t: scl(f.t, sgn), to: [0, 0, 1] }, extra || {}); };
    const pair = (x, y) => { x.to = norm(sub(y.C1, x.C1)); y.to = norm(sub(x.C1, y.C1)); };
    const copy = fork ? Math.max(0, Math.min(1, fork.copy == null ? 0 : fork.copy)) : S.apart > 6 ? Math.max(0, Math.min(1, S.copy || 0)) : 0;
    const sepStart = fork ? Math.ceil(fc + 2) : 0, copyFrom = copy > 0 ? Math.round(N - 1 - copy * (N - 1 - sepStart)) : N;
    for (let i = 0; i < N; i++) {
      const a = th[i], b1 = seq[i], b2 = b1 === 'U' ? 'A' : (BASE[b1] || BASE.N).pair;
      const x = mk(i, 1, a, off1[i], b1), y = mk(i, -1, a + PHI - 44 + 44, off2[i], b2);
      // strand 2 sits at angle a + PHI (its own sugar and C1′ turn the other way)
      Object.assign(y, mk(i, -1, a + PHI, off2[i], b2)); y.C1 = add(add(O[i], scl(dir(i, a + PHI - 22), RC)), off2[i]); y.S = add(add(O[i], scl(dir(i, a + PHI - 9), RS)), off2[i]);
      x.C1 = add(add(O[i], scl(dir(i, a + 22), RC)), off1[i]); x.S = add(add(O[i], scl(dir(i, a + 9), RS)), off1[i]);
      const mid0 = add(O[i], scl(dir(i, a + 70), RC * Math.cos(48 * D2R)));
      if (open[i] < 0.5) pair(x, y); else { x.to = norm(sub(add(mid0, off1[i]), x.C1)); y.to = norm(sub(add(mid0, off2[i]), y.C1)); }
      nt.s1.push(x); nt.s2.push(y);
      if (i >= copyFrom && open[i] > 0.5) {
        // each parent strand gets a new partner: the same pair geometry, carried along with the parent
        const n1 = mk(i, -1, a + PHI, off1[i], b2, { primer: i > N - 7 }), n2 = mk(i, 1, a, off2[i], b1, { primer: i > N - 7 });
        n1.C1 = add(add(O[i], scl(dir(i, a + PHI - 22), RC)), off1[i]); n1.S = add(add(O[i], scl(dir(i, a + PHI - 9), RS)), off1[i]);
        n2.C1 = add(add(O[i], scl(dir(i, a + 22), RC)), off2[i]); n2.S = add(add(O[i], scl(dir(i, a + 9), RS)), off2[i]);
        if (n1.primer) n1.base = n1.base === 'T' ? 'U' : n1.base; if (n2.primer) n2.base = n2.base === 'T' ? 'U' : n2.base;
        pair(x, n1); pair(n2, y); nt.n1.push(n1); nt.n2.push(n2);
      }
    }
    // transcription: RNA copies strand 1's sequence (U for T) from where it started to the polymerase; the newest 8 pair with strand 2 in the bubble
    if (tx && bub) {
      const st = Math.round(Math.max(0, Math.min(1, tx.start == null ? 0.15 : tx.start)) * (N - 1)), cur = Math.round(bub.c + 3), Lr = Math.max(0, cur - st);
      const hybrid = Math.min(8, Lr);
      for (let k = 0; k < hybrid; k++) { const i = cur - k; if (i < 0 || i >= N) continue; const b = seq[i] === 'T' ? 'U' : seq[i], r = mk(i, 1, th[i], off2[i], b, { rna: 1 }); r.C1 = add(add(O[i], scl(dir(i, th[i] + 22), RC)), off2[i]); r.S = add(add(O[i], scl(dir(i, th[i] + 9), RS)), off2[i]); pair(r, nt.s2[i]); nt.rna.push(r); }
      // the rest leaves the polymerase as a single strand, oldest end furthest out, with a gentle wave
      const ex = Math.max(0, Math.min(N - 1, cur - hybrid)), base = add(O[ex], scl(dir(ex, 0), 30)), out = norm(add(dir(ex, 0), scl(F.T[ex], -0.6))), side = F.B[ex];
      for (let k = 0; k < Lr - hybrid; k++) {
        const i = cur - hybrid - k; if (i < 0) break; const b = seq[i] === 'T' ? 'U' : seq[i], s = k * 6.2, p = add(base, add(scl(out, s), scl(side, Math.sin(s / 22) * 9)));
        const tt = norm(add(out, scl(side, Math.cos(s / 22) * 0.4))), u = norm(cross(tt, side)), C1 = add(p, scl(u, -2.5));
        nt.rna.push({ i, base: b, P: add(p, scl(u, 4)), S: add(p, scl(u, 1.5)), C1, t: scl(tt, -1), to: norm(add(u, scl(side, 0.5))).map(v => -v), rna: 1 });
      }
    }
    // ---------- drawing ----------
    const shown = Math.max(0, Math.min(N, Math.round(N * (S.grow == null ? 1 : Math.max(0, Math.min(1, S.grow)))))), vis = { s1: S.show1 !== false, s2: S.show2 !== false };
    const spheres = [], sticks = [], tubes = [], groups = {};
    const G = name => groups[name] || (groups[name] = { spheres: [], sticks: [], tubes: [] });
    const carbon = { s1: S.c1, s2: S.c2, n1: S.c3, n2: S.c3, rna: S.rna };
    const groupName = { s1: 'DNA strand 1', s2: 'DNA strand 2', n1: 'New strands', n2: 'New strands', rna: 'RNA' };
    for (const k of ['s1', 's2', 'n1', 'n2', 'rna']) {
      if ((k === 's1' || k === 'n1') && !vis.s1) continue; if ((k === 's2' || k === 'n2') && !vis.s2) continue;
      const L = nt[k].filter(n => k === 'rna' || n.i < shown), g = G(groupName[k]); if (!L.length) continue;
      const cb = n => n.primer || n.rna ? S.rna : carbon[k];
      if (S.style === 'molecular') for (const n of L) atomsOf(n, g.spheres, S.colorBy === 'element' ? shade(cb(n), 0.35) : cb(n), !!(n.rna || n.primer), S.colorBy);
      else {
        let run = [L[0]]; const flush = () => { if (run.length > 1) g.tubes.push({ pts: run.map(n => n.P), r: S.style === 'ladder' ? 2.2 : 1.6, c: cb(run[Math.floor(run.length / 2)]) }); };
        for (let j = 1; j < L.length; j++) { if (Math.abs(L[j].i - L[j - 1].i) !== 1 || !!L[j].primer !== !!L[j - 1].primer) { flush(); run = []; } run.push(L[j]); } flush();
        for (const n of L) { const kk = ((BASE[n.base] || BASE.N).pur ? 5.6 : 4.2) + (S.style === 'ladder' ? 2.4 : 0.8); g.sticks.push([...n.S, ...n.C1, 0.8, cb(n)], [...n.C1, ...add(n.C1, scl(n.to, kk)), S.style === 'ladder' ? 1.4 : 1.15, (BASE[n.base] || BASE.N).c]); if (S.style === 'cartoon') g.spheres.push([...n.P, 2, cb(n)]); }
      }
    }
    // proteins
    const E = Object.assign({ helicase: true, polymerase: true, clamp: true, primase: true, topo: true, rnap: true, histone: true }, S.enzymes || {}), anchors = [];
    const frameAt = (i, off) => { const t = F.T[i], n = off && len(off) > 1 ? norm(off) : F.N[i]; return { o: add(O[i], off || [0, 0, 0]), t, n, b: cross(t, n) }; };
    const place = (name, i, off, shape, col, label) => { if (i < 0 || i >= N) return; const fr = frameAt(i, off), g = G(name); inFrame(fr.o, fr.t, fr.n, fr.b, SHAPES[shape](), col, g.spheres, i * 7 + shape.length); anchors.push({ name: label || name, pts: [add(fr.o, scl(fr.n, 26))] }); };
    if (fork && (fork.open == null ? 1 : fork.open) > 0.2) {
      const k = Math.max(0, Math.min(N - 1, Math.round(fc)));
      if (E.helicase) { const fr = frameAt(k), g = G('Helicase'); ring(g.spheres, add(fr.o, scl(fr.t, 6)), fr.t, 16, 4.6, COL.helicase, 18, 2); globule(g.spheres, add(add(fr.o, scl(fr.t, 6)), scl(fr.n, 22)), 10, COL.helicase, 9, 26); anchors.push({ name: 'Helicase', pts: [add(fr.o, scl(fr.n, 24))] }); }
      if (E.topo && k > 16) place('Topoisomerase', k - 14, null, 'topo', COL.topo, 'Topoisomerase');
      if (E.primase && N - 1 - k > 10) place('Primase', Math.min(N - 2, k + 8), scl(norm(off2[Math.min(N - 1, k + 8)]), 30), 'primase', COL.primase, 'Primase');
    }
    if (nt.n1.length && copyFrom < N) {
      const i = Math.max(0, Math.min(N - 1, copyFrom));
      if (E.polymerase) { if (vis.s1) place('DNA polymerase', i, off1[i], 'polymerase', COL.polymerase, 'DNA polymerase'); if (vis.s2) place('DNA polymerase', i, off2[i], 'polymerase', COL.polymerase, 'DNA polymerase'); }
      if (E.clamp) for (const off of [off1[i], off2[i]]) { const fr = frameAt(Math.min(N - 1, i + 3), off), g = G('Sliding clamp'); ring(g.spheres, fr.o, fr.t, 17, 4.2, COL.clamp, 22, 1); }
      if (E.clamp) anchors.push({ name: 'Sliding clamp', pts: [add(O[Math.min(N - 1, i + 3)], add(off1[i], scl(F.N[i], 17)))] });
    }
    if (bub && E.rnap) place('RNA polymerase', Math.round(bub.c), scl(F.N[Math.round(bub.c)], 6), 'rnap', COL.rnap, 'RNA polymerase');
    if (AX.oct && E.histone && AX.oct.u > 0.02) {
      // the octamer: H3–H4 tetramer in the middle, an H2A–H2B dimer above and below, tails reaching out between the DNA turns
      const { centre, axis: ax } = AX.oct, p = norm(cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), q = cross(ax, p), g = G('Histone octamer');
      const unit = (ang, h, col, seed) => globule(g.spheres, add(centre, add(add(scl(p, Math.cos(ang) * 15), scl(q, Math.sin(ang) * 15)), scl(ax, h))), 12.5, col, seed, 40, [1, 0.8, 1]);
      unit(0, 6, COL.H3, 1); unit(Math.PI, -6, COL.H3, 2); unit(Math.PI / 2, 7, COL.H4, 3); unit(-Math.PI / 2, -7, COL.H4, 4);
      unit(Math.PI * 0.25, 17, COL.H2A, 5); unit(Math.PI * 1.25, -17, COL.H2A, 6); unit(Math.PI * 0.75, 17, COL.H2B, 7); unit(Math.PI * 1.75, -17, COL.H2B, 8);
      for (let j = 0; j < 8; j++) { const a = j / 8 * Math.PI * 2 + 0.4, col = [COL.H3, COL.H4, COL.H2A, COL.H2B][j % 4]; for (let s = 0; s < 6; s++) { const r = 26 + s * 3; g.spheres.push([...add(centre, add(add(scl(p, Math.cos(a + s * 0.05) * r), scl(q, Math.sin(a + s * 0.05) * r)), scl(ax, (j % 2 ? 1 : -1) * 3))), 2, shade(col, 0.25)]); } }
      anchors.push({ name: 'Histone octamer', pts: [centre] }, { name: 'Histone H3', pts: [add(centre, scl(p, 30))] }, { name: 'Histone H2A–H2B', pts: [add(centre, scl(ax, 34))] });
    }
    // labels for the DNA itself
    const range = []; for (let i = 0; i < shown; i++) range.push(i);
    const closed = range.filter(i => open[i] < 0.2);
    if (vis.s1 && nt.s1.length) anchors.push({ name: 'Sugar–phosphate backbone', pts: range.filter(i => i % 3 === 0).map(i => nt.s1[i].P) }, { name: 'Phosphate', pts: range.filter(i => i % 3 === 1).map(i => nt.s1[i].P) }, { name: 'Deoxyribose sugar', pts: range.filter(i => i % 3 === 2).map(i => nt.s1[i].S) });
    if (vis.s1 && vis.s2 && closed.length > 12) anchors.push({ name: 'Major groove', pts: closed.filter(i => i % 3 === 0).map(i => add(O[i], scl(dir(i, th[i] + 250), RP))) }, { name: 'Minor groove', pts: closed.filter(i => i % 3 === 1).map(i => add(O[i], scl(dir(i, th[i] + 70), RP))) }, { name: 'Base pair', pts: closed.filter(i => i % 2 === 0).map(i => scl(add(nt.s1[i].C1, nt.s2[i].C1), 0.5)) });
    if (nt.n1.length) anchors.push({ name: 'New strand', pts: [nt.n1[Math.floor(nt.n1.length / 2)].P] });
    if (nt.n1.some(n => n.primer)) anchors.push({ name: 'RNA primer', pts: nt.n1.filter(n => n.primer).map(n => n.P) });
    if (nt.rna.length > 9) anchors.push({ name: 'RNA transcript (mRNA)', pts: [nt.rna[nt.rna.length - 1].P] });
    if (fork && (fork.open == null ? 1 : fork.open) > 0.2) anchors.push({ name: 'Replication fork', pts: [O[Math.max(0, Math.min(N - 1, Math.round(fc)))]] });
    const ends = [];
    if (shown && vis.s1) ends.push({ name: '5′', p: nt.s1[0].P, s: 1 }, { name: '3′', p: nt.s1[shown - 1].P, s: 1 });
    if (shown && vis.s2) ends.push({ name: '3′', p: nt.s2[0].P, s: 2 }, { name: '5′', p: nt.s2[shown - 1].P, s: 2 });
    // handles: the curve's control points, and the fork arm ends
    const handles = (S.curve || []).map((p, i) => ({ kind: 'curve', i, p }));
    if (fork) { handles.push({ kind: 'arm1', p: add(end, a1) }, { kind: 'arm2', p: add(end, a2) }); }
    if (AX.oct) handles.push({ kind: 'histone', p: AX.oct.centre });
    for (const g of Object.values(groups)) { spheres.push(...g.spheres); sticks.push(...g.sticks); tubes.push(...g.tubes); }
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const gr = p => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } };
    for (const s of spheres) gr(s); for (const t of tubes) t.pts.forEach(gr); if (lo[0] > hi[0]) { lo = [-20, -20, -20]; hi = [20, 20, 20]; }
    return { N, seq, shown, spheres, sticks, tubes, groups, anchors, ends, handles, bbox: [lo, hi], axis: O, frames: F, end, oct: AX.oct };
  }
  // a pseudo-random but fixed 147 bp sequence, the length of nucleosome DNA
  const DEFAULT_SEQ = 'ATCAATATCCACCTGCAGATACTACCAAAAGTGTATTTGGAAACTGCTCCATCAAAAGGCATGTTCAGCTGAATTCAGCTGAACATGCCTTTTGATGGAGCAGTTTCCAAATACACTTTTGGTAGTATCTGCAGGTGGATATTGAT';
  function random(n, seed) { const r = rnd(seed || Date.now()); let s = ''; for (let i = 0; i < n; i++) s += 'ACGT'[Math.floor(r() * 4)]; return s; }
  window.DNAS = { build, preset, curvePoints, CURVES, RISE, BASE, COL, clean, random, DEFAULT_SEQ, shade };
})();
