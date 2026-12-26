// #136 조합 판정 시험 v0. 엔진이 아니다. 형식마다 "필요한 것 / 정하는 것"을 칸(값의 모음)으로 적고,
// 짝의 판정(함께·조건부·막음)을 칸에서 계산해 #124 의 손 판정과 견주는 최소 계산이다.
// 읽는 것: #124 merge.mjs 의 형식 61 과 짝 1830(손 판정 함께 183 · 조건부 2 · 막음 55), split.mjs 의 짝 가르기.
// 계산 규칙(#120 의 칸 계산을 형식에 옮김. 우리 해석, 추정):
//   - 형식은 칸마다 허용하는 값의 모음을 정하거나(정함) 요구한다(필요). 같은 범위에서 두 형식을 건다고 본다.
//   - 두 형식이 같이 건드리는 칸에서 값의 모음이 겹치지 않으면 어긋남이다.
//       정함×정함 = 겨룬다, 정함×필요 = 필요를 깬다, 필요×필요 = 요구가 부딪친다.
//   - 어긋남이 모두 "옮길 수 있는 칸"(풀이가 적힌 칸)에서만 나면 조건부, 하나라도 아니면 막음.
//   - 어긋남이 없고 같이 건드리는 칸이 있으면 함께(맞물림: 열어 준다·다듬는다), 없으면 함께(상관없다).
// 칸과 형식의 값은 이 카드의 시험 판정(추정)이다. 스키마 제안이 아니다(schema/ 는 A등급).
import { rows as MERGED, NODES, blocked as BLOCKED124 } from '../2026-12-25-form-overlap-merge/merge.mjs';
import { side, pairKey, fnv } from './split.mjs';

// ---------- 1. 칸 ----------
// id, 이름, 범위, 값
export const SLOTS = [
  ['p_dir', '방이 이어 붙는 방향', '층', ['사방', '두 방향', '가지', '한 줄', '닫힌 줄', '없음']],
  ['p_mid', '한가운데', '층', ['홀', '빈 칸', '코어', '방', '복도']],
  ['p_wall', '칸막이', '층', ['있음', '없음']],
  ['p_sym', '평면 대칭', '층', ['거울', '없음']],
  ['s_storey', '층이 갈리나', '동', ['예', '아니오']],
  ['s_floor', '바닥판', '층', ['수평', '섞임', '이어진 기움', '휨']],
  ['s_profile', '층 윤곽이 위로 가며', '동', ['그대로', '한 번 줄어듦', '여러 번 줄어듦', '커짐', '자리 옮김', '돌아감']],
  ['s_ground', '1층과 땅', '동', ['앉음', '빔', '파 내림']],
  ['s_tall', '두 층 높이 칸', '동', ['있음', '없음']],
  ['s_void', '층을 뚫은 빈 칸', '동', ['있음', '없음']],
  ['s_wall', '단면의 벽', '동', ['곧음', '기움']],
  ['s_top', '지붕의 빛', '동', ['채광', '막힘']],
  ['e_split', '위아래 나눔', '면', ['한 덩어리', '기단과 몸통', '삼분']],
  ['e_sym', '입면 대칭', '면', ['거울', '없음']],
  ['e_open', '구멍의 꼴', '면', ['낱창', '띠창', '격자 틀', '온 유리']],
  ['e_h', '가로 차례', '면', ['고름', '번갈이', '엇갈림', '흩음', '없음']],
  ['e_v', '세로 차례', '면', ['고름', '줄어듦', '흩음', '없음']],
  ['e_thick', '벽 두께', '면', ['두꺼움', '얇음']],
  ['e_front', '면 앞 1~2 m 켜', '면', ['발코니', '유리 외피']],
  ['e_veil', '면을 가림', '면', ['가림', '안 가림']],
  ['e_col', '기둥의 자리', '면', ['면 위', '면 앞', '안으로 물림', '없음']],
  ['e_corner', '모서리', '면', ['닫힘', '열림']],
  ['e_face', '구조와 얼굴', '면', ['구조가 얼굴', '장식을 뗌']],
  ['m_height', '높이 비', '동', ['높음', '낮음']],
  ['m_gap', '떨어진 칸 사이', '대지', ['좁음', '넓음']],
  ['m_layout', '여러 동의 배치', '대지', ['나란함', '흩어짐', '이어짐']],
  ['m_court', '두른 빈 땅', '대지', ['있음', '없음']],
].map(([id, name, scope, values]) => ({ id, name, scope, values }));
export const SLOT = Object.fromEntries(SLOTS.map((s) => [s.id, s]));

// ---------- 2. 형식의 필요한 것 / 정하는 것 ----------
// d = 정함, n = 필요, fix = 그 칸에서 어긋나면 같은 범위 안에서 푸는 법(옮길 수 있는 칸), by = 적을 때 읽은 근거.
// 근거의 짝은 모두 "칸 짝"이어야 한다(검사 basisLeak). '정의' 는 원래 보고서의 뜻풀이·축 값.
const F = (id, d = {}, n = {}, by = ['정의'], fix = {}) => ({ id, d, n, by, fix });
export const FORMS = [
  // 평면 (#99)
  F('평면:중심', { p_mid: ['홀', '빈 칸'] }, { p_dir: ['사방', '두 방향', '가지', '닫힌 줄'], p_wall: ['있음'] }, ['정의', '평면:중심|평면:격자']),
  F('평면:선', { p_dir: ['한 줄'] }, { p_wall: ['있음'] }, ['정의', '평면:선|평면:격자']),
  F('평면:방사', { p_dir: ['가지'] }, {}, ['정의', '평면:방사|평면:격자']),
  F('평면:격자', { p_dir: ['두 방향'] }, {}, ['정의', '평면:격자|평면:묶음']),
  F('평면:고리', { p_dir: ['닫힌 줄'], p_mid: ['빈 칸', '홀'] }, {}, ['정의']),
  F('평면:묶음', { p_dir: ['없음'] }, {}, ['정의', '평면:격자|평면:묶음']),
  F('평면:방 지나 방', {}, { p_wall: ['있음'] }, ['정의', '평면:방 지나 방|평면:열린 한 칸']),
  F('평면:복도', {}, { p_wall: ['있음'] }, ['정의']),
  F('평면:홀', {}, {}, ['정의', '평면:홀|평면:열린 한 칸']),
  F('평면:열린 한 칸', { p_wall: ['없음'] }, {}, ['정의', '평면:방 지나 방|평면:열린 한 칸']),
  F('평면:거울 대칭', { p_sym: ['거울'] }, {}, ['정의']),
  F('평면:아트리움', { p_mid: ['빈 칸'], s_void: ['있음'], s_tall: ['있음'] }, {}, ['정의', '평면:아트리움|평면:섬기는 칸 모으기']),
  F('평면:섬기는 칸 모으기', { p_mid: ['코어'] }, {}, ['정의', '평면:중심|평면:섬기는 칸 모으기', '평면:아트리움|평면:섬기는 칸 모으기'], { p_mid: '섬기는 칸을 가장자리로' }),
  // 단면 (#101)
  F('단면:쌓기', { s_profile: ['그대로'] }, { s_storey: ['예'], s_floor: ['수평', '섞임'] }, ['정의', '단면:쌓기|단면:물러남', '단면:쌓기|단면:내밈']),
  F('단면:이중 층고', { s_tall: ['있음'] }, {}, ['정의']),
  F('단면:메자닌', {}, { s_tall: ['있음'], s_floor: ['수평', '섞임'] }, ['정의', '단면:메자닌|단면:물결 바닥']),
  F('단면:보이드', { s_void: ['있음'], s_tall: ['있음'] }, {}, ['정의', '단면:메자닌|단면:보이드']),
  F('단면:물러남', { s_profile: ['여러 번 줄어듦'] }, {}, ['정의', '단면:쌓기|단면:물러남']),
  F('단면:내밈', { s_profile: ['커짐'] }, {}, ['정의', '단면:쌓기|단면:내밈']),
  F('단면:필로티', { s_ground: ['빔'] }, {}, ['정의', '단면:쌓기|단면:필로티']),
  F('단면:선큰', { s_ground: ['파 내림'] }, {}, ['정의', '단면:쌓기|단면:선큰']),
  F('단면:스킵 플로어', {}, { s_storey: ['예'], s_floor: ['수평', '섞임'] }, ['정의']),
  F('단면:경사 바닥', { s_floor: ['섞임', '이어진 기움'] }, {}, ['정의', '단면:필로티|단면:경사 바닥']),
  F('단면:이어진 경사', { s_floor: ['이어진 기움'], s_storey: ['아니오'] }, {}, ['정의']),
  F('단면:물결 바닥', { s_floor: ['휨'] }, {}, ['정의', '단면:메자닌|단면:물결 바닥']),
  F('단면:기울어진 벽', { s_wall: ['기움'] }, {}, ['정의']),
  F('단면:지붕 채광', { s_top: ['채광'] }, {}, ['정의']),
  F('단면:방 안의 방', {}, { s_tall: ['있음'] }, ['정의']),
  // 입면 (#97)
  F('입면:삼분', { e_split: ['삼분'] }, { s_storey: ['예'] }, ['정의']),
  F('입면:거울 대칭', { e_sym: ['거울'] }, {}, ['정의']),
  F('입면:번갈이 베이', { e_h: ['번갈이'] }, { e_veil: ['안 가림'] }, ['정의', '입면:번갈이 베이|입면:띠창', '입면:번갈이 베이|입면:흩은 창']),
  F('입면:거대 기둥', { e_col: ['면 위'], e_corner: ['닫힘'] }, { e_h: ['고름', '번갈이'], e_veil: ['안 가림'] }, ['정의', '입면:거대 기둥|입면:열린 모서리', '입면:번갈이 베이|입면:거대 기둥'], { e_corner: '끝 기둥을 한 베이 안으로' }),
  F('입면:줄어드는 창', { e_v: ['줄어듦'] }, { e_veil: ['안 가림'], s_storey: ['예'] }, ['정의', '입면:줄어드는 창|입면:차양 켜', '입면:줄어드는 창|입면:온 유리', '입면:줄어드는 창|입면:흩은 창']),
  F('입면:규준선', {}, {}, ['정의']),
  F('입면:낱창 벽', { e_open: ['낱창'] }, {}, ['정의']),
  F('입면:띠창', { e_open: ['띠창'], e_h: ['없음'] }, { e_col: ['면 앞', '안으로 물림', '없음'], s_storey: ['예'] }, ['정의', '입면:번갈이 베이|입면:띠창', '입면:띠창|입면:엇갈린 창'], { e_col: '기둥을 면 앞으로 떼거나 안으로 물린다' }),
  F('입면:격자 틀', { e_open: ['격자 틀'], e_col: ['면 위'] }, {}, ['정의', '입면:격자 틀|입면:엇갈린 창']),
  F('입면:온 유리', { e_open: ['온 유리'], e_h: ['없음'], e_v: ['없음'], e_thick: ['얇음'] }, {}, ['정의', '입면:줄어드는 창|입면:온 유리', '입면:온 유리|입면:엇갈린 창']),
  F('입면:흩은 창', { e_open: ['낱창'], e_h: ['흩음'], e_v: ['흩음'] }, {}, ['정의', '입면:흩은 창|입면:엇갈린 창', '입면:번갈이 베이|입면:흩은 창']),
  F('입면:엇갈린 창', { e_open: ['낱창'], e_h: ['엇갈림'] }, {}, ['정의', '입면:낱창 벽|입면:엇갈린 창', '입면:흩은 창|입면:엇갈린 창']),
  F('입면:깊은 창', {}, { e_thick: ['두꺼움'] }, ['정의']),
  F('입면:열린 모서리', { e_corner: ['열림'] }, {}, ['정의', '입면:거대 기둥|입면:열린 모서리']),
  F('입면:발코니 켜', { e_front: ['발코니'] }, {}, ['정의', '입면:발코니 켜|입면:차양 켜']),
  F('입면:차양 켜', { e_veil: ['가림'] }, {}, ['정의', '입면:줄어드는 창|입면:차양 켜', '입면:발코니 켜|입면:차양 켜']),
  F('입면:이중 외피', { e_front: ['유리 외피'] }, {}, ['정의', '입면:차양 켜|입면:이중 외피']),
  F('입면:드러난 뼈대', { e_face: ['구조가 얼굴'], e_col: ['면 위', '면 앞'] }, {}, ['정의', '입면:열린 모서리|입면:드러난 뼈대']),
  F('입면:들어 올림', { s_ground: ['빔'] }, {}, ['정의']),
  F('입면:장식된 헛간', { e_face: ['장식을 뗌'] }, {}, ['정의']),
  // 매스 (#98)
  F('매스:꺾기', {}, {}, ['정의']),
  F('매스:비틀기', { s_profile: ['돌아감'] }, { m_height: ['높음'] }, ['정의', '매스:비틀기|매스:매트']),
  F('매스:물러나기', { s_profile: ['여러 번 줄어듦'] }, {}, ['정의']),
  F('매스:기단과 탑', { s_profile: ['한 번 줄어듦'] }, { s_ground: ['앉음', '파 내림'] }, ['정의', '매스:기단과 탑|매스:들어올리기'], { s_ground: '탑을 기단 지붕에서 한 층 띄운다' }),
  F('매스:들어올리기', { s_ground: ['빔'] }, {}, ['정의', '매스:기단과 탑|매스:들어올리기']),
  F('매스:내밀기', { s_profile: ['커짐'] }, {}, ['정의']),
  F('매스:엇갈려 쌓기', { s_profile: ['자리 옮김'] }, {}, ['정의']),
  F('매스:벌리기', { m_gap: ['좁음'] }, {}, ['정의', '매스:벌리기|매스:나란히 놓기']),
  F('매스:다리로 잇기', {}, {}, ['정의']),
  F('매스:중정 두르기', { m_court: ['있음'] }, {}, ['정의', '매스:중정 두르기|매스:나란히 놓기', '매스:중정 두르기|매스:흩어 놓기', '매스:중정 두르기|매스:매트']),
  F('매스:나란히 놓기', { m_layout: ['나란함'], m_gap: ['넓음'], m_court: ['없음'] }, {}, ['정의', '매스:중정 두르기|매스:나란히 놓기', '매스:벌리기|매스:나란히 놓기']),
  F('매스:흩어 놓기', { m_layout: ['흩어짐'], m_gap: ['넓음'], m_court: ['없음'] }, {}, ['정의', '매스:중정 두르기|매스:흩어 놓기']),
  F('매스:매트', { m_layout: ['이어짐'], m_height: ['낮음'] }, {}, ['정의', '매스:비틀기|매스:매트', '매스:기단과 탑|매스:매트']),
];
export const FORM = Object.fromEntries(FORMS.map((f) => [f.id, f]));

// ---------- 3. 짝의 계산 ----------
const inter = (a, b) => a.filter((x) => b.includes(x));
export function compute(x, y) {
  const A = FORM[x], B = FORM[y];
  const cons = (P) => ({ ...Object.fromEntries(Object.entries(P.n).map(([s, v]) => [s, { v, how: 'n' }])), ...Object.fromEntries(Object.entries(P.d).map(([s, v]) => [s, { v, how: 'd' }])) });
  const ca = cons(A), cb = cons(B);
  const shared = Object.keys(ca).filter((s) => cb[s]);
  const clash = [], mesh = [];
  for (const s of shared) {
    const a = ca[s], b = cb[s], ok = inter(a.v, b.v);
    const rel = a.how === 'd' && b.how === 'd' ? '겨룬다' : a.how === 'n' && b.how === 'n' ? '요구가 부딪친다' : '필요를 깬다';
    if (!ok.length) clash.push({ slot: s, rel, a: a.v, b: b.v, fix: A.fix[s] || B.fix[s] || '' });
    else mesh.push({ slot: s, rel: a.how === 'd' && b.how === 'd' ? '다듬는다' : a.how === 'n' && b.how === 'n' ? '같이 요구' : '열어 준다', v: ok });
  }
  let verdict, kind;
  if (clash.length && clash.every((c) => c.fix)) { verdict = '조건부'; kind = '옮길 칸에서 어긋남'; }
  else if (clash.length) { verdict = '막음'; kind = clash.map((c) => c.rel).join('·'); }
  else if (mesh.length) { verdict = '함께'; kind = '맞물림'; }
  else { verdict = '함께'; kind = '상관없다'; }
  return { verdict, kind, clash, mesh, shared };
}

// ---------- 4. 손 판정과 견주기 ----------
export const D206 = new Set(BLOCKED124.filter((b) => b.verdict === '막음' && b.splitKind !== '범위').map((b) => pairKey(...b.pair)));
export const ALL = MERGED.map((r) => {
  const c = compute(r.pair[0], r.pair[1]);
  const k = pairKey(...r.pair);
  const judged = r.verdict !== '빈';
  return {
    pair: r.pair, key: k, branch: r.branch, cross: r.cross, hand: r.verdict, why: r.why, split: r.split, hkind: r.kind, claims: r.claims, grade: r.grade, report: r.report,
    hand206: judged ? (D206.has(k) ? '조건부' : r.verdict) : '빈',
    side: judged ? side(...r.pair) : '', comp: c.verdict, ckind: c.kind, clash: c.clash, mesh: c.mesh,
  };
});
export const VALS = ['함께', '조건부', '막음'];
export function matrix(list, handKey = 'hand') {
  const m = Object.fromEntries(VALS.map((h) => [h, Object.fromEntries(VALS.map((c) => [c, 0]))]));
  for (const r of list) m[r[handKey]][r.comp]++;
  const n = list.length, agree = VALS.reduce((s, v) => s + m[v][v], 0);
  // 틀린 방향: 되는 것을 막음(손 함께·조건부 → 계산이 더 엄함) / 안 되는 것을 됨(손 막음·조건부 → 계산이 더 느슨함)
  const rank = { 함께: 0, 조건부: 1, 막음: 2 };
  const strict = list.filter((r) => rank[r.comp] > rank[r[handKey]]).length;
  const loose = list.filter((r) => rank[r.comp] < rank[r[handKey]]).length;
  const hardStrict = list.filter((r) => r[handKey] === '함께' && r.comp === '막음').length;
  const hardLoose = list.filter((r) => r[handKey] === '막음' && r.comp === '함께').length;
  return { m, n, agree, strict, loose, hardStrict, hardLoose };
}
export const judged = ALL.filter((r) => r.hand !== '빈');
export const train = judged.filter((r) => r.side === '칸');
export const test = judged.filter((r) => r.side === '시험');
export const blanks = ALL.filter((r) => r.hand === '빈');

// 칸을 적을 때 근거로 쓴 짝이 시험 짝이면 새는 것이다
export const basisLeak = FORMS.flatMap((f) => f.by.filter((b) => b !== '정의').filter((b) => { const [x, y] = b.split('|'); return side(x, y) !== '칸'; }).map((b) => `${f.id}: ${b}`));
export const basisUnknown = FORMS.flatMap((f) => f.by.filter((b) => b !== '정의').filter((b) => { const [x, y] = b.split('|'); return !MERGED.some((r) => pairKey(...r.pair) === pairKey(x, y) && r.verdict !== '빈'); }).map((b) => `${f.id}: ${b}`));
export const slotUse = SLOTS.map((s) => ({ ...s, d: FORMS.filter((f) => f.d[s.id]).map((f) => f.id), n: FORMS.filter((f) => f.n[s.id]).map((f) => f.id) }));
export { NODES, fnv, pairKey };
