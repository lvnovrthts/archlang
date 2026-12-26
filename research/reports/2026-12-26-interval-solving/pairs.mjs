// #137 조건 풀기 시험 v0 의 자료: 조건부 짝 일곱, 세 형식 이상의 묶음 하나, 구간으로 못 적는 조건, #136 조건부 14짝의 분류.
// 값마다 항(term)으로 적고 출처는 data.json 주장표의 C 번호다. 형식 이름은 #124·#136 의 이름을 쓰고, 주차·식재처럼
// 61 형식 밖의 것은 선행 보고서(#121·#123·#135)의 이름을 쓴다. 스키마 제안이 아니다(schema/ 는 A등급).
import { term, bar, intersect, verdict, sensitivity, findFixes, unfoldMultiple, unionWidth, samplePlan, denseOutcomes, clipPolygon, polygonArea } from './interval.mjs';

const r3 = (x) => Math.round(x * 1000) / 1000;

// ---------- 항: 값, 이름, 등급, 종류(법·기준·사례·어림·계산), 주장 ----------
export const T = {
  stall3: term(7.5, '일반형 구획 2.5 × 3대', '원문확인', '법', 'C1'),
  col: term(0.6, '기둥 폭(어림)', '추정', '어림', 'C8'),
  frameLo: term(6, '보 받침 판 스팬 아래끝', '원문확인', '기준', 'C13'),
  frameHi: term(12, '보 받침 판 스팬 위끝', '원문확인', '기준', 'C13'),
  clear23: term(2.3, '차로 높이 2.3', '원문확인', '법', 'C2'),
  clear27: term(2.7, '지상공원형 단지 2.7', '2차자료', '법', 'C5'),
  pilotiLo: term(2.35, '임대아파트 필로티 높이 최저', '원문확인', '사례', 'C14'),
  pilotiHi: term(4.8, '임대아파트 필로티 높이 최고', '원문확인', '사례', 'C14'),
  stairRun: term(3.0, '참 없이 오르는 높이 3.0', '2차자료', '법', 'C15'),
  storey: term(3.3, '한 층 높이(어림)', '추정', '어림', 'C23'),
  soilTree: term(0.7, '인공지반 교목 흙 0.7', '2차자료', '기준', 'C9'),
  drain: term(0.1, '배수층(어림)', '추정', '어림', 'C10'),
  room2: term(3.5, '2인 방 기물이 놓이는 너비(깊이 3.0)', '원문확인', '계산', 'C18'),
  wallLo: term(3, '벽식 벽 간격 아래끝', '추정', '어림', 'C17'),
  wallHi: term(6, '벽식 벽 간격 위끝', '추정', '어림', 'C17'),
  wallT: term(-0.2, '벽 두께(어림)', '추정', '어림', 'C17'),
  module2: term(16, '직각 양쪽 모듈 5.0 + 6.0 + 5.0', '원문확인', '법', 'C21'),
  outerWalls: term(0.6, '바깥벽 둘(어림)', '추정', '어림', 'C8'),
  slabLo: term(10, '판상형 동 깊이 아래끝(어림)', '추정', '어림', 'C22'),
  slabHi: term(14, '판상형 동 깊이 위끝(어림)', '추정', '어림', 'C22'),
  zero: term(0, '흙 깊이는 0 이상', '원문확인', '계산', 'C24'),
};
/** 보 춤 = 스팬 / 비. 18.5 는 ACI 최소(한쪽 연속), 12 는 흙을 이는 보의 어림 */
export const beam = (x, r) => (r === 18.5 ? term(r3(x / r), `보 춤 l/18.5 (스팬 ${x})`, '2차자료', '기준', 'C11') : term(r3(x / r), `보 춤 l/${r} (스팬 ${x}, 어림)`, '추정', '어림', 'C12'));
/** 램프가 내려갈 수 있는 깊이: D = m(L − 3.6). 완화구간 둘(3.6 m, 경사 m/2)을 넣은 #121 의 꼴 */
export const RAMP = { L: 27.17, m: 0.17, trans: 3.6 };
export const rampTerms = (L = RAMP.L, m = RAMP.m) => [term(r3(m * L), `직선 경사 ${m * 100}% × 램프 ${L} m`, '원문확인', '법', 'C3'), term(r3(-m * RAMP.trans), '완화구간 둘(어림)', '추정', '어림', 'C6')];
export const rampDmax = (L = RAMP.L, m = RAMP.m) => r3(m * (L - RAMP.trans));
const neg = (t) => ({ ...t, v: -t.v, name: `− ${t.name}` });

// ---------- 1. 조건부 짝 일곱 ----------
// dim: 가로축 치수. from: 짝이 나온 곳. fix: 비었을 때 지렛대 목록(saves 는 틈을 줄이는 양).
export const PAIRS = [
  {
    id: 'P1', dim: '지하 기둥 간격 x (주차 칸 방향)', unit: 'm', range: [5, 14], from: '#121 · 회의 12-25(D-212)',
    bars: [bar('지하 주차: 직각 3대 한 칸', 'n', [T.stall3, T.col], []), bar('위층 구조: 라멘(보 받침 판)', 'd', [T.frameLo], [T.frameHi])],
    breakpoints: [10.6], why: '구획 셋과 기둥이 한 칸에 들어야 하고, 보가 건널 수 있어야 한다',
  },
  {
    id: 'P2', dim: '필로티 맑은 높이 h', unit: 'm', range: [1.5, 5.5], from: '#121 C16 · #135 C2',
    bars: [bar('필로티 주차(부설)', 'n', [T.clear23], []), bar('단면:필로티(임대아파트 사례)', 'd', [T.pilotiLo], [T.pilotiHi])],
    why: '차가 지나갈 높이와 필로티로 읽히는 높이',
  },
  {
    id: 'P3', dim: '지하 1층 층높이 H', unit: 'm', range: [2, 4], from: '#121 · 계단(#108 계열)',
    bars: [bar('계단: 참 없는 곧은 한 단', 'n', [], [T.stairRun]), bar('지하 주차 층(칸 8.1, 2.7)', 'n', [T.clear27, beam(8.1, 18.5)], [])],
    fix: [
      { id: 'landing', label: '계단참 하나를 둔다(꺾인 계단)', saves: 3.0, lever: '형식', grade: '2차자료' },
      { id: 'clear23', label: '지상공원형이 아니면 2.3 으로', saves: 0.4, lever: '전제', grade: '원문확인' },
      { id: 'flat', label: '보 대신 무량판(l/30)', saves: r3(8.1 / 18.5 - 8.1 / 30), lever: '형식', grade: '2차자료' },
    ],
    why: '한 번에 오르는 계단은 3 m 를 넘지 못하고, 주차 층은 맑은 높이와 보 춤을 더한 만큼 높아야 한다',
  },
  {
    id: 'P4', dim: '기단 지붕과 탑 사이 빈 높이 g', unit: 'm', range: [0, 5.5], from: '#136 조건부(매스:기단과 탑 × 매스:들어올리기)',
    bars: [bar('매스:들어올리기(탑 아래가 빈다)', 'n', [T.pilotiLo], []), bar('매스:기단과 탑(탑이 기단 위에 앉아 읽힌다)', 'n', [], [T.storey])],
    why: '들어 올린 것으로 읽힐 만큼 비고, 기단 위의 탑으로 읽힐 만큼 가까워야 한다',
  },
  {
    id: 'P5', dim: '지하 천장 위 흙 깊이 s', unit: 'm', range: [0, 1.5], from: '#123 C35 · #121 램프',
    bars: [bar('식재: 지하 위 교목', 'n', [T.soilTree], []), bar('램프: 대지 안 27.17 m, 17%', 'd', [T.zero], [...rampTerms(), neg(T.drain), neg(beam(8.1, 18.5)), neg(T.clear27)])],
    why: '나무에 흙이 깊을수록 지하 바닥이 내려가고, 램프는 정해진 길이에서 그만큼만 내려간다',
  },
  {
    id: 'P6', dim: '방 안목 너비 w (깊이 3.0)', unit: 'm', range: [2, 6.5], from: 'research/cases/fit · #135 C33',
    bars: [bar('기물: 2인 방(침대 1.5×2.0, 장 1.8×0.6)', 'n', [T.room2], []), bar('구조: 벽식(벽 간격 − 벽 두께)', 'd', [T.wallLo, T.wallT], [T.wallHi, T.wallT])],
    why: '기물이 놓일 만큼 넓고, 내력벽 간격 안에 들어야 한다',
  },
  {
    id: 'P7', dim: '동 깊이 b (지하가 동 아래에만)', unit: 'm', range: [8, 19], from: '#121 C17 · 회의 12-25',
    bars: [bar('지하 주차: 직각 양쪽', 'n', [T.module2, T.outerWalls], []), bar('매스: 판상형 동 아래만 지하', 'd', [T.slabLo], [T.slabHi])],
    fix: [
      { id: 'oneSide', label: '직각 한쪽 주차(5.0 + 6.0)로', saves: 5.0, lever: '형식', grade: '원문확인' },
      { id: 'widen', label: '지하 윤곽을 동 밖으로 넓힌다', saves: 99, lever: '범위', grade: '원문확인' },
      { id: 'parallel', label: '평행 양쪽(2.0 + 3.3 + 2.0)으로', saves: 8.7, lever: '형식', grade: '원문확인' },
    ],
    why: '양쪽 주차 모듈은 동 깊이보다 넓다',
  },
];

export function solvePair(p) {
  const v = verdict(p.bars);
  const out = { id: p.id, dim: p.dim, verdict: v.verdict, lo: v.lo, hi: v.hi, width: v.width, bindLo: p.bars[v.bindLo]?.form, bindHi: p.bars[v.bindHi]?.form, endGrades: v.endGrades, sens: sensitivity(p.bars) };
  if (v.empty) out.fixes = findFixes(-v.width, p.fix || []);
  if (!v.empty) out.samples = samplePlan(v.lo, v.hi, p.breakpoints || []);
  return out;
}

// ---------- 2. 세 형식 이상의 묶음: 지하 주차 + 위층 라멘 + 지하 위 교목 + 램프 ----------
// 변수 둘: x(기둥 간격), D(지면에서 지하 1층 바닥까지). D 가 x 에 매달린다(보 춤 = x / r): 구간 하나로 못 적는 결합이다.
// 풀이: x 는 짝 P1 의 구간에서 고르고, D 의 아래끝은 x 에 대해 늘어나므로(단조) x 의 아래끝에서 가장 작다.
export const BUNDLE = {
  forms: ['지하 주차: 직각 3대 한 칸', '위층 구조: 라멘(보 받침 판)', '식재: 지하 위 교목', '램프: 대지 안 27.17 m, 17%'],
  cases: [
    { id: 'A', label: '기준의 최소 춤(l/18.5)', r: 18.5, soil: T.soilTree, clear: T.clear27 },
    { id: 'B', label: '흙을 이는 보의 어림(l/12)', r: 12, soil: T.soilTree, clear: T.clear27 },
  ],
  // B 가 비었을 때의 지렛대. group 이 같은 것은 함께 쓰지 않는다(흙 한 켜에 하나).
  catalog: [
    { id: 'shrub', label: '지하 위는 대관목(흙 0.45), 교목은 자연지반으로', saves: 0.25, lever: '자리', grade: '2차자료', group: 'soil' },
    { id: 'artsoil', label: '인공토(교목 0.6)', saves: 0.1, lever: '재료', grade: '2차자료', group: 'soil' },
    { id: 'mound', label: '흙을 지면 위로 돋운다(마운딩)', saves: 0.7, lever: '자리', grade: '추정', group: 'soil' },
    { id: 'flat', label: '보 대신 무량판(l/30)', saves: r3(8.1 / 12 - 8.1 / 30), lever: '형식', grade: '2차자료' },
    { id: 'ramp2', label: '램프를 2 m 늘린다(대지 여유가 있으면)', saves: r3(0.17 * 2), lever: '길이', grade: '원문확인' },
    { id: 'clear23', label: '지상공원형이 아니면 맑은 높이 2.3', saves: 0.4, lever: '전제', grade: '원문확인' },
  ],
};

export function solveBundleCase(c, xr = [8.1, 12]) {
  const base = [c.soil, T.drain, c.clear];
  const K = r3(base.reduce((s, t) => s + t.v, 0));
  const xlo = xr[0];
  const need = (x) => r3(K + x / c.r);
  const L = c.L ?? RAMP.L;
  const Dmax = rampDmax(L);
  // D 축의 막대(x 를 아래끝에 고정해 구간으로 내림)
  const bars = [
    bar('지하 주차 + 라멘 + 교목: D 아래끝', 'n', [...base, beam(xlo, c.r)], []),
    bar(`램프: D 위끝(${L} m)`, 'd', [], rampTerms(L)),
  ];
  const v = verdict(bars);
  // x 의 남은 구간: need(x) <= Dmax → x <= r (Dmax − K)
  const xmax = r3(Math.min(xr[1], c.r * (Dmax - K)));
  const box = [[5, 2.5], [14, 2.5], [14, 5.5], [5, 5.5]];
  let poly = box;
  for (const h of [[-1, 0, -xr[0]], [1, 0, xr[1]], [0, 1, Dmax], [1 / c.r, -1, -K]]) poly = clipPolygon(poly, h);
  const out = { id: c.id, label: c.label, r: c.r, K, needAtXlo: need(xlo), Dmax, verdict: v.verdict, width: v.width, gap: v.empty ? r3(-v.width) : 0, x: xmax >= xlo ? [xlo, xmax] : null, poly, area: poly.length ? polygonArea(poly) : 0, bars };
  if (v.empty) {
    out.fixes = findFixes(out.gap, BUNDLE.catalog);
    out.rampNeed = r3(need(xlo) / RAMP.m + RAMP.trans); // 램프만으로 열려면 필요한 길이
  }
  return out;
}

// ---------- 3. 구간으로 못 적는 조건 ----------
export const COUPLED = [
  { id: 'N1', cond: '지하 기둥 간격 = 위층 벽 간격 × k (벽식을 전이 없이 받기)', kind: '정수배', why: '허용 값이 한 구간이 아니라 k 마다 떨어진 조각이다. 조각 사이에 아무 k 도 안 되는 틈이 생긴다', how: 'k 를 펼쳐 구간 합집합으로 바꾼다', claims: ['C17', 'C19'] },
  { id: 'N2', cond: '지하 깊이 D ≥ 흙 + 배수 + 보 춤(x / r) + 맑은 높이', kind: '두 값의 합', why: 'D 의 아래끝이 기둥 간격 x 에 매달린다', how: '단조면 x 의 끝에서 D 를 계산해 구간으로 내린다. 아니면 (x, D) 의 다각형으로 푼다', claims: ['C11', 'C12'] },
  { id: 'N3', cond: '램프가 내려가는 깊이 D = 경사 × (길이 − 3.6)', kind: '두 값의 곱', why: '경사와 길이가 함께 깊이를 정한다', how: '경사를 법의 위끝(17%)에 고정하면 길이에 대한 구간이 된다', claims: ['C3', 'C6'] },
  { id: 'N4', cond: '정북 일조: 높이 10 m 넘는 부분은 경계에서 높이의 1/2 이상', kind: '선형 결합', why: '띄울 거리가 그 부분의 높이에 매달린다', how: '층마다 높이를 고정해 층별 구간으로 내리면 물러남(계단) 단면이 된다', claims: ['C16'] },
  { id: 'N5', cond: '방에 기물이 놓이는 너비 × 깊이', kind: '계단 경계', why: '너비를 줄이면 깊이가 더 들어야 하는 계단 꼴 경계라 두 구간의 곱(사각형)이 아니다', how: '경계의 꺾인 점 목록(표)으로 두고, 한쪽을 고정해 구간을 읽는다', claims: ['C18'] },
  { id: 'N6', cond: '안으로 물린 기둥 바깥 판의 내민 길이 ≤ 판 두께 × 10', kind: '두 값의 곱', why: '물림 거리의 위끝이 판 두께에 매달린다(#136 의 "안으로 물림" 넷)', how: '판 두께를 고정해 구간으로 내린다', claims: ['C30', 'C27'] },
  { id: 'N7', cond: '차양 간격 = 창 띠 높이 / n', kind: '약수', why: '창의 차례에 맞추려면 값이 n 마다 한 점이다', how: 'n 을 펼쳐 점(또는 좁은 구간)의 목록으로 바꾼다', claims: ['C27'] },
  { id: 'N8', cond: '한 칸의 주차 대수 = ⌊(x − 0.6) / 2.5⌋', kind: '계단 함수', why: '구간 안에서 대수가 꺾이는 자리가 있다. 판정은 같아도 평가가 바뀐다', how: '꺾임을 표본 자리로 넣는다', claims: ['C1', 'C8'] },
];

export function coupledExamples() {
  const k = unfoldMultiple(8.1, 12, 3, 6);
  const merged = [];
  for (const q of [...k].sort((a, b) => a.wlo - b.wlo)) {
    const last = merged[merged.length - 1];
    if (last && q.wlo <= last[1] + 1e-9) last[1] = Math.max(last[1], q.whi); else merged.push([q.wlo, q.whi]);
  }
  const uniqGaps = merged.slice(1).map((m, i) => [merged[i][1], m[0]]);
  // 일조: 높이 h 의 층이 경계에서 띄울 거리
  const sun = [3, 6, 9, 12, 15, 18, 21].map((h) => ({ h, d: h <= 10 ? 1.5 : r3(h / 2) }));
  return { N1: { parts: k, union: unionWidth(k), of: 3, gaps: uniqGaps }, N4: sun };
}

// #136 이 다시 판정한 조건부 14짝을 우리 셋으로 가른다(이 카드의 판정, 추정)
export const CLASS136 = [
  ['평면:방사 × 평면:격자', '팔을 직각 넷으로', '이산'],
  ['단면:필로티 × 단면:선큰', '선큰을 몸통 밖에', '구간'],
  ['입면:거대 기둥 × 입면:띠창', '기둥을 면 앞으로', '구간'],
  ['입면:거대 기둥 × 입면:흩은 창', '기둥을 면 앞으로', '구간'],
  ['입면:거대 기둥 × 입면:열린 모서리', '끝 기둥을 한 베이 안으로', '결합'],
  ['입면:거대 기둥 × 입면:차양 켜', '차양을 기둥 사이로', '이산'],
  ['입면:줄어드는 창 × 입면:차양 켜', '차양 간격을 창 차례에', '결합'],
  ['입면:띠창 × 입면:격자 틀', '기둥을 안으로 물림', '결합'],
  ['입면:격자 틀 × 입면:온 유리', '뼈대를 앞으로', '구간'],
  ['입면:격자 틀 × 입면:흩은 창', '뼈대를 안으로 물림', '결합'],
  ['입면:격자 틀 × 입면:엇갈린 창', '뼈대를 안으로 물림', '결합'],
  ['입면:온 유리 × 입면:깊은 창', '차양 켜를 더한다', '이산'],
  ['입면:발코니 켜 × 입면:이중 외피', '발코니를 외피 안쪽에', '구간'],
  ['매스:기단과 탑 × 매스:들어올리기', '탑을 한 층 띄운다', '구간'],
].map(([pair, how, cls]) => ({ pair, how, cls }));

// ---------- 4. 표본 수 ----------
export const WALL_W = 4.5; // 표본 시험에 쓰는 위층 벽 간격 하나(어림)
export function sampleStudy() {
  const stalls = (x) => Math.floor((x - 0.6) / 2.5 + 1e-9);
  const caseA = solveBundleCase(BUNDLE.cases[0]);
  const xmaxA = caseA.x[1];
  const aligned = (x) => Math.abs(x / WALL_W - Math.round(x / WALL_W)) * WALL_W <= 0.05 + 1e-9;
  // 검사 셋: 한 칸의 대수(계단 함수), 묶음 A 의 가능 여부(결합에서 온 끝), 벽 줄 맞춤(정수배, 점 조건)
  const check = (x) => `${stalls(x)}대 · 묶음 ${x <= xmaxA + 1e-9 ? '됨' : '안 됨'} · 벽 줄 ${aligned(x) ? '맞음' : '어긋남'}`;
  const plain = samplePlan(8.1, 12, []);
  const kpts = unfoldMultiple(8.1, 12, WALL_W, WALL_W).map((q) => q.xlo);
  const bps = [10.6, r3(xmaxA + 0.001), ...kpts];
  const plan = samplePlan(8.1, 12, bps);
  const dense = denseOutcomes(8.1, 12, check, 0.01);
  return {
    plain, plan, bps, kpts,
    dense: [...dense].sort(), fromPlan: [...new Set(plan.map(check))].sort(), fromPlain: [...new Set(plain.map(check))].sort(),
    denseCount: Math.round((12 - 8.1) / 0.01) + 1, grid: Math.round((12 - 8.1) / 0.05) + 1, xmaxA, corners: caseA.poly.length,
  };
}

export function runAll() {
  const pairs = PAIRS.map(solvePair);
  const bundle = BUNDLE.cases.map((c) => solveBundleCase(c));
  // 고친 뒤: B 에 고칠 방법 셋을 하나씩 넣어 다시 푼다
  const fixed = [
    { id: 'B+shrub', label: '지하 위 대관목', c: { ...BUNDLE.cases[1], id: 'B+shrub', soil: { ...T.soilTree, v: 0.45, name: '대관목 흙 0.45' } } },
    { id: 'B+flat', label: '무량판', c: { ...BUNDLE.cases[1], id: 'B+flat', r: 30 } },
    { id: 'B+ramp', label: '램프 2 m 늘림', c: { ...BUNDLE.cases[1], id: 'B+ramp', L: r3(RAMP.L + 2) } },
  ].map((f) => ({ ...solveBundleCase(f.c), label: f.label }));
  return { pairs, bundle, fixed, coupled: coupledExamples(), class136: CLASS136, samples: sampleStudy() };
}
