#!/usr/bin/env node
// #148 도판·표·검사 생성: 기록 한 벌(building.mjs) → 평면·단면·입면(F1), 세 도면 맞춤 상세(F2), 하나만 바꾼 판 셋의 단면(F3)·입면(F4),
// 부딪친 자리 그림(F5), 3D 뷰어(F6). 세 도면이 같은 자리인지, 부재가 겹치거나 뜨지 않는지 검사해 results.json 에 적는다.
// 엔진이 아니다. 보고서 도판 파이프라인이다. 외부 의존성 없음.
// 사용법: node research/reports/2026-12-27-one-building-merge/gen.mjs  (그 뒤 node scripts/report/build.mjs <폴더>)
// 좌표는 m, y 위쪽이 +. 평면은 북쪽이 위, 단면은 x = 2.0 에서 서쪽을 본 것(왼쪽이 남), 입면은 남면.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, VARIANTS, GRID, FLOORS, PARAPET, CORE, PLAN_CUT, G, PRESET, build, r3, structure } from './building.mjs';
import { article } from './text.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const EPS = 1e-6;
const SEC_X = 2.0; // 단면 자리: 첫 칸 첫 창의 가운데
const COURSE = PRESET.M2.unit[1];

// ---------- 그리기 원소 ----------
// { t: 'rect', r: [x0,y0,x1,y1], role, label?, tag? } / { t: 'line', p: [[x,y],[x,y]], role, tag? } / { t: 'text', at, text, anchor? } / { t: 'dim', a, b, off, text? }
const R = (r, role, o = {}) => ({ t: 'rect', r: r.map(r3), role, ...o });
const Ln = (p, role, o = {}) => ({ t: 'line', p: p.map(([x, y]) => [r3(x), r3(y)]), role, ...o });
const Tx = (at, text, o = {}) => ({ t: 'text', at, text, ...o });
const Dm = (a, b, off, text) => ({ t: 'dim', a, b, off, text });
const ROLE = { column: 'cut', core: 'cut', back: 'cut', brick: 'cut', ins: 'space', slab: 'cut', beam: 'cut', drop: 'cut', footing: 'cut', glass: 'opening' };

// 창 둘레 그늘(45도 볕, 위와 왼쪽에 폭 d). 빗금 선
function hatch(x0, y0, x1, y1, step = 0.12) {
  const out = []; if (x1 - x0 < 0.005 || y1 - y0 < 0.005) return out;
  for (let c = Math.ceil((y0 - x1) / step) * step; c <= y1 - x0; c += step) {
    const ax = Math.max(x0, y0 - c), bx = Math.min(x1, y1 - c);
    if (bx - ax > 0.004) out.push(Ln([[ax, ax + c], [bx, bx + c]], 'note'));
  }
  return out;
}

// 평면: z = zc 에서 자른 상자
function planPrims(B, zc) {
  const out = [];
  for (const b of B.boxes) if (b.kind !== 'glass0' && b.z[0] < zc - EPS && b.z[1] > zc + EPS && ROLE[b.kind])
    out.push(R([b.x[0], b.y[0], b.x[1], b.y[1]], ROLE[b.kind], { tag: b.kind, face: b.face }));
  return out;
}
// 단면: x = xs 에서 자르고 서쪽을 본다(가로 = y, 세로 = z). 너머는 x 가 더 작은 것
function sectionPrims(B, xs, depth = 9) {
  const cut = [], beyond = [];
  for (const b of B.boxes) {
    if (b.kind === 'glass0' || !ROLE[b.kind]) continue;
    if (b.x[0] < xs - EPS && b.x[1] > xs + EPS) cut.push(R([b.y[0], b.z[0], b.y[1], b.z[1]], ROLE[b.kind], { tag: b.kind, face: b.face }));
    else if (b.x[1] <= xs + EPS && b.x[1] > xs - depth && ['column', 'beam', 'drop', 'back', 'glass'].includes(b.kind)) beyond.push(R([b.y[0], b.z[0], b.y[1], b.z[1]], 'beyond', { tag: 'beyond-' + b.kind }));
  }
  return [...beyond, ...cut];
}
// 남면 입면: 겉면 윤곽, 창, 그늘, 층 줄(벽돌 받침의 연질 줄눈 / 금속 판 가로 줄눈), 인방, 판 줄눈
function elevPrims(B) {
  const { sk, levels, roof, wins, v } = B, o = sk.off, L = GRID.L, top = roof + PARAPET, out = [];
  out.push(R([-o, G, L + o, top], 'beyond', { tag: 'face' }));
  out.push(Ln([[-o - 1.2, G], [L + o + 1.2, G]], 'cut')); // 땅
  const sw = wins.filter((w) => w.face === 'S');
  const zAbs = (w) => [w.z[0] + levels[w.floor - 1], w.z[1] + levels[w.floor - 1]];
  // 층 줄: 벽돌은 층마다 받침 쇠(연질 줄눈), 금속 판은 층마다 가로 줄눈
  for (const z of [...levels.slice(1), roof]) out.push(Ln([[-o, z], [L + o, z]], 'beyond', { tag: 'floorjoint' }));
  for (const w of sw) {
    const [z0, z1] = zAbs(w), [x0, x1] = w.u;
    out.push(R([x0, z0, x1, z1], 'opening', { tag: 'win', floor: w.floor }));
    out.push(...hatch(x0, z1 - sk.d, x1, z1), ...hatch(x0, z0, x0 + sk.d, z1 - sk.d));
    if (sk.p.id === 'M2') out.push(R([x0 - 0.1, z1, x1 + 0.1, z1 + 0.067 * 3], 'beyond', { tag: 'lintel' })); // 인방(세워 쌓기 세 켜 높이)
    if (w.u[1] - w.u[0] > 4) for (let x = 2; x < L; x += 2) out.push(Ln([[x, z0], [x, z1]], 'opening')); // 띠창 멀리언
  }
  if (sk.p.id === 'M4') { // 판이 창을 따른다: 창 사이 벽을 1.5 이하로 고르게 나눈다
    for (let f = 1; f <= 5; f++) {
      const ws = sw.filter((w) => w.floor === f).sort((a, b) => a.u[0] - b.u[0]);
      const edges = [-o, ...ws.flatMap((w) => w.u), L + o];
      const z0 = f === 1 ? G : levels[f - 1], z1 = f === 5 ? top : levels[f];
      for (let i = 0; i < edges.length; i += 2) { const a = edges[i], b = edges[i + 1], n = Math.ceil((b - a) / 1.5 - 1e-9);
        for (let j = 1; j < n; j++) out.push(Ln([[a + (b - a) * j / n, z0], [a + (b - a) * j / n, z1]], 'beyond')); }
      for (const w of ws.slice(0, 1)) for (const z of zAbs(w)) out.push(Ln([[-o, z], [L + o, z]], 'beyond'));
    }
  }
  return out;
}

// 창 하나 둘레의 벽돌 켜(상세용): 세 켜마다 한 줄, 창 칸은 뺀다
function coursePrims(B, x0, x1, z0, z1) {
  const out = [], { levels, wins } = B; const sw = wins.filter((w) => w.face === 'S');
  for (let f = 0; f < 5; f++) {
    const fl = levels[f], n = Math.round(FLOORS[f] / COURSE);
    for (let i = 3; i < n; i += 3) {
      const z = r3(fl + i * COURSE); if (z < z0 || z > z1) continue;
      const holes = sw.filter((w) => w.floor === f + 1 && w.z[0] + fl < z && w.z[1] + fl > z).map((w) => w.u);
      let iv = [[x0, x1]]; for (const [a, b] of holes) iv = iv.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([m, k]) => k - m > EPS));
      for (const [a, b] of iv) out.push(Ln([[a, z], [b, z]], 'ghost'));
    }
  }
  return out;
}

// ---------- 원소 → 도형(창 자르기, 옮기기) ----------
const clipRect = (r, W) => { const q = [Math.max(r[0], W[0]), Math.max(r[1], W[1]), Math.min(r[2], W[2]), Math.min(r[3], W[3])]; return q[2] - q[0] > EPS && q[3] - q[1] > EPS ? q : null; };
function clipLine([[ax, ay], [bx, by]], W) { // 가로·세로·사선 선분을 사각 창으로 자른다(Liang–Barsky)
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - W[0]], [dx, W[2] - ax], [-dy, ay - W[1]], [dy, W[3] - ay]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return null; continue; }
    const t = q / p; if (p < 0) { if (t > t1) return null; t0 = Math.max(t0, t); } else { if (t < t0) return null; t1 = Math.min(t1, t); }
  }
  return t1 - t0 > 1e-9 ? [[ax + dx * t0, ay + dy * t0], [ax + dx * t1, ay + dy * t1]] : null;
}
function shapesOf(prims, W, sh = [0, 0]) {
  const mv = ([x, y]) => [r3(x + sh[0]), r3(y + sh[1])], out = [];
  for (const p of prims) {
    if (p.t === 'rect') { const q = W ? clipRect(p.r, W) : p.r; if (!q) continue; const pts = [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]].map(mv); out.push({ kind: 'polygon', points: pts, role: p.role, ...(p.label ? { label: p.label } : {}), ...(p.labelAt ? { labelAt: mv(p.labelAt) } : {}) }); }
    else if (p.t === 'line') { const q = W ? clipLine(p.p, W) : p.p; if (!q) continue; out.push({ kind: 'polyline', points: q.map(mv), role: p.role }); }
    else if (p.t === 'text') { if (W && (p.at[0] < W[0] || p.at[0] > W[2] || p.at[1] < W[1] || p.at[1] > W[3])) continue; out.push({ kind: 'text', at: mv(p.at), text: p.text, size: p.size || 's', role: 'note', ...(p.anchor ? { anchor: p.anchor } : {}) }); }
    else if (p.t === 'dim') out.push({ kind: 'dim', points: [mv(p.a), mv(p.b)], offset: p.off, ...(p.text ? { text: p.text } : {}) });
    else if (p.t === 'axis') { const q = W ? clipLine(p.p, W) : p.p; if (!q) continue; out.push({ kind: 'polyline', points: q.map(mv), role: 'axis' }); }
  }
  return out;
}

// ---------- 바탕 건물 ----------
const B0 = build(BASE, { nominal: true });
const B = VARIANTS.map((v) => build(v));
const lv = B0.levels, roof = B0.roof, off0 = B0.sk.off, L = GRID.L, WD = GRID.W;
const zc2 = lv[1] + PLAN_CUT;

// ---------- 검사 1: 세 도면이 같은 자리인가 ----------
function threeDrawingCheck(Bv) {
  const P = planPrims(Bv, Bv.levels[1] + PLAN_CUT), S = sectionPrims(Bv, SEC_X), E = elevPrims(Bv), res = [];
  const ok = (name, a, b, tol = 0.001) => { const pass = Array.isArray(a) ? a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol) : Math.abs(a - b) <= tol; res.push({ name, plan_or_section: a, other: b, pass }); return pass; };
  const southOf = (prims, tag, axis) => prims.filter((p) => p.t === 'rect' && p.tag === tag && p.face === 'S');
  // 평면: 남쪽 벽 겹. x 가 SEC_X 를 지나는 조각
  const at = (prims, tag, xLo, xHi) => southOf(prims, tag).filter((p) => p.r[0] <= xLo && p.r[2] >= xHi);
  // 평면에서 x = 0.5(창 밖 벽)의 겉면·안면, 단면에서 2층 창 아래 벽의 겉면·안면
  const Pw = planPrims(Bv, Bv.levels[1] + 0.5); // 벽 두께는 창대 아래(0.5)에서 잰다: 띠창이면 1.2 높이에 벽이 없다
  const pb = southOf(Pw, 'brick'), pk = southOf(Pw, 'back');
  const sOut = Math.min(...pb.map((p) => p.r[1])), sIn = Math.max(...pk.map((p) => p.r[3]));
  const secB = S.filter((p) => p.tag === 'brick' && p.face === 'S' && p.r[1] >= Bv.levels[1] - EPS && p.r[3] <= Bv.levels[2] + EPS);
  const secK = S.filter((p) => p.tag === 'back' && p.face === 'S' && p.r[1] >= Bv.levels[1] - EPS && p.r[3] <= Bv.levels[2] + EPS);
  ok('벽 겉면 y (평면 = 단면)', sOut, Math.min(...secB.map((p) => p.r[0])));
  ok('벽 안면 y (평면 = 단면)', sIn, Math.max(...secK.map((p) => p.r[2])));
  ok('벽 두께 (평면 = 단면 = 구법 합)', r3(sIn - sOut), r3(Bv.sk.total));
  const pg = southOf(P, 'glass'), sg = S.filter((p) => p.tag === 'glass' && p.face === 'S');
  ok('창 깊이: 유리 y (평면 = 단면)', pg.length ? pg[0].r[1] : NaN, sg.length ? sg[0].r[0] : NaN);
  ok('창 깊이 (평면) = 구법 프리셋 d', r3((pg.length ? pg[0].r[1] : NaN) - sOut), Bv.sk.d);
  // 창 가장자리 x: 평면(2층 유리 조각) = 입면(2층 창)
  const px = pg.flatMap((p) => [p.r[0], p.r[2]]).sort((a, b) => a - b);
  const ew = E.filter((p) => p.tag === 'win' && p.floor === 2);
  ok('2층 창 가장자리 x (평면 = 입면)', px, ew.flatMap((p) => [p.r[0], p.r[2]]).sort((a, b) => a - b));
  // 창대·창 머리 z: 단면(2층 유리) = 입면
  const sz = sg.filter((p) => p.r[1] >= Bv.levels[1] - EPS && p.r[3] <= Bv.levels[2] + EPS);
  ok('2층 창대·창 머리 z (단면 = 입면)', sz.length ? [sz[0].r[1], sz[0].r[3]] : [], ew.length ? [ew[0].r[1], ew[0].r[3]] : []);
  // 줄눈: 창대·창 머리가 벽돌 켜 위에 있나(M2), 층높이가 켜의 배수인가
  if (Bv.sk.p.id === 'M2') {
    const allS = Bv.wins.filter((w) => w.face === 'S');
    const onCourse = allS.every((w) => w.z.every((z) => Math.abs(z / COURSE - Math.round(z / COURSE)) < 1e-3));
    res.push({ name: '줄눈: 남면 창대·창 머리가 모두 켜 위(K1, 세로)', pass: onCourse, plan_or_section: `${allS.length}창`, other: '' });
    const xOn = Bv.wins.every((w) => w.u.every((u) => Math.abs((u + Bv.sk.off) / 0.2 - Math.round((u + Bv.sk.off) / 0.2)) < 1e-3));
    res.push({ name: '줄눈: 모든 창 가장자리가 벽돌 0.2 위(K1, 가로)', pass: xOn, plan_or_section: `${Bv.wins.length}창`, other: '' });
    const fh = FLOORS.every((h) => Math.abs(h / COURSE - Math.round(h / COURSE)) < 1e-3);
    res.push({ name: '층높이가 켜(0.067)의 배수', pass: fh, plan_or_section: FLOORS.map((h) => `${Math.round(h / COURSE)}켜`).join(' · '), other: '' });
    const lens = [L + 2 * Bv.sk.off, WD + 2 * Bv.sk.off];
    res.push({ name: '겉면 길이가 벽돌 0.2 의 배수(K3)', pass: lens.every((l) => Math.abs(l / 0.2 - Math.round(l / 0.2)) < 1e-3), plan_or_section: lens.map(r3).join(' × '), other: '' });
  }
  // 기둥: 평면의 기둥 줄과 창이 겹치지 않나(입면의 창은 기둥 앞을 피한다). 띠창은 유리가 기둥 겉면보다 밖에 있어야
  const cols = P.filter((p) => p.tag === 'column').map((p) => [p.r[0], p.r[2]]);
  const sCols = cols.filter((c, i, a) => a.findIndex((d) => d[0] === c[0]) === i);
  const ribbon = ew.some((p) => p.r[2] - p.r[0] > 4);
  if (!ribbon) res.push({ name: '남면 창이 기둥 줄(±0.3)을 피함 (평면 기둥 x vs 입면 창 x)', pass: ew.every((w) => sCols.every(([a, b]) => w.r[2] <= a + EPS || w.r[0] >= b - EPS)), plan_or_section: sCols.map((c) => r3((c[0] + c[1]) / 2)).join(', '), other: '' });
  else { const gy = pg.length ? pg[0].r[3] : NaN; res.push({ name: '띠창: 유리 안면이 기둥 겉면(y −0.3)보다 밖', pass: gy < -0.3, plan_or_section: r3(gy), other: `틈 ${r3(-0.3 - gy)}` }); }
  // 단면 너머의 기둥(x = 0)이 평면의 기둥 줄 y 와 같은가
  const by = [...new Set(S.filter((p) => p.tag === 'beyond-column').map((p) => r3((p.r[0] + p.r[2]) / 2)))].sort((a, b) => a - b);
  ok('기둥 줄 y (평면 = 단면 너머)', [...new Set(P.filter((p) => p.tag === 'column').map((p) => r3((p.r[1] + p.r[3]) / 2)))].sort((a, b) => a - b), by);
  // 보·판과 창 머리: 창 머리 + 인방(0.2) ≤ 뒤판 벽 윗면(보 밑)
  const backTop = Bv.levels[2] - (Bv.S.name === '라멘' ? Bv.S.beamX : Bv.S.slab) - Bv.levels[1];
  const head = Math.max(...Bv.wins.filter((w) => w.face === 'S' && w.floor === 2).map((w) => w.z[1]));
  res.push({ name: '2층 창 머리 위 뒤판 벽(창 머리 ~ 보 밑)', pass: backTop - head >= 0.2 - EPS, plan_or_section: r3(head), other: r3(backTop) });
  return res;
}

// ---------- 검사 2: 3D 부재가 겹치거나 뜨지 않나 ----------
function solidCheck(Bv) {
  const bx = Bv.boxes.filter((b) => b.kind !== 'glass0'), ov = [], fl = [], hg = [];
  const inter = (a, b, k) => Math.min(a[k][1], b[k][1]) - Math.max(a[k][0], b[k][0]);
  for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) {
    const a = bx[i], b = bx[j]; if (inter(a, b, 'x') > 1e-4 && inter(a, b, 'y') > 1e-4 && inter(a, b, 'z') > 1e-4) ov.push(`${a.label} × ${b.label}`);
  }
  for (const a of bx) {
    if (a.z[0] <= -1.5 + EPS || a.kind === 'footing') continue; // 기초는 땅에 선다
    const below = bx.some((b) => b !== a && Math.abs(b.z[1] - a.z[0]) < 1e-4 && inter(a, b, 'x') > 1e-4 && inter(a, b, 'y') > 1e-4);
    const side = ['beam', 'drop', 'slab'].includes(a.kind) && bx.some((b) => b !== a && ['column', 'core', 'beam'].includes(b.kind) && inter(a, b, 'z') > 1e-4 && ((Math.abs(inter(a, b, 'x')) < 1e-4 && inter(a, b, 'y') > 1e-4) || (Math.abs(inter(a, b, 'y')) < 1e-4 && inter(a, b, 'x') > 1e-4)));
    if (below || side) continue;
    // 아래가 비고 위가 보·판 밑에 닿으면 '매달림'(보에 매달거나 인방이 받아야 하는 조각)으로 따로 센다
    const hang = bx.some((b) => b !== a && ['beam', 'slab'].includes(b.kind) && Math.abs(b.z[0] - a.z[1]) < 1e-4 && inter(a, b, 'x') > 1e-4 && inter(a, b, 'y') > 1e-4);
    (hang ? hg : fl).push(a.label);
  }
  return { boxes: bx.length, overlaps: ov.length, overlapList: [...new Set(ov)].slice(0, 8), floats: fl.length, floatList: [...new Set(fl)].slice(0, 8), hung: hg.length, hungList: [...new Set(hg)] };
}

// ---------- 하나만 바꾼 판: 따라 바뀐 것 ----------
const PAIR135 = { // #135 표 3 (입면:낱창 벽 / 입면:띠창) — 원문 그대로 옮김
  '라멘|E1': '가능: 비내력 외벽', '무량판|E1': '가능', '라멘|E2': '조건부: 기둥을 외피 안으로 물리고 판·보 내밈', '무량판|E2': '가능: 판 내밈 + 기둥 물림(돔이노)' };
const PAIR134 = { 'E1|라멘': '○ 함께 설 수 있음', 'E1|무량판': '○ 함께 설 수 있음', 'E2|라멘': '○ 함께 설 수 있음', 'E2|무량판': '● 전형(평판+코어)' };
const PAIR138 = { 'E1|M2': '잘 맞는 짝', 'E1|M4': '표에 없음(빈 칸)', 'E2|M2': '어려운 짝: 긴 창 위로 인방이 길게 걸린다', 'E2|M4': '잘 맞는 짝' };
function facts(Bv) {
  const { S, sk, v } = Bv, o = sk.off;
  const w2 = Bv.wins.filter((w) => w.face === 'S' && w.floor === 2);
  const struct = S.name === '라멘' ? r3(S.beamX) : r3(S.slab + S.drop);
  const under = S.name === '라멘' ? r3(FLOORS[1] - S.beamX) : `${r3(FLOORS[1] - S.slab)} (기둥머리 판 밑 ${r3(FLOORS[1] - S.slab - S.drop)})`;
  const backTop = S.name === '라멘' ? FLOORS[1] - S.beamX : FLOORS[1] - S.slab;
  const solid = solidCheck(Bv);
  return {
    name: v.name, line: v.changed ? `${v.changed}번 줄 → ${v.line}` : '—',
    outer: `${r3(L + 2 * o)} × ${r3(WD + 2 * o)}`, area: r3((L + 2 * o) * (WD + 2 * o)),
    wall: sk.total, d: sk.d,
    win: w2.length === 1 ? `띠 ${r3(w2[0].u[0])}~${r3(w2[0].u[1])} (${r3(w2[0].u[1] - w2[0].u[0])} m), 창대 ${w2[0].z[0]} · 머리 ${w2[0].z[1]}` : `${w2.length}개 × ${r3(w2[0].u[1] - w2[0].u[0])}, 창대 ${w2[0].z[0]} · 머리 ${w2[0].z[1]}`,
    joint: sk.p.id === 'M2' ? '벽돌 켜 0.067 · 0.2, 층마다 받침 쇠와 연질 줄눈, 창 위 인방' : '판 폭 ≤ 1.5 (창 사이를 고르게), 창 줄·층 줄 가로 줄눈, 받침 쇠·인방 없음',
    beams: S.name === '라멘' ? `큰 보 ${S.beamX} · 작은 보 ${S.beamY}` : '없음. 기둥머리 판 +0.1',
    floorStruct: struct, under, headroom: r3(backTop - w2[0].z[1]),
    core: S.core, type: v.south === 'E1' ? 'E1 구멍 벽 (구멍 / 뼈대가 벽 속 / 고름 / 홑)' : 'E2 띠창 (층 띠 / 뼈대가 뒤로 / 고름 / 홑)',
    j135: PAIR135[`${S.name}|${v.south}`], j134: PAIR134[`${v.south}|${S.name}`], j138: PAIR138[`${v.south}|${sk.p.id}`],
    solid,
  };
}

const checks = B.map((Bv) => threeDrawingCheck(Bv));
const FACTS = B.map(facts);
// 덮어쓰기 없이(프리셋 0.44) 바탕을 그리면 K3 가 깨진다: 까닭을 보이려고 한 번 더 셈
const noOverride = build({ ...BASE, insOverride: null });
const k3no = [L + 2 * noOverride.sk.off, WD + 2 * noOverride.sk.off].map(r3);
const shiftNo = noOverride.wins.find((w) => w.face === 'S' && w.floor === 2).u;
// 무량판 기둥머리 판을 처음 그린 대로(판 끝까지, 코어 무시) 두면 겹침 검사가 몇 개를 잡나
const rawDrop = solidCheck(build(VARIANTS[1], { rawDrop: true }));

// ---------- 도판 ----------
const figs = {};
// F1: 정투상 배치 — 아래 평면(2층), 위 남측 입면, 오른쪽 단면(x = 2.0, 서쪽을 봄). 같은 축척, 높이 줄을 맞춘다
{
  const o = off0, gapY = 4.2, ey = WD + o + gapY - G; // 입면의 z → 그림 y
  const sx = L + o + 4.5 + o;  // 단면의 y → 그림 x (왼쪽 = 남)
  const P = planPrims(B0, zc2), S = sectionPrims(B0, SEC_X), E = elevPrims(B0);
  const prims = [];
  // 평면
  for (const x of GRID.xs) prims.push({ t: 'axis', p: [[x, -o - 0.8], [x, WD + o + 0.6]] });
  for (const y of GRID.ys) prims.push({ t: 'axis', p: [[-o - 0.8, y], [L + o + 0.6, y]] });
  prims.push(...P);
  prims.push(R([CORE.stair[0], CORE.stair[1], CORE.stair[2], CORE.stair[3]], 'space', { label: '계단' }), R(CORE.shaft, 'space'));
  prims.push(Tx([4, 3], '사무'), Tx([20, 9], '사무'), Tx([13.5, 10.3], '승강기', { anchor: 'middle' }));
  prims.push(Ln([[SEC_X, -o - 1.4], [SEC_X, -o - 0.6]], 'accent'), Ln([[SEC_X, WD + o + 0.6], [SEC_X, WD + o + 1.4]], 'accent'));
  prims.push(Tx([SEC_X + 0.3, -o - 1.6], '단면 자리'));
  prims.push(Tx([-o, -o - 2.6], '(a) 2층 평면'));
  // 입면(z → y + ey)
  const up = (p) => (p.t === 'rect' ? { ...p, r: [p.r[0], p.r[1] + ey, p.r[2], p.r[3] + ey] } : p.t === 'line' ? { ...p, p: p.p.map(([x, y]) => [x, y + ey]) } : p);
  prims.push(...E.map(up));
  prims.push(Tx([-o, roof + PARAPET + ey + 0.8], '(b) 남측 입면'));
  // 입면과 평면을 잇는 창 가장자리 줄(첫 칸)
  for (const x of [1, 3]) prims.push(Ln([[x, -o], [x, G + ey]], 'ghost'));
  // 단면(y → x + sx, z → y + ey)
  const side = (p) => ({ ...p, r: [p.r[0] + sx, p.r[1] + ey, p.r[2] + sx, p.r[3] + ey] });
  prims.push(...S.map(side));
  for (const y of GRID.ys) prims.push({ t: 'axis', p: [[y + sx, G + ey - 1.6], [y + sx, roof + PARAPET + ey + 0.4]] });
  prims.push(Ln([[sx - o - 1.0, G + ey], [sx + WD + o + 1.0, G + ey]], 'cut'));
  prims.push(Tx([sx - o, roof + PARAPET + ey + 0.8], '(c) 단면'));
  // 높이 줄: 입면 → 단면
  for (const z of [lv[1], lv[2], lv[3], lv[4], roof]) prims.push(Ln([[L + o + 0.3, z + ey], [sx - o - 0.3, z + ey]], 'grid'));
  const X0 = -o - 1.8, Y0 = -o - 3.2, X1 = sx + WD + o + 1.4, Y1 = roof + PARAPET + ey + 1.8;
  figs.F1 = { id: 'F1', view: 'plan', wide: true, width: r3(X1 - X0), height: r3(Y1 - Y0), shapes: shapesOf(prims, null, [-X0, -Y0]) };
}
// F2: 세 도면 맞춤 상세 — 남서 모서리 첫 창 둘레. (a) 평면 (b) 단면 (c) 입면, 같은 축척
{
  const o = off0, W1 = [-o - 0.4, -o - 1.2, 3.4, 0.9];
  const P = planPrims(B0, zc2);
  const pa = [...P, { t: 'axis', p: [[0, -1.1], [0, 0.9]] }, { t: 'axis', p: [[-1.0, 0], [3.6, 0]] },
    Dm([-o, -o], [-0.1, -o], -0.3, `벽 ${B0.sk.total}`), Dm([1, -o], [3, -o], -0.75, '창 1.0~3.0'), Tx([1.2, -o - 0.4], `유리 깊이 ${B0.sk.d}`),
    Tx([0.4, 0.55], '기둥')];
  // 단면 상세: y −1.0 ~ 1.0, z 3.4 ~ 7.6
  const S = sectionPrims(B0, SEC_X), zs = [lv[1] - 0.6, lv[2] + 0.35];
  const sb = [];
  for (const f of [1, 2]) { // 벽돌 켜 표시(세 켜마다) + 창대·머리 켜 번호
    const fl = lv[f];
    for (let i = 0; i <= 50; i += 3) { const z = fl + i * COURSE; sb.push(Ln([[-o, z], [-o + 0.09, z]], 'note')); }
  }
  const shelf = [lv[1], lv[2]].flatMap((z) => [R([-o + 0.02, z - 0.012, -0.3, z], 'accent'), R([-0.32, z - 0.15, -0.3, z], 'accent')]);
  const w2 = B0.wins.find((w) => w.face === 'S' && w.floor === 2);
  const lintel = [R([-o, lv[1] + w2.z[1], -o + 0.09, lv[1] + w2.z[1] + 0.2], 'zone')];
  const pb = [...S, ...sb, ...shelf, ...lintel, Tx([-o - 0.1, lv[1] + w2.z[0] - 0.1], `창대 ${Math.round(w2.z[0] / COURSE)}켜`, { anchor: 'end' }), Tx([-o - 0.1, lv[1] + w2.z[1] + 0.05], `머리 ${Math.round(w2.z[1] / COURSE)}켜`, { anchor: 'end' }),
    Tx([0.15, lv[2] - 0.75], `보 ${B0.S.beamX}`), Tx([0.15, lv[1] + 1.2], '실내'), Tx([-o - 0.1, lv[1] + 0.05], '받침 쇠', { anchor: 'end' })];
  const W2 = [-o - 1.3, zs[0], 1.0, zs[1]];
  // 입면 상세
  const E = elevPrims(B0), W3 = [-o - 0.4, zs[0], 3.4, zs[1]];
  const pc = [...E, ...coursePrims(B0, -o, 3.6, zs[0], zs[1]), Tx([1.1, lv[1] + w2.z[1] + 0.3], '인방')];
  const panel = (title, prims, W, sh) => ({ title, width: r3(W[2] - W[0]), height: r3(W[3] - W[1]), shapes: shapesOf(prims, W, [-W[0], -W[1]]) });
  figs.F2 = { id: 'F2', view: 'section', wide: true, panels: [panel('2층 평면 (남서 모서리)', pa, W1), panel('단면 (x = 2.0)', pb, W2), panel('남측 입면 (같은 자리)', pc, W3)] };
}
// F3: 하나만 바꾼 판 셋의 단면(남쪽 벽, 2~3층), F4: 입면(첫 칸, 2~3층)
{
  const names = ['바탕: 라멘 · E1 · M2', '구조만: 무량판', '입면만: E2 띠창', '구법만: M4 금속 판'], SEC_V = 4.0; // 그림 3 은 창 사이 벽 자리(x = 4.0)에서 자른다
  const ws = [-0.9, lv[1] - 0.5, 2.6, lv[3] + 0.3];
  figs.F3 = { id: 'F3', view: 'section', wide: true, panels: B.map((Bv, i) => {
    const S = sectionPrims(Bv, SEC_V), W = ws;
    const extra = [];
    if (Bv.sk.p.shelf) for (const z of [lv[1], lv[2], lv[3]]) extra.push(R([-Bv.sk.off + 0.02, z - 0.012, -0.3, z], 'accent'));
    return { title: names[i], width: r3(W[2] - W[0]), height: r3(W[3] - W[1]), shapes: shapesOf([...S, ...extra], W, [-W[0], -W[1]]) };
  }) };
  const we = [-0.9, lv[1] - 0.3, 8.6, lv[3] + 0.1];
  figs.F4 = { id: 'F4', view: 'elevation', wide: true, panels: B.map((Bv, i) => {
    const E = elevPrims(Bv), extra = Bv.sk.p.id === 'M2' ? coursePrims(Bv, -Bv.sk.off, 8.6, we[1], we[3]) : [];
    return { title: names[i], width: r3(we[2] - we[0]), height: r3(we[3] - we[1]), shapes: shapesOf([...E, ...extra], we, [-we[0], -we[1]]) };
  }) };
}
// F5: 부딪친 자리 — 범위 여섯을 원에 놓고, 부딪친 짝을 잇는다. 파란 선은 기록 꼴로 못 적은 것
const CLASH = [
  // [번호, 범위 a, 범위 b, 짧은 이름, 못 적음?]
  [1, '구법', '평면', '겉면 = 격자 + 겹', true],
  [2, '구법', '매스', '덮어쓰기 0.16', true],
  [3, '구법', '단면', '층높이 = 켜 배수', true],
  [4, '평면', '입면', '코어 뒤 창', true],
  [5, '구조', '평면', '기둥머리 판 × 코어', false],
  [6, '구조', '구법', '기둥머리 판 × 뒤판 벽', false],
  [7, '구조', '입면', '띠창: 기둥이 유리 뒤', false],
  [8, '입면', '구법', '띠창 × 벽돌 인방', false],
  [9, '구조', '평면', '코어 벽의 몫', true],
  [10, '구법', '구조', '받침 쇠: 보에 건다', true],
];
{
  const names = ['매스', '단면', '평면', '구조', '입면', '구법'], C = [7, 6], Rr = 4.6, at = {};
  names.forEach((n, i) => { const a = Math.PI / 2 - i * 2 * Math.PI / 6; at[n] = [C[0] + Rr * Math.cos(a) * 1.25, C[1] + Rr * Math.sin(a)]; });
  const sh = [];
  for (const n of names) { const [x, y] = at[n]; sh.push({ kind: 'polygon', points: [[x - 1.1, y - 0.45], [x + 1.1, y - 0.45], [x + 1.1, y + 0.45], [x - 1.1, y + 0.45]].map(([a, b]) => [r3(a), r3(b)]), role: 'mass', label: n }); }
  const used = {};
  for (const [k, a, b, , bad] of CLASH) {
    const key = [a, b].sort().join('|'); used[key] = (used[key] || 0) + 1; const bend = (used[key] - 1) * 0.55;
    const [x0, y0] = at[a], [x1, y1] = at[b], mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy);
    const nx = -dy / l * bend, ny = dx / l * bend, m = [r3(mx + nx), r3(my + ny)];
    const edge = ([cx, cy], [tx, ty]) => { const ex = tx - cx, ey = ty - cy, t = Math.min(Math.abs(ex) > 1e-9 ? 1.15 / Math.abs(ex) : 9, Math.abs(ey) > 1e-9 ? 0.5 / Math.abs(ey) : 9); return [r3(cx + ex * t), r3(cy + ey * t)]; };
    sh.push({ kind: 'polyline', points: [edge([x0, y0], m), m, edge([x1, y1], m)], role: bad ? 'accent' : 'beyond' });
    sh.push({ kind: 'dot', at: m, text: String(k), role: bad ? 'accent' : 'note' });
  }
  figs.F5 = { id: 'F5', view: 'diagram', width: 14, height: 12, shapes: sh };
}
// F6: 3D 뷰어 — 바탕 건물. 기록 줄을 되감으면 매스 → 층 → 코어 → 용도 → 구조 → 창(의도 치수) → 외피가 차례로 붙는다
{
  const parts = [], o = off0, rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([a, b]) => [r3(a), r3(b)]);
  parts.push({ id: '매스', label: '덩어리(1번 줄)', info: '격자 24 × 12 를 감싼 상자. 겉면 치수는 구법이 정할 때까지 모른다', outline: rect(-o, -o, L + o, WD + o), z: [0, r3(roof + PARAPET)], tone: 'ghost', from: 1, to: 4 });
  lv.forEach((z, i) => {
    parts.push({ id: `층 ${i + 1}`, label: `${i + 1}층 바닥(2번 줄)`, info: `층높이 ${FLOORS[i]} = ${Math.round(FLOORS[i] / COURSE)}켜`, outline: rect(-0.3, -0.3, L + 0.3, WD + 0.3), z: [r3(z - 0.05), r3(z)], tone: 'slab', floor: i + 1, from: 2, to: 3 });
    parts.push({ id: `층 ${i + 1}`, label: `${i + 1}층 ${i ? '사무' : '상점'}(4번 줄)`, info: '평면:격자 8 × 6', outline: rect(-0.3, -0.3, L + 0.3, WD + 0.3), z: [r3(z - 0.05), r3(z)], tone: i ? 'b' : 'c', floor: i + 1, from: 4, to: 4 });
  });
  for (const b of B0.boxes) parts.push({ id: b.id, label: b.label, info: b.info, outline: rect(b.x[0], b.y[0], b.x[1], b.y[1]), z: b.z, tone: b.tone, floor: b.floor, from: b.from, ...(b.to ? { to: b.to } : {}), ...(b.group ? { group: b.group } : {}) });
  const steps = BASE.lines.map((l) => ({ n: l.n, text: `${l.범위}: ${l.text}` }));
  figs.F6 = { id: 'F6', view: 'model', wide: true, model: { view: [-0.62, 0.42], legend: [{ tone: 'a', label: '벽돌' }, { tone: 'd', label: '단열' }, { tone: 'wall', label: '뒤판 벽' }, { tone: 'slab', label: '판·보' }, { tone: 'core', label: '코어 벽' }], groups: [{ id: 'skin', label: '외피', on: true }], steps, parts } };
}

// ---------- 표 ----------
const T = {};
T.record = { head: ['줄', '범위', '기록 한 줄', '이 줄이 정하는 것'], rows: BASE.lines.map((l) => [String(l.n), l.범위, l.text, {
  1: '겉면 치수는 안 정한다(구법이 정함)', 2: '판 윗면 높이, 벽돌 켜 수(60 · 50)', 3: '판의 구멍, 코어 벽 자리', 4: '기둥 격자, 층마다 용도',
  5: `기둥 ${0.6}, 보 ${B0.S.beamX} · ${B0.S.beamY}, 판 ${B0.S.slab}`, 6: '남면 2~5층 창 24개의 의도 치수', 7: '1층 가게 앞 6개', 8: '동·서·북면 창(북면 넷은 코어와 부딪쳐 뺌)',
  9: `겹 차례, 창 깊이 ${B0.sk.d}, 줄눈 격자, 받침 쇠·인방`, 10: `벽 ${B0.sk.total}, 겉면 ${r3(L + 2 * off0)} × ${r3(WD + 2 * off0)}` }[l.n]]) };
const ck = checks[0];
T.check = { head: ['검사', '평면 또는 단면', '다른 도면', '결과'], rows: ck.map((c) => [c.name, Array.isArray(c.plan_or_section) ? c.plan_or_section.join(', ') : String(c.plan_or_section), Array.isArray(c.other) ? c.other.join(', ') : String(c.other), c.pass ? '통과' : '어긋남']) };
const fRow = (label, k) => [label, ...FACTS.map((f) => String(f[k]))];
T.variant = { head: ['따라 바뀐 것', '바탕', '구조만(무량판)', '입면만(E2)', '구법만(M4)'], rows: [
  fRow('바꾼 줄', 'line'), fRow('입면 유형(네 값)', 'type'), fRow('겉면 치수(m)', 'outer'), fRow('건축면적(m², 겉면 기준)', 'area'), fRow('벽 두께', 'wall'), fRow('창 깊이', 'd'),
  fRow('남면 2층 창', 'win'), fRow('줄눈', 'joint'), fRow('보', 'beams'), fRow('바닥 구조 두께', 'floorStruct'), fRow('2층 보·판 아래 높이', 'under'), fRow('창 머리 위 뒤판 벽', 'headroom'), fRow('코어 벽의 몫', 'core'),
  fRow('#135 짝 판정', 'j135'), fRow('#134 짝 판정', 'j134'), fRow('#138 짝 판정', 'j138'),
  ['3D 부재 수 / 겹침 / 뜸 / 보에 매달림', ...FACTS.map((f) => `${f.solid.boxes} / ${f.solid.overlaps} / ${f.solid.floats} / ${f.solid.hung}`)],
  ['세 도면 검사(통과/전체)', ...checks.map((c) => `${c.filter((x) => x.pass).length}/${c.length}`)],
] };

// ---------- 결과 ----------
const results = {
  note: '#148 gen.mjs 의 계산 결과. 구조 치수는 #135 값 표의 어림, 겹 두께는 #138 프리셋(시험값)이다. 구조 계산이 아니다.',
  base: { off: off0, outer: [r3(L + 2 * off0), r3(WD + 2 * off0)], wall: B0.sk.total, levels: lv, roof, windows: B0.wins.length, coreWindowsRemoved: B0.notes.filter((n) => n.kind === 'core-window').length },
  noOverride: { off: noOverride.sk.off, outer: k3no, k3: k3no.map((l) => r3(l / 0.2)), firstWindow: shiftNo },
  rawDrop: { overlaps: rawDrop.overlaps, list: rawDrop.overlapList },
  dropCore: B[1].notes.filter((n) => n.kind === 'drop-core').map((n) => n.at),
  checks: checks.map((c, i) => ({ variant: VARIANTS[i].name, pass: c.filter((x) => x.pass).length, total: c.length, fail: c.filter((x) => !x.pass).map((x) => x.name) })),
  facts: FACTS.map((f) => ({ ...f, solid: { boxes: f.solid.boxes, overlaps: f.solid.overlaps, floats: f.solid.floats, hung: f.solid.hung, overlapList: f.solid.overlapList, floatList: f.solid.floatList, hungList: f.solid.hungList } })),
  clashes: CLASH.map(([k, a, b, n, bad]) => ({ k, a, b, n, bad })),
  modelParts: figs.F6.model.parts.length,
};
const data = article(results, T, CLASH);
const capById = Object.fromEntries(data.figureCaptions.map(([id, c]) => [id, c])); delete data.figureCaptions;
data.figures = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].map((id) => ({ ...figs[id], caption: capById[id] }));
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 2) + '\n');
console.log(JSON.stringify({ base: results.base, noOverride: results.noOverride, dropCore: results.dropCore, checks: results.checks, solid: results.facts.map((f) => f.solid), parts: results.modelParts }, null, 1));
const bad = results.checks.some((c) => c.pass !== c.total) || results.facts.some((f) => f.solid.overlaps || f.solid.floats);
if (bad) { console.error('검사 실패'); process.exitCode = 1; }
