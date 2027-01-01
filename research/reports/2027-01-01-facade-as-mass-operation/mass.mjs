// #183: #171 의 mass.mjs 를 그대로 복사했다. 고치지 않았다.
// #171: #168 의 mass.mjs 를 그대로 복사했다(#98 원본 + faces·xprism·smooth·open·lathe). 고치지 않았다.
// #168: #166 의 mass.mjs(#98 원본 + 임의 다면체 faces, 옆으로 뽑은 각기둥 xprism)를 복사하고,
// #165 의 smooth(굽은 옆면을 한 면으로 읽음)와 open(두께 없는 막: 면마다 앞뒤 두 장을 넣어 보는 쪽만 남김)을 더했다.
// #98 매스 계산 도구. 덩어리(solid)를 면으로 펼쳐 보이는 부분만 폴리곤으로 얻고(투영), 0.5 m 격자로 층마다 바닥을 잰다(래스터).
// 엔진 코드가 아니라 표와 그림을 재현하는 최소 계산이다.
export const FH = 3.6; // 층 높이 m
export const STEP = 0.5; // 래스터 간격 m
const r4 = (x) => Math.round(x * 1e4) / 1e4;

// ---- 덩어리 ----
// 각기둥: foot 윤곽, 층 [a, b). o.top = 윗면에서의 윤곽(같은 점 수), o.plane = [a, b, c] 이면 윗면 z = a x + b y + c
export const prism = (foot, f0, f1, o = {}) => ({ foot: ccw(foot), z0: f0 * FH, z1: f1 * FH, ...o, ...(o.top ? { top: sarea(foot) < 0 ? [...o.top].reverse() : o.top } : {}) });
export const box = (x, y, w, d, f0, f1, o = {}) => prism([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], f0, f1, o);
export const sarea = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + (x * v - u * y) / 2; }, 0);
const ccw = (p) => (sarea(p) < 0 ? [...p].reverse() : p);
export const rot = (p, deg, [cx, cy]) => { const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return p.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };
export const scale = (p, k, [cx, cy]) => p.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
// 두께 d 의 꺾인 띠. 중심선 점 목록을 받아 마이터로 잇는다
export function band(path, d) {
  const n = path.length, L = [], R = [];
  const nrm = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  for (let i = 0; i < n; i++) {
    const a = i ? nrm(path[i - 1], path[i]) : nrm(path[0], path[1]), b = i < n - 1 ? nrm(path[i], path[i + 1]) : a;
    const m = [a[0] + b[0], a[1] + b[1]], k = d / 2 / ((m[0] * a[0] + m[1] * a[1]) / 1) ;
    L.push([path[i][0] + m[0] * k, path[i][1] + m[1] * k]); R.push([path[i][0] - m[0] * k, path[i][1] - m[1] * k]);
  }
  return ccw([...L, ...R.reverse()]);
}

const topZ = (s, x, y) => (s.plane ? s.plane[0] * x + s.plane[1] * y + s.plane[2] : s.z1);
// 돌림체: 고리 목록 [[cx, cy, r, z], ...] 을 n 각형으로 잇는다. 옆면은 smooth(한 면), 위아래 뚜껑만 따로 읽는다
export const lathe = (rings, n = 24, o = {}) => {
  const R = rings.map(([cx, cy, r, z]) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n), z]));
  const sides = [];
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; sides.push([R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]]); }
  return { faces: [R[0], R.at(-1), ...sides], caps: [0, 1], smooth: true, ...o };
};
// 평면 단면 profile(3D 점)을 벡터 v 만큼 밀어 낸 각기둥. 박공집, 비스듬한 관에 쓴다
export const xprism = (profile, v, o = {}) => { const q = profile.map(([x, y, z]) => [x + v[0], y + v[1], z + v[2]]); return { faces: [profile, q, ...profile.map((p, i) => { const j = (i + 1) % profile.length; return [p, profile[j], q[j], q[i]]; })], ...o }; };
function facesOf(s, id) {
  if (s.faces) {
    const all = s.faces.flat(), ct = [0, 1, 2].map((k) => all.reduce((a, p) => a + p[k], 0) / all.length), tone = s.tone ?? 'mass';
    const list = s.open ? s.faces.flatMap((p) => [p, [...p].reverse()]) : s.faces;
    return list.map((pts, idx) => {
      let nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); }
      const fc = [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length);
      if (!s.open && nx * (fc[0] - ct[0]) + ny * (fc[1] - ct[1]) + nz * (fc[2] - ct[2]) < 0) { pts = [...pts].reverse(); nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1, f = { pts, id, tone, n: [nx / l, ny / l, nz / l] }; f.d = f.n[0] * pts[0][0] + f.n[1] * pts[0][1] + f.n[2] * pts[0][2];
      f.key = s.smooth && !(s.caps ?? []).includes(idx) ? `${id}|${tone}|side` : `${s.sep ? id : ''}|${tone}|${f.n.map((v) => Math.round(v * 500) + 0).join(',')}|${Math.round(f.d * 50) + 0}`;
      return f;
    });
  }
  const n = s.foot.length, T = s.top ?? s.foot, out = [], tone = s.tone ?? 'mass';
  const up = T.map(([x, y]) => [x, y, topZ(s, x, y)]), dn = s.foot.map(([x, y]) => [x, y, s.z0]);
  out.push({ pts: up, id, tone });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.push({ pts: [dn[i], dn[j], up[j], up[i]], id, tone }); }
  return out.map((f) => {
    const [a, b, c] = f.pts; // 뉴얼 법선
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < f.pts.length; i++) { const p = f.pts[i], q = f.pts[(i + 1) % f.pts.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); }
    const l = Math.hypot(nx, ny, nz) || 1; f.n = [nx / l, ny / l, nz / l]; f.d = f.n[0] * a[0] + f.n[1] * a[1] + f.n[2] * a[2];
    f.key = s.smooth && f !== out[0] ? `${id}|${tone}|side` : `${s.sep ? id : ''}|${tone}|${f.n.map((v) => Math.round(v * 500) + 0).join(',')}|${Math.round(f.d * 50) + 0}`;
    return f;
  });
}

// ---- 투영: 보는 쪽 ----
const C = Math.sqrt(3) / 2;
export const AXON = { to: ([x, y, z]) => [(x - y) * C, (x + y) / 2 + z], from: (u, w) => [w + u / C / 2, w - u / C / 2, 0], dir: [1, 1, -1] }; // 남서쪽 위에서 본 등각
export const TOP = { to: ([x, y]) => [x, y], from: (u, w) => [u, w, 0], dir: [0, 0, -1] };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const inPoly = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [u, v] = p[j]; if ((b > y) !== (v > y) && x < ((u - a) * (y - b)) / (v - b) + a) c = !c; } return c; };

// 보이는 부분만 남긴다. 면의 모든 변을 서로 만나는 자리에서 자르고, 조각의 왼쪽과 오른쪽에서 맨 앞 면이 다를 때만 선으로 남긴다.
export function visible(solids, view, { ground = null } = {}) {
  const F = solids.flatMap((s, i) => facesOf(s, i)).filter((f) => dot(f.n, view.dir) < -1e-6);
  if (ground) F.push({ pts: ground.map(([x, y]) => [x, y, 0]), n: [0, 0, 1], d: 0, key: 'G', tone: 'ground' });
  for (const f of F) { f.p = f.pts.map(view.to); f.bb = [Math.min(...f.p.map((q) => q[0])), Math.min(...f.p.map((q) => q[1])), Math.max(...f.p.map((q) => q[0])), Math.max(...f.p.map((q) => q[1]))]; f.nd = dot(f.n, view.dir); }
  const front = (u, w) => { let best = null, ba = Infinity; const p0 = view.from(u, w); for (const f of F) { if (u < f.bb[0] || u > f.bb[2] || w < f.bb[1] || w > f.bb[3] || !inPoly(f.p, [u, w])) continue; const a = (f.d - dot(f.n, p0)) / f.nd; if (a < ba - 1e-6) { ba = a; best = f; } } return best; };
  const segs = [], seen = new Set();
  for (const f of F) for (let i = 0; i < f.p.length; i++) { let a = f.p[i].map(r4), b = f.p[(i + 1) % f.p.length].map(r4); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3) continue; if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) [a, b] = [b, a]; const k = `${a}|${b}`; if (!seen.has(k)) { seen.add(k); segs.push([a, b]); } }
  const cuts = segs.map(() => [0, 1]);
  const bx = segs.map(([a, b]) => [a[0], Math.min(a[1], b[1]), b[0], Math.max(a[1], b[1])]);
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const A = bx[i], B = bx[j]; if (A[0] > B[2] + 1e-3 || B[0] > A[2] + 1e-3 || A[1] > B[3] + 1e-3 || B[1] > A[3] + 1e-3) continue;
    const [p, q] = segs[i], [r, s] = segs[j], d1 = [q[0] - p[0], q[1] - p[1]], d2 = [s[0] - r[0], s[1] - r[1]], L1 = Math.hypot(...d1), L2 = Math.hypot(...d2), x = d1[0] * d2[1] - d1[1] * d2[0];
    const put = (k, t, L) => { if (t * L > 1e-3 && (1 - t) * L > 1e-3) cuts[k].push(t); };
    if (Math.abs(x) < 1e-5 * L1 * L2) { // 나란함: 겹친 선이면 끝점에서 자른다
      if (Math.abs((r[0] - p[0]) * d1[1] - (r[1] - p[1]) * d1[0]) / L1 > 2e-3) continue;
      for (const c of [r, s]) put(i, ((c[0] - p[0]) * d1[0] + (c[1] - p[1]) * d1[1]) / L1 ** 2, L1);
      for (const c of [p, q]) put(j, ((c[0] - r[0]) * d2[0] + (c[1] - r[1]) * d2[1]) / L2 ** 2, L2);
      continue;
    }
    const t = ((r[0] - p[0]) * d2[1] - (r[1] - p[1]) * d2[0]) / x, u = ((r[0] - p[0]) * d1[1] - (r[1] - p[1]) * d1[0]) / x;
    if (t > -1e-3 / L1 && t < 1 + 1e-3 / L1 && u > -1e-3 / L2 && u < 1 + 1e-3 / L2) { put(i, t, L1); put(j, u, L2); }
  }
  const nodes = [], nk = new Map();
  const node = (p) => { const gx = Math.round(p[0] * 100), gy = Math.round(p[1] * 100); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const h = nk.get(`${gx + a},${gy + b}`); if (h !== undefined && Math.hypot(nodes[h][0] - p[0], nodes[h][1] - p[1]) < 0.012) return h; } nodes.push(p); nk.set(`${gx},${gy}`, nodes.length - 1); return nodes.length - 1; };
  const E = new Map(), eps = 0.03;
  segs.forEach(([a, b], i) => {
    const ts = [...new Set(cuts[i])].sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) {
      const P = [a[0] + (b[0] - a[0]) * ts[k], a[1] + (b[1] - a[1]) * ts[k]], Q = [a[0] + (b[0] - a[0]) * ts[k + 1], a[1] + (b[1] - a[1]) * ts[k + 1]];
      const u = node(P), v = node(Q); if (u === v) continue; const key = u < v ? `${u},${v}` : `${v},${u}`; if (E.has(key)) continue;
      const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), m = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2], n = [-(Q[1] - P[1]) / L, (Q[0] - P[0]) / L], e = Math.min(eps, L / 4);
      const l = front(m[0] + n[0] * e, m[1] + n[1] * e), r = front(m[0] - n[0] * e, m[1] - n[1] * e);
      E.set(key, (l?.key ?? '') === (r?.key ?? '') ? null : { u, v, l, r });
    }
  });
  const kept = [...E.values()].filter(Boolean), H = new Map(nodes.map((_, i) => [i, []]));
  for (const e of kept) { H.get(e.u).push({ to: e.v, f: e.l }); H.get(e.v).push({ to: e.u, f: e.r }); }
  const ang = (a, b) => Math.atan2(nodes[b][1] - nodes[a][1], nodes[b][0] - nodes[a][0]);
  for (const [i, hs] of H) { hs.sort((p, q) => ang(i, p.to) - ang(i, q.to)); hs.forEach((h) => { h.at = i; }); }
  const used = new Set(), regions = [], holes = [];
  for (const hs of H.values()) for (const h0 of hs) {
    if (used.has(h0)) continue; const cyc = []; let h = h0;
    while (!used.has(h)) { used.add(h); cyc.push(h.at); const ring = H.get(h.to), k = ring.findIndex((g) => g.to === h.at); h = ring[(k - 1 + ring.length) % ring.length]; }
    const pts = tidy(cyc.map((i) => nodes[i])); if (pts.length < 3) continue; const a = sarea(pts);
    if (!h0.f) { if (a > 0.02) regions.push({ pts, a, f: null, holes: [] }); continue; }
    (a > 0 ? regions : holes).push({ pts, a, f: h0.f, holes: [] });
  }
  for (const h of holes) { const host = regions.filter((r) => r.f && r.f.key === h.f.key && r.a > -h.a && inPoly(r.pts, inner(h.pts, 1))).sort((x, y) => x.a - y.a)[0]; if (host) host.holes.push(h.pts); }
  return regions.filter((r) => r.f).sort((x, y) => y.a - x.a);
}
const inner = (p) => { const [a, b] = p, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / L) * 0.02, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / L) * 0.02]; };
function tidy(p) { let q = p; for (let go = true; go;) { go = false; for (let i = 0; i < q.length && q.length > 2; i++) { const a = q[(i + q.length - 1) % q.length], b = q[i], c = q[(i + 1) % q.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 1e-6 || (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l < 4e-3)) { q = q.filter((_, k) => k !== i); go = true; break; } } } return q; }
// 구멍을 바깥 둘레에 다리로 잇는다(선 없는 채움에만 쓴다)
export function keyhole(pts, holes) { let out = pts; for (const h of holes) { let best = [Infinity]; out.forEach((p, i) => h.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best[0]) best = [d, i, j]; })); const [, i, j] = best; out = [...out.slice(0, i + 1), ...h.slice(j), ...h.slice(0, j + 1), ...out.slice(i)]; } return out; }

// ---- 래스터: 층마다 바닥 ----
const at = (s, z) => { if (!s.top) return s.foot; const t = (z - s.z0) / (s.z1 - s.z0); return s.foot.map(([x, y], i) => [x + (s.top[i][0] - x) * t, y + (s.top[i][1] - y) * t]); };
// 한 층의 바닥은 그 층 높이가 통째로 덩어리 안에 들 때만 센다(비스듬한 지붕 아래의 낮은 자리는 바닥이 아니다)
export function raster(solids) {
  const real = solids.filter((s) => !s.prop), all = real.flatMap((s) => [...s.foot, ...(s.top ?? [])]);
  const x0 = Math.floor(Math.min(...all.map((p) => p[0]))) - 1, y0 = Math.floor(Math.min(...all.map((p) => p[1]))) - 1;
  const W = Math.ceil((Math.max(...all.map((p) => p[0])) + 1 - x0) / STEP), H = Math.ceil((Math.max(...all.map((p) => p[1])) + 1 - y0) / STEP);
  const top = Math.max(...real.flatMap((s) => (s.top ?? s.foot).map(([x, y]) => topZ(s, x, y)))), n = Math.round(top / FH + 0.49), L = [];
  for (let k = 0; k < n; k++) {
    const g = new Uint8Array(W * H), z = k * FH;
    for (const s of real) { if (s.z0 > z + 0.01 || (!s.plane && s.z1 < z + FH - 0.01)) continue; const p = at(s, z + FH / 2), a = Math.min(...p.map((q) => q[0])), b = Math.max(...p.map((q) => q[0])), c = Math.min(...p.map((q) => q[1])), d = Math.max(...p.map((q) => q[1]));
      for (let j = Math.max(0, Math.floor((c - y0) / STEP)); j < H && y0 + j * STEP < d; j++) for (let i = Math.max(0, Math.floor((a - x0) / STEP)); i < W && x0 + i * STEP < b; i++) { const x = x0 + (i + 0.5) * STEP, y = y0 + (j + 0.5) * STEP; if (!g[j * W + i] && (!s.plane || topZ(s, x, y) >= z + FH - 0.01) && inPoly(p, [x, y])) g[j * W + i] = 1; } }
    L.push(g);
  }
  while (L.length && !L.at(-1).some(Boolean)) L.pop();
  return { W, H, x0, y0, L };
}
export const count = (g) => g.reduce((s, v) => s + v, 0);
export const gfa = (R) => R.L.reduce((s, g) => s + count(g), 0) * STEP * STEP;
