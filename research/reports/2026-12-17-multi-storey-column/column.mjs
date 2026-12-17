#!/usr/bin/env node
// #73 계산: 여러 층 기둥(한 요소 L1~L3)과 층마다 쪼갠 기둥을 같은 장면에 놓고, 평면 뷰(뷰 정의서 v0.1: 레벨 + 절단 1.20)가
// 어느 기둥 ID 를 자르는지, 층 소속(포함·참조)이 어떻게 나오는지, 이음에서 쪼개면 무엇이 바뀌는지 본다. 엔진이 아니다.
// 보고서 도판 파이프라인(0단계)이다. 외부 의존성 없음. 실행하면 results.json 을 쓰고 검사 K1~K8 이 틀리면 멈춘다.
// 좌표는 m. 치수(H-300 기둥 0.30, H-500 보, 데크 판 0.15, 층고 3.60)는 예시다. 구조 계산이 아니다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
export const r2 = (v) => Math.round(v * 100) / 100;
const EPS = 1e-9;
const fail = (m) => { throw new Error(m); };

// ---------- 장면 ----------
export const LEVELS0 = { L1: 0, L2: 3.6, L3: 7.2 };
export const STOREYS0 = [{ id: '1F', level: 'L1' }, { id: '2F', level: 'L2' }, { id: '3F', level: 'L3' }];
export const AX = { 1: 0, 2: 6, 3: 12 }, AY = { A: 0, B: 6 };
export const COL = { b: 0.3, mat: 'steel' }, BEAM = { depth: 0.5, mat: 'steel' }, DECK = { t: 0.15, mat: 'composite' };
// 쌍 표 v0.5: 수직 steel × 수평 steel·composite 이면 관통(D-029 B, D-037 B)
const PAIR = { 'steel|steel': true, 'steel|composite': true };
const passes = (c, h) => (c.pass_through ?? PAIR[`${c.mat}|${h.mat}`]) === true;

// 기둥 원본: 축 1·2 는 한 요소(L1~L3), 축 3 은 층마다 하나(L1~L2, L2~L3)로 적었다
export function columns() {
  const out = [];
  for (const u of ['1', '2']) for (const v of ['A', 'B']) out.push({ id: `C${u}${v}`, at: [u, v], base_level: 'L1', top_level: 'L3', ...COL });
  for (const v of ['A', 'B']) {
    out.push({ id: `C3${v}·1`, at: ['3', v], base_level: 'L1', top_level: 'L2', ...COL });
    out.push({ id: `C3${v}·2`, at: ['3', v], base_level: 'L2', top_level: 'L3', ...COL });
  }
  return out;
}

// 위끝(ADR-0018 + 관통 예외): top_level 아래 보 → 판 → top_level. 관통이면 top_level.
export function zRange(c, LV) {
  const zmin = LV[c.base_level] + (c.base_offset ?? 0);
  const top = LV[c.top_level];
  const pass = passes(c, BEAM) && passes(c, DECK);
  const zmax = pass ? top : top - DECK.t - BEAM.depth;
  return [r2(zmin), r2(zmax)];
}
const foot = (c) => { const x = AX[c.at[0]], y = AY[c.at[1]], h = c.b / 2; return [r2(x - h), r2(y - h), r2(x + h), r2(y + h)]; };

// 수평 부재: 레벨 L2·L3 에 데크 판(윗면 = 레벨)과 축 A·B 위 보
export function horizontals(LV) {
  const out = [];
  for (const L of ['L2', 'L3']) {
    out.push({ id: `S${L.slice(1)}`, kind: 'slab', z: [r2(LV[L] - DECK.t), LV[L]], level: L });
    for (const v of ['A', 'B']) out.push({ id: `B${L.slice(1)}${v}`, kind: 'beam', z: [r2(LV[L] - DECK.t - BEAM.depth), r2(LV[L] - DECK.t)], level: L });
  }
  return out;
}

// ---------- 평면 뷰(EL-X-view v0.1 3절): level + cut_offset 1.20, top = 위 레벨, bottom = depth = 이 레벨 ----------
// 절단: zmin < cut < zmax. 너머: bottom ≤ zmax ≤ cut (윗면이 bottom 과 같아도 든다 = 발밑 판 규칙을 기둥에도). 머리 위: cut ≤ zmin < top.
export function classify([zmin, zmax], v) {
  if (zmin < v.cut - EPS && zmax > v.cut + EPS) return 'cut';
  if (zmax <= v.cut + EPS && zmax >= v.bottom - EPS && zmin < v.top) return 'beyond';
  if (zmin >= v.cut - EPS && zmin < v.top - EPS) return 'overhead';
  return 'out';
}
export function planView(level, LV, cols, { h = 1.2 } = {}) {
  const names = Object.keys(LV).sort((a, b) => LV[a] - LV[b]);
  const i = names.indexOf(level), bottom = LV[level];
  const top = i + 1 < names.length ? LV[names[i + 1]] : bottom + 3.6;
  const v = { level, cut: r2(bottom + h), bottom, top };
  const rows = cols.map((c) => ({ id: c.id, z: zRange(c, LV), foot: foot(c) })).map((r) => ({ ...r, cls: classify(r.z, v) }));
  // 가려진 것은 그리지 않는다(D-002): 같은 자리의 절단 기둥이 덮는 너머 기둥은 빠진다
  const cutFeet = rows.filter((r) => r.cls === 'cut').map((r) => r.foot.join());
  for (const r of rows) if (r.cls === 'beyond' && cutFeet.includes(r.foot.join())) r.cls = 'covered';
  const hz = horizontals(LV).map((e) => ({ id: e.id, kind: e.kind, cls: classify(e.z, v) }));
  return { view: v, cols: rows, hz, cut: rows.filter((r) => r.cls === 'cut').map((r) => r.id), beyond: rows.filter((r) => r.cls === 'beyond').map((r) => r.id) };
}

// ---------- 층 소속(제안): 포함 = base_level 을 참조하는 층, 참조 = 기둥 높이 구간과 길이 > 0 으로 겹치는 나머지 층 ----------
export function storeyOf(c, LV, ST) {
  const sorted = [...ST].sort((a, b) => LV[a.level] - LV[b.level]);
  const span = sorted.map((s, k) => ({ id: s.id, lo: LV[s.level], hi: k + 1 < sorted.length ? LV[sorted[k + 1].level] : Infinity }));
  const [zmin, zmax] = zRange(c, LV);
  const contained = (sorted.find((s) => s.level === c.base_level) ?? span.find((s) => s.lo <= zmin + EPS && zmin < s.hi - EPS))?.id;
  const referenced = span.filter((s) => s.id !== contained && Math.min(zmax, s.hi) - Math.max(zmin, s.lo) > EPS).map((s) => s.id);
  return { contained, referenced };
}

// ---------- 이음에서 쪼갠 경우: C1A 를 L2 + s 에서 아래 조각·위 조각 둘로 ----------
export function splitAt(c, s) {
  return [
    { ...c, id: `${c.id}·아래`, top_level: 'L2', pass_through: true, top_offset_abs: s },
    { ...c, id: `${c.id}·위`, base_level: 'L2', base_offset: s },
  ];
}
function zRangeSplit(c, LV) {
  if (c.top_offset_abs != null) return [r2(LV[c.base_level]), r2(LV.L2 + c.top_offset_abs)];
  return zRange(c, LV);
}

// ---------- 정규형(제안): 같은 자리·단면·재료이고 아래 기둥 위끝 = 위 기둥 아래끝이면 하나로 합친다(최대 연속) ----------
export function mergeMaximal(cols, LV) {
  const key = (c) => [c.at.join(), c.b, c.mat].join('|');
  const groups = new Map();
  for (const c of cols) { const k = key(c); groups.set(k, [...(groups.get(k) ?? []), c]); }
  const out = [];
  for (const g of groups.values()) {
    g.sort((a, b) => zRange(a, LV)[0] - zRange(b, LV)[0]);
    let cur = { ...g[0], parts: [g[0].id] };
    for (const c of g.slice(1)) {
      if (Math.abs(zRange(cur, LV)[1] - zRange(c, LV)[0]) < EPS) cur = { ...cur, top_level: c.top_level, parts: [...cur.parts, c.id] };
      else { out.push(cur); cur = { ...c, parts: [c.id] }; }
    }
    out.push(cur);
  }
  return out.map((c) => ({ ...c, id: c.parts.length > 1 ? c.parts[0].replace(/·\d$/, '') : c.id }));
}

// ---------- 검사 ----------
export function all() {
  const LV = { ...LEVELS0 }, cols = columns();
  const P = Object.fromEntries(['L1', 'L2', 'L3'].map((L) => [L, planView(L, LV, cols)]));
  const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  // K1 L1 평면, K2 L2 평면: 축 1·2 의 한 요소 기둥 ID 가 두 평면에 모두 절단으로 나온다
  if (!same(P.L1.cut, ['C1A', 'C1B', 'C2A', 'C2B', 'C3A·1', 'C3B·1'])) fail(`K1 ${P.L1.cut}`);
  if (!same(P.L2.cut, ['C1A', 'C1B', 'C2A', 'C2B', 'C3A·2', 'C3B·2'])) fail(`K2 ${P.L2.cut}`);
  const both = P.L1.cut.filter((id) => P.L2.cut.includes(id));
  if (!same(both, ['C1A', 'C1B', 'C2A', 'C2B'])) fail('K2 같은 ID');
  const covered = P.L2.cols.filter((r) => r.cls === 'covered').map((r) => r.id);
  if (!same(covered, ['C3A·1', 'C3B·1'])) fail('K2 덮임');
  // K3 L3 평면: 기둥은 모두 L3 에서 끝나 절단 없음. 윗면이 bottom 과 같아 너머(판 joins 자리에 보이는 기둥 윗면)
  if (P.L3.cut.length !== 0 || P.L3.beyond.length !== 6) fail('K3');
  // K4 층 소속
  const M = Object.fromEntries(cols.map((c) => [c.id, storeyOf(c, LV, STOREYS0)]));
  if (!(M.C1A.contained === '1F' && same(M.C1A.referenced, ['2F']))) fail('K4 C1A');
  if (!(M['C3A·1'].contained === '1F' && M['C3A·1'].referenced.length === 0)) fail('K4 C3A·1');
  if (!(M['C3A·2'].contained === '2F' && M['C3A·2'].referenced.length === 0)) fail('K4 C3A·2');
  // K5 이음에서 쪼개면 L2 평면에 나오는 ID 가 이음 높이에 따라 바뀐다(절단 4.80)
  const splice = [0.6, 1.0, 1.2, 1.5].map((s) => {
    const parts = splitAt(cols[0], s);
    const v = P.L2.view;
    const cls = parts.map((p) => ({ id: p.id, z: zRangeSplit(p, LV), cls: classify(zRangeSplit(p, LV), v) }));
    return { s, z: r2(LV.L2 + s), parts: cls, cutId: cls.filter((x) => x.cls === 'cut').map((x) => x.id) };
  });
  if (splice[0].cutId[0] !== 'C1A·위' || splice[3].cutId[0] !== 'C1A·아래' || splice[2].cutId.length !== 0) fail('K5');
  // K6 정규형: 축 3 의 두 조각을 합치면 축 1·2 와 같은 꼴, 평면 발자국과 높이 구간은 그대로
  const merged = mergeMaximal(cols, LV);
  const m3 = merged.find((c) => c.id === 'C3A');
  if (!m3 || m3.top_level !== 'L3' || m3.parts.length !== 2) fail('K6 합치기');
  const footSet = (pv) => pv.cols.filter((r) => r.cls === 'cut').map((r) => r.foot.join()).sort().join(';');
  const geomSame = ['L1', 'L2', 'L3'].every((L) => footSet(planView(L, LV, cols)) === footSet(planView(L, LV, merged)));
  if (!geomSame) fail('K6 기하');
  const mMerged = storeyOf(m3, LV, STOREYS0);
  if (!(mMerged.contained === '1F' && same(mMerged.referenced, ['2F']))) fail('K6 소속');
  // K7 L2 를 +4.00 으로 옮긴다: 한 요소 기둥 길이는 그대로, 축 3 두 조각은 길이가 바뀐다. 평면 절단 ID 는 그대로
  const LV7 = { ...LV, L2: 4.0 };
  const P7 = planView('L2', LV7, cols);
  if (!same(P7.cut, P.L2.cut)) fail('K7');
  const len = (c, lv) => r2(zRange(c, lv)[1] - zRange(c, lv)[0]);
  const K7 = { C1A: [len(cols[0], LV), len(cols[0], LV7)], 'C3A·1': [len(cols[4], LV), len(cols[4], LV7)], 'C3A·2': [len(cols[5], LV), len(cols[5], LV7)] };
  // K8 L4(+10.80)·4F 를 더하고 C1A 의 top_level 을 L4 로: 참조 층이 저절로 2F·3F 가 된다(저장 칸 없음)
  const LV8 = { ...LV, L4: 10.8 }, ST8 = [...STOREYS0, { id: '4F', level: 'L4' }];
  const c8 = { ...cols[0], top_level: 'L4' };
  const M8 = storeyOf(c8, LV8, ST8);
  if (!(M8.contained === '1F' && same(M8.referenced, ['2F', '3F']))) fail('K8');
  const P8 = planView('L3', LV8, [c8]);
  if (P8.cut[0] !== 'C1A') fail('K8 L3 평면');
  // 판 joins: 관통 기둥이 판 두께 구간을 지나면 joins. 한 요소든 층마다든 같은 자리 여섯
  const joins = (sid, cs) => {
    const s = horizontals(LV).find((e) => e.id === sid);
    return cs.filter((c) => { const [a, b] = zRange(c, LV); return a < s.z[1] - EPS && b >= s.z[1] - EPS; }).map((c) => foot(c).join()).sort();
  };
  const J = { S2: joins('S2', cols).length, S3: joins('S3', cols).length, S2merged: joins('S2', merged).length };
  if (!(J.S2 === 6 && J.S3 === 6 && J.S2merged === 6)) fail(`joins ${JSON.stringify(J)}`);
  return { LV, cols: cols.map((c) => ({ id: c.id, z: zRange(c, LV), foot: foot(c), at: c.at, base_level: c.base_level, top_level: c.top_level })), P, M, splice, merged: merged.map((c) => ({ id: c.id, parts: c.parts, z: zRange(c, LV) })), mMerged, K7, M8, P8cut: P8.cut, J };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const A = all();
  writeFileSync(join(DIR, 'results.json'), JSON.stringify(A, null, 1) + '\n');
  console.log('K1 L1 절단', A.P.L1.cut.join(' '));
  console.log('K2 L2 절단', A.P.L2.cut.join(' '));
  console.log('K3 L3 너머', A.P.L3.beyond.join(' '));
  console.log('K4', JSON.stringify(A.M));
  console.log('K5', A.splice.map((s) => `${s.s}:${s.cutId.join('') || '없음'}`).join(' / '));
  console.log('K6', JSON.stringify(A.merged), JSON.stringify(A.mMerged));
  console.log('K7', JSON.stringify(A.K7), 'K8', JSON.stringify(A.M8), A.P8cut, 'joins', JSON.stringify(A.J));
}
