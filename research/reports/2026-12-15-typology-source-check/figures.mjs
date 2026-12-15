#!/usr/bin/env node
// #67 K3 원전 확인: #56 의 추정 15개를 이번 실행에서 연 자료로 다시 매기고, 표 1 판정이 바뀌는지 본다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 그림은 모두 diagram 이고 좌표 단위는 임의(m 로 취급), y 위쪽 +.
// 사용법: node research/reports/2026-12-15-typology-source-check/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-15-typology-source-check
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;

const checks = [];
function check(name, expected, got) {
  const pass = String(expected) === String(got);
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 도형 도우미 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role) => ({ kind: 'polyline', points, role });
const txt = (at, text, o = {}) => ({ kind: 'text', at, text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const dim = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, ...(text !== undefined ? { text } : {}) });
const arrow = (points, role, text, textAt) => ({ kind: 'arrow', points, role, ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
const box = (x, y, w, h, label, role = 'mass') => poly(rect(x, y, x + w, y + h), role, label, [r2(x + w / 2), r2(y + h / 2)]);
const shift = (s, dx, dy) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  for (const k of ['at', 'labelAt', 'textAt']) if (o[k]) o[k] = m(o[k]);
  if (o.points) o.points = o.points.map(m);
  return o;
};
const ROLE = { 원문확인: 'zone', '2차자료': 'mass', 추정: 'ghost' };

// ---------- 1. #56 원본 주장표에서 추정 15개를 읽는다 ----------
const src56 = load(join(DIR, '..', '2026-12-13-lineage-map-typology', 'data.json'));
const est56 = src56.claims.filter((c) => c.grade === '추정').map((c) => c.id);
check('#56 추정 주장 수', 15, est56.length);
const sec56 = src56.claims.filter((c) => c.grade === '2차자료').map((c) => c.id);
check('#56 2차자료 주장 수', 2, sec56.length);

// ---------- 2. 등급 변경표 (이 보고서의 근거 C 번호로 연결) ----------
// who: 표 1 의 행, ev: 이 보고서 주장 ID, change: 문장 수정 여부
const CHANGES = [
  { id: 'C19', who: '카트르메르', short: '유형 ≠ 모델', after: '2차자료', ev: ['C3', 'C4', 'C5'], change: '유지', note: '영역(英譯) 인용은 Jacoby 2016 에서. 프랑스어 원문은 못 엶' },
  { id: 'C20', who: '아르간', short: '계열 → 공통', after: '2차자료', ev: ['C6', 'C7'], change: '수정', note: "'뿌리 형태'라는 말은 확인 못 함 → '형식 변이들을 공통 구조로 환원'으로 고침" },
  { id: 'C21', who: '아르간', short: '세 범주', after: '추정', ev: ['C32', 'C9'], change: '유지', note: '세 범주를 적은 자료를 못 찾음. 다른 글(1966)의 두 갈래(공간적·기능적 정의)만 2차자료로 확인' },
  { id: 'C22', who: '로시', short: '유형 = 상수', after: '원문확인', ev: ['C10', 'C11'], change: '수정', note: "'논리적 원리' → 원문은 'enunciato logico'(논리적 언명)" },
  { id: 'C23', who: '로시', short: '1차 요소·주거', after: '원문확인', ev: ['C12', 'C13'], change: '수정', note: "'유형학 × 도시 형태학' → 원문은 '건물 유형과 도시의 관계'가 책의 기본 가설" },
  { id: 'C24', who: '모네오', short: '형식 구조 무리', after: '추정', ev: ['C33'], change: '유지', note: 'Oppositions 13 PDF 접속 불가, 사본 페이지는 본문 없음' },
  { id: 'C25', who: '모네오', short: '변형의 출발점', after: '추정', ev: ['C34'], change: '유지', note: '같은 이유' },
  { id: 'C26', who: '클라인', short: '그래픽 평가·동선', after: '2차자료', ev: ['C14', 'C15', 'C16', 'C17'], change: '수정', note: "'같은 면적 조건' → '같은 축척으로 맞춤(깊이·전면 폭 고려)'" },
  { id: 'C27', who: '클라인', short: '설문 + 그림', after: '2차자료', ev: ['C18'], change: '유지', note: '설문은 치수·기능 질문, 예/아니오로 계수 산출' },
  { id: 'C29', who: '마치·스테드먼', short: '평면 = 그래프', after: '2차자료', ev: ['C19', 'C20'], change: '유지', note: '목차(평면 그래프, 직사각 모자이크)까지만. 실 = 꼭짓점이라는 본문은 못 봄' },
  { id: 'C31', who: '마치·스테드먼', short: '직사각 분할 열거', after: '2차자료', ev: ['C21', 'C22', 'C23'], change: '유지', note: '출판 설명문 + 힐리어 1996 의 인용' },
  { id: 'C32', who: '힐리어·핸슨', short: '정당화 그래프 깊이', after: '2차자료', ev: ['C24', 'C25'], change: '수정', note: '1984 원전 대신 힐리어 1996(같은 저자) 원문. 1984 쪽수는 미확인' },
  { id: 'C33', who: '프로그램 다이어그램', short: '버블 다이어그램', after: '2차자료', ev: ['C26', 'C27', 'C28'], change: '수정', note: '인접 행렬이 요구를 네 단계(필수·바람직·중립·바람직하지 않음)로 적는다는 점을 더함' },
  { id: 'C34', who: '모네오', short: 'Oppositions 13', after: '추정', ev: ['C35'], change: '유지', note: '검색 결과의 파일 이름만. 목차·쪽 미확인' },
  { id: 'C35', who: '별표 1', short: '공동주택 넷', after: '원문확인', ev: ['C29', 'C30', 'C31'], change: '수정', note: '넷은 맞음. 라목 기숙사 아래 일반·임대형 두 갈래를 더함(개정 2025. 10. 1.)' },
];
check('변경표가 #56 추정 15개를 모두 덮음', est56.join(','), CHANGES.map((c) => c.id).join(','));
const count = (g) => CHANGES.filter((c) => c.after === g).length;
const nUp1 = count('원문확인'), nUp2 = count('2차자료'), nKeep = count('추정');
check('원문확인 + 2차자료 + 추정 유지 = 15', 15, nUp1 + nUp2 + nKeep);
const nRev = CHANGES.filter((c) => c.change === '수정').length;

// ---------- 3. 표 1 판정 (#56 과 대조) ----------
const ROWS = [
  { who: '카트르메르', unit: '유형(원리) ≠ 모델(사본)', verdict: '못 옮김 (유형 불변식)', claims: ['C19'] },
  { who: '뒤랑', unit: '요소·부분·전체', verdict: '그대로 (#12·#54)', claims: [] },
  { who: '아르간', unit: '사례 계열 → 공통 구조', verdict: '우회 (겹쳐 읽기)', claims: ['C20', 'C21'] },
  { who: '로시', unit: '유형(상수, 논리적 언명), 1차 요소·주거 영역', verdict: '못 옮김 (조직 입력)', claims: ['C22', 'C23'] },
  { who: '모네오', unit: '같은 형식 구조의 무리', verdict: '우회 (유형 파생 기록)', claims: ['C24', 'C25', 'C34'] },
  { who: '클라인', unit: '동선·면적(같은 축척 비교)', verdict: '우회 (동선 기술자)', claims: ['C26', 'C27'] },
  { who: '마치·스테드먼', unit: '인접 그래프, 직사각 분할', verdict: '읽기 그대로 / 쓰기 못 옮김 (그래프 실현)', claims: ['C29', 'C31'] },
  { who: '힐리어·핸슨', unit: '깊이·통합도', verdict: '그대로 (DCEL 통행 그래프)', claims: ['C32'] },
  { who: '프로그램 다이어그램', unit: '실 목록·면적·인접 요구(네 단계)', verdict: '못 옮김 (요구 그래프 입력)', claims: ['C33'] },
  { who: '별표 1', unit: '기능 유형(용도), 하위 갈래', verdict: '그대로 (분류 칸)', claims: ['C35'] },
];
// #56 표 1 의 판정 열과 글자 그대로 같아야 한다(판정이 바뀐 행 = 0)
const t56 = JSON.stringify(src56.sections);
const old = ['못 옮김 (유형 불변식)', '그대로 (#12·#54)', '우회 (겹쳐 읽기)', '못 옮김 (조직 입력: 필지·블록 유형)', '우회 (유형 파생 기록)', '우회 (동선 기술자)', '읽기 그대로 / 쓰기 못 옮김 (그래프 실현)', '그대로 (DCEL 통행 그래프)', '못 옮김 (요구 그래프 입력)', '그대로 (분류 칸)'];
check('#56 표 1 판정 열 10개가 원본에 있음', 10, old.filter((v) => t56.includes(JSON.stringify(v))).length);
const verdictChanged = ROWS.filter((r, i) => r.verdict.split(' (')[0] !== old[i].split(' (')[0]).length;
check('판정이 바뀐 행', 0, verdictChanged);
const unitChanged = ['아르간', '로시', '클라인', '프로그램 다이어그램', '별표 1'];

// 행별 근거 등급 전·후 (원문확인 3단계 점수: 원문 2, 2차 1, 추정 0)
const gradeOf = (id) => (CHANGES.find((c) => c.id === id) || {}).after;
const rowAfter = ROWS.map((r) => {
  const gs = r.claims.map(gradeOf);
  return { who: r.who, n: gs.length, w: gs.filter((g) => g === '원문확인').length, s: gs.filter((g) => g === '2차자료').length, e: gs.filter((g) => g === '추정').length };
});

// ---------- 그림 1: 등급 변경 격자 (전 → 후) ----------
function gridPanel(useAfter) {
  const S = [];
  CHANGES.forEach((c, i) => {
    const y = 15 - i;
    const g = useAfter ? c.after : '추정';
    S.push(txt([1.4, y - 0.62], c.id));
    S.push(poly(rect(2.6, y - 0.9, 7.4, y - 0.1), ROLE[g]));
    S.push(txt([5.0, y - 0.62], c.short));
    if (useAfter && c.change === '수정') S.push(pl([[7.7, y - 0.5], [8.3, y - 0.5]], 'accent'));
  });
  return S;
}
const legend = (x, y) => [
  poly(rect(x, y, x + 0.8, y + 0.6), 'zone'), txt([x + 1.0, y + 0.18], '원문확인', { anchor: 'start' }),
  poly(rect(x + 4.2, y, x + 5.0, y + 0.6), 'mass'), txt([x + 5.2, y + 0.18], '2차자료', { anchor: 'start' }),
];

// ---------- 그림 2: 인물별 등급 막대 (전·후) ----------
const WHO = ['카트르메르', '아르간', '로시', '모네오', '클라인', '마치·스테드먼', '힐리어·핸슨', '프로그램 다이어그램', '별표 1'];
function barsPanel(useAfter) {
  const S = [];
  WHO.forEach((w, i) => {
    const y = 9 - i;
    S.push(txt([5.6, y - 0.6], w, { anchor: 'end' }));
    let x = 6;
    const cs = CHANGES.filter((c) => c.who === w);
    for (const g of ['원문확인', '2차자료', '추정']) {
      const n = cs.filter((c) => (useAfter ? c.after : '추정') === g).length;
      if (n) { S.push(poly(rect(x, y - 0.85, x + n * 1.6, y - 0.15), ROLE[g])); x += n * 1.6; }
    }
    S.push(txt([x + 0.3, y - 0.6], String(cs.length), { anchor: 'start' }));
  });
  return S;
}

// ---------- 그림 3: 표 1 판정 지도 ----------
const F3 = [];
ROWS.forEach((r, i) => {
  const y = 10.5 - i * 1.05;
  const ra = rowAfter[i];
  const role = ra.n === 0 ? 'mass' : ra.e === ra.n ? 'ghost' : ra.w > 0 ? 'zone' : 'mass';
  F3.push(box(0.2, y - 0.85, 5.2, 0.8, r.who, role));
  F3.push(arrow([[5.6, y - 0.45], [7.2, y - 0.45]], 'note'));
  F3.push(box(7.4, y - 0.85, 9.6, 0.8, r.verdict.split(' (')[0], 'mass'));
  if (unitChanged.includes(r.who)) F3.push(pl([[17.3, y - 0.45], [18.1, y - 0.45]], 'accent'));
});
F3.push(txt([2.8, 11.0], '행(근거 등급)'), txt([12.2, 11.0], '판정(바뀌지 않음)'));

// ---------- 그림 4: 클라인 — 같은 면적이 아니라 같은 축척 ----------
// 두 소형 주택 평면(재구성 예): A 깊이 9.0 × 전면 6.0, B 깊이 7.5 × 전면 7.2. 면적 54.0 = 54.0.
const A = { w: 6.0, d: 9.0 }, B = { w: 7.2, d: 7.5 };
check('클라인 예: 두 평면 면적이 같음', r2(A.w * A.d), r2(B.w * B.d));
function plan(x0, p, label) {
  const S = [poly(rect(x0, 0, x0 + p.w, p.d), 'cut')];
  S.push(poly(rect(x0 + 0.15, 0.15, x0 + p.w - 0.15, p.d - 0.15), 'space', label, [r2(x0 + p.w / 2), r2(p.d / 2)]));
  S.push(dim([x0, 0], [x0 + p.w, 0], -0.9));
  S.push(dim([x0 + p.w, 0], [x0 + p.w, p.d], 0.9));
  return S;
}
const F4a = [...plan(0.5, A, 'A'), ...plan(9.5, B, 'B')].map((x) => shift(x, 0, 1.4));
// 같은 축척 + 동선: A 안에 낮 동선(현관 → 거실·부엌)과 밤 동선(침실 → 욕실)을 그리고 교차점을 표시
const F4b = [
  ...plan(0.5, A, ''),
  pl([[0.5, 4.2], [6.5, 4.2]], 'beyond'), pl([[3.5, 4.2], [3.5, 9.0]], 'beyond'),
  txt([2.0, 8.0], '침실'), txt([5.0, 8.0], '욕실'), txt([2.0, 1.2], '거실·부엌'), txt([4.6, 0.5], '현관', { anchor: 'start' }),
  arrow([[4.2, 0.4], [4.2, 2.8], [1.4, 2.8]], 'accent', '낮', [1.4, 2.0]),
  arrow([[1.6, 6.4], [2.8, 6.4], [2.8, 3.6], [5.0, 3.6], [5.0, 6.4]], 'zone', '밤', [5.7, 5.4]),
  { kind: 'circle', at: [2.8, 2.8], r: 0.35, role: 'accent' },
  ...plan(9.5, B, ''),
  pl([[9.5, 3.6], [16.7, 3.6]], 'beyond'), pl([[13.1, 3.6], [13.1, 7.5]], 'beyond'),
  txt([11.3, 6.6], '침실'), txt([14.9, 6.6], '욕실'), txt([12.0, 1.2], '거실·부엌'),
  arrow([[15.6, 0.4], [15.6, 2.4], [11.0, 2.4]], 'accent', '낮', [11.0, 1.8]),
  arrow([[11.3, 5.8], [12.4, 4.6], [14.0, 4.6], [14.9, 5.8]], 'zone', '밤', [12.4, 5.2]),
].map((x) => shift(x, 0, 1.4));

// ---------- 그림 5: 별표 1 제2호 공동주택 ----------
const F5 = [
  box(7.5, 9.0, 5.0, 1.0, '공동주택', 'mass'),
  ...['아파트', '연립주택', '다세대주택', '기숙사'].map((n, i) => box(0.5 + i * 5.0, 6.0, 4.2, 1.0, n, i === 3 ? 'zone' : 'mass')),
  ...[0, 1, 2, 3].map((i) => arrow([[10.0, 9.0], [2.6 + i * 5.0, 7.0]], 'note')),
  txt([2.6, 5.3], '5층 이상'), txt([7.6, 5.3], '660㎡ 초과'), txt([7.6, 4.5], '4층 이하'), txt([12.6, 5.3], '660㎡ 이하'), txt([12.6, 4.5], '4층 이하'),
  box(13.0, 2.6, 3.4, 1.0, '일반', 'zone'), box(17.0, 2.6, 3.4, 1.0, '임대형', 'zone'),
  arrow([[17.6, 6.0], [14.7, 3.6]], 'accent'), arrow([[17.6, 6.0], [18.7, 3.6]], 'accent'),
];

// ---------- 그림 6: 열람 결과 지도 ----------
const OPEN = [
  { n: '로시 1966 이탈리아어판', r: '원문' }, { n: '별표 1 (2025. 10. 1.)', r: '원문' }, { n: '힐리어 1996 8장', r: '원문' },
  { n: 'Jacoby 2016', r: '2차' }, { n: 'Pires (포르투갈어)', r: '2차' }, { n: 'Obukhova 2024', r: '2차' }, { n: 'Falagán 외 2022', r: '2차' },
  { n: 'Routledge 목차', r: '2차' }, { n: '도서관 목록 2', r: '2차' }, { n: 'ARE 학습서·강의', r: '2차' },
  { n: 'Oppositions 13 PDF', r: '실패' }, { n: 'Scribd 사본 3', r: '실패' }, { n: 'ACSA · OZ 논문', r: '실패' },
];
const F6 = [];
['원문', '2차', '실패'].forEach((k, col) => {
  const items = OPEN.filter((o) => o.r === k);
  F6.push(txt([3.2 + col * 6.6, 11.2], k === '원문' ? '원문을 엶' : k === '2차' ? '2차 자료만' : '열지 못함'));
  items.forEach((o, i) => F6.push(box(0.4 + col * 6.6, 9.6 - i * 1.25, 5.6, 1.0, o.n, k === '원문' ? 'zone' : k === '2차' ? 'mass' : 'ghost')));
});
check('열람 지도 항목 수', 13, OPEN.length);

const figures = [
  { id: 'F1', view: 'diagram', caption: `그림 1. #56 의 추정 15개를 이번에 다시 매긴 결과. (a) 전: 모두 추정(옅은 칸). (b) 후: 원문확인 ${nUp1}(파랑), 2차자료 ${nUp2}(회색), 추정 유지 ${nKeep}(옅은 칸). 오른쪽 파란 짧은 선은 문장을 고친 줄(${nRev}개)이다. 칸 안 글자는 주장의 줄임말이고 전문은 표 1.`, flow: true, panels: [
    { title: '전 (#56)', width: 9, height: 17.6, shapes: gridPanel(false).map((x) => shift(x, 0, 1.6)) },
    { title: '후 (#67)', width: 9, height: 17.6, shapes: [...gridPanel(true), ...legend(1.0, -1.4)].map((x) => shift(x, 0, 1.6)) },
  ] },
  { id: 'F2', view: 'diagram', caption: '그림 2. 인물·자료별로 본 등급. 막대 한 칸이 주장 하나다. (a) 전에는 아홉 줄이 모두 추정이었다. (b) 후에는 로시와 별표 1 이 원문확인, 카트르메르·아르간 일부·클라인·마치·스테드먼·힐리어·실무 관행이 2차자료로 올라갔고, 모네오 셋과 아르간의 세 범주만 추정으로 남았다 [C10, C29, C32, C33].', flow: true, panels: [
    { title: '전', width: 14, height: 10, shapes: barsPanel(false) },
    { title: '후', width: 14, height: 10, shapes: barsPanel(true) },
  ] },
  { id: 'F3', view: 'diagram', wide: true, width: 18.6, height: 11.6, caption: '그림 3. #56 표 1 의 열 행과 판정. 왼쪽 상자의 색은 그 행 근거의 지금 등급이다(파랑 = 원문확인 포함, 회색 = 2차자료 또는 #12 근거, 옅은 칸 = 모두 추정). 판정(오른쪽)은 열 행 모두 그대로이고, 파란 짧은 선은 "단위" 칸의 말을 고친 행 다섯이다(아르간·로시·클라인·실무·별표 1).', shapes: F3 },
  { id: 'F4', view: 'diagram', caption: `그림 4. 클라인의 비교 조건을 고친 이유를 재구성한 그림(원 도판 아님). (a) #56 의 문장은 면적이 같은 두 평면(${r2(A.w * A.d)}㎡)을 비교한다고 읽혔다. (b) 2차 자료는 모든 안을 한 축척으로 맞추고 건물 깊이·전면 폭을 함께 본 뒤, 거주자의 하루 동선을 그려 낮(굵은 파랑)과 밤(옅은 파랑) 동선의 교차를 찾는다고 적는다. A 는 두 동선이 거실·부엌에서 만나고(원), B 는 만나지 않는다 [C15, C16, C17]. 평면과 실 배치는 설명용 예다.`, panels: [
    { title: '옛 문장: 같은 면적', width: 18, height: 11.6, shapes: F4a },
    { title: '고친 문장: 같은 축척 + 동선', width: 18, height: 11.6, shapes: F4b },
  ] },
  { id: 'F5', view: 'diagram', width: 21, height: 10.5, caption: '그림 5. 건축법 시행령 별표 1 제2호 공동주택(개정 2025. 10. 1.)의 갈래. 가~라 네 목은 #56 의 문장과 같고, 라목 기숙사 아래에 일반기숙사와 임대형기숙사 두 갈래가 있다(파랑) [C29, C30]. 아래 글자는 각 목의 층수·바닥면적 조건이다 [C31].', shapes: F5 },
  { id: 'F6', view: 'diagram', width: 20, height: 11.8, caption: '그림 6. 이번 실행에서 연 자료와 열지 못한 자료. 원문을 연 것은 셋(로시 이탈리아어판, 별표 1 정본 PDF, 힐리어 1996), 2차 자료만 연 것이 일곱 묶음, 열지 못한 것이 셋이다. 모네오의 Oppositions 13 PDF 가 열리지 않아 모네오 주장 셋이 추정으로 남았다.', shapes: F6 },
];

// ---------- data.json ----------
const article = load(join(DIR, 'article.json'));
const vars = { '{{nUp1}}': nUp1, '{{nUp2}}': nUp2, '{{nKeep}}': nKeep, '{{nRev}}': nRev, '{{nChecks}}': checks.length };
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{(?!TABLE)/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
// 변경표(표 1)를 CHANGES 에서 만든다
const tbl = { caption: '표 1. 추정 15개의 등급 변경표. "근거"는 이 보고서의 주장 번호다. 문장 수정은 #56 의 문장을 그대로 두면 틀리는 줄이다.', head: ['#56 주장', '인물·자료', '전', '후', '문장', '근거', '메모'], rows: CHANGES.map((c) => [c.id, c.who, '추정', c.after, c.change, c.ev.join(', '), c.note]) };
const tbl2 = { caption: '표 2. #56 표 1 의 판정 대조. 판정은 열 행 모두 그대로다. "단위" 칸은 고친 말로 적었다.', head: ['행', '단위(고친 말)', '판정', '근거 등급(후)'], rows: ROWS.map((r, i) => [r.who, r.unit, r.verdict, rowAfter[i].n ? `원문 ${rowAfter[i].w} · 2차 ${rowAfter[i].s} · 추정 ${rowAfter[i].e}` : '#12 근거(원문확인)']) };
for (const sec of data.sections) sec.body = sec.body.map((b) => (b === '{{TABLE1}}' ? { table: tbl } : b === '{{TABLE2}}' ? { table: tbl2 } : b));
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ checks, changes: CHANGES, counts: { 원문확인: nUp1, '2차자료': nUp2, 추정유지: nKeep, 문장수정: nRev }, table1: ROWS.map((r, i) => ({ ...r, after: rowAfter[i], verdict_changed: false })) }, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
