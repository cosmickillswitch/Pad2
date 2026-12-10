/* Cell Studio's molecular view: a patch of cell at true scale (nanometres), built from moving parts —
   a phospholipid bilayer with cholesterol, a packed cytoplasm, a microtubule with a kinesin walking hand over hand
   carrying a vesicle, ATP synthase turning in the membrane, and a potassium channel letting ions through.
   Everything moves with one clock (seconds), so the timeline animates it all. Output: sphere sets by part. */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const rgb = hex => { const n = parseInt(String(hex).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const shade = (c, k) => c.map(v => Math.max(0, Math.min(1, k < 0 ? v * (1 + k) : v + (1 - v) * k)));
  function rnd(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  // a cheap smooth wobble for Brownian jiggling: three sines per axis, each atom its own phases
  const wob = (t, a, b, c) => (Math.sin(t * 1.7 + a) + Math.sin(t * 2.9 + b) * 0.6 + Math.sin(t * 4.3 + c) * 0.3) / 1.9;

  const DEFAULTS = () => ({
    clock: 0,
    bilayer: { on: true, pos: [0, 0, 0], w: 52, d: 48, chol: 0.2, head: '#f4f1de', phos: '#f0ac5f', tail: '#d9c98c', wiggle: 1 },
    crowd: { on: true, density: 0.3, height: 38, wiggle: 1, ribosomes: 3 },
    mt: { on: true, pos: [0, 26, -12], length: 76, kinesin: true, speed: 8, cargo: true, cargoR: 11 },
    atp: { on: true, pos: [-15, 0, 9], speed: 0.35 },
    chan: { on: true, pos: [15, 0, -9], speed: 1.2 }
  });
  const NAMES = { bilayer: 'Phospholipid bilayer', crowd: 'Cytoplasm (crowded)', mt: 'Microtubule and kinesin', atp: 'ATP synthase', chan: 'Potassium channel' };

  // ---------- writing spheres, grouped by part ----------
  function Groups() {
    const G = {};
    return {
      G, get(name) { return G[name] || (G[name] = { a: [], n: 0 }); },
      put(name, x, y, z, r, c) { const g = this.get(name); g.a.push(x, y, z, r, c[0], c[1], c[2]); },
      done() { const out = {}; for (const k in G) out[k] = new Float32Array(G[k].a); return out; }
    };
  }
  // a lumpy globule of beads (a protein, seen bead by bead)
  function globule(out, name, c, R, col, seed, n, sq, jig) {
    const r = rnd(seed), sz = Math.max(0.55, R * 0.36);
    for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * TAU, rr = R * Math.cbrt(r()) * 0.85, s = Math.sqrt(1 - u * u); out.put(name, c[0] + s * Math.cos(a) * rr * (sq ? sq[0] : 1) + (jig ? jig[0] : 0), c[1] + u * rr * (sq ? sq[1] : 1) + (jig ? jig[1] : 0), c[2] + s * Math.sin(a) * rr * (sq ? sq[2] : 1) + (jig ? jig[2] : 0), sz * (0.85 + r() * 0.3), shade(col, (r() - 0.5) * 0.25)); }
  }
  function rod(out, name, a, b, r, col, n) { for (let i = 0; i <= n; i++) { const u = i / n; out.put(name, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, r, col); } }

  // ---------- the lipid layout (kept until its settings change) ----------
  let lipCache = { key: '', L: null };
  function lipids(B, holes) {
    const key = JSON.stringify([B.w, B.d, B.chol, B.pos, holes]);
    if (lipCache.key === key) return lipCache.L;
    const r = rnd(4242), L = [], sp = 0.82;
    for (const leaf of [1, -1]) for (let z = -B.d / 2; z <= B.d / 2; z += sp * 0.866) for (let x = -B.w / 2; x <= B.w / 2; x += sp) {
      const px = x + ((Math.round(z / (sp * 0.866)) & 1) ? sp / 2 : 0) + (r() - 0.5) * 0.25, pz = z + (r() - 0.5) * 0.25;
      if (holes.some(h => (px + B.pos[0] - h[0]) ** 2 + (pz + B.pos[2] - h[1]) ** 2 < h[2] * h[2])) continue;
      L.push({ x: px, z: pz, leaf, rot: r() * TAU, chol: r() < B.chol, kink: r() < 0.5, ph: [r() * TAU, r() * TAU, r() * TAU, r() * TAU] });
    }
    lipCache = { key, L }; return L;
  }

  // ---------- building the whole patch at one moment ----------
  function build(S0) {
    const S = Object.assign(DEFAULTS(), S0 || {}), t = +S.clock || 0, out = Groups(), anchors = [], handles = [];
    const B = S.bilayer, C = S.crowd, MT = S.mt, A = S.atp, K = S.chan;
    const occ = [];   // where the crowd mustn't go: [centre, radius]
    // ----- membrane proteins first (they cut holes in the bilayer) -----
    const holes = [];
    if (A.on) {
      const o = A.pos, th = t * A.speed * TAU, nm = 'ATP synthase', cR = rgb('#90be6d'), aR = rgb('#43aa8b'), gR = rgb('#577590'), al = rgb('#e76f51'), be = rgb('#f4a261');
      holes.push([o[0], o[2], 7.5]);
      // the c-ring in the membrane: 10 hairpins that turn with the central stalk
      for (let k = 0; k < 10; k++) { const a = th + k / 10 * TAU; for (const rr of [2.2, 3.1]) { const x = o[0] + Math.cos(a + rr * 0.05) * rr, z = o[2] + Math.sin(a + rr * 0.05) * rr; rod(out, nm, [x, o[1] - 2.4, z], [x, o[1] + 2.4, z], 0.62, shade(cR, k % 2 ? 0.1 : -0.05), 6); } }
      // the a-subunit beside the ring (protons go through between them), and the peripheral stalk up to the head
      globule(out, nm, [o[0] + 4.8, o[1], o[2]], 2.6, aR, 31, 26, [0.8, 1.2, 1]);
      rod(out, nm, [o[0] + 5.2, o[1] + 2.5, o[2]], [o[0] + 5.2, o[1] + 15.5, o[2]], 0.7, shade(aR, 0.15), 16);
      // the central stalk (γ) turning inside the head
      for (let i = 0; i <= 12; i++) { const y = o[1] + 2 + i * 0.85, a = th + i * 0.25; out.put(nm, o[0] + Math.cos(a) * 0.5, y, o[2] + Math.sin(a) * 0.5, 0.75, gR); }
      // F1 head: three α and three β, alternating; the β that's making ATP squeezes as the stalk passes
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, isB = k % 2 === 1, sq = isB ? 0.85 + 0.15 * Math.cos(th - a) : 1; globule(out, nm, [o[0] + Math.cos(a) * 3.7 * sq, o[1] + 13, o[2] + Math.sin(a) * 3.7 * sq], 2.5, isB ? be : al, 40 + k, 26, [1, 1.25, 1]); }
      globule(out, nm, [o[0] + 4, o[1] + 16.8, o[2]], 1.5, aR, 49, 8);
      // protons: in from below, through the a-subunit and ring, out above
      const hR = rgb('#ffffff');
      for (let k = 0; k < 4; k++) { const u = ((t * A.speed * 2.5 + k / 4) % 1 + 1) % 1, y = o[1] - 7 + u * 12, x = o[0] + 3.4 + (u > 0.4 && u < 0.7 ? -0.8 : 0); out.put('Protons (H⁺)', x, y, o[2] + Math.sin(u * 9) * 0.4, 0.38, hR); }
      // ATP leaving the head now and then
      for (let k = 0; k < 3; k++) { const u = ((t * A.speed + k / 3) % 1 + 1) % 1, a = k / 3 * TAU + 0.5; out.put('ATP', o[0] + Math.cos(a) * (6 + u * 6), o[1] + 13 + u * 5, o[2] + Math.sin(a) * (6 + u * 6), 0.55, rgb('#ffd166')); }
      anchors.push({ name: 'ATP synthase', pts: [[o[0], o[1] + 17, o[2]]] }, { name: 'F₁ head (makes ATP)', pts: [[o[0] - 4, o[1] + 13, o[2]]] }, { name: 'c-ring (turns)', pts: [[o[0] - 3, o[1] - 3, o[2]]] }, { name: 'H⁺ (protons)', pts: [[o[0] + 3.4, o[1] - 6, o[2]]] });
      handles.push({ sys: 'atp', p: o, flat: true }); occ.push([[o[0], o[1] + 12, o[2]], 8]);
    }
    if (K.on) {
      const o = K.pos, nm = 'Potassium channel', col = rgb('#5cd0b3');
      holes.push([o[0], o[2], 5.5]);
      // four subunits round the pore, each a bundle of helices tilted like an inverted teepee
      for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) {
        const a = k / 4 * TAU + (j - 1.5) * 0.32, rIn = 2 + (j % 2) * 1.4, top = [o[0] + Math.cos(a) * (rIn + 0.9), o[1] + 2.6, o[2] + Math.sin(a) * (rIn + 0.9)], bot = [o[0] + Math.cos(a) * (rIn - 0.6), o[1] - 2.6, o[2] + Math.sin(a) * (rIn - 0.6)];
        rod(out, nm, bot, top, 0.72, shade(col, (k % 2 ? 0.12 : -0.08) + j * 0.03), 7);
      }
      for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; globule(out, nm, [o[0] + Math.cos(a) * 3.6, o[1] - 4.2, o[2] + Math.sin(a) * 3.6], 1.7, shade(col, -0.2), 60 + k, 10); }
      // K⁺ ions: queue above, pass the filter in single file, spread out below
      const iR = rgb('#b07cf0');
      for (let k = 0; k < 6; k++) { const u = ((t * K.speed * 0.35 + k / 6) % 1 + 1) % 1, y = o[1] + 8 - u * 16, sp = Math.abs(y - o[1]) < 3 ? 0 : Math.min(3, (Math.abs(y - o[1]) - 3) * 0.6); out.put('K⁺ ions', o[0] + Math.cos(k * 2.4) * sp, y, o[2] + Math.sin(k * 2.4) * sp, 0.5, iR); }
      anchors.push({ name: 'Potassium channel', pts: [[o[0], o[1] + 4, o[2] + 4]] }, { name: 'K⁺ ions', pts: [[o[0], o[1] + 6, o[2]]] });
      handles.push({ sys: 'chan', p: o, flat: true }); occ.push([[o[0], o[1] + 5, o[2]], 5]);
    }
    // ----- the bilayer -----
    if (B.on) {
      const L = lipids(B, holes), o = B.pos, wg = B.wiggle * 0.18, head = rgb(B.head), phos = rgb(B.phos), gly = rgb('#e5989b'), tail = rgb(B.tail), chol = rgb('#7bd389');
      for (const l of L) {
        const s = l.leaf, jx = wg * wob(t, l.ph[0], l.ph[1], l.ph[2]), jy = wg * 0.6 * wob(t * 1.3, l.ph[3], l.ph[0], l.ph[1]), jz = wg * wob(t * 0.9, l.ph[2], l.ph[3], l.ph[0]);
        const x = o[0] + l.x + jx, z = o[2] + l.z + jz, y0 = o[1] + jy;
        if (l.chol) { const c = Math.cos(l.rot) * 0.15, d = Math.sin(l.rot) * 0.15; out.put('Cholesterol', x, y0 + s * 1.85, z, 0.27, shade(chol, 0.3)); for (let i = 0; i < 4; i++) out.put('Cholesterol', x + c * i, y0 + s * (1.45 - i * 0.36), z + d * i, 0.34, chol); continue; }
        out.put('Phospholipid heads', x, y0 + s * 2.3, z, 0.34, head);
        out.put('Phospholipid heads', x, y0 + s * 1.95, z, 0.3, phos);
        out.put('Phospholipid heads', x, y0 + s * 1.62, z, 0.27, gly);
        const cx = Math.cos(l.rot) * 0.2, cz = Math.sin(l.rot) * 0.2;
        for (let tt = 0; tt < 2; tt++) for (let i = 0; i < 3; i++) {
          const k = tt ? 1 : -1, bend = tt && l.kink && i > 0 ? i * 0.22 : 0, tw = wg * 0.8 * wob(t * 2 + i, l.ph[(i + tt) % 4], l.ph[1], l.ph[2]);
          out.put('Fatty-acid tails', x + cx * k + bend * cx * 2 + tw, y0 + s * (1.28 - i * 0.42), z + cz * k + bend * cz * 2, 0.25, shade(tail, -i * 0.06));
        }
      }
      const e = [o[0] + B.w / 2 - 3, o[1], o[2] + B.d / 2 - 2];
      anchors.push({ name: 'Phospholipid bilayer', pts: [[o[0] - B.w / 2 + 6, o[1] + 2.4, o[2] + B.d / 2]] }, { name: 'Hydrophilic heads', pts: [[e[0], o[1] + 2.4, e[2]]] }, { name: 'Hydrophobic tails', pts: [[e[0], o[1] - 0.6, e[2] + 1.5]] });
      if (B.chol > 0.02) { const c = L.find(l => l.chol && l.leaf > 0 && l.z > B.d * 0.2); if (c) anchors.push({ name: 'Cholesterol', pts: [[o[0] + c.x, o[1] + 2, o[2] + c.z]] }); }
      handles.push({ sys: 'bilayer', p: o });
    }
    // ----- microtubule, kinesin, cargo -----
    if (MT.on) {
      const o = MT.pos, Lm = MT.length, Rm = 10.5, aC = rgb('#8ecae6'), bC = rgb('#219ebc'), nm = 'Microtubule';
      // 13 protofilaments of α–β tubulin, in a shallow three-start helix
      const nAx = Math.floor(Lm / 4);
      for (let p = 0; p < 13; p++) { const a = p / 13 * TAU, ca = Math.cos(a), sa = Math.sin(a); for (let i = 0; i < nAx; i++) { const x = o[0] - Lm / 2 + i * 4 + p * 0.92 % 4; out.put(nm, x, o[1] + ca * Rm, o[2] + sa * Rm, 2.25, (i + Math.floor(p * 0.92 / 4)) % 2 ? bC : aC); } }
      occ.push(...Array.from({ length: Math.ceil(Lm / 10) + 1 }, (_, i) => [[o[0] - Lm / 2 + i * 10, o[1], o[2]], 14]));
      anchors.push({ name: 'Microtubule', pts: [[o[0] - Lm * 0.3, o[1] - Rm - 2, o[2] + 4]] }, { name: '+ end', pts: [[o[0] + Lm / 2 + 3, o[1], o[2]]] }, { name: '− end', pts: [[o[0] - Lm / 2 - 3, o[1], o[2]]] }, { name: 'Tubulin (α and β)', pts: [[o[0] + Lm * 0.15, o[1] + Rm * 0.7, o[2] + Rm * 0.7]] });
      if (MT.kinesin) {
        // hand over hand: the trailing head swings past the leading one, 8 nm a step (one ATP each)
        const span = Lm - 26, s = ((t * MT.speed) % span + span) % span, k = Math.floor(s / 8), u = (s - k * 8) / 8, e = u * u * (3 - 2 * u);
        const base = o[0] - Lm / 2 + 8, yTop = o[1] + Rm + 2.6, hc = rgb('#fc6255');
        const rear = base + 8 * k, front = rear + 8, swing = rear + 16 * e, lift = Math.sin(Math.PI * e) * 4.5;
        const heads = [[front, yTop, o[2]], [swing, yTop + lift, o[2] + Math.sin(Math.PI * e) * 2]];
        heads.forEach((hp, j) => globule(out, 'Kinesin', hp, 2.4, shade(hc, (k + j) % 2 ? 0.15 : -0.05), 70 + ((k + j) % 2), 18, [1.2, 0.9, 0.9]));
        if (u < 0.35) out.put('ATP', front + 1.5, yTop + 2.2, o[2] + 1.5, 0.6, rgb('#ffd166'));
        // neck linkers meet, then the coiled-coil stalk rises to the cargo
        const mid = [(front + swing) / 2, yTop + 4 + lift * 0.3, o[2]], stalkL = 18, sway = Math.sin(t * 1.3) * 2;
        rod(out, 'Kinesin', heads[0], mid, 0.55, shade(hc, 0.3), 5); rod(out, 'Kinesin', heads[1], mid, 0.55, shade(hc, 0.3), 5);
        const top = [mid[0] - 3 + sway, mid[1] + stalkL, o[2] + Math.cos(t * 0.9)];
        for (let i = 0; i <= 20; i++) { const v = i / 20, a = v * 14; for (const q of [0, Math.PI]) out.put('Kinesin', mid[0] + (top[0] - mid[0]) * v + Math.cos(a + q) * 0.45, mid[1] + (top[1] - mid[1]) * v, mid[2] + (top[2] - mid[2]) * v + Math.sin(a + q) * 0.45, 0.5, shade(hc, 0.45)); }
        globule(out, 'Kinesin', top, 1.4, rgb('#ffb4a2'), 77, 8);
        anchors.push({ name: 'Kinesin (motor protein)', pts: [[front + 2, yTop + 6, o[2] + 3]] }, { name: 'Stalk', pts: [[top[0] - 1, (mid[1] + top[1]) / 2, top[2]]] });
        if (MT.cargo) {
          // the cargo: a vesicle of membrane, carried on top
          const R = MT.cargoR, c = [top[0], top[1] + R + 0.6, top[2]], vc = rgb('#f6bd60'), n = Math.round(4 * Math.PI * R * R / 1.1);
          for (let i = 0; i < n; i++) { const yy = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - yy * yy), a = i * 2.39996; out.put('Cargo vesicle', c[0] + Math.cos(a) * rr * R, c[1] + yy * R, c[2] + Math.sin(a) * rr * R, 0.62, shade(vc, (i % 3) * 0.06)); }
          globule(out, 'Cargo vesicle', c, R * 0.55, rgb('#e9c46a'), 88, 30);
          anchors.push({ name: 'Cargo vesicle', pts: [[c[0], c[1] + R + 1, c[2]]] });
        }
        // keep the crowd out of the kinesin's whole path (fixed, so the crowd doesn't reshuffle as it walks)
        for (let x = o[0] - Lm / 2; x <= o[0] + Lm / 2; x += 8) { occ.push([[x, yTop + 16, o[2]], 9]); if (MT.cargo) occ.push([[x, yTop + 22 + MT.cargoR, o[2]], MT.cargoR + 5]); }
      }
      handles.push({ sys: 'mt', p: o });
    }
    // ----- the crowd: proteins, ribosomes and tRNAs filling the cytoplasm, all jiggling -----
    if (C.on) {
      const r = rnd(777), W = B.w, Dd = B.d, H = C.height, base = B.pos[1] + 4, wg = C.wiggle;
      const pal = ['#a3c4f3', '#f1c0e8', '#cfbaf0', '#90dbf4', '#ffcfd2', '#b9fbc0', '#fde4cf', '#98f5e1', '#8eecf5', '#fbf8cc'].map(rgb);
      const free = (p, R) => occ.every(([c, rr]) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2 > (R + rr) ** 2);
      const place = R => { for (let k = 0; k < 80; k++) { const p = [B.pos[0] + (r() - 0.5) * (W - 2 * R), base + R + r() * (H - 2 * R), B.pos[2] + (r() - 0.5) * (Dd - 2 * R)]; if (free(p, R)) { occ.push([p, R]); return p; } } return null; };
      const jig = (ph, amp) => [amp * wob(t, ph, ph * 1.3, ph * 2.1), amp * wob(t * 1.1, ph * 0.7, ph * 1.9, ph * 0.3), amp * wob(t * 0.95, ph * 1.7, ph * 0.5, ph * 1.1)];
      // ribosomes first: big, two subunits
      for (let i = 0; i < C.ribosomes; i++) { const p = place(9); if (!p) continue; const j = jig(i * 5.1, wg * 0.6); globule(out, 'Ribosomes', [p[0] - 1.5, p[1] + 2, p[2]], 6, rgb('#e9c46a'), 100 + i, 70, null, j); globule(out, 'Ribosomes', [p[0] + 2.5, p[1] - 3.4, p[2]], 4.3, rgb('#f4a261'), 200 + i, 40, null, j); if (!i) anchors.push({ name: 'Ribosome', pts: [[p[0], p[1] + 8, p[2]]] }); }
      const vol = W * Dd * H, n = Math.round(C.density * vol * 0.32 / 120);
      let firstP = null, firstT = null;
      for (let i = 0; i < n; i++) {
        const kind = r(), R = kind < 0.12 ? 1.6 : 1.8 + r() * 2.6, p = place(R); if (!p) continue; const ph = r() * 50, j = jig(ph, wg * (2.2 / R));
        if (kind < 0.12) { const tc = rgb('#ff8fab'); for (let k = 0; k < 4; k++) out.put('tRNA', p[0] + k * 0.9 + j[0], p[1] + j[1], p[2] + j[2], 0.8, tc); for (let k = 1; k < 4; k++) out.put('tRNA', p[0] + j[0], p[1] - k * 0.9 + j[1], p[2] + j[2], 0.8, tc); if (!firstT) firstT = p; }
        else { globule(out, 'Proteins', p, R, pal[Math.floor(r() * pal.length)], 1000 + i, Math.round(6 + R * R * 1.4), [1, 0.9 + r() * 0.2, 1], j); if (!firstP && p[2] > 0) firstP = p; }
      }
      if (firstP) anchors.push({ name: 'Proteins (crowded cytoplasm)', pts: [[firstP[0], firstP[1] + 4, firstP[2]]] });
      if (firstT) anchors.push({ name: 'tRNA', pts: [firstT] });
    }
    return { groups: out.done(), anchors, handles, S };
  }
  window.CSMol = { build, DEFAULTS, NAMES };
})();
