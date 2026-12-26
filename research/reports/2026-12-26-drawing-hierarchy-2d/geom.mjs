// #131 같은 집(house-10x6)의 평면·단면·입면을 "층(layer)"으로 계산한다. 규칙 셋과 배색은 이 층에 값만 입힌다.
// 집의 원본은 #128 보고서 폴더의 house.mjs(기록 49줄)이고 고치지 않고 불러 쓴다. 땅(흙)만 그리기용으로 더한다(#128 scene.mjs 와 같은 뜻).
// 방법(모두 축에 나란한 상자라서 가능한 단순한 방법이다):
//  1) 뷰마다 상자를 화면 직사각형(u, v)과 깊이(d, 보는 사람에서 먼 쪽 +)로 바꾼다. 자르는 면에 걸친 것은 "자른 것"(깊이 -1).
//  2) 깊이 지도: 화면의 한 점에서 가장 가까운 상자. 선은 "깊이가 끊기는 곳"에만 긋는다(이음선은 지운다, 회의 스케치의 경계선 규칙).
//  3) 선의 단계는 가까운 쪽의 종류와 깊이 차이로 정한다: 자른 면 둘레 1단, 깊이 차 > 0.3 m 2단, 그 밖과 가구·식재 3단.
//  4) 그림자: 왼쪽 위에서 오는 45° 빛(사영의 관례). 화면의 한 점에서 빛 쪽으로 거슬러 가며 가로막는 상자가 있으면 그늘이다.
//     깊이 1 m 에 화면에서 (s, s) 만큼 비낀다. s 는 뷰마다 값(SHADOW_S).
// 좌표 m. 평면은 x 동쪽, y 북쪽. 단면·입면은 x 동쪽, z 위(남쪽에서 북쪽을 본다). 외부 의존성 없음.
import { LOG, expand } from '../2026-12-25-viewer-switch-clipping/house.mjs';

export const CUT = { plan: 3.75, section: 2.6 }; // 평면: 거실 바닥 2.7 + 1.05, 주방 바닥 1.35 + 2.4(천장판 3.85 아래). 단면: #128 과 같은 y 2.6
export const SHADOW_S = { plan: 0.5, section: 0.5, elevation: 1 };
export const FRAME = {
  plan: { u: [-0.3, 10.3], v: [-1.9, 6.3] },
  section: { u: [-0.3, 10.3], v: [-2.0, 9.7] },
  elevation: { u: [-0.3, 10.3], v: [-2.0, 9.7] },
};
const EPS = 1e-6;
const r3 = (v) => Math.round(v * 1000) / 1000;

// ---------- 장면: 마지막 줄 상태의 부재 + 땅 ----------
export function sceneItems() {
  const m = expand();
  const last = LOG.at(-1).n;
  const parts = m.parts.filter((p) => p.to === undefined || p.to >= last);
  const items = [];
  for (const p of parts) {
    if (p.tone === 'ground') continue; // 대지 판은 아래 땅으로 바꾼다
    const xs = p.outline.map((q) => q[0]), ys = p.outline.map((q) => q[1]);
    const cat = /^S\d$/.test(p.id) || p.id === 'P1' ? 'room'
      : p.group === 'fur' ? 'fur'
      : /^T\d$/.test(p.id) ? 'plant'
      : p.tone === 'glass' ? 'glass'
      : p.tone === 'service' ? 'door'
      : p.id === 'RD' ? 'road' : 'struct';
    items.push({ id: p.id, label: p.label, cat, tone: p.tone, x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)], z: p.z, poly: p.outline.length > 4 ? p.outline : null });
  }
  // 실(room) 부재는 바닥판과 같은 상자다. 겹치는 바닥판은 빼고 실을 남긴다(용도 색을 칠할 자리).
  const same = (a, b) => ['x', 'y', 'z'].every((k) => Math.abs(a[k][0] - b[k][0]) < EPS && Math.abs(a[k][1] - b[k][1]) < EPS);
  const rooms = items.filter((i) => i.cat === 'room');
  const kept = items.filter((i) => !(i.cat === 'struct' && rooms.some((r) => same(r, i))));
  // 땅: 대지 10 × 6 과 도로 쪽 띠, 깊이 2 m. 동쪽 반지하를 판 자리(축 2 - 0.1 ~ 축 4 + 0.1, 축 A - 0.1 ~ 축 B + 0.1)는 -1.55 아래만
  const h = 0.1, px = [m.X['2'] - h, m.X['4'] + h], py = [m.Y.A - h, m.Y.B + h];
  const earth = (x, y, z) => kept.push({ id: 'EARTH', label: '땅', cat: 'earth', x, y, z });
  earth([0, px[0]], [0, 6], [-2, 0]); earth([px[1], 10], [0, 6], [-2, 0]);
  earth([px[0], px[1]], [0, py[0]], [-2, 0]); earth([px[0], px[1]], [py[1], 6], [-2, 0]);
  earth(px, py, [-2, -1.55]);
  earth([0, 10], [-1.8, 0], [-2, -0.16]);
  return { items: kept, rooms: m.rooms, X: m.X, Y: m.Y };
}

// ---------- 뷰: 상자 → 화면 직사각형 + 깊이 ----------
export function project(view, S = sceneItems()) {
  const out = [];
  for (const it of S.items) {
    let rect, d0, cut = false;
    if (view === 'plan') {
      if (it.z[0] >= CUT.plan - EPS) continue; // 자르는 면보다 위
      cut = it.z[1] > CUT.plan + EPS;
      rect = [it.x[0], it.y[0], it.x[1], it.y[1]];
      d0 = cut ? -1 : CUT.plan - it.z[1];
      if (it.cat === 'earth') continue; // 평면에서 땅은 아래 ground 판으로
    } else if (view === 'section') {
      if (it.y[1] <= CUT.section + EPS) continue; // 보는 사람 뒤
      cut = it.y[0] < CUT.section - EPS;
      rect = [it.x[0], it.z[0], it.x[1], it.z[1]];
      d0 = cut ? -1 : it.y[0] - CUT.section;
      if (it.cat === 'road') continue;
    } else {
      if (it.cat === 'road' || it.cat === 'room') continue;
      // 입면: 대지 경계(y = 0)에서 자른 땅만 자른 것으로 본다(땅선과 땅 채움). 나머지는 모두 너머
      if (it.cat === 'earth' && it.y[0] < EPS && it.y[1] > EPS) { cut = true; d0 = -1; } else { if (it.cat === 'earth') continue; d0 = it.y[0]; }
      rect = [it.x[0], it.z[0], it.x[1], it.z[1]];
    }
    // 가구·식재는 자르지 않는다(자른 면 채움을 받지 않고 너머의 선으로만 그린다)
    if (cut && (it.cat === 'fur' || it.cat === 'plant')) { cut = false; d0 = 0; }
    let poly = view === 'plan' && it.poly ? it.poly : null;
    if (view !== 'plan' && it.poly) { // 수관: 단면·입면에서는 직사각형 안의 타원(12각형)
      const [a, b, c, e] = rect, cx = (a + c) / 2, cy = (b + e) / 2;
      poly = Array.from({ length: 12 }, (_, i) => [r3(cx + ((c - a) / 2) * Math.cos((i * Math.PI) / 6)), r3(cy + ((e - b) / 2) * Math.sin((i * Math.PI) / 6))]);
    }
    out.push({ ...it, rect: rect.map(r3), d: r3(d0), cut, polyUV: poly });
  }
  if (view === 'plan') out.push({ id: 'GROUND', label: '땅', cat: 'ground', rect: [0, 0, 10, 6], d: CUT.plan, cut: false });
  return out;
}

// 점이 상자 안(경계 제외)인가
const inside = (it, u, v) => {
  if (it.polyUV) return pip(it.polyUV, u, v);
  const [a, b, c, e] = it.rect; return u > a + EPS && u < c - EPS && v > b + EPS && v < e - EPS;
};
function pip(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; }

// 한 점에서 가장 가까운 상자(없으면 null)
export function nearest(P, u, v) { let best = null; for (const it of P) if (inside(it, u, v) && (!best || it.d < best.d - EPS)) best = it; return best; }

// ---------- 선: 깊이가 끊기는 곳 ----------
// 돌려주는 것: [{ a:[u,v], b:[u,v], tier: 1|2|3, near }]
export function edges(P) {
  const segs = [];
  const brk = (it) => (it.polyUV ? it.polyUV : [[it.rect[0], it.rect[1]], [it.rect[2], it.rect[1]], [it.rect[2], it.rect[3]], [it.rect[0], it.rect[3]]]);
  const us = [...new Set(P.flatMap((it) => (it.polyUV ? [] : [it.rect[0], it.rect[2]])))].sort((a, b) => a - b);
  const vs = [...new Set(P.flatMap((it) => (it.polyUV ? [] : [it.rect[1], it.rect[3]])))].sort((a, b) => a - b);
  const seen = new Set();
  for (const it of P) {
    const pts = brk(it);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const key = [a, b].map((p) => p.map(r3).join(',')).sort().join('|');
      if (seen.has(key)) continue; seen.add(key);
      // 쪼갤 자리: 축에 나란한 변이면 다른 상자의 좌표, 비스듬하면 8 토막
      let ts;
      if (Math.abs(a[1] - b[1]) < EPS) ts = us.filter((x) => x > Math.min(a[0], b[0]) + EPS && x < Math.max(a[0], b[0]) - EPS).map((x) => (x - a[0]) / (b[0] - a[0]));
      else if (Math.abs(a[0] - b[0]) < EPS) ts = vs.filter((y) => y > Math.min(a[1], b[1]) + EPS && y < Math.max(a[1], b[1]) - EPS).map((y) => (y - a[1]) / (b[1] - a[1]));
      else ts = [1, 2, 3, 4, 5, 6, 7].map((k) => k / 8);
      ts = [0, ...ts.sort((p, q) => p - q), 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len], e = 2e-3;
      for (let k = 0; k + 1 < ts.length; k++) {
        const t = (ts[k] + ts[k + 1]) / 2, m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const L = nearest(P, m[0] + n[0] * e, m[1] + n[1] * e), R = nearest(P, m[0] - n[0] * e, m[1] - n[1] * e);
        if (!L && !R) continue;
        const dl = L ? L.d : Infinity, dr = R ? R.d : Infinity;
        if (Math.abs(dl - dr) < EPS) continue; // 이음선: 같은 깊이의 면끼리 → 긋지 않는다
        const near = dl < dr ? L : R, far = dl < dr ? R : L;
        // 이 변이 정말 near 의 둘레인가(다른 상자의 변을 대신 긋지 않게): near 의 변 위에 있어야 한다
        if (near !== it && !onBoundary(near, m)) continue;
        const gap = (far ? far.d : Infinity) - near.d;
        const tier = near.cut ? 1 : (near.cat === 'fur' || near.cat === 'plant' || near.cat === 'room' && gap < 0.3) ? 3 : gap > 0.3 ? 2 : 3;
        segs.push({ a: [a[0] + (b[0] - a[0]) * ts[k], a[1] + (b[1] - a[1]) * ts[k]].map(r3), b: [a[0] + (b[0] - a[0]) * ts[k + 1], a[1] + (b[1] - a[1]) * ts[k + 1]].map(r3), tier, near: near.cat, earth: near.cat === 'earth' });
      }
    }
  }
  return merge(segs);
}
function onBoundary(it, m) {
  if (it.polyUV) return true;
  const [a, b, c, e] = it.rect, near = (x, y) => Math.abs(x - y) < 1e-4;
  return ((near(m[0], a) || near(m[0], c)) && m[1] >= b - 1e-4 && m[1] <= e + 1e-4) || ((near(m[1], b) || near(m[1], e)) && m[0] >= a - 1e-4 && m[0] <= c + 1e-4);
}
// 같은 단계로 이어지는 토막을 한 선으로 합친다(그림 크기를 줄인다)
function merge(segs) {
  const out = [];
  const key = (s) => `${s.tier}|${s.earth}|${Math.abs(s.a[1] - s.b[1]) < EPS ? 'h' + s.a[1] : Math.abs(s.a[0] - s.b[0]) < EPS ? 'v' + s.a[0] : 'd' + out.length + Math.random()}`;
  const groups = new Map();
  for (const s of segs) { const k = key(s); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
  for (const [k, g] of groups) {
    if (k.includes('|d')) { out.push(...g); continue; }
    const hz = k.includes('|h'), ax = hz ? 0 : 1;
    const iv = g.map((s) => [Math.min(s.a[ax], s.b[ax]), Math.max(s.a[ax], s.b[ax]), s]).sort((p, q) => p[0] - q[0]);
    let cur = null;
    for (const [lo, hi, s] of iv) {
      if (cur && lo <= cur[1] + 1e-4) cur[1] = Math.max(cur[1], hi);
      else { if (cur) out.push(mk(cur, hz, s)); cur = [lo, hi, s]; }
    }
    if (cur) out.push(mk(cur, hz, cur[2]));
  }
  return out;
  function mk([lo, hi, s], hz, _) { const c = hz ? s.a[1] : s.a[0]; return { ...s, a: hz ? [lo, c] : [c, lo], b: hz ? [hi, c] : [c, hi] }; }
}

// ---------- 그림자 ----------
// 화면 점 (u, v) 가 보이는 면 위에 있고, 빛 쪽(왼쪽 위)으로 거슬러 가며 더 가까운 상자에 가로막히면 그늘.
// 상자 하나가 가로막는지: 깊이 t 만큼 빛 쪽으로 가면 화면에서 (-s t, +s t) 로 옮겨 간다. 상자 깊이 구간 [d0, d1] 안의 t 에서 직사각형을 지나면 가로막음.
function depthRange(view, it) { // 자르는 면 앞쪽은 지워졌으니 깊이는 0 부터
  const c = (a, b) => [Math.max(0, a), Math.max(0, b)];
  if (view === 'plan') return c(CUT.plan - (it.z ? it.z[1] : 0), CUT.plan - (it.z ? it.z[0] : 0));
  if (view === 'section') return c(it.y[0] - CUT.section, it.y[1] - CUT.section);
  return c(it.y[0], it.y[1]);
}
export function shadowed(view, P, u, v) {
  const s = SHADOW_S[view];
  const here = nearest(P, u, v);
  // 입면에서 앞면 아래로 뚫린 빈 곳(필로티 밑)은 뒤가 트여 있어도 그늘로 본다(관례)
  if (!here && view === 'elevation') return v > 0 && P.some((it) => it.cat === 'struct' && it.d < 1 && it.rect[0] < u && it.rect[2] > u && it.rect[1] > v);
  if (!here || here.cut) return false; // 자른 면과 하늘은 그늘이 없다
  const dp = here.d;
  for (const it of P) {
    if (it === here) continue;
    const [d0, d1] = depthRange(view, it);
    if (d0 >= dp - EPS) continue; // 더 가깝지 않으면 가로막지 않는다
    // t ∈ [dp - min(d1,dp), dp - d0] 에서 (u - s t, v + s t) 가 직사각형 안인가
    const tA = Math.max(EPS, dp - Math.min(d1, dp)), tB = dp - d0;
    const [a, b, c, e] = it.rect;
    // u - s t ∈ (a, c) → t ∈ ((u - c)/s, (u - a)/s), v + s t ∈ (b, e) → t ∈ ((b - v)/s, (e - v)/s)
    const lo = Math.max(tA, (u - c) / s, (b - v) / s), hi = Math.min(tB, (u - a) / s, (e - v) / s);
    if (hi - lo > 1e-4) return true;
  }
  return false;
}
// 그늘 격자(칸 크기 g): 줄마다 [u0, u1] 구간
export function shadowRuns(view, P, g = 0.04) {
  const F = FRAME[view], runs = [];
  for (let v = F.v[0] + g / 2 + 0.00137; v < F.v[1]; v += g) { // 경계 위를 재지 않게 조금 비낀다
    let start = null;
    for (let u = F.u[0] + g / 2 + 0.00113; u < F.u[1] + g; u += g) {
      const on = u < F.u[1] && shadowed(view, P, u, v);
      if (on && start === null) start = u - g / 2 - 0.00113;
      if (!on && start !== null) { runs.push({ v0: r3(v - g / 2 - 0.00137), v1: r3(v + g / 2 - 0.00137), u0: r3(start), u1: r3(u - g / 2 - 0.00113) }); start = null; }
    }
  }
  return runs;
}
// 그늘을 45° 빗금으로(보고서 빌더는 칠을 고를 수 없어서 가는 빗금의 농도로 그늘을 낸다)
export function shadowHatch(view, P, step = 0.09, g = 0.03) {
  const F = FRAME[view], lines = [];
  const [u0, u1] = F.u, [v0, v1] = F.v;
  for (let c = u0 - (v1 - v0) + 0.00117; c < u1; c += step) { // 선: u - v = c - v0 꼴, (u, v) = (c + t, v0 + t)
    let start = null, prev = null;
    for (let t = 0; t <= (v1 - v0) + (u1 - u0); t += g) {
      const u = c + t, v = v0 + t;
      if (v > v1 || u > u1) break;
      const on = u >= u0 && shadowed(view, P, u, v);
      if (on && !start) start = [u, v];
      if (!on && start) { if (prev && Math.hypot(prev[0] - start[0], prev[1] - start[1]) > 0.02) lines.push([start.map(r3), prev.map(r3)]); start = null; }
      prev = [u, v];
    }
    if (start && prev && Math.hypot(prev[0] - start[0], prev[1] - start[1]) > 0.02) lines.push([start.map(r3), prev.map(r3)]);
  }
  return lines;
}

// ---------- 채움 ----------
// 자른 면: 자른 상자들의 직사각형(겹쳐 칠해도 선이 없으니 이음매가 보이지 않는다)
export const cutRects = (P) => P.filter((it) => it.cut).map((it) => ({ rect: it.rect, earth: it.cat === 'earth', id: it.id }));
// 용도 면: 평면은 보이는 실의 바닥(가운데 점에서 가장 가까운 것이 그 실), 단면은 자른 면 안의 실 공간
export function roomFills(view, P, S) {
  if (view === 'plan') return P.filter((it) => it.cat === 'room' && (() => { const [a, b, c, e] = it.rect; const n = nearest(P.filter((q) => q.cat !== 'fur'), (a + c) / 2 + 0.31, (b + e) / 2 + 0.29); return n === it; })()).map((it) => ({ rect: it.rect, tone: it.tone, id: it.id, label: it.label }));
  if (view === 'section') return S.rooms.filter((r) => r.top < 50).map((r) => ({ rect: [r.x0, r.z, r.x1, r.top].map(r3), tone: r.색, id: r.실, label: r.이름 }))
    .concat(S.rooms.filter((r) => r.top >= 50).map((r) => ({ rect: [r.x0, r.z, r.x1, r.z + 1.1].map(r3), tone: r.색, id: r.실, label: r.이름, open: true })));
  return [];
}
// 유리: 입면에서 보이는 유리 면(가장 가까운 것이 유리인 상자)
export function glassRects(view, P) {
  if (view !== 'elevation') return [];
  return P.filter((it) => it.cat === 'glass').filter((it) => { const [a, b, c, e] = it.rect; return nearest(P, (a + c) / 2, (b + e) / 2) === it; }).map((it) => ({ rect: it.rect, id: it.id }));
}
// 입면의 벽면(가장 가까운 면이 구조인 곳): 색면 규칙에서 칠한다
export function faceRects(view, P) {
  if (view !== 'elevation') return [];
  return P.filter((it) => it.cat === 'struct' && it.d < 0.55).map((it) => ({ rect: it.rect }));
}
// 해치: 직사각형을 기울기 dir(1 = 45°, -1 = -45°, 0 = 가로) 의 평행선으로 채운다. 전역 격자에 맞춰 이음매가 없다
export function hatchRect([a, b, c, e], step, dir = 1) {
  const L = [];
  if (dir === 0) { for (let y = Math.ceil(b / step) * step; y < e - 1e-6; y += step) if (y > b + 1e-6) L.push([[a, y], [c, y]].map((p) => p.map(r3))); return L; }
  // 선 v = dir * u + k
  const ks = [b - dir * a, b - dir * c, e - dir * a, e - dir * c], kmin = Math.min(...ks), kmax = Math.max(...ks);
  for (let k = Math.ceil(kmin / step) * step; k < kmax; k += step) {
    const pts = [];
    for (const u of [a, c]) { const v = dir * u + k; if (v >= b - 1e-9 && v <= e + 1e-9) pts.push([u, v]); }
    for (const v of [b, e]) { const u = (v - k) / dir; if (u > a + 1e-9 && u < c - 1e-9) pts.push([u, v]); }
    if (pts.length >= 2) { pts.sort((p, q) => p[0] - q[0]); const [p, q] = [pts[0], pts.at(-1)]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3) L.push([p.map(r3), q.map(r3)]); }
  }
  return L;
}

// 한 뷰의 모든 층
export function layers(view) {
  const S = sceneItems();
  const P = project(view, S);
  return { view, P, edges: edges(P), cut: cutRects(P), rooms: roomFills(view, P, S), glass: glassRects(view, P), faces: faceRects(view, P), shadowRuns: shadowRuns(view, P), shadowHatch: shadowHatch(view, P) };
}
