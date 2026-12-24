#!/usr/bin/env node
// #117 한 매스에 프로그램 섞기 v0: 계산과 data.json 생성.
// 사용법: node research/reports/2026-12-24-mixed-program-mass/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-24-mixed-program-mass
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOG, EDIT, replay, mismatches, recheck, SCHEMES, axes, BOUNDARY } from './mix.mjs';
import { F1, F2, F3, F4, F5, F6, F7 } from './figs.mjs';
import { F8 } from './model.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, want, got) => { const ok = JSON.stringify(want) === JSON.stringify(got); checks.push({ name, ok }); if (!ok) { console.error(`실패: ${name}\n  기대 ${JSON.stringify(want)}\n  실제 ${JSON.stringify(got)}`); process.exitCode = 1; } };

// ---------- 계산 ----------
const before = replay(LOG);
const after = replay([...LOG, ...EDIT]);
const mm = mismatches(before);
const rc = recheck(before, after, 3);
const AX = Object.fromEntries(Object.entries(SCHEMES).map(([k, s]) => [k, axes(s)]));
const passCount = mm.list.filter((m) => m.type === '지나감').length;
const shareCount = mm.list.filter((m) => m.type === '함께 씀').length;
const crossShare = mm.list.filter((m) => m.type === '함께 씀' && m.crosses.length).length;
const bState = BOUNDARY.reduce((t, b) => ({ ...t, [b.state]: (t[b.state] || 0) + 1 }), {});
const inheritedBad = rc.filter((r) => r.inherited && r.inherited.length && ['코어', '출입구'].includes(r.kind)).map((r) => r.id);

check('기록 줄 수', 17, LOG.length);
check('어긋남: 지나감 4, 함께 씀 4', [4, 4], [passCount, shareCount]);
check('다시 검사에 코어·구조 간격·층고가 있다', true, ['코어', '구조 간격', '층고'].every((k) => rc.some((r) => r.kind === k)));
check('다시 검사 항목 수', 8, rc.length);
check('쪼개기 복사로 주거를 쓰게 된 코어·출입구', ['C2', 'D2'], inheritedBad);
check('매스 수 두 셈법이 C 에서 갈린다', [1, 2], [AX.C.Mground, AX.C.Mtower]);
check('연면적 넷이 같다', [2688, 2688, 2688, 2688], Object.values(AX).map((a) => a.area));
check('경계 꼴 판정', { 적힘: 3, 막힘: 2, 일부: 1 }, bState);

const results = { before: { fn: before.fn, forms: before.forms, floors: before.floors }, mismatches: mm, edit: EDIT, after: { fn: after.fn, forms: after.forms }, recheck: rc, axes: AX, boundary: BOUNDARY, checks };
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');

// ---------- 표 ----------
const T1 = {
  caption: '표 1. 한 매스에 섞은 사례 넷과 시험 건물 하나를 기능 범위와 형식 범위로 나눠 적은 표. 등급은 행마다 부록 A 의 근거 번호를 따른다.',
  head: ['사례', '기능 범위', '형식 범위', '주된 경계 꼴', '근거(등급)'],
  rows: [
    ['국립도서관 안(OMA, 1989, 안)', '서고(꽉 찬 덩어리) / 공공 공간 여럿(빈 곳)', '정육면체 매스 하나, 빈 곳(파낸 꼴), 승강기 줄', 'B5 파내기', '[C12] 원문확인, [C13] 추정'],
    ['시애틀 중앙도서관(OMA, 2004)', '플랫폼 다섯(직원·주차, 회의, 책 나선, 본부 등) / 사이 넷(거실, 섞는 방, 열람실 등)', '11층, 플랫폼마다 밀린 블록, 외피 하나(다이아몬드 꼴 유리·철), 코어', 'B6 밀어 쌓기 + B4 흐리기(책 나선) + B3 높은 빈 곳(거실)', '[C14, C16~C19] 원문확인, [C15] 2차자료, [C20, C21] 추정'],
    ['쿤스트할(OMA, 1992)', '홀 / 전시 / 강당 / 지나는 길(경사로)', '매스 하나, 기운 바닥, 경사로(6 m 높이 차)', 'B4 흐리기', '[C22, C23] 원문확인'],
    ['드 로테르담(OMA, 2013)', '사무 72,000 ㎡ / 주거 240호 / 호텔 278실 + 회의·식당 / 상업·여가, 합 약 162,000 ㎡', '기단 하나 + 탑 셋(겹친 블록), 44층 150 m, 층 면적 거의 같음, 기단에 로비', 'B1 쌓기(탑 안) + B2 나누기(기단)', '[C24~C27] 원문확인, [C28] 추정'],
    ['무지개떡(우리 시험, 7층)', 'F1 상업 1층 / F2 업무 2~3층 / F3 주거 4~7층', '덩어리 M1(24 × 16 m), 격자 G1·벽 줄 G2, 전이 판 T1, 코어 C1·C2, 설비 S1·X1, 출입구 D1~D3, 외피 E1·E2', 'B1 쌓기 + B2 나누기(1층)', '[C40, C41] 계산, [C32] 시험값'],
  ],
};

const T2 = {
  caption: '표 2. 나눔 / 함께 씀 표. 칸마다 "나눔"(기능 범위마다 따로) 또는 "함께"(기능 범위 여럿이 하나를 씀)와 값. (추정) 표시는 근거가 기억이나 추론인 칸이다. "모름"은 이번에 확인하지 못한 칸.',
  head: ['형식 칸', '국립도서관 안', '시애틀', '쿤스트할', '드 로테르담', '무지개떡(시험)'],
  rows: [
    ['코어', '함께: 승강기 줄이 덩어리와 빈 곳을 함께 꿴다(추정) [C13]', '함께: 건물 가운데 콘크리트 코어 [C19], 수는 하나로 봄(추정) [C20]', '모름', '나눔: 탑마다(추정) [C28]', '나눔: 주거 C1 / 상가·업무 C2 [C29, C40]'],
    ['출입구', '모름', '함께: 두 거리 쪽 출입(추정) [C21]', '함께: 경사로가 두 쪽 땅을 잇는 길이 된다 [C23]', '나눔: 기단에 사무·호텔·주거 로비 따로 [C27]', '나눔: D1 주거·D2 업무·D3 가게 [C29]'],
    ['구조 간격', '모름', '모름', '모름', '모름', '나눔: 1~3층 격자 8 m / 4~7층 벽 줄 4 m, 전이 판 [C31, C32]'],
    ['층고', '나눔: 빈 곳마다 높이가 다름(추정) [C13]', '나눔: 플랫폼마다 다름, 3층 거실 약 15 m [C17]', '나눔: 기운 바닥 [C22]', '모름(층 면적은 거의 같음 [C26])', '나눔: 4.5 / 3.9 / 2.9 m [C32]'],
    ['설비 층', '모름', '모름', '모름', '모름', '나눔: 주거 샤프트 S1 / 상가·업무 천장 띠 X1 [C40]'],
    ['외피', '함께: 덩어리 하나 [C12]', '함께: 외피 하나 [C18]', '함께: 매스 하나 [C22]', '함께(같은 블록 꼴) + 나눔(탑마다) [C24]', '나눔 1|2: E1 / 함께 2~7: E2 [C40]'],
  ],
};

const markRow = (fig, n, where, what, kind) => [fig, n, where, what, kind];
const T3 = {
  caption: '표 3. 단면 도판에서 기능 띠와 형식 선이 어긋나는 자리. "지나감" = 형식 요소가 쓰지 않는 기능 범위를 지난다, "함께 씀" = 형식 요소 하나를 기능 범위 여럿이 쓴다, "가로지름" = 기능 범위가 층(형식의 단위)을 가로지른다. 그림 3 의 넷과 무지개떡 나머지는 계산(results.json mismatches)이고 사례의 것은 원문 서술에서 읽은 것이다.',
  head: ['그림', '번호', '자리', '어긋남', '종류'],
  rows: [
    markRow('그림 1 (a)', '①', '국립도서관 안, 빈 곳', '빈 곳이 층 선을 가로지른다. 기능 범위가 층 범위가 아니다', '가로지름'),
    markRow('그림 1 (a)', '②', '국립도서관 안, 승강기', '승강기 줄이 서고와 빈 곳을 함께 꿴다(추정)', '함께 씀'),
    markRow('그림 1 (b)', '①', '드 로테르담 가운데 탑', '호텔·사무 경계(추정 80 m)와 블록이 밀리는 높이(추정 85 m)가 다르다', '가로지름'),
    markRow('그림 1 (b)', '②', '드 로테르담 기단', '매스(기단)는 셋이 함께, 출입(로비)은 셋으로 나눔', '함께 씀 + 나눔'),
    markRow('그림 2 (a)', '①', '시애틀 책 나선', '기능 범위 하나가 층 넷(6~9층)에 걸친 이어진 길', '가로지름'),
    markRow('그림 2 (a)', '②', '시애틀 3층 거실', '높이 약 15 m 의 기능 범위 하나가 층 여럿을 차지한다', '가로지름'),
    markRow('그림 2 (a)', '③', '시애틀 외피', '외피 하나가 기능 범위 아홉을 덮고, 꺾이는 자리는 기능 경계다', '함께 씀'),
    markRow('그림 2 (b)', '①', '쿤스트할 경사로', '경사로가 두 층 사이를 지나며 홀과 전시를 잇는다', '가로지름'),
    markRow('그림 2 (b)', '②', '쿤스트할 강당', '기운 바닥 위 경계 자리를 층 번호로 가리킬 수 없다', '가로지름'),
    ...mm.list.map((m) => {
      const num = { C1: '①', C2: '②', E2: '③', G1: '④' }[m.id] || '-';
      const what = m.type === '지나감' ? `${m.id}(${m.kind})가 ${m.detail.join('·')} 를 쓰지 않고 지난다` : `${m.id}(${m.kind})를 ${m.detail.join('·')} 가 함께 쓴다${m.crosses.length ? `, 기능 경계 ${m.crosses.map((c) => `${c}|${c + 1}`).join('·')} 를 넘는다` : ''}`;
      return markRow(num === '-' ? '(그림 3 밖)' : '그림 3', num, '무지개떡', what, m.type);
    }),
  ],
};

const T4 = {
  caption: '표 4. 경계 꼴 목록 v0 과 액션 이름 후보. 액션 줄은 #105·#108 을 흉내 낸 시험 표기다. 판정: 적힘 = 지금 동사와 칸으로 적힌다, 일부 = 적히나 값 하나가 미정으로 남는다, 막힘 = 적을 칸이나 동사가 없다.',
  head: ['꼴', '이름 후보(사람이 쓰는 말)', '기록에 붙는 줄', '판정', '까닭', '사례'],
  rows: BOUNDARY.map((b) => [`${b.id} ${b.name}`, b.verb, b.line, b.state, b.why, b.cases]),
};

const extra = [
  { id: '-', kind: '면적', by: '기능 범위', why: `업무 면적 −${24 * 16} ㎡, 주거 면적 +${24 * 16} ㎡. 요구 면적 범위를 넘는지(면적 막대, #108)` },
  { id: '-', kind: '세대 평면', by: '기능 범위', why: '깊이 16 m 층에 주거 단위가 서는지. 바깥에 닿을 방 수가 전면 폭을 정한다(#92 바깥 면 예산)' },
  { id: '-', kind: '방화·피난', by: '기능 경계', why: '용도 경계가 2|3 으로 내려와 구획과 피난 경로를 다시 본다(조항 미확인, 추정) [C33]' },
];
const T5 = {
  caption: '표 5. 3층 용도를 업무 → 주거로 바꾼 뒤 다시 검사할 것(계산). "걸린 까닭"이 층이면 그 형식 범위가 3층을 덮고, 쓰는 칸이면 그 형식 범위가 쪼개진 F2 를 쓰고 있었다. "물려받음"은 범위 쪼개기가 쓰는 칸을 복사해(#82 물림 규칙) 형식 요소가 이제 주거 F2b 를 쓰는 것으로 남은 경우다. 아래 세 줄은 형식 범위 밖의 검사(우리 판단).',
  head: ['대상', '형식 칸', '걸린 까닭', '물려받음', '다시 볼 것'],
  rows: [...rc.map((r) => [r.id, r.kind, r.by, (r.inherited || []).join(', ') || '-', r.why]), ...extra.map((r) => [r.id, r.kind, r.by, '-', r.why])],
};

const T6 = {
  caption: '표 6. 같은 프로그램을 네 가지로 푼 안의 다양성 축 후보(계산, 그림 7). 매스 수는 두 셈법: 땅 = 맞닿은 덩어리를 하나로(기단으로 이어지면 하나), 탑 = 1층 위에서 따로 선 덩어리 수. 함께 씀 H = 기능 짝 셋 × 칸 넷(코어·출입구·구조·외피) 가운데 함께 쓰는 칸의 비율. 경계 일치 B = 기능이 맞닿는 선 가운데 구조 범위도 바뀌는 길이의 비율(맞닿는 선이 없으면 1). 외피 비 = 외피 면적 ÷ 연면적. 외피 비와 높이는 방향이 있으므로 KPI 쪽이다.',
  head: ['안', '매스 수(땅 / 탑)', '함께 씀 H', '경계 일치 B', '기능이 맞닿는 선(m)', '경계 방향', '외피 비', '높이(m)'],
  rows: Object.entries(SCHEMES).map(([k, s]) => { const a = AX[k]; return [`(${k}) ${s.name}`, `${a.Mground} / ${a.Mtower}`, a.H.toFixed(2), a.B.toFixed(2), a.fnContact, a.dirs.join('·') || '-', a.skin.toFixed(2), a.height]; }),
};

const logLines = [...LOG, ...EDIT].map((l) => `${l.n} ${l.동사} ${JSON.stringify(l.인자).replace(/"/g, '').replace(/,/g, ', ').replace(/:/g, ': ')}`);

// ---------- 글 ----------
const A = AX;
const data = {
  id: 'R-2026-12-24-mixed-program-mass',
  title: '한 매스에 프로그램 섞기 v0: 기능 범위와 형식 범위, 나누는 것과 함께 쓰는 것',
  date: '2026-12-24',
  dept: 'research',
  issue: 117,
  summary: [
    `OMA 넷(국립도서관 안, 시애틀 중앙도서관, 쿤스트할, 드 로테르담)과 무지개떡 시험 건물을 기능 범위와 형식 범위로 따로 적었다(표 1·2, 그림 1~4). 함께 쓰는 것과 나누는 것은 기능 범위가 아니라 형식 요소의 '쓰는 범위' 칸에 적힌다.`,
    `무지개떡 기록 17줄을 펼치면 어긋남이 지나감 ${passCount}·함께 씀 ${shareCount}(그중 기능 경계를 넘는 것 ${crossShare})이다. 3층을 업무 → 주거로 바꾸면 다시 검사할 것 ${rc.length}개(코어 둘·구조·층고·설비 둘·외피·출입구)가 나오고, 범위 쪼개기가 쓰는 칸을 복사해 업무 코어 C2 와 업무 출입 D2 가 주거를 쓰는 것으로 남는다(표 5).`,
    `경계 꼴 여섯: 적힘 ${bState.적힘}(쌓기·나누기·밀기), 일부 ${bState.일부}(흐리기), 막힘 ${bState.막힘}(빈 곳 함께 쓰기·파내기). 세로로 나눈 한 매스는 층고가 달라 덩어리 하나의 층고 칸으로 적히지 않는다.`,
    `같은 프로그램의 안 넷에 다양성 축 후보 셋(매스 수 두 셈법, 함께 씀 H, 경계 일치 B)을 매겼다(표 6, 그림 7). 매스 수는 기단 위 탑 둘에서 셈법에 따라 1과 2로 갈린다. 결정 요청 셋, 가장 중요한 것은 (가) 형식 요소에 '쓰는 범위' 칸.`,
    '주장 46개: 원문확인 32(저장소 문서와 우리 계산 포함) / 2차자료 4 / 추정 10. OMA 국립도서관·쥐시외 쪽과 위키백과는 이번 실행에서 열지 못했다.',
  ],
  abstract: `12-22 회의는 기능의 범위와 형식의 범위를 따로 적고, 한 매스로 갈지 쪼갤지는 기본을 두지 않기로 했다 [C2]. 이 보고서는 그 결정을 한 매스에 여러 기능을 섞은 건물로 시험한다. OMA 의 네 건물을 원문 서술에서 개념 단면으로 다시 그리고, 1층 상가·2~3층 업무·위 주거의 무지개떡 시험 건물을 액션 기록 17줄로 적어 펼쳤다. 결론은 셋이다. 첫째, 무엇을 나누고 무엇을 함께 쓰는지는 기능 범위가 아니라 코어·출입구·구조 격자·층고·설비·외피 같은 형식 요소가 어느 기능 범위를 '쓰는지'로 적힌다. 기능 범위와 형식 범위가 어긋나는 자리, 곧 형식 요소가 쓰지 않는 범위를 지나가거나 여러 범위가 하나를 함께 쓰는 자리가 설계의 쟁점이 모이는 곳이었다. 둘째, 층 하나의 용도를 바꾸면 그 층을 덮거나 그 범위를 쓰던 형식 요소 ${rc.length}개를 다시 검사해야 하고, 범위 쪼개기의 복사 규칙 때문에 업무 코어가 주거를 쓰는 것으로 남는 함정이 있다. 셋째, 경계 꼴 여섯 가운데 층 쌓기·한 층 나누기·밀어 쌓기는 지금 표기로 적히지만, 빈 곳을 함께 쓰기와 덩어리에서 파내기는 적을 칸이 없고, 이어진 바닥은 면적을 셀 수 없게 만든다. 매스를 나눈 정도를 재는 다양성 축 후보로 매스 수, 함께 씀, 경계 일치를 내고 네 안에 매겼다.`,
  questions: [
    '한 매스 안에 기능 범위가 여럿이면 무엇을 나누고 무엇을 함께 쓰나: 코어, 출입구, 구조 간격, 층고, 설비 층, 외피.',
    '기능끼리의 경계에는 어떤 꼴이 있나: 층으로 쌓기, 한 층 안에서 나누기, 여러 층을 뚫는 빈 곳을 함께 쓰기, 이어진 바닥으로 경계 흐리기.',
    '그 각각을 기능 범위 + 형식 범위 + 액션 문장으로 적을 수 있나. 못 적는 칸은 무엇인가.',
  ],
  method: '외부 자료는 OMA 프로젝트 설명(시애틀), 시애틀 공공도서관과 시애틀시 문서, Dezeen 과 World-Architects 의 드 로테르담 기사(OMA 글 인용 포함), 주택건설기준 등에 관한 규정의 법령 미러, 상부 벽식·하부 라멘에 관한 논문 초록을 열어 읽었다. 국립도서관 안과 쿤스트할은 #98·#101 이 원문을 확인한 주장을 다시 인용했다. 사례 단면은 그 서술에서 개념 단면으로 다시 그렸고, 치수는 공개 서술의 수(층수, 높이, 6 m 높이 차, 50피트 거실)만 맞추고 나머지는 추정했다. 무지개떡 시험 건물은 #108 source.json 의 동사를 흉내 내 기록 17줄로 적고(mix.mjs LOG), 펼친 상태에서 형식 요소마다 쓰는 범위와 덮는 층을 비교해 어긋남을 셌다(mismatches). 용도 바꾸기는 ADR-0059 대로 범위 쪼개기 + 정하기 두 줄을 붙이고, 그 층을 덮거나 쪼개진 범위를 쓰던 형식 요소를 다시 검사 목록으로 뽑았다(recheck). 같은 프로그램의 안 넷은 깊이 16 m 단면 블록으로 두고 다양성 축 후보를 계산했다(axes). gen.mjs 의 검사 8개가 모두 통과해야 data.json 을 쓴다.',
  sections: [
    {
      title: '1. 질문: 이음이 아니라 한 덩어리',
      body: [
        `#92 는 섞인 건물을 조각마다 적고 만나는 자리를 이음으로 적자고 했다. 책임자는 "사실 이음이 아니게 될 수도 있는 거 아냐? 램은 하나의 덩어리로 해결하기도 하고"라고 되물었다 [C1]. 회의는 기능의 범위와 형식의 범위를 따로 적고, 이음은 매스가 여럿일 때만 쓰기로 했다 [C2]. 한 매스로 갈지 쪼갤지는 기본을 두지 않고, 탐색이 두 쪽을 견주거나 사람이 스케치해 정한다 [C3].`,
        `이 보고서는 **기능 범위**, 곧 어떤 용도가 차지하는 층·구역의 범위와, **형식 범위**, 곧 어떤 형식 값(구조 격자, 층고, 외피, 코어 자리)이 걸리는 범위를 한 매스 위에 겹쳐 놓는다. 형식 기록을 '이름 + 범위 + 액션 문장'으로 적기로 한 ADR-0042 의 꼴을 기능 쪽에도 쓰는 셈이다 [C5]. 책임자가 말한 "매스 다이어그램 위에 프로그램을 얹어서 무지개떡을 만드는" 그림이 바로 기능 범위를 칠한 단면이다 [C4]. 그래서 도판은 모두 기능 범위를 색 띠로, 형식 범위를 선으로 그렸다.`,
        { note: '**기능 범위**: 용도 하나가 차지하는 범위(덩어리 + 층 범위, #108 의 기능 범위 놓기).\n**형식 범위**: 형식 값 하나가 걸리는 범위(ADR-0042). 코어·격자·외피처럼 요소를 놓는 줄도 층 범위를 가진다.\n**쓰는 범위**(이 보고서의 시험 칸): 형식 요소가 섬기는 기능 범위의 목록. 둘 이상이면 **함께 씀**, 하나면 **나눔**, 덮는 층의 기능이 목록에 없으면 **지나감**.' },
      ],
    },
    {
      title: '2. 사례: OMA 넷을 두 범위로 나눠 읽기',
      body: [
        `네 건물은 섞는 방식이 서로 다르다(표 1). **국립도서관 안**은 서고를 꽉 찬 덩어리로 보고 공공 공간을 그 안에서 빈 곳으로 파냈다 [C12]. 기능 범위가 층이 아니라 덩어리 안에 뜬 3차원 꼴이다(그림 1 a). **드 로테르담**은 사무, 주거, 호텔·회의, 식당을 겹친 블록 셋으로 쌓고 세 탑이 기단 하나를 함께 쓴다 [C24, C25]. 탑마다 로비가 기단에 있다 [C27]. 매스는 함께, 출입은 나눈 것이다(그림 1 b).`,
        { figure: 'F1' },
        `**시애틀 중앙도서관**은 기능을 다섯 플랫폼과 그 사이의 흐르는 면 넷으로 나누고, 이 배열이 건물의 각진 꼴을 정한다고 OMA 는 쓴다 [C14]. 다섯은 안정, 넷은 불안정이라 부른다 [C15]. 11층 건물에서 책 나선은 6층부터 9층까지 이어진 길이고, 3층 거실은 높이가 50피트다 [C16, C17]. 플랫폼마다 블록이 밀리고 외피 하나가 그 전체를 덮는다 [C18]. **쿤스트할**은 기운 바닥과 경사로가 홀과 전시실을 끊김 없이 잇고, 경사로가 6 m 높이 차를 건너 두 쪽 땅을 잇는다 [C22, C23](그림 2).`,
        { figure: 'F2' },
        { table: T1 },
        `우리 말로 바꾸면, 네 건물 모두 매스는 하나(드 로테르담은 기단으로 이어진 하나)이고 기능 범위가 여럿이다. 그런데 기능 범위와 형식 범위가 같은 선에서 끊기는 건물은 드물었다. 시애틀은 플랫폼(기능)과 블록(형식)이 맞물리지만 책 나선과 거실에서 기능 범위가 층을 가로지르고, 쿤스트할은 경사로가 층 사이를 지난다(표 3). 이 어긋남이 이 건물들을 '복합'으로 보이게 하는 자리다.`,
      ],
    },
    {
      title: '3. 나누는 것과 함께 쓰는 것',
      body: [
        `질문 1 의 여섯 칸을 사례마다 채우면 경향이 보인다(표 2). 외피는 거의 늘 함께 쓴다. 넷 모두 외피 하나가 기능 범위 여럿을 덮는다 [C12, C18, C22, C24]. 출입구는 갈린다. 드 로테르담은 기단 안에 사무·호텔·주거 로비를 따로 두었고 [C27], 쿤스트할은 경사로를 지나는 길 자체가 출입이 된다 [C23]. 층고는 나눈다. 시애틀의 거실은 약 15 m 이고 플랫폼마다 높이가 다르다 [C17]. 구조 간격과 설비 층은 이번 자료로 확인하지 못했다.`,
        { table: T2 },
        `국내 무지개떡에서는 나눔 하나가 법으로 정해진다. 주택과 주택 외의 시설을 같은 건축물에 지으면 주택의 출입구·계단·승강기를 주택 외 시설과 분리된 구조로 해야 한다 [C29]. 50층 이상이거나 150 m 이상인 복합건축물의 숙박시설과 공연장은 예외로 둔다 [C30]. 그래서 시험 건물은 주거 코어 C1 을 1층부터 따로 세우고, 상가와 업무가 코어 C2 를 함께 쓴다(그림 4). 구조도 나눈다. 국내 주상복합은 위를 벽식, 아래를 라멘으로 짓는 경우가 많다 [C31]. 시험 건물은 1~3층 기둥 격자 8 m, 4~7층 벽 줄 4 m, 그 사이 전이 판으로 두었다 [C32].`,
        { figure: 'F4' },
        `무지개떡 기록 17줄을 펼쳐 형식 요소마다 쓰는 범위와 덮는 층을 비교하면, 지나감 ${passCount}, 함께 씀 ${shareCount}이 나온다 [C41]. 지나감은 주거 코어 C1 과 주거 샤프트 S1 이 1~3층을, 주거·업무 출입구 D1·D2 가 1층 상업 범위를 지나는 자리다. 함께 씀 가운데 ${crossShare}개는 기능 경계를 넘는다. 격자 G1, 코어 C2, 천장 설비 띠 X1 은 1|2 경계를, 외피 E2 는 3|4 경계를 넘는다(그림 3, 표 3).`,
        { figure: 'F3' },
        { table: T3 },
        `우리 판단으로는 이 표가 질문 1 의 답이다 [C50]. 나눔과 함께 씀은 기능 범위의 속성이 아니라 형식 요소가 어느 기능 범위를 쓰는지의 관계다. 그래서 형식 요소를 놓는 줄에 '쓰는 범위' 칸 하나를 두면 여섯 칸이 모두 같은 꼴로 적힌다. 코어 자리를 값이 아니라 관계로 적은 ADR-0045 와 같은 방식이다 [C10]. 지나감은 오류가 아니다. 주거 코어가 상가 층을 지나는 것은 분리 규정을 지키는 정상적인 꼴이다. 다만 지나감과 함께 씀은 용도를 바꿀 때 다시 볼 자리를 가리킨다(4절).`,
      ],
    },
    {
      title: '4. 무지개떡을 액션 기록으로 적고, 층 하나의 용도를 바꾸기',
      body: [
        `시험 건물의 기록은 아래 17줄이다. 1~5줄이 매스와 기능 범위, 6~17줄이 형식 요소다. 형식 요소마다 '쓰는' 칸을 시험으로 붙였다. 기능 범위 놓기와 층고 칸은 #108 과 같고 [C6], 판 놓기의 전이 역할과 설비 놓기는 이 카드의 시험 표기다.`,
        { list: logLines.slice(0, LOG.length) },
        `3층 띠를 눌러 업무에서 주거로 칠하면 기록 끝에 두 줄이 붙는다 [C6, C42]. ${logLines[LOG.length]} 와 ${logLines[LOG.length + 1]} 이다. 3층을 덮거나 쪼개진 F2 를 쓰던 형식 요소를 뽑으면 다시 검사할 것이 ${rc.length}개다(표 5, 그림 6). 코어 둘, 구조 간격, 층고가 모두 들어 있다.`,
        { figure: 'F6' },
        `같은 기록을 3D 로 펼치면 어디가 걸리는지 바로 보인다 [F8]. 3층을 주거로 칠한 순간 그 층의 업무 코어가 주거를 섬기는 자리가 되고, 위의 벽 줄을 받치던 전이 판은 이제 주거와 주거 사이에 놓인다 [C42].`,
        { figure: 'F8' },
        { table: T5 },
        `가장 큰 발견은 물려받음이다 [C42]. 범위 쪼개기는 쓰는 칸을 두 조각에 복사하므로(#82 의 물림 규칙) [C34], 업무 코어 C2 와 업무 출입 D2 가 이제 주거 F2b 를 쓰는 것으로 남는다. 이것은 주택의 계단·승강기를 분리하라는 규정과 바로 어긋난다 [C29]. 사람에게는 '칠하기' 하나였지만 기록에는 그 층을 쓰던 형식 요소의 쓰는 칸을 고치는 줄이 더 필요하다. 우리 판단으로는 용도가 바뀐 범위를 쓰던 형식 요소에 알림을 내고, 쓰는 칸을 사람이 고르게 하는 것이 맞다 [C51].`,
        `층고는 다른 자리에 있어 따로 걸린다. #108 표기에서 층고는 덩어리의 칸이므로, 3층을 3.9 m 에서 2.9 m 로 낮추면 위 네 층이 1 m 내려오고 건물 높이가 바뀐다 [C42]. 층고를 그대로 두면 주거 층 하나만 높은 층이 된다. 어느 쪽이든 사람이 고를 일이고, 기록은 그 선택을 정하기 한 줄로 적을 수 있다.`,
      ],
    },
    {
      title: '5. 경계 꼴 목록 v0 과 막힌 칸',
      body: [
        `질문 2 의 네 꼴에 사례에서 본 둘(파내기, 밀어 쌓기)을 더해 여섯 꼴을 두었다(그림 5, 표 4) [C45]. 쌓기·나누기·밀기는 지금 표기로 적힌다. 층 쌓기는 기능 범위의 층 칸 하나로, 한 층 나누기는 #108 의 범위 쪼개기로, 밀어 쌓기는 변 옮기기를 기능 범위와 같은 층에 걸어 적는다 [C6, C7].`,
        { figure: 'F5' },
        { table: T4 },
        `흐리기는 일부만 적힌다. 범위 늘리기로 상업을 2층까지 겹치면 그 층의 면적을 어느 용도에 셀지 정할 수 없어 면적 KPI 가 미정이 된다 [C7]. 쿤스트할과 책 나선처럼 바닥이 기울면 걸친 레벨 범위(ADR-0046)로 판은 적히지만 [C9], 기운 바닥 위에서 기능 경계가 어디인지는 층 번호로 가리킬 수 없다.`,
        `빈 곳 함께 쓰기와 파내기는 막힌다. #108 에도 빈 곳을 메우는 동사가 없었는데 [C8], 이번에는 빈 곳을 어느 기능 범위들이 쓰는지 적을 칸이 없다. 기능 범위는 덩어리 + 층 범위로만 적히기 때문이다. 국립도서관 안처럼 덩어리 안에 떠 있는 빈 곳을 기능 범위로 삼으려면 범위가 3차원 윤곽을 가져야 한다. 3절의 '쓰는 범위' 칸을 빈 곳에도 주면 함께 쓰기는 풀리지만 파내기는 남는다.`,
        `세로로 나누기도 한 자리에서 막혔다. 업무(3.9 m)와 주거(2.9 m)를 한 매스 안에 옆으로 세우면(그림 7 B), 덩어리 하나에 층고 열이 하나뿐이라 두 열을 적을 수 없다 [C43]. 덩어리를 쪼개면 적히지만 그러면 매스가 둘이 되어 이음이 생긴다. 한 매스 안에 레벨 열이 여럿인 시애틀의 플랫폼과 같은 문제다 [C17].`,
      ],
    },
    {
      title: '6. 한 매스 대 쪼갠 안: 나눈 정도를 재는 축',
      body: [
        `책임자는 매스를 한 덩어리로 갈지 쪼갤지를 MAP-Elites 로 견주게 하자고 했다 [C3]. MAP-Elites 의 특징 차원이 우리 분류의 다양성 축이고, 다양성 축은 방향이 없는 값이다 [C11]. 같은 프로그램(상업 384 ㎡, 업무 768 ㎡, 주거 1,536 ㎡)을 네 가지로 풀어 후보 축 셋을 매겼다(그림 7, 표 6).`,
        { figure: 'F7' },
        { table: T6 },
        `**매스 수**는 셈법에 따라 갈린다. 기단 하나 위의 탑 둘(C)은 땅에서 맞닿은 덩어리로 세면 ${A.C.Mground}, 1층 위에서 따로 선 덩어리로 세면 ${A.C.Mtower}이다 [C44]. 드 로테르담도 같은 셈법으로 1과 3으로 갈린다 [C24]. 그래서 축 하나로 쓰려면 셈법을 정해야 한다. **함께 씀 H** 는 A·B 가 ${A.A.H.toFixed(2)}, C 가 ${A.C.H.toFixed(2)}, D 가 0 으로 쪼갤수록 줄었다. **경계 일치 B** 는 A ${A.A.B.toFixed(2)}, B ${A.B.B.toFixed(2)}, C ${A.C.B.toFixed(2)} 로, 매스 수와 H 가 같은 A 와 B 를 갈랐다 [C43].`,
        `우리 판단으로는 H 와 B 를 함께 쓰는 것이 낫다 [C52]. 매스 수만으로는 한 매스 안의 차이(A 쌓기 대 B 세로 나누기)를 못 잡는다. A 와 B 는 매스 수도 H 도 같지만 기능 경계의 방향과 구조가 그 경계를 따르는 정도가 다르다. 외피 비(${A.A.skin.toFixed(2)} → ${A.D.skin.toFixed(2)})와 높이는 방향이 있는 값이라 ADR-0054 대로 점수 쪽에 두고 판의 축으로 쓰지 않는다 [C11].`,
      ],
    },
    {
      title: '7. 우리 형식 언어에 주는 것',
      body: [
        `세 질문에 대한 답을 우리 표기로 모으면 이렇다. 기능 범위는 #108 그대로 덩어리 + 층 범위로 적는다. 나눔과 함께 씀은 형식 요소 줄의 '쓰는 범위' 칸에 적고, 지나감·함께 씀·경계 넘음은 그 칸에서 계산한다 [C41, C50]. 용도를 바꾸면 그 칸에서 다시 검사 목록이 나온다 [C42]. 막힌 칸은 셋이다. 빈 곳을 쓰는 범위(쓰는 칸을 빈 곳에도 주면 풀림), 3차원 기능 범위(파내기), 한 덩어리 안의 레벨 열 여럿(세로 나누기, 플랫폼) [C45].`,
        { note: '시험 표기(제안, 결정 아님)\n코어 놓기 { 코어: C2, 층: [1, 3], 쓰는: [F1, F2] }\n출입구 놓기 { 출입구: D1, 층: 1, 이어짐: C1, 쓰는: [F3] }\n형식 범위 놓기 { 형식: E2, 칸: 외피, 층: [2, 7], 쓰는: [F2, F3] }\n비우기 { 빈 곳: V1, 층: [2, 3] } / 정하기 { 대상: V1, 칸: 쓰는, 값: [F2, F3] }  ← 함께 쓰기\n범위 쪼개기 뒤: 쓰는 칸은 두 조각에 복사하고, 용도가 바뀐 조각을 쓰는 요소에 알림' },
        `이 셋 가운데 쓰는 칸과 레벨 열은 결정 요청 (가)(나)로, 매스 수의 셈법과 다양성 축 후보는 (다)로 올린다. 모두 정의서와 스키마를 바꾸는 일이라 이 카드에서는 시험 표기로만 썼다.`,
      ],
    },
  ],
  conclusion: [
    '무엇을 나누고 무엇을 함께 쓰는지는 형식 요소가 어느 기능 범위를 쓰는지의 관계로 적힌다. 외피는 사례마다 거의 함께 쓰고, 층고는 나누고, 국내 무지개떡에서는 주거 코어와 출입구가 법으로 나뉜다. 그래서 형식 요소 줄에 쓰는 범위 칸 하나를 두면 나눔 / 함께 씀 표가 계산값이 되고, 기능 띠와 형식 선이 어긋나는 자리도 같은 칸에서 뽑힌다.',
    `층 하나의 용도를 바꾸면 그 층을 덮거나 그 범위를 쓰던 형식 요소 ${rc.length}개를 다시 본다. 코어·구조 간격·층고가 모두 걸린다. 범위 쪼개기가 쓰는 칸을 복사해 업무 코어가 주거를 쓰는 것으로 남으므로, 칠하기 뒤에는 알림을 내고 사람이 쓰는 칸을 고르게 해야 한다.`,
    '경계 꼴 여섯 가운데 셋은 지금 적히고, 흐리기는 면적이 미정으로 남고, 빈 곳 함께 쓰기와 파내기는 적을 칸이 없다. 한 매스 안의 세로 나누기는 층고 열이 하나뿐이라 막힌다. 매스를 나눈 정도는 매스 수만으로 못 재고, 함께 씀과 경계 일치를 더해야 한 매스 안의 차이가 잡힌다.',
    '남은 일은 쓰는 칸을 시애틀처럼 큰 사례의 기록으로 다시 펼쳐 보는 것과, 덩어리 안에 레벨 열을 여럿 두는 표기를 시험하는 것이다. 구조 간격과 설비 층은 사례 자료가 없어 이번에 채우지 못했다.',
  ],
  limitations: [
    'OMA 국립도서관 안, 쥐시외 안 프로젝트 쪽, 위키백과 시애틀 중앙도서관 쪽은 이번 실행에서 열지 못했다(접속 허가가 나지 않음). 국립도서관 안은 #98 이 원문 확인한 한 문장에 기댔고 빈 곳의 수·모양은 추정이다.',
    '사례 단면은 개념 단면이다. 층수, 높이, 6 m 높이 차, 50피트 거실 같은 공개 수치만 맞추고 플랫폼 길이, 블록이 밀리는 높이, 코어 자리, 탑마다 용도는 추정이다.',
    '사례의 구조 간격과 설비 층은 확인하지 못해 표 2 에 "모름"으로 남겼다. 국내 법령은 법령 미러 사이트에서 읽었고(2차자료), 주택건설기준 규정이 걸리는 사업 규모(사업계획승인 대상)는 확인하지 않았다. 방화구획·주차 같은 다른 조항은 보지 않았다.',
    '층고(4.5·3.9·2.9 m), 격자 8 m, 벽 줄 4 m, 전이 판 1.2 m, 깊이 16 m 는 시험값이다. 다양성 축 값은 이 시험값과 그림 7 의 네 안에 묶여 있다.',
    '쓰는 칸, 설비 놓기, 판 놓기의 전이 역할은 이 카드의 시험 표기이고 스키마가 아니다.',
  ],
  next: [
    '형식 요소의 쓰는 범위 칸 시험: 시애틀 중앙도서관과 무지개떡 셋을 기록으로 적고 용도 바꾸기·빈 곳 함께 쓰기를 다시 펼친다.',
    '레벨 범위 v0: 한 덩어리 안에 층고가 다른 레벨 열을 여럿 두는 표기(세로 나누기, 플랫폼 사이 층, 이어진 바닥)를 시험한다.',
  ],
  sources: [
    { id: 'S1', title: '회의록 meetings/2026-12-22-evening.md', kind: '원전' },
    { id: 'S2', title: 'ADR-0051 기능의 범위와 형식의 범위를 따로 적고, 이음은 매스가 여럿일 때만', kind: '표준' },
    { id: 'S3', title: 'ADR-0042 형식은 범위가 붙은 기록으로 적는다', kind: '표준' },
    { id: 'S4', title: 'R-2026-12-23-diagram-view (#108) 보고서와 ADR-0059', kind: '원전' },
    { id: 'S5', title: 'ADR-0046 기운 슬래브·벽, 이어지는 바닥', kind: '표준' },
    { id: 'S6', title: 'ADR-0045 코어 축은 자리와 수 두 칸, 접합부는 관계로', kind: '표준' },
    { id: 'S7', title: 'ADR-0054 평가 층 (R-2026-12-22-evaluation-layers-kpi, #95)', kind: '표준' },
    { id: 'S8', title: 'R-2026-12-21-mass-forms (#98) C17, 원 출처 OMA, Très Grande Bibliothèque', url: 'https://www.oma.com/projects/tres-grande-bibliotheque', kind: '원전' },
    { id: 'S9', title: 'R-2026-12-21-section-forms (#101) C37·C38, 원 출처 OMA Kunsthal · Kunsthal Rotterdam', url: 'https://www.oma.com/projects/kunsthal', kind: '원전' },
    { id: 'S10', title: 'OMA, Seattle Central Library (설계자 프로젝트 설명)', url: 'https://www.oma.com/projects/seattle-central-library', kind: '원전' },
    { id: 'S11', title: 'e-architect, Seattle Public Library Architecture: OMA', url: 'https://www.e-architect.com/seattle/seattle-public-library', kind: '해설' },
    { id: 'S12', title: 'The Seattle Public Library, Central Library architecture (운영자 설명)', url: 'https://www.spl.org/hours-and-locations/central-library/central-library-highlights/central-library-architecture', kind: '원전' },
    { id: 'S13', title: 'City of Seattle, Green Building case study: Central Library (PDF)', url: 'https://www.seattle.gov/Documents/Departments/OSE/GB-City-Case-CentralLibrary.pdf', kind: '원전' },
    { id: 'S14', title: 'Dezeen, OMA completes De Rotterdam "vertical city" complex (2013-11-21, OMA 글 인용 포함)', url: 'https://www.dezeen.com/2013/11/21/oma-completes-de-rotterdam-vertical-city-complex/', kind: '해설' },
    { id: 'S15', title: 'World-Architects, De Rotterdam (OMA 프로젝트 글)', url: 'https://world-architects.com/en/projects/view/de-rotterdam', kind: '해설' },
    { id: 'S16', title: '주택건설기준 등에 관한 규정 제12조(주택과의 복합건축), 현행 2026.09.08 (법령 미러 nepla)', url: 'https://www.nepla.ai/law/%EC%A3%BC%ED%83%9D%EA%B1%B4%EC%84%A4%EA%B8%B0%EC%A4%80%20%EB%93%B1%EC%97%90%20%EA%B4%80%ED%95%9C%20%EA%B7%9C%EC%A0%95', kind: '해설' },
    { id: 'S17', title: '상부벽식-하부골조 복합구조물의 효율적 해석 (KoreaScience 초록)', url: 'https://koreascience.kr/article/JAKO200211921390090.view', kind: '논문' },
    { id: 'S18', title: 'R-2026-12-18-req-room-key (#82) 물림 규칙: 쪼개기 복사', kind: '원전' },
    { id: 'S90', title: '이 보고서의 계산: mix.mjs, figs.mjs, gen.mjs, results.json', kind: '도면' },
    { id: 'S91', title: '작성자의 판단과 기억 (검증 필요)', kind: '해설' },
  ],
  claims: [
    { id: 'C1', claim: '책임자는 12-22 회의에서 섞인 건물이 이음이 아니게 될 수도 있고 램은 하나의 덩어리로 해결하기도 한다고 말했다.', source: 'S1', locator: '3절 #92 섞인 건물과 이음', quote: '사실 이음이 아니게 될 수도 있는 거 아냐? 램은 하나의 덩어리로 해결하기도 하고..', grade: '원문확인', verifier: 'research (회의록)' },
    { id: 'C2', claim: '12-22 결정은 기능의 범위와 형식의 범위를 따로 적고, 한 매스로 갈지 쪼갤지는 기본을 두지 않으며, 이음은 매스가 여럿일 때만 적는 것이다.', source: 'S2', locator: '결정 2 (D-145)', quote: '', grade: '원문확인', verifier: 'research (ADR)' },
    { id: 'C3', claim: '책임자는 매스를 모놀리식하게 갈지 쪼갤지를 MAP-Elites 로 판단하게 하거나 사람이 스케치하는 것을 제안했다.', source: 'S1', locator: '3절 덧붙임', quote: '매스를 모놀리식하게 갈지 쪼갤지 여러 가능성을 map elites로 또 판단하게 하는 것도 좋기는 할 듯', grade: '원문확인', verifier: 'research (회의록)' },
    { id: 'C4', claim: '책임자는 매스 다이어그램 위에 프로그램을 얹는 "무지개떡" 다이어그램을 말했다.', source: 'S1', locator: '4절 매스 + 프로그램 다이어그램', quote: '매스 다이어그램 위에 프로그램을 얹어서 무지개떡을 만드는 식의...', grade: '원문확인', verifier: 'research (회의록)' },
    { id: 'C5', claim: '형식 기록 한 줄은 형식 이름 + 걸리는 범위(건물·동·날개·층·구역) + 액션 문장이다.', source: 'S3', locator: '결정 1 (D-117)', quote: '', grade: '원문확인', verifier: 'research (ADR)' },
    { id: 'C6', claim: '프로그램 다이어그램의 층 칠하기는 범위 쪼개기 + 정하기로 펼치는 줄임말이고, 같은 용도의 이웃 범위는 자동으로 합치지 않는다.', source: 'S4', locator: 'ADR-0059 결정 1 (D-166), #108 표 4 E1', quote: '', grade: '원문확인', verifier: 'research (ADR)' },
    { id: 'C7', claim: '#108 에서 경계 흐리기(범위 늘리기)는 한 층을 두 범위가 덮게 해 면적 KPI 를 미정으로 만들었고, 한 층 안 나누기와 위쪽 줄이기(변 옮기기)는 기록 끝에 붙어 적혔다.', source: 'S4', locator: '#108 표 4 E4·E6·E8, 표 5', quote: '', grade: '원문확인', verifier: 'research (보고서)' },
    { id: 'C8', claim: '#108 에서 여러 층을 뚫는 빈 곳(비우기)은 메우는 반대 동사가 없었다.', source: 'S4', locator: '#108 표 4 E7', quote: '', grade: '원문확인', verifier: 'research (보고서)' },
    { id: 'C9', claim: '슬래브에 윗면 높이 칸과 걸친 레벨 범위(이어지는 바닥)를 더하기로 했다.', source: 'S5', locator: '결정 1 (D-125)', quote: '', grade: '원문확인', verifier: 'research (ADR)' },
    { id: 'C10', claim: '코어 축은 자리와 수 두 칸이고, 접합부는 값이 아니라 "코어 C 가 접합부 J 위에 있다"는 관계로 적는다.', source: 'S6', locator: '결정 1 (D-123)', quote: '', grade: '원문확인', verifier: 'research (ADR)' },
    { id: 'C11', claim: '평가 값은 거르기·알림·점수·다양성 축 네 층에 두고, 다양성 축은 방향이 없는 값으로 MAP-Elites 의 특징 차원에 해당하며, 한 판에서 한 값은 한 층에만 쓴다.', source: 'S7', locator: 'ADR-0054 결정 1·2, #95 2절', quote: '', grade: '원문확인', verifier: 'research (ADR)' },
    { id: 'C12', claim: 'OMA 는 국립도서관 안을 속이 찬 정보 덩어리로 보고 공공 공간을 파낸 빈 곳으로 만들었다.', source: 'S8', locator: '작품 설명 (#98 C17 재인용)', quote: 'from which voids are carved to create public spaces', grade: '원문확인', verifier: '#98 (페이지 열람). 이번 실행은 접속 못 함' },
    { id: 'C13', claim: '국립도서관 안의 빈 곳은 다섯 남짓이고 높이와 모양이 제각각이며, 승강기 줄이 덩어리를 꿴다.', source: 'S91', locator: '', quote: '', grade: '추정', verifier: '' },
    { id: 'C14', claim: 'OMA 는 시애틀 중앙도서관의 기능을 다섯 플랫폼과 네 개의 흐르는 "사이" 면에 배열했고, 이것이 건물의 각진 꼴을 정한다고 쓴다.', source: 'S10', locator: '프로젝트 설명 본문', quote: 'arranged across five platforms and four flowing "in between" planes', grade: '원문확인', verifier: 'research (이번 실행, 페이지 열람)' },
    { id: 'C15', claim: '시애틀 중앙도서관의 플랫폼은 안정 다섯과 불안정 넷으로 나뉘고, 플랫폼 사이 공간은 사서가 안내하는 "거래소"처럼 쓰인다.', source: 'S11', locator: '프로젝트 글', quote: 'five of stability, and four of instability', grade: '2차자료', verifier: 'research (이번 실행)' },
    { id: 'C16', claim: '시애틀 중앙도서관은 11층이고 책 나선은 6층에서 9층까지 이어진 휠체어 접근 가능한 길이다.', source: 'S12', locator: 'Central Library Architecture 본문', quote: 'a continuous, wheelchair-accessible run from Levels 6 through 9', grade: '원문확인', verifier: 'research (이번 실행, 페이지 열람)' },
    { id: 'C17', claim: '시애틀 중앙도서관 3층 거실은 5번가 쪽에 있고 높이가 50피트에 이른다.', source: 'S12', locator: 'Central Library Architecture 본문', quote: 'a towering Level 3 living room along Fifth Avenue that reaches 50 feet in height', grade: '원문확인', verifier: 'research (이번 실행, 페이지 열람)' },
    { id: 'C18', claim: '시애틀 중앙도서관의 외피는 유리와 철의 다이아몬드 꼴 하나다.', source: 'S12', locator: 'Central Library Architecture 본문', quote: 'a distinctive diamond-shaped exterior of glass and steel', grade: '원문확인', verifier: 'research (이번 실행, 페이지 열람)' },
    { id: 'C19', claim: '시애틀 중앙도서관 건물의 코어는 구조 콘크리트를 칠하거나 봉해 마감으로 쓴다.', source: 'S13', locator: '재료 절', quote: 'In the core of the building, the structural concrete is painted or sealed', grade: '원문확인', verifier: 'research (이번 실행, 문서 열람)' },
    { id: 'C20', claim: '시애틀 중앙도서관의 수직 코어는 플랫폼들을 함께 꿰는 하나의 묶음이고, 플랫폼 높이와 길이는 그림 2 의 근사와 비슷하다.', source: 'S91', locator: '', quote: '', grade: '추정', verifier: '' },
    { id: 'C21', claim: '시애틀 중앙도서관은 경사진 땅에서 4번가와 5번가 두 쪽에 출입이 있다.', source: 'S91', locator: '', quote: '', grade: '추정', verifier: '' },
    { id: 'C22', claim: 'OMA 는 쿤스트할에서 기운 바닥판과 촘촘한 경사로들이 홀과 전시실을 끊김 없이 잇는다고 적는다.', source: 'S9', locator: '프로젝트 설명 (#101 C37 재인용)', quote: 'Sloping floor planes and a series of tightly organized ramps provide seamless connection', grade: '원문확인', verifier: '#101 (페이지 열람)' },
    { id: 'C23', claim: '쿤스트할을 가로지르는 경사로는 6 m 높이 차를 건너 뮤지엄파크와 제방길을 잇고, 이어진 경사로가 전시 공간을 감아 오른다.', source: 'S9', locator: 'Kunsthal About the building 본문 (#101 C38 재인용)', quote: '', grade: '원문확인', verifier: '#101 (페이지 열람)' },
    { id: 'C24', claim: '드 로테르담은 사무, 주거, 호텔·회의, 식당·카페를 담은 겹친 블록이 세 탑을 이루고 세 탑이 로비와 공공 공간이 있는 기단 하나를 함께 쓴다.', source: 'S14', locator: '기사 본문', quote: 'Overlapping blocks form the three towers that all share a plinth', grade: '원문확인', verifier: 'research (이번 실행, 페이지 열람)' },
    { id: 'C25', claim: '드 로테르담의 프로그램은 사무 72,000 ㎡, 주거 240호, 호텔 278실과 회의·식당 19,000 ㎡, 상업·여가, 주차 약 650대로 합 약 162,000 ㎡ 다.', source: 'S14', locator: '기사 끝 OMA 프로그램 목록', quote: '', grade: '원문확인', verifier: 'research (이번 실행, 페이지 열람)' },
    { id: 'C26', claim: '드 로테르담의 탑은 44층 150 m 로 오르고 너비가 100 m 를 넘으며, 층 면적은 높이 내내 거의 같다.', source: 'S14', locator: '기사 본문과 OMA 글', quote: 'remain roughly the same floor area for the entirety of the building', grade: '원문확인', verifier: 'research (이번 실행, 페이지 열람)' },
    { id: 'C27', claim: '드 로테르담은 수직 도시로 구상되었고, 사무·호텔·주거 로비가 높인 긴 홀인 기단 안에 있다.', source: 'S15', locator: '프로젝트 글', quote: 'lobbies for the offices, hotel, and apartments are located in the plinth', grade: '원문확인', verifier: 'research (이번 실행, 페이지 열람)' },
    { id: 'C28', claim: '드 로테르담의 서쪽 탑은 주거, 가운데 탑은 호텔과 사무, 동쪽 탑은 사무이고, 탑마다 코어가 따로 있다.', source: 'S91', locator: '', quote: '', grade: '추정', verifier: '' },
    { id: 'C29', claim: '주택과 주택 외의 시설을 같은 건축물로 지으면 주택의 출입구·계단·승강기 등을 주택 외의 시설과 분리된 구조로 해야 한다.', source: 'S16', locator: '제12조 제2항', quote: '주택의 출입구ㆍ계단 및 승강기등을 주택외의 시설과 분리된 구조로 하여야 한다', grade: '2차자료', verifier: 'research (법령 미러, 국가법령정보센터 원문 미확인)' },
    { id: 'C30', claim: '같은 항 단서는 50층 이상이거나 높이 150 m 이상인 복합건축물에서 승인권자가 인정한 숙박시설과 공연장을 분리 요건에서 뺀다.', source: 'S16', locator: '제12조 제2항 단서', quote: '', grade: '2차자료', verifier: 'research (법령 미러)' },
    { id: 'C31', claim: '국내 주상복합 건물은 상부를 전단벽 구조, 하부를 라멘 구조로 짓는 경우가 많다.', source: 'S17', locator: '국문 초록', quote: '상부는 전단벽 구조, 하부는 라멘구조로 구성되는 경우가 많으며', grade: '2차자료', verifier: 'research (초록만 열람)' },
    { id: 'C32', claim: '시험 건물의 층고(상가 4.5, 업무 3.9, 주거 2.9 m), 격자 8 m, 벽 줄 4 m, 전이 판 1.2 m, 깊이 16 m 는 흔한 값을 흉내 낸 시험값이다.', source: 'S91', locator: '', quote: '', grade: '추정', verifier: '' },
    { id: 'C33', claim: '용도 경계가 바뀌면 방화구획과 피난 경로를 다시 봐야 한다.', source: 'S91', locator: '', quote: '', grade: '추정', verifier: '' },
    { id: 'C34', claim: '범위를 쪼개면 그 범위를 가리키던 값은 두 조각에 복사된다(물림 = 쪼개기 복사).', source: 'S18', locator: '#82 요약', quote: '', grade: '원문확인', verifier: 'research (보고서)' },
    { id: 'C40', claim: `계산: 무지개떡 기록은 17줄(매스 1, 기능 범위 3, 형식 요소 12)이고 펼치면 기능 범위 3, 형식 요소 ${before.forms.length} 이다.`, source: 'S90', locator: 'mix.mjs LOG, results.json before', quote: '', grade: '원문확인', verifier: 'gen.mjs' },
    { id: 'C41', claim: `계산: 무지개떡의 어긋남은 지나감 ${passCount}(C1·S1 이 1~3층, D1·D2 가 1층), 함께 씀 ${shareCount}(G1·C2·X1 이 1|2 경계, E2 가 3|4 경계를 넘음)이다.`, source: 'S90', locator: 'results.json mismatches', quote: '', grade: '원문확인', verifier: 'gen.mjs' },
    { id: 'C42', claim: `계산: 3층을 업무 → 주거로 바꾸면 줄 2개가 붙고 다시 검사할 형식 요소는 ${rc.length}개(코어 2, 구조 간격, 층고, 설비 2, 출입구, 외피)이며, 쪼개기 복사로 C2·D2 가 주거 F2b 를 쓰는 것으로 남는다. 층고를 2.9 m 로 낮추면 위 4개 층이 1 m 내려온다.`, source: 'S90', locator: 'results.json recheck', quote: '', grade: '원문확인', verifier: 'gen.mjs' },
    { id: 'C43', claim: `계산: 같은 프로그램(2,688 ㎡)의 네 안에서 함께 씀 H 는 ${A.A.H}, ${A.B.H}, ${A.C.H}, ${A.D.H}, 경계 일치 B 는 ${A.A.B}, ${A.B.B}, ${A.C.B}, ${A.D.B}, 외피 비는 ${A.A.skin}, ${A.B.skin}, ${A.C.skin}, ${A.D.skin} 이다. B 안은 업무·주거 층고가 달라 덩어리 하나의 층고 칸으로 적히지 않는다.`, source: 'S90', locator: 'results.json axes', quote: '', grade: '원문확인', verifier: 'gen.mjs' },
    { id: 'C44', claim: `계산: 기단 하나 위의 탑 둘(C)은 땅에서 맞닿은 덩어리로 세면 매스 ${A.C.Mground}, 1층 위에서 세면 ${A.C.Mtower} 이다.`, source: 'S90', locator: 'results.json axes.C', quote: '', grade: '원문확인', verifier: 'gen.mjs' },
    { id: 'C45', claim: `판정: 경계 꼴 여섯 가운데 적힘 ${bState.적힘}(쌓기·나누기·밀기), 일부 ${bState.일부}(흐리기), 막힘 ${bState.막힘}(빈 곳 함께 쓰기·파내기)이다.`, source: 'S90', locator: 'results.json boundary', quote: '', grade: '원문확인', verifier: 'gen.mjs (판정은 작성자)' },
    { id: 'C50', claim: '나눔과 함께 씀은 기능 범위의 속성이 아니라 형식 요소가 어느 기능 범위를 쓰는지의 관계이므로, 형식 요소 줄의 쓰는 범위 칸으로 적는 것이 맞다.', source: 'S91', locator: '', quote: '', grade: '추정', verifier: '' },
    { id: 'C51', claim: '용도가 바뀐 범위를 쓰던 형식 요소에는 알림을 내고 쓰는 칸을 사람이 고르게 하는 것이 맞다.', source: 'S91', locator: '', quote: '', grade: '추정', verifier: '' },
    { id: 'C52', claim: '매스를 나눈 정도는 매스 수 하나보다 함께 씀과 경계 일치를 함께 쓸 때 한 매스 안의 차이까지 잡힌다.', source: 'S91', locator: '', quote: '', grade: '추정', verifier: '' },
  ],
  figures: [],
};

data.figures = [F1(), F2(before), F3(before), F4(before), F5(), F6(before, after), F7(AX), F8()];

// 등급 수를 요약에 맞춘다
const g = data.claims.reduce((t, c) => ({ ...t, [c.grade]: (t[c.grade] || 0) + 1 }), {});
data.summary[4] = `주장 ${data.claims.length}개: 원문확인 ${g.원문확인 || 0}(저장소 문서와 우리 계산 포함) / 2차자료 ${g['2차자료'] || 0} / 추정 ${g.추정 || 0}. OMA 국립도서관·쥐시외 쪽과 위키백과는 이번 실행에서 열지 못했다.`;
console.log('등급', g, '검사', checks.filter((c) => c.ok).length + '/' + checks.length);

writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
