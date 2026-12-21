#!/usr/bin/env node
// #86 부분 형식 시험 II: 계단. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// #68 gen.mjs 의 틀(다섯 칸 정의 → 펼치기 → 구성 기록 → 고치기 = 인자 바꿔 다시 펼치고 역할로 맞춤)을 그대로 가져와
// 두 레벨에 걸친 계단에 맞게 넓혔다. #68 gen.mjs 는 실행하면 파일을 쓰므로 import 하지 않고 같은 꼴로 다시 적었다.
// 무엇을 하나
//   1. 계단 정의 둘(곧은 계단, U자 계단: 참 있음)을 다섯 칸으로 적는다(시험용 표기, 결정 아님).
//   2. 액션 기록(레벨 놓기 ×2 → 판 놓기 → 부분 놓기)을 펼쳐 구성원과 구성 기록을 만든다. 구성원 ID = 부분 ID + 역할(D-074).
//      레벨은 ID 에 넣지 않고 구성원의 칸(level, top)으로 적는다(이 보고서의 제안, 해석).
//   3. 폭·단 높이·위 레벨 높이를 바꾸는 시험 다섯을 두 계단에 걸어, 구성원 ID 가 유지되는지와 결과 불변식을 검사한다.
//      대조군: 단 하나하나를 구성원으로 둔 꼴(S1.f1.s07)에서 같은 시험의 더함·지움을 센다.
//   4. results.json 과 그림·표를 data.json 에 쓴다(본문 글은 article.json).
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const clone = (x) => JSON.parse(JSON.stringify(x));
const r3 = (v) => Math.round(v * 1000) / 1000;
const EPS = 1e-6;

// ================= 1. 부분 정의 (시험용 표기) =================
const DEFS = {
  곧은계단: {
    ifc: 'IfcStair STRAIGHT_RUN_STAIR',
    params: 'from: 아래 레벨, to: 위 레벨, host: 위 판, at: 출발 단코 왼끝 {x,y}, w: 폭, rmax: 단 높이 최대, g: 단 너비, hc: 머리 높이(시험값 2.10)',
    cond: 'to 가 from 보다 높고, host 판이 to 레벨에 있고, 출발 자리가 from 레벨 판 위일 때',
    steps: [
      '단 놓기 f1: n = ⌈H / rmax⌉, r = H / n, 디딤 n − 1 개(단은 구성원이 아니라 f1 의 파생 칸)',
      '판 뚫기 hole: host 판에, 도착 변 ~ 머리 높이가 모자라는 첫 디딤까지',
      '난간 세우기 r.l·r.r: 숙주 f1 의 왼쪽·오른쪽',
      '난간 세우기 r.top: 숙주 hole, 도착 변은 열림',
      '실 놓기 space: level = from, 용도 계단실, 위끝 = to',
    ],
    inv: ['n·r = H (단 높이 합 = 레벨 차)', '모든 단 높이 같음', '도착 변 = hole 의 한 변', '남은 위 판 아래 머리 높이 ≥ hc', '실 하나, level = from'],
  },
  U계단: {
    ifc: 'IfcStair HALF_TURN_STAIR',
    params: '곧은계단의 인자 + gap: 두 단 사이 틈, d: 참 깊이(기본 = w)',
    cond: '곧은계단과 같음 + 참 깊이 ≥ w',
    steps: [
      '단 놓기 f1: n = ⌈H / rmax⌉, n1 = ⌈n / 2⌉ 단, 앞으로',
      '참 놓기 land: 높이 = from + n1·r (레벨이 아님), 폭 2w + gap, 깊이 d',
      '단 놓기 f2: n2 = n − n1 단, 뒤로',
      '판 뚫기 hole: host 판에, f2 도착 변 ~ 참 끝',
      '난간 세우기 r.f1·r.f2·r.land·r.in·r.top',
      '실 놓기 space: level = from, 용도 계단실, 위끝 = to',
    ],
    inv: ['n·r = H', '모든 단 높이 같음(두 단 사이에서도)', '참 높이 = from + n1·r, 참 깊이 ≥ w', '도착 변 = hole 의 한 변', '남은 위 판 아래 머리 높이 ≥ hc', '실 하나, level = from'],
  },
};

// 펼치기: 정의 + 인자 + 레벨 → 구성원 목록. 구성원 ID = 부분 ID + '.' + 역할
function expand(def, id, a, LV, T) {
  const out = [];
  const A = (o) => out.push({ ...o, id: `${id}.${o.role}`, owner: id });
  const z0 = LV[a.from], z1 = LV[a.to], H = r3(z1 - z0);
  const n = Math.ceil(H / a.rmax - EPS), r = H / n, zb = z1 - T; // zb: 위 판 밑면
  const { x: x0, y: y0 } = a.at, w = a.w, g = a.g;
  // 머리 높이가 모자라는 첫 디딤(평면 위치). 디딤 i(1..) 는 [y0+(i-1)g, y0+i·g], 높이 z0 + i·r
  const firstShort = (zStart, k0, yStart, dir, count) => {
    for (let i = 1; i <= count; i++) if (zb - (zStart + i * r) < a.hc - EPS) return yStart + dir * (i - 1) * g;
    return null;
  };
  if (def === '곧은계단') {
    const L = (n - 1) * g;
    A({ t: 'flight', role: 'f1', level: a.from, top: a.to, n, r: r3(r), g, rect: [x0, y0, x0 + w, y0 + L].map(r3), z: [z0, z1], dir: 1 });
    const yh = firstShort(z0, 0, y0, 1, n - 1);
    A({ t: 'opening', role: 'hole', level: a.to, host: a.host, rect: [x0, yh, x0 + w, y0 + L].map(r3), arrive: 'n' });
    A({ t: 'railing', role: 'r.l', level: a.from, host: `${id}.f1:left` });
    A({ t: 'railing', role: 'r.r', level: a.from, host: `${id}.f1:right` });
    A({ t: 'railing', role: 'r.top', level: a.to, host: `${id}.hole`, open: '도착 변' });
    A({ t: 'space', role: 'space', level: a.from, top: a.to, use: '계단실', rect: [x0, y0 - w, x0 + w, y0 + L + w].map(r3) });
  }
  if (def === 'U계단') {
    const gap = a.gap, d = a.d ?? w, n1 = Math.ceil(n / 2), n2 = n - n1;
    const L1 = (n1 - 1) * g, zl = z0 + n1 * r, ya = y0 + L1 - (n2 - 1) * g;
    A({ t: 'flight', role: 'f1', level: a.from, top: null, n: n1, r: r3(r), g, rect: [x0, y0, x0 + w, y0 + L1].map(r3), z: [z0, r3(zl)], dir: 1 });
    A({ t: 'landing', role: 'land', level: null, z: r3(zl), rect: [x0, y0 + L1, x0 + 2 * w + gap, y0 + L1 + d].map(r3) });
    A({ t: 'flight', role: 'f2', level: null, top: a.to, n: n2, r: r3(r), g, rect: [x0 + w + gap, ya, x0 + 2 * w + gap, y0 + L1].map(r3), z: [r3(zl), z1], dir: -1 });
    const yh1 = firstShort(z0, 0, y0, 1, n1 - 1); // f1 위로 위 판이 남는 구간의 머리 높이
    const yh = yh1 === null ? ya : Math.min(ya, yh1);
    A({ t: 'opening', role: 'hole', level: a.to, host: a.host, rect: [x0, yh, x0 + 2 * w + gap, y0 + L1 + d].map(r3), arrive: 's' });
    A({ t: 'railing', role: 'r.f1', level: a.from, host: `${id}.f1:left` });
    A({ t: 'railing', role: 'r.f2', level: null, host: `${id}.f2:right` });
    A({ t: 'railing', role: 'r.land', level: null, host: `${id}.land:outer` });
    A({ t: 'railing', role: 'r.in', level: a.from, host: `${id}.f1:right+${id}.f2:left` });
    A({ t: 'railing', role: 'r.top', level: a.to, host: `${id}.hole`, open: '도착 변' });
    A({ t: 'space', role: 'space', level: a.from, top: a.to, use: '계단실', rect: [x0, y0 - w, x0 + 2 * w + gap, y0 + L1 + d].map(r3) });
  }
  return out;
}

// ================= 2. 상태(액션 기록을 펼친 결과) =================
const T_SLAB = 0.2;
function newState() { return { LV: {}, slabs: {}, atoms: new Map(), parts: new Map(), log: [] }; }
const cloneState = (S) => ({ LV: { ...S.LV }, slabs: clone(S.slabs), atoms: new Map([...S.atoms].map(([k, v]) => [k, clone(v)])), parts: new Map([...S.parts].map(([k, v]) => [k, clone(v)])), log: clone(S.log) });

function reexpand(S, P, args) {
  const def = P.def.split('@')[0], atoms = expand(def, P.id, args, S.LV, T_SLAB), ids = new Set(atoms.map((x) => x.id));
  const old = Object.values(P.members);
  const diff = { added: atoms.filter((x) => !S.atoms.has(x.id)).map((x) => x.id), removed: old.filter((i) => !ids.has(i)), kept: [], changed: [] };
  for (const x of atoms) if (S.atoms.has(x.id)) (JSON.stringify(S.atoms.get(x.id)) === JSON.stringify(x) ? diff.kept : diff.changed).push(x.id);
  for (const i of diff.removed) S.atoms.delete(i);
  for (const x of atoms) S.atoms.set(x.id, x);
  P.args = args; P.members = Object.fromEntries(atoms.map((x) => [x.role, x.id]));
  return diff;
}
function apply(S, act) {
  S.log.push(act);
  if (act.act === '레벨 놓기') { S.LV[act.id] = act.args.z; return null; }
  if (act.act === '판 놓기') { S.slabs[act.id] = { level: act.args.level }; return null; }
  if (act.act === '부분 놓기') {
    const atoms = expand(act.def, act.id, act.args, S.LV, T_SLAB);
    for (const x of atoms) S.atoms.set(x.id, x);
    S.parts.set(act.id, { id: act.id, def: `${act.def}@v0`, args: clone(act.args), members: Object.fromEntries(atoms.map((x) => [x.role, x.id])), leans: [act.args.from, act.args.to, act.args.host], step: S.log.length });
    return { added: atoms.map((x) => x.id), kept: [], removed: [], changed: [] };
  }
  if (act.act === '부분 고치기') { const P = S.parts.get(act.id); return reexpand(S, P, { ...P.args, ...act.args }); }
  if (act.act === '레벨 고치기') { // 레벨에 기댄 부분은 다시 펼친다(액션 기록을 앞에서부터 다시 펼친 것과 같다)
    S.LV[act.id] = act.args.z;
    const diff = { added: [], removed: [], kept: [], changed: [] };
    for (const P of S.parts.values()) if (P.leans.includes(act.id)) { const d = reexpand(S, P, P.args); for (const k in diff) diff[k].push(...d[k]); }
    return diff;
  }
  throw new Error(act.act);
}

// 대조군: 단 하나하나를 구성원으로 둔 꼴. f1 의 단 i → `${id}.f1.s01`
function stepIds(S, id) {
  const ids = [];
  for (const x of S.atoms.values()) if (x.owner === id && x.t === 'flight') for (let i = 1; i <= x.n; i++) ids.push(`${x.id}.s${String(i).padStart(2, '0')}`);
  return ids;
}

// ================= 3. 결과 불변식 =================
function invariants(S, id) {
  const P = S.parts.get(id), a = P.args, m = (r) => S.atoms.get(`${id}.${r}`);
  const H = S.LV[a.to] - S.LV[a.from], fl = [...S.atoms.values()].filter((x) => x.owner === id && x.t === 'flight');
  const nTot = fl.reduce((s, f) => s + f.n, 0), r = fl[0].r;
  const out = [];
  out.push(['n·r = H', Math.abs(nTot * (H / nTot) - H) < EPS && fl.every((f) => Math.abs(f.r - r3(H / nTot)) < EPS)]);
  out.push(['단 높이 같음', fl.every((f) => f.r === r)]);
  const hole = m('hole');
  if (P.def.startsWith('곧은계단')) out.push(['도착 변 = hole 변', Math.abs(hole.rect[3] - m('f1').rect[3]) < EPS]);
  else {
    const land = m('land'), f1 = m('f1');
    out.push(['참 높이 = from + n1·r', Math.abs(land.z - r3(S.LV[a.from] + f1.n * (H / nTot))) < 0.001]);
    out.push(['참 깊이 ≥ w', land.rect[3] - land.rect[1] >= a.w - EPS]);
    out.push(['도착 변 = hole 변', Math.abs(hole.rect[1] - m('f2').rect[1]) < EPS || hole.rect[1] < m('f2').rect[1]]);
  }
  // 머리 높이: hole 밖(위 판이 남은 곳)에 있는 f1 디딤 위 여유
  const zb = S.LV[a.to] - T_SLAB, f1 = m('f1');
  let minClear = Infinity;
  for (let i = 1; i < f1.n; i++) { const ymid = f1.rect[1] + (i - 0.5) * a.g; if (ymid < hole.rect[1]) minClear = Math.min(minClear, zb - (S.LV[a.from] + i * (H / nTot))); }
  out.push([`머리 높이 ≥ ${a.hc}`, minClear >= a.hc - EPS]);
  const spaces = [...S.atoms.values()].filter((x) => x.owner === id && x.t === 'space');
  out.push(['실 하나, level = from', spaces.length === 1 && spaces[0].level === a.from]);
  return { ok: out.every(([, v]) => v), items: out, minClear: minClear === Infinity ? null : r3(minClear), n: nTot, r: r3(H / nTot) };
}

// ================= 4. 장면과 시험 =================
const BASE_ARGS = {
  S1: { def: '곧은계단', args: { from: 'L1', to: 'L2', host: 'SL2', at: { x: 0.4, y: 1.3 }, w: 1.2, rmax: 0.18, g: 0.28, hc: 2.1 } },
  S2: { def: 'U계단', args: { from: 'L1', to: 'L2', host: 'SL2', at: { x: 0.4, y: 1.3 }, w: 1.2, gap: 0.1, rmax: 0.18, g: 0.28, hc: 2.1 } },
};
function base(pid) {
  const S = newState();
  apply(S, { act: '레벨 놓기', id: 'L1', args: { z: 0 } });
  apply(S, { act: '레벨 놓기', id: 'L2', args: { z: 3.3 } });
  apply(S, { act: '판 놓기', id: 'SL2', args: { level: 'L2' } });
  apply(S, { act: '부분 놓기', id: pid, def: BASE_ARGS[pid].def, args: clone(BASE_ARGS[pid].args) });
  return S;
}
const TESTS = [
  { key: 'T1', name: '폭 1.20 → 1.50', act: (pid) => ({ act: '부분 고치기', id: pid, args: { w: 1.5 } }) },
  { key: 'T2', name: '단 높이 최대 0.18 → 0.175 (단 수 그대로)', act: (pid) => ({ act: '부분 고치기', id: pid, args: { rmax: 0.175 } }) },
  { key: 'T3', name: '단 높이 최대 0.18 → 0.17 (단 수 +1)', act: (pid) => ({ act: '부분 고치기', id: pid, args: { rmax: 0.17 } }) },
  { key: 'T4', name: '단 높이 최대 0.18 → 0.185 (단 수 −1)', act: (pid) => ({ act: '부분 고치기', id: pid, args: { rmax: 0.185 } }) },
  { key: 'T5', name: '위 레벨 L2 3.30 → 3.60 (레벨 고치기)', act: () => ({ act: '레벨 고치기', id: 'L2', args: { z: 3.6 } }) },
];
const RES = { gen: {}, tests: [] };
const SNAP = {};
for (const pid of ['S1', 'S2']) {
  const S0 = base(pid), inv0 = invariants(S0, pid);
  RES.gen[pid] = { record: S0.parts.get(pid), members: [...S0.atoms.values()], inv: inv0 };
  SNAP[`${pid}.base`] = S0;
  for (const t of TESTS) {
    const S = cloneState(S0), steps0 = stepIds(S0, pid);
    const diff = apply(S, t.act(pid));
    const inv = invariants(S, pid), steps1 = stepIds(S, pid);
    const s0 = new Set(steps0), s1 = new Set(steps1);
    const ctl = { added: steps1.filter((i) => !s0.has(i)), removed: steps0.filter((i) => !s1.has(i)) };
    // 대조군에서 '자리가 옮겨간 단': 같은 높이 순번의 단이 다른 단 묶음으로 넘어간 수 (U계단)
    const seq = (ids) => ids.map((i) => i.split('.').slice(-2).join('.'));
    const moved = seq(steps0).filter((x, k) => steps1[k] !== undefined && seq(steps1)[k] !== x).length;
    const idsKept = diff.added.length === 0 && diff.removed.length === 0;
    RES.tests.push({ part: pid, key: t.key, name: t.name, n: [inv0.n, inv.n], r: [inv0.r, inv.r], diff: { kept: diff.kept, changed: diff.changed, added: diff.added, removed: diff.removed }, idsKept, inv: inv.items, invOk: inv.ok, minClear: inv.minClear, control: { added: ctl.added, removed: ctl.removed, moved, total: [steps0.length, steps1.length] } });
    SNAP[`${pid}.${t.key}`] = S;
  }
}
writeFileSync(join(DIR, 'results.json'), JSON.stringify(RES, null, 1) + '\n');

// ================= 5. 그림 =================
const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const at = (S, id) => S.atoms.get(id);
const T = (xy, text, o = {}) => ({ kind: 'text', at: xy.map(r3), text, size: 's', anchor: o.anchor || 'start', role: o.role || 'note' });

// 평면: 아래 레벨(절단 1.2m) 또는 위 레벨. 디딤 선, 오름 화살표, 구멍
function planShapes(S, pid, lvl, opt = {}) {
  const sh = [], acc = new Set(opt.accent || []);
  const P = S.parts.get(pid), a = P.args;
  const role = (id, base) => (acc.has(id) ? 'accent' : base);
  const sp = at(S, `${pid}.space`);
  if (lvl === 'L1') sh.push({ kind: 'polygon', points: R(...sp.rect), role: 'space' }); // 계단실 실은 L1 에 적힌다
  const hl = at(S, `${pid}.hole`).rect, inH = (y) => lvl === 'L1' || (y >= hl[1] - EPS && y <= hl[3] + EPS); // L2 평면: 구멍 밖 단은 판에 가려 그리지 않는다
  // 계단실 벽(그림용 둘레, 구성원 아님)
  const [sx0, sy0, sx1, sy1] = sp.rect, tw = 0.2;
  sh.push({ kind: 'polygon', points: [[sx0 - tw, sy0], [sx0, sy0], [sx0, sy1], [sx1, sy1], [sx1, sy0], [sx1 + tw, sy0], [sx1 + tw, sy1 + tw], [sx0 - tw, sy1 + tw]], role: 'cut' });
  for (const x of S.atoms.values()) {
    if (x.owner !== pid) continue;
    if (x.t === 'flight') {
      const [x0, Y0, x1, Y1] = x.rect, treads = x.n - 1;
      const y0 = lvl === 'L2' ? Math.max(Y0, hl[1]) : Y0, y1 = lvl === 'L2' ? Math.min(Y1, hl[3]) : Y1;
      sh.push({ kind: 'polygon', points: R(x0, y0, x1, y1), role: role(x.id, 'beyond') });
      for (let i = 0; i <= treads; i++) { const y = x.dir > 0 ? Y0 + i * a.g : Y1 - i * a.g; if (inH(y)) sh.push({ kind: 'polyline', points: [[x0, r3(y)], [x1, r3(y)]], role: 'beyond' }); }
      const xm = r3((x0 + x1) / 2);
      if (y1 - y0 > 0.6) sh.push({ kind: 'arrow', points: x.dir > 0 ? [[xm, y0 + 0.15], [xm, y1 - 0.15]] : [[xm, y1 - 0.15], [xm, y0 + 0.15]], role: 'note' });
    }
    if (x.t === 'landing') sh.push({ kind: 'polygon', points: R(...x.rect), role: role(x.id, lvl === 'L2' ? 'beyond' : 'cut') });
    if (x.t === 'opening' && lvl === 'L2') sh.push({ kind: 'polygon', points: R(...x.rect), role: role(x.id, 'opening') });
  }
  if (lvl === 'L2') { // 위 판(구멍 밖): 계단실 안 남은 바닥
    const h = at(S, `${pid}.hole`);
    if (h.rect[1] > sy0 + EPS) sh.push({ kind: 'polygon', points: R(sx0, sy0, sx1, h.rect[1]), role: 'mass' });
    if (h.rect[3] < sy1 - EPS) sh.push({ kind: 'polygon', points: R(sx0, h.rect[3], sx1, sy1), role: 'mass' });
  }
  if (lvl === 'L1' && opt.cutLine) { // 절단선(1.2m 높이를 지나는 디딤)
    const f1 = at(S, `${pid}.f1`), k = Math.ceil(1.2 / f1.r), y = r3(f1.rect[1] + (k - 1) * a.g);
    sh.push({ kind: 'polyline', points: [[f1.rect[0] - 0.1, y - 0.15], [f1.rect[2] + 0.1, y + 0.15]], role: 'note' });
  }
  return sh;
}
// 단면: 가로 = y(오름 방향), 세로 = z. f1 은 절단(cut), f2 는 너머(beyond)
function sectionShapes(S, pid, opt = {}) {
  const sh = [], acc = new Set(opt.accent || []), P = S.parts.get(pid), a = P.args;
  const dx = opt.dx ?? 0, dz = 0.4, Y = (y) => r3(y + dx), Z = (z) => r3(z + dz);
  const sp = at(S, `${pid}.space`), [, sy0, , sy1] = sp.rect, h = at(S, `${pid}.hole`);
  const z1 = S.LV[a.to];
  sh.push({ kind: 'polygon', points: R(Y(sy0 - 0.6), Z(-0.2), Y(sy1 + 0.6), Z(0)), role: 'cut' }); // L1 판
  if (h.rect[1] > sy0 - 0.6 + EPS) sh.push({ kind: 'polygon', points: R(Y(sy0 - 0.6), Z(z1 - T_SLAB), Y(h.rect[1]), Z(z1)), role: acc.has(h.id) ? 'accent' : 'cut' });
  if (h.rect[3] < sy1 + 0.6 - EPS) sh.push({ kind: 'polygon', points: R(Y(h.rect[3]), Z(z1 - T_SLAB), Y(sy1 + 0.6), Z(z1)), role: acc.has(h.id) ? 'accent' : 'cut' });
  for (const x of S.atoms.values()) {
    if (x.owner !== pid) continue;
    if (x.t === 'flight') {
      const pts = [], [, y0, , y1] = x.rect, rr = x.r;
      let y = x.dir > 0 ? y0 : y1, z = x.z[0];
      pts.push([Y(y), Z(z)]);
      for (let i = 1; i <= x.n; i++) { z += rr; pts.push([Y(y), Z(z)]); if (i < x.n) { y += x.dir * a.g; pts.push([Y(y), Z(z)]); } }
      // 허리 판(두께 0.15)으로 닫는다
      const yE = y, zE = z, back = [[Y(yE), Z(zE - 0.18)], [Y(x.dir > 0 ? y0 : y1), Z(x.z[0] - 0.18)]];
      sh.push({ kind: 'polygon', points: [...pts, ...back], role: acc.has(x.id) ? 'accent' : x.role === 'f2' ? 'beyond' : 'cut' });
    }
    if (x.t === 'landing') sh.push({ kind: 'polygon', points: R(Y(x.rect[1]), Z(x.z - 0.18), Y(x.rect[3]), Z(x.z)), role: acc.has(x.id) ? 'accent' : 'cut' });
  }
  sh.push({ kind: 'polyline', points: [[Y(sy0 - 0.6), Z(z1)], [Y(sy1 + 0.6), Z(z1)]], role: 'axis' });
  sh.push({ kind: 'polyline', points: [[Y(sy0 - 0.6), Z(0)], [Y(sy1 + 0.6), Z(0)]], role: 'axis' });
  sh.push(T([Y(sy0 - 0.55), Z(z1 + 0.25)], `L2 +${z1.toFixed(2)}`));
  sh.push(T([Y(sy0 - 0.55), Z(0.25)], 'L1 ±0.00'));
  return sh;
}

const s1 = SNAP['S1.base'], s2 = SNAP['S2.base'];
const lab = (S, id) => at(S, id);
// F1: 구성원과 레벨(개념도) — 곧은 계단 S1 의 구성원이 어느 레벨에 적히는가
const F3 = (() => {
  const sh = [];
  sh.push({ kind: 'polygon', points: R(0.2, 3.6, 15.8, 5.6), role: 'ghost' });
  sh.push({ kind: 'polygon', points: R(0.2, 0.4, 15.8, 2.4), role: 'ghost' });
  sh.push(T([0.4, 5.25], 'L2 (위 레벨)'));
  sh.push(T([0.4, 2.05], 'L1 (아래 레벨)'));
  const box = (x, y, w, h, t1, t2, role = 'mass') => { sh.push({ kind: 'polygon', points: R(x, y, x + w, y + h), role }); sh.push({ kind: 'text', at: [x + w / 2, y + h * 0.66], text: t1, size: 's', anchor: 'middle', role: 'note' }); if (t2) sh.push({ kind: 'text', at: [x + w / 2, y + h * 0.28], text: t2, size: 's', anchor: 'middle', role: 'note' }); };
  box(3.2, 0.7, 2.8, 4.6, 'S1.f1', 'L1 → L2', 'zone');
  box(6.6, 3.9, 2.6, 1.4, 'S1.hole', '숙주 SL2');
  box(9.8, 3.9, 2.6, 1.4, 'S1.r.top', '숙주 hole');
  box(6.6, 0.7, 2.6, 1.4, 'S1.r.l · r.r', '숙주 f1');
  box(9.8, 0.7, 2.6, 1.4, 'S1.space', 'L1, 위끝 L2', 'zone');
  box(13.0, 3.9, 2.6, 1.4, 'SL2', '기댄 것');
  sh.push({ kind: 'arrow', points: [[13.0, 4.6], [12.4, 4.6]], role: 'ghost' });
  sh.push({ kind: 'polygon', points: R(0.4, 2.7, 2.8, 3.3), role: 'accent' });
  sh.push({ kind: 'text', at: [1.6, 3.0], text: '부분 S1', size: 's', anchor: 'middle', role: 'note' });
  return { id: 'F3', view: 'diagram', width: 16, height: 6, caption: '그림 3. 곧은 계단 S1 의 구성원과 두 레벨. 위 띠는 L2, 아래 띠는 L1 에 적히는 구성원이다. 단 f1 은 두 레벨에 걸쳐 하나의 ID(S1.f1)를 갖고, 칸 level = L1·top = L2 로 걸침을 적는다. 구멍 hole 과 위 난간 r.top 은 L2 에, 옆 난간과 계단실 실은 L1 에 적힌다. 위 판 SL2 는 S1 의 구성원이 아니라 기댄 것이다(D-077 과 같은 방향). 우리 제안이며 결정이 아니다. 근거: gen.mjs, C2, C3, C6.', shapes: sh };
})();

// F2: 곧은 계단 생성 (L1 평면, L2 평면, 단면)
const planW = 3.0, planH = 8.8;
const withLabels = (S, pid, lvl, ids) => ids.map(([id, xy, text]) => T(xy, text ?? id.replace(`${pid}.`, '')));
const F1 = {
  id: 'F1', view: 'plan', wide: true, units: 'm',
  caption: '그림 1. 곧은 계단 S1 을 펼친 결과. H = 3.30, 단 높이 최대 0.18 → 19단(r ≈ 0.174), 디딤 18 × 0.28. (a) L1 평면: 단 f1 과 오름 화살표, 1.2 m 절단선(평면은 절단 위 단도 윤곽으로 그린 구성 평면이다). (b) L2 평면: 위 판 SL2 에 뚫린 hole(머리 높이 2.10 이 모자라는 첫 디딤부터 도착 변까지), 아래로 보이는 단. (c) 단면: 단 f1(절단), 위 판의 구멍. 우리 폴리곤으로 계산해 그렸다. 근거: gen.mjs, C7, C8.',
  panels: [
    { title: 'L1 평면', width: planW, height: planH, shapes: [...planShapes(s1, 'S1', 'L1', { cutLine: true }), ...withLabels(s1, 'S1', 'L1', [['S1.f1', [1.95, 4.6], 'f1']]), T([0.5, 0.6], 'space')] },
    { title: 'L2 평면', width: planW, height: planH, shapes: [...planShapes(s1, 'S1', 'L2'), T([1.95, 6.0], 'hole'), T([1.95, 1.6], 'SL2')] },
    { title: '단면', width: 9.4, height: 4.4, view: 'section', shapes: [...sectionShapes(s1, 'S1', { dx: 0.6 }), T([5.0, 0.9], 'f1'), T([7.0, 4.0], 'hole')] },
  ],
};
// F3: U 계단 생성
const uW = 3.6, uH = 6.2;
const F2 = {
  id: 'F2', view: 'plan', wide: true, units: 'm',
  caption: `그림 2. U자 계단 S2 를 펼친 결과. 같은 19단을 아래 단 f1 ${at(s2, 'S2.f1').n}단, 위 단 f2 ${at(s2, 'S2.f2').n}단으로 나누고 그 사이에 참 land(높이 +${at(s2, 'S2.land').z.toFixed(3)}, 레벨이 아님)를 놓았다. (a) L1 평면: f1 오름, 참, f2. (b) L2 평면: hole 은 f2 의 도착 변에서 참 끝까지. (c) 단면(f1 을 지나는 자리): f1·참은 절단, f2 는 너머. 근거: gen.mjs, C8, C9.`,
  panels: [
    { title: 'L1 평면', width: uW, height: uH, shapes: [...planShapes(s2, 'S2', 'L1', { cutLine: true }), T([0.45, 4.75], 'land'), T([0.45, 0.6], 'space')] },
    { title: 'L2 평면', width: uW, height: uH, shapes: [...planShapes(s2, 'S2', 'L2'), T([0.45, 4.75], 'hole')] },
    { title: '단면', width: 6.6, height: 4.4, view: 'section', shapes: [...sectionShapes(s2, 'S2', { dx: 0.6 }), T([5.0, 1.6], 'land')] },
  ],
};
// F4·F5: 곧은 계단 단 높이 바꾸기 T3 (19 → 20단) — 단면 전/후, 평면 전/후(+ 폭 바꾸기 T1)
const t3a = SNAP['S1.T3'], t1a = SNAP['S1.T1'];
const chg1 = RES.tests.find((t) => t.part === 'S1' && t.key === 'T3').diff.changed;
const chg1w = RES.tests.find((t) => t.part === 'S1' && t.key === 'T1').diff.changed;
const short = (ids, p) => ids.map((i) => i.replace(`${p}.`, '')).join(', ');
const F4 = {
  id: 'F4', view: 'section', units: 'm',
  caption: `그림 4. 곧은 계단의 단 높이 최대를 0.18 → 0.17 로 바꾼 시험(T3)의 단면. (a) 전 19단(r = ${at(s1, 'S1.f1').r}), (b) 후 ${at(t3a, 'S1.f1').n}단(r = ${at(t3a, 'S1.f1').r}). 단 f1 이 디딤 하나만큼(0.28) 길어지고 위 판의 구멍이 따라 움직였다(파란 선 = 바뀐 구성원). 단 수는 f1 의 칸이므로 구성원 ID 는 생기거나 사라지지 않는다. 근거: results.json T3, C7.`,
  panels: [
    { title: '전 19단', width: 9.4, height: 4.4, shapes: [...sectionShapes(s1, 'S1', { dx: 0.6 }), T([5.0, 0.9], 'S1.f1')] },
    { title: `후 ${at(t3a, 'S1.f1').n}단`, width: 9.4, height: 4.4, shapes: [...sectionShapes(t3a, 'S1', { dx: 0.6, accent: chg1 }), T([5.0, 0.9], 'S1.f1')] },
  ],
};
const F5 = {
  id: 'F5', view: 'plan', units: 'm',
  caption: `그림 5. 곧은 계단 변경 시험의 평면. (a) 전 L2 평면, (b) T3 후 L2 평면: hole 이 0.28 길어졌다. (c) T1(폭 1.20 → 1.50) 후 L1 평면: f1·hole·space 가 넓어졌다. 두 시험 모두 구성원 ID 여섯이 그대로이고, 바뀐 구성원은 T3 에서 ${short(chg1, 'S1')}, T1 에서 ${short(chg1w, 'S1')} 이다. 난간 셋은 숙주(f1, hole) 참조만 적혀 있어 기록이 바뀌지 않았다. 근거: results.json T1·T3.`,
  panels: [
    { title: '전 L2', width: 3.4, height: planH, shapes: [...planShapes(s1, 'S1', 'L2'), T([1.95, 6.0], 'hole')] },
    { title: 'T3 후 L2', width: 3.4, height: planH, shapes: [...planShapes(t3a, 'S1', 'L2', { accent: chg1 }), T([1.95, 6.0], 'hole')] },
    { title: 'T1 후 L1', width: 3.4, height: planH, shapes: [...planShapes(t1a, 'S1', 'L1', { accent: chg1w }), T([2.25, 3.2], 'f1')] },
  ],
};
// F6·F7: U 계단 단 수 −1 (T4: 19 → 18) 전/후, 단면과 L1 평면
const t4u = SNAP['S2.T4'];
const chg2 = RES.tests.find((t) => t.part === 'S2' && t.key === 'T4').diff.changed;
const ctl2 = RES.tests.find((t) => t.part === 'S2' && t.key === 'T4').control;
const F6 = {
  id: 'F6', view: 'section', units: 'm',
  caption: `그림 6. U자 계단의 단 높이 최대를 0.18 → 0.185 로 바꾼 시험(T4)의 단면(f1 을 지나는 자리). (a) 전 19단(10 + 9), (b) 후 ${at(t4u, 'S2.f1').n + at(t4u, 'S2.f2').n}단(${at(t4u, 'S2.f1').n} + ${at(t4u, 'S2.f2').n}). 참 land 높이가 +${at(s2, 'S2.land').z.toFixed(3)} → +${at(t4u, 'S2.land').z.toFixed(3)} 로 내려왔다. 참 높이는 레벨이 아니라 n1·r 에서 나온다. 근거: results.json T4, C9.`,
  panels: [
    { title: '전 10 + 9', width: 6.6, height: 4.4, shapes: [...sectionShapes(s2, 'S2', { dx: 0.6 }), T([5.2, 1.6], 'land')] },
    { title: `후 ${at(t4u, 'S2.f1').n} + ${at(t4u, 'S2.f2').n}`, width: 6.6, height: 4.4, shapes: [...sectionShapes(t4u, 'S2', { dx: 0.6, accent: chg2 }), T([5.2, 1.6], 'land')] },
  ],
};
const F7 = {
  id: 'F7', view: 'plan', units: 'm',
  caption: `그림 7. 같은 시험(T4)의 L1 평면. (a) 전, (b) 후: f1 이 디딤 하나 짧아지고 참과 f2 가 따라 움직였다(파란 선). 구성원 ID 열은 모두 유지됐다. 단 하나하나를 구성원으로 두는 대조군에서는 단 ID 하나(${short(ctl2.removed, 'S2')})가 사라지고, 아래에서 센 순번이 같은 단 ${ctl2.moved}개의 ID 가 f2 쪽으로 밀려 바뀐다. 근거: results.json T4.`,
  panels: [
    { title: '전 L1', width: uW, height: uH, shapes: [...planShapes(s2, 'S2', 'L1'), T([0.45, 4.75], 'land')] },
    { title: '후 L1', width: uW, height: uH, shapes: [...planShapes(t4u, 'S2', 'L1', { accent: chg2 }), T([0.45, 4.75], 'land')] },
  ],
};
// F8: IFC 묶음 꼴 대응도
const F8 = (() => {
  const sh = [];
  const box = (x, y, w, h, t1, t2, role = 'mass') => { sh.push({ kind: 'polygon', points: R(x, y, x + w, y + h), role }); sh.push({ kind: 'text', at: [x + w / 2, y + h * 0.66], text: t1, size: 's', anchor: 'middle', role: 'note' }); if (t2) sh.push({ kind: 'text', at: [x + w / 2, y + h * 0.27], text: t2, size: 's', anchor: 'middle', role: 'note' }); };
  box(0.2, 4.6, 3.4, 1.3, '구성 기록 S1', '부분 + 역할표', 'zone');
  box(5.4, 4.6, 3.8, 1.3, 'IfcStair', 'PredefinedType', 'zone');
  box(11.0, 4.6, 4.8, 1.3, 'IfcGroup (선택)', 'IfcRelAssignsToGroup');
  box(4.2, 1.9, 2.4, 1.3, 'IfcStairFlight', 'f1, f2');
  box(6.9, 1.9, 2.4, 1.3, 'IfcSlab', 'LANDING');
  box(9.6, 1.9, 2.4, 1.3, 'IfcRailing', 'r.*');
  box(12.4, 1.9, 3.4, 1.3, 'IfcOpeningElement', 'hole → SL2');
  box(12.4, 0.1, 3.4, 1.3, 'IfcSpace', 'space 계단실');
  box(0.2, 1.9, 3.4, 1.3, 'L1 층 / L2 층', '포함 / 참조');
  sh.push({ kind: 'arrow', points: [[3.6, 5.25], [5.4, 5.25]], role: 'accent', text: '추천', textAt: [4.5, 5.65] });
  sh.push({ kind: 'arrow', points: [[7.3, 4.6], [5.4, 3.2]], role: 'accent' });
  sh.push({ kind: 'arrow', points: [[7.3, 4.6], [8.1, 3.2]], role: 'accent' });
  sh.push({ kind: 'arrow', points: [[7.3, 4.6], [10.8, 3.2]], role: 'accent' });
  sh.push({ kind: 'text', at: [11.6, 3.9], text: 'IfcRelAggregates', size: 's', anchor: 'middle', role: 'note' });
  sh.push({ kind: 'arrow', points: [[9.2, 5.25], [11.0, 5.25]], role: 'ghost' });
  sh.push({ kind: 'arrow', points: [[13.4, 4.6], [14.2, 3.2]], role: 'ghost' });
  sh.push({ kind: 'arrow', points: [[15.8, 5.0], [16.15, 5.0], [16.15, 0.75], [15.8, 0.75]], role: 'ghost' });
  sh.push({ kind: 'arrow', points: [[5.4, 4.9], [3.6, 3.2]], role: 'note' });
  sh.push({ kind: 'text', at: [3.1, 4.05], text: '포함 1 + 참조', size: 's', anchor: 'middle', role: 'note' });
  sh.push({ kind: 'text', at: [0.3, 0.6], text: 'IfcElementAssembly: 부분이 물리 요소만일 때', size: 's', anchor: 'start', role: 'note' });
  return { id: 'F8', view: 'diagram', width: 16.4, height: 6.2, caption: '그림 8. 계단 부분의 IFC 대응(추천안). 물리 구성원(단·참·난간)은 IfcStair 아래 IfcRelAggregates 로 묶는다(파란 화살표). 구멍(IfcOpeningElement)과 계단실(IfcSpace)은 IfcElement 의 분해 부분이 될 수 없어 IfcStair 밖에 두고, 부분 전체의 묶음이 필요하면 IfcGroup 으로 덧붙인다(옅은 화살표, 선택). 계단은 L1 층에 포함되고 L2 층에서 참조된다. 물리 요소만으로 된 다른 부분에는 IfcElementAssembly 가 맞는다. 근거: C8~C17, C21, C25, C34.', shapes: sh };
})();

// ================= 6. 표 =================
const tblDefs = {
  caption: '표 1. 계단 정의 두 개(다섯 칸, 시험용 표기)',
  head: ['칸', '곧은계단@v0', 'U계단@v0'],
  rows: [
    ['이름 (IFC 짝)', DEFS.곧은계단.ifc, DEFS.U계단.ifc],
    ['인자', DEFS.곧은계단.params, DEFS.U계단.params],
    ['적용 조건', DEFS.곧은계단.cond, DEFS.U계단.cond],
    ['액션 순서', DEFS.곧은계단.steps.map((s, i) => `${i + 1}) ${s}`).join(' '), DEFS.U계단.steps.map((s, i) => `${i + 1}) ${s}`).join(' ')],
    ['결과 불변식', DEFS.곧은계단.inv.join(' · '), DEFS.U계단.inv.join(' · ')],
  ],
};
const recRow = (pid) => { const g = RES.gen[pid], P = g.record; return [P.id, P.def, Object.entries(P.args).map(([k, v]) => `${k} ${typeof v === 'object' ? `(${v.x}, ${v.y})` : v}`).join(', '), Object.entries(P.members).map(([r, i]) => `${r} → ${i}`).join(', '), P.leans.join(', ')]; };
const tblRecord = { caption: '표 2. 구성 기록 두 개(펼친 직후)', head: ['부분 ID', '정의@판', '인자', '역할 → 구성원 ID', '기댄 것'], rows: [recRow('S1'), recRow('S2')] };
const lvName = (x) => (x.level ? (x.top && x.top !== x.level ? `${x.level} → ${x.top}` : x.level) : x.t === 'flight' ? `(참) → ${x.top}` : '(없음: 참 높이)');
const memRow = (x) => [x.id, { flight: '단', landing: '참', opening: '판 뚫기', railing: '난간', space: '실' }[x.t], lvName(x), x.t === 'flight' ? `n ${x.n}, r ${x.r}` : x.t === 'landing' ? `z +${x.z}` : x.host || x.use || '', { flight: 'IfcStairFlight', landing: 'IfcSlab LANDING', opening: 'IfcOpeningElement', railing: 'IfcRailing', space: 'IfcSpace' }[x.t]];
const tblMembers = { caption: '표 3. 구성원과 레벨 칸(제안). ID 에는 레벨이 없고, level·top 칸이 걸침을 적는다', head: ['구성원 ID', '종류', 'level → top', '주요 칸', 'IFC 짝'], rows: [...RES.gen.S1.members, ...RES.gen.S2.members].map(memRow) };
const yes = (b) => (b ? '유지' : '바뀜');
const tblTests = {
  caption: '표 4. 폭·단 높이·레벨 높이 바꾸기 판정표(구성원 = 단 묶음 꼴, 대조군 = 단 하나하나를 구성원으로)',
  head: ['계단', '시험', '단 수', '구성원 ID', '유지 / 바뀜 / 더함 / 지움', '불변식', '대조군 더함 / 지움 / 옮겨감'],
  rows: RES.tests.map((t) => [t.part, `${t.key} ${t.name}`, `${t.n[0]} → ${t.n[1]}`, yes(t.idsKept), `${t.diff.kept.length} / ${t.diff.changed.length} / ${t.diff.added.length} / ${t.diff.removed.length}`, t.invOk ? `통과 (머리 ${t.minClear ?? '-'})` : '실패', `${t.control.added.length} / ${t.control.removed.length} / ${t.control.moved}`]),
};

// ================= 7. data.json =================
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const TT = (pid, key) => RES.tests.find((t) => t.part === pid && t.key === key);
const V = {
  nTests: RES.tests.length, nKept: RES.tests.filter((t) => t.idsKept).length, nInv: RES.tests.filter((t) => t.invOk).length,
  s1m: RES.gen.S1.members.length, s2m: RES.gen.S2.members.length,
  ctlTotal: RES.tests.filter((t) => t.control.added.length + t.control.removed.length > 0).length,
  ctlMoved: RES.tests.filter((t) => t.control.moved > 0).length,
  t2chg: TT('S1', 'T2').diff.changed.length, t5n: `${TT('S1', 'T5').n[0]} → ${TT('S1', 'T5').n[1]}`,
  landZ0: at(s2, 'S2.land').z.toFixed(3), landZ4: at(t4u, 'S2.land').z.toFixed(3),
  s2n1: at(s2, 'S2.f1').n, s2n2: at(s2, 'S2.f2').n,
};
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => (V[k] === undefined ? `{{${k}}}` : String(V[k]))) : x);
const tables = { defs: tblDefs, record: tblRecord, members: tblMembers, tests: tblTests };
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : typeof b === 'string' ? fill(b) : b && b.list ? { list: b.list.map(fill) } : b && b.note ? { note: fill(b.note) } : b));
art.summary = art.summary.map(fill); art.abstract = fill(art.abstract); art.conclusion = art.conclusion.map(fill);
for (const c of art.claims) c.claim = fill(c.claim);
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...art, figures: [F1, F2, F3, F4, F5, F6, F7, F8] }, null, 1) + '\n');
console.log(JSON.stringify({ V, tests: RES.tests.map((t) => [t.part, t.key, t.n.join('→'), t.idsKept, t.diff.changed.length, t.diff.kept.length, t.invOk, t.minClear, t.control.added.length, t.control.removed.length, t.control.moved]) }));
