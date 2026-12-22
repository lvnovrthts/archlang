#!/usr/bin/env node
// #7 건축법 시행령 별표 1 용도 분류 정리.
// 별표 1 의 호·목·세목 구조를 데이터(아래 HO)로 적고, 세기·규모 사다리·면적 배분 예를 계산해
// data.json(보고서)과 research/types/INDEX.md(유형 카드 자리)를 만든다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 그림은 diagram 과 plan, 좌표 단위 m(도식은 임의 단위), y 위쪽 +.
// 사용법: node research/reports/2026-12-18-use-classification/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-18-use-classification
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, '..', '..', '..');
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;

const checks = [];
function check(name, expected, got) {
  const pass = String(expected) === String(got);
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 1. 별표 1 데이터 (개정 2025. 10. 1., law.go.kr flSeq=170002561 에서 읽음) ----------
// 목: [기호, 짧은 이름(원문을 줄임), 기준(있으면), 세목]. 세목: { kind: '하위' | '요건', items: [...] }
// 삭제된 목은 이름 '삭제' + del 날짜. 이름은 원문 이름을 줄인 것이다(괄호 단서는 줄여 기준 칸에).
const D = (sym, date) => [sym, '삭제', '', null, date];
const HO = [
  { no: '1', name: '단독주택', grp: '주거', note: '가정어린이집 등 포함, 노인복지주택 제외', mok: [
    ['가', '단독주택'], ['나', '다중주택', '660㎡ 이하·3개 층 이하', { kind: '요건', items: ['장기 거주 구조', '독립 주거 아님', '660㎡·3개 층 이하', '조례 기준'] }],
    ['다', '다가구주택', '3개 층 이하·660㎡ 이하·19세대 이하', { kind: '요건', items: ['3개 층 이하', '660㎡ 이하', '19세대 이하'] }], ['라', '공관']] },
  { no: '2', name: '공동주택', grp: '주거', note: '노인복지주택 제외 단서', mok: [
    ['가', '아파트', '주택 층수 5개 층 이상'], ['나', '연립주택', '1개 동 660㎡ 초과·4개 층 이하'], ['다', '다세대주택', '1개 동 660㎡ 이하·4개 층 이하'],
    ['라', '기숙사', '', { kind: '하위', items: ['일반기숙사', '임대형기숙사'] }]] },
  { no: '3', name: '제1종 근린생활시설', grp: '근생', mok: [
    ['가', '소매점(일용품)', '1천㎡ 미만'], ['나', '휴게음식점·제과점', '300㎡ 미만'], ['다', '이용원·미용원·목욕장·세탁소'], ['라', '의원·치과의원·한의원 등'],
    ['마', '탁구장·체육도장', '500㎡ 미만'], ['바', '지역자치센터·파출소·공공도서관 등', '1천㎡ 미만'], ['사', '마을회관·공중화장실 등 주민 공동시설'],
    ['아', '변전소·정수장·통신용 시설 등', '통신용 시설 1천㎡ 미만'], ['자', '금융업소·사무소·부동산중개사무소', '30㎡ 미만'], ['차', '전기자동차 충전소', '1천㎡ 미만'], ['카', '동물병원·동물미용실', '300㎡ 미만']] },
  { no: '4', name: '제2종 근린생활시설', grp: '근생', mok: [
    ['가', '공연장', '500㎡ 미만'], ['나', '종교집회장', '500㎡ 미만'], ['다', '자동차영업소', '1천㎡ 미만'], ['라', '서점'], ['마', '총포판매소'], ['바', '사진관·표구점'],
    ['사', '게임·체험 시설', '500㎡ 미만'], ['아', '휴게음식점·제과점', '300㎡ 이상'], ['자', '일반음식점'], ['차', '장의사·동물병원 등'], ['카', '학원·교습소·직업훈련소', '500㎡ 미만'],
    ['타', '독서실·기원'], ['파', '테니스장·체력단련장·볼링장 등', '500㎡ 미만'], ['하', '금융업소·사무소 등', '500㎡ 미만'], ['거', '다중생활시설', '500㎡ 미만'],
    ['너', '제조업소·수리점', '500㎡ 미만', { kind: '요건', items: ['배출시설 허가·신고 대상 아님', '폐수 전량 위탁'] }], ['더', '단란주점', '150㎡ 미만'], ['러', '안마시술소·노래연습장'],
    ['머', '주문배송시설', '500㎡ 미만'], ['버', '공유보관시설', '1천㎡ 미만']] },
  { no: '5', name: '문화 및 집회시설', grp: '일반', mok: [['가', '공연장'], ['나', '집회장'], ['다', '관람장', '관람석 1천㎡ 이상'], ['라', '전시장'], ['마', '동·식물원']] },
  { no: '6', name: '종교시설', grp: '일반', mok: [['가', '종교집회장'], ['나', '봉안당(종교집회장 안)']] },
  { no: '7', name: '판매시설', grp: '일반', mok: [['가', '도매시장'], ['나', '소매시장'], ['다', '상점', '', { kind: '요건', items: ['제3호 가목 아님', '게임 시설로 제2종 아님'] }]] },
  { no: '8', name: '운수시설', grp: '일반', mok: [['가', '여객자동차터미널'], ['나', '철도시설'], ['다', '공항시설'], ['라', '항만시설'], ['마', '버티포트'], ['바', '그 밖의 비슷한 시설']] },
  { no: '9', name: '의료시설', grp: '일반', mok: [['가', '병원'], ['나', '격리병원']] },
  { no: '10', name: '교육연구시설', grp: '일반', note: '제2종 근린생활시설 제외', mok: [['가', '학교'], ['나', '교육원'], ['다', '직업훈련소'], ['라', '학원·교습소'], ['마', '연구소'], ['바', '도서관']] },
  { no: '11', name: '노유자시설', grp: '일반', mok: [['가', '아동 관련 시설'], ['나', '노인복지시설'], ['다', '그 밖의 사회복지·근로복지시설']] },
  { no: '12', name: '수련시설', grp: '일반', mok: [['가', '생활권 수련시설'], ['나', '자연권 수련시설'], ['다', '유스호스텔'], ['라', '야영장 시설', '제29호 아닌 것']] },
  { no: '13', name: '운동시설', grp: '일반', mok: [['가', '탁구장·테니스장·볼링장 등'], ['나', '체육관', '관람석 없음 또는 1천㎡ 미만'], ['다', '운동장', '관람석 없음 또는 1천㎡ 미만']] },
  { no: '14', name: '업무시설', grp: '일반', mok: [['가', '공공업무시설'], ['나', '일반업무시설', '', { kind: '하위', items: ['금융업소·사무소 등', '오피스텔'], kinds: ['요건', '하위'] }]] },
  { no: '15', name: '숙박시설', grp: '일반', mok: [['가', '일반숙박시설·생활숙박시설'], ['나', '관광숙박시설'], ['다', '다중생활시설'], ['라', '그 밖의 비슷한 시설']] },
  { no: '16', name: '위락시설', grp: '일반', mok: [['가', '단란주점'], ['나', '유흥주점'], ['다', '테마파크업 시설 등'], D('라', '2010. 2. 18.'), ['마', '무도장·무도학원'], ['바', '카지노영업소']] },
  { no: '17', name: '공장', grp: '일반', note: '다른 호로 따로 분류되지 않은 것', mok: [] },
  { no: '18', name: '창고시설', grp: '일반', note: '제2종 근린생활시설·위험물 시설 제외', mok: [['가', '창고'], ['나', '하역장'], ['다', '물류터미널'], ['라', '집배송 시설']] },
  { no: '19', name: '위험물 저장 및 처리 시설', grp: '일반', mok: [['가', '주유소·석유 판매소'], ['나', '액화석유가스 충전소 등'], ['다', '위험물 제조소·저장소·취급소'], ['라', '액화가스 취급소·판매소'],
    ['마', '유독물 보관·저장·판매시설'], ['바', '고압가스 충전소 등'], ['사', '도료류 판매소'], ['아', '도시가스 제조시설'], ['자', '화약류 저장소'], ['차', '그 밖의 비슷한 시설']] },
  { no: '20', name: '자동차 관련 시설', grp: '일반', mok: [['가', '주차장'], ['나', '세차장'], ['다', '폐차장'], ['라', '검사장'], ['마', '매매장'], ['바', '정비공장'], ['사', '운전학원·정비학원'], ['아', '차고 및 주기장'], ['자', '전기자동차 충전소']] },
  { no: '21', name: '동물 및 식물 관련 시설', grp: '일반', mok: [['가', '축사'], ['나', '가축시설'], ['다', '도축장'], ['라', '도계장'], ['마', '작물 재배사'], ['바', '종묘배양시설'], ['사', '화초·분재 온실'], ['아', '그 밖의 비슷한 시설']] },
  { no: '22', name: '자원순환 관련 시설', grp: '일반', mok: [['가', '하수 등 처리시설'], ['나', '고물상'], ['다', '폐기물재활용시설'], ['라', '폐기물 처분시설'], ['마', '폐기물감량화시설']] },
  { no: '23', name: '교정시설', grp: '일반', note: '제1종 근린생활시설 제외', mok: [['가', '교정시설'], ['나', '갱생보호시설 등'], ['다', '소년원·소년분류심사원'], D('라', '2023. 5. 15.')] },
  { no: '23의2', name: '[보안상 생략]', grp: '일반', note: '제1종 근린생활시설 제외', mok: [] },
  { no: '24', name: '방송통신시설', grp: '일반', note: '제1종 근린생활시설 제외', mok: [['가', '방송국'], ['나', '전신전화국'], ['다', '촬영소'], ['라', '통신용 시설'], ['마', '데이터센터'], ['바', '그 밖의 비슷한 시설']] },
  { no: '25', name: '발전시설', grp: '일반', note: '제1종 근린생활시설 제외', mok: [] },
  { no: '26', name: '묘지 관련 시설', grp: '일반', mok: [['가', '화장시설'], ['나', '봉안당'], ['다', '묘지·자연장지 부수 건축물'], ['라', '동물화장·건조장·납골시설']] },
  { no: '27', name: '관광 휴게시설', grp: '일반', mok: [['가', '야외음악당'], ['나', '야외극장'], ['다', '어린이회관'], ['라', '관망탑'], ['마', '휴게소'], ['바', '공원·유원지·관광지 부수 시설']] },
  { no: '28', name: '장례시설', grp: '일반', mok: [['가', '장례식장'], ['나', '동물 전용 장례식장']] },
  { no: '29', name: '야영장 시설', grp: '일반', note: '관리동 등 바닥면적 합계 300㎡ 미만', mok: [] },
];
// 웹 열람에서 받은 호별 목 개수(삭제 포함). 데이터를 손으로 옮기며 빠뜨린 목이 없는지 대조한다.
const MOK_COUNT = { 1: 4, 2: 4, 3: 11, 4: 20, 5: 5, 6: 2, 7: 3, 8: 6, 9: 2, 10: 6, 11: 3, 12: 4, 13: 3, 14: 2, 15: 4, 16: 6, 17: 0, 18: 4, 19: 10, 20: 9, 21: 8, 22: 5, 23: 4, '23의2': 0, 24: 6, 25: 0, 26: 4, 27: 6, 28: 2, 29: 0 };
const SYM = ['가', '나', '다', '라', '마', '바', '사', '아', '자', '차', '카', '타', '파', '하', '거', '너', '더', '러', '머', '버'];
for (const h of HO) {
  check(`제${h.no}호 목 개수`, MOK_COUNT[h.no], h.mok.length);
  check(`제${h.no}호 목 기호 순서`, SYM.slice(0, h.mok.length).join(''), h.mok.map((m) => m[0]).join(''));
}
const nHo = HO.length;
const nHoMain = HO.filter((h) => !h.no.includes('의')).length;
const allMok = HO.flatMap((h) => h.mok.map((m) => ({ ho: h.no, sym: m[0], name: m[1], crit: m[2] || '', sub: m[3] || null, del: m[4] || null })));
const nMok = allMok.length;
const nDel = allMok.filter((m) => m.del).length;
const nLive = nMok - nDel;
const noMok = HO.filter((h) => !h.mok.length).map((h) => h.no);
const withSub = allMok.filter((m) => m.sub);
const subKinds = (m) => m.sub.kinds || m.sub.items.map(() => m.sub.kind);
const subTypeMok = withSub.filter((m) => subKinds(m).includes('하위'));
check('호 개수(가지 번호 포함)', 30, nHo);
check('본 번호 호 개수', 29, nHoMain);
check('목 개수(삭제 포함)', 143, nMok);
check('삭제된 목', 2, nDel);
check('목 없는 호', '17,23의2,25,29', noMok.join(','));
check('세목이 붙은 목', 6, withSub.length);
check('하위 유형 세목이 있는 목', '2라,14나', subTypeMok.map((m) => m.ho + m.sym).join(','));
const nCrit = allMok.filter((m) => /㎡|층|세대/.test(m.crit)).length;

// ---------- 2. 규모 사다리: 같은 기능이 면적으로 호를 옮긴다 ----------
// seg: [하한, 상한(null = 끝없음), '호목']. grade: 위 칸 목에 '…에 해당하지 아니하는 것' 단서가 원문에 있으면 원문확인.
const LADDER = [
  { f: '사무소·금융업소', seg: [[0, 30, '3자'], [30, 500, '4하'], [500, null, '14나']], grade: '원문확인', ev: 'C12, C13, C14' },
  { f: '소매점', seg: [[0, 1000, '3가'], [1000, null, '7다']], grade: '원문확인', ev: 'C12, C16' },
  { f: '휴게음식점·제과점', seg: [[0, 300, '3나'], [300, null, '4아']], grade: '원문확인', ev: 'C12, C13' },
  { f: '공연장', seg: [[0, 500, '4가'], [500, null, '5가']], grade: '원문확인', ev: 'C13, C14' },
  { f: '종교집회장', seg: [[0, 500, '4나'], [500, null, '6가']], grade: '원문확인', ev: 'C13, C14' },
  { f: '학원·교습소', seg: [[0, 500, '4카'], [500, null, '10라']], grade: '원문확인', ev: 'C13, C14' },
  { f: '테니스장·볼링장 등', seg: [[0, 500, '4파'], [500, null, '13가']], grade: '원문확인', ev: 'C13, C14' },
  { f: '다중생활시설', seg: [[0, 500, '4거'], [500, null, '15다']], grade: '원문확인', ev: 'C13, C14' },
  { f: '단란주점', seg: [[0, 150, '4더'], [150, null, '16가']], grade: '원문확인', ev: 'C13, C14' },
  { f: '제조업소·수리점', seg: [[0, 500, '4너'], [500, null, '17']], grade: '원문확인', ev: 'C13, C15' },
  { f: '동물병원', seg: [[0, 300, '3카'], [300, null, '4차']], grade: '원문확인', ev: 'C12, C13' },
  { f: '공공업무시설', seg: [[0, 1000, '3바'], [1000, null, '14가']], grade: '원문확인', ev: 'C12, C14' },
  { f: '전기자동차 충전소', seg: [[0, 1000, '3차'], [1000, null, '20자']], grade: '원문확인', ev: 'C12, C14' },
  { f: '통신용 시설', seg: [[0, 1000, '3아'], [1000, null, '24라']], grade: '원문확인', ev: 'C12, C14' },
  { f: '주문배송시설', seg: [[0, 500, '4머'], [500, null, '18라?']], grade: '추정', ev: 'C13, C40' },
  { f: '공유보관시설', seg: [[0, 1000, '4버'], [1000, null, '18가?']], grade: '추정', ev: 'C13, C40' },
];
const findMok = (code) => allMok.find((m) => m.ho + m.sym === code);
for (const L of LADDER) for (const [, , c] of L.seg) {
  const code = c.replace('?', '');
  if (/^\d+$/.test(code)) check(`사다리 ${L.f}: 제${code}호가 있음`, true, HO.some((h) => h.no === code));
  else check(`사다리 ${L.f}: ${code} 가 별표 1 에 있음`, true, !!findMok(code));
}
const nLadder = LADDER.length;
const nLadderSure = LADDER.filter((l) => l.grade === '원문확인').length;
const nLadder3 = LADDER.filter((l) => l.seg.length === 3).length;
const ladderMok = new Set(LADDER.flatMap((l) => l.seg.map((s) => s[2].replace('?', ''))));
const nLadderMok = ladderMok.size;
const nGeunsaengMok = allMok.filter((m) => (m.ho === '3' || m.ho === '4') && !m.del).length;
const nGeunsaengThr = allMok.filter((m) => (m.ho === '3' || m.ho === '4') && /㎡/.test(m.crit)).length;
check('근린생활시설 목 개수', 31, nGeunsaengMok);

// ---------- 3. 비고 1 예: 공용부분 비례 배분이 분류를 바꾼다 ----------
const area = (pts) => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ROOMS = [
  { id: 'R1', name: '휴게음식점', tag: '거실', use: '휴게음식점·제과점', pts: rect(0, 0, 15, 18) },
  { id: 'R2', name: '사무소', tag: '거실', use: '사무소·금융업소', pts: rect(15, 6, 30, 18) },
  { id: 'C', name: '복도', tag: '복도', use: null, pts: [[15, 0], [30, 0], [30, 1], [24, 1], [24, 6], [15, 6]] },
  { id: 'WC', name: '화장실', tag: '비거실', use: null, common: true, pts: rect(24, 1, 26, 6) },
  { id: 'S', name: '계단실', tag: '계단실', use: null, pts: rect(26, 1, 30, 6) },
];
for (const r of ROOMS) r.a = r2(area(r.pts));
check('예: 바닥 전체 30 × 18', 540, r2(ROOMS.reduce((a, r) => a + r.a, 0)));
const own = ROOMS.filter((r) => r.use);
const common = ROOMS.filter((r) => !r.use);
const aCommon = r2(common.reduce((a, r) => a + r.a, 0));
const aOwn = r2(own.reduce((a, r) => a + r.a, 0));
check('예: 공용부분(복도·화장실·계단실)', 90, aCommon);
// 배분 기준 둘(원문은 '비례 배분'만 적는다): (p) 실사용면적 비율, (e) 용도 수로 균등
for (const r of own) {
  r.byP = r2(r.a + (aCommon * r.a) / aOwn);
  r.byE = r2(r.a + aCommon / own.length);
}
const R1 = own[0], R2 = own[1];
check('예: 휴게음식점 배분 전', 270, R1.a);
check('예: 휴게음식점 실사용 비율 배분 후', 324, R1.byP);
check('예: 휴게음식점 균등 배분 후', 315, R1.byE);
check('예: 사무소 실사용 비율 배분 후', 216, R2.byP);
const cls = (f, a) => { const L = LADDER.find((l) => l.f === f); return L.seg.find((s) => a >= s[0] && (s[1] === null || a < s[1]))[2]; };
check('예: 배분 전 휴게음식점 = 3나', '3나', cls(R1.use, R1.a));
check('예: 배분 후 휴게음식점 = 4아(두 기준 모두)', '4아,4아', [cls(R1.use, R1.byP), cls(R1.use, R1.byE)].join(','));
check('예: 사무소 = 4하(배분 전·후)', '4하,4하', [cls(R2.use, R2.a), cls(R2.use, R2.byP)].join(','));

// ---------- 도형 도우미 ----------
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role) => ({ kind: 'polyline', points, role });
const txt = (at, text, o = {}) => ({ kind: 'text', at, text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const arrow = (points, role, text, textAt) => ({ kind: 'arrow', points, role, ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
const dim = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, ...(text !== undefined ? { text } : {}) });
const box = (x, y, w, h, label, role = 'mass') => poly(rect(x, y, x + w, y + h), role, label, [r2(x + w / 2), r2(y + h / 2)]);
const GRP_ROLE = { 주거: 'cut', 근생: 'zone', 일반: 'mass' };

// ---------- 그림 1: 30 호와 목 개수 ----------
const F1 = [];
const U = 0.42; // 목 한 칸 너비
HO.forEach((h, i) => {
  const y = 29.4 - i;
  F1.push(txt([6.6, y + 0.12], `${h.no}. ${h.name}`, { anchor: 'end' }));
  if (!h.mok.length) F1.push(poly(rect(7.0, y - 0.32, 7.0 + U * 0.9, y + 0.32), 'ghost'));
  h.mok.forEach((m, k) => {
    const x = 7.0 + k * U;
    F1.push(poly(rect(x, y - 0.32, x + U * 0.9, y + 0.32), m[4] ? 'ghost' : GRP_ROLE[h.grp]));
  });
  F1.push(txt([7.0 + Math.max(1, h.mok.length) * U + 0.25, y + 0.12], h.mok.length ? String(h.mok.length) : '목 없음', { anchor: 'start' }));
});
F1.push(poly(rect(7.0, -1.2, 7.4, -0.6), 'cut'), txt([7.6, -1.0], '주거', { anchor: 'start' }),
  poly(rect(9.4, -1.2, 9.8, -0.6), 'zone'), txt([10.0, -1.0], '근린생활', { anchor: 'start' }),
  poly(rect(12.6, -1.2, 13.0, -0.6), 'mass'), txt([13.2, -1.0], '그 밖', { anchor: 'start' }),
  poly(rect(15.2, -1.2, 15.6, -0.6), 'ghost'), txt([15.8, -1.0], '삭제·목 없음', { anchor: 'start' }));
const F1s = F1.map((s) => shiftY(s, 1.8));
function shiftY(s, dy, dx = 0) {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  for (const k of ['at', 'labelAt', 'textAt']) if (o[k]) o[k] = m(o[k]);
  if (o.points) o.points = o.points.map(m);
  return o;
}

// ---------- 그림 2: 호 / 목 / 세목 — 세목의 두 종류 ----------
function tree(hoLabel, mokLabels, focus, subItems, subRole) {
  const S = [box(4.0, 8.6, 6.0, 1.1, hoLabel, 'mass')];
  const n = mokLabels.length;
  const w = 13.6 / n;
  mokLabels.forEach((l, i) => {
    const x = 0.2 + i * w;
    S.push(box(x, 5.6, w - 0.3, 1.1, l, i === focus ? 'zone' : 'mass'));
    S.push(arrow([[7.0, 8.6], [x + (w - 0.3) / 2, 6.7]], 'note'));
  });
  const fx = 0.2 + focus * w + (w - 0.3) / 2;
  subItems.forEach((s, i) => {
    const sw = 13.6 / subItems.length;
    const x = 0.2 + i * sw;
    S.push(box(x, 1.8, sw - 0.3, 1.4, s, subRole[i]));
    S.push(arrow([[fx, 5.6], [x + (sw - 0.3) / 2, 3.2]], subRole[i] === 'zone' ? 'accent' : 'note'));
  });
  S.push(txt([-0.2, 9.1], '호', { anchor: 'end' }), txt([-0.2, 6.1], '목', { anchor: 'end' }), txt([-0.2, 2.4], '세목', { anchor: 'end' }));
  return S.map((s) => shiftY(s, 0, 1.6));
}
const F2a = tree('2 공동주택', ['가 아파트', '나 연립', '다 다세대', '라 기숙사'], 3, ['1) 일반기숙사', '2) 임대형기숙사'], ['zone', 'zone']);
const F2b = tree('1 단독주택', ['가 단독', '나 다중', '다 다가구', '라 공관'], 2, ['1) 3개 층', '2) 660㎡', '3) 19세대'], ['ghost', 'ghost', 'ghost']);

// ---------- 그림 3: 규모 사다리 ----------
const XS = 0.012; // 1 ㎡ = 0.012 단위, 1200㎡ 에서 자른다
const X0 = 6.4;
const F3 = [];
LADDER.forEach((L, i) => {
  const y = 16.4 - i;
  F3.push(txt([X0 - 0.3, y + 0.1], L.f, { anchor: 'end' }));
  L.seg.forEach(([a, b, c], k) => {
    const xa = X0 + a * XS, xb = X0 + Math.min(b === null ? 1200 : b, 1200) * XS;
    const role = L.grade === '추정' && k === L.seg.length - 1 ? 'ghost' : k % 2 === 0 ? 'mass' : 'zone';
    F3.push(poly(rect(xa, y - 0.36, xb, y + 0.36), role));
    const short = xb - xa < 0.9;
    F3.push(txt([short ? xa + 0.05 : r2((xa + xb) / 2), y + 0.1], c, { anchor: short ? 'start' : 'middle', ...(short ? {} : {}) }));
  });
});
for (const t of [30, 150, 300, 500, 1000]) {
  F3.push(pl([[X0 + t * XS, 0.6], [X0 + t * XS, 16.9]], 'grid'));
  F3.push(txt([X0 + t * XS, 0.0], `${t}`));
}
F3.push(txt([X0 + 1200 * XS, 0.0], '㎡', { anchor: 'start' }));
// 30 칸의 글자가 좁으므로 사무소 줄의 3자 글자는 막대 왼쪽 위에
const F3s = F3.map((s) => shiftY(s, 0.6));

// ---------- 그림 4: 비고 1 의 예 (평면 + 막대) ----------
const LAB = { R1: [7.5, 9.8], R2: [22.5, 12.8], C: [19.5, 3.8], WC: [25, 4.4], S: [28, 4.4] };
const F4a = [];
for (const r of ROOMS) F4a.push(poly(r.pts, r.use ? 'zone' : 'space', r.id === 'WC' ? 'WC' : r.name, LAB[r.id]));
F4a.push(poly(rect(0, 0, 30, 18), 'cut'));
F4a.push(txt([7.5, 7.8], `${R1.a}㎡`), txt([22.5, 10.8], `${R2.a}㎡`), txt([19.5, 2.0], '60㎡'), txt([25, 2.6], '10'), txt([28, 2.6], '20㎡'));
F4a.push(dim([0, 0], [30, 0], -1.4), dim([30, 0], [30, 18], 1.4));
const F4as = F4a.map((s) => shiftY(s, 2.2, 0.6));
const BX = 0.075; // 1㎡ = 0.075
const BL = 1.0;
const F4b = [];
[[R1, 13.0, '휴게음식점'], [R2, 4.0, '사무소']].forEach(([r, y, n]) => {
  F4b.push(txt([BL, y + 5.6], n, { anchor: 'start' }));
  F4b.push(txt([BL, y + 3.9], '배분 전', { anchor: 'start' }));
  F4b.push(poly(rect(BL, y + 2.0, BL + r.a * BX, y + 3.4), 'mass'));
  F4b.push(txt([BL + r.a * BX + 0.4, y + 2.5], `${r.a}`, { anchor: 'start' }));
  F4b.push(txt([BL, y + 1.0], '배분 후', { anchor: 'start' }));
  F4b.push(poly(rect(BL, y - 0.9, BL + r.a * BX, y + 0.5), 'mass'));
  F4b.push(poly(rect(BL + r.a * BX, y - 0.9, BL + r.byP * BX, y + 0.5), 'zone'));
  F4b.push(txt([BL + r.byP * BX + 0.4, y - 0.4], `${r.byP}`, { anchor: 'start' }));
});
F4b.push(pl([[BL + 300 * BX, 11.6], [BL + 300 * BX, 19.6]], 'accent'), txt([BL + 300 * BX, 20.2], '300㎡'));
F4b.push(pl([[BL + 30 * BX, 2.4], [BL + 30 * BX, 8.2]], 'accent'), txt([BL + 30 * BX + 0.3, 1.8], '30㎡', { anchor: 'start' }));
F4b.push(txt([33.5, 16.5], '3나', { anchor: 'end' }), txt([33.5, 12.6], '4아', { anchor: 'end', role: 'accent' }),
  txt([33.5, 7.5], '4하', { anchor: 'end' }), txt([33.5, 3.6], '4하', { anchor: 'end' }));

// ---------- 그림 5: DSL 층위 제안 ----------
const F5 = [
  txt([3.6, 13.2], '입력(원본)'), txt([11.6, 13.2], '계산'), txt([19.4, 13.2], '계산값(파생)'),
  box(0.4, 10.2, 6.4, 1.6, '실: 피난 역할 표지 #52', 'mass'),
  box(0.4, 7.6, 6.4, 1.6, '실·단위: 기능 열쇠', 'zone'),
  box(0.4, 5.0, 6.4, 1.6, '건물: 층수·세대·관람석', 'mass'),
  box(0.4, 2.4, 6.4, 1.6, '실: 면적 (DCEL)', 'mass'),
  box(8.6, 8.4, 6.0, 1.6, '비고 1 배분', 'space'),
  box(8.6, 5.0, 6.0, 1.6, '용도별 면적 합계', 'space'),
  box(16.4, 8.4, 6.0, 1.6, '호 / 목 / 세목', 'zone'),
  box(16.4, 5.0, 6.0, 1.6, '건물 용도 목록', 'zone'),
  box(16.4, 1.6, 6.0, 1.6, '법규 규칙 입력', 'mass'),
  arrow([[6.8, 11.0], [8.6, 9.6]], 'note'), arrow([[6.8, 8.4], [8.6, 9.0]], 'accent'), arrow([[6.8, 3.2], [8.6, 8.6]], 'note'),
  arrow([[11.6, 8.4], [11.6, 6.6]], 'note'), arrow([[14.6, 5.8], [16.4, 9.0]], 'accent'), arrow([[6.8, 5.8], [16.4, 8.8]], 'note'),
  arrow([[19.4, 8.4], [19.4, 6.6]], 'note'), arrow([[19.4, 5.0], [19.4, 3.2]], 'note'),
  txt([19.4, 0.6], '계단 등급 #74 · 문 #42 · 관람실'),
];

// ---------- 그림 6: 유형 카드 자리 (INDEX.md) ----------
// 1차 묶음(제안): 주거 두 호, 근린생활 두 호, 업무시설. 이유는 본문 6절.
const FIRST = ['1', '2', '3', '4', '14'];
const slotsOf = (h) => (!h.mok.length ? 1 : h.mok.filter((m) => !m[4]).reduce((a, m) => a + (m[3] && subKinds({ sub: m[3] }).includes('하위') ? m[3].items.length : 1), 0));
check('자리 수 합(그림 6)', nLive + noMok.length + 2, HO.reduce((a, h) => a + slotsOf(h), 0));
const F6 = [];
HO.forEach((h, i) => {
  const c = i % 6, r = Math.floor(i / 6);
  const x = 0.3 + c * 3.6, y = 13.2 - r * 2.7;
  const role = !h.mok.length ? 'ghost' : FIRST.includes(h.no) ? 'zone' : 'mass';
  F6.push(poly(rect(x, y - 2.3, x + 3.3, y), role));
  F6.push(txt([x + 1.65, y - 0.75], h.no, { size: 'm' }));
  F6.push(txt([x + 1.65, y - 1.65], `${slotsOf(h)}자리`));
});
F6.push(poly(rect(0.3, -0.5, 0.9, 0.1), 'zone'), txt([1.1, -0.3], '1차 묶음(제안)', { anchor: 'start' }),
  poly(rect(6.6, -0.5, 7.2, 0.1), 'mass'), txt([7.4, -0.3], '자리만', { anchor: 'start' }),
  poly(rect(11.4, -0.5, 12.0, 0.1), 'ghost'), txt([12.2, -0.3], '목 없음(호 = 한 자리)', { anchor: 'start' }));
const F6s = F6.map((s) => shiftY(s, 1.0));

// ---------- 그림 7: 개정 연표 ----------
const T = (y, m, d) => (y - 2024) * 12 + (m - 1) + (d - 1) / 30; // 2024. 1. 1. 부터 달 수
const TX = (t) => r2(1.0 + t * 0.62);
const EVENTS = [
  { t: T(2024, 2, 13), l: '별표 1 개정 2024. 2. 13.', s: '4호 머목까지, 8호 다섯 목', role: 'mass', up: true, y: 9.4 },
  { t: T(2025, 8, 26), l: '별표 1 개정 2025. 8. 26.', s: '4호 버 공유보관, 8호 마 버티포트', role: 'mass', up: false, y: 2.2 },
  { t: T(2025, 10, 1), l: '별표 1 개정 2025. 10. 1.', s: '현행 별표 1 (30호 143목)', role: 'zone', up: true, y: 6.8 },
  { t: T(2026, 10, 6), l: '제36746호 2026. 10. 6.', s: '제46·61조, 별표 1 손대지 않음', role: 'ghost', up: false, y: -0.4 },
  { t: T(2026, 11, 12), l: '제36817호 2026. 11. 12. 시행', s: '제61조, 별표 1 손대지 않음', role: 'ghost', up: true, y: 9.4 },
];
const F7 = [pl([[TX(0), 5], [TX(36), 5]], 'axis')];
for (const yr of [2024, 2025, 2026, 2027]) { F7.push(pl([[TX(T(yr, 1, 1)), 4.7], [TX(T(yr, 1, 1)), 5.3]], 'note'), txt([TX(T(yr, 1, 1)), 4.0], String(yr))); }
EVENTS.forEach((e) => {
  const x = TX(e.t);
  const y = e.y;
  F7.push({ kind: 'circle', at: [x, 5], r: 0.28, role: e.role === 'ghost' ? 'accent' : 'accent' });
  F7.push(pl([[x, e.up ? 5.3 : 4.7], [x, e.up ? y - 0.3 : y + 1.3]], 'note'));
  F7.push(txt([x, y + 0.9], e.l, { anchor: x > 18 ? 'end' : 'start' }), txt([x, y + 0.1], e.s, { anchor: x > 18 ? 'end' : 'start' }));
});
const F7s = F7.map((s) => shiftY(s, 1.2));

const figures = [
  { id: 'F1', view: 'diagram', wide: true, width: 19.5, height: 33, caption: `그림 1. 건축법 시행령 별표 1(개정 2025. 10. 1.)의 호 ${nHo}개와 호마다의 목. 칸 하나가 목 하나다. 주거(제1·2호), 근린생활시설(제3·4호), 그 밖의 시설을 색으로 나눴고, 옅은 칸은 삭제된 목(제16호 라목, 제23호 라목)이거나 목이 없는 호다(${noMok.join('·')}호). 목은 모두 ${nMok}개, 살아 있는 목은 ${nLive}개다 [C2, C3, C4, C5]. 원문 표를 옮긴 것이 아니라 호별 목 개수에서 그린 도식이다.`, shapes: F1s },
  { id: 'F2', view: 'diagram', caption: '그림 2. 호 / 목 / 세목 세 층과 세목의 두 종류. (a) 제2호 라목 기숙사의 세목 1)·2)는 하위 유형의 이름이다(진한 화살표). (b) 제1호 다목 다가구주택의 세목 1)~3)은 요건(3개 층 이하, 660㎡ 이하, 19세대 이하)이다(옅은 칸). 세목이 붙은 목 여섯 중 하위 유형인 것은 제2호 라목과 제14호 나목 2) 오피스텔뿐이다 [C6, C7, C8, C10].', panels: [
    { title: '세목 = 하위 유형', width: 16, height: 10.4, shapes: F2a },
    { title: '세목 = 요건', width: 16, height: 10.4, shapes: F2b },
  ] },
  { id: 'F3', view: 'diagram', wide: true, width: 21.2, height: 17.8, caption: `그림 3. 규모 사다리: 같은 기능이 "같은 건축물에 해당 용도로 쓰는 바닥면적의 합계"에 따라 호를 옮긴다. 가로축은 그 면적(1,200㎡ 에서 자름), 칸 글자는 호·목이다. 사다리 ${nLadder}줄 중 ${nLadderSure}줄은 위 칸 목의 "…근린생활시설에 해당하지 아니하는 것" 단서로 원문에서 이어지고, 맨 아래 두 줄(옅은 칸, 물음표)은 우리 추정이다. 사무소는 세 칸(30㎡·500㎡)을 지난다 [C12~C16, C40].`, shapes: F3s },
  { id: 'F4', view: 'plan', caption: `그림 4. 비고 1 의 계산을 가상 평면에 해 본 예(설명용, 실제 건물 아님). (a) 30 × 18 m 한 층에 휴게음식점 ${R1.a}㎡, 사무소 ${R2.a}㎡, 공용부분(복도 60, 화장실 10, 계단실 20) ${aCommon}㎡. (b) 공용부분을 실사용면적 비율로 나눠 더하면 휴게음식점은 ${R1.byP}㎡ 가 되어 300㎡ 선을 넘고 제1종 나목에서 제2종 아목으로 바뀐다. 용도 수로 똑같이 나눠도 ${R1.byE}㎡ 로 같은 결과다. 사무소는 ${R2.a} → ${R2.byP}㎡ 로 제2종 하목 그대로다 [C19, C20, C38].`, panels: [
    { title: '평면: 실 표지와 기능', width: 33, height: 22.4, shapes: F4as },
    { title: '해당 용도 바닥면적', width: 34, height: 21, shapes: F4b },
  ] },
  { id: 'F5', view: 'diagram', wide: true, width: 22.8, height: 13.8, caption: '그림 5. 제안: 용도를 DSL 에 싣는 층위. 사람이 넣는 것(왼쪽)은 실의 피난 역할 표지(#52), 실이나 단위의 기능 열쇠, 건물 칸(층수·세대수·관람석 면적)이고, 별표 1 의 호/목/세목과 건물 용도 목록은 계산값(오른쪽)이다. 계산값은 계단실 등급(#74), 문 열림(#42), 관람실 같은 법규 규칙의 입력이 된다. 결정이 아니라 결정 요청 (가)의 추천안이다 [C19, C30, C31, C33].', shapes: F5 },
  { id: 'F6', view: 'diagram', width: 22.2, height: 15.4, caption: `그림 6. research/types/INDEX.md 의 유형 카드 자리. 칸 하나가 호 하나이고 숫자는 그 호의 자리 수(살아 있는 목, 하위 유형 세목은 따로 셈)다. 진한 칸은 먼저 카드를 만들자는 1차 묶음 제안(제1·2·3·4·14호)이고, 옅은 칸은 목이 없어 호 자체가 한 자리인 곳이다 [C3, C4, C35].`, shapes: F6s },
  { id: 'F7', view: 'diagram', wide: true, width: 24, height: 12.4, caption: '그림 7. 이번에 확인한 별표 1 판과 시행령 개정. 2024. 2. 13. 판에는 없던 공유보관시설(제4호 버목)과 버티포트(제8호 마목)가 2025. 8. 26. 판에는 있다. 현행 별표 1 은 2025. 10. 1. 개정판이고, 그 뒤 시행령 개정 둘(제36746호, 제36817호)은 별표 1 을 건드리지 않았다 [C1, C24, C25, C26, C27].', shapes: F7s },
];

// ---------- 표 ----------
const mokText = (h) => !h.mok.length ? `(목 없음) ${h.note || ''}`.trim() : h.mok.map((m) => {
  if (m[4]) return `${m[0]}. 삭제(${m[4]})`;
  let s = `${m[0]}. ${m[1]}`;
  if (m[2]) s += `(${m[2]})`;
  if (m[3]) s += ` [${m[3].items.map((it, i) => `${i + 1}) ${it}`).join(', ')}${m[3].kind === '요건' && !m[3].kinds ? ' — 요건' : ''}]`;
  return s;
}).join(' · ');
const TABLE1 = { caption: `표 1. 건축법 시행령 별표 1 용도별 건축물의 종류(개정 2025. 10. 1.)의 호와 목. 이름은 원문 이름을 줄였고, 괄호는 면적·규모 기준을 줄인 것이다. 세목은 [ ] 안에 적었고 "요건"이라고 쓴 것은 하위 유형이 아니라 조건이다. 원문 전문이 아니라 구조를 정리한 표다 [C1~C11].`, head: ['호', '세부 용도(목)', '목'], rows: HO.map((h) => [`${h.no}. ${h.name}`, (h.note && h.mok.length ? `(호 단서: ${h.note}) ` : '') + mokText(h), String(h.mok.length)]) };
const TABLE2 = { caption: `표 2. 규모 사다리 ${nLadder}줄. "작을 때 → 클 때"는 같은 기능이 면적 기준을 넘으면 옮겨 가는 호·목이다.`, head: ['기능', '호·목 (면적 구간)', '등급', '근거'], rows: LADDER.map((L) => [L.f, L.seg.map(([a, b, c]) => `${c} (${b === null ? `${a}㎡ 이상` : a === 0 ? `${b}㎡ 미만` : `${a}~${b}㎡`})`).join(' → '), L.grade, L.ev]) };
const TABLE3 = { caption: '표 3. #52 실 용도 표지와 별표 1 의 만나는 곳. 표지는 바꾸지 않고, 비고 1 의 공용부분을 가리는 데 쓴다(제안).', head: ['#52 표지', '별표 1 에서의 몫', '기능 열쇠', 'DSL 제안'], rows: [
  ['거실', '해당 용도의 실사용면적', '있음(필수)', '실의 기능 열쇠가 면적을 받는다'],
  ['비거실', '실사용면적 또는 공용부분(화장실 등)', '있으면 실사용, 없으면 공용', '기능 열쇠 유무로 가른다'],
  ['복도', '공용부분(비례 배분)', '없음', '배분 대상'],
  ['계단실', '공용부분(비례 배분)', '없음', '배분 대상, 등급은 #74'],
  ['부속실', '공용부분(비례 배분, 추정)', '없음', '배분 대상'],
  ['(보류) 관람실·집회실', '제5·6호 등 건물 용도가 정해진 뒤 거실의 하위', '건물 용도 계산 뒤', '#52 보류 값, 이 카드 뒤 다시'],
] };
const TABLE4 = { caption: '표 4. 별표 1 을 계산하려면 DSL 이 가져야 할 것. "원본"은 사람이 넣는 칸, "파생"은 계산값이다(제안, 결정 아님).', head: ['칸', '붙는 곳', '원본/파생', '쓰는 곳'], rows: [
  ['기능 열쇠(예: 사무소·금융업소)', '실 또는 단위(구분 건축물)', '원본', '비고 1 면적 합계, 규모 사다리'],
  ['피난 역할 표지(#52)', '실', '원본', '공용부분 판정, 문·계단 규칙'],
  ['층수, 세대수, 동', '건물', '원본(층수는 레벨에서 파생 가능)', '제1·2호 주택 판정(5개 층, 660㎡, 19세대)'],
  ['관람석 바닥면적', '실(관람석)', '파생(실 면적)', '제5호 다목 ↔ 제13호 나·다목'],
  ['해당 용도 바닥면적 합계', '건물 × 기능 열쇠', '파생', '제3·4호 기준선'],
  ['호 / 목 / 세목', '건물(또는 단위)마다 목록', '파생, 덮어쓰기 가능', '유형 카드 분류 칸, 법규 규칙'],
  ['단위 나눔(비고 2)', '단위(구분 건축물)', '원본', '나뉜 단위로 세기, 예외 셋'],
] };

// ---------- data.json ----------
const article = load(join(DIR, 'article.json'));
const vars = {
  '{{nHo}}': nHo, '{{nHoMain}}': nHoMain, '{{nMok}}': nMok, '{{nDel}}': nDel, '{{nLive}}': nLive, '{{noMok}}': noMok.join('·'), '{{nSub}}': withSub.length,
  '{{nLadder}}': nLadder, '{{nLadderSure}}': nLadderSure, '{{nLadder3}}': nLadder3, '{{nLadderMok}}': nLadderMok, '{{nGeun}}': nGeunsaengMok, '{{nGeunThr}}': nGeunsaengThr,
  '{{R1a}}': R1.a, '{{R1p}}': R1.byP, '{{R1e}}': R1.byE, '{{R2a}}': R2.a, '{{R2p}}': R2.byP, '{{aCommon}}': aCommon, '{{nChecks}}': 0, '{{nCrit}}': nCrit, '{{nSlots}}': nLive + noMok.length + 2,
};
vars['{{nChecks}}'] = checks.length;
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{(?!TABLE)/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
const TABLES = { '{{TABLE1}}': TABLE1, '{{TABLE2}}': TABLE2, '{{TABLE3}}': TABLE3, '{{TABLE4}}': TABLE4 };
for (const sec of data.sections) sec.body = sec.body.map((b) => (TABLES[b] ? { table: TABLES[b] } : b));
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');

// ---------- research/types/INDEX.md ----------
const ROMAN = Object.fromEntries(SYM.map((s, i) => [s, String.fromCharCode(97 + i)]));
const hoCode = (no) => (no.includes('의') ? no.replace('의', '-').padStart(4, '0') : no.padStart(2, '0'));
const ladderOf = (code) => LADDER.filter((l) => l.seg.some((s) => s[2].replace('?', '') === code)).map((l) => l.f).join(', ');
const rows = [];
for (const h of HO) {
  const first = FIRST.includes(h.no) ? '1차' : '';
  if (!h.mok.length) { rows.push([hoCode(h.no), h.no, '-', '-', h.name, ladderOf(h.no), first]); continue; }
  for (const m of h.mok) {
    if (m[4]) continue;
    const code = hoCode(h.no) + ROMAN[m[0]];
    const sub = m[3];
    const kinds = sub ? subKinds({ sub }) : [];
    if (sub && kinds.includes('하위')) sub.items.forEach((it, i) => rows.push([code + (i + 1), h.no, m[0], `${i + 1})`, `${m[1]} > ${it}`, ladderOf(h.no + m[0]), first]));
    else rows.push([code, h.no, m[0], '-', m[1] + (m[2] ? ` (${m[2]})` : ''), ladderOf(h.no + m[0]), first]);
  }
}
const nRows = rows.length;
const CARDS = { '02a': 'TY-02a-계단실형판.md' }; // 만든 유형 카드
check('INDEX 자리 수 = 살아 있는 목 + 목 없는 호 + 하위 세목 늘림', nLive + noMok.length + 2, nRows);
const today = data.date;
const md = `---
id: TY-INDEX
version: 0.1.0
status: draft
owner: research
updated: ${today}
---

# 유형 카드 자리: 건축법 시행령 별표 1 기준 (초안)

이 표는 기능 유형의 뼈대다. 건축법 시행령 [별표 1] 용도별 건축물의 종류(개정 2025. 10. 1., 국가법령정보센터, 시행령 현행 판 대통령령 제36817호 2026. 11. 12. 시행)의
호·목·세목 하나마다 유형 카드를 만들 자리를 하나 둔다. 근거와 계산은 보고서 \`research/reports/2026-12-18-use-classification/\`(R-2026-12-18-use-classification, #7)에 있고,
이 파일은 그 보고서의 \`gen.mjs\` 가 만든다(손으로 고치지 않는다).

- 분류 칸은 **호 / 목 / 세목** 이다(D-073 A, 12-15 회의). 세목 칸은 세목이 **하위 유형**일 때만 채운다: 제2호 라목 기숙사(1) 일반기숙사, 2) 임대형기숙사)와 제14호 나목 일반업무시설(2) 오피스텔). 제14호 나목은 2)가 하위 유형이라 1)(금융업소·사무소 등, 원문상 요건)도 남은 갈래로 자리를 하나 둔다. 나머지 세목 네 묶음은 요건이라 칸을 비운다(보고서 C6, 결정 요청 #7-나).
- **용도코드**는 제안이다(결정 요청 #7-나): 호 두 자리 + 목 로마자(가=a, 나=b, …) + 하위 세목 숫자. 예: 제2호 라목 1) 일반기숙사 = \`02d1\`, 제23호의2 = \`23-2\`. 카드 파일은 \`TY-<용도코드>-<형식>.md\` (예: \`TY-02a-판상형.md\`).
- **같은 기능** 열은 규모 사다리(보고서 표 2)다. 같은 기능이 면적 기준을 넘으면 다른 호·목으로 옮겨 간다. 이런 목들은 형식 유형이 같으면 카드 하나가 여러 자리를 가리키게 하자는 것이 결정 요청 #7-다의 추천이다.
- **우선**: 1차 묶음(제1·2·3·4·14호)은 제안이고 결정이 아니다. 삭제된 목(제16호 라목, 제23호 라목)은 자리를 두지 않는다.
- 카드 상태: 만든 카드 1개(초안). 카드를 만들면 "카드" 칸에 파일 이름을 적는다.

자리 ${nRows}개 (살아 있는 목 ${nLive}, 목 없는 호 ${noMok.length}, 하위 세목으로 늘어난 자리 2).

| 용도코드 | 호 | 목 | 세목 | 이름 | 같은 기능(규모 사다리) | 우선 | 카드 |
|---|---|---|---|---|---|---|---|
${rows.map((r) => `| ${r.join(' | ')} | ${CARDS[r[0]] || '-'} |`).join('\n')}

## 열린 질문
- 단위(구분 건축물)마다 다른 용도를 가진 복합 건물에서 카드는 건물 단위인가 단위 단위인가 (결정 요청 #7-가).
- 형식 유형 축(판상형, 탑상형, 중정형, 편복도형, 중복도형 등)은 이 표와 별도 축이다. 형식 유형 목록 카드가 따로 필요하다.
`;
writeFileSync(join(ROOT, 'research', 'types', 'INDEX.md'), md);
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ checks, counts: { ho: nHo, mok: nMok, live: nLive, deleted: nDel, noMok, withSub: withSub.length, ladder: nLadder, ladderSure: nLadderSure, indexRows: nRows }, example: ROOMS.map(({ id, name, tag, use, a, byP, byE }) => ({ id, name, tag, use, a, byP, byE })) }, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
console.log(`검사 ${checks.length}개, INDEX 자리 ${nRows}`);
