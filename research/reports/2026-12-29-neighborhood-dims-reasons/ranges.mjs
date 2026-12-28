// #158 치수 구간 셈. buildings.mjs 의 값에서 항목마다 흔한 구간·관측 구간·드문 쪽을 내고, 생성기(#159)가 읽을 ranges.json 의 몸을 만든다.
// 흔한 구간 = 가운데 절반(25~75 백분위, 선형 보간). 관측 구간 = 최소~최대. 드문 쪽 = 관측 구간 밖. n < 5 면 흔한 구간을 내지 않는다.
import { BUILDINGS, MOVES, RULES, ODD153, READ_DATE } from './buildings.mjs';

export const r2 = (x) => Math.round(x * 100) / 100;
export const r1 = (x) => Math.round(x * 10) / 10;

export function quantile(sorted, q) {
  const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

/** 항목 정의. get(b) → { v, g, how } 또는 null. how: 표(출처 표에서 읽음) / 본문 / 셈(원문 값의 산술) / 셈+가정 */
export const ITEMS = [
  { key: 'site_m2', label: '대지면적', unit: 'm²', get: (b) => ({ v: b.site, g: '원문확인', how: '표' }) },
  { key: 'building_area_m2', label: '건축면적', unit: 'm²', get: (b) => ({ v: b.bldg, g: '원문확인', how: '표' }) },
  { key: 'gfa_m2', label: '연면적', unit: 'm²', get: (b) => ({ v: b.gfa, g: '원문확인', how: '표' }) },
  { key: 'floors_above', label: '지상 층수', unit: '층', get: (b) => ({ v: b.above, g: b.floorsGrade || '원문확인', how: b.floorsGrade ? '셈+가정' : '표' }) },
  { key: 'floors_below', label: '지하 층수', unit: '층', get: (b) => ({ v: b.below, g: b.floorsGrade || '원문확인', how: b.floorsGrade ? '셈+가정' : '표' }) },
  { key: 'bcr_pct', label: '건폐율', unit: '%', get: (b) => (b.bcr != null ? { v: b.bcr, g: '원문확인', how: '표' } : { v: r2((100 * b.bldg) / b.site), g: '원문확인', how: '셈' }) },
  {
    key: 'far_pct', label: '용적률', unit: '%',
    // 지하가 없는 건물만 연면적 ÷ 대지로 셈한다(지상 연면적 = 연면적이라고 봄). 지하가 있으면 표에 없을 때 비운다.
    get: (b) => (b.far != null ? { v: b.far, g: '원문확인', how: '표' } : b.below === 0 ? { v: r2((100 * b.gfa) / b.site), g: '추정', how: '셈+가정' } : null),
  },
  { key: 'height_m', label: '높이', unit: 'm', get: (b) => (b.height != null ? { v: b.height, g: '원문확인', how: '표' } : null) },
  {
    key: 'storey_m', label: '층 높이(평균)', unit: 'm',
    // 높이 ÷ 지상 층수. 높이에 난간·지붕이 들어 있어 실제 층고보다 조금 크다. 본문에 층고가 적힌 건물은 그 값을 쓴다.
    get: (b) => (b.storey != null ? { v: b.storey, g: '원문확인', how: '본문' } : b.height != null ? { v: r2(b.height / b.above), g: '추정', how: '셈+가정' } : null),
  },
  { key: 'floor_plate_m2', label: '한 층 넓이(평균)', unit: 'm²', get: (b) => ({ v: r1(b.gfa / (b.above + b.below)), g: '추정', how: '셈+가정' }) },
  {
    key: 'body_short_m', label: '몸통 짧은 변', unit: 'm',
    // 원문에 몸통 폭이 있으면 그 값, 대지 폭만 있으면 대지 폭(몸통은 그보다 좁다), 없으면 √건축면적(정사각형일 때의 변, 짧은 변의 위 끝).
    get: (b) => (b.bodyW != null ? { v: b.bodyW, g: '원문확인', how: '본문' } : b.lotW != null ? { v: b.lotW, g: '추정', how: '셈+가정' } : { v: r1(Math.sqrt(b.bldg)), g: '추정', how: '셈+가정' }),
  },
  { key: 'gfa_per_parking_m2', label: '주차 1대당 연면적', unit: 'm²', get: (b) => (b.parking ? { v: r1(b.gfa / b.parking), g: '원문확인', how: '셈' } : null) },
];

export function itemStats(item, buildings = BUILDINGS) {
  const vals = buildings.map((b) => ({ b: b.id, ...(item.get(b) || {}) })).filter((x) => x.v != null && Number.isFinite(x.v));
  const s = vals.map((x) => x.v).sort((a, b) => a - b);
  const n = s.length;
  const grades = vals.reduce((a, x) => ((a[x.g] = (a[x.g] || 0) + 1), a), {});
  const out = { key: item.key, label: item.label, unit: item.unit, n, grades, values: vals };
  if (!n) return { ...out, observed: null, common: null, median: null };
  out.observed = [s[0], s[n - 1]];
  out.median = r2(quantile(s, 0.5));
  out.common = n >= 5 ? [r2(quantile(s, 0.25)), r2(quantile(s, 0.75))] : null;
  return out;
}

/** 값 v 가 어느 쪽에 드나: 흔함 / 관측 안(흔한 구간 밖) / 드묾(관측 밖). */
export function band(st, v) {
  if (!st.observed) return '모름';
  if (st.common && v >= st.common[0] && v <= st.common[1]) return '흔함';
  if (v >= st.observed[0] && v <= st.observed[1]) return '관측 안';
  return '드묾';
}

export const STATS = Object.fromEntries(ITEMS.map((it) => [it.key, itemStats(it)]));

/** 주차: 연면적 ÷ k 를 반올림한 대수와 실제 대수를 견준다(시설면적 대신 연면적을 쓴 어림). */
export function parkingFit(k, buildings = BUILDINGS) {
  const rows = buildings.filter((b) => b.parking).map((b) => ({ b: b.id, gfa: b.gfa, actual: b.parking, est: Math.max(1, Math.round(b.gfa / k)) }));
  return { k, rows, match: rows.filter((r) => r.est === r.actual).length, n: rows.length };
}

/** 정북 일조 사선: 정북 경계에서 높이 h 부분이 떨어져야 하는 거리(2차자료 값). */
export const sunSetback = (h, R = RULES.sunlight) => (h <= R.under.h ? R.under.d : h / 2);

/** #153 값이 이 표본의 어디에 떨어지나. */
export function check153() {
  const site = ODD153.site[0] * ODD153.site[1];
  const rows = [
    { what: '몸통 폭 3 m(한 칸)', key: 'body_short_m', v: ODD153.cell },
    { what: '대지 36 × 30 m', key: 'site_m2', v: site },
    { what: '층 높이 3.6 m', key: 'storey_m', v: ODD153.storey },
    { what: '12층까지', key: 'floors_above', v: ODD153.maxFloors },
    { what: '연면적 207 m²', key: 'gfa_m2', v: ODD153.gfa[0] },
    { what: '연면적 5,751 m²', key: 'gfa_m2', v: ODD153.gfa[2] },
    { what: '용적률 207 ÷ 1,080', key: 'far_pct', v: r1((100 * ODD153.gfa[0]) / site) },
    { what: '용적률 5,751 ÷ 1,080', key: 'far_pct', v: r1((100 * ODD153.gfa[2]) / site) },
  ];
  return rows.map((r) => ({ ...r, band: band(STATS[r.key], r.v) }));
}

/** 조작 × 까닭. 같은 (조작, 까닭) 을 묶는다. 크기와 딸린 것은 여기서 적는다(법규 값은 2차자료, 나머지는 추정). */
export const OPS = [
  {
    id: 'slope_cut', op: '사선 자르기', reason: '일조 사선', where: '정북 경계 쪽 윗부분(높이 10 m 넘는 부분)',
    size: { kind: 'rule', rule: 'd(h) ≥ 1.5 (h ≤ 10), d(h) ≥ h/2 (h > 10)', note: '뽑지 않고 셈한다. 10 m 위에서 경계로부터 5 m 로 한 번 뛰고, 그 위는 높이 2 : 거리 1 의 비탈' },
    depends: ['용도지역(전용·일반주거일 때만)', '정북 쪽 경계선의 자리', '층 높이를 쌓은 높이', '대지의 남북 깊이', '지자체 조례'],
    g: RULES.sunlight.g,
  },
  {
    id: 'step_back_sun', op: '물러나기(층마다)', reason: '일조 사선', where: '위층, 북쪽',
    size: { kind: 'rule', rule: '층 k 의 윗면 높이 H_k 에서 d = max(1.5, H_k/2) 만큼 북쪽 경계에서 뗀다', note: '사선 자르기를 층 단위로 계단처럼 푼 것' },
    depends: ['사선 자르기와 같음', '층 높이(층마다 몇 m 물러나는지가 바뀐다)'], g: RULES.sunlight.g,
  },
  {
    id: 'lift_parking', op: '들어올리기(필로티)', reason: '주차', where: '1층, 도로에 닿은 쪽',
    size: { kind: 'rule', rule: '대수 N = 반올림(시설면적 ÷ 200) (서울은 ÷ 134 로 어림), 1대 2.5 × 5.0 m', range_m2: [12.5, 60], note: '표본의 대수 1~4대. 1대 크기 2.5 × 5.0 m 는 작성자 기억(추정)' },
    depends: ['연면적(시설면적)', '지자체 조례', '도로에 닿은 변의 길이', '1층 높이'], g: '2차자료',
  },
  {
    id: 'lift_street', op: '들어올리기(필로티)', reason: '가로·진입', where: '1층',
    size: { kind: 'range', unit: '층', range: [1, 1], note: '한 층. 표본 1채' }, depends: ['가로 쪽 변', '1층 쓰임과 주차의 다툼'], g: '추정',
  },
  {
    id: 'open_ground', op: '1층 열기', reason: '가로·진입', where: '1층 가로 쪽',
    size: { kind: 'range', unit: '1층 넓이 비율', range: [0.5, 1], note: '주차·계단을 뺀 나머지를 크게. 비율은 어림(추정)' },
    depends: ['주차 대수(1층을 먹는다)', '계단·코어 자리', '구조(1층 기둥을 줄이려면 위층에서 받는다)'], g: '추정',
  },
  {
    id: 'setback_front', op: '물러나기(앞)', reason: '가로·진입', where: '앞 도로 쪽, 전 층 또는 아래층',
    size: { kind: 'range', unit: 'm', range: [1, 3], note: '표본 2채, 거리는 출처에 없다(추정)' },
    depends: ['앞 도로 폭(3 m 골목 등)', '계단·진입의 자리'], g: '추정',
  },
  {
    id: 'add_terrace', op: '덧붙이기(테라스·옥상정원)', reason: '조망·외부 공간', where: '위층(3·4층, 맨 위), 조망 쪽',
    size: { kind: 'range', unit: 'm(깊이)', range: [1.5, 3], note: '표본 3채, 깊이는 출처에 없다(추정). 사선으로 잘린 층 위의 평평한 곳이 그 자리가 되기 쉽다(추정)' },
    depends: ['조망 방향(공원·운동장)', '사선 자르기·물러나기가 남긴 평평한 면'], g: '추정',
  },
  {
    id: 'eave', op: '내밀기(처마)', reason: '채광·일사', where: '도로 쪽 큰 유리면 위',
    size: { kind: 'range', unit: 'm', range: [0.6, 1.5], note: '표본 1채, 깊이는 출처에 없다(추정). 깊이는 #126 의 해 조건에 딸린다' },
    depends: ['유리면의 방위', '해 높이(#126)'], g: '추정',
  },
  {
    id: 'split', op: '나누기', reason: '이웃·시선', where: '몸통 전체',
    size: { kind: 'range', unit: '덩어리 수', range: [2, 4], note: '표본 1채(넷)' },
    depends: ['이웃 건물의 창·벽 자리', '환기 쪽(도로)'], g: '추정',
  },
];

export const CORE = {
  key: 'core_m2', label: '코어(계단·승강기)', unit: 'm²', n: 0,
  guess: { stair_only: [12, 16], stair_and_lift: [18, 24] },
  note: '열세 채 모두 도면 이미지를 읽지 못해 코어 크기가 없다. 값은 작성자 어림(추정). 열세 채는 모두 지상 5층 이하·연면적 2,000 m² 미만이라 승강기 의무(6층 이상이면서 2,000 m² 이상) 밖이다.',
  g: '추정',
};

export function rangesJson() {
  const items = Object.fromEntries(Object.values(STATS).map((st) => [st.key, {
    label: st.label, unit: st.unit, n: st.n, grades: st.grades,
    common: st.common, observed: st.observed, median: st.median,
    values: st.values.map(({ b, v, g, how }) => ({ b, v, g, how })),
  }]));
  items.core_m2 = { label: CORE.label, unit: CORE.unit, n: 0, grades: { 추정: 0 }, common: null, observed: null, median: null, guess: CORE.guess, note: CORE.note };
  return {
    id: 'ranges-2026-12-29-neighborhood',
    version: '0.1.0',
    report: 'R-2026-12-29-neighborhood-dims-reasons',
    issue: 158,
    read_date: READ_DATE,
    scope: '근린생활시설(근생만 9, 근생+주택 4), 서울 11·경기 1·강원 1. 대지 73.7~442.2 m², 지상 1~5층. 이 밖의 규모에는 쓰지 않는다.',
    n_buildings: BUILDINGS.length,
    how_to_read: {
      common: '가운데 절반(25~75 백분위). n < 5 이면 null',
      observed: '표본의 최소~최대',
      rare: '관측 구간 밖. 막지 않고 드물게만 뽑는다(D-251)',
      grades: '값마다 g(원문확인/2차자료/추정)와 how(표/본문/셈/셈+가정). 셈은 원문 값의 산술, 셈+가정은 가정이 하나 들어간 것',
      warning: '표본이 작다(n 을 늘 함께 본다). 구간은 규칙이 아니다.',
    },
    sampling_suggestion: {
      status: '추천, 시험값(확정 아님). decisions.md #158-가',
      weights: { common: 0.6, observed_outside_common: 0.3, rare: 0.1 },
      rare_reach: '관측 끝에서 넓이는 ×0.67~×1.5, 층수는 −1~+2 까지',
      order: [
        '1 대지(site_m2)와 대지 꼴을 뽑는다. 좁은 필지(짧은 변 5.5~8 m)도 흔하다',
        '2 용적률(far_pct)을 뽑아 목표 지상 연면적 = 대지 × 용적률',
        '3 건폐율(bcr_pct)로 1층 윤곽의 넓이를 정한다',
        '4 지상 층수 = 올림(목표 지상 연면적 ÷ 1층 넓이), 지상 1~5층 밖이면 드문 쪽',
        '5 층 높이(storey_m)를 뽑고, 정북 일조 사선(rules.sunlight)으로 위층 윤곽을 셈한다(뽑지 않음)',
        '6 주차 대수 = 반올림(연면적 ÷ 134 또는 200)로 1층 들어올리기 넓이를 셈한다',
        '7 주된 생각에 맞는 조작을 operations 에서 고르고, 크기는 그 조작의 size 에서 뽑는다. 기록에 reason 을 적는다',
      ],
    },
    rules: {
      sunlight: { ...RULES.sunlight, formula: 'd(h) = h ≤ 10 ? 1.5 : h / 2  (정북 인접 대지경계선에서, m)', applies: '전용·일반주거지역. 정북 쪽이 넓은 도로면 덜 묶인다(B2 본문)' },
      parking: { ...RULES.parking, formula: 'N = max(1, round(시설면적 ÷ perM2))' },
      elevator: RULES.elevator,
    },
    operations: OPS.map((o) => ({
      ...o,
      cases: MOVES.filter((m) => m.op.startsWith(o.op.split('(')[0]) && m.reason === o.reason).map((m) => m.b),
    })),
    absent: { 중정: '열세 채 가운데 0. 이 크기(대지 74~442 m²)에서는 드문 쪽', 돌리기: '0', 계단꼴: '0(층마다 물러나기 참고 사례 1, 공동주택)' },
    check_153: check153(),
  };
}
