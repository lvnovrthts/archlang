// #92 질문 2: 한 건물 안에서 축 값이 섞일 때. 섞인 건물 셋을 조각마다 읽고, 건물 전체로도 읽어 비교한다.
import { stairSlab, point } from '../2026-12-19-form-type-axes/plans.mjs';
import { readSection } from '../2026-12-19-form-type-axes/form.mjs';
import { read, solve, compare, evaluate, byId, OUT, r2 } from './cells.mjs';

const mv = (poly, dx, dy) => poly.map(([x, y]) => [r2(x + dx), r2(y + dy)]);
const pick = (v) => ({ 윤곽: v.outline, 접근: v.access, 코어: v.core, 잇기: v.join, 높이비: v.height });

// ---------- M1 계단실형 + 탑상형(옆으로 이음). 판 5층, 탑 15층 ----------
export function m1() {
  const slab = stairSlab(2, 5, '판');
  const t = point(15);
  const tower = { ...t, id: '탑', rooms: t.rooms.map((r) => ({ ...r, id: `탑${r.id}`, poly: mv(r.poly, 31.6, -3.7) })), doors: t.doors.map((d) => ({ ...d, at: mv([d.at], 31.6, -3.7)[0] })) };
  const whole = { id: '판+탑', fh: 2.9, unitFloors: 1, floors: 15, rooms: [...slab.rooms, ...tower.rooms], doors: [...slab.doors, ...tower.doors] };
  const R = { 판: read(slab), 탑: read(tower), 전체: read(whole) };
  // 이음: 판의 마지막 세대와 탑의 세대가 맞닿은 벽 길이(DCEL 인접 변에서)
  const D = R.전체;
  const isSlab = (s) => slab.rooms.some((r) => r.id === s), isTower = (s) => tower.rooms.some((r) => r.id === s);
  const joint = D.E.filter((e) => { const s = e.faces.map((f) => D.F[f].space); return (isSlab(s[0]) && isTower(s[1])) || (isSlab(s[1]) && isTower(s[0])); });
  const jLen = r2(joint.reduce((s, e) => s + Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]), 0));
  return { slab, tower, whole, v: Object.fromEntries(Object.entries(R).map(([k, x]) => [k, pick(x.v)])), jLen, joint: joint.map((e) => [e.p, e.q]) };
}

// ---------- M2 기단과 탑(위아래로 이음). 기단 3층(가게), 탑 8층(주거) ----------
export const M2 = {
  id: 'M2', rooms: { 가게1: [[0, 0, 12, 14]], 로비: [[12, 0, 18, 9]], 코어: [[12, 9, 18, 14]], 가게2: [[18, 0, 30, 14]], 가게3: [[30, 0, 40, 14]] },
  doors: [['가게1', OUT, 1.8], ['로비', OUT, 1.8], ['로비', '코어', 1.2], ['가게2', OUT, 1.8], ['가게3', OUT, 1.8]], win: [],
};
const n = (id, use, area, fn, share, who) => ({ id, use, area, fn, share, who, op: '관리' });
const P = (a, b) => ({ a, b, kind: '통행', str: '필수' }), Px = (a, b) => ({ a, b, kind: '통행', str: '금지' });
export const M2REQ = {
  nodes: [n('가게1', '거실', [100, 200], ['판매'], '*', ['손님', '안사람']), n('가게2', '거실', [100, 200], ['판매'], '*', ['손님', '안사람']), n('가게3', '거실', [100, 200], ['판매'], '*', ['손님', '안사람']), n('로비', '비거실', [30, 80], ['맞이'], 32, ['안사람']), n('코어', '계단실', [20, 40], ['계단'], 32, ['안사람'])],
  edges: [P(OUT, '가게1'), P(OUT, '가게2'), P(OUT, '가게3'), P(OUT, '로비'), P('로비', '코어'), Px('로비', '가게1'), Px('로비', '가게2'), Px('코어', '가게1'), Px('코어', '가게2')],
};
export function m2() {
  const S = solve(M2);
  const C = compare(M2REQ, S);
  const base = [[0, 40]], top = [[10, 26]];
  const fl = [base, base, base, ...Array(8).fill(top)];
  return { S, C, sec: { 전체: readSection(fl).value, 기단: readSection([base, base, base]).value, 탑: readSection(Array(8).fill(top)).value }, roof: r2(40 * 14 - 16 * 14) };
}

// ---------- M3 아래 가게 + 위 주거(#90 X1 상가주택). 1층 카페, 2~4층 한 층 한 집 ----------
export const M3 = {
  id: 'M3', rooms: { 카페홀: [[0, 0, 5.0, 9.6], [5.0, 5.4, 7.2, 9.6]], 계단실: [[5.0, 0, 7.2, 5.4]], 카페주방: [[0, 9.6, 7.2, 12.0]] },
  doors: [['카페홀', OUT, 1.5], ['계단실', OUT, 1.0], ['카페홀', '카페주방', 0.9]], win: ['카페홀'],
};
export function m3() {
  const g = byId.X1;
  const S = solve(M3);
  const here = ['카페홀', '카페주방', '계단실'];
  const g1 = { ...g, nodes: g.nodes.filter((x) => here.includes(x.id)) };
  const C = compare(g1, S, (e) => ![e.a, e.b].every((x) => x === OUT || here.includes(x)));
  // 조각마다 기능 값: 가게 조각과 주거 조각으로 나눠 #90 축을 다시 계산
  const shop = ['카페홀', '카페주방'];
  const part = (ids) => ({ nodes: g.nodes.filter((x) => ids.includes(x.id)), edges: g.edges.filter((e) => [e.a, e.b].every((x) => x === OUT || ids.includes(x))) });
  const home = g.nodes.map((x) => x.id).filter((x) => !shop.includes(x));
  const keys = ['섞임', '손님접면', '공용겹', '방구성'];
  const sel = (o) => Object.fromEntries(keys.map((k) => [k, o[k]]));
  return { S, C, v: { 전체: sel(evaluate(g)), 가게: sel(evaluate(part(shop))), 주거: sel(evaluate(part(home))) }, front: { shop: 5.0, stair: 2.2 } };
}
