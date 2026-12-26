// #125 기물 카드와 시험 묶음. 숫자는 법규 팩·모듈 값이다(ADR-0058): 값마다 출처 번호(보고서 S#)와 시행일·발행일을 단다.
// grade: 원문확인 / 2차자료 / 추정 (주장표와 같은 뜻)
export const PACK = [
  { key: 'bed.side', value: 0.6, unit: 'm', what: '침대 옆 쓰는 자리(일반)', src: 'S6', date: '2021-02-03 (해설 게시일)', grade: '2차자료' },
  { key: 'bed.side.lth', value: 0.75, unit: 'm', what: '침대 옆·발치 빈 자리(Lifetime Homes 7)', src: 'S3', date: '개정 기준, 시행일 미확인', grade: '원문확인' },
  { key: 'bed.side.wc', value: 1.2, unit: 'm', what: '휠체어 침대 옆 활동 공간', src: 'S6', date: '2016 매뉴얼(편의법 해설)', grade: '2차자료' },
  { key: 'turn', value: 1.5, unit: 'm', what: '휠체어 회전 지름(60 in)', src: 'S1', date: 'ADA 2010 Standards', grade: '원문확인' },
  { key: 'walk.wc', value: 0.915, unit: 'm', what: '휠체어 지나는 폭(36 in)', src: 'S2', date: 'ADA 2010 Standards', grade: '원문확인' },
  { key: 'person', value: 0.6, unit: 'm', what: '걷는 사람 폭(계산용)', src: 'S11', date: '—', grade: '추정' },
  { key: 'ward.front', value: 0.9, unit: 'm', what: '장 앞(문짝 + 서는 자리)', src: 'S6', date: '#122 어림', grade: '추정' },
  { key: 'desk.front', value: 0.9, unit: 'm', what: '책상 의자 자리(집)', src: 'S6', date: '2021-02-03', grade: '2차자료' },
  { key: 'sofa.table', value: [0.4, 0.5], unit: 'm', what: '소파–거실 탁자 틈', src: 'S6', date: '2021-02-03', grade: '2차자료' },
  { key: 'sofa.face', value: [2.1, 2.7], unit: 'm', what: '소파–맞은편 자리 거리(TV 장에 빌려 씀)', src: 'S6', date: '2021-02-03', grade: '2차자료' },
  { key: 'kitchen.aisle', value: 1.07, unit: 'm', what: '부엌 작업 통로(1인)', src: 'S6', date: 'NKBA 지침(2022 게시)', grade: '2차자료' },
  { key: 'kitchen.aisle.lth', value: 1.2, unit: 'm', what: '부엌 앞면과 맞은편 사이(Lifetime Homes 7)', src: 'S3', date: '시행일 미확인', grade: '원문확인' },
  { key: 'kitchen.run', value: 3.6, unit: 'm', what: '작업 줄 길이(냉장고·개수대·가열대와 놓는 자리 합)', src: 'S11', date: '어림', grade: '추정' },
  { key: 'rack.aisle.cb', value: 3.66, unit: 'm', what: '카운터밸런스 지게차 통로(약 12 ft)', src: 'S4', date: '2013-05-31 게시', grade: '2차자료' },
  { key: 'rack.aisle.reach', value: 2.44, unit: 'm', what: '리치 트럭 통로(8 ft 까지)', src: 'S4', date: '2013-05-31 게시', grade: '2차자료' },
  { key: 'rack.aisle.vna', value: 1.68, unit: 'm', what: '초협폭(VNA) 통로(5 ft 6 in 미만)', src: 'S4', date: '2013-05-31 게시', grade: '2차자료' },
  { key: 'rack.depth', value: 1.1, unit: 'm', what: '랙 한 줄 깊이(1.2 m 팔레트)', src: 'S11', date: '—', grade: '추정' },
  { key: 'rack.flue', value: 0.15, unit: 'm', what: '등진 두 줄 사이 틈', src: 'S11', date: '—', grade: '추정' },
  { key: 'rack.bay', value: 2.8, unit: 'm', what: '랙 한 칸(보 2.7 + 기둥틀 0.1, 팔레트 셋)', src: 'S11', date: '—', grade: '추정' },
  { key: 'truck', value: 1.1, unit: 'm', what: '지게차 몸 폭(길 검사)', src: 'S11', date: '—', grade: '추정' },
];
const V = Object.fromEntries(PACK.map((p) => [p.key, p.value]));

// 기물 카드: 몸체(w × d, 높이 h), 쓰는 자리(쪽, 깊이), 붙는 쪽(walls/off), 키 큰 것(tall)
const side = (s, depth, extra = {}) => ({ side: s, depth, ...extra });
export const CARDS = {
  bed1: { id: '1인 침대', h: 0.45, forms: [{ w: 1.0, d: 2.0, use: [side('left', V['bed.side'])] }, { w: 1.0, d: 2.0, use: [side('right', V['bed.side'])] }, { w: 2.0, d: 1.0, use: [side('front', V['bed.side'])] }] },
  bed2: (s) => ({ id: '2인 침대', h: 0.45, w: 1.5, d: 2.0, use: [side('left', s), side('right', s), side('front', s)] }),
  bedW: { id: '침대(휠체어)', h: 0.45, forms: [{ w: 1.0, d: 2.0, use: [side('left', V['bed.side.wc'])] }, { w: 1.0, d: 2.0, use: [side('right', V['bed.side.wc'])] }] },
  ward: (w) => ({ id: w > 1.5 ? '장 1.8' : '장', h: 2.1, w, d: 0.6, tall: true, use: [side('front', V['ward.front'])] }),
  desk: { id: '책상', h: 0.75, w: 1.2, d: 0.6, use: [side('front', V['desk.front'])] },
  turn: { id: '회전 비움', void: true, w: 1.5, d: 1.5, walls: [0], off: [0, 6], step: 0.25 },
  sofa: { id: '소파', h: 0.8, w: 2.2, d: 0.9, off: [0, 1.6], float: 0.9, use: [side('front', 0.4)] },
  table: { id: '거실 탁자', h: 0.4, w: 1.0, d: 0.5, anchor: { to: '소파', gap: V['sofa.table'] } },
  tv: { id: 'TV 장', h: 0.5, w: 1.8, d: 0.45 },
};
const counter = (id, w, extra = {}) => ({ id, h: 0.85, w, d: 0.6, grp: 'run', use: [side('front', V['kitchen.aisle'], { share: 'work' })], ...extra });

export const SETS = {
  bed1: { name: '1인 침실(침대·장·책상)', fixtures: [CARDS.bed1, CARDS.ward(1.2), CARDS.desk], sweep: [2.0, 3.6], show: [3.0, 3.3] },
  bed2: { name: '2인 침실(침대 옆 0.6)', fixtures: [CARDS.bed2(V['bed.side']), CARDS.ward(1.8)], sweep: [2.4, 4.0], show: [3.0, 3.6] },
  bed2L: { name: '2인 침실(침대 옆 0.75, LTH)', fixtures: [CARDS.bed2(V['bed.side.lth']), CARDS.ward(1.8)], sweep: [2.4, 4.0], show: [3.3, 3.6] },
  bedW: { name: '1인 침실 휠체어(옆 1.2 + 회전 비움 1.5)', fixtures: [CARDS.bedW, CARDS.ward(1.2), CARDS.turn], r: 0.45, sweep: [2.2, 4.2], show: [3.4, 3.8] },
  living: { name: '거실(소파·탁자 ↔ TV 장 마주봄)', fixtures: [CARDS.sofa, CARDS.table, CARDS.tv], rels: [{ a: '소파', b: 'TV 장', kind: '마주봄', gap: V['sofa.face'] }], window: false, sweep: [2.4, 4.6], show: [3.6, 4.5] },
};

export const KITCHEN = {
  one: { name: '一자', fixtures: [counter('줄', V['kitchen.run'])] },
  L: { name: 'ㄱ자', fixtures: [counter('줄 가', 2.4), counter('줄 나', 1.2)], rels: [{ a: '줄 가', b: '줄 나', kind: '이어짐', turn: true }] },
  U: { name: 'ㄷ자', fixtures: [{ ...counter('줄 가', 2.4), w: undefined, formsAreSizes: true, forms: Array.from({ length: 21 }, (_, i) => ({ w: Math.round((2.4 + i * 0.1) * 10) / 10, d: 0.6, use: [side('front', V['kitchen.aisle'], { share: 'work' })] })) }, counter('줄 나', 0.6), counter('줄 다', 0.6)], rels: [{ a: '줄 가', b: '줄 나', kind: '이어짐', turn: true }, { a: '줄 가', b: '줄 다', kind: '이어짐', turn: true }] },
  galley: { name: '11자', fixtures: [counter('줄 가', 2.4), counter('줄 나', 1.2, { grp: 'run2' })], rels: [{ a: '줄 가', b: '줄 나', kind: '마주봄', gap: [V['kitchen.aisle'], 9] }] },
  island: { name: '섬', fixtures: [counter('줄', 2.4), { id: '섬', h: 0.9, w: 1.2, d: 0.9, off: [0.9, 4], float: 0.9, use: [side('front', V['kitchen.aisle'], { share: 'work' })] }], rels: [{ a: '줄', b: '섬', kind: '마주봄', gap: [V['kitchen.aisle'], 1.22] }] },
};

// 집 밖의 묶음: 기둥 사이 한 칸(폭 X). 양 끝은 기둥 줄에 걸친 등진 두 줄의 반쪽, 가운데는 등진 두 줄(겹줄) k 개.
const half = V['rack.depth'] + V['rack.flue'] / 2, double = 2 * V['rack.depth'] + V['rack.flue'];
export const RACK = {
  half, double: Math.round(double * 1000) / 1000, truckR: V.truck / 2, cross: 3.0, len: 2 * V['rack.bay'],
  trucks: { cb: { name: '카운터밸런스', aisle: V['rack.aisle.cb'] }, reach: { name: '리치 트럭', aisle: V['rack.aisle.reach'] }, vna: { name: '초협폭(VNA)', aisle: V['rack.aisle.vna'] } },
  bay(X, aisle, k) {
    const D = 3.0 + 2 * V['rack.bay'];
    const room = { W: X, D, door: { wall: 0, at: 0, w: X, swing: false }, windows: [] };
    const u = (s) => side(s, aisle, { share: 'aisle' });
    const fixtures = [
      { id: '반줄 왼', w: 2 * V['rack.bay'], d: half, walls: [3], t: 3.0, use: [u('front')] },
      { id: '반줄 오른', w: 2 * V['rack.bay'], d: half, walls: [1], t: 3.0, use: [u('front')] },
    ];
    for (let i = 0; i < k; i++) fixtures.push({ id: `겹줄 ${i + 1}`, w: 2 * V['rack.bay'], d: double, walls: [3], t: 3.0, off: [half, X], use: [u('front'), u('back')], after: i ? `겹줄 ${i}` : undefined });
    return { room, fixtures };
  },
};
