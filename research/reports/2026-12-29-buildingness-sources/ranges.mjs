// [#162 복사] 출처: 브랜치 claude/research-159-outline-mass-v1 커밋 4077e5b 의 research/reports/2026-12-29-outline-mass-v1/ranges.mjs. 아래는 그대로 옮긴 것이다(#162 에서 고친 줄은 '#162:' 주석을 단다).
// #159 가 쓰는 치수 구간. 선행 카드 #158 (브랜치 claude/research-158-neighborhood-dims-reasons,
// research/reports/2026-12-29-neighborhood-dims-reasons/ranges.mjs 의 STATS, ranges.json 의 sampling_suggestion·operations)에서
// 이 카드가 쓰는 값만 옮겼다. 값을 고치지 않는다. #158 이 바뀌면 다시 옮긴다.
// common = 가운데 절반(25~75 백분위), observed = 표본 최소~최대, n = 채 수. 등급은 #158 의 것을 따른다.
export const R158 = {
  site_m2: { label: '대지면적', unit: 'm²', n: 13, common: [106.13, 303], observed: [73.7, 442.2], g: '원문확인' },
  far_pct: { label: '용적률', unit: '%', n: 10, common: [152.82, 199.12], observed: [58.67, 256.7], g: '원문확인 8 · 추정 2' },
  bcr_pct: { label: '건폐율', unit: '%', n: 13, common: [53.85, 59.8], observed: [46.49, 59.98], g: '원문확인' },
  floors_above: { label: '지상 층수', unit: '층', n: 13, common: [4, 5], observed: [1, 5], g: '원문확인 12 · 추정 1' },
  storey_m: { label: '층 높이(평균)', unit: 'm', n: 7, common: [3.44, 4.14], observed: [2.75, 4.39], g: '추정 6 · 원문확인 1' },
  body_short_m: { label: '몸통 짧은 변', unit: 'm', n: 13, common: [7.7, 13], observed: [5.5, 16.3], g: '추정 12 · 원문확인 1' },
  gfa_m2: { label: '연면적', unit: 'm²', n: 13, common: [222.7, 601.55], observed: [104.68, 1385.15], g: '원문확인' },
};
// #158 sampling_suggestion (추천, 시험값): 흔한 구간 0.6, 관측 안 흔한 구간 밖 0.3, 드문 쪽 0.1.
// 드문 쪽은 관측 끝에서 넓이·길이 ×0.67~×1.5, 층수 −1~+2 까지.
export const WEIGHTS = { common: 0.6, observed: 0.3, rare: 0.1 };
export const RARE_REACH = { low: 0.67, high: 1.5 };

// #158 operations 의 크기 구간(대부분 추정)과 법규 셈(2차자료).
export const OPS158 = {
  setback_front: { range: [1, 3], g: '추정', cases: ['B5', 'R2'] },
  add_terrace: { range: [1.5, 3], g: '추정', cases: ['B1', 'B2', 'B12'] },
  open_ground: { range: [0.5, 1], g: '추정', cases: ['B1', 'B12', 'B2'] },
  lift_parking: { car: [2.5, 5.0], perM2: 134, g: '2차자료(대수) · 추정(1대 크기, 서울 134)', cases: ['B4', 'R1'] },
  lift_street: { cases: ['B11'] },
  slope_cut: { cases: ['B4', 'B5'] },
  step_back_sun: { cases: ['R1', 'R2'] },
  split: { range: [2, 4], cases: ['B4'] },
  courtyard: { cases: [] }, // 열세 채 가운데 0 (#158 absent)
};
// 정북 일조 사선(건축법 시행령 제86조 제1항, #158 은 2차자료): 높이 h 부분이 정북 경계에서 떨어질 거리
export const sunD = (h) => (h <= 10 ? 1.5 : h / 2);
export const CORE_M2 = { stair_only: [12, 16] }; // #158 CORE, 작성자 어림(추정)

// 구간에서 하나 뽑기. weighted=false 면 관측 구간 안에서 고르게(v1a, 첫 판).
export function sampleBand(r, key, { weighted = true, int = false } = {}) {
  const st = R158[key];
  const [o0, o1] = st.observed;
  let v;
  if (!weighted) v = o0 + r() * (o1 - o0);
  else {
    const u = r();
    const [c0, c1] = st.common || st.observed;
    if (u < WEIGHTS.common) v = c0 + r() * (c1 - c0);
    else if (u < WEIGHTS.common + WEIGHTS.observed) {
      const lo = c0 - o0, hi = o1 - c1, t = r() * (lo + hi);
      v = t < lo ? o0 + t : c1 + (t - lo);
    } else if (int) v = r() < 0.3 ? o0 - 1 : o1 + 1 + Math.floor(r() * 2);
    else v = r() < 0.5 ? o0 * (RARE_REACH.low + r() * (1 - RARE_REACH.low)) : o1 * (1 + r() * (RARE_REACH.high - 1));
  }
  return int ? Math.round(v) : v;
}
// 값이 어디에 드나: 흔함 / 관측 안 / 드묾 (#158 band 와 같은 규칙)
export function band(key, v) {
  const st = R158[key];
  if (st.common && v >= st.common[0] && v <= st.common[1]) return '흔함';
  if (v >= st.observed[0] && v <= st.observed[1]) return '관측 안';
  return '드묾';
}
