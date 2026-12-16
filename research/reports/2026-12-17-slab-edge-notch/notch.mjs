#!/usr/bin/env node
// #70 판 가장자리에 닿는 빼기: 판 = base ∪ adds − cuts − joins (D-036) 를 직교 다각형에서 정확히 계산하고,
// 빼는 꼴(cuts·joins)마다 구멍 / 홈 / 홈(점) / 쪼갬 / 밖 / 가려짐 으로 분류한다.
// 엔진이 아니다. 보고서 시험 계산(0단계)이다. 외부 의존성 없음.
// 방법: 모든 다각형의 x·y 좌표로 격자를 압축하고(칸마다 안/밖이 한 값), 칸 집합에서 면적·조각·경계 순환을 읽는다.
// 직교(축에 나란한 변) 다각형만 다룬다. 곡선은 범위 밖(카드 #70).
// 실행: node notch.mjs  → results.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EPS = 0.005; // 닿음 허용 오차. 엔진 기본값 ε(정의서 v0.5 면적·근사 칸)과 같은 값을 쓴다(제안)
export const W_MIN = 0.1; // D-041 최소 폭(제안). 이보다 좁은 판 띠는 joins 를 판 끝까지 늘려 홈으로 합친다

const r6 = (v) => Math.round(v * 1e6) / 1e6;
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const bbox = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];

export function inPoly([x, y], P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export const polyArea = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

// ---------------------------------------------------------------------
// 영역 함수: base ∪ adds (덧붙이기 뒤), 그리고 빼기
// ---------------------------------------------------------------------
const inGross = (S, p) => S.base.some((P) => inPoly(p, P)) || (S.adds || []).some((a) => inPoly(p, a.poly));
const inAnyOf = (list, p) => list.some((s) => inPoly(p, s.poly));

// 직사각형 빼기의 한 변에서 판 끝까지의 거리. region(p) 가 참인 띠를 지나 처음으로 그 변 전체가 밖이 되는 거리 g.
// 띠 중간에 region 이 끊기면(다른 구멍 등) null. dir: E W N S
function gapToEdge(r, dir, region, coords) {
  const [x0, y0, x1, y1] = r;
  const horiz = dir === 'E' || dir === 'W';
  const sgn = dir === 'E' || dir === 'N' ? 1 : -1;
  const s0 = dir === 'E' ? x1 : dir === 'W' ? x0 : dir === 'N' ? y1 : y0;
  const [a, b] = horiz ? [y0, y1] : [x0, x1];
  const along = (horiz ? coords.ys : coords.xs).filter((v) => v > a + 1e-9 && v < b - 1e-9);
  const brk = [a, ...along, b];
  const samples = brk.slice(1).map((v, i) => (v + brk[i]) / 2);
  const at = (n, t) => (horiz ? [n, t] : [t, n]);
  const normals = (horiz ? coords.xs : coords.ys).map((v) => sgn * (v - s0)).filter((g) => g >= -1e-9).map((g) => Math.max(0, g));
  const cands = [...new Set([0, ...normals.map(r6)])].sort((p, q) => p - q);
  for (let k = 0; k < cands.length; k++) {
    const g = cands[k];
    // g 까지의 띠는 모두 안
    if (k > 0) {
      const lo = cands[k - 1];
      const mid = s0 + sgn * (lo + g) / 2;
      if (!samples.every((t) => region(at(mid, t)))) return null;
    }
    const beyond = s0 + sgn * (g + 1e-6);
    if (samples.every((t) => !region(at(beyond, t)))) return g;
  }
  return null;
}
const extend = (r, dir, g) => { const [x0, y0, x1, y1] = r; return dir === 'E' ? [x0, y0, x1 + g, y1] : dir === 'W' ? [x0 - g, y0, x1, y1] : dir === 'N' ? [x0, y0, x1, y1 + g] : [x0, y0 - g, x1, y1]; };
const DIRS = ['E', 'W', 'N', 'S'];
const coordsOf = (polys) => ({ xs: [...new Set(polys.flatMap((P) => P.map((p) => r6(p[0]))))].sort((a, b) => a - b), ys: [...new Set(polys.flatMap((P) => P.map((p) => r6(p[1]))))].sort((a, b) => a - b) });

// ---------------------------------------------------------------------
// 전처리: cuts 의 reach(판 끝까지, 제안 D-083 B) 와 joins 의 띠 정리(D-041 B), cuts 의 띠 경고
// ---------------------------------------------------------------------
export function prepare(S, { wMin = W_MIN, eps = EPS } = {}) {
  const allPolys = [...S.base, ...(S.adds || []).map((a) => a.poly), ...(S.cuts || []).map((c) => c.poly), ...(S.joins || []).map((j) => j.poly)];
  const coords = coordsOf(allPolys);
  const notes = [];
  const gross = (p) => inGross(S, p);
  const cuts = (S.cuts || []).map((c) => {
    let r = bbox(c.poly);
    for (const dir of c.reach || []) {
      const g = gapToEdge(r, dir, gross, coords);
      if (g == null) notes.push({ id: c.id, kind: 'reach 실패', dir });
      else if (g > 0) { r = extend(r, dir, g); notes.push({ id: c.id, kind: '판 끝까지 늘림', dir, g: r6(g) }); }
    }
    return { ...c, poly: rect(...r), src: c.poly };
  });
  const pre = (p) => gross(p) && !inAnyOf(cuts, p); // joins 를 빼기 전 판
  const coords2 = coordsOf([...allPolys, ...cuts.map((c) => c.poly)]);
  const joins = (S.joins || []).map((j) => {
    let r = bbox(j.poly);
    for (const dir of DIRS) {
      const g = gapToEdge(r, dir, pre, coords2);
      if (g == null || g === 0) continue;
      if (g <= eps) { r = extend(r, dir, g); notes.push({ id: j.id, kind: '닿음(ε 안) 맞춤', dir, g: r6(g) }); }
      else if (g < wMin - 1e-9) { r = extend(r, dir, g); notes.push({ id: j.id, kind: '띠 정리(D-041)', dir, g: r6(g) }); }
    }
    return { ...j, poly: rect(...r), src: j.poly };
  });
  // cuts 의 띠는 경고만(원본은 사용자의 것)
  const others = (c) => (p) => gross(p) && !cuts.some((d) => d !== c && inPoly(p, d.poly));
  for (const c of cuts) for (const dir of DIRS) {
    const g = gapToEdge(bbox(c.poly), dir, others(c), coords2);
    if (g != null && g > 1e-9 && g < wMin - 1e-9) notes.push({ id: c.id, kind: g <= eps ? '닿음(ε 안) 경고' : '띠 경고', dir, g: r6(g) });
  }
  return { ...S, cuts, joins, notes };
}

// ---------------------------------------------------------------------
// 격자 압축 불리언 + 경계 순환
// ---------------------------------------------------------------------
function solve(S, { skip = null } = {}) {
  const subs = [...(S.cuts || []), ...(S.joins || [])].filter((s) => s.id !== skip);
  const polys = [...S.base, ...(S.adds || []).map((a) => a.poly), ...subs.map((s) => s.poly)];
  const { xs, ys } = coordsOf(polys);
  const nx = xs.length - 1, ny = ys.length - 1;
  const solid = [], grossC = [], owner = [];
  for (let i = 0; i < nx; i++) { solid.push([]); grossC.push([]); owner.push([]); for (let j = 0; j < ny; j++) {
    const c = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2];
    const g = inGross(S, c), by = subs.filter((s) => inPoly(c, s.poly)).map((s) => s.id);
    grossC[i].push(g); owner[i].push(by); solid[i].push(g && by.length === 0);
  } }
  const isS = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && solid[i][j];
  const cellA = (i, j) => (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]);
  let area = 0, grossA = 0;
  const removed = {};
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if (solid[i][j]) area += cellA(i, j);
    if (grossC[i][j]) { grossA += cellA(i, j); for (const id of owner[i][j]) removed[id] = (removed[id] || 0) + cellA(i, j); }
  }
  // 조각(4-연결)
  const comp = solid.map((col) => col.map(() => -1));
  let nComp = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (solid[i][j] && comp[i][j] < 0) {
    const st = [[i, j]]; comp[i][j] = nComp;
    while (st.length) { const [a, b] = st.pop(); for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = a + da, q = b + db; if (isS(p, q) && comp[p][q] < 0) { comp[p][q] = nComp; st.push([p, q]); } } }
    nComp++;
  }
  // 경계 변(판이 왼쪽): 밖 칸의 빼기 주인을 적는다
  const out = (i, j) => (i >= 0 && j >= 0 && i < nx && j < ny ? owner[i][j] : []);
  const E = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (solid[i][j]) {
    const X0 = xs[i], X1 = xs[i + 1], Y0 = ys[j], Y1 = ys[j + 1], k = comp[i][j];
    if (!isS(i, j - 1)) E.push({ a: [X0, Y0], b: [X1, Y0], k, from: out(i, j - 1) });
    if (!isS(i + 1, j)) E.push({ a: [X1, Y0], b: [X1, Y1], k, from: out(i + 1, j) });
    if (!isS(i, j + 1)) E.push({ a: [X1, Y1], b: [X0, Y1], k, from: out(i, j + 1) });
    if (!isS(i - 1, j)) E.push({ a: [X0, Y1], b: [X0, Y0], k, from: out(i - 1, j) });
  }
  const key = (p) => `${r6(p[0])},${r6(p[1])}`;
  const byStart = new Map();
  E.forEach((e, n) => { const kk = key(e.a); if (!byStart.has(kk)) byStart.set(kk, []); byStart.get(kk).push(n); });
  const used = new Array(E.length).fill(false);
  const dirOf = (e) => [Math.sign(r6(e.b[0] - e.a[0])), Math.sign(r6(e.b[1] - e.a[1]))];
  const loops = [];
  for (let s = 0; s < E.length; s++) if (!used[s]) {
    const L = []; let n = s;
    while (!used[n]) {
      used[n] = true; L.push(E[n]);
      const cand = (byStart.get(key(E[n].b)) || []).filter((m) => !used[m]);
      if (!cand.length) break;
      // 끼인 꼭짓점(점 닿음): 같은 조각에 머무는 변을 먼저, 그다음 오른쪽으로 꺾는 변을 고른다
      // → 판 조각은 따로 돌고, 빈 곳(구멍·바깥)도 점에서 이어 붙지 않고 따로 돈다. 점 닿음은 아래 compute 가 꼭짓점 공유로 찾는다
      const d = dirOf(E[n]), k0 = E[n].k;
      const turn = (m) => { const q = dirOf(E[m]); return d[0] * q[1] - d[1] * q[0]; };
      cand.sort((p, q) => (E[q].k === k0) - (E[p].k === k0) || turn(p) - turn(q));
      n = cand[0];
    }
    // 한 직선 위 이웃 변 합치기
    const pts = L.map((e) => e.a);
    const simp = pts.filter((p, i) => { const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length]; return r6((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) !== 0; });
    const from = [...new Set(L.flatMap((e) => e.from))].sort();
    const fromLen = {}; for (const e of L) for (const id of e.from) fromLen[id] = r6((fromLen[id] || 0) + Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]));
    loops.push({ points: simp.map((p) => [r6(p[0]), r6(p[1])]), area: r6(polyArea(simp)), k: L[0].k, from, fromLen, verts: new Set(L.map((e) => key(e.a))) });
  }
  return { area: r6(area), gross: r6(grossA), pieces: nComp, loops, removed, cells: { xs, ys, solid } };
}

// ---------------------------------------------------------------------
// 분류
// ---------------------------------------------------------------------
export function compute(S0, opts = {}) {
  const S = prepare(S0, opts);
  const R = solve(S);
  const outers = R.loops.filter((l) => l.area > 0), inners = R.loops.filter((l) => l.area < 0);
  // 점 닿음: 같은 조각에서 꼭짓점을 나눠 가진 순환을 한 무리로 묶는다(제안 D-082 A: 닿으면 한 루프)
  const grp = R.loops.map((_, i) => i);
  const find = (i) => (grp[i] === i ? i : (grp[i] = find(grp[i])));
  for (let i = 0; i < R.loops.length; i++) for (let j = i + 1; j < R.loops.length; j++) {
    const A = R.loops[i], B = R.loops[j];
    if (A.k !== B.k) continue;
    if ([...A.verts].some((v) => B.verts.has(v))) grp[find(i)] = find(j);
  }
  const groups = new Map();
  R.loops.forEach((l, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(l); });
  const outerGroupOf = new Map(), pointTouch = [], holes = [];
  for (const ls of groups.values()) {
    const hasOuter = ls.some((l) => l.area > 0);
    if (hasOuter) { for (const l of ls) if (l.area < 0) pointTouch.push(l); }
    else holes.push({ loops: ls.map((l) => l.points), area: r6(-ls.reduce((s, l) => s + l.area, 0)), from: [...new Set(ls.flatMap((l) => l.from))].sort(), merged: ls.length > 1 });
  }
  const subs = [...S.cuts.map((c) => ({ ...c, kind: 'cut' })), ...S.joins.map((j) => ({ ...j, kind: 'join' }))];
  const cls = {};
  for (const s of subs) {
    const rem = R.removed[s.id] || 0;
    const onOuter = outers.some((l) => (l.fromLen[s.id] || 0) > EPS);
    const onPoint = pointTouch.some((l) => l.from.includes(s.id));
    const onInner = holes.some((h) => h.from.includes(s.id));
    let c;
    if (rem <= 1e-12) c = '밖';
    else if (solve(S, { skip: s.id }).pieces < R.pieces) c = '쪼갬';
    else if (onOuter) c = '홈';
    else if (onPoint) c = '홈(점)';
    else if (onInner) c = '구멍';
    else c = '가려짐';
    cls[s.id] = { kind: s.kind, cls: c, removed: r6(rem) };
  }
  const warn = [];
  for (const [id, v] of Object.entries(cls)) {
    if (v.cls === '밖') warn.push(`${id}: 판 밖(뺀 면적 0)`);
    if (v.cls === '쪼갬') warn.push(`${id}: 판이 ${R.pieces} 조각으로 나뉨`);
    if (v.cls === '홈(점)') warn.push(`${id}: 바깥 윤곽에 점으로 닿음`);
  }
  for (const h of holes) if (h.merged) warn.push(`${h.from.join('·')}: 구멍끼리 점으로 닿아 한 구멍`);
  for (const n of S.notes) if (n.kind.includes('경고')) warn.push(`${n.id}: ${n.kind} ${n.dir} ${n.g}`);
  const count = (k) => Object.values(cls).filter((v) => v.cls === k).length;
  return {
    area: R.area, gross: R.gross, pieces: R.pieces,
    outer: outers.map((l) => ({ points: l.points, from: l.from, area: l.area })),
    holes, touch: pointTouch.map((l) => ({ points: l.points, from: l.from })), cls, notes: S.notes, warn,
    counts: { 구멍: count('구멍'), 홈: count('홈'), '홈(점)': count('홈(점)'), 쪼갬: count('쪼갬'), 밖: count('밖'), 가려짐: count('가려짐') },
    subs: subs.map((s) => ({ id: s.id, kind: s.kind, poly: s.poly, src: s.src })),
  };
}

// ---------------------------------------------------------------------
// 시험 장면
// ---------------------------------------------------------------------
// 격자 x 0·6·12, y 0·4.5·9, 기둥 0.60 각(철골 관통 가정, joins). base = 받침 열 0점 선(반폭 0.30) = 12.60 × 9.60
const H = 0.3;
const GX = [0, 6, 12], GY = [0, 4.5, 9];
const BASE = rect(-H, -H, 12 + H, 9 + H);
const col = (x, y, h = H) => rect(x - h, y - h, x + h, y + h);
const colName = (x, y) => `J${'ABC'[GY.indexOf(y)]}${GX.indexOf(x) + 1}`;
const JOINS9 = GX.flatMap((x) => GY.map((y) => ({ id: colName(x, y), poly: col(x, y) })));

export const SCENES = {
  // #58 회귀: #53 철골 한 칸(6×6, H-300 → 0.30 각), 0점 판과 둘레 d 1.00
  R53: { title: '#53 한 칸, 0점 판', base: [rect(-0.15, -0.15, 6.15, 6.15)], joins: [[0, 0], [6, 0], [0, 6], [6, 6]].map(([x, y], i) => ({ id: `J${i + 1}`, poly: col(x, y, 0.15) })) },
  R53d: { title: '#53 한 칸, 둘레 d 1.00', base: [rect(-0.15, -0.15, 6.15, 6.15)], adds: [{ id: 'A1', poly: rect(-1.15, -1.15, 7.15, 7.15) }], joins: [[0, 0], [6, 0], [0, 6], [6, 6]].map(([x, y], i) => ({ id: `J${i + 1}`, poly: col(x, y, 0.15) })) },
  // S1 모서리·가장자리 기둥: joins 9
  S1: { title: '기둥 9, 0점 판', base: [BASE], joins: JOINS9 },
  // S2 같은 joins, 남쪽에 덧붙이기 d 1.50
  S2: { title: '기둥 9 + 남쪽 adds 1.50', base: [BASE], adds: [{ id: 'A1', poly: rect(-H, -H - 1.5, 12 + H, -H) }], joins: JOINS9 },
  // S3 가장자리 뚫기(계단 홈, 판 끝 0.5 넘김) + 안쪽 아트리움 + 겹친 두 뚫기 + 판 밖 뚫기
  S3: {
    title: '뚫기 다섯', base: [BASE],
    cuts: [
      { id: 'O1', poly: rect(7.5, 7.8, 10.5, 9.8) }, // 북쪽 끝을 0.5 넘김
      { id: 'O2', poly: rect(1.5, 2.5, 4.5, 6.5) }, // 아트리움(안)
      { id: 'O3', poly: rect(7.5, 1.5, 9.0, 3.0) }, { id: 'O4', poly: rect(8.5, 2.5, 10.0, 3.5) }, // 겹친 둘 → 한 구멍
      { id: 'O5', poly: rect(13.0, 3.0, 14.0, 4.0) }, // 판 밖
    ],
  },
  // S4 가장자리 뚫기를 적는 세 방법 × 북쪽 덧붙이기
  S4a: { title: '맞닿게(판 끝까지)', base: [BASE], cuts: [{ id: 'O1', poly: rect(7.5, 7.8, 10.5, 9.3) }] },
  S4b: { title: '맞닿게 + adds 0.30', base: [BASE], adds: [{ id: 'A1', poly: rect(-H, 9.3, 12 + H, 9.6) }], cuts: [{ id: 'O1', poly: rect(7.5, 7.8, 10.5, 9.3) }] },
  S4c: { title: '0.5 넘김 + adds 0.30', base: [BASE], adds: [{ id: 'A1', poly: rect(-H, 9.3, 12 + H, 9.6) }], cuts: [{ id: 'O1', poly: rect(7.5, 7.8, 10.5, 9.8) }] },
  S4d: { title: '0.5 넘김 + adds 1.00', base: [BASE], adds: [{ id: 'A1', poly: rect(-H, 9.3, 12 + H, 10.3) }], cuts: [{ id: 'O1', poly: rect(7.5, 7.8, 10.5, 9.8) }] },
  S4e: { title: 'ref 판 끝 + adds 1.00', base: [BASE], adds: [{ id: 'A1', poly: rect(-H, 9.3, 12 + H, 10.3) }], cuts: [{ id: 'O1', poly: rect(7.5, 7.8, 10.5, 9.3), reach: ['N'] }] },
  // S5 점 닿음: ㄱ자 판의 안쪽 모서리에 꼭짓점만 닿는 뚫기, 그리고 구멍 둘이 점에서 닿음
  S5: {
    title: '점 닿음', base: [[[-H, -H], [12 + H, -H], [12 + H, 6.3], [8.3, 6.3], [8.3, 9 + H], [-H, 9 + H]]],
    cuts: [{ id: 'O1', poly: rect(6.5, 4.5, 8.3, 6.3) }, { id: 'O2', poly: rect(1.5, 1.5, 3.5, 3.5) }, { id: 'O3', poly: rect(3.5, 3.5, 5.0, 5.5) }],
  },
  // S6 쪼갬: 판을 가로지르는 1.20 폭 뚫기(빛 우물). 기둥 없음
  S6: { title: '가로지르는 뚫기', base: [BASE], cuts: [{ id: 'O1', poly: rect(5.4, -0.8, 6.6, 9.8) }] },
  // S7 #58 섞인 열: 축 A(y 0) H-400(0.40 각), 축 B(y 6) H-300(0.30 각). 0점 선 x −0.20·6.20, y −0.20·6.15
  S7: {
    title: '섞인 열(H-400·H-300)', base: [rect(-0.2, -0.2, 6.2, 6.15)],
    joins: [{ id: 'J1', poly: col(0, 0, 0.2) }, { id: 'J2', poly: col(6, 0, 0.2) }, { id: 'J3', poly: col(0, 6, 0.15) }, { id: 'J4', poly: col(6, 6, 0.15) }],
  },
  // S8 뚫기가 판 끝에서 0.05 띠를 남김 → 경고만(원본은 사용자 것)
  S8: { title: '뚫기 옆 0.05 띠', base: [BASE], cuts: [{ id: 'O1', poly: rect(7.5, 7.8, 10.5, 9.25) }] },
  // S9 모서리 기둥과 판 끝 사이 0.003(ε 안) → 맞춤(닿음으로 봄)
  S9: { title: '모서리 기둥 0.003 안쪽', base: [rect(-0.303, -H, 12 + H, 9 + H)], joins: [{ id: 'JA1', poly: col(0, 0) }] },
};

export function all(opts = {}) {
  const out = {};
  for (const [k, S] of Object.entries(SCENES)) out[k] = { title: S.title, ...compute(S, opts) };
  // S7 을 D-041 없이(띠 그대로) 계산한 값
  out.S7raw = { title: '섞인 열, 띠 정리 없음', ...compute(SCENES.S7, { ...opts, wMin: 0 }) };
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const A = all();
  const slim = Object.fromEntries(Object.entries(A).map(([k, v]) => [k, { title: v.title, area: v.area, gross: v.gross, pieces: v.pieces, counts: v.counts, cls: v.cls, holes: v.holes.map((h) => ({ from: h.from, area: h.area, merged: h.merged })), outerVerts: v.outer.map((o) => o.points.length), notes: v.notes, warn: v.warn }]));
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'results.json'), JSON.stringify({ EPS, W_MIN, scenes: slim }, null, 1) + '\n');
  for (const [k, v] of Object.entries(slim)) console.log(k, v.area, v.pieces, JSON.stringify(v.counts), v.warn.join(' / '));
}
