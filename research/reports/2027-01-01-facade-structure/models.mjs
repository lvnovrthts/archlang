// #194 아홉 곳 단계 그림(F1~F9). 좌표 m. 자료의 치수는 그대로, 나머지는 어림(캡션에 적음).
import { box, prism, wall, poly3, extrude, lines, rect, Z, stepFigure } from './facade.mjs';
const rnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
export const pane = (a, b, zs, n = 1, tone = 'clear') => ({ faces: zs.slice(1).flatMap((z, k) => Array.from({ length: n }, (_, i) => { const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], P = p(i / n), Q = p((i + 1) / n); return { pts: [[...P, zs[k]], [...Q, zs[k]], [...Q, z], [...P, z]], tone }; })) });
// 두 점을 잇는 네모 부재(폭 w, 높이 h). 빗재·팔·받침
export const strut = (p, q, w, h = w, o = {}) => { const v = q.map((c, k) => c - p[k]), L = Math.hypot(...v), t = v.map((c) => c / L), up = Math.abs(t[2]) > 0.95 ? [0, 1, 0] : [0, 0, 1], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s0 = cr(t, up), l = Math.hypot(...s0), s = s0.map((c) => c / l), r = cr(s, t), at = (a, b) => p.map((c, k) => c + (s[k] * a * w) / 2 + (r[k] * b * h) / 2); return extrude([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], v, { sep: true, ...o }); };
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
const F = [], add = (...a) => F.push(stepFigure(...a));

// ── F1 케레즈, 로이첸바흐 학교: 유리 1층(물림) + 트러스 세 층 + 물린 층 + 트러스 체육관
{
  const X = 45.1, Y = 29, z1 = 4.6, fh = 3.7, z2 = z1 + 3 * fh, z3 = z2 + 4, zt = z3 + 8, b = 7.4, in_ = 7, m = 5.5, t = 0.45;
  const pl = (z, i = 0) => box(i, i, X - 2 * i, Y - 2 * i, z - 0.4, z, { sep: true });
  const truss = (za, zb, up) => { const o = []; for (const [len, at] of [[X, (u, z) => [u, 0.22, z]], [Y, (u, z) => [0.22, u, z]]]) { const n = Math.round(len / b), p = len / n; for (let i = 0; i < n; i++) o.push(strut(at(i * p + (i ? 0 : 0.2), (i + up) % 2 ? zb - 0.2 : za + 0.05), at((i + 1) * p - (i === n - 1 ? 0.2 : 0), (i + up) % 2 ? za + 0.05 : zb - 0.2), 0.42, 0.42)); } o.push(box(0, 0, t, t, za, zb - 0.4), box(X - t, 0, t, t, za, zb - 0.4), box(0, Y - t, t, t, za, zb - 0.4)); return o; };
  const gl = (i, za, zb, n = 6, o = 0.75) => [pane([i + o, i + o], [X - i - o, i + o], [za, zb], n), pane([i + o, Y - i - o], [i + o, i + o], [za, zb], Math.round(n * 0.7))];
  const legs = [[8, 3], [22.5, 3], [37, 3], [8, 22], [22.5, 22], [37, 22]].flatMap(([x, y]) => [[-1.9, 0.9], [1.9, 0.9], [0, -1.2]].map(([a, c]) => strut([x, y, 0], [x + a, y + c, z1 - 0.4], 0.42)));
  const cls = [pl(z1), pl(z1 + fh), pl(z1 + 2 * fh), pl(z2)], gym = [pl(z3), pl(zt)];
  const T1 = [0, 1, 2].flatMap((k) => truss(z1 + k * fh, z1 + (k + 1) * fh, k % 2)), T2 = truss(z3, zt, 0);
  const cores = [z1, z1 + fh, z1 + 2 * fh].map((z) => box(3, 3, X - 6, Y - 6, z, z + fh - 0.4, { sep: true })).concat(box(3, 3, X - 6, Y - 6, z3, zt - 0.4));
  const cols5 = [[m, m], [22, m], [X - m, m], [m, 22]].map(([x, y]) => box(x, y, 0.5, 0.5, z2, z3 - 0.4));
  add('F1', '크리스티안 케레즈, 로이첸바흐 학교(취리히). (a) 교실·모이는 층·체육관을 한 덩어리로 쌓는다. (b) 층마다 바닥판만 남기고, 맨 아래와 그 위 한 층은 안으로 물린다. (c) 바깥 둘레의 철골 트러스가 교실 세 층과 체육관을 통째로 틀로 만든다. (d) 유리를 트러스 뒤에 세운다. 벽은 없고 빗재가 얼굴이다. 교실 세 층, 맨 위 체육관, 놀이터 위로 10 m 넘게 내민 것 [C1], 윤곽 45.1 × 29 m, 다리 셋이 모인 받침 여섯, 안팎으로 번갈아 놓인 트러스는 자료에 있다 [C34]. 층 높이, 빗재의 칸 수와 방향, 받침의 자리는 어림이다. 그림에는 바깥 트러스만 그렸고, 뒤의 받침 셋과 물린 층의 유리는 내민 바닥에 가린다 [C41, C43].', [
    ['쌓은 덩어리', [box(0, 0, X, Y, 0, zt)]],
    ['바닥판만 남기고 물리기', Z([box(in_, in_, X - 2 * in_, Y - 2 * in_, 0, z1 - 0.4), ...cores, ...cls, box(m, m, X - 2 * m, Y - 2 * m, z2, z3 - 0.4), ...gym])],
    ['둘레를 트러스로', [...cls, ...gym, ...legs, ...cols5, ...Z([...T1, ...T2])]],
    ['유리 끼우기, 결과', [...cls, ...gym, ...legs, ...cols5, ...T1, ...T2, ...gl(in_, 0, z1 - 0.4, 6), ...[0, 1, 2].flatMap((k) => gl(0, z1 + k * fh, z1 + (k + 1) * fh - 0.4)), ...gl(m, z2, z3 - 0.4), ...gl(0, z3, zt - 0.4)]]], { hatch: 1.5 });
}
// ── F2 이토 도요, 토즈 오모테산도: 나무 실루엣을 펼친 벽에 겹쳐 그리고 사이를 뚫는다
const ar = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + (x * v - u * y) / 2; }, 0);
const clip = ([p, q], len, H) => { if (p[0] <= 0 || p[0] >= len || p[1] >= H) return null; let t = 1; if (q[1] > H) t = Math.min(t, (H - p[1]) / (q[1] - p[1])); if (q[0] > len) t = Math.min(t, (len - p[0]) / (q[0] - p[0])); if (q[0] < 0) t = Math.min(t, p[0] / (p[0] - q[0])); return [p, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]]; };
export const treeWall = (len, H, trees, seed) => {
  const r = rnd(seed), S = [], half = (z) => 0.36 - 0.24 * Math.min(1, z / H);
  const grow = (u, z, a, L, d) => { const u2 = u + Math.sin(a) * L, z2 = z + Math.cos(a) * L; S.push([[u, z], [u2, z2]]); if (z2 < H && u2 > 0 && u2 < len) { const s = 0.27 + r() * 0.16, l = Math.max(2.4, L * (0.84 + r() * 0.12)); if (d > 0) { grow(u2, z2, a * 0.75 - s, l, d - 1); grow(u2, z2, a * 0.75 + s * (0.8 + r() * 0.4), l, d - 1); } else grow(u2, z2, a * 0.8 + (r() - 0.5) * 0.3, l, 0); } };
  trees.forEach((u, i) => { grow(u, 0, (r() - 0.5) * 0.12, 5 + r() * 1.6, 3); });
  // 가지 선과 테두리가 만드는 칸을 따라 돌며 찾고, 선 굵기 반만큼 안으로 줄여 구멍으로 쓴다
  const segs = [...S.map((q) => clip(q, len, H)).filter(Boolean), [[0, 0], [len, 0]], [[len, 0], [len, H]], [[len, H], [0, H]], [[0, H], [0, 0]]], ts = segs.map(() => [0, 1]);
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) { const [p, q] = segs[i], [a, b] = segs[j], d = [q[0] - p[0], q[1] - p[1]], e = [b[0] - a[0], b[1] - a[1]], x = d[0] * e[1] - d[1] * e[0]; if (Math.abs(x) < 1e-9) continue; const t = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / x, u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / x; if (t > -1e-6 && t < 1 + 1e-6 && u > -1e-6 && u < 1 + 1e-6) { ts[i].push(t); ts[j].push(u); } }
  const V = [], G = [], id = (p) => { let k = V.findIndex((v) => Math.hypot(v[0] - p[0], v[1] - p[1]) < 0.12); if (k < 0) { k = V.length; V.push(p); G.push(new Set()); } return k; };
  segs.forEach(([p, q], i) => { const l = ts[i].sort((a, b) => a - b).map((t) => id([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])); l.slice(1).forEach((v, k) => { if (v !== l[k]) { G[v].add(l[k]); G[l[k]].add(v); } }); });
  for (let go = true; go;) { go = false; G.forEach((g, i) => { if (g.size === 1) { const [o] = g; g.clear(); G[o].delete(i); go = true; } }); }
  const ang = (i, j) => Math.atan2(V[j][1] - V[i][1], V[j][0] - V[i][0]), nb = G.map((g, i) => [...g].sort((x, y) => ang(i, x) - ang(i, y))), used = new Set(), cells = [];
  nb.forEach((l, i) => l.forEach((j) => { let a = i, b = j; const c = []; while (!used.has(`${a},${b}`)) { used.add(`${a},${b}`); c.push(V[a]); const n = nb[b], k = n.indexOf(a); [a, b] = [b, n[(k - 1 + n.length) % n.length]]; } if (c.length > 2 && ar(c) > 0.5) cells.push(c); }));
  const edgeAt = (a, b) => (Math.abs(a[1]) < 0.13 && Math.abs(b[1]) < 0.13) || (Math.abs(a[1] - H) < 0.13 && Math.abs(b[1] - H) < 0.13) ? 0.12 : half((a[1] + b[1]) / 2);
  const inset = (c) => { let E = c.map((a, i) => [a, c[(i + 1) % c.length]]).map(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], h = edgeAt(a, b); return { p: [a[0] + n[0] * h, a[1] + n[1] * h], d: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; });
    for (let it = 0; it < 12 && E.length > 2; it++) { const Q = E.map((e, i) => { const f = E[(i + E.length - 1) % E.length], x = f.d[0] * e.d[1] - f.d[1] * e.d[0]; if (Math.abs(x) < 0.05) return e.p; const t = ((e.p[0] - f.p[0]) * e.d[1] - (e.p[1] - f.p[1]) * e.d[0]) / x; return [f.p[0] + f.d[0] * t, f.p[1] + f.d[1] * t]; }); const bad = E.findIndex((e, i) => { const q = Q[(i + 1) % Q.length]; return (q[0] - Q[i][0]) * e.d[0] + (q[1] - Q[i][1]) * e.d[1] < 0.02; }); if (bad < 0) return Q; E = E.filter((_, i) => i !== bad); } return null; };
  const inP = (P, [x, y]) => { let o = false; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) o = !o; }); return o; };
  return { S: S.map((q) => clip(q, len, H)).filter(Boolean), holes: cells.map((c) => { const q = inset(c); return q && ar(q) > 0.25 && q.every((v) => inP(c, v)) ? q : null; }).filter(Boolean) };
};
{
  const X = 21, Y = 11, H = 27, fl = 7, A = treeWall(X, H, [2.8, 8.2, 13.2, 18.4], 23), B = treeWall(Y, H, [2.6, 8.2], 41);
  const ln = lines([...A.S.map(([p, q]) => [[p[0], 0, p[1]], [q[0], 0, q[1]]]), ...B.S.map(([p, q]) => [[0, Y - p[0], p[1]], [0, Y - q[0], q[1]]])], 'accent');
  const shell = (d, tone) => ({ tone, faces: [...wall([0, 0], [X, 0], 0, H, A.holes.map((poly) => ({ poly, depth: d }))).faces, ...wall([0, Y], [0, 0], 0, H, B.holes.map((poly) => ({ poly, depth: d }))).faces, { pts: [[0, 0, H], [X, 0, H], [X, Y, H], [0, Y, H]] }, { pts: [[X, 0, 0], [X, Y, 0], [X, Y, H], [X, 0, H]] }, { pts: [[X, Y, 0], [0, Y, 0], [0, Y, H], [X, Y, H]] }] });
  add('F2', '이토 도요, 토즈 오모테산도(도쿄). (a) 거리에 좁은 면을 내민 7층 덩어리. (b) 둘레 벽을 한 장으로 펼친다고 보고 느티나무의 줄기와 가지를 겹쳐 그린다. (c) 선에 굵기를 주어 두께 0.3 m 콘크리트로 남기고 사이를 뚫는다. 줄기는 굵고 위로 갈수록 가늘고 잘다. (d) 틀 없는 유리를 구멍에 바로 끼운다. 유리가 벽과 거의 같은 면이라 가지가 뜬 그림처럼 보인다. 7층, 나무 아홉 그루, 두께 0.3 m, 틀 없는 유리는 자료에 있다 [C4]. 가지의 갈래는 우리가 규칙으로 만든 것이라 실제 무늬와 다르고, 폭 11 m·길이 21 m·높이 27 m 는 어림이다. 실제 평면은 ㄴ자이고 여기서는 보이는 두 면(여섯 그루)만 그렸다 [C43].', [
    ['덩어리', [box(0, 0, X, Y, 0, H)]], ['벽에 나무 그리기', [box(0, 0, X, Y, 0, H), ln]], ['가지만 남기고 뚫기', [shell(0.3, 'zone')]], ['유리를 겉에 맞추기, 결과', [shell(0.06)]]], { hatch: 0.85 });
}
// ── F3 로저스(피아노와), 퐁피두: 12.8 m 칸 네 개 토막
{
  const n = 4, p = 12.8, X = n * p, Y = 17, fh = 7, nf = 5, H = nf * fh, gy = 0, cy = -1.7, oy = -7.6;
  const zs = range(nf + 1, (k) => k * fh), slab = zs.slice(1).map((z) => box(0, gy, X, Y, z - 1.0, z, { sep: true })), colX = range(n + 1, (i) => i * p);
  const cols = colX.map((x) => prism(range(10, (i) => [x + 0.5 * Math.cos((i * Math.PI) / 5), cy + 0.5 * Math.sin((i * Math.PI) / 5)]), 0, H + 0.6, { smooth: true }));
  const trE = zs.slice(1).flatMap((z) => [box(-0.35, gy, 0.35, Y, z - 0.5, z - 0.02, { sep: true }), box(-0.35, gy, 0.35, Y, z - 2.7, z - 2.3, { sep: true }), ...range(4, (i) => strut([-0.18, gy + 0.2 + i * 4.15, i % 2 ? z - 0.5 : z - 2.3], [-0.18, gy + 0.2 + (i + 1) * 4.15, i % 2 ? z - 2.3 : z - 0.5], 0.25))]);
  const ger = zs.slice(1).flatMap((z) => colX.map((x) => extrude([[x - 0.25, gy, z - 1.3], [x - 0.25, gy, z - 0.3], [x - 0.25, cy, z + 0.05], [x - 0.25, oy, z - 0.45], [x - 0.25, oy, z - 0.8], [x - 0.25, cy, z - 1.6]], [0.5, 0, 0], { sep: true })));
  const tie = colX.map((x) => box(x - 0.14, oy - 0.05, 0.28, 0.28, 0, H - 0.5)), tube = zs.slice(1).map((z) => box(0, oy - 0.1, X, 0.35, z - 0.8, z - 0.45, { sep: true }));
  const xb = range(n).flatMap((i) => range(nf).flatMap((k) => { const z = k * fh, a = [i * p + 0.2, oy, z + (k ? -0.5 : 0.1)], b = [(i + 1) * p - 0.2, oy, z + fh - 0.8], c = [i * p + 0.2, oy, z + fh - 0.8], d = [(i + 1) * p - 0.2, oy, z + (k ? -0.5 : 0.1)]; return [[a, b], [c, d]]; }));
  const esc = [strut([4, oy - 1.9, fh * 1 + 1], [27, oy - 1.9, fh * 3 + 1], 2.6, 2.6), box(27, oy - 3.2, 9, 2.6, fh * 3 - 0.3, fh * 3 + 2.3, { sep: true }), strut([36, oy - 1.9, fh * 3 + 1], [X - 1, oy - 1.9, fh * 4 + 1.6], 2.6, 2.6)];
  const glass = [pane([0, 0.05], [X, 0.05], [0, ...zs.slice(1).flatMap((z) => [z - 1.0, z]).slice(0, -1)], n * 3), pane([0, Y], [0, 0.05], [0, H - 1], 3)], back = box(0, 9, X, 0.3, 0, H - 1);
  add('F3', '리처드 로저스와 렌초 피아노, 퐁피두 센터(파리). 광장 쪽 면에서 네 칸만 잘라 그렸다(실제는 13칸, 길이 166 m). (a) 벽 없는 층 다섯을 쌓는다. (b) 12.8 m 마다 기둥을 바닥 밖에 세운다. (c) 기둥에 약 8 m 팔(거베레트)을 꿰어 안쪽 끝은 큰 보를, 바깥 끝은 땅에 박은 당김줄을 문다. 줄 사이에는 가는 X 가새를 건다. (d) 유리는 기둥 안쪽에 물리고, 기둥과 줄 사이 빈 두께에 에스컬레이터와 복도를 단다. 칸, 팔 길이, 층 높이 7 m, 유리 자리는 자료에 있고 [C8], 유리·기둥·줄 사이의 거리와 에스컬레이터의 기울기는 어림이다 [C43, C46].', [
    ['빈 층 쌓기', [...slab, back]], ['기둥을 밖으로', [...slab, back, ...Z(cols)]], ['팔과 당김줄', [...slab, back, ...trE, ...cols, ...Z([...ger, ...tie, ...tube]), lines(xb, 'accent')]], ['유리 물리고 길 달기, 결과', [...slab, back, ...trE, ...cols, ...ger, ...tie, ...tube, lines(xb, 'beyond'), ...glass, ...esc]]], { hatch: 2.2 });
}
// ── F4 네르비, 팔라체토 델로 스포르트: 지름 60 돔, 받침 원 지름 78, Y 받침 36
{
  const N = 36, R = 30, RB = 38.6, ze = 7.2, zt = 20.6, seg = N * 4, pol = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
  const prof = [1, 0.86, 0.68, 0.48, 0.28, 0.12].map((s) => [R * s, ze + (zt - ze) * (1 - s * s)]);
  const dome = (scal, tone) => { const faces = [], zed = (r, k) => (r === R ? ze + scal * (0.5 - 0.5 * Math.cos((k / 4) * 2 * Math.PI)) : null), ring = (j, k) => { const [r, z] = prof[j], a = (k * 2 * Math.PI) / seg; return pol(r, a, zed(r, k) ?? z); }; for (let j = 0; j + 1 < prof.length; j++) for (let k = 0; k < seg; k++) { faces.push({ pts: [ring(j, k), ring(j, k + 1), ring(j + 1, k + 1)] }, { pts: [ring(j, k), ring(j + 1, k + 1), ring(j + 1, k)] }); } faces.push({ pts: range(seg, (k) => ring(prof.length - 1, k)), cap: 1 }); return { faces, smooth: true, tone }; };
  const cyl = (r, z0, z1, o = {}) => prism(range(72, (i) => pol(r, (i * Math.PI) / 36, 0).slice(0, 2)), z0, z1, { smooth: true, ...o });
  const vis = (a) => { const d = ((a * 180) / Math.PI + 360) % 360; return d > 120 && d < 330; }, sup = range(N, (i) => (i * 2 * Math.PI) / N).filter(vis);
  const Y = sup.flatMap((a) => { const g = (2.3 * Math.PI) / 180, f = pol(34.6, a, 3.35); return [strut(pol(RB, a, 0), f, 0.75, 0.6), strut(f, pol(R + 0.15, a - g, ze - 0.05), 0.42, 0.5), strut(f, pol(R + 0.15, a + g, ze - 0.05), 0.42, 0.5)]; });
  const lant = [cyl(3.6, zt - 0.3, zt + 1.5), cyl(4.2, zt + 1.5, zt + 1.9)], ringB = cyl(RB + 0.6, -0.4, 0), wal = cyl(R - 1.6, 0, 3.2), gls = { faces: range(72, (i) => { const a = (i * Math.PI) / 36, b = ((i + 1) * Math.PI) / 36; return { pts: [pol(R - 1.6, a, 3.2), pol(R - 1.6, b, 3.2), pol(R - 1.6, b, ze + 1.4), pol(R - 1.6, a, ze + 1.4)], tone: 'glass' }; }) };
  add('F4', '피에르 루이지 네르비, 팔라체토 델로 스포르트(로마, 1956~57). (a) 둥근 경기장을 원통으로 놓는다. (b) 벽을 걷고 지름 60 m 의 얇은 돔 하나로 덮는다. (c) 돔의 끝을 Y 꼴 받침이 받아 지름 78 m 의 바닥 고리까지 비스듬히 내린다. 돔의 끝은 받침마다 내려앉고 사이는 들려 물결이 된다. (d) 돔 밑에 유리 띠와 낮은 벽을 안으로 물려 끼운다. 이 벽은 돔을 받지 않는다. 지름 60 과 78 m, 기운 받침, 잔 리브는 자료에 있고 [C10], 받침 36개와 Y 의 갈라지는 자리, 유리 띠의 자리, 높이는 기억에 기댄 어림이다 [C43, C45].', [
    ['둥근 덩어리', [cyl(R, 0, 14)]], ['얇은 돔으로 덮기', [ringB, ...Z([dome(0)])]], ['Y 받침으로 내리기', [ringB, dome(1.3), ...Z(Y)]], ['유리 띠 물리기, 결과', [ringB, wal, gls, dome(1.3), ...Y, ...lant]]]);
}
// ── F5 SOM, 존 핸콕 센터: 위로 가늘어지는 통 + X
{
  const B = [81, 50], T = [49, 30], H = 344, at = (f, z) => (u, o = 0) => { const k = z / H, w = B[0] + (T[0] - B[0]) * k, d = B[1] + (T[1] - B[1]) * k, x0 = (B[0] - w) / 2, y0 = (B[1] - d) / 2; return f === 'S' ? [x0 + w * u, y0 - o, z] : [x0 - o, y0 + d * (1 - u), z]; };
  const fr = (za, zb, o = {}) => { const q = (z) => { const S = at('S', z), a = S(0), b = S(1), k = z / H, d = B[1] + (T[1] - B[1]) * k; return [a, b, [b[0], b[1] + d, z], [a[0], a[1] + d, z]]; }, l = q(za), u = q(zb); return poly3([l, u, ...range(4, (i) => [l[i], l[(i + 1) % 4], u[(i + 1) % 4], u[i]])], o); };
  const tier = [0, 66, 130, 192, 252, 310], bar = (f, [u, z], [v, w], wd) => { const du = v - u, dz = w - z, W = f === 'S' ? 65 : 40, L = Math.hypot(du * W, dz), a = (-dz / L) * wd / 2, b = ((du * W) / L) * wd / 2, q = (o) => [[u, z, 1], [v, w, 1], [v, w, -1], [u, z, -1]].map(([uu, zz, s]) => at(f, Math.max(0, zz + b * s))(Math.min(1, Math.max(0, uu + (a * s) / W)), o)); const A = q(1), C = q(0.05); return poly3([A, C, ...range(4, (i) => [A[i], A[(i + 1) % 4], C[(i + 1) % 4], C[i]])], { sep: true }); };
  const X = [], frame = [], tie = [], sp = [], cl = []; for (const f of ['S', 'W']) { const n = f === 'S' ? 7 : 5; for (let k = 0; k < 5; k++) { X.push(bar(f, [0, tier[k]], [1, tier[k + 1]], 4.6), bar(f, [1, tier[k]], [0, tier[k + 1]], 4.6)); tie.push(bar(f, [0, tier[k + 1]], [1, tier[k + 1]], 3.4)); } X.push(bar(f, [0, 310], [0.5, 342], 4.6), bar(f, [1, 310], [0.5, 342], 4.6)); for (let i = 0; i <= n; i++) frame.push(bar(f, [i / n + (i ? (i === n ? -0.012 : 0) : 0.012), 0.1], [i / n + (i ? (i === n ? -0.012 : 0) : 0.012), H - 0.5], 2)); for (let i = 0; i <= n; i++) cl.push([at(f, 0.1)(i / n, 0.03), at(f, H - 0.1)(i / n, 0.03)]); for (let i = 1; i < 21; i++) sp.push([at(f, i * 16.4)(0, 0.02), at(f, i * 16.4)(1, 0.02)]); }
  const mast = [[34, 25], [47, 25]].map(([x, y]) => box(x - 1.2, y - 1.2, 2.4, 2.4, H + 6, H + 90)), top = box(24, 17, 33, 16, H, H + 6), body = fr(0, H, { tone: undefined }), gl = { ...body, faces: body.faces.map((f) => ({ ...f, tone: Math.abs(f.pts[0][2] - f.pts[1][2]) < 1 && f.pts.every((p) => p[2] === f.pts[0][2]) ? 'mass' : 'glass' })) };
  add('F5', 'SOM(브루스 그레이엄과 파즐러 칸), 존 핸콕 센터(시카고). (a) 상가·사무실·집을 한 탑에 쌓은 곧은 상자. (b) 위로 갈수록 가늘게 한다. (c) 받치는 기둥을 바깥 둘레로 내보내 통을 만든다. (d) 둘레의 네 면을 큰 X 로 묶는다. X 하나가 열여덟 층쯤이고 그 자리의 창은 빗재에 잘린다. 둘레의 빗재와 옆 흔들림을 축 방향 힘으로 받는 것은 자료에 있고 [C13], 밑 81 × 50 m, 위 49 × 30 m, 높이 344 m, X 의 층수, 기둥 수는 기억이다 [C43, C46]. 마지막 칸에서는 기둥을 가는 선으로, 층 줄은 다섯 층에 하나꼴로 줄였다.', [
    ['곧은 상자', [box(0, 0, 81, 50, 0, H)]], ['위로 가늘게', [fr(0, H, { tone: 'zone' })]], ['기둥을 둘레로', [gl, lines(sp, 'opening'), ...Z(frame)]], ['X 로 묶기, 결과', [gl, lines(sp, 'opening'), lines(cl, 'opening'), ...tie, ...X, top, ...mast]]], { hatch: 7 });
}
// ── F6 아르치가스, FAU: 막힌 콘크리트 상자를 쐐기 받침에 올린다
{
  const X = 110, Y = 66, zb = 7, H = 15.15, sx = range(5, (i) => 11 + i * 22), sy = [16.5, 49.5], land = box(-14, -14, X + 28, Y + 28, -0.6, 0, { sep: true });
  const wing = (tone) => [box(0, 0, X, Y, zb, H, { tone, sep: true })];
  const pyr = (cx, cy, dir, z0, z1, a, b, d) => { const f = (w, t, z) => (dir === 'S' ? rect(cx - w, cy, cx + w, cy + t) : rect(cx, cy - w, cx + t, cy + w)).map(([x, y]) => [x, y, z]); const l = f(a, d, z0), u = f(b, d, z1); return poly3([l, u, ...range(4, (i) => [l[i], l[(i + 1) % 4], u[(i + 1) % 4], u[i]])], { sep: true }); };
  const pil = (tone) => [...sx.map((x) => [x, 0.02, 'S']), ...sy.map((y) => [0.02, y, 'W'])].flatMap(([x, y, d]) => [pyr(x, y, d, 2.4, zb, 0.45, 3.2, 1.3), pyr(x, y, d, 0, 2.4, 1.8, 0.45, 1.3)]).map((s) => ({ ...s, tone }));
  const gin = 11, base = box(gin, gin, X - 2 * gin, Y - 2 * gin, 0, 0.5), gl = [pane([gin, gin], [X - gin, gin], [0.5, zb], 22), pane([gin, Y - gin], [gin, gin], [0.5, zb], 12)], inner = [box(gin + 12, gin + 6, 30, 20, 0.5, zb), box(62, gin + 8, 30, 22, 0.5, zb)];
  const roof = lines([...range(21, (i) => [[(i + 1) * 5, 0, H], [(i + 1) * 5, Y, H]]), ...range(12, (i) => [[0, (i + 1) * 5, H], [X, (i + 1) * 5, H]])], 'note'), jn = lines([[[0, 0, 11], [X, 0, 11]], [[0, 0, 11], [0, Y, 11]]], 'note');
  add('F6', '주앙 빌라노바 아르치가스, 상파울루 대학 건축학부 FAU(1961~69). 땅판을 함께 그렸다. (a) 도서관·작업실·강의실을 한 지붕 아래 모은 상자. (b) 상자를 땅에서 들어 올린다. 땅에 떨어진 그늘과 상자 밑의 틈이 들린 높이다. 문이 없다. (c) 위아래에서 온 두 뿔이 끝에서 만나는 받침으로 벽의 밑을 받친다. (d) 안으로 물린 아래층만 유리로 두르고(그림에서는 가린다), 위의 벽에는 창을 내지 않는다. 빛은 지붕의 격자에서 든다. 벽 110 × 66 m 와 벽 높이 8.15 m, 받침 열넷(긴 면 다섯씩 22 m 간격, 짧은 면 둘씩 33 m 간격)과 끝의 내민 길이 11 m·16.5 m, 물린 아래층은 자료에 있고 [C35], 지붕창과 문 없는 입구도 그렇다 [C16]. 들린 높이 7 m 는 높이 한도 16 m 에서 벽 높이를 뺀 어림이고, 받침의 굵기, 물린 깊이, 지붕 격자의 칸은 어림이다 [C43].', [
    ['땅에 놓인 상자', [land, box(0, 0, X, Y, 0, H - zb)]], ['7 m 들어 올리기', [land, base, ...inner, ...wing('zone')]], ['뾰족한 받침으로 받치기', [land, base, ...inner, ...wing(), ...pil('zone')]], ['1층만 유리, 결과', [land, base, ...inner, ...wing(), ...pil(), ...gl, roof, jn]]]);
}
// ── F7 반 시게루, 타메디아: 여덟 줄 나무 틀 5.45 m, 유리 겹
{
  const n = 7, p = 5.45, X = n * p, Y = 14, fh = 3.55, nf = 5, zw = nf * fh, zr = 21, ts = 0.44, cy = 3.0;
  const ax = range(n + 1, (i) => i * p + (i === n ? -ts : i ? -ts / 2 : 0)), oval = range(14, (i) => [0.3 * Math.cos((i * Math.PI) / 7), 0.42 * Math.sin((i * Math.PI) / 7)]);
  const cols = ax.flatMap((x) => [box(x, cy, ts, ts, 0, zw + 2, { sep: true }), box(x, Y - ts, ts, ts, 0, zr - 0.4, { sep: true }), box(x, 0.35, ts * 0.7, ts * 0.7, 0, zw, { sep: true })]);
  const cross = range(nf, (k) => (k + 1) * fh - 0.55).flatMap((z) => ax.map((x) => box(x + 0.08, 0.36, ts - 0.16, Y - 0.8, z - 0.3, z + 0.3, { sep: true })));
  const ov = range(nf, (k) => (k + 1) * fh - 0.55).flatMap((z) => range(n, (i) => extrude(oval.map(([y, dz]) => [ax[i] + ts, cy + ts / 2 + y, z + dz]), [ax[i + 1] - ax[i] - ts, 0, 0], { smooth: true })));
  const raf = ax.flatMap((x) => [strut([x + ts / 2, 0.55, zw], [x + ts / 2, 4.2, zr], 0.36, 0.44), box(x + 0.05, 4.1, 0.34, Y - 4.1, zr - 0.4, zr, { sep: true })]);
  const slab = range(nf, (k) => (k + 1) * fh).map((z) => box(0.05, cy - 0.2, X - 0.1, Y - cy, z - 0.24, z, { sep: true })), bal = [1, 3].flatMap((k) => [box(0.05, 0.4, 2 * p, cy - 0.65, k * fh - 0.2, k * fh, { sep: true })]);
  const zz = range(nf + 1, (k) => k * fh), gl = [{ faces: [{ pts: [[0, Y, zw], [0, 0.05, zw], [0, 4, zr], [0, Y, zr]], tone: 'clear' }] }, pane([0, 0.05], [X, 0.05], zz, n), pane([0, Y], [0, 0.05], zz, 4), { faces: range(n, (i) => { const a = (i * X) / n, b = ((i + 1) * X) / n; return { pts: [[a, 0.05, zw], [b, 0.05, zw], [b, 4, zr + 0.1], [a, 4, zr + 0.1]], tone: 'clear' }; }) }], core = box(X - 9, 7, 7, 5, 0, zw - 0.3);
  add('F7', '반 시게루, 타메디아 사무소(취리히). (a) 이웃 처마에 맞춘 7층 덩어리. (b) 나무 틀 하나: 0.44 m 각 기둥에 보를 끼운다. (c) 같은 틀 여덟을 5.45 m 마다 세우고 타원 단면의 이음 보로 꿴다. (d) 틀에서 약 3 m 앞에 유리를 세운다. 사이의 빈 두께는 쉬는 방이자 바람막이고, 뼈대는 유리 너머로 다 보인다. 축 여덟, 5.45 m, 기둥 0.44 m 와 높이 약 21 m, 사이 공간 약 3 m, 타원 이음, 일곱 층은 자료에 있고 [C21], 건물 깊이(실제는 더 깊다), 층 높이, 지붕의 꺾인 꼴과 유리 바로 뒤의 가는 기둥은 어림이다. 지붕 속 두 층은 비워 그렸다 [C43].', [
    ['처마 맞춘 덩어리', [poly3([[[0, 0, 0], [0, Y, 0], [0, Y, zr], [0, 4, zr], [0, 0, zw]], [[X, 0, 0], [X, Y, 0], [X, Y, zr], [X, 4, zr], [X, 0, zw]], [[0, 0, 0], [X, 0, 0], [X, 0, zw], [0, 0, zw]], [[0, 0, zw], [X, 0, zw], [X, 4, zr], [0, 4, zr]], [[0, 4, zr], [X, 4, zr], [X, Y, zr], [0, Y, zr]], [[0, Y, 0], [X, Y, 0], [X, Y, zr], [0, Y, zr]]])]],
    ['나무 틀 하나', Z([cols[0], cols[1], cols[2], ...range(nf, (k) => cross[k * (n + 1)]), raf[0], raf[1]])], ['여덟 줄 세우고 꿰기', Z([...cols, ...cross, ...ov, ...raf])], ['바닥 놓고 유리 두르기, 결과', [...cols, ...cross, ...ov, ...raf, ...slab, ...bal, core, ...gl]]], { hatch: 1.5 });
}
// ── F8 브로이어, IBM 라 고드: 깊은 프리캐스트 벽, 갈라진 기둥
{
  const bay = 12.19, m = 1.83, nb = 2, A = [4, -26], zb = 5.2, fh = 3.7, D = 13, P = [[0, 0]]; A.forEach((a) => { const [x, y] = P.at(-1), t = (a * Math.PI) / 180, L = nb * bay; P.push([x + L * Math.cos(t), y + L * Math.sin(t)]); });
  const up = P.map(([x, y]) => [x, y + D]), H = zb + 2 * fh + 0.5, L = nb * bay, np = Math.round(L / m), pp = L / np;
  const bar_ = (cut, tone) => { const f = []; for (let i = 0; i < 2; i++) f.push(...wall(P[i], P[i + 1], zb, H, cut ? [0, 1].flatMap((k) => range(np, (j) => ({ u: j * pp + 0.2, z: zb + 0.75 + k * fh, w: pp - 0.4, h: 2.35, depth: 1.05 }))) : []).faces); f.push(...wall(up[0], P[0], zb, H, []).faces, { pts: [...P, ...[...up].reverse()].map(([x, y]) => [x, y, H]) }, { pts: [...up, ...[...P].reverse()].map(([x, y]) => [x, y, zb]) }); for (let i = 0; i < 2; i++) f.push({ pts: [[...up[i + 1], zb], [...up[i], zb], [...up[i], H], [...up[i + 1], H]] }); f.push({ pts: [[...P[2], zb], [...up[2], zb], [...up[2], H], [...P[2], H]] }); return { tone, faces: f, sep: true }; };
  const trees = (tone) => { const o = []; for (let i = 0; i < 2; i++) { const [a, b] = [P[i], P[i + 1]], U = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], N = [-U[1], U[0]]; for (let k = 0; k < nb; k++) for (const v of [2.0]) { const c = (k + 0.5) * bay, at = (u, w, z) => [a[0] + U[0] * (c + u) + N[0] * (v + w), a[1] + U[1] * (c + u) + N[1] * (v + w), z], q = (w1, d1, z) => [at(-w1, -d1, z), at(w1, -d1, z), at(w1, d1, z), at(-w1, d1, z)], fr = (l, u2) => poly3([l, u2, ...range(4, (j) => [l[j], l[(j + 1) % 4], u2[(j + 1) % 4], u2[j]])], { sep: true, tone });
    o.push(fr(q(0.75, 0.6, 0), q(0.5, 0.55, 2.2)), fr([at(-0.5, -0.55, 2.2), at(0, -0.55, 2.2), at(0, 0.55, 2.2), at(-0.5, 0.55, 2.2)], [at(-3, -0.8, zb), at(-1.9, -0.8, zb), at(-1.9, 0.8, zb), at(-3, 0.8, zb)]), fr([at(0, -0.55, 2.2), at(0.5, -0.55, 2.2), at(0.5, 0.55, 2.2), at(0, 0.55, 2.2)], [at(1.9, -0.8, zb), at(3, -0.8, zb), at(3, 0.8, zb), at(1.9, 0.8, zb)])); } } return o; };
  const jl = lines([0, 1].flatMap((i) => range(np - 1, (j) => { const t = (j + 1) / np, q = [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]; return [[...q, zb], [...q, H]]; })).concat([0, 1].map((i) => [[...P[i], zb + fh + 0.2], [...P[i + 1], zb + fh + 0.2]])), 'accent');
  add('F8', '마르셀 브로이어, IBM 라 고드 연구소(프랑스, 1962). 두 겹 Y 꼴 평면에서 꺾인 한쪽 면만 잘라 그렸다. (a) 꺾인 두 층 덩어리를 올려 둔다. (b) 가지가 갈라진 기둥이 12.19 m 마다 받친다. (c) 바깥벽을 폭 1.83 m 의 콘크리트 조각으로 나눈다. (d) 조각마다 유리를 깊이 1.1 m 의 안쪽 끝에 물린다. 벽은 하중을 받고, 볕을 막고, 배관을 품는다. 조각 폭, 깊이, 기둥 없는 칸 12.19 m, 하중을 받는 둘레는 자료에 있고 [C24], 층 높이, 꺾인 각, 갈라진 기둥의 꼴, 칸 수는 어림이다. 기둥 사이를 12.19 m 로 둔 것도 우리 짐작이다 [C43, C48].', [
    ['꺾인 덩어리', [bar_(0)]], ['갈라진 기둥으로 받치기', [...trees('zone'), bar_(0)]], ['1.83 m 조각으로 나누기', [...trees(), bar_(0), jl]], ['깊게 물리기, 결과', [...trees(), bar_(1)]]]);
}
// ── F9 김중업, 주한 프랑스 대사관 사무동: 몸통과 떨어진 들린 지붕
{
  const X = 20, Y = 13, zb = 3.4, z2 = 7.2, ov = 2.6, zr = 9.9, a = X / 2 + ov, b = Y / 2 + ov, N = 12, zf = (u, v) => zr + 1.9 * Math.abs(u) ** 2.6 * Math.abs(v) ** 2.6 + 0.55 * (Math.abs(u) ** 3 + Math.abs(v) ** 3) * 0.6;
  const roof = (tone, flat) => { const g = (u, v, d) => [X / 2 + u * a, Y / 2 + v * b, (flat ? zr : zf(u, v)) + d], faces = [], q = (i) => -1 + (2 * i) / N; const n = flat ? 1 : N, s = (i) => (flat ? -1 + 2 * i : q(i)); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { for (const [d, r] of [[0.4, 0], [0, 1]]) { const p = [g(s(i), s(j), d), g(s(i + 1), s(j), d), g(s(i + 1), s(j + 1), d), g(s(i), s(j + 1), d)]; for (const t of [[p[0], p[1], p[2]], [p[0], p[2], p[3]]]) faces.push({ pts: r ? [...t].reverse() : t, smooth: r ? 'b' : 't' }); } } for (let i = 0; i < n; i++) faces.push({ pts: [g(s(i), -1, 0), g(s(i + 1), -1, 0), g(s(i + 1), -1, 0.4), g(s(i), -1, 0.4)] }, { pts: [g(-1, s(i + 1), 0), g(-1, s(i), 0), g(-1, s(i), 0.4), g(-1, s(i + 1), 0.4)] }); return { faces, tone, group: 'roof' }; };
  const body = (cut, tone) => { const holes = cut ? range(9, (i) => ({ u: 0.7 + i * 2.1, z: zb + 0.5, w: 1.75, h: 2.7, depth: 0.55 })) : [], hw = cut ? range(5, (i) => ({ u: 1.4 + i * 2.1, z: zb + 0.5, w: 1.75, h: 2.7, depth: 0.55 })) : []; return { tone, sep: true, faces: [...wall([0, 0], [X, 0], zb, z2, holes).faces, ...wall([0, Y], [0, 0], zb, z2, hw).faces, { pts: rect(0, 0, X, Y).map(([x, y]) => [x, y, z2]) }, { pts: rect(0, 0, X, Y).reverse().map(([x, y]) => [x, y, zb]) }] }; };
  const pil = [[2.5, 2], [10, 2], [17.5, 2], [2.5, 11], [17.5, 11]], leg = pil.map(([x, y]) => box(x - 0.3, y - 0.3, 0.6, 0.6, 0, zb)), core = box(8, 5, 5, 4, 0, zb);
  const top = [[2.5, 2], [17.5, 2], [2.5, 11], [17.5, 11]].map(([x, y]) => { const f = (w, z) => rect(x - w, y - w, x + w, y + w).map(([p, q]) => [p, q, z]), l = f(0.3, z2), u = f(0.95, zr + 0.02); return poly3([l, u, ...range(4, (i) => [l[i], l[(i + 1) % 4], u[(i + 1) % 4], u[i]])], { sep: true }); });
  add('F9', '김중업, 주한 프랑스 대사관 사무동(서울, 1962). (a) 비탈에 놓을 낮은 사무실 몸통. (b) 몸통을 기둥 위로 올린다. (c) 몸통에서 떨어진 지붕 한 장을 위로 벌어지는 짧은 기둥 넷이 받친다. (d) 지붕의 네 귀를 들어 올리고 몸통에는 깊은 창을 고르게 낸다. 기둥은 지붕을 받고 벽은 지붕에 닿지 않는다. 떨어진 틈은 처마에 가려 그림에서는 안 보인다. 사무동 지붕이 한국 기와지붕의 곡선을 따른 것 [C28], 철근콘크리트 기둥·보에 처마 곡선의 지붕을 얹은 것 [C32] 은 자료에 있다. 지붕이 떨어져 있는 것, 몸통의 크기, 창 수, 기둥의 자리와 꼴, 지붕의 처짐과 들림은 기억에 기댄 어림이다 [C43, C44].', [
    ['낮은 몸통', [box(0, 0, X, Y, 0, z2 - zb)]], ['기둥 위로 올리기', [...Z(leg), core, body(0)]], ['지붕을 따로 받치기', [...leg, core, body(0), ...Z(top), { ...roof(undefined, 1), tone: 'zone' }]], ['귀 들고 창 내기, 결과', [...leg, core, body(1), ...top, roof()]]]);
}
// ── F14 FAU 모서리 토막: 벽이 받침이 되는 자리
{
  const X = 40, Y = 24, zb = 7, H = 15.15, gin = 4.5, land = box(-5, -5, X + 5, Y + 5, -0.4, 0, { sep: true }), fr = (l, u) => poly3([l, u, ...range(4, (i) => [l[i], l[(i + 1) % 4], u[(i + 1) % 4], u[i]])], { sep: true });
  const q = (x, y, d, w, t, z) => (d === 'S' ? rect(x - w, y, x + w, y + t) : rect(x, y - w, x + t, y + w)).map(([a, b]) => [a, b, z]), at = [[11, 0.02, 'S'], [33, 0.02, 'S'], [0.02, 16.5, 'W']];
  const hi = at.map(([x, y, d]) => fr(q(x, y, d, 0.35, 0.7, 2.4), q(x, y, d, 3.2, 1.3, zb))), lo = at.map(([x, y, d]) => fr(q(x, y, d, 1.8, 1.3, 0), q(x, y, d, 0.35, 0.7, 2.4)));
  const up = box(0, 0, X, Y, zb, H, { sep: true }), jn = lines([zb + 2.5, zb + 5, zb + 7.5].flatMap((z) => [[[0, 0, z], [X, 0, z]], [[0, 0, z], [0, Y, z]]]), 'note'), base = box(gin, gin, X - gin, Y - gin, 0, 0.3), gl = [pane([gin, gin], [X, gin], [0.3, zb], 10), pane([gin, Y], [gin, gin], [0.3, zb], 5)], ceil = box(gin + 5, gin + 4, 20, 14, 0.3, zb);
  add('F14', 'FAU 의 모서리 한 토막(40 × 24 m)을 키운 것. (a) 창 없는 벽. 층이 나뉘는 것이 밖에서 읽히지 않는다. (b) 벽의 밑에서 뿔이 내려온다. (c) 땅에서 뿔이 올라와 끝과 끝이 만난다. 벽과 위층과 지붕의 짐이 이 가는 목으로 모인다. (d) 아래층의 유리는 뒤로 물러나 받침과 만나지 않는다. 모서리에서 첫 받침까지 11 m 와 16.5 m, 다음 받침까지 22 m, 두 뿔이 끝에서 만나는 꼴, 목의 단면 0.48 m² 는 자료에 있고 [C35], 뿔의 벌어진 폭과 만나는 높이, 물린 깊이는 어림이다 [C47].', [
    ['창 없는 벽', [land, base, ceil, up]], ['밑을 세모로 내리기', [land, base, ceil, up, ...Z(hi)]], ['땅의 쐐기와 만나기', [land, base, ceil, up, ...hi, ...Z(lo)]], ['유리 물리기, 결과', [land, base, ceil, up, ...hi, ...lo, ...gl, jn]]]);
}
export const STEPS = F;
