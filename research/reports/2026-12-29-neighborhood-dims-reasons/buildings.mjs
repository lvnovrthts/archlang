// #158 근린생활시설 실제 건물의 치수와 매스 조작. 원본 자료(손으로 적음). gen.mjs 가 이것을 읽어 구간·표·도판·ranges.json 을 만든다.
// 값마다 등급을 단다. g: 원문확인(출처 페이지의 프로젝트 정보 표나 본문에서 읽음) / 2차자료 / 추정.
// 읽은 날: 2026-12-29 KST, WebFetch(페이지를 글로 바꿔 읽는 도구)로 열었다. 도면 이미지는 읽지 못했다.
// 값이 없는 칸은 null. 주소는 출처에 실린 동(洞)까지만 적는다.

export const READ_DATE = '2026-12-29';

/** 건물. 넓이 m², 높이 m. above/below: 지상·지하 층수. use: 출처의 용도 표기. mixed: 근생 밖 용도가 섞였나. */
export const BUILDINGS = [
  {
    id: 'B1', name: '신사동 근린생활시설', arch: '황어쏘시에이츠', place: '서울 강남구 신사동', use: '제2종 근린생활시설', mixed: false,
    site: 202.1, bldg: 119.33, gfa: 524.77, above: 4, below: 1, height: 17.55, bcr: 50.05, far: 198.11, parking: 4, year: 2024,
    src: 'S1', loc: '프로젝트 정보 표',
    note: '표의 규모는 "지상 1층, 지하 4층" 으로 적혔다. 본문이 2~4층을 말하고 연면적이 건축면적 × 5 에 못 미쳐 지상 4층·지하 1층으로 읽었다(추정).',
    floorsGrade: '추정',
  },
  {
    id: 'B2', name: '에이온 빌딩', arch: 'LKSA건축사사무소', place: '서울 마포구 연남동', use: '근린생활시설', mixed: false,
    site: 166.0, bldg: 99.56, gfa: 423.12, above: 5, below: 1, height: 19.97, bcr: 59.98, far: 199.45, parking: 3, year: 2024,
    src: 'S2', loc: '프로젝트 정보 표',
  },
  {
    id: 'B3', name: '압구정 근린생활시설', arch: '김효영건축사사무소', place: '서울 강남구(도산대로51길)', use: '근린생활시설', mixed: false,
    site: 284.3, bldg: 169.82, gfa: 493.04, above: 4, below: 0, height: 14.4, bcr: 59.73, far: 173.42, parking: 4, year: 2021,
    src: 'S3', loc: '프로젝트 정보 표',
  },
  {
    id: 'B4', name: '면목동 클로버', arch: '푸하하하프렌즈', place: '서울 중랑구 면목동', use: '다가구주택, 근린생활시설', mixed: true,
    site: 73.7, bldg: 39.69, gfa: 104.68, above: 4, below: 0, height: 11.0, bcr: 53.85, far: 142.04, parking: 1, year: 2021,
    src: 'S4', loc: '프로젝트 정보 표, 본문',
  },
  {
    id: 'B5', name: '소슴당인', arch: '에스엠엘 건축사사무소·에이티쿠움파트너스', place: '서울 마포구 합정동', use: '근린생활시설', mixed: false,
    site: 104.43, bldg: 54.53, gfa: 152.43, above: 4, below: 0, height: 17.15, bcr: 52.22, far: 145.96, parking: 1, year: 2021,
    lotW: 5.6, lotD: 17, road: 3,
    src: 'S5', loc: '프로젝트 정보 표, 본문("폭 5.6m, 깊이 17m")',
  },
  {
    id: 'B6', name: '여인숙', arch: '문도호제', place: '서울 은평구 응암동', use: '근린생활시설, 단독주택', mixed: true,
    site: 116.7, bldg: 67.69, gfa: 222.7, above: 5, below: 0, height: null, bcr: null, far: null, parking: null, year: 2020,
    bodyW: 5.5, bodyD: 12,
    src: 'S6', loc: '프로젝트 정보 표, 본문("5.5 × 12m")',
  },
  {
    id: 'B7', name: 'Frame', arch: '아키움', place: '서울 마포구 동교동', use: '근린생활시설', mixed: false,
    site: 384.5, bldg: 224.64, gfa: 1385.15, above: 5, below: 2, height: null, bcr: null, far: null, parking: null, year: 2012,
    src: 'S7', loc: '프로젝트 정보',
  },
  {
    id: 'B8', name: 'Persona', arch: '아키움', place: '서울 강남구 도곡동', use: '근린생활시설', mixed: false,
    site: 303, bldg: 140.87, gfa: 718.08, above: 5, below: 1, height: null, bcr: null, far: null, parking: null, year: 2014,
    src: 'S8', loc: '프로젝트 정보',
  },
  {
    id: 'B9', name: '더 엠', arch: '시월(siwolarchi)', place: '경기 남양주시 진접읍', use: '근린생활시설', mixed: false,
    site: 277.7, bldg: 163.23, gfa: 601.55, above: 5, below: 0, height: null, bcr: null, far: null, parking: null, year: null,
    src: 'S9', loc: '프로젝트 정보',
  },
  {
    id: 'B10', name: '.Wave', arch: '소수 건축사사무소', place: '서울 양천구 신정동', use: '근린생활시설, 다가구주택', mixed: true,
    site: 442.2, bldg: 264.66, gfa: 983.25, above: 5, below: 1, height: null, bcr: null, far: null, parking: null, year: 2023,
    src: 'S10', loc: '프로젝트 정보',
  },
  {
    id: 'B11', name: '이유엠 155.3', arch: '더프로젝트', place: '서울 용산구 한남동', use: '근린생활시설, 단독주택', mixed: true,
    site: 98.42, bldg: 58.85, gfa: 252.67, above: 5, below: 0, height: 22, bcr: 59.8, far: 256.7, parking: 2, year: null,
    storey: 4.0,
    src: 'S11', loc: '프로젝트 정보 표, 본문("각층의 층고를 4m로")',
  },
  {
    id: 'B12', name: '드림넥스트', arch: '김승회+경영위치건축사사무소', place: '서울 마포구 망원동', use: '근린생활시설', mixed: false,
    site: 106.13, bldg: 63.63, gfa: 284.71, above: 4, below: 1, height: 13.09, bcr: 59.95, far: 196.54, parking: 2, year: null,
    src: 'S12', loc: '프로젝트 정보 표, 본문',
  },
  {
    id: 'B13', name: '내곡동 근린생활시설', arch: '사무소 이름 미확인(출처 사이트 anc)', place: '강원 강릉시 내곡동', use: '근린생활시설(임대)', mixed: false,
    site: 330, bldg: 193.6, gfa: 193.6, above: 1, below: 0, height: null, bcr: 58.67, far: 58.67, parking: null, year: null,
    src: 'S13', loc: '프로젝트 정보(영문)',
  },
];

/** 매스 조작의 사례. op: 우리 액션 이름(#153 어휘). reason: 까닭 분류. b: 건물 id(참고 사례는 R 로 시작). g: 등급. */
export const MOVES = [
  { op: '사선 자르기', reason: '일조 사선', b: 'B4', where: '정북 쪽 윗부분', g: '원문확인', src: 'S4', text: '정북일조 사선으로 몸통 윗부분을 잘랐다', quote: '정북일조 사선으로 자른다' },
  { op: '사선 자르기', reason: '일조 사선', b: 'B5', where: '정북 쪽 윗부분', g: '원문확인', src: 'S5', text: '정북 일조 사선을 형태를 만드는 틀로 받아 경사면이 수직 벽으로 이어지는 높은 몸통을 만들었다' },
  { op: '물러나기', reason: '일조 사선', b: 'R1', where: '맨 위층, 북쪽', g: '원문확인', src: 'S14', text: '7층의 작은 덩어리를 정북 일조 사선 때문에 물렸다(참고: 공동주택)', quote: '정북일조사선을 위해 후퇴된 작은 매스' },
  { op: '물러나기', reason: '일조 사선', b: 'R2', where: '(도면 못 읽음)', g: '원문확인', src: 'S15', text: '주거지역의 정북 일조 규정과 4 m·6 m 두 도로를 고려했다고만 적었다. 어떻게 깎았는지는 도면을 못 읽어 모른다' },
  { op: '들어올리기', reason: '주차', b: 'B4', where: '1층 일부', g: '원문확인', src: 'S4', text: '1층을 파내 필로티 주차장을 만들었다', quote: '필로티 주차장을 파낸다' },
  { op: '들어올리기', reason: '주차', b: 'R1', where: '1층', g: '원문확인', src: 'S14', text: '필로티는 법정 주차를 채우려고 썼다(참고: 공동주택)' },
  { op: '들어올리기', reason: '가로·진입', b: 'B11', where: '1층', g: '원문확인', src: 'S11', text: '지상층에 필로티를 두어 정방형 매스를 띄웠다', quote: '지상층에 필로티를 도입해 매스를 띄워 올리고' },
  { op: '1층 열기', reason: '가로·진입', b: 'B1', where: '1층', g: '원문확인', src: 'S1', text: '주차와 위층 진입이 1층을 먹기 쉬워 1층 상점을 되도록 넓게 남겼다' },
  { op: '1층 열기', reason: '가로·진입', b: 'B12', where: '1층', g: '원문확인', src: 'S12', text: '3층 트러스에 2층을 매달아 1층 구조를 줄이고 도시로 크게 열었다' },
  { op: '1층 열기', reason: '가로·진입', b: 'B2', where: '1층', g: '원문확인', src: 'S2', text: '1층을 여러 쓰임을 받는 큰 열린 공간으로 두었다' },
  { op: '물러나기', reason: '가로·진입', b: 'B5', where: '앞 도로 쪽, 전 층', g: '원문확인', src: 'S5', text: '앞 도로(골목 폭 3 m)에서 물러나 거리에 숨 쉴 틈을 주고 계단을 공공 공간으로 늘였다' },
  { op: '물러나기', reason: '가로·진입', b: 'R2', where: '큰길 쪽', g: '원문확인', src: 'S15', text: '서초역 근처 큰길에서 한 걸음 물러섰다', quote: 'just a step back from the main road' },
  { op: '덧붙이기', reason: '조망·외부 공간', b: 'B1', where: '3·4층', g: '원문확인', src: 'S1', text: '3·4층에 넓은 테라스를 두어 조망(학교 운동장)과 쓰임을 넓혔다' },
  { op: '덧붙이기', reason: '조망·외부 공간', b: 'B2', where: '층마다', g: '원문확인', src: 'S2', text: '층마다 바깥 공간을 두어 자연스러운 만남을 만들었다' },
  { op: '덧붙이기', reason: '조망·외부 공간', b: 'B12', where: '4층', g: '원문확인', src: 'S12', text: '4층 회의실에 옥상정원과 테라스를 붙였다' },
  { op: '내밀기', reason: '채광·일사', b: 'B5', where: '도로 쪽 큰 유리면 위', g: '원문확인', src: 'S5', text: '입면을 늘여 처마를 만들고 여름 일사를 가렸다' },
  { op: '나누기', reason: '이웃·시선', b: 'B4', where: '몸통 전체', g: '원문확인', src: 'S4', text: '화장실·계단·주방·침실 네 덩어리로 쪼개 주변 땅에 맞춰 놓았다(화장실은 이웃과 덜 부딪치는 깊은 곳, 계단은 이웃 쪽)' },
  { op: '열기(면)', reason: '조망·외부 공간', b: 'B2', where: '공원 쪽 면', g: '원문확인', src: 'S2', text: '도로 쪽은 창을 줄여 묵직하게, 공원 쪽은 창을 크게 열었다(매스가 아니라 면의 조작)' },
];

/** 법규 값. 원문(국가법령정보센터)을 열지 못해 2차 자료로만 확인했다. */
export const RULES = {
  sunlight: {
    name: '정북 방향 일조 사선(건축법 시행령 제86조 제1항)',
    zones: '전용주거지역, 일반주거지역',
    under: { h: 10, d: 1.5 }, // 높이 10 m 이하 부분: 경계에서 1.5 m 이상
    over: 'h/2', // 10 m 넘는 부분: 그 부분 높이의 1/2 이상
    src: 'S16', g: '2차자료',
    oldUnder: 9, oldSrc: 'S17', // 예전 기준 9 m 로 쓴 해설도 있다
  },
  parking: {
    name: '부설주차장 설치 기준(주차장법 시행령 별표 1)',
    perM2: 200, src: 'S18', g: '2차자료', // 제1종·제2종 근생: 시설면적 200 m²당 1대
    seoulPerM2: 134, seoulG: '추정', // 서울 조례 값. 원문을 못 열었다(작성자 기억)
  },
  elevator: { name: '승강기 설치(건축법 제64조 제1항)', floors: 6, gfa: 2000, src: 'S19', g: '2차자료' },
};

/** #153 에서 이상했던 값(그 보고서의 axes.mjs 와 주장표). */
export const ODD153 = {
  cell: 3, // 몸통 폭 최소가 한 칸 3 m
  storey: 3.6,
  site: [36, 30], // 대지 1,080 m²
  maxFloors: 12,
  gfa: [207, 1170, 5751], // 치수만 무리의 최소·가운데·최대
  src: 'S20',
};
