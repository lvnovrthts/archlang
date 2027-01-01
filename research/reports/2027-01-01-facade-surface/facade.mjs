// 입면 여덟 장(#187~#194) 공용 그림 도구. #169 의 mass.mjs(보이는 면만 폴리곤으로)를 입면에 맞게 다시 썼다.
// 더한 것: 구멍(창)이 물린 벽, 그늘(해에서 가린 자리를 가는 빗금으로), 유리·비치는 겹, 줄눈 선.
// 좌표 m. x 동쪽, y 북쪽, z 위. 남서쪽 위에서 보는 등각이라 보이는 면은 남쪽(-y, 화면 오른쪽), 서쪽(-x, 화면 왼쪽), 윗면이다.
// tone: mass(회색) zone(이 칸에서 바뀐 것, 파랑) glass(어두운 창: 역빗금) clear(투명: 테두리 선만, 뒤가 보임) veil(비치는 겹: 세로 살, 뒤가 보임)
const r2 = (x) => +x.toFixed(2);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export const sarea = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + (x * v - u * y) / 2; }, 0);
const ccw = (p) => (sarea(p) < 0 ? [...p].reverse() : p);
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const arc = (cx, cy, r, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
export const Z = (l) => l.map((s) => ({ ...s, tone: s.tone && !['mass', 'zone'].includes(s.tone) ? s.tone : 'zone' })); // 바뀐 것 칠하기(유리는 그대로)
export const M = (l) => l.map((s) => ({ ...s, tone: s.tone === 'zone' ? 'mass' : s.tone }));

// ---- 만들기. 덩어리 = { faces: [{ pts(밖에서 볼 때 반시계), tone? }], lines?, tone, smooth?, sep? }
// 각기둥: 윤곽 foot 을 z0~z1 로. o.top = 윗면 윤곽(같은 점 수), o.zTop = (x,y)=>z 면 기운 윗면
export function prism(foot, z0, z1, o = {}) {
  let f = foot, t = o.top ?? foot; if (sarea(foot) < 0) { f = [...foot].reverse(); t = [...t].reverse(); }
  const h = o.zTop ?? (() => z1), up = t.map(([x, y]) => [x, y, h(x, y)]), dn = f.map(([x, y]) => [x, y, z0]), n = f.length;
  return { ...o, top: undefined, faces: [{ pts: up, cap: 1 }, { pts: [...dn].reverse(), cap: 1 }, ...f.map((_, i) => ({ pts: [dn[i], dn[(i + 1) % n], up[(i + 1) % n], up[i]] }))] };
}
export const box = (x, y, w, d, z0, z1, o = {}) => prism(rect(x, y, x + w, y + d), z0, z1, o);
// 임의 다면체(볼록): 면의 방향을 무게중심으로 맞춘다
export function poly3(faces, o = {}) {
  const all = faces.flat(), c = [0, 1, 2].map((k) => all.reduce((a, p) => a + p[k], 0) / all.length);
  return { ...o, faces: faces.map((pts) => { const n = newell(pts), m = [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length - c[k]); return { pts: dot(n, m) < 0 ? [...pts].reverse() : pts }; }) };
}
// 옆으로 뽑기: 3D 점으로 된 단면을 벡터 v 만큼(볼록일 때). 박공, 처마, 비스듬한 살
export const extrude = (prof, v, o = {}) => { const q = prof.map((p) => p.map((c, k) => c + v[k])); return poly3([prof, q, ...prof.map((p, i) => { const j = (i + 1) % prof.length; return [p, prof[j], q[j], q[i]]; })], o); };
// 구멍 난 벽면 하나. a→b 는 밖에서 볼 때 왼쪽 아래 → 오른쪽 아래(평면 점), 구멍은 (왼쪽에서 u, 절대 높이 z) 좌표.
// 구멍 = { u, z, w, h, depth, back } 또는 { poly: [[u,z]...], depth, back }. depth = 유리까지 물린 깊이, back = 유리 톤('glass' 기본, 'clear', 'mass', null 이면 뒤를 막지 않음(뚫림))
export function wall(a, b, z0, z1, holes = [], o = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), U = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], N = [U[1], -U[0]];
  const at = (u, z, d = 0) => [a[0] + U[0] * u - N[0] * d, a[1] + U[1] * u - N[1] * d, z];
  const outer = o.outer ?? [[0, z0], [L, z0], [L, z1], [0, z1]];
  const hs = holes.map((h) => ({ depth: 0.2, back: 'glass', ...h, p: ccw(h.poly ?? rect(h.u, h.z, h.u + h.w, h.z + h.h)) }));
  const faces = [{ pts: keyhole(ccw(outer), hs.map((h) => [...h.p].reverse())).map(([u, z]) => at(u, z)), rings: [ccw(outer), ...hs.map((h) => h.p)].map((r) => r.map(([u, z]) => at(u, z))), tone: o.tone }];
  for (const h of hs) {
    h.p.forEach((p, i) => { const q = h.p[(i + 1) % h.p.length]; faces.push({ pts: [at(...p), at(...q), at(...q, h.depth), at(...p, h.depth)], tone: h.tone, smooth: h.poly && h.p.length > 8 ? 'rev' : undefined }); });
    if (h.back) faces.push({ pts: h.p.map((p) => at(...p, h.depth)), tone: h.back });
  }
  return { ...o, outer: undefined, faces };
}
// 구멍 난 상자: 남쪽(S)·서쪽(W) 면에 구멍을 낸다. u 는 두 면 모두 밖에서 볼 때 왼쪽 끝부터다(서쪽 면은 북쪽 모서리부터).
export function openBox(x, y, w, d, z0, z1, { S = [], W = [], ...o } = {}) {
  const X = x + w, Y = y + d, A = wall([x, y], [X, y], z0, z1, S), C = wall([x, Y], [x, y], z0, z1, W);
  return { ...o, faces: [...A.faces, ...C.faces, { pts: [[x, y, z1], [X, y, z1], [X, Y, z1], [x, Y, z1]] }, { pts: [[X, y, z0], [X, Y, z0], [X, Y, z1], [X, y, z1]] }, { pts: [[X, Y, z0], [x, Y, z0], [x, Y, z1], [X, Y, z1]] }] };
}
// 고른 창: n 칸 × zs(창 아래 높이 목록)
export const grid = (n, u0, pitch, w, zs, h, o = {}) => zs.flatMap((z) => Array.from({ length: n }, (_, i) => ({ u: u0 + i * pitch, z, w, h, ...o })));
export const lines = (segs, role = 'opening') => ({ faces: [], lines: segs, lineRole: role }); // 줄눈처럼 두께 없는 선 [[p,q],...]

function newell(pts) { let x = 0, y = 0, z = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); } return [x, y, z]; }
export function keyhole(pts, holes) { let out = pts; for (const h of holes) { let best = [Infinity]; out.forEach((p, i) => h.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best[0]) best = [d, i, j]; })); const [, i, j] = best; out = [...out.slice(0, i + 1), ...h.slice(j), ...h.slice(0, j + 1), ...out.slice(i)]; } return out; }
const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

// ---- 보기
const C = Math.sqrt(3) / 2;
export const to2 = ([x, y, z]) => [(x - y) * C, (x + y) / 2 + z];
const CAM = [1, 1, -1];
export const SUN = [0.42, 0.72, -1]; // 해가 가는 쪽(왼쪽 앞 위에서). 1 m 내밀면 남쪽 면에 1.4 m 그늘
// 한 방향으로 본 맨 앞 면 찾기(격자로 추린다)
function caster(F, to, dir, cell = 1) {
  const G = new Map(), fs = F.map((f) => { const p = f.pts.map(to), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return { f, p, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], nd: dot(f.n, dir) }; }).filter((g) => Math.abs(g.nd) > 1e-6);
  const big = Math.max(...fs.map((g) => Math.max(g.bb[2] - g.bb[0], g.bb[3] - g.bb[1])), 1); cell = Math.max(cell, big / 120);
  for (const g of fs) for (let i = Math.floor(g.bb[0] / cell); i <= Math.floor(g.bb[2] / cell); i++) for (let j = Math.floor(g.bb[1] / cell); j <= Math.floor(g.bb[3] / cell); j++) { const k = i * 100003 + j; const l = G.get(k); if (l) l.push(g); else G.set(k, [g]); }
  // p 를 지나는 빛줄기가 만나는 면 가운데 가장 앞(가장 작은 t). 점 p + t dir
  return (p, max = Infinity, skip = null) => { const [u, w] = to(p); let best = null, bt = max; for (const g of G.get(Math.floor(u / cell) * 100003 + Math.floor(w / cell)) ?? []) { if (g.f === skip || u < g.bb[0] || u > g.bb[2] || w < g.bb[1] || w > g.bb[3]) continue; const t = (g.f.d - dot(g.f.n, p)) / g.nd; if (t < bt - 1e-5 && inPoly(g.p, u, w)) { bt = t; best = g.f; } } return best && { f: best, t: bt }; };
}
const from2 = (u, w) => [w + u / C / 2, w - u / C / 2, 0];

// 덩어리 목록 → 도판 도형. opt.sun = 해가 가는 쪽(세로 살이 많은 남쪽 면은 [-0.5, 0.72, -1] 로 오른쪽에서 비추면 살 그늘이 보인다. 대신 서쪽 면은 통째로 그늘). opt.hatch = 빗금 간격(m, 기본은 그림 폭/95), opt.shade=false 면 그늘 없음, opt.ground = 땅 윤곽(그늘이 떨어진다)
export function render(solids, { hatch, shade = true, ground = null, eps = 0.012, sun: SD = SUN } = {}) {
  const F = [], see = [], LN = [];
  solids.forEach((s, i) => {
    for (const f of s.faces) {
      const nn = newell(f.pts), l = Math.hypot(...nn); if (l < 1e-9) continue; const n = unit(nn), tone = f.tone ?? s.tone ?? 'mass';
      const g = { pts: f.pts, rings: f.rings, n, d: dot(n, f.pts[0]), tone, i };
      g.key = (s.smooth && !f.cap) || f.smooth ? `${s.group ?? i}|${tone}|${f.smooth ?? 's'}|${n[2] > 0.5 ? 'u' : n[2] < -0.5 ? 'd' : 'h'}` : `${s.sep ? i : ''}|${tone}|${n.map((v) => Math.round(v * 500) + 0)}|${Math.round(g.d * 100) + 0}`;
      (tone === 'clear' || tone === 'veil' ? see : F).push(g);
    }
    for (const q of s.lines ?? []) LN.push([q, s.lineRole ?? 'opening']);
  });
  if (ground) { const p = ccw(ground).map(([x, y]) => [x, y, 0]); F.push({ pts: p, n: [0, 0, 1], d: 0, key: 'G', tone: 'ground', i: -1 }); }
  const V = F.filter((f) => dot(f.n, CAM) < -1e-6), front = caster(V, to2, CAM), look = (u, w) => { const r = front(from2(u, w).map((v, k) => v - CAM[k] * 1e4)); return r?.f ?? null; };
  const regs = regions(V, look, eps), out = [];
  const pg = (p, role) => out.push({ kind: 'polygon', points: p.map(([x, y]) => [r2(x), r2(y)]), role }), pl = (p, role) => out.push({ kind: 'polyline', points: p.map(([x, y]) => [r2(x), r2(y)]), role });
  for (const r of regs) {
    const t = r.f.tone, role = t === 'zone' ? 'zone' : r.f.n[2] > 0.5 ? 'space' : 'mass';
    // 회색·파랑 면은 테두리가 있어 구멍을 다리로 잇지 않고 통째로 칠한 뒤 구멍 속 면을 위에 덮는다(넓은 면부터 그린다). 뒤가 빈 구멍만 다리로 잇는다
    const open = r.holes.filter((h) => { const [a, b] = h, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = look((a[0] + b[0]) / 2 + ((b[1] - a[1]) / L) * 0.02, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / L) * 0.02); return !f || f.tone === 'ground'; });
    const thru = role === 'mass' && open.length; // 뒤가 빈 구멍이 있는 회색 면은 선 없는 채움 + 테두리로
    if (t !== 'ground') pg(role === 'space' || thru ? (r.holes.length ? keyhole(r.pts, r.holes) : r.pts) : open.length ? keyhole(r.pts, open) : r.pts, thru ? 'space' : role);
    if (t === 'ground') continue;
    if (role === 'space' || thru) for (const ring of [r.pts, ...r.holes]) pl([...ring, ring[0]], 'beyond');
  }
  // 비치는 면의 테두리와 줄눈: 앞에 막힌 면이 없는 토막만
  const shown = (p) => { const r = front(p.map((v, k) => v - CAM[k] * 1e4), 1e4 - 0.02); return !r; };
  const seg3 = (a, b, role) => { const L = Math.hypot(...a.map((v, k) => v - b[k])), n = Math.max(2, Math.ceil(L / 0.15)); let st = null; for (let i = 0; i <= n; i++) { const at = (t) => a.map((v, k) => v + (b[k] - v) * t), ok = i < n && shown(at((i + 0.5) / n)); if (ok && st === null) st = i; if (!ok && st !== null) { pl([to2(at(st / n)), to2(at(i / n))], role); st = null; } } };
  const done = new Set(), edge = (a, b, role) => { const k = [a, b].map((p) => p.map((v) => Math.round(v * 100)).join(',')).sort().join('|'); if (!done.has(k)) { done.add(k); seg3(a, b, role); } };
  for (const f of see) for (const ring of f.rings ?? [f.pts]) ring.forEach((p, i) => edge(p, ring[(i + 1) % ring.length], 'opening'));
  for (const [[a, b], role] of LN) edge(a, b, role);
  // 빗금
  const P = V.flatMap((f) => f.pts.map(to2)), x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1]));
  const h = hatch ?? (x1 - x0) / 95, st = h / 3;
  const sun = unit(SD), e1 = unit(cross(sun, [0, 0, 1])), e2 = cross(sun, e1), lit = caster(F.filter((f) => f.tone !== 'ground'), (p) => [dot(p, e1), dot(p, e2)], sun);
  const dark = (f, u, w) => { if (dot(f.n, sun) > -1e-6) return true; const q = from2(u, w), t = (f.d - dot(f.n, q)) / dot(f.n, CAM), p = q.map((v, k) => v + CAM[k] * t); const r = lit(p.map((v, k) => v - sun[k] * 1e4), 1e4 - 0.03, f); return !!r; };
  const sweep = (test, dir, gap) => { // dir: '/' 또는 '\\' 또는 '|'
    const D = dir === '|' ? [0, 1] : dir === '/' ? [Math.SQRT1_2, Math.SQRT1_2] : [-Math.SQRT1_2, Math.SQRT1_2], Nn = [D[1], -D[0]], cs = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], a = cs.map((c) => c[0] * Nn[0] + c[1] * Nn[1]), b = cs.map((c) => c[0] * D[0] + c[1] * D[1]);
    for (let s = Math.ceil(Math.min(...a) / gap) * gap; s < Math.max(...a); s += gap) { let on = null; const at = (t) => [Nn[0] * s + D[0] * t, Nn[1] * s + D[1] * t], T0 = Math.min(...b), T1 = Math.max(...b) + st;
      const fine = (t, want) => { let lo = t - st, hi = t; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2, p = at(m); if (test(...p) === want) hi = m; else lo = m; } return hi; };
      for (let t = T0; t <= T1; t += st) { const p = at(t), ok = p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1 && test(...p); if (ok && on === null) on = fine(t, true); if (!ok && on !== null) { const e = fine(t, false); if (e - on > h * 0.5) pl([at(on), at(e)], 'note'); on = null; } } }
  };
  if (shade) sweep((u, w) => { const f = look(u, w); return !!f && dark(f, u, w); }, '/', h);
  if (V.some((f) => f.tone === 'glass')) sweep((u, w) => look(u, w)?.tone === 'glass', '\\', h * 0.8);
  const veils = see.filter((f) => f.tone === 'veil' && dot(f.n, CAM) < -1e-6);
  if (veils.length) { const vf = caster(veils, to2, CAM); sweep((u, w) => { const p = from2(u, w).map((v, k) => v - CAM[k] * 1e4), r = vf(p); return !!r && !front(p, r.t); }, '|', h * 1.1); }
  return out;
}

// 보이는 부분만 남긴다(#98 → #169 의 visible 과 같은 방법). 모든 변을 만나는 자리에서 자르고 좌우의 맨 앞 면이 다를 때만 남긴다
function regions(F, look, eps) {
  const segs = [], seen = new Set(), r4 = (x) => Math.round(x * 1e4) / 1e4;
  for (const f of F) for (const ring of f.rings ?? [f.pts]) { const q = ring.map(to2); for (let i = 0; i < q.length; i++) { let a = q[i].map(r4), b = q[(i + 1) % q.length].map(r4); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3) continue; if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) [a, b] = [b, a]; const k = `${a}|${b}`; if (!seen.has(k)) { seen.add(k); segs.push([a, b]); } } }
  segs.sort((p, q) => p[0][0] - q[0][0]);
  const cuts = segs.map(() => [0, 1]), bx = segs.map(([a, b]) => [a[0], Math.min(a[1], b[1]), b[0], Math.max(a[1], b[1])]);
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const A = bx[i], B = bx[j]; if (B[0] > A[2] + 1e-3) break; if (A[1] > B[3] + 1e-3 || B[1] > A[3] + 1e-3) continue;
    const [p, q] = segs[i], [r, s] = segs[j], d1 = [q[0] - p[0], q[1] - p[1]], d2 = [s[0] - r[0], s[1] - r[1]], L1 = Math.hypot(...d1), L2 = Math.hypot(...d2), x = d1[0] * d2[1] - d1[1] * d2[0];
    const put = (k, t, L) => { if (t * L > 1e-3 && (1 - t) * L > 1e-3) cuts[k].push(t); };
    if (Math.abs(x) < 1e-5 * L1 * L2) {
      if (Math.abs((r[0] - p[0]) * d1[1] - (r[1] - p[1]) * d1[0]) / L1 > 2e-3) continue;
      for (const c of [r, s]) put(i, ((c[0] - p[0]) * d1[0] + (c[1] - p[1]) * d1[1]) / L1 ** 2, L1);
      for (const c of [p, q]) put(j, ((c[0] - r[0]) * d2[0] + (c[1] - r[1]) * d2[1]) / L2 ** 2, L2);
      continue;
    }
    const t = ((r[0] - p[0]) * d2[1] - (r[1] - p[1]) * d2[0]) / x, u = ((r[0] - p[0]) * d1[1] - (r[1] - p[1]) * d1[0]) / x;
    if (t > -1e-3 / L1 && t < 1 + 1e-3 / L1 && u > -1e-3 / L2 && u < 1 + 1e-3 / L2) { put(i, t, L1); put(j, u, L2); }
  }
  const nodes = [], nk = new Map(), Q = 200, R = 0.005;
  const node = (p) => { const gx = Math.round(p[0] * Q), gy = Math.round(p[1] * Q); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const h = nk.get(`${gx + a},${gy + b}`); if (h !== undefined && Math.hypot(nodes[h][0] - p[0], nodes[h][1] - p[1]) < R) return h; } nodes.push(p); nk.set(`${gx},${gy}`, nodes.length - 1); return nodes.length - 1; };
  const E = new Map();
  segs.forEach(([a, b], i) => { const ts = [...new Set(cuts[i])].sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) { const P = [a[0] + (b[0] - a[0]) * ts[k], a[1] + (b[1] - a[1]) * ts[k]], Z = [a[0] + (b[0] - a[0]) * ts[k + 1], a[1] + (b[1] - a[1]) * ts[k + 1]], u = node(P), v = node(Z); if (u === v) continue; const key = u < v ? `${u},${v}` : `${v},${u}`; if (E.has(key)) continue;
      const L = Math.hypot(Z[0] - P[0], Z[1] - P[1]), m = [(P[0] + Z[0]) / 2, (P[1] + Z[1]) / 2], n = [-(Z[1] - P[1]) / L, (Z[0] - P[0]) / L], e = Math.min(eps, L / 4), l = look(m[0] + n[0] * e, m[1] + n[1] * e), r = look(m[0] - n[0] * e, m[1] - n[1] * e);
      E.set(key, (l?.key ?? '') === (r?.key ?? '') ? null : { u, v, l, r }); } });
  const kept = [...E.values()].filter(Boolean), H = new Map();
  const push = (k, v) => (H.has(k) ? H.get(k).push(v) : H.set(k, [v]));
  for (const e of kept) { push(e.u, { to: e.v, f: e.l }); push(e.v, { to: e.u, f: e.r }); }
  const ang = (a, b) => Math.atan2(nodes[b][1] - nodes[a][1], nodes[b][0] - nodes[a][0]);
  for (const [i, hs] of H) { hs.sort((p, q) => ang(i, p.to) - ang(i, q.to)); hs.forEach((h) => { h.at = i; }); }
  const used = new Set(), reg = [], holes = [];
  for (const hs of H.values()) for (const h0 of hs) { if (used.has(h0)) continue; const cyc = []; let h = h0;
    while (!used.has(h)) { used.add(h); cyc.push(h.at); const ring = H.get(h.to), k = ring.findIndex((g) => g.to === h.at); h = ring[(k - 1 + ring.length) % ring.length]; }
    const pts = tidy(cyc.map((i) => nodes[i])); if (pts.length < 3 || !h0.f) continue; const a = sarea(pts); (a > 0 ? reg : holes).push({ pts, a, f: h0.f, holes: [] }); }
  for (const h of holes) { const [a, b] = h.pts, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / L) * 0.004, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / L) * 0.004]; const host = reg.filter((r) => r.f.key === h.f.key && r.a > -h.a && inPoly(r.pts, ...q)).sort((x, y) => x.a - y.a)[0]; if (host) host.holes.push(h.pts); }
  return reg.sort((x, y) => y.a - x.a);
}
function tidy(p) { let q = p; for (let go = true; go;) { go = false; for (let i = 0; i < q.length && q.length > 2; i++) { const a = q[(i + q.length - 1) % q.length], b = q[i], c = q[(i + 1) % q.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 1e-6 || Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l < 2e-3) { q = q.filter((_, k) => k !== i); go = true; break; } } } return q; }

// 여러 칸 등각 도판. steps = [[칸 제목, 덩어리 목록, 옵션?], ...]. 모든 칸이 같은 축척이고 같은 자리에 선다.
export function stepFigure(id, caption, steps, opt = {}) {
  const pre = steps.map(([, s]) => s.flatMap((q) => [...q.faces.flatMap((f) => f.pts), ...(q.lines ?? []).flat()]).map(to2)), all = [...pre.flat(), ...(opt.ground ?? []).map(([x, y]) => to2([x, y, 0]))];
  const x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1])), m = 0.03 * Math.max(x1 - x0, y1 - y0), W = x1 - x0;
  const fit = (l) => { const E = new Map(), out = [], K = (p) => p.join(','); for (const q of l) { if (q.kind !== 'polyline' || q.points.length !== 2) { out.push(q); continue; } const e = E.get(`${q.role}|${K(q.points[0])}`); if (e) { E.delete(`${q.role}|${K(q.points[0])}`); e.points.push(q.points[1]); E.set(`${q.role}|${K(q.points[1])}`, e); } else { const n = { ...q, points: [...q.points] }; out.push(n); E.set(`${q.role}|${K(n.points[1])}`, n); } } return out; }; // 끝이 이어지는 선은 한 줄로(파일을 줄인다)
  const panels = steps.map(([title, s, o]) => ({ title, width: r2(W + 2 * m), height: r2(y1 - y0 + 2 * m), shapes: fit(render(s, { hatch: W / (steps.length > 2 ? 44 : 90), ...opt, ...o }).map((q) => ({ ...q, points: q.points.map(([x, y]) => [r2(x - x0 + m), r2(y - y0 + m)]) }))) }));
  return { id, view: 'axon', units: 'm', wide: true, flow: true, caption, panels };
}
