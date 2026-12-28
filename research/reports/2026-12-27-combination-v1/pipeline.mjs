// #149 두 계산을 잇는 흐름 하나: 칸 계산(#136 combo.mjs) → 막힘 → 구간 풀기(#137 interval.mjs) → 판정 네 값과 고칠 방법.
// 1) 칸 계산이 함께면 가능. 2) 막음·조건부면 어긋난 칸을 본다. 어긋난 칸마다 "치수로 옮기는 법"(TRANS)이 있으면 구간 풀기로 넘긴다.
//    옮기는 법이 다른 형식을 더하는 것이면 이산(칸 계산의 몫, D-232)이고, 옮기는 법이 없으면 막음이 남는다(불가 후보, 반례를 찾을 때까지 후보).
// 3) 구간 풀기의 값: 조건부·빠듯함 → 조건부, 미정(끝값 확인) → 미정, 불가 후보 → 불가 후보. 비면 지렛대(fix)에서 고칠 방법을 뽑는다(D-231).
// 치수와 끝 값은 이 카드의 시험값이다. 끝 값마다 항·등급·종류를 단다(D-230). 정의 문장의 수(0.8 m, 1.5 m, 4 m, 15 m)는 "정의" 값이라 어림으로 친다.
import { compute } from '../2026-12-26-combination-test/combo.mjs';
import { term, bar, verdict, findFixes } from '../2026-12-26-interval-solving/interval.mjs';
import { PAIRS as P137, T as T137, beam } from '../2026-12-26-interval-solving/pairs.mjs';

const r3 = (x) => Math.round(x * 1000) / 1000;
export const T = {
  colHalf: term(0.3, '기둥 반 폭(기둥 0.6 어림)', '추정', '어림', 'C20'),
  clear: term(0.1, '창틀·멀리언 여유(어림)', '추정', '어림', 'C20'),
  readFront: term(1.5, '면 앞 기둥이 면의 차례로 읽히는 거리(어림)', '추정', '어림', 'C21'),
  cant10: term(2.1, '판 내민 길이 ≤ 판 두께 0.21 × 10 (어림)', '추정', '어림', 'C22'),
  tubeZone: term(1.0, '관(튜브)의 기둥이 외피로 남는 안쪽 거리(어림)', '추정', '어림', 'C23'),
  sunkW: term(2.0, '빛을 받는 선큰 최소 폭(어림)', '추정', '어림', 'C24'),
  siteA: term(5.0, '몸통과 대지 경계 사이 여유(예시 대지)', '추정', '어림', 'C24'),
  skin08: term(0.8, '이중 외피 간격 0.8 (정의 문장의 값)', '추정', '어림', 'C25'),
  balc15: term(1.5, '발코니 판 내밈 1.5 (정의 문장의 값)', '추정', '어림', 'C25'),
  gap4: term(4, '벌리기 틈 4 m (정의 문장의 값)', '추정', '어림', 'C26'),
  gap15: term(15, '흩어 놓기 동 사이 15 m 초과 (정의 문장의 값)', '추정', '어림', 'C26'),
  cornerMin: term(1.5, '열린 모서리로 읽히는 최소 내민 길이(어림)', '추정', '어림', 'C21'),
};
const neg = (t) => ({ ...t, v: -t.v, name: `− ${t.name}` });

// 어긋난 칸 → 치수 문제. covers: 이 치수 하나로 함께 풀린다고 보는 칸(우리 해석, 추정)
export const TRANS = {
  '매스:기단과 탑 | 매스:들어올리기': { covers: ['s_ground'], dim: '기단 지붕과 탑 사이 빈 높이 g', bars: P137.find((p) => p.id === 'P4').bars },
  '입면:거대 기둥 | 입면:띠창': { covers: ['e_col', 'e_h'], dim: '기둥 면에서 유리면 앞까지 δ (면 앞 +)', bars: [bar('입면:띠창: 띠가 기둥에 끊기지 않음', 'n', [T.colHalf, T.clear], []), bar('입면:거대 기둥: 면의 차례로 읽힘', 'n', [], [T.readFront])] },
  '입면:거대 기둥 | 입면:온 유리': { covers: ['e_h', 'e_v', 'e_col'], dim: '기둥 면에서 유리면 앞까지 δ (면 앞 +)', bars: [bar('입면:온 유리: 유리면이 기둥에 안 끊김', 'n', [T.colHalf, T.clear], []), bar('입면:거대 기둥: 면의 차례로 읽힘', 'n', [], [T.readFront])] },
  '입면:격자 틀 | 입면:띠창': { covers: ['e_open', 'e_col'], dim: '유리면에서 기둥 면까지 물림 δ (안쪽 +)', bars: [bar('입면:띠창: 기둥 뒤로 띠가 이어짐', 'n', [T.colHalf, T.clear], []), bar('구조: 판이 기둥 밖으로 내밈', 'd', [], [T.cant10])] },
  '입면:거대 기둥 | 입면:열린 모서리': { covers: ['e_corner'], dim: '끝 기둥에서 모서리까지 내민 길이 c', bars: [bar('입면:열린 모서리: 모서리가 빔으로 읽힘', 'n', [T.cornerMin], []), bar('구조: 판 내밈', 'd', [], [T.cant10])] },
  '단면:선큰 | 단면:필로티': { covers: ['s_ground'], dim: '몸통 밖 선큰 자리의 여유 a', bars: [bar('단면:선큰: 몸통 밖에 판다', 'n', [T.sunkW], []), bar('대지: 몸통과 경계 사이', 'd', [], [T.siteA])] },
  '입면:발코니 켜 | 입면:이중 외피': { covers: ['e_front'], dim: '면과 바깥 유리면 사이 간격 c', bars: [bar('입면:발코니 켜: 외피 안쪽에 판 1.5', 'n', [T.balc15], []), bar('입면:이중 외피: 간격 0.8', 'd', [T.skin08], [T.skin08])],
    fix: [{ id: 'wideSkin', label: '외피 간격을 1.5 m 이상으로 넓힌다(겨울 정원)', saves: 99, lever: '형식', grade: '추정' }, { id: 'juliet', label: '발코니 대신 0.8 m 안의 얕은 난간 켜', saves: 0.7, lever: '형식', grade: '추정' }] },
  '매스:벌리기 | 매스:흩어 놓기': { covers: ['m_gap'], dim: '덩어리 사이 틈 s', bars: [bar('매스:벌리기: 틈 4 m', 'd', [T.gap4], [T.gap4]), bar('매스:흩어 놓기: 15 m 넘게', 'n', [T.gap15], [])],
    fix: [{ id: 'wideSplit', label: '벌린 틈을 15 m 넘게(흩은 두 동으로 읽힘)', saves: 11, lever: '형식', grade: '추정' }, { id: 'scope', label: '벌린 쌍을 한 동으로 보고 쌍끼리 흩는다', saves: 99, lever: '범위', grade: '추정' }] },
  '입면:깊은 창 | 입면:온 유리': { covers: ['e_thick'], discrete: '차양 켜를 더해 깊이를 만든다(다른 형식을 더함)' },
};
// 61 형식 밖에서 온 짝(칸이 없다): #135 의 외피 튜브 × 띠창, #137 의 P3·P7
export const EXT = [
  { key: '구조:외피 튜브 | 입면:띠창', from: '#135 불가', dim: '유리면에서 외피 기둥 면까지 물림 δ (안쪽 +)', bars: [bar('입면:띠창: 기둥 뒤로 띠가 이어짐', 'n', [T.colHalf, T.clear], []), bar('구조:외피 튜브: 기둥이 외피에 남음', 'd', [], [T.tubeZone])] },
  { key: '계단:참 없는 곧은 한 단 | 지하 주차 층', from: '#137 P3 미정', ...pick('P3') },
  { key: '매스:판상형 동 아래만 지하 | 지하 주차:직각 양쪽', from: '#137 P7 미정', ...pick('P7') },
];
function pick(id) { const p = P137.find((q) => q.id === id); return { dim: p.dim, bars: p.bars, fix: p.fix }; }

const V4 = { 조건부: '조건부', 빠듯함: '조건부', '미정(끝값 확인)': '미정', '불가 후보': '불가 후보' };
export function solve(b, fix) {
  const v = verdict(b);
  const out = { iv: v.verdict, verdict: V4[v.verdict], lo: v.lo, hi: v.hi, width: v.width, endGrades: v.endGrades };
  if (v.empty) out.fixes = findFixes(-v.width, fix || []);
  return out;
}
export function run(key) {
  const [x, y] = key.split(' | ');
  const c = compute(x, y);
  const step = { key, slot: c.verdict, clash: c.clash.map((k) => k.slot) };
  if (c.verdict === '함께') return { ...step, path: '칸', verdict: '가능' };
  const t = TRANS[key];
  if (!t || !step.clash.every((s) => t.covers?.includes(s))) return { ...step, path: '칸', verdict: c.verdict === '조건부' ? '조건부' : '불가 후보', note: '치수로 옮기는 법 없음' };
  if (t.discrete) return { ...step, path: '이산', verdict: '조건부', fixText: t.discrete };
  return { ...step, path: '구간', dim: t.dim, ...solve(t.bars, t.fix) };
}
export function runExt(e) { return { key: e.key, slot: '칸 없음', clash: [], from: e.from, path: '구간', dim: e.dim, ...solve(e.bars, e.fix) }; }
// P3 을 무량판(l/30)으로 바꾸어 다시 푼 것: 고칠 방법이 말이 되는지 읽는 예
export function p3Flat() {
  const b = [bar('계단: 참 없는 곧은 한 단', 'n', [], [T137.stairRun]), bar('지하 주차 층(무량판 8.1/30)', 'n', [T137.clear27, { ...beam(8.1, 30), name: '무량판 두께 l/30 (8.1)', grade: '2차자료', kind: '기준', claim: 'C11' }], [])];
  return solve(b);
}
export function runAll() {
  const inner = Object.keys(TRANS).map(run);
  const ext = EXT.map(runExt);
  return { inner, ext, p3Flat: p3Flat() };
}
