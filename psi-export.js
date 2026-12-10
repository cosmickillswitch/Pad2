/* PsiExport: what's on screen in a CellaGL view, as OBJ models (with colours) that Psi Phi Studio and ClayForm open.
   Parts can go as separate models; they all share one bounding box, so they land exactly on top of each other. */
(() => {
  'use strict';
  const { M } = window.CellaGL;
  const ICO = (() => { const t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(p => { const l = Math.hypot(...p); return p.map(c => c / l); }); const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]; return { v, f }; })();
  const f2 = v => (Math.round(v * 100) / 100).toString();
  const visible = (R, p) => { const pl = R.clip && R.clip.on ? R.clip.plane : null; return !pl || p[0] * pl[0] + p[1] * pl[1] + p[2] * pl[2] + pl[3] <= 0; };
  function box(R, items) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], take = p => { if (!visible(R, p)) return; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } };
    for (const it of items) {
      if (it.kind === 'mesh') { const m = it.model || M.ident(), g = it.geo, n = g.pos.length / 3, st = Math.max(1, Math.floor(n / 3000)); for (let i = 0; i < n; i += st) take(M.xf(m, [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]])); }
      else if (it.kind === 'spheres') { const D = it.set.data; for (let i = 0; i < D.length / 7; i++) { const p = [D[i * 7], D[i * 7 + 1], D[i * 7 + 2]]; take(it.model ? M.xf(it.model, p) : p); } }
    }
    return lo[0] > hi[0] ? null : [lo, hi];
  }
  function objOf(R, items, bx, budget) {
    const out = ['# Psi Phi model'];
    let nv = 0;
    if (bx) for (const c of bx) { const e = 1e-3, b0 = nv; for (const d of [[0, 0, 0], [e, 0, 0], [0, e, 0]]) out.push('v ' + c.map((v, i) => f2(v + d[i])).join(' ') + ' 0 0 0'); out.push('f ' + (b0 + 1) + ' ' + (b0 + 2) + ' ' + (b0 + 3)); nv += 3; }
    let nS = 0, nM = 0; for (const it of items) { if (it.kind === 'spheres') nS += it.set.data.length / 7; else if (it.kind === 'mesh') nM += it.geo.pos.length / 3; }
    const stride = Math.max(1, Math.ceil(nS * 12 / Math.max(12, (budget || 90000) - nM)));
    let real = 0;
    for (const it of items) {
      if (it.kind === 'mesh') {
        const m = it.model || M.ident(), nm = M.normal4(m), g = it.geo, c = window.CellaGL.hex(it.color).map(f2).join(' '), b0 = nv, n = g.pos.length / 3, W = [];
        for (let i = 0; i < n; i++) { const p = M.xf(m, [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]), q = M.xd(nm, [g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]]), l = Math.hypot(...q) || 1; W.push(p); out.push('v ' + p.map(f2).join(' ') + ' ' + c, 'vn ' + q.map(v => f2(v / l)).join(' ')); }
        nv += n; real += n;
        for (let k = 0; k < g.idx.length; k += 3) { const a = g.idx[k], b = g.idx[k + 1], d = g.idx[k + 2]; if (!(visible(R, W[a]) && visible(R, W[b]) && visible(R, W[d]))) continue; out.push('f ' + [a, b, d].map(i => (b0 + i + 1) + '//' + (b0 + i + 1)).join(' ')); }
      } else if (it.kind === 'spheres') {
        const D = it.set.data, m = it.model || null, sc = it.scale || 1, grow = stride > 1 ? Math.min(1.6, Math.cbrt(stride)) : 1;
        for (let i = 0; i < D.length / 7; i += stride) {
          let p = [D[i * 7], D[i * 7 + 1], D[i * 7 + 2]]; if (m) p = M.xf(m, p); if (!visible(R, p)) continue;
          const r = D[i * 7 + 3] * sc * grow, c = [D[i * 7 + 4], D[i * 7 + 5], D[i * 7 + 6]].map(f2).join(' '), b0 = nv;
          for (const v of ICO.v) out.push('v ' + [p[0] + v[0] * r, p[1] + v[1] * r, p[2] + v[2] * r].map(f2).join(' ') + ' ' + c, 'vn ' + v.map(f2).join(' '));
          for (const f of ICO.f) out.push('f ' + f.map(j => (b0 + j + 1) + '//' + (b0 + j + 1)).join(' '));
          nv += 12; real += 12;
        }
      }
    }
    return { text: out.join('\n') + '\n', verts: real };
  }
  // groupOf(item) → a name for the model it belongs in (null leaves it out)
  function parts(R, groupOf, opt = {}) {
    const items = R.items.filter(it => !it.hidden), bx = box(R, items); if (!bx) return [];
    const groups = new Map();
    for (const it of items) { const g = groupOf(it); if (!g) continue; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(it); }
    let total = 0; for (const [, list] of groups) for (const it of list) total += it.kind === 'spheres' ? it.set.data.length / 7 * 12 : it.geo.pos.length / 3;
    const out = [];
    for (const [name, list] of groups) {
      let mine = 0; for (const it of list) mine += it.kind === 'spheres' ? it.set.data.length / 7 * 12 : it.geo.pos.length / 3;
      const r = objOf(R, list, bx, Math.max(6000, (opt.budget || 100000) * mine / Math.max(1, total)));
      if (r.verts) out.push({ name, text: r.text, shell: list.every(it => it.kind === 'mesh' && it.opacity != null && it.opacity < 0.6) });
    }
    return out;
  }
  window.PsiExport = { box, objOf, parts };
})();
