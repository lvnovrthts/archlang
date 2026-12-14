#!/usr/bin/env node
// #63 뷰 정의서와 표현 규칙표 v0: 시험 장면 S63 을 뷰 넷(평면 둘, 단면 둘)으로 잘라, 원자마다 상태(절단·너머·머리 위)를 판정하고
// 뷰 정의서(research/elements/EL-X-view.md) 3-1절 표의 role 로 그린다. 표는 이 스크립트가 정의서 파일에서 직접 읽는다(원본 한 곳).
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 좌표는 m, y 위쪽 +, z 위쪽 +. 모든 형상은 축에 나란한 상자(시험 단순화).
// 사용법: node research/reports/2026-12-14-view-rules/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-14-view-rules
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, '..', '..', '..');
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;
const f2 = (v) => r2(v).toFixed(2);
const EPS = 1e-9;
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const checks = [];
function check(name, expected, got, pass) {
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// =====================================================================
// 1. 표현 규칙표: 정의서에서 읽는다
// =====================================================================
const DEF = readFileSync(join(ROOT, 'research/elements/EL-X-view.md'), 'utf8');
const RULES = DEF.split('\n').filter((l) => /^\| T\d\d \|/.test(l)).map((l) => {
  const c = l.split('|').slice(1, -1).map((s) => s.trim());
  const role = (c[7].match(/`([^`]+)`/) || [])[1] || '-';
  const gaps = [...new Set((c.slice(4, 8).join(' ').match(/□ V\d/g) || []).map((g) => g.slice(2)))];
  return { id: c[0], atom: c[1], views: c[2].split('·'), state: c[3], line: c[4], poche: c[5], symbol: c[6], role, src: c[8], gaps };
});
const GAPS = DEF.split('\n').filter((l) => /^\| V\d \|/.test(l)).map((l) => { const c = l.split('|').slice(1, -1).map((s) => s.trim()); return { id: c[0], text: c[1], rows: c[2], now: c[3] }; });
function rule(atom, view, state) {
  const r = RULES.find((x) => x.atom === atom && x.views.includes(view) && (x.state === state || x.state === '해당 없음' || x.state === '겹'));
  if (!r) throw new Error(`규칙 없음: ${atom} ${view} ${state}`);
  return r;
}
const used = new Set();
const roleOf = (atom, view, state) => { const r = rule(atom, view, state); used.add(r.id); return r.role; };

// =====================================================================
// 2. 시험 장면 S63
// =====================================================================
const LV = { GL: -0.15, L1: 0, L2: 3.6, L3: 7.2 };
const SLAB = 0.2, BEAM = 0.4;
// 벽 상자를 개구부로 쪼갠다. along = 'x' | 'y', ops = [{a, b, sill, head}]
function wallPieces(b, along, ops) {
  const [x0, y0, z0, x1, y1, z1] = b;
  const lo = along === 'x' ? x0 : y0, hi = along === 'x' ? x1 : y1;
  const cuts = [...new Set([lo, hi, ...ops.flatMap((o) => [o.a, o.b])])].sort((p, q) => p - q);
  const out = [];
  const mk = (a, c, za, zb, part) => out.push({ box: along === 'x' ? [a, y0, za, c, y1, zb] : [x0, a, za, x1, c, zb], part });
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], c = cuts[i + 1];
    const o = ops.find((op) => op.a <= a + EPS && op.b >= c - EPS);
    if (!o) { mk(a, c, z0, z1, 'side'); continue; }
    if (o.sill > z0 + EPS) mk(a, c, z0, o.sill, 'sill');
    if (o.head < z1 - EPS) mk(a, c, o.head, z1, 'head');
  }
  return out;
}
const OPS = {
  D1: { host: 'W1', a: 2.0, b: 2.9, sill: 0, head: 2.1, atom: '문', swing: '-y', hinge: 'a' },
  N1: { host: 'W3', a: 2.0, b: 4.0, sill: 0.9, head: 2.1, atom: '창' },
  N2: { host: 'W2', a: 2.5, b: 3.5, sill: 1.6, head: 2.1, atom: '창' },
  D2: { host: 'W4', a: 2.6, b: 3.5, sill: 0, head: 2.1, atom: '문', swing: '+x', hinge: 'a' },
};
const WALLS = {
  W1: { box: [-0.1, -0.1, LV.GL, 5.9, 0.1, 3.4], along: 'x' },
  W3: { box: [-0.1, 5.9, LV.GL, 5.9, 6.1, 3.4], along: 'x' },
  W2: { box: [-0.1, 0.1, LV.GL, 0.1, 5.9, 3.4], along: 'y' },
  W4: { box: [5.9, -0.1, LV.GL, 6.1, 6.1, 7.0], along: 'y' }, // 로지아 뒷벽: 위 차양 판 S3 아랫면까지
};
const E = []; // 원소: {id, atom, mat, box, part}
for (const [id, w] of Object.entries(WALLS)) {
  const ops = Object.values(OPS).filter((o) => o.host === id);
  for (const p of wallPieces(w.box, w.along, ops)) E.push({ id, atom: '벽', mat: 'concrete', ...p });
}
for (const [id, o] of Object.entries(OPS)) {
  const w = WALLS[o.host];
  const t = o.atom === '문' ? 0.02 : 0.03;
  const c = w.along === 'x' ? (w.box[1] + w.box[4]) / 2 : (w.box[0] + w.box[3]) / 2;
  const box = w.along === 'x' ? [o.a, c - t, o.sill, o.b, c + t, o.head] : [c - t, o.a, o.sill, c + t, o.b, o.head];
  E.push({ id, atom: o.atom, mat: 'fill', box, part: 'fill', op: o, along: w.along });
}
// RC 판 S1 (서쪽 칸 지붕): 외벽 바깥 면까지, 축 2 의 W4 에 맞댄다
E.push({ id: 'S1', atom: '슬래브', mat: 'concrete', box: [-0.1, -0.1, LV.L2 - SLAB, 5.9, 6.1, LV.L2] });
// 철골 라멘 동쪽 칸: 관통 기둥 둘(쌍 표 steel × steel·composite = 관통, D-029 B·D-037 B), 보, 데크 판 S2·S3 (판 = base − joins, D-036 B)
const COLS = { C1: [12, 0], C2: [12, 6] };
const CW = 0.15;
for (const [id, [x, y]] of Object.entries(COLS)) E.push({ id, atom: '기둥', mat: 'steel', box: [x - CW, y - CW, LV.GL, x + CW, y + CW, LV.L3] });
const deck = (id, z) => {
  // 0점 = 받침 바깥 면(x 12.15, y −0.15 · 6.15). joins = 기둥 단면 외곽 → 판 끝에 닿아 홈
  E.push({ id, atom: '슬래브', mat: 'composite', box: [6.1, -0.15, z - SLAB, 12 - CW, 6.15, z] });
  E.push({ id, atom: '슬래브', mat: 'composite', box: [12 - CW, CW, z - SLAB, 12 + CW, 6 - CW, z] });
};
deck('S2', LV.L2);
deck('S3', LV.L3);
for (const [lv, z] of [['2', LV.L2], ['3', LV.L3]]) {
  E.push({ id: `B${lv}A`, atom: '보', mat: 'steel', box: [6.1, -0.1, z - SLAB - BEAM, 12 - CW, 0.1, z - SLAB] });
  E.push({ id: `B${lv}B`, atom: '보', mat: 'steel', box: [6.1, 5.9, z - SLAB - BEAM, 12 - CW, 6.1, z - SLAB] });
}
// 난간: S2 가장자리 안쪽 0.05, 두께 0.05, 높이 1.10 (난간 정의서 v0.1 의 inset)
const RH = 1.1;
E.push({ id: 'RL', atom: '난간', mat: 'steel', box: [6.1, -0.1, LV.L2, 12 - CW, -0.05, LV.L2 + RH] });
E.push({ id: 'RL', atom: '난간', mat: 'steel', box: [6.1, 6.05, LV.L2, 12 - CW, 6.1, LV.L2 + RH] });
E.push({ id: 'RL', atom: '난간', mat: 'steel', box: [12.05, CW, LV.L2, 12.1, 6 - CW, LV.L2 + RH] });
// 실 R1
E.push({ id: 'R1', atom: '실', mat: 'space', box: [0.1, 0.1, LV.L1, 5.9, 5.9, 3.4] });

// =====================================================================
// 3. 뷰 (정의서 §4 의 원본 칸)
// =====================================================================
const VIEWS = {
  'V-P1': { kind: 'plan', level: 'L1', cut_offset: 1.2, top: LV.L2, bottom: LV.L1, depth: LV.L1, scale: 100 },
  'V-P2': { kind: 'plan', level: 'L2', cut_offset: 1.2, top: LV.L3, bottom: LV.L2, depth: LV.L2, scale: 100 },
  'V-SB': { kind: 'section', line: [[2.45, -3], [2.45, 9]], look: 'right', name: 'B' }, // p0→p1 이 +y, 오른쪽 = +x (동쪽을 봄)
  'V-SC': { kind: 'section', line: [[12, 9], [12, -3]], look: 'right', name: 'C' }, // p0→p1 이 −y, 오른쪽 = −x (서쪽을 봄)
  'V-ES': { kind: 'elevation', line: [[-3, -3], [15, -3]], look: 'left', name: '남측', cut: false }, // 남쪽에서 북쪽을 봄
};
// 단면·입면 좌표계: 보는 방향 L, 화면 오른쪽 R = (L.y, −L.x), u = p·R, 깊이 = (p − p0)·L
function secFrame(v) {
  const [p0, p1] = v.line;
  const d = [p1[0] - p0[0], p1[1] - p0[1]];
  const n = Math.hypot(d[0], d[1]);
  const t = [d[0] / n, d[1] / n];
  const L = v.look === 'right' ? [t[1], -t[0]] : [-t[1], t[0]];
  const R = [L[1], -L[0]];
  return { p0, L, R };
}
// 상태 판정 (정의서 3-0절)
function stateOf(e, v, hOverride) {
  const [x0, y0, z0, x1, y1, z1] = e.box;
  if (v.kind === 'plan') {
    const h = LV[v.level] + (hOverride ?? v.cut_offset);
    if (z0 <= h + EPS && h < z1 - EPS && z0 < v.top - EPS) return '절단';
    if (z1 <= h + EPS && z1 >= v.depth - EPS) return '너머';
    if (z0 > h + EPS && z0 < v.top - EPS) return '머리 위';
    return '범위 밖';
  }
  const { p0, L } = secFrame(v);
  const ds = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => (x - p0[0]) * L[0] + (y - p0[1]) * L[1]);
  const dmin = Math.min(...ds), dmax = Math.max(...ds);
  if (v.cut !== false && dmin < -EPS && dmax > EPS) return '절단';
  if (dmin >= -EPS) return '너머';
  return '범위 밖';
}
const depthOf = (e, v) => {
  if (v.kind === 'plan') return -e.box[5]; // 높을수록 가깝다
  const { p0, L } = secFrame(v);
  const [x0, y0, , x1, y1] = e.box;
  return Math.min(...[[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => (x - p0[0]) * L[0] + (y - p0[1]) * L[1]));
};
// 2D 투영 사각형 [a0, b0, a1, b1]
function proj(e, v) {
  const [x0, y0, z0, x1, y1, z1] = e.box;
  if (v.kind === 'plan') return [x0, y0, x1, y1];
  const { R } = secFrame(v);
  const us = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => x * R[0] + y * R[1]);
  return [Math.min(...us), z0, Math.max(...us), z1];
}

// ---------- 사각형 합집합 윤곽 (#61 에서 가져옴) ----------
function unionLoops(boxes) {
  const xs = [...new Set(boxes.flatMap((b) => [b[0], b[2]]))].sort((a, b) => a - b);
  const ys = [...new Set(boxes.flatMap((b) => [b[1], b[3]]))].sort((a, b) => a - b);
  const filled = (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < ys.length - 1 &&
    boxes.some((b) => b[0] <= xs[i] + 1e-9 && b[2] >= xs[i + 1] - 1e-9 && b[1] <= ys[j] + 1e-9 && b[3] >= ys[j + 1] - 1e-9);
  const edges = [];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    if (!filled(i, j)) continue;
    if (!filled(i, j - 1)) edges.push([[xs[i], ys[j]], [xs[i + 1], ys[j]]]);
    if (!filled(i + 1, j)) edges.push([[xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]]]);
    if (!filled(i, j + 1)) edges.push([[xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]]);
    if (!filled(i - 1, j)) edges.push([[xs[i], ys[j + 1]], [xs[i], ys[j]]]);
  }
  const key = (p) => `${r2(p[0])},${r2(p[1])}`;
  const loops = [];
  const used = new Set();
  edges.forEach((e0, k0) => {
    if (used.has(k0)) return;
    const loop = [];
    let k = k0;
    while (k >= 0 && !used.has(k)) {
      used.add(k);
      loop.push(edges[k][0]);
      const end = key(edges[k][1]);
      k = edges.findIndex((e, kk) => !used.has(kk) && key(e[0]) === end);
    }
    const n = loop.length;
    loops.push(loop.filter((p, i) => {
      const a = loop[(i - 1 + n) % n], b = loop[(i + 1) % n];
      return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-9;
    }));
  });
  return loops;
}
const polyArea = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const inside = (p, b) => p[0] > b[0] + 1e-6 && p[0] < b[2] - 1e-6 && p[1] > b[1] + 1e-6 && p[1] < b[3] - 1e-6;
// 변 하나를 가리개 사각형들로 쪼개 보이는 조각만 남긴다(가려진 것은 그리지 않는다, D-002)
function visibleParts(a, b, occ) {
  const horiz = near(a[1], b[1]);
  const lo = horiz ? Math.min(a[0], b[0]) : Math.min(a[1], b[1]), hi = horiz ? Math.max(a[0], b[0]) : Math.max(a[1], b[1]);
  const cs = [...new Set([lo, hi, ...occ.flatMap((o) => horiz ? [o[0], o[2]] : [o[1], o[3]]).filter((c) => c > lo && c < hi)])].sort((p, q) => p - q);
  const out = [];
  for (let i = 0; i < cs.length - 1; i++) {
    const m = (cs[i] + cs[i + 1]) / 2;
    const pm = horiz ? [m, a[1]] : [a[0], m];
    if (occ.some((o) => inside(pm, o))) continue;
    const seg = horiz ? [[cs[i], a[1]], [cs[i + 1], a[1]]] : [[a[0], cs[i]], [a[0], cs[i + 1]]];
    const last = out.at(-1);
    if (last && near(last[1][0], seg[0][0]) && near(last[1][1], seg[0][1])) last[1] = seg[1]; else out.push(seg);
  }
  return out;
}
const VIEWNAME = { plan: '평면', section: '단면', elevation: '입면' };

// =====================================================================
// 4. 뷰 하나 그리기: 상태 판정 → 규칙표 role → 도형
// =====================================================================
function drawView(vid, opt = {}) {
  const v = VIEWS[vid];
  const vn = VIEWNAME[v.kind];
  const pool = opt.elements || E;
  const list = pool.filter((e) => !opt.only || opt.only.includes(e.id));
  const st = list.map((e) => ({ e, s: e.atom === '실' ? (stateOf(e, v, opt.h) === '절단' ? '해당 없음' : '범위 밖') : stateOf(e, v, opt.h) }));
  const shapes = [];
  const log = { cut: new Set(), beyond: new Set(), over: new Set(), loops: {}, rows: new Set() };
  // 절단: 규칙표 role 이 cut 이면 재료군별 합집합, opening 이면 그대로
  const cutRects = [];
  const groups = {};
  for (const { e, s } of st) {
    if (s !== '절단') continue;
    log.cut.add(e.id);
    const r = rule(e.atom, vn, '절단'); used.add(r.id); log.rows.add(r.id);
    const P = proj(e, v);
    if (r.role === 'cut') { (groups[e.mat] ||= []).push(P); cutRects.push(P); }
    else if (e.atom === '문' && v.kind === 'plan') shapes.push(...doorSymbol(e, opt.angle ?? 90));
    else if (r.role === 'opening') { shapes.push({ kind: 'polygon', points: rectPts(P), role: 'opening' }); cutRects.push(P); }
  }
  for (const [mat, rects] of Object.entries(groups)) {
    const loops = unionLoops(rects);
    for (const l of loops) if (polyArea(l) < 0) throw new Error(`${vid} ${mat}: 구멍 고리는 그리지 않는다(빌더 한계)`);
    log.loops[mat] = loops;
    for (const l of loops) shapes.push({ kind: 'polygon', points: l.map(([a, b]) => [r2(a), r2(b)]), role: 'cut' });
  }
  // 너머: 요소별 합집합 윤곽의 변 중 더 가까운 것에 덮이지 않은 조각
  const bey = st.filter((x) => x.s === '너머');
  const byId = {};
  for (const x of bey) (byId[x.e.id + '|' + x.e.atom] ||= []).push(x.e);
  for (const [k, es] of Object.entries(byId)) {
    const atom = k.split('|')[1];
    const r = rule(atom, vn, '너머'); used.add(r.id); log.rows.add(r.id);
    if (r.role === '-') continue;
    log.beyond.add(es[0].id);
    const d = Math.min(...es.map((e) => depthOf(e, v)));
    const occ = [...cutRects, ...bey.filter((x) => !es.includes(x.e) && depthOf(x.e, v) < d - 1e-6).map((x) => proj(x.e, v))];
    for (const l of unionLoops(es.map((e) => proj(e, v)))) {
      l.forEach((p, i) => {
        for (const seg of visibleParts(p, l[(i + 1) % l.length], occ)) shapes.push({ kind: 'polyline', points: seg.map(([a, b]) => [r2(a), r2(b)]), role: r.role });
      });
    }
  }
  for (const { e, s } of st) if (s === '머리 위') { log.over.add(e.id); const r = rule(e.atom, vn, '머리 위'); used.add(r.id); log.rows.add(r.id); if (opt.ghostOver) shapes.push({ kind: 'polygon', points: rectPts(proj(e, v)), role: 'ghost' }); }
  // 실
  for (const { e, s } of st) if (e.atom === '실' && s === '해당 없음') { const r = rule('실', vn, '해당 없음'); used.add(r.id); log.rows.add(r.id); const P = proj(e, v); shapes.unshift({ kind: 'polygon', points: rectPts(P), role: r.role }); if (!opt.noLabel) shapes.push(txt([(P[0] + P[2]) / 2, (P[1] + P[3]) / 2 + (v.kind === 'plan' ? -1.2 : 0.6)], e.id, { role: 'note' })); }
  return { shapes, log, v };
}
const rectPts = (P) => [[r2(P[0]), r2(P[1])], [r2(P[2]), r2(P[1])], [r2(P[2]), r2(P[3])], [r2(P[0]), r2(P[3])]];
const txt = (at, text, o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
// 평면 문 기호 (T37): 경첩 잼에서 swing 쪽으로 angle° 열린 문짝 + 1/4 원호
function doorSymbol(e, angle) {
  const o = e.op;
  const w = o.b - o.a;
  const ax = e.along === 'x';
  const c = ax ? (e.box[1] + e.box[4]) / 2 : (e.box[0] + e.box[3]) / 2;
  const sgn = o.swing.startsWith('-') ? -1 : 1;
  const H = ax ? [o.a, c] : [c, o.a]; // 경첩 점
  const P = (s, n) => (ax ? [H[0] + s, H[1] + n * sgn] : [H[0] + n * sgn, H[1] + s]);
  const th = (angle * Math.PI) / 180;
  const tip = P(w * Math.cos(th), w * Math.sin(th));
  const leaf = [P(0, 0), tip, P(w * Math.cos(th) - 0.04 * Math.sin(th), w * Math.sin(th) + 0.04 * Math.cos(th)), P(-0.04 * Math.sin(th), 0.04 * Math.cos(th))];
  const arc = [];
  for (let i = 0; i <= 12; i++) { const a = (th * i) / 12; arc.push(P(w * Math.cos(a), w * Math.sin(a))); }
  return [
    { kind: 'polygon', points: leaf.map(([a, b]) => [r2(a), r2(b)]), role: 'opening' },
    { kind: 'polyline', points: arc.reverse().map(([a, b]) => [r2(a), r2(b)]), role: 'opening' },
  ];
}

// =====================================================================
// 5. 검사
// =====================================================================
const P1 = drawView('V-P1'), P2 = drawView('V-P2'), SB = drawView('V-SB', { noLabel: true }), SC = drawView('V-SC', { noLabel: true });
const ids = (s) => [...s].sort().join(' ');
check('K1 V-P1(L1, h 1.20) 절단: 벽 넷·관통 기둥 둘·창 N1·문 D1 D2. 머리 위(그리지 않음): S1 S2 보 N2 와 벽 넷의 개구부 위 조각', 'C1 C2 D1 D2 N1 W1 W2 W3 W4 / B2A B2B N2 S1 S2 W1 W2 W3 W4',
  `${ids(P1.log.cut)} / ${ids(P1.log.over)}`, ids(P1.log.cut) === 'C1 C2 D1 D2 N1 W1 W2 W3 W4' && ids(P1.log.over) === 'B2A B2B N2 S1 S2 W1 W2 W3 W4');
check('K2 V-P2(L2, h 4.80) 절단: W4·기둥 둘. 너머: S1 S2 난간. 머리 위: S3 L3 보', 'C1 C2 W4 / RL S1 S2 / B3A B3B S3',
  `${ids(P2.log.cut)} / ${ids(P2.log.beyond)} / ${ids(P2.log.over)}`, ids(P2.log.cut) === 'C1 C2 W4' && ids(P2.log.beyond) === 'RL S1 S2' && ids(P2.log.over) === 'B3A B3B S3');
const sbMain = SB.log.loops.concrete.find((l) => l.some((p) => near(p[1], LV.L2)));
check('K3 V-SB: RC 벽 W1·W3 위끝 = S1 아랫면 3.40, 같은 재료군이라 한 윤곽(고리 3: 본체 + 문 아래·창 아래 조각), 문 D1 은 닫힌 문짝(높이 2.10)',
  '고리 3, 본체에 3.40 이음 없음, 문짝 2.10', `고리 ${SB.log.loops.concrete.length}, 본체 꼭짓점 ${sbMain.length}, 문짝 ${f2(OPS.D1.head - OPS.D1.sill)}`,
  SB.log.loops.concrete.length === 3 && !sbMain.some((p) => near(p[1], 3.4) && sbMain.filter((q) => near(q[1], 3.4)).length > 2) && SB.log.cut.has('D1') && SB.log.rows.has('T38'));
const colLoop = SC.log.loops.steel;
const deckLoops = SC.log.loops.composite;
const deckLen = deckLoops.map((l) => r2(Math.max(...l.map((p) => p[0])) - Math.min(...l.map((p) => p[0]))));
check('K4 V-SC(x 12): 철골 기둥 둘이 −0.15 → 7.20 한 윤곽으로 S2·S3 를 지나고, 데크 띠는 기둥 면 사이 5.70 (joins)', '기둥 고리 2 · 높이 7.35 / 데크 5.70 5.70',
  `기둥 고리 ${colLoop.length} · 높이 ${f2(Math.max(...colLoop[0].map((p) => p[1])) - Math.min(...colLoop[0].map((p) => p[1])))} / 데크 ${deckLen.map(f2).join(' ')}`,
  colLoop.length === 2 && colLoop.every((l) => l.length === 4) && deckLen.every((d) => near(d, 5.7)));
const P1h = drawView('V-P1', { h: 1.8 }), P2h = drawView('V-P2', { h: 1.0 });
check('K5 절단 높이를 바꾸면 상태가 바뀐다: L1 h 1.80 에서 높은 창 N2 머리 위 → 절단, L2 h 1.00 에서 난간 너머 → 절단', 'N2 절단 / RL 절단',
  `N2 ${P1h.log.cut.has('N2') ? '절단' : '아님'} / RL ${P2h.log.cut.has('RL') ? '절단' : '아님'}`, P1h.log.cut.has('N2') && !P1.log.cut.has('N2') && P2h.log.cut.has('RL') && !P2.log.cut.has('RL'));
const d1sym = doorSymbol(E.find((e) => e.id === 'D1'), 90)[0].points, d2sym = doorSymbol(E.find((e) => e.id === 'D2'), 90)[0].points;
check('K6 문 열림: 평면은 open_angle 90 으로 swing 쪽(피난 방향, 외부)에 문짝 끝, 단면은 0(닫힘)', 'D1 끝 y −0.90 / D2 끝 x +6.90 / 단면 T38',
  `D1 끝 y ${f2(d1sym[1][1])} / D2 끝 x +${f2(d2sym[1][0])} / 단면 ${SB.log.rows.has('T38') ? 'T38' : '-'}`, near(d1sym[1][1], -0.9) && near(d2sym[1][0], 6.9) && SB.log.rows.has('T38'));
const ATOMS = ['벽', '기둥', '보', '슬래브', '난간', '개구부', '창', '문', '실', '구역', '대지', '축', '레벨', '점 질서'];
const blanks = RULES.filter((r) => r.gaps.length);
check('K7 규칙표: 53행, 원자 열다섯(격자는 축 행을 따름) 모두 행이 있고, 빈칸 표시 행·빈칸 ID 수', `53행, 원자 14+격자, 빈칸 ${blanks.length}행, V ${GAPS.length}`,
  `${RULES.length}행, 원자 ${ATOMS.filter((a) => RULES.some((r) => r.atom === a)).length}+격자, 빈칸 ${blanks.length}행, V ${GAPS.length}`,
  RULES.length === 53 && ATOMS.every((a) => RULES.some((r) => r.atom === a)) && GAPS.length === 9 && /축 행/.test(DEF));

// =====================================================================
// 6. 도판
// =====================================================================
const shift = (s, dx, dy) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  if (o.textAt) o.textAt = m(o.textAt);
  return o;
};
// 평면 질서: 축(T48) + 기호
const planAxes = () => {
  const S = [];
  for (const [n, x] of [['1', 0], ['2', 6], ['3', 12]]) { S.push({ kind: 'polyline', points: [[x, -2.3], [x, 7.6]], role: 'axis' }); S.push({ kind: 'circle', at: [x, 8.1], r: 0.45, role: 'note' }); S.push(txt([x, 8.1], n)); }
  for (const [n, y] of [['A', 0], ['B', 6]]) { S.push({ kind: 'polyline', points: [[-2.3, y], [13.4, y]], role: 'axis' }); S.push({ kind: 'circle', at: [-2.8, y], r: 0.45, role: 'note' }); S.push(txt([-2.8, y], n)); }
  used.add('T48');
  return S;
};
// 단면 질서: 엇갈리는 축(T49) + 레벨(T50) + 대지(T46)
function secOrder(vid, uRange, extra = {}) {
  const v = VIEWS[vid];
  const { R } = secFrame(v);
  const S = [];
  const [u0, u1] = uRange;
  S.push({ kind: 'polygon', points: rectPts([u0 + 1.6, -0.9, u1, LV.GL]), role: roleOf('대지', '단면', '절단') });
  for (const [n, z] of [['L1', LV.L1], ['L2', LV.L2], ['L3', LV.L3]]) {
    S.push({ kind: 'polyline', points: [[u0 + 1.6, z], [u1, z]], role: roleOf('레벨', '단면', '해당 없음') });
    S.push(txt([u0 + 0.75, z + 0.3], n));
    S.push(txt([u0 + 0.75, z - 0.3], `${z >= 0 ? '+' : ''}${f2(z)}`));
  }
  S.push(txt([u1 - 0.6, LV.GL - 0.45], 'GL', { role: 'note' }));
  const axes = extra.axes || [];
  for (const [n, x, y] of axes) {
    const u = x * R[0] + y * R[1];
    S.push({ kind: 'polyline', points: [[r2(u), -1.6], [r2(u), 8.0]], role: roleOf('축', '단면', '해당 없음') });
    S.push({ kind: 'circle', at: [r2(u), -2.1], r: 0.45, role: 'note' });
    S.push(txt([u, -2.1], n));
  }
  return S;
}
// 평면 위 절단 위치선 (T52)
const secMark = (x, y0, y1, look, name) => {
  used.add('T52');
  const s = look === '+x' ? 1 : -1;
  return [
    { kind: 'polyline', points: [[x, y0], [x, y1]], role: 'note' },
    { kind: 'arrow', points: [[x, y0 + 0.2], [x + 0.9 * s, y0 + 0.2]], role: 'accent' },
    { kind: 'arrow', points: [[x, y1 - 0.2], [x + 0.9 * s, y1 - 0.2]], role: 'accent' },
    txt([x - 0.45 * s, y0 - 0.1], name, { role: 'accent' }),
    txt([x - 0.45 * s, y1 + 0.1], name, { role: 'accent' }),
  ];
};

// F1 (Q1): 뷰의 원본 칸. (a) 평면 뷰 둘의 범위를 단면 B 위에 (b) 단면 뷰 둘을 평면 위에
const SBghost = drawView('V-SB', { ghostOver: false });
const ghostify = (shapes) => shapes.filter((s) => ['polygon', 'polyline'].includes(s.kind)).map((s) => ({ ...s, role: 'ghost' }));
const uSB = [-9, 1.6];
const planes = (lv, z0, h, top, x0, x1, o = {}) => [
  { kind: 'polyline', points: [[x0, z0 + h], [x1, z0 + h]], role: 'accent' },
  txt([x1 + 0.2, z0 + h], `${lv} 절단 +${f2(h)}`, { anchor: 'start', role: 'accent' }),
  ...(o.top ? [txt([x1 + 0.2, top - 0.3], o.top, { anchor: 'start', role: 'note' })] : []),
  ...(o.bottom ? [txt([x1 + 0.2, z0 + 0.3], o.bottom, { anchor: 'start', role: 'note' })] : []),
];
const F1a = [
  ...ghostify(SBghost.shapes),
  ...secOrder('V-SB', uSB).filter((s) => s.role !== 'cut'),
  { kind: 'polygon', points: rectPts([-6.3, LV.L1, 0.3, LV.L2]), role: 'zone' },
  ...planes('V-P1', LV.L1, 1.2, LV.L2, -6.3, 0.3, { bottom: '아래 = 깊이 0.00' }),
  ...planes('V-P2', LV.L2, 1.2, LV.L3, -6.3, 0.3, { top: '위 경계 7.20', bottom: 'P1 위 = P2 아래 3.60' }),
  { kind: 'polyline', points: [[-6.3, LV.L2 + 1.2], [0.3, LV.L2 + 1.2]], role: 'accent' },
];
const F1b = [
  ...ghostify(P1.shapes),
  ...planAxes(),
  ...secMark(2.45, -1.6, 7.2, '+x', 'B'),
  { kind: 'polygon', points: rectPts([2.55, -1.2, 13.4, 6.8]), role: 'zone' },
  ...secMark(12, -1.6, 7.2, '-x', 'C'),
  txt([8.0, -2.0], '깊이: 모델 끝', { role: 'note' }),
];

// F2 (Q2): 규칙표 덮음표 — 원자 × 뷰. 칸 = 행이 있음 / 빈칸 있음 / 행 없음
const MATRIX_ROWS = [...ATOMS.slice(0, 12), '격자', ...ATOMS.slice(12), '뷰(단면·입면)'];
const F2 = [];
const CX = [6.2, 10.6, 15.0], CWD = 4.2, RH2 = 0.86;
['평면', '단면', '입면'].forEach((vn, j) => F2.push(txt([CX[j] + CWD / 2, MATRIX_ROWS.length * RH2 + 0.55], vn)));
MATRIX_ROWS.forEach((atom, i) => {
  const y = (MATRIX_ROWS.length - 1 - i) * RH2;
  F2.push(txt([0.2, y + RH2 / 2], atom, { anchor: 'start' }));
  ['평면', '단면', '입면'].forEach((vn, j) => {
    const rows = atom === '격자' ? [] : RULES.filter((r) => r.atom === atom && r.views.includes(vn));
    const gaps = [...new Set(rows.flatMap((r) => r.gaps))];
    const allNone = rows.length && rows.every((r) => r.role === '-' && !r.gaps.length);
    const role = atom === '격자' ? 'ghost' : !rows.length ? 'ghost' : gaps.length ? 'zone' : allNone ? 'ghost' : 'mass';
    const box = [CX[j] + 0.08, y + 0.08, CX[j] + CWD - 0.08, y + RH2 - 0.08];
    F2.push({ kind: 'polygon', points: rectPts(box), role });
    const label = atom === '격자' ? '= 축' : !rows.length ? '행 없음' : gaps.length ? gaps.join(' ') : `${rows.length}행`;
    F2.push(txt([(box[0] + box[2]) / 2, y + RH2 / 2], label, { role: gaps.length ? 'accent' : 'note' }));
  });
});

// F3 (Q2): 시험 장면 평면 셋 (L1, L1 머리 위, L2)
const pad = (shapes) => shapes.map((s) => shift(s, 3.6, 2.8));
const labelP1 = [txt([9.6, 4.6], '외부 (필로티)', { role: 'note' }), txt([3.4, -0.6], 'D1', { role: 'note' }), txt([7.4, 2.1], 'D2', { role: 'note' }), txt([3.0, 6.75], 'N1', { role: 'note' }), txt([12.9, 0.7], 'C1', { role: 'note' })];
const F3a = pad([...P1.shapes, ...planAxes(), ...labelP1, txt([3, -1.9], 'L1 · h +1.20', { role: 'accent' })]);
const P1g = drawView('V-P1', { ghostOver: true, noLabel: true });
const F3b = pad([...P1g.shapes.filter((s) => s.role === 'ghost' || s.role === 'cut'), ...planAxes(), txt([-0.9, 3.0], 'N2', { role: 'note' }), txt([9, 3.0], 'S2 · 보', { role: 'note' }), txt([3, 3.0], 'S1', { role: 'note' }), txt([6, -1.9], '머리 위: 그리지 않음 (V1)', { role: 'accent' })]);
const F3c = pad([...P2.shapes, ...planAxes(), txt([3, 3.0], 'S1 (너머)', { role: 'note' }), txt([9, 3.0], '로지아 · S2', { role: 'note' }), txt([9, 6.75], '난간', { role: 'note' }), txt([9, -1.9], 'L2 · h +4.80', { role: 'accent' })]);

// F4 (Q3): 단면 둘
const F4a = [...secOrder('V-SB', uSB, { axes: [['A', 0, 0], ['B', 0, 6]] }), ...SB.shapes, txt([0.5, 1.0], 'D1 닫힘', { role: 'accent', anchor: 'start' }), txt([-4.6, 1.2], 'R1', { role: 'note' }), txt([-3.0, 4.6], 'W4 · S3 (너머)', { role: 'note' }), txt([-6.6, 1.5], 'N1', { role: 'note' })].map((s) => shift(s, 9.6, 2.6));
const uSC = [-1.6, 9];
const F4b = [...secOrder('V-SC', uSC, { axes: [['A', 12, 0], ['B', 12, 6]] }), ...SC.shapes, txt([3, 4.3], 'S2 데크', { role: 'note' }), txt([3, 7.6], 'S3', { role: 'note' }), txt([-0.8, 5.4], 'C1', { role: 'note' }), txt([3, 1.0], 'W4 · D2 (너머)', { role: 'note' })].map((s) => shift(s, 1.6, 2.6));

// F5 (Q3): 문 D1 한 짝을 세 뷰로 (평면 90° / 단면 0° / 입면 삼각형)
const only = ['W1', 'D1'];
const P1d = drawView('V-P1', { only });
const crop = (shapes, x0, x1) => shapes.filter((s) => (s.points || [s.at]).every((p) => p[0] >= x0 - 1e-6 && p[0] <= x1 + 1e-6));
const F5a = P1d.shapes.map((s) => shift(s, 0.3, 2.2)).concat([txt([2.75, 3.6], 'open_angle 90', { role: 'accent' }), txt([2.75, 0.6], '외부 (피난 방향)', { role: 'note' })]);
const S1part = { id: 'S1', atom: '슬래브', mat: 'concrete', box: [-0.1, -0.1, LV.L2 - SLAB, 5.9, 1.6, LV.L2] };
const SBd = drawView('V-SB', { elements: [...E.filter((e) => ['W1', 'D1'].includes(e.id)), S1part], noLabel: true });
const F5b = SBd.shapes.map((s) => shift(s, 2.4, 0.4)).concat([
  { kind: 'polygon', points: rectPts([0.6, -0.5, 4.6, LV.GL]).map((p) => [p[0], r2(p[1] + 0.4)]), role: 'cut' },
  txt([2.4, 4.6], 'open_angle 0', { role: 'accent' }), txt([3.6, 1.4], '밖', { role: 'note' }), txt([1.2, 1.4], '안', { role: 'note' })]);
// 입면: 남쪽에서 본 W1 바깥 면과 D1 (T32·T40), 열림 삼각형(V6: note 로 대신)
const ES = VIEWS['V-ES'];
const elev = [
  { kind: 'polygon', points: rectPts([0.1, LV.GL, 5.4, 3.6]), role: roleOf('벽', '입면', '너머') },
  { kind: 'polygon', points: rectPts([2.0, 0, 2.9, 2.1]), role: roleOf('문', '입면', '너머') },
  { kind: 'polyline', points: [[2.9, 0], [2.0, 1.05], [2.9, 2.1]], role: 'note' },
  { kind: 'polygon', points: rectPts([-0.4, -0.5, 5.8, LV.GL]), role: roleOf('대지', '입면', '너머') },
];
const F5c = elev.map((s) => shift(s, 0.4, 0.8)).concat([txt([3.2, 5.0], '삼각형 꼭짓점 = 경첩', { role: 'accent' })]);

// F6 (Q1·Q3): 절단 높이는 뷰의 원본 칸이다 — h 를 바꾸면 상태가 바뀐다
const F6a = pad(crop([...P1.shapes, ...planAxes()], -3.4, 6.2).concat([txt([3, -1.9], 'L1 · h 1.20', { role: 'accent' }), txt([-0.9, 3.0], 'N2', { role: 'note' })]));
const F6b = pad(crop([...P1h.shapes, ...planAxes()], -3.4, 6.2).concat([txt([3, -1.9], 'L1 · h 1.80', { role: 'accent' }), txt([-0.9, 3.0], 'N2', { role: 'accent' })]));
const F6c = pad(crop([...P2h.shapes, ...planAxes()], 5.0, 13.6).concat([txt([9, -1.9], 'L2 · h 1.00', { role: 'accent' }), txt([9, 6.75], '난간 절단', { role: 'accent' })])).map((s) => shift(s, -5.6, 0));

const figures = [
  { id: 'F1', view: 'section', wide: true, caption: `그림 1. 뷰의 원본 칸(정의서 §4). (a) 평면 뷰는 레벨에 붙는 네 면이다: 아래 경계(= 깊이), 절단면(레벨 + 1.20), 위 경계(위 레벨). 흐린 선은 단면 B 의 모델이고, 파란 선은 V-P1·V-P2 의 절단면, 채운 띠는 V-P1 의 범위다 [C1, C2, C7, C15]. (b) 단면 뷰는 절단선 하나와 보는 방향, 깊이다. 평면 위에 절단 위치선 B(동쪽을 봄)와 C(서쪽을 봄)를 그렸고, 채운 상자는 B 의 깊이(모델 끝까지)다 [C8, C9, C14]. 도구 문서의 그림을 옮기지 않고 장면 S63 에서 다시 그렸다.`, panels: [
    { title: '평면 뷰 범위', width: 16.5, height: 10.6, shapes: F1a.map((s) => shift(s, 9.6, 2.0)) },
    { title: '단면 뷰 절단선', width: 18.4, height: 12.4, shapes: F1b.map((s) => shift(s, 3.6, 2.8)) },
  ] },
  { id: 'F2', view: 'diagram', wide: true, width: 19.6, height: MATRIX_ROWS.length * RH2 + 1.2, caption: `그림 2. 표현 규칙표 v0(정의서 3-1절, ${RULES.length}행)이 원자 × 뷰를 얼마나 덮는가. 회색 칸은 규칙이 다 있는 칸(행 수), 파란 칸은 빈칸 표시 □ 가 있는 칸(빈칸 ID), 흐린 칸은 행이 없거나 '그리지 않는다'만 있는 칸이다. 빈칸 표시가 있는 행은 ${blanks.length}개, 빈칸 ID 는 V1~V${GAPS.length} 이다(K7). 가장 넓게 걸린 빈칸은 V1(머리 위)과 V2(깊이 단계)다 [C23, C24, C16]. 점 질서 행은 #62 를 기다린다(V9). 표는 정의서에서 스크립트가 읽어 그렸다.`, shapes: F2.map((s) => shift(s, 0, 0.1)) },
  { id: 'F3', view: 'plan', wide: true, caption: `그림 3. 시험 장면 S63 의 평면 둘(같은 축척). 모든 선은 뷰가 원자마다 정한 상태와 규칙표의 role 로 그렸다. (a) V-P1(L1, h +1.20): RC 벽 넷은 한 윤곽의 포셰(T01), 철골 기둥 둘은 절단(T07), 창 N1 은 틀 선(T33), 문 D1·D2 는 90° 문짝과 호(T37). 높은 창 N2(하단 1.60)는 절단되지 않아 W2 포셰가 이어진다 (K1). (b) 같은 뷰에서 머리 위로 판정되어 그리지 않은 것: S1·S2·보·N2 머리 (흐린 선, 빈칸 V1) [C23]. (c) V-P2(L2, h +4.80): 로지아 뒷벽 W4 와 관통 기둥이 절단되고, S1 지붕과 S2 데크·난간(위끝 4.70)은 너머다 (K2). 데크는 기둥 자리가 홈으로 빠지고(joins) 그 변은 기둥 포셰에 덮인다 [C29].`, panels: [
    { title: 'L1 평면', width: 17.2, height: 11.8, shapes: F3a },
    { title: 'L1 머리 위', width: 17.2, height: 11.8, shapes: F3b },
    { title: 'L2 평면', width: 17.2, height: 11.8, shapes: F3c },
  ] },
  { id: 'F4', view: 'section', wide: true, caption: `그림 4. 같은 장면의 단면 둘(같은 축척). (a) V-SB(x 2.45, 동쪽을 봄): RC 벽 W1·W3 은 위끝이 S1 아랫면 3.40 이고 같은 재료군이라 판과 한 포셰다(이음 선 없음) [C30]. 문 D1 은 닫힌 문짝으로 잘린다(T38) [C25]. 너머로 로지아 뒷벽 W4 와 그 위 S3 가 보이고, 가려진 부분은 그리지 않았다. (b) V-SC(x 12.00, 서쪽을 봄): 철골 기둥 C1·C2 가 데크 S2·S3 를 지나 L3 까지 한 띠로 서고(관통, 쌍 표 steel × composite) [C28], 데크 띠는 기둥 면 사이 5.70 에서 끝난다(joins) [C29] (K3, K4). 기둥과 데크의 경계는 재료 경계선(가는 선)이어야 하지만 빌더에 그 선이 없어 굵게 남았다(빈칸 V3).`, panels: [
    { title: '단면 B (RC)', width: 13.6, height: 11.6, shapes: F4a },
    { title: '단면 C (철골 관통)', width: 13.6, height: 11.6, shapes: F4b },
  ] },
  { id: 'F5', view: 'plan', wide: true, caption: `그림 5. 문 D1 한 짝을 세 뷰로. (a) 평면: open_angle 90, 문짝이 swing 쪽(국소 +Y = 피난 방향, 여기서는 외부 남쪽)으로 열리고 끝이 1/4 호를 그린다(T37) [C26]. (b) 단면 B: open_angle 0, 닫힌 문짝을 자른 얇은 띠(T38), 문 위 벽 조각은 벽의 포셰다 [C25]. (c) 남측 입면: 개구부 윤곽과 열림 삼각형(꼭짓점이 경첩 쪽, T40). 삼각형을 그릴 기호선 role 이 없어 가는 주석선으로 그렸고, 문이 열리는 쪽에서 본 입면에만 그린다는 것은 추정이다(빈칸 V6) [C18, C43]. 문짝 각은 문의 속성이 아니라 뷰의 fill_state 칸이 고른다.`, panels: [
    { title: '평면 90°', width: 6.6, height: 5.6, shapes: F5a },
    { title: '단면 0°', width: 6.6, height: 5.6, shapes: F5b },
    { title: '입면 삼각형', width: 6.6, height: 5.6, shapes: F5c },
  ] },
  { id: 'F6', view: 'plan', wide: true, caption: `그림 6. 절단 높이는 뷰의 원본 칸이고, 바꾸면 같은 모델이 다르게 그려진다 (K5). (a) L1 h 1.20: 높은 창 N2(하단 1.60)는 절단되지 않아 W2 포셰가 이어진다. (b) L1 h 1.80: N2 가 절단되어 포셰가 끊기고 틀 선이 생긴다. (c) L2 h 1.00(= +4.60): 난간(위끝 +4.70)이 너머에서 절단으로 바뀐다. 도구마다 경계값과 예외가 다르다(Revit 은 2 m 미만 벽을 자르지 않는다) [C3]. v0.1 은 예외 없이 z0 ≤ h < z1 이면 절단으로 둔다(빈칸 V4).`, panels: [
    { title: 'L1 h 1.20', width: 10.0, height: 11.8, shapes: F6a },
    { title: 'L1 h 1.80', width: 10.0, height: 11.8, shapes: F6b },
    { title: 'L2 h 1.00', width: 10.0, height: 11.8, shapes: F6c },
  ] },
];

// ---------- data.json ----------
const article = load(join(DIR, 'article.json'));
// 규칙표 부록(보고서 본문 표 1): 정의서 표를 그대로 옮긴다
const tableRows = RULES.map((r) => [r.id, r.atom, r.views.join('·'), r.state, r.line, r.poche, r.symbol, r.role, r.gaps.length ? r.gaps.join(' ') : '']);
const gapRows = GAPS.map((g) => [g.id, g.text, g.rows, g.now]);
const vars = { '{{nRules}}': RULES.length, '{{nBlankRows}}': blanks.length, '{{nGaps}}': GAPS.length, '{{nChecks}}': checks.length, '{{nUsed}}': used.size };
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
for (const s of data.sections) s.body = s.body.map((b) => {
  if (b && b.table === 'RULES') return { table: { caption: `표 1. 표현 규칙표 v0 (원본: research/elements/EL-X-view.md 3-1절, ${RULES.length}행). 마지막 칸이 빈칸 ID 다. 선·포셰·기호 칸의 □ 표시는 원본 그대로다.`, head: ['#', '원자', '뷰', '상태', '선', '포셰', '기호·문자', 'role', '빈칸'], rows: tableRows } };
  if (b && b.table === 'GAPS') return { table: { caption: `표 2. 빈칸 목록 V1~V${GAPS.length} (원본: 정의서 3-2절).`, head: ['ID', '빈칸', '걸린 행', '지금 하는 일'], rows: gapRows } };
  return b;
});
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
const logOut = (d) => ({ cut: [...d.log.cut].sort(), beyond: [...d.log.beyond].sort(), overhead: [...d.log.over].sort(), rows: [...d.log.rows].sort() });
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  checks, views: VIEWS,
  states: { 'V-P1': logOut(P1), 'V-P2': logOut(P2), 'V-SB': logOut(SB), 'V-SC': logOut(SC), 'V-P1 h1.80': logOut(P1h), 'V-P2 h1.00': logOut(P2h) },
  rules_used: [...used].sort(), rules_total: RULES.length, blank_rows: blanks.map((r) => r.id), gaps: GAPS.map((g) => g.id),
}, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
