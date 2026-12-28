// 나무 만들기: 잎 뭉치를 먼저 놓고, 가지가 그 뭉치를 향해 자란 뒤 곡선을 고른다.
// 단위 m, z 가 위. 씨앗이 같으면 같은 나무다.
const SPECIES = [
  { id: 'zelkova', name: '느티나무', H: 10, W: 10, B: 2.3, trunk: 0.19, kind: 'fan', clumps: 46, cr: [0.75, 1.15], flat: 0.62, leaf: 0.17, dens: 1, fall: '#b5673a', leafc: '#6f8f5a' },
  { id: 'maple', name: '단풍나무', H: 5, W: 5.8, B: 0.9, trunk: 0.1, kind: 'dome', stems: 3, clumps: 34, cr: [0.5, 0.85], flat: 0.36, leaf: 0.13, dens: 0.9, fall: '#b8412f', leafc: '#7f9a5c' },
  { id: 'pine', name: '소나무', H: 9, W: 6.6, B: 4.6, trunk: 0.18, kind: 'pine', clumps: 15, cr: [0.85, 1.3], flat: 0.34, leaf: 0.2, dens: 1.5, needle: true, evergreen: true, leafc: '#4d6f55' },
  { id: 'birch', name: '자작나무', H: 9.5, W: 3.8, B: 2.2, trunk: 0.075, kind: 'slim', stems: 3, clumps: 34, cr: [0.4, 0.68], flat: 0.8, leaf: 0.12, dens: 0.62, pale: true, fall: '#d0a13a', leafc: '#93a866' },
  { id: 'meta', name: '메타세쿼이아', H: 14, W: 4.8, B: 1.8, trunk: 0.2, kind: 'cone', clumps: 0, cr: [0.3, 0.5], flat: 0.5, leaf: 0.16, dens: 1, needle: true, fall: '#a8623a', leafc: '#67895f' },
  { id: 'fringe', name: '이팝나무', H: 6.5, W: 5, B: 2, trunk: 0.11, kind: 'round', clumps: 36, cr: [0.55, 0.85], flat: 0.75, leaf: 0.14, dens: 1, fall: '#c9a24a', leafc: '#7d9b69' },
];

function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SUN = (() => { const v = [-0.52, -0.5, 0.69], l = Math.hypot(...v); return v.map((x) => x / l); })();

function crownRadius(kind, u) { // u: 수관 아래 0, 위 1
  if (kind === 'fan') return Math.pow(u, 0.5) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.5) / 0.5), 2.2)));
  if (kind === 'dome') return Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.3) / 0.7), 2))) * Math.min(1, 0.45 + u * 1.9);
  if (kind === 'slim') return Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.12)), 0.75);
  return Math.sqrt(Math.max(0, 1 - Math.pow(2 * u - 0.94, 2) / 1.13));
}

function makeTree(sp, seed, k = 1) {
  const R = rng(seed * 31 + sp.name.charCodeAt(0)), g = () => (R() + R() + R() - 1.5) * 0.82;
  const H = sp.H * k, W = sp.W * k, B = sp.B * k, h = H - B, clumps = [];
  const N = []; // 마디 { p, k 부모, c 자식 수 }
  const step = Math.max(0.085, H / 95);
  const grow = (to, from, wob) => { // from 마디에서 to 까지 휘며 뻗는다
    let i = from; const a = N[i].p.slice(), L = Math.hypot(to[0] - a[0], to[1] - a[1], to[2] - a[2]), n = Math.max(2, Math.round(L / step));
    const s1 = g() * wob * L, s2 = g() * wob * L;
    for (let j = 1; j <= n; j++) { const t = j / n, b = Math.sin(Math.PI * t), q = [0, 1, 2].map((m) => a[m] + (to[m] - a[m]) * t); q[0] += s1 * b; q[1] += s2 * b; N[i].c++; N.push({ p: q, k: i, c: 0 }); i = N.length - 1; }
    return i;
  };
  N.push({ p: [0, 0, 0], k: -1, c: 0 });

  if (sp.kind === 'cone') { // 곧은 줄기에 단마다 가지를 돌려 붙인다
    const top = grow([g() * 0.1, g() * 0.1, H], 0, 0.004), spine = []; for (let i = top; i >= 0; i = N[i].k) spine.unshift(i);
    let a = R() * 6.28;
    for (let z = B; z < H * 0.985; z += 0.135 * k * (0.8 + R() * 0.5)) {
      const u = (z - B) / h, len = (W / 2) * (Math.pow(1 - u, 0.8) * Math.min(1, 0.72 + u * 3) + 0.03) * (0.76 + R() * 0.32); a += 2.4 + g() * 0.5;
      const at = spine[Math.min(spine.length - 1, Math.round((z / H) * (spine.length - 1)))], q = N[at].p, up = 0.18 + 0.5 * u;
      const e = grow([q[0] + Math.cos(a) * len, q[1] + Math.sin(a) * len, q[2] + len * up], at, 0.05);
      const m = Math.max(1, Math.round(len / 0.42)); for (let j = 1; j <= m; j++) { const t = 0.22 + 0.78 * j / m, r = 0.16 + 0.24 * Math.sin(Math.PI * Math.min(1, t * 0.86)) * Math.min(1, len); clumps.push([q[0] + Math.cos(a) * len * t, q[1] + Math.sin(a) * len * t, q[2] + len * up * t - 0.05, r, sp.flat]); }
      void e;
    }
  } else {
    if (sp.kind === 'pine') { // 굽은 줄기, 위쪽에 납작한 솔잎 켜
      const lean = R() * 6.28, d = W * 0.13; let i = 0, x = 0, y = 0;
      const knots = 5; for (let j = 1; j <= knots; j++) { const t = j / knots; x += Math.cos(lean + (j % 2 ? 0 : 2.6)) * d * (0.6 + R() * 0.7); y += Math.sin(lean + (j % 2 ? 0 : 2.6)) * d * (0.6 + R() * 0.7); i = grow([x, y, H * 0.9 * t], i, 0.05); }
      for (let c = 0; c < sp.clumps; c++) { const u = (c + 0.4) / sp.clumps, z = B + h * (0.08 + 0.86 * u), rr = (W / 2) * (1 - 0.62 * Math.pow(u, 1.5)) * (0.5 + 0.5 * R()), a = c * 2.4 + g() * 0.6, t = z / (H * 0.9), base = N[Math.min(N.length - 1, Math.round(Math.min(1, t) * (N.length - 1)))].p, r = (sp.cr[0] + R() * (sp.cr[1] - sp.cr[0])) * k * (1.08 - 0.3 * u); const cr = Math.max(0, Math.min(rr, W / 2 - r * 0.8)); clumps.push([base[0] * 0.7 + Math.cos(a) * cr, base[1] * 0.7 + Math.sin(a) * cr, z, r, sp.flat]); }
      clumps.push([x, y, H - 0.45 * k, 1.05 * k, 0.42]);
    } else {
      for (let c = 0, guard = 0; c < sp.clumps && guard < 4000; guard++) { // 뭉치끼리 너무 붙지 않게 놓는다: 빈틈이 나무를 나무답게 한다
        const u = Math.pow(R(), 0.8), a = R() * 6.283, r = (sp.cr[0] + R() * (sp.cr[1] - sp.cr[0])) * k, env = crownRadius(sp.kind, u) * W / 2; if (env < r * 0.35) continue;
        const rad = Math.max(0, env - r * 0.75) * Math.pow(R(), 0.36), q = [rad * Math.cos(a), rad * Math.sin(a), B + u * h - r * sp.flat * 0.7]; if (q[2] < B) continue;
        const gap = guard < 2500 ? 0.86 : 0.55; if (clumps.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1], (o[2] - q[2]) / Math.max(0.6, sp.flat)) < (o[3] + r) * gap)) continue;
        clumps.push([...q, r, sp.flat]); c++;
      }
      const st = sp.stems || 1; for (let j = 0; j < st; j++) { const a = j * 6.283 / st + R(), o = st > 1 ? 0.5 * B * (sp.kind === 'slim' ? 0.42 : 1) : 0; grow([Math.cos(a) * o + g() * 0.08, Math.sin(a) * o + g() * 0.08, B * (st > 1 ? 1.05 : 0.95)], 0, st > 1 ? 0.07 : 0.02); }
      if (sp.kind === 'slim') { const ends = N.map((n, i) => i).filter((i) => !N[i].c); for (const i of ends) { const q = N[i].p; grow([q[0] * 1.5 + g() * 0.2, q[1] * 1.5 + g() * 0.2, H * (0.8 + R() * 0.13)], i, 0.025); } }
    }
    if (sp.kind === 'pine' || sp.kind === 'slim') { // 뭉치마다 큰 가지 하나를 먼저 낸다. 소나무는 옆으로, 자작나무는 비스듬히 위로
      const M = N.length, up = sp.kind === 'slim' ? 1.1 : 0.12;
      for (const c of clumps) { let b = 0, D = 1e9; for (let i = 1; i < M; i++) { const q = N[i].p, hd = Math.hypot(c[0] - q[0], c[1] - q[1]), d = hd + 2.2 * Math.abs(c[2] - c[3] * c[4] * 0.5 - q[2] - up * hd); if (q[2] > B * 0.7 && d < D) { D = d; b = i; } } grow([c[0], c[1], c[2] - c[3] * c[4] * 0.45], b, 0.09); }
    }
    // 뭉치 안에 뿌린 점을 향해 가지가 자란다
    const pts = []; for (const c of clumps) { const m = Math.round(20 + 16 * c[3]); for (let j = 0; j < m; j++) { const a = R() * 6.283, t = Math.pow(R(), 0.45), z = R() * 2 - 1, s = Math.sqrt(1 - z * z); pts.push([c[0] + Math.cos(a) * s * t * c[3] * 0.9, c[1] + Math.sin(a) * s * t * c[3] * 0.9, c[2] + z * t * c[3] * c[4] * 0.9]); } }
    const near = pts.map(() => [1e9, 0]), kill = step * 1.7;
    const upd = (i) => { const q = N[i].p; for (let j = 0; j < pts.length; j++) { const e = pts[j]; if (!e) continue; const dz = e[2] - q[2], D = (e[0] - q[0]) ** 2 + (e[1] - q[1]) ** 2 + dz * dz + (dz < 0 && sp.kind !== 'pine' ? dz * dz * 1.5 : 0); if (D < near[j][0]) near[j] = [D, i]; } };
    for (let i = 0; i < N.length; i++) if (N[i].p[2] > B * 0.75) upd(i);
    for (let it = 0; it < 220; it++) {
      const pull = new Map();
      for (let j = 0; j < pts.length; j++) { if (!pts[j]) continue; if (near[j][0] < kill * kill) { pts[j] = null; continue; } const i = near[j][1], q = N[i].p, L = Math.sqrt(near[j][0]) || 1; let v = pull.get(i); if (!v) pull.set(i, v = [0, 0, 0]); for (let m = 0; m < 3; m++) v[m] += (pts[j][m] - q[m]) / L; }
      if (!pull.size) break; const first = N.length;
      for (const [i, v] of pull) { if (N[i].c > 2) continue; const q = N[i].p, par = N[i].k >= 0 ? N[N[i].k].p : [q[0], q[1], q[2] - 1], m = Math.hypot(q[0] - par[0], q[1] - par[1], q[2] - par[2]) || 1, L = Math.hypot(...v) || 1, w = v.map((x, a) => x / L + 0.75 * (q[a] - par[a]) / m + g() * 0.22); w[2] += 0.12; const l = Math.hypot(...w) || 1; N[i].c++; N.push({ p: q.map((x, a) => x + step * w[a] / l), k: i, c: 0 }); }
      if (N.length === first) break; for (let i = first; i < N.length; i++) upd(i);
    }
  }
  // 곡선 고르기: 마디를 부모와 자식 가운데로 조금씩 당긴다
  const kid = new Int32Array(N.length).fill(-1); for (let i = N.length - 1; i > 0; i--) kid[N[i].k] = i;
  for (let it = 0; it < 4; it++) for (let i = 1; i < N.length; i++) { if (kid[i] < 0) continue; const a = N[N[i].k].p, b = N[kid[i]].p, q = N[i].p; for (let m = 0; m < 3; m++) q[m] = q[m] * 0.5 + (a[m] + b[m]) * 0.25; }
  // 굵기: 끝에서 밑동으로 더해 간다
  const pw = 2.25, r = new Float64Array(N.length); for (let i = N.length - 1; i >= 0; i--) { r[i] = Math.pow(r[i] || 1, 1 / pw); if (N[i].k >= 0) r[N[i].k] += Math.pow(r[i], pw); }
  const st = sp.stems || 1, base = Math.pow(Math.pow(r[0], pw) / st, 1 / pw), kr = (x) => 0.005 + (sp.trunk * k) * Math.pow(x / base, 1.12);
  const seg = []; for (let i = 1; i < N.length; i++) { const q = N[i].p, z = q[2], flare = 1 + 0.5 * Math.exp(-z / (0.22 * k)), a = N[i].k ? r[N[i].k] : r[i]; seg.push([N[N[i].k].p, q, Math.min(kr(a), kr(r[i]) * 1.6) * (1 + 0.5 * Math.exp(-N[N[i].k].p[2] / (0.22 * k))), kr(r[i]) * flare]); }
  // 잎
  const leaf = []; for (const c of clumps) { const m = Math.round((sp.kind === 'cone' ? 130 : 210) * c[3] * c[3] * sp.dens / (k * k) * (sp.kind === 'cone' ? 1.7 : 1)) + 6; for (let j = 0; j < m; j++) { const a = R() * 6.283, z = Math.pow(R(), 0.8) * (R() < 0.68 ? 1 : -1), s = Math.sqrt(1 - z * z), t = Math.pow(R(), 0.4) * (1 + g() * 0.16); leaf.push([c[0] + Math.cos(a) * s * t * c[3], c[1] + Math.sin(a) * s * t * c[3], c[2] + z * t * c[3] * c[4], R() * 6.283, 0, R()]); } }
  // 잎차례: 잔가지 마디마다 끝을 향해 잎을 단다. 실루엣은 이 잎의 끝에서 나온다
  const tip = new Int32Array(N.length); for (let i = N.length - 1; i > 0; i--) tip[N[i].k] = Math.max(tip[N[i].k], tip[i] + 1);
  const spray = [], pine = sp.kind === 'pine', cone = sp.kind === 'cone', reach = cone ? 1e9 : Math.round((pine ? 0.5 : 0.75) * k / step) + 1, per = cone ? 9 : pine ? 11 : sp.kind === 'slim' ? 4.5 : 6, ls = sp.leaf * k * (pine ? 1.25 : cone ? 1.15 : 1.08);
  for (let i = 1; i < N.length; i++) { if (tip[i] > reach || (cone && r[i] > 2.6 && tip[i] > 40)) continue; const q = N[i].p, a = N[N[i].k].p; if (q[2] < B * 0.8) continue; if (cone && Math.hypot(q[0], q[1]) < 0.05) continue; const L = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]) || 1, d = [0, 1, 2].map((m) => (q[m] - a[m]) / L), n = Math.floor(per + R());
    for (let j = 0; j < n; j++) { const v = [d[0] * 0.7 + g() * 1.3, d[1] * 0.7 + g() * 1.3, pine ? 0.75 + g() * 0.6 : cone ? -0.35 + g() * 0.7 : d[2] * 0.4 + g() * 0.9 - 0.1], l = Math.hypot(...v) || 1, o = (pine ? 0.35 : cone ? 0.8 : 1.15) * ls * R() * (R() < 0.05 ? 2.2 : 1); spray.push([...q.map((x, m) => x + v[m] / l * o), ...v.map((x) => x / l), ls * (0.65 + R() * 0.6), R()]); } }
  // 적힌 높이와 폭에 맞춘다
  let ex = 0, ey = 0, ez = 0; { const span = (m) => { const v = leaf.map((l) => l[m]).sort((p, q) => p - q), n = v.length; return [v[Math.floor(n * 0.002)], v[Math.ceil(n * 0.998) - 1]]; }, a = span(0), b = span(1); ex = W / (a[1] - a[0]); ey = W / (b[1] - b[0]); ez = (H - B) / (span(2)[1] - B); }
  const fit = (p) => { p[0] *= ex; p[1] *= ey; if (p[2] > B) p[2] = B + (p[2] - B) * ez; }; for (const n of N) fit(n.p); for (const l of leaf) fit(l); for (const l of spray) fit(l); for (const c of clumps) { fit(c); c[4] *= c[3] * ez; c[3] *= (ex + ey) / 2; } // 뭉치: [x, y, z, 가로 반지름, 세로 반지름]
  // 볕: 해 쪽으로 가며 앞을 막는 잎을 센다
  const cs = 0.32 * k, key = (x, y, z) => (Math.round(x / cs) + 100) * 65536 + (Math.round(y / cs) + 100) * 256 + Math.round(z / cs) + 8, V = new Map(); for (const l of leaf) { const q = key(l[0], l[1], l[2]); V.set(q, (V.get(q) || 0) + 1); }
  const norm = leaf.length / Math.max(1, V.size); let lo = 1e9, hi = 0;
  for (const l of leaf) { let s = 0; for (let j = 1; j < 9; j++) s += (V.get(key(l[0] + SUN[0] * cs * j, l[1] + SUN[1] * cs * j, l[2] + SUN[2] * cs * j)) || 0) / (1 + j * 0.16); l[4] = s / norm; }
  const ord = leaf.map((l) => l[4]).sort((a, b) => a - b); lo = ord[Math.floor(ord.length * 0.12)]; hi = ord[Math.floor(ord.length * 0.93)] || 1;
  for (const l of leaf) l[4] = Math.max(0, Math.min(1, (l[4] - lo) / (hi - lo || 1) + (l[5] - 0.5) * 0.22)); // 0 볕, 1 그늘
    for (const l of spray) { let b = 0, D = 1e9; clumps.forEach((c, i) => { const d = (c[0] - l[0]) ** 2 + (c[1] - l[1]) ** 2 + 1.5 * (c[2] - l[2]) ** 2; if (d < D) { D = d; b = i; } }); l[8] = b; }
  return { sp, H, W, B, k, seg, leaf, clumps, spray };
}
if (typeof module !== 'undefined') module.exports = { SPECIES, makeTree, SUN };
