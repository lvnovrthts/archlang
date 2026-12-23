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
    params: 'from: 아래 레벨, to: 위 레벨, host: 위 판, at: 출발 단코 왼끝 {x,y}, w: 폭, rmax: 단 높이 최대, g: 단 너비, hc: 머리 높이(시험값 2.10). [v0.2 더함] t: 판 두께(물매에 직각, 안쪽 모서리까지 최소, 기본 0.15 = IFC WaistThickness), struct: 구조 방식(기본 RC-종방향 = 판이 아래·위 판에 걸침. 그 밖에 RC-옆벽·RC-내밈·RC-톱니·철골-옆판·목조-옆판·목조-따낸옆판), bm: 계단보(기본 없음 = 판 끝이 받음, 위·아래·참 중 고름)',
    cond: 'to 가 from 보다 높고, host 판이 to 레벨에 있고, 출발 자리가 from 레벨 판 위일 때. [v0.2] struct = RC-종방향 일 때만 아래 기하로 펼친다(나머지는 칸만 있음)',
    steps: [
      '단 놓기 f1: n = ⌈H / rmax⌉, r = H / n, 디딤 n − 1 개(단은 구성원이 아니라 f1 의 파생 칸)',
      '[v0.2] 판 두께 f1: 밑면 = 안쪽 모서리를 이은 선(물매 r / g)에서 t / cosθ 아래로 나란한 선(파생). 아래 끝은 from 판 윗면에 얹힘(접촉 길이 t / sinθ), 위 끝은 host 판 끝면 전체에 붙고 밑면이 host 판 밑면과 만나는 선까지 판 아래로 이어짐',
      '판 뚫기 hole: host 판에, 도착 변 ~ 머리 높이가 모자라는 첫 디딤까지',
      '난간 세우기 r.l·r.r: 숙주 f1 의 왼쪽·오른쪽',
      '난간 세우기 r.top: 숙주 hole, 도착 변은 열림',
      '실 놓기 space: level = from, 용도 계단실, 위끝 = to',
    ],
    inv: ['n·r = H (단 높이 합 = 레벨 차)', '모든 단 높이 같음', '도착 변 = hole 의 한 변', '[v0.2] 물매에 직각 두께 = t (가운데 모든 안쪽 모서리), 끝 모서리 ≥ t', '[v0.2] 단 끝이 아래 판·위 판과 면으로 닿음(접촉 길이 > 0, 위 판은 끝면 전체)', '[v0.2] 걷는 자리(디딤·출발 앞) 위 모든 밑면(위 판) 아래 머리 높이 ≥ hc', '실 하나, level = from'],
  },
  U계단: {
    ifc: 'IfcStair HALF_TURN_STAIR',
    params: '곧은계단의 인자 + gap: 두 단 사이 틈, d: 참 깊이(기본 = w). [v0.2 더함] tl: 참 두께(기본 0.15), st: 참에서 위 단 첫 챌판의 엇갈림(기본 0 = 같은 선, 1 = 디딤 하나, 결정 요청 (바))',
    cond: '곧은계단과 같음 + 참 깊이 ≥ w',
    steps: [
      '단 놓기 f1: n = ⌈H / rmax⌉, n1 = ⌈n / 2⌉ 단, 앞으로',
      '참 놓기 land: 높이 = from + n1·r (레벨이 아님), 폭 2w + gap, 깊이 d, [v0.2] 두께 tl',
      '단 놓기 f2: n2 = n − n1 단, 뒤로',
      '[v0.2] 판 두께 f1·f2: 곧은계단과 같은 밑면. f1 위 끝은 참 끝면 전체에 붙고 밑면이 참 밑면과 만나는 선까지 이어짐, f2 아래 끝은 참 끝면에 붙음. 두 꺾임선의 차이는 파생값',
      '판 뚫기 hole: host 판에, f2 도착 변 ~ 참 끝',
      '난간 세우기 r.f1·r.f2·r.land·r.in·r.top',
      '실 놓기 space: level = from, 용도 계단실, 위끝 = to',
    ],
    inv: ['n·r = H', '모든 단 높이 같음(두 단 사이에서도)', '참 높이 = from + n1·r, 참 깊이 ≥ w', '도착 변 = hole 의 한 변', '[v0.2] 물매에 직각 두께 = t (두 단 모두)', '[v0.2] 단 끝이 아래 판·참·위 판과 면으로 닿음', '[v0.2] 걷는 자리(디딤·참·출발 앞) 위 모든 밑면(위 판·참·다른 단) 아래 머리 높이 ≥ hc', '실 하나, level = from'],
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
    A({ t: 'flight', role: 'f1', level: a.from, top: a.to, n, r: r3(r), g, rect: [x0, y0, x0 + w, y0 + L].map(r3), z: [z0, z1], dir: 1, th: a.t, struct: a.struct, joint: { bottom: `얹힘 ${a.from} 판`, top: `끝면 ${a.host}` } });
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
    A({ t: 'flight', role: 'f1', level: a.from, top: null, n: n1, r: r3(r), g, rect: [x0, y0, x0 + w, y0 + L1].map(r3), z: [z0, r3(zl)], dir: 1, th: a.t, struct: a.struct, joint: { bottom: `얹힘 ${a.from} 판`, top: `끝면 ${id}.land` } });
    A({ t: 'landing', role: 'land', level: null, z: r3(zl), rect: [x0, y0 + L1, x0 + 2 * w + gap, y0 + L1 + d].map(r3), th: a.tl });
    A({ t: 'flight', role: 'f2', level: null, top: a.to, n: n2, r: r3(r), g, rect: [x0 + w + gap, ya, x0 + 2 * w + gap, y0 + L1].map(r3), z: [r3(zl), z1], dir: -1, th: a.t, struct: a.struct, joint: { bottom: `끝면 ${id}.land`, top: `끝면 ${a.host}` } });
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
    S.parts.set(act.id, { id: act.id, def: `${act.def}@v1`, args: clone(act.args), members: Object.fromEntries(atoms.map((x) => [x.role, x.id])), leans: [act.args.from, act.args.to, act.args.host], step: S.log.length });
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

// ================= 3a. 판 두께와 만나는 자리 (v0.2, 12-22 평가: 다시) =================
// 단 묶음 단면(가로 u = 오름 방향 거리, 세로 z). 안쪽 모서리 i = 챌판 i 아래 끝 (u = (i−1)g, z = zs + (i−1)r).
// 밑면 = 안쪽 모서리를 이은 선에서 k = t / cosθ 아래로 나란한 선(IFC WaistThickness 의 정의를 그대로 기하로 옮김).
// 끝 받침: '얹힘'(아래 판이 단 밑으로 이어짐, 판 윗면 = zs) 또는 '끝면'(판이 단 끝에서 끊기고 그 끝면에 단이 붙음).
//   위 끝 '끝면': 단은 판 끝면 전체(두께 T)에 붙고, 밑면이 판 밑면과 만나는 선 um 까지 판 아래로 이어진다.
//   아래 끝 '끝면': 단은 판 끝면에 붙고, 판 밑면과 단 밑면이 만나는 선 uk 에서 꺾인다.
function flightSection({ n, r, g, t, zs, bottom, top }) {
  const tan = r / g, cos = g / Math.hypot(g, r), k = t / cos, ue = (n - 1) * g, ze = zs + n * r;
  const soff = (u) => zs + u * tan - k;
  const prof = [[0, zs]];
  { let u = 0, z = zs; for (let i = 1; i <= n; i++) { z += r; prof.push([u, z]); if (i < n) { u += g; prof.push([u, z]); } } }
  const corners = Array.from({ length: n }, (_, i) => [i * g, zs + i * r]);
  const poly = [...prof], free = []; // free: 밖으로 드러난 밑면(두께 재는 기준). 판의 밑면도 포함
  const J = { bottom: { kind: bottom.kind }, top: { kind: top.kind } };
  let uTop, uBot;
  if (top.kind === '끝면' && top.T > 0) {
    const zb = ze - top.T, um = (zb - zs + k) / tan;
    poly.push([ue, zb], [um, zb]); uTop = um;
    J.top = { kind: '끝면', contactV: top.T, contactH: r3(um - ue), kinkU: r3(um), full: true };
    free.push([[um, zb], [um + 6, zb]]);
  } else { poly.push([ue, soff(ue)]); uTop = ue; J.top = { kind: '없음', contactV: 0, contactH: 0, full: false }; }
  if (bottom.kind === '얹힘') {
    const ub = k / tan; uBot = ub;
    poly.push([ub, zs]);
    J.bottom = { kind: '얹힘', contactV: 0, contactH: r3(ub), kinkU: r3(ub) };
    free.push([[-6, zs - bottom.T], [ub, zs - bottom.T]]); // 아래 판 밑면(얹힌 구간까지)
  } else {
    const zb = zs - bottom.T, uk = (k - bottom.T) / tan;
    if (uk >= 0) { poly.push([uk, zb], [0, zb]); uBot = uk; J.bottom = { kind: '끝면', contactV: bottom.T, contactH: 0, kinkU: r3(uk) }; free.push([[-6, zb], [uk, zb]]); }
    else { poly.push([0, soff(0)]); uBot = 0; J.bottom = { kind: '끝면', contactV: r3(k), contactH: 0, kinkU: r3(uk) }; free.push([[-6, zb], [0, zb]]); }
  }
  free.push([[uBot, soff(uBot)], [uTop, soff(uTop)]]);
  const dseg = ([px, pz], [[ax, az], [bx, bz]]) => { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz; const s = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2)); return Math.hypot(px - ax - s * dx, pz - az - s * dz); };
  const thick = corners.map((c) => r3(Math.min(...free.map((sg) => dseg(c, sg)))));
  return { poly, corners, thick, k: r3(k), tan, cos, ue, ze, soff, uTop, uBot, J };
}
// 고치기 전(v0.1) 밑면: (출발, zs − 0.18) → (도착, ze − 0.18) 직선. 안쪽 모서리까지 물매에 직각 거리
function oldThick({ n, r, g, zs }) {
  const ue = (n - 1) * g, ze = zs + n * r, a = [0, zs - 0.18], b = [ue, ze - 0.18];
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  return Array.from({ length: n }, (_, i) => r3(Math.abs((i * g - a[0]) * dz - (zs + i * r - a[1]) * dx) / L));
}
// 구성원 단의 단면을 월드(y, z)로. 받침 판은 장면에서 찾는다
function flightWorld(S, pid, x) {
  const P = S.parts.get(pid), a = P.args, z1 = S.LV[a.to], hole = S.atoms.get(`${pid}.hole`).rect, land = S.atoms.get(`${pid}.land`);
  const ys = x.dir > 0 ? x.rect[1] : x.rect[3], ue = (x.n - 1) * x.g, yEnd = ys + x.dir * ue;
  const plateAt = (z, y, side) => { // 단 끝 y 의 바깥쪽(side) 에 윗면 z 인 판이 있는가
    if (Math.abs(z - z1) < EPS) { const yy = y + side * 0.01; return yy < hole[1] - EPS || yy > hole[3] + EPS ? T_SLAB : 0; }
    if (land && Math.abs(z - land.z) < 0.001) { const yy = y + side * 0.01; return yy > land.rect[1] && yy < land.rect[3] ? land.th : 0; }
    return 0;
  };
  const bottom = x.joint.bottom.startsWith('얹힘') ? { kind: '얹힘', T: T_SLAB } : { kind: '끝면', T: plateAt(x.z[0], ys, -x.dir) };
  const top = { kind: '끝면', T: plateAt(x.z[1], yEnd, x.dir) };
  const F = flightSection({ n: x.n, r: H_r(S, pid), g: x.g, t: x.th, zs: x.z[0], bottom, top });
  const W = ([u, z]) => [ys + x.dir * u, z];
  return { ...F, ys, yEnd, polyW: F.poly.map(W), W, lane: x.rect[0] };
}
const H_r = (S, pid) => { const a = S.parts.get(pid).args; const fl = [...S.atoms.values()].filter((x) => x.owner === pid && x.t === 'flight'); const n = fl.reduce((s, f) => s + f.n, 0); return (S.LV[a.to] - S.LV[a.from]) / n; };
// 머리 높이: 걷는 자리(디딤 앞끝·뒤끝, 참, 출발 앞 w)에서 그 위 가장 낮은 밑면까지. 같은 길(x 띠)만 본다
function headroom(S, pid) {
  const P = S.parts.get(pid), a = P.args, z1 = S.LV[a.to], z0 = S.LV[a.from], hole = S.atoms.get(`${pid}.hole`).rect, land = S.atoms.get(`${pid}.land`);
  const fl = [...S.atoms.values()].filter((x) => x.owner === pid && x.t === 'flight').map((x) => ({ x, F: flightWorld(S, pid, x) }));
  const over = (xl, y, zf) => { // 머리 위 밑면들
    const zs = [];
    if (y < hole[1] - EPS || y > hole[3] + EPS) zs.push(z1 - T_SLAB);
    if (land && y > land.rect[1] + EPS && y < land.rect[3] - EPS) zs.push(land.z - land.th);
    for (const { x, F } of fl) if (x.rect[0] === xl) { const u = (y - F.ys) * x.dir; if (u > 0 && u < F.uTop) zs.push(F.soff(u)); }
    return Math.min(...zs.filter((z) => z > zf + EPS), Infinity) - zf;
  };
  let minWalk = Infinity;
  for (const { x, F } of fl) for (let i = 1; i < x.n; i++) for (const u of [(i - 1) * x.g + 0.001, i * x.g - 0.001]) minWalk = Math.min(minWalk, over(x.rect[0], F.ys + x.dir * u, x.z[0] + i * H_r(S, pid)));
  if (land) for (let y = land.rect[1] + 0.01; y < land.rect[3]; y += 0.05) for (const { x } of fl) minWalk = Math.min(minWalk, over(x.rect[0], y, land.z));
  const f1 = fl[0];
  for (let y = f1.F.ys - a.w; y < f1.F.ys; y += 0.05) minWalk = Math.min(minWalk, over(f1.x.rect[0], y, z0));
  // 아래 레벨 바닥에서 단·참 밑으로 머리 높이가 모자라는 구역(걷는 자리 아님, 계단 밑 공간). 길마다 y 구간 길이
  const low = [];
  for (const { x } of fl) {
    let len = 0;
    const sp = S.atoms.get(`${pid}.space`).rect;
    for (let y = sp[1] + 0.005; y < sp[3]; y += 0.01) { const c = over(x.rect[0], y, z0); if (c > 0 && c < a.hc - EPS) len += 0.01; }
    low.push({ lane: x.role, len: r3(len) });
  }
  return { minWalk: r3(minWalk), low };
}

// ================= 3. 결과 불변식 =================
function invariants(S, id) {
  const P = S.parts.get(id), a = P.args, m = (r) => S.atoms.get(`${id}.${r}`);
  const H = S.LV[a.to] - S.LV[a.from], fl = [...S.atoms.values()].filter((x) => x.owner === id && x.t === 'flight');
  const nTot = fl.reduce((s, f) => s + f.n, 0), r = fl[0].r, land = m('land');
  const out = [];
  out.push(['n·r = H', Math.abs(nTot * (H / nTot) - H) < EPS && fl.every((f) => Math.abs(f.r - r3(H / nTot)) < EPS)]);
  out.push(['단 높이 같음', fl.every((f) => f.r === r)]);
  const hole = m('hole');
  if (P.def.startsWith('곧은계단')) out.push(['도착 변 = hole 변', Math.abs(hole.rect[3] - m('f1').rect[3]) < EPS]);
  else {
    const f1 = m('f1');
    out.push(['참 높이 = from + n1·r', Math.abs(land.z - r3(S.LV[a.from] + f1.n * (H / nTot))) < 0.001]);
    out.push(['참 깊이 ≥ w', land.rect[3] - land.rect[1] >= a.w - EPS]);
    out.push(['도착 변 = hole 변', Math.abs(hole.rect[1] - m('f2').rect[1]) < EPS || hole.rect[1] < m('f2').rect[1]]);
  }
  // [v0.2] 판 두께: 가운데 안쪽 모서리는 모두 t, 끝 모서리는 t 이상
  const geo = fl.map((x) => ({ x, F: flightWorld(S, id, x) }));
  const thickOk = geo.every(({ x, F }) => F.thick.every((v) => v >= x.th - 0.001) && F.thick.slice(1, -1).every((v) => Math.abs(v - x.th) <= 0.001));
  out.push(['물매에 직각 두께 = t', thickOk]);
  // [v0.2] 만나는 자리: 아래 끝 접촉 > 0, 위 끝은 판(참) 끝면 전체
  const jointOk = geo.every(({ F }) => (F.J.bottom.contactH > 0.05 || F.J.bottom.contactV > 0.05) && F.J.top.full && F.J.top.contactV > 0.05);
  out.push(['단 끝이 판·참과 면으로 닿음', jointOk]);
  // [v0.2] 머리 높이: 걷는 자리 위 모든 밑면(위 판, 참, 다른 단)
  const hr = headroom(S, id);
  out.push([`머리 높이 ≥ ${a.hc}`, hr.minWalk >= a.hc - EPS]);
  const spaces = [...S.atoms.values()].filter((x) => x.owner === id && x.t === 'space');
  out.push(['실 하나, level = from', spaces.length === 1 && spaces[0].level === a.from]);
  const minT = Math.min(...geo.flatMap(({ F }) => F.thick)), maxT = Math.max(...geo.flatMap(({ F }) => F.thick.slice(1, -1)));
  const joints = Object.fromEntries(geo.map(({ x, F }) => [x.role, F.J]));
  const kinks = land ? (() => { const g1 = geo.find((q) => q.x.role === 'f1').F, g2 = geo.find((q) => q.x.role === 'f2').F; const y1 = g1.ys + g1.J.top.kinkU, y2 = g2.ys - g2.J.bottom.kinkU; return { f1: r3(y1), f2: r3(y2), gap: r3(Math.abs(y1 - y2)) }; })() : null;
  return { ok: out.every(([, v]) => v), items: out, minClear: hr.minWalk, low: hr.low, thick: [r3(minT), r3(maxT)], joints, kinks, n: nTot, r: r3(H / nTot) };
}

// ================= 4. 장면과 시험 =================
const BASE_ARGS = {
  S1: { def: '곧은계단', args: { from: 'L1', to: 'L2', host: 'SL2', at: { x: 0.4, y: 1.3 }, w: 1.2, rmax: 0.18, g: 0.28, hc: 2.1, t: 0.15, struct: 'RC-종방향', bm: '없음' } },
  S2: { def: 'U계단', args: { from: 'L1', to: 'L2', host: 'SL2', at: { x: 0.4, y: 1.3 }, w: 1.2, gap: 0.1, rmax: 0.18, g: 0.28, hc: 2.1, t: 0.15, struct: 'RC-종방향', bm: '없음', tl: 0.15, st: 0 } },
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
    RES.tests.push({ part: pid, key: t.key, name: t.name, n: [inv0.n, inv.n], r: [inv0.r, inv.r], diff: { kept: diff.kept, changed: diff.changed, added: diff.added, removed: diff.removed }, idsKept, inv: inv.items, invOk: inv.ok, minClear: inv.minClear, thick: inv.thick, low: inv.low, kinks: inv.kinks, control: { added: ctl.added, removed: ctl.removed, moved, total: [steps0.length, steps1.length] } });
    SNAP[`${pid}.${t.key}`] = S;
  }
}
// [v0.2] 고치기 전 밑면의 두께(비교용): 안쪽 모서리마다 물매에 직각 거리
RES.old = Object.fromEntries(['S1', 'S2'].map((pid) => { const S = SNAP[`${pid}.base`], f = S.atoms.get(`${pid}.f1`); const th = oldThick({ n: f.n, r: H_r(S, pid), g: f.g, zs: f.z[0] }); return [pid, { f1: { first: th[0], last: th[th.length - 1], min: Math.min(...th), max: Math.max(...th) } }]; }));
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
      // [v0.2] 판 두께 t: 밑면은 안쪽 모서리 선에서 t / cosθ 아래로 나란한 선, 끝은 받침 판과 면으로 만난다(flightSection)
      void pts;
      const F = flightWorld(S, pid, x);
      sh.push({ kind: 'polygon', points: F.polyW.map(([yy, zz]) => [Y(yy), Z(zz)]), role: acc.has(x.id) ? 'accent' : x.role === 'f2' ? 'beyond' : 'cut' });
    }
    if (x.t === 'landing') sh.push({ kind: 'polygon', points: R(Y(x.rect[1]), Z(x.z - x.th), Y(x.rect[3]), Z(x.z)), role: acc.has(x.id) ? 'accent' : 'cut' });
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
  return { id: 'F6', view: 'diagram', width: 16, height: 6, caption: '그림 6. 곧은 계단 S1 의 구성원과 두 레벨. 위 띠는 L2, 아래 띠는 L1 에 적히는 구성원이다. 단 f1 은 두 레벨에 걸쳐 하나의 ID(S1.f1)를 갖고, 칸 level = L1·top = L2 로 걸침을 적는다. 구멍 hole 과 위 난간 r.top 은 L2 에, 옆 난간과 계단실 실은 L1 에 적힌다. 위 판 SL2 는 S1 의 구성원이 아니라 기댄 것이다(D-077 과 같은 방향). 우리 제안이며 결정이 아니다. 근거: gen.mjs, C2, C3, C6.', shapes: sh };
})();

// F2: 곧은 계단 생성 (L1 평면, L2 평면, 단면)
const planW = 3.0, planH = 8.8;
const withLabels = (S, pid, lvl, ids) => ids.map(([id, xy, text]) => T(xy, text ?? id.replace(`${pid}.`, '')));
const F1 = {
  id: 'F4', view: 'plan', wide: true, units: 'm',
  caption: '그림 4. 곧은 계단 S1 을 펼친 결과. H = 3.30, 단 높이 최대 0.18 → 19단(r ≈ 0.174), 디딤 18 × 0.28. (a) L1 평면: 단 f1 과 오름 화살표, 1.2 m 절단선(평면은 절단 위 단도 윤곽으로 그린 구성 평면이다). (b) L2 평면: 위 판 SL2 에 뚫린 hole(머리 높이 2.10 이 모자라는 첫 디딤부터 도착 변까지), 아래로 보이는 단. (c) 단면: 단 f1(절단), 위 판의 구멍. 우리 폴리곤으로 계산해 그렸다. 단면은 v0.2 에서 판 두께 t 0.15 와 받침 판과 만나는 꼴로 다시 그렸다(그림 1·3). 근거: gen.mjs, C7, C8, C41.',
  panels: [
    { title: 'L1 평면', width: planW, height: planH, shapes: [...planShapes(s1, 'S1', 'L1', { cutLine: true }), ...withLabels(s1, 'S1', 'L1', [['S1.f1', [1.95, 4.6], 'f1']]), T([0.5, 0.6], 'space')] },
    { title: 'L2 평면', width: planW, height: planH, shapes: [...planShapes(s1, 'S1', 'L2'), T([1.95, 6.0], 'hole'), T([1.95, 1.6], 'SL2')] },
    { title: '단면', width: 9.4, height: 4.4, view: 'section', shapes: [...sectionShapes(s1, 'S1', { dx: 0.6 }), T([5.0, 0.9], 'f1'), T([7.0, 4.0], 'hole')] },
  ],
};
// F3: U 계단 생성
const uW = 3.6, uH = 6.2;
const F2 = {
  id: 'F5', view: 'plan', wide: true, units: 'm',
  caption: `그림 5. U자 계단 S2 를 펼친 결과. 같은 19단을 아래 단 f1 ${at(s2, 'S2.f1').n}단, 위 단 f2 ${at(s2, 'S2.f2').n}단으로 나누고 그 사이에 참 land(높이 +${at(s2, 'S2.land').z.toFixed(3)}, 레벨이 아님)를 놓았다. (a) L1 평면: f1 오름, 참, f2. (b) L2 평면: hole 은 f2 의 도착 변에서 참 끝까지. (c) 단면(f1 을 지나는 자리): f1·참은 절단, f2 는 너머. v0.2: 참 두께 ${at(s2, 'S2.land').th}, f1 밑면은 참 밑면과 만나는 선까지 이어지고 f2 는 참 끝면에 붙는다(그림 3). 근거: gen.mjs, C8, C9, C41.`,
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
  id: 'F7', view: 'section', units: 'm',
  caption: `그림 7. 곧은 계단의 단 높이 최대를 0.18 → 0.17 로 바꾼 시험(T3)의 단면. (a) 전 19단(r = ${at(s1, 'S1.f1').r}), (b) 후 ${at(t3a, 'S1.f1').n}단(r = ${at(t3a, 'S1.f1').r}). 단 f1 이 디딤 하나만큼(0.28) 길어지고 위 판의 구멍이 따라 움직였다(파란 선 = 바뀐 구성원). 단 수는 f1 의 칸이므로 구성원 ID 는 생기거나 사라지지 않는다. 판 두께는 단 수가 바뀌어도 어느 모서리에서나 t 0.15 다(v0.2 불변식). 근거: results.json T3, C7, C54.`,
  panels: [
    { title: '전 19단', width: 9.4, height: 4.4, shapes: [...sectionShapes(s1, 'S1', { dx: 0.6 }), T([5.0, 0.9], 'S1.f1')] },
    { title: `후 ${at(t3a, 'S1.f1').n}단`, width: 9.4, height: 4.4, shapes: [...sectionShapes(t3a, 'S1', { dx: 0.6, accent: chg1 }), T([5.0, 0.9], 'S1.f1')] },
  ],
};
const F5 = {
  id: 'F8', view: 'plan', units: 'm',
  caption: `그림 8. 곧은 계단 변경 시험의 평면. (a) 전 L2 평면, (b) T3 후 L2 평면: hole 이 0.28 길어졌다. (c) T1(폭 1.20 → 1.50) 후 L1 평면: f1·hole·space 가 넓어졌다. 두 시험 모두 구성원 ID 여섯이 그대로이고, 바뀐 구성원은 T3 에서 ${short(chg1, 'S1')}, T1 에서 ${short(chg1w, 'S1')} 이다. 난간 셋은 숙주(f1, hole) 참조만 적혀 있어 기록이 바뀌지 않았다. 근거: results.json T1·T3.`,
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
  id: 'F9', view: 'section', units: 'm',
  caption: `그림 9. U자 계단의 단 높이 최대를 0.18 → 0.185 로 바꾼 시험(T4)의 단면(f1 을 지나는 자리). (a) 전 19단(10 + 9), (b) 후 ${at(t4u, 'S2.f1').n + at(t4u, 'S2.f2').n}단(${at(t4u, 'S2.f1').n} + ${at(t4u, 'S2.f2').n}). 참 land 높이가 +${at(s2, 'S2.land').z.toFixed(3)} → +${at(t4u, 'S2.land').z.toFixed(3)} 로 내려왔다. 참 높이는 레벨이 아니라 n1·r 에서 나온다. v0.2: 참 밑면과 두 단 밑면의 꺾임선 차이는 ${RES.tests.find((q) => q.part === 'S2' && q.key === 'T4').kinks.gap} m 다. 근거: results.json T4, C9, C41.`,
  panels: [
    { title: '전 10 + 9', width: 6.6, height: 4.4, shapes: [...sectionShapes(s2, 'S2', { dx: 0.6 }), T([5.2, 1.6], 'land')] },
    { title: `후 ${at(t4u, 'S2.f1').n} + ${at(t4u, 'S2.f2').n}`, width: 6.6, height: 4.4, shapes: [...sectionShapes(t4u, 'S2', { dx: 0.6, accent: chg2 }), T([5.2, 1.6], 'land')] },
  ],
};
const F7 = {
  id: 'F10', view: 'plan', units: 'm',
  caption: `그림 10. 같은 시험(T4)의 L1 평면. (a) 전, (b) 후: f1 이 디딤 하나 짧아지고 참과 f2 가 따라 움직였다(파란 선). 구성원 ID 열은 모두 유지됐다. 단 하나하나를 구성원으로 두는 대조군에서는 단 ID 하나(${short(ctl2.removed, 'S2')})가 사라지고, 아래에서 센 순번이 같은 단 ${ctl2.moved}개의 ID 가 f2 쪽으로 밀려 바뀐다. 근거: results.json T4.`,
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
  return { id: 'F11', view: 'diagram', width: 16.4, height: 6.2, caption: '그림 11. 계단 부분의 IFC 대응(추천안). 물리 구성원(단·참·난간)은 IfcStair 아래 IfcRelAggregates 로 묶는다(파란 화살표). 구멍(IfcOpeningElement)과 계단실(IfcSpace)은 IfcElement 의 분해 부분이 될 수 없어 IfcStair 밖에 두고, 부분 전체의 묶음이 필요하면 IfcGroup 으로 덧붙인다(옅은 화살표, 선택). 계단은 L1 층에 포함되고 L2 층에서 참조된다. 물리 요소만으로 된 다른 부분에는 IfcElementAssembly 가 맞는다. 근거: C8~C17, C21, C25, C34.', shapes: sh };
})();

// ================= 5b. v0.2 그림: 고친 점, 만드는 법, 만나는 자리 =================
const P2 = (pts, dx, dz) => pts.map(([u, z]) => [r3(u + dx), r3(z + dz)]);
const s1f = at(s1, 'S1.f1'), s1G = flightWorld(s1, 'S1', s1f), s1r = H_r(s1, 'S1');
// 그림 1: 고친 점. (a) 전: v0.1 밑면 (b) 후: v0.2 밑면
const FA = (() => {
  const dx = 0.6, dz = 0.4, Y = (y) => r3(y - s1G.ys + dx), Z = (z) => r3(z + dz), z1 = s1.LV.L2, yE = s1G.yEnd;
  const base = () => [
    { kind: 'polygon', points: R(0, Z(-0.2), Y(yE) + 1.0, Z(0)), role: 'cut' },
    { kind: 'polygon', points: R(Y(yE), Z(z1 - T_SLAB), Y(yE) + 1.0, Z(z1)), role: 'cut' },
  ];
  const prof = s1G.poly.slice(0, 2 * s1f.n).map(([u, z]) => [Y(s1G.ys + u), Z(z)]);
  const oldPoly = [...prof, [Y(yE), Z(z1 - 0.18)], [Y(s1G.ys), Z(-0.18)]];
  const newPoly = s1G.polyW.map(([y, z]) => [Y(y), Z(z)]);
  const o = RES.old.S1.f1;
  const pa = [...base(), { kind: 'polygon', points: oldPoly, role: 'ghost' },
    { kind: 'arrow', points: [[1.4, 0.2], [0.75, Z(-0.05)]], role: 'accent', text: `${Math.round(o.first * 1000) / 10} cm`, textAt: [1.9, 0.12] },
    { kind: 'arrow', points: [[Y(yE) - 1.4, Z(z1) + 0.45], [Y(yE) - 0.08, Z(z1 - 0.19)]], role: 'accent', text: `${Math.round(o.last * 1000) / 10} cm`, textAt: [Y(yE) - 1.9, Z(z1) + 0.45] },
  ];
  const pb = [...base(), { kind: 'polygon', points: newPoly, role: 'cut' }];
  return {
    id: 'F1', view: 'section', units: 'm', wide: true,
    caption: `그림 1. 이번 판(v0.2)에서 고친 점. 곧은 계단 S1(H 3.30, 19단, r ${s1f.r}, g ${s1f.g}) 단면. (a) v0.1: 밑면을 (출발, −0.18) 에서 (도착, +3.30 − 0.18) 로 곧게 그어, 디딤 18개에 단 19개를 오르는 물매보다 가팔랐다. 안쪽 모서리까지 물매에 직각인 두께가 첫 모서리 ${Math.round(o.first * 1000) / 10} cm 에서 맨 위 ${Math.round(o.last * 1000) / 10} cm 로 줄고, 단이 아래 판에 파고들며 위 판과는 모서리에서만 닿았다(옅은 선). (b) v0.2: 밑면은 안쪽 모서리를 이은 선에서 t / cosθ 아래로 나란한 선이다. 아래 끝은 L1 판 위에 ${s1G.J.bottom.contactH} m 얹히고, 위 끝은 SL2 판 끝면 전체(0.20)에 붙고 판 밑면과 만나는 선까지 ${s1G.J.top.contactH} m 더 이어진다. 두께를 재는 법은 그림 3 (a) 에 확대했다. 계산해 그린 우리 폴리곤. 근거: gen.mjs, results.json, C36, C37, C41.`,
    panels: [
      { title: '전 v0.1: 밑면이 물매보다 가파름', width: 7.6, height: 4.4, shapes: pa },
      { title: '후 v0.2: 어디서나 직각 두께 t', width: 7.6, height: 4.4, shapes: pb },
    ],
  };
})();

// 그림 2: 만드는 법 일곱 가지(개념 단면, 단 다섯, 우리 폴리곤)
const FB = (() => {
  const n = 5, r = 0.175, g = 0.28, t = 0.15, W = 2.4, Hh = 1.6;
  const prof = (x0, z0) => { const p = [[x0, z0]]; let x = x0, z = z0; for (let i = 1; i <= n; i++) { z += r; p.push([x, z]); if (i < n) { x += g; p.push([x, z]); } } return p; };
  const panels = [];
  // (a) RC 종방향
  { const G = flightSection({ n, r, g, t, zs: 0.45, bottom: { kind: '끝면', T: 0.2 }, top: { kind: '끝면', T: 0.2 } });
    const dx = 0.5, sh = [{ kind: 'polygon', points: P2(G.poly, dx, 0), role: 'cut' },
      { kind: 'polygon', points: R(0.05, 0.25, dx, 0.45), role: 'cut' }, { kind: 'polygon', points: R(r3(dx + G.ue), r3(G.ze - 0.2), W - 0.05, r3(G.ze)), role: 'cut' },
      { kind: 'arrow', points: [[dx + 0.3, 0.2], [dx + G.ue - 0.1, r3(G.ze - 0.55)]], role: 'accent' }];
    panels.push({ title: 'RC 판, 위아래 걸침', width: W, height: Hh, shapes: sh }); }
  // (b) RC 톱니꼴 밑면(접힌 판)
  { const p = prof(0.5, 0.45), q = p.map(([x, z]) => [r3(x + 0.12), r3(z - 0.12)]).reverse();
    const sh = [{ kind: 'polygon', points: [...p, [p[p.length - 1][0] + 0.12, p[p.length - 1][1]], ...q.slice(0, -1), [0.5, q[q.length - 1][1]]], role: 'cut' },
      { kind: 'polygon', points: R(0.05, 0.13, 0.62, 0.45), role: 'cut' }, { kind: 'polygon', points: R(1.74, 1.12, W - 0.05, 1.32), role: 'cut' },
      { kind: 'arrow', points: [[0.9, 0.15], [1.7, 0.75]], role: 'accent' }];
    panels.push({ title: 'RC 톱니꼴 밑면', width: W, height: Hh, shapes: sh }); }
  // (c) RC 단 하나: 옆벽 걸침(왼쪽) | 한쪽 벽에서 내밈(오른쪽). 폭 방향 단면, 폭은 줄여 그림
  { const sh = [{ kind: 'polygon', points: R(0.05, 0.1, 0.15, 1.5), role: 'cut' }, { kind: 'polygon', points: R(1.0, 0.1, 1.1, 1.5), role: 'cut' },
      { kind: 'polygon', points: R(0.15, 0.7, 1.0, 0.95), role: 'cut' }, { kind: 'polygon', points: R(0.15, 0.95, 1.0, 1.125), role: 'beyond' },
      { kind: 'arrow', points: [[0.575, 0.5], [0.2, 0.5]], role: 'accent' }, { kind: 'arrow', points: [[0.575, 0.5], [0.95, 0.5]], role: 'accent' },
      { kind: 'polygon', points: R(1.4, 0.1, 1.55, 1.5), role: 'cut' },
      { kind: 'polygon', points: [[1.55, 0.75], [2.35, 0.85], [2.35, 0.95], [1.55, 0.95]], role: 'cut' }, { kind: 'polygon', points: R(1.55, 0.95, 2.35, 1.125), role: 'beyond' },
      { kind: 'arrow', points: [[2.2, 0.5], [1.6, 0.5]], role: 'accent' }];
    panels.push({ title: 'RC 단: 옆벽 걸침 | 벽에서 내밈', width: W, height: Hh, shapes: sh }); }
  // (e) 철골 옆판: 경사 옆판(ㄷ형강·판) + 디딤판(콘크리트 채운 철판 등), 위아래 보
  { const x0 = 0.5, z0 = 0.45, p = prof(x0, z0), tan = r / g, d = 0.22;
    const nose = (x) => z0 + r + (x - x0) * tan; // 단코 선
    const xa = x0 - 0.05, xb = x0 + (n - 1) * g + 0.05;
    const sh = [{ kind: 'polygon', points: [[xa, r3(nose(xa) - 0.05)], [xb, r3(nose(xb) - 0.05)], [xb, r3(nose(xb) - 0.05 - d)], [xa, r3(nose(xa) - 0.05 - d)]], role: 'beyond' }];
    for (let i = 1; i < n; i++) { const xL = x0 + (i - 1) * g, z = z0 + i * r; sh.push({ kind: 'polygon', points: R(r3(xL), r3(z - 0.04), r3(xL + g), r3(z)), role: 'cut' }); }
    sh.push({ kind: 'polygon', points: R(0.1, 0.05, 0.4, 0.4), role: 'cut' }, { kind: 'polygon', points: R(1.75, 0.95, 2.05, 1.3), role: 'cut' });
    sh.push({ kind: 'arrow', points: [[0.9, 0.2], [1.6, 0.62]], role: 'accent' });
    void p; panels.push({ title: '철골 옆판', width: W, height: Hh, shapes: sh }); }
  // (f) 목조 통 옆판(디딤을 옆판에 파 넣음)
  { const x0 = 0.5, z0 = 0.3, tan = r / g, d = 0.28, nose = (x) => z0 + r + (x - x0) * tan;
    const xa = x0 - 0.15, xb = x0 + (n - 1) * g + 0.15;
    const sh = [{ kind: 'polygon', points: [[xa, r3(nose(xa) + 0.06)], [xb, r3(nose(xb) + 0.06)], [xb, r3(nose(xb) + 0.06 - d)], [xa, r3(nose(xa) + 0.06 - d)]], role: 'beyond' }];
    for (let i = 1; i < n; i++) { const xL = x0 + (i - 1) * g, z = z0 + i * r; sh.push({ kind: 'polygon', points: R(r3(xL - 0.02), r3(z - 0.03), r3(xL + g), r3(z)), role: 'cut' }, { kind: 'polygon', points: R(r3(xL + g - 0.02), r3(z), r3(xL + g), r3(z + r - 0.03)), role: 'cut' }); }
    sh.push({ kind: 'arrow', points: [[0.9, 0.12], [1.6, 0.55]], role: 'accent' });
    panels.push({ title: '목조 통 옆판', width: W, height: Hh, shapes: sh }); }
  // (g) 목조 따낸 옆판: 옆판 윗변을 톱니로 따내고 디딤을 얹음
  { const x0 = 0.5, z0 = 0.3, tan = r / g, p = prof(x0, z0), d = 0.2;
    const soffitZ = (x) => z0 + (x - x0) * tan - d;
    const xa = x0, xb = x0 + (n - 1) * g;
    const sh = [{ kind: 'polygon', points: [...p.map(([x, z]) => [r3(x), r3(z - 0.03)]), [r3(xb), r3(soffitZ(xb))], [r3(xa), r3(soffitZ(xa) + 0.05)]], role: 'beyond' }];
    for (let i = 1; i < n; i++) { const xL = x0 + (i - 1) * g, z = z0 + i * r; sh.push({ kind: 'polygon', points: R(r3(xL - 0.03), r3(z - 0.03), r3(xL + g), r3(z)), role: 'cut' }); }
    sh.push({ kind: 'arrow', points: [[0.95, 0.05], [1.65, 0.45]], role: 'accent' });
    panels.push({ title: '목조 따낸 옆판', width: W, height: Hh, shapes: sh }); }
  return { id: 'F2', view: 'section', units: 'm', wide: true, caption: '그림 2. 계단을 만드는 일곱 가지 방식(여섯 칸, 개념 단면, 단 다섯, 같은 축척). (a) 철근콘크리트 판이 물매 방향으로 위아래 판·참(또는 계단보)에 걸친다. 우리 정의의 기본(struct = RC-종방향)이다. (b) 같은 걸침이지만 밑면도 단 모양으로 접힌 판이다. (c) 폭 방향 단면(폭은 줄여 그림): 왼쪽은 단 하나하나가 양쪽 옆벽(또는 옆보)에 걸치고, 오른쪽은 단이 한쪽 벽에서 내민다. (d) 철골: 경사 옆판(ㄷ형강·판·각관)이 위아래 보에 붙고 디딤판(콘크리트를 채운 철판, 그레이팅)이 옆판에 붙는다. (e) 목조 통 옆판: 디딤·챌판 끝을 옆판의 홈에 끼운다. (f) 목조 따낸 옆판: 옆판 윗변을 톱니로 따내고 디딤을 얹는다. 화살표는 힘이 받침으로 가는 방향. (a)·(b) 는 길이 방향 단면, (d)~(f) 는 옆판이 너머로 보이는 단면이다. 원본 도판을 옮기지 않고 원문 서술에서 우리 폴리곤으로 재구성했다. 근거: C38~C40, C42~C46.', panels };
})();

// 그림 3: 만나는 자리 상세. (a) 아래 판 얹힘 + 위 판 끝면 (b) 참, 같은 선 (c) 참, 디딤 하나 엇갈림 + 참 두께 t / cosθ
const landPanel = (st, tl, title) => {
  const n = 4, r = s1r, g = s1f.g, t = s1f.th, zl = 0.35 + n * r;
  const G1 = flightSection({ n, r, g, t, zs: 0.35, bottom: { kind: '얹힘', T: 0.2 }, top: { kind: '끝면', T: tl } });
  const G2 = flightSection({ n, r, g, t, zs: zl, bottom: { kind: '끝면', T: tl }, top: { kind: '없음' } });
  const x0 = 0.3, ye1 = x0 + G1.ue, ys2 = ye1 + st * g, yEnd = ye1 + Math.max(1.2, st * g + 1.0);
  const sh = [{ kind: 'polygon', points: R(0, 0.15, x0 + 0.6, 0.35), role: 'cut' }, { kind: 'polygon', points: P2(G1.poly, x0, 0), role: 'cut' },
    { kind: 'polygon', points: R(r3(ye1), r3(zl - tl), r3(yEnd), r3(zl)), role: 'cut' }];
  // f2 은 다른 길(너머). 오름 방향이 −y: u → y = ys2 − u. 위 끝은 그리지 않고 단 셋까지만
  const G2p = G2.poly.filter(([u]) => u <= 3 * g + EPS).map(([u, z]) => [r3(ys2 - u), r3(z)]);
  const um = 3 * g; G2p.push([r3(ys2 - um), r3(G2.soff(um))]);
  sh.push({ kind: 'polyline', points: G2p, role: 'beyond' });
  const k1 = ye1 + G1.J.top.kinkU - G1.ue, k2 = ys2 - G2.J.bottom.kinkU;
  sh.push({ kind: 'dot', at: [r3(k1), r3(zl - tl)], role: 'accent' }, { kind: 'dot', at: [r3(k2), r3(zl - tl)], role: 'accent' });
  if (Math.abs(k1 - k2) > 0.005) sh.push({ kind: 'dim', points: [[r3(Math.min(k1, k2)), r3(zl - tl)], [r3(Math.max(k1, k2)), r3(zl - tl)]], offset: -0.25, text: `꺾임선 차 ${r3(Math.abs(k1 - k2))}` });
  else sh.push(T([r3(k1 + 0.08), r3(zl - tl - 0.18)], '꺾임선 하나'));
  
  return { title, width: 3.0, height: 1.6, shapes: sh, gap: r3(Math.abs(k1 - k2)) };
};
const lp0 = landPanel(0, 0.15, '참: 같은 선, 참 두께 0.15'), lpk = s1f.th * Math.hypot(s1f.g, s1r) / s1f.g;
const lp1 = landPanel(1, lpk, `참: 디딤 하나 엇갈림, 참 두께 t/cosθ`);
const FC = (() => {
  const n = 6, r = s1r, g = s1f.g, t = s1f.th, zs = 0.35;
  const G = flightSection({ n, r, g, t, zs, bottom: { kind: '얹힘', T: 0.2 }, top: { kind: '끝면', T: 0.2 } });
  const x0 = 0.9, sh = [{ kind: 'polygon', points: R(0, 0.15, 3.0, 0.35), role: 'cut' }, { kind: 'polygon', points: P2(G.poly, x0, 0), role: 'cut' },
    { kind: 'polygon', points: R(r3(x0 + G.ue), r3(G.ze - 0.2), 3.0, r3(G.ze)), role: 'cut' },
    { kind: 'dim', points: [[x0, zs], [r3(x0 + G.J.bottom.contactH), zs]], offset: -0.08, text: ' ' }, T([0.02, r3(zs + 0.12)], `얹힘 ${G.J.bottom.contactH}`),
    { kind: 'dim', points: [[r3(x0 + G.ue), r3(G.ze - 0.2)], [r3(x0 + G.J.top.kinkU), r3(G.ze - 0.2)]], offset: -0.22, text: `밑면 이어짐 ${G.J.top.contactH}` },
    T([r3(x0 + G.ue + 0.1), r3(G.ze + 0.1)], '끝면 0.20')];
  { const c = G.corners[2], sn = Math.sin(Math.atan(G.tan)); sh.push({ kind: 'dim', points: [[r3(x0 + c[0]), r3(c[1])], [r3(x0 + c[0] + t * sn), r3(c[1] - t * G.cos)]], offset: 0.12, text: `t ${t}` }, { kind: 'dot', at: [r3(x0 + c[0]), r3(c[1])], role: 'accent' });
    const c2 = G.corners[4]; sh.push({ kind: 'dim', points: [[r3(x0 + c2[0]), r3(c2[1] - G.k)], [r3(x0 + c2[0]), r3(c2[1])]], offset: -0.1, text: `${G.k}` }, { kind: 'dot', at: [r3(x0 + c2[0]), r3(c2[1])], role: 'accent' }); }
  return { id: 'F3', view: 'section', units: 'm', wide: true, caption: `그림 3. 단이 판·참과 만나는 자리(같은 r ${s1f.r}, g ${s1f.g}, t ${s1f.th}, 우리 계산). (a) 두께 t 는 안쪽 모서리(점)에서 물매에 직각으로 잰다(IFC WaistThickness). 수직으로 재면 t / cosθ = ${G.k} 다. 아래 끝은 아래 판 윗면에 t / sinθ = ${G.J.bottom.contactH} m 얹히고, 위 끝은 위 판 끝면 전체에 붙은 뒤 밑면이 판 밑면과 만나는 선까지 ${G.J.top.contactH} m 판 아래로 이어진다. (b) U자 계단에서 두 단의 챌판이 참의 같은 선에서 시작하면(참 두께 0.15) 아래 단 밑면과 위 단 밑면이 참 밑면과 만나는 두 꺾임선이 ${lp0.gap} m 어긋난다(점). 차이는 g + 2(t / cosθ − 참 두께) / tanθ 다. (c) 위 단 첫 챌판을 디딤 하나(g) 참 쪽으로 밀고 참 두께를 t / cosθ(${r3(lpk)})로 두면 두 꺾임선이 한 선에 온다. (c) 는 우리 기하 계산이고, 이것이 실무 관행인지는 원문으로 확인하지 못했다(C47, 결정 요청 (바)). 근거: gen.mjs, C36, C41, C47.`,
    panels: [{ title: '아래 얹힘 · 위 끝면 · 두께 t', width: 3.0, height: 1.6, shapes: sh }, lp0, lp1].map(({ gap, ...p }) => (void gap, p)) };
})();
RES.landing = { same: lp0.gap, stagger: lp1.gap, tlStagger: r3(lpk) };
// 불변식 대조: (1) v0.1 밑면 (2) 참 두께 0.10 < t 에서 위 단이 참에 붙는 모서리
{ const f2 = at(s2, 'S2.f2'), r = H_r(s2, 'S2');
  const thin = flightSection({ n: f2.n, r, g: f2.g, t: f2.th, zs: f2.z[0], bottom: { kind: '끝면', T: 0.10 }, top: { kind: '끝면', T: T_SLAB } });
  RES.neg = { oldMin: RES.old.S1.f1.min, oldPass: RES.old.S1.f1.min >= s1f.th - 0.001, thinLanding: { tl: 0.10, min: Math.min(...thin.thick), pass: Math.min(...thin.thick) >= f2.th - 0.001 } }; }
writeFileSync(join(DIR, 'results.json'), JSON.stringify(RES, null, 1) + '\n');

// ================= 6. 표 =================
const tblDefs = {
  caption: '표 1. 계단 정의 두 개(다섯 칸, 시험용 표기). v0.2 에서 칸 t·struct·bm·tl·st 와 불변식 셋을 더해 정의 판을 @v1 로 올렸다([v0.2] 표시)',
  head: ['칸', '곧은계단@v1', 'U계단@v1'],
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
  caption: '표 4. 폭·단 높이·레벨 높이 바꾸기 판정표(구성원 = 단 묶음 꼴, 대조군 = 단 하나하나를 구성원으로). v0.2 에서 다시 돌림: 불변식에 판 두께·만나는 자리·머리 높이(참·다른 단 밑면 포함)를 더했다',
  head: ['계단', '시험', '단 수', '구성원 ID', '유지 / 바뀜 / 더함 / 지움', '불변식', '판 두께 최소 / 가운데 최대 (v0.2)', '대조군 더함 / 지움 / 옮겨감'],
  rows: RES.tests.map((t) => [t.part, `${t.key} ${t.name}`, `${t.n[0]} → ${t.n[1]}`, yes(t.idsKept), `${t.diff.kept.length} / ${t.diff.changed.length} / ${t.diff.added.length} / ${t.diff.removed.length}`, t.invOk ? `통과 ${t.inv.length}/${t.inv.length} (머리 ${t.minClear ?? '-'})` : '실패', `${t.thick[0]} / ${t.thick[1]}`, `${t.control.added.length} / ${t.control.removed.length} / ${t.control.moved}`]),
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
  oldFirst: Math.round(RES.old.S1.f1.first * 1000) / 10, oldLast: Math.round(RES.old.S1.f1.last * 1000) / 10,
  k: s1G.k, bear: s1G.J.bottom.contactH, topRun: s1G.J.top.contactH, landRun: RES.gen.S2.inv.joints.f1.top.contactH, f2kink: RES.gen.S2.inv.joints.f2.bottom.kinkU,
  kinkGap: RES.landing.same, tlSt: RES.landing.tlStagger, nItems: RES.tests[0].inv.length, nItemsU: RES.tests[5].inv.length,
  walkS1: RES.gen.S1.inv.minClear, walkS2: RES.gen.S2.inv.minClear, lowS1: RES.gen.S1.inv.low[0].len, lowS2a: RES.gen.S2.inv.low[0].len, lowS2b: RES.gen.S2.inv.low[1].len,
  negThin: RES.neg.thinLanding.min, kinkMin: Math.min(...RES.tests.filter((q) => q.kinks).map((q) => q.kinks.gap)), kinkMax: Math.max(...RES.tests.filter((q) => q.kinks).map((q) => q.kinks.gap)),
};
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => (V[k] === undefined ? `{{${k}}}` : String(V[k]))) : x);
const tables = { defs: tblDefs, record: tblRecord, members: tblMembers, tests: tblTests };
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : typeof b === 'string' ? fill(b) : b && b.list ? { list: b.list.map(fill) } : b && b.note ? { note: fill(b.note) } : b));
art.summary = art.summary.map(fill); art.abstract = fill(art.abstract); art.conclusion = art.conclusion.map(fill);
for (const c of art.claims) c.claim = fill(c.claim);
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...art, figures: [FA, FB, FC, F1, F2, F3, F4, F5, F6, F7, F8] }, null, 1) + '\n');
console.log(JSON.stringify({ V, tests: RES.tests.map((t) => [t.part, t.key, t.n.join('→'), t.idsKept, t.diff.changed.length, t.diff.kept.length, t.invOk, t.minClear, t.control.added.length, t.control.removed.length, t.control.moved]) }));
