#!/usr/bin/env node
// #200 생성: #175 생성기의 매스 둘 × 회의 종합의 여덟 태도(schemes.mjs) → 그림(figs.mjs), 짝 빈도(#183 cases8.json 에서 셈),
// 자리 표, 글 → data.json, 그리고 고르는 화면 pick.html(pick.mjs).
// 사용: node research/reports/2027-01-02-facade-attitudes-on-masses/gen.mjs && node scripts/report/build.mjs research/reports/2027-01-02-facade-attitudes-on-masses
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MASSES, ATT, KEYS, scheme, mix, BLEND, FREQ, RARE, SECTIONS, secDims, GEN, LOT } from './schemes.mjs';
import { massFig, attFig, freqFig, rareFig, pairFig, sectionFig } from './figs.mjs';
import { RULE } from '../2027-01-01-mass-generator-v2/gen2.mjs';
import { pickHtml } from './pick.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r1 = (x) => +x.toFixed(1), r2 = (x) => +x.toFixed(2);
const SESSION = 'https://claude.ai/code/session_012YfDubSLtpKteYZT5YSrjy';

// ---- 짝 빈도: #183 의 cases8.json(입면 여덟 장 216채)에서 한 채에 함께 적힌 태도(att + also)를 센다
const C8 = JSON.parse(readFileSync(join(DIR, '../2027-01-01-facade-as-mass-operation/cases8.json'), 'utf8'));
const NAME = Object.fromEntries(KEYS.map((k) => [ATT[k].n, k]));
const cnt = {};
for (const a of KEYS) for (const b of KEYS) if (a < b) cnt[`${a}+${b}`] = 0;
for (const r of C8.rows) { const s = [...new Set([r.att, ...(r.also ?? [])])].map((n) => NAME[n]).filter(Boolean); for (const a of s) for (const b of s) if (a < b) cnt[`${a}+${b}`]++; }
const key = (a, b) => [a, b].sort().join('+');
const freqKeys = new Set(FREQ.map(([a, b]) => key(a, b))), rareKeys = new Set(RARE.map(([a, b]) => key(a, b)));
const sorted = Object.entries(cnt).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
// 고른 짝이 정말 맨 위 셋·맨 아래 셋인지 확인한다(손으로 고른 것이 셈과 어긋나면 멈춘다)
if (sorted.slice(0, 3).some(([k]) => !freqKeys.has(k)) || sorted.slice(-3).some(([k]) => !rareKeys.has(k))) throw new Error('자주·드문 짝이 셈과 다르다: ' + JSON.stringify(sorted));
const short = { order: '정갈', screen: '스크린', weight: '무거움', clear: '투명', volume: '볼륨', surface: '표면', plan: '평면 이음', struct: '구조' };
const pairs = sorted.map(([k, n]) => { const [a, b] = k.split('+'); return { a: short[a], b: short[b], n, shared: ATT[a].hold === ATT[b].hold, tag: freqKeys.has(k) ? 'freq' : rareKeys.has(k) ? 'rare' : '' }; });
const sh = pairs.filter((p) => p.shared), ns = pairs.filter((p) => !p.shared), mean = (l) => r1(l.reduce((s, p) => s + p.n, 0) / l.length);
const shRare = pairs.filter((p) => p.tag === 'rare' && p.shared).length, shFreq = pairs.filter((p) => p.tag === 'freq' && p.shared).length;

// ---- 잰 값(우리 안, 예시 치수)
const [P0, T0] = MASSES, upN = 3;
const Wf = P0.x1 - P0.x0, Df = P0.yB - P0.front[1];
const lossWeight = r1((0.6 - 0.3) * 2 * (Wf + Df) * upN); // 벽 두께 0.3 → 0.6 m 로 늘 때 위층 바닥 손실(네 면)
const lossVolume = r1((P0.x1 - P0.vr.a) * 2.4 * 2);
const lossPlan = r1(2.0 * 4 * P0.P * upN), over15 = r1(0.5 * 4 * P0.P * upN);
const lossStruct = r1(0.9 * Wf * upN);
const stalls = P0.cars.map(([x, , w]) => [x + w / 2 - RULE.car[0] / 2, x + w / 2 + RULE.car[0] / 2]);
const bayX = P0.x0 + 4 * P0.P, colHalf = 0.375, hit = stalls.some(([a, b]) => bayX + colHalf > a + 1e-6 && bayX - colHalf < b - 1e-6);
const spare = r2(P0.vr.b - P0.vr.a - 2 * RULE.car[0]);

// ---- 출처
const SOURCES = [
  { id: 'S1', title: '#175 매스 초안 생성기 v2 (gen2.mjs, main)', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2027-01-01-mass-generator-v2/gen2.mjs', kind: '기록' },
  { id: 'S2', title: '#183 입면 여덟 장 사례표 (cases8.json, main)', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2027-01-01-facade-as-mass-operation/cases8.json', kind: '기록' },
  { id: 'S3', title: '1/1 회의 입면 종합 (meetings/2027-01-01-facade-synthesis/models.mjs, main)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2027-01-01-facade-synthesis/models.mjs', kind: '기록' },
  { id: 'S4', title: '책임자 메모 (ops/owner-notes.md, 01-01 줄)', url: 'https://github.com/lvnovrthts/archlang/blob/main/ops/owner-notes.md', kind: '기록' },
  { id: 'S5', title: '#196 액션 카드 v0 (actions.json, 카드 브랜치)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-196-action-relation-graph/research/reports/2027-01-02-action-relation-graph', kind: '기록' },
  { id: 'S6', title: '#200 카드 본문', url: 'https://github.com/lvnovrthts/archlang/issues/200', kind: '기록' },
  { id: 'S7', title: '#182 매스 조작 엮음 기록 (links.mjs, main)', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2027-01-01-mass-operation-combos/links.mjs', kind: '기록' },
  { id: 'S8', title: '#183 겉의 조작 사전 v0 (dict.mjs, main)', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2027-01-01-facade-as-mass-operation/dict.mjs', kind: '기록' },
  { id: 'S9', title: '작성자의 기억(법령·구법 값, 원문 미확인)', kind: '기억' },
];
const CL = [
  ['hyp', '카드는 섞는 규칙의 가설을 "붙드는 것이 서로 다르면 섞이고, 같은 선을 다투면 하나가 다른 하나의 선을 이어받아야 한다"로 적었다.', 'S6', '배경', '붙드는 것이 서로 다르면 섞이고, 같은 선을 다투면 하나가 다른 하나의 선을 이어받아야 한다', '원문확인'],
  ['owner', '책임자는 12-31 에 입면의 디자인이나 재료·구법에서 재미를 볼 수 있다고 말했다.', 'S6', '배경', '입면의 디자인이나 재료/구법에서 재미를 볼 수도 있는 거잖아', '원문확인'],
  ['gen', `#175 생성기는 회의의 300㎡ 땅(15 × 20 m, 남쪽 도로 6 m)에 조작마다 한 안씩 ${GEN.schemes.length}안을 내고, 거른 조작은 ${GEN.skipped.length}개다.`, 'S1', 'LOTS[0], generate()', '', '원문확인'],
  ['plain', `"네모 그대로" 안은 폭 ${r2(Wf)} m, 깊이 ${r2(P0.yB - P0.front[0])} m, ${P0.L.length - 1}층, 연면적 ${P0.gfa}㎡, 높이 ${P0.h} m 이고, 층 높이는 1층 ${RULE.levels[1]} m, 위층 ${r2(RULE.levels[2] - RULE.levels[1])} m 다.`, 'S1', 'RULE.levels, generate() 결과(plain)', '', '원문확인'],
  ['park', `1층은 동쪽 ${r2(P0.vr.b - P0.vr.a)} × ${r2(P0.vr.y1 - P0.front[0])} m 를 비워 ${P0.N}대를 두 대씩 앞뒤로 두고, 비운 폭은 주차 칸 폭 ${RULE.car[0]} m 두 개에 ${spare} m 를 더한 값이다.`, 'S1', 'parkPlan(), voidRect()', '', '원문확인'],
  ['terrace', `"볕 계단" 안은 같은 바닥에서 3층과 4층을 길 쪽에서 3.0 m 씩 물려 연면적 ${T0.gfa}㎡ 다.`, 'S1', 'OPS terrace, generate() 결과', '', '원문확인'],
  ['road', `생성기는 도로 쪽으로 ${RULE.roadSet} m, 이웃 땅 쪽으로 ${RULE.sideSet} m 띄우며, 두 값은 회의 값과 민법 제242조를 따른 추정값이라고 적었다.`, 'S1', 'RULE.roadSet, RULE.sideSet 주석', '', '원문확인'],
  ['stall', `주차 칸은 ${RULE.car[0]} × ${RULE.car[1]} m 이고, 생성기는 이 값을 주차장법 시행규칙 제3조에서 가져왔다고 적었다(원 법령은 #175 가 2차자료로 확인).`, 'S1', 'RULE.car 주석', '', '2차자료'],
  ['cases', `#183 의 사례표는 입면 여덟 장(#187~#194)의 ${C8.rows.length}채를 모았고, 채마다 주 태도 하나(att)와 곁 태도(also)를 적었다.`, 'S2', 'rows[].att, rows[].also', '', '원문확인'],
  ['freq', `${C8.rows.length}채에서 한 채에 함께 적힌 태도 짝 28개 가운데 가장 잦은 셋은 ${pairs.slice(0, 3).map((p) => `${p.a} + ${p.b}(${p.n}채)`).join(', ')} 이다.`, 'S2', 'gen.mjs 의 짝 셈', '', '원문확인'],
  ['rare', `가장 드문 셋은 ${pairs.slice(-3).map((p) => `${p.a} + ${p.b}(${p.n}채)`).join(', ')} 이다.`, 'S2', 'gen.mjs 의 짝 셈', '', '원문확인'],
  ['say', '1/1 회의 종합은 같은 덩어리에 여덟 태도를 세 손씩 입혔다. 예를 들어 스크린은 "벽을 걷는다 → 1 m 앞에 겹을 건다 → 살 간격만 바꾼다"다.', 'S3', 'a1~a8 의 칸 제목', '', '원문확인'],
  ['table', '책임자는 01-01 에 각 층위를 조사할 때 처음부터 자리를 염두에 두자고 했고, 이것이 자리 표(받는 자리·하는 일·내놓는 자리·말)가 되었다.', 'S4', '01-01 줄(45행)', '각 층위를 팔 때 애초에 이걸 염두에 두고 조사하게끔 하는 게 맞을 것 같다', '원문확인'],
  ['places', '#196 의 액션 카드 v0 는 옆면, 지붕 면, 턱 면*, 몸 아래*, 창 둘레 면*, 발코니 면*, 겹 앞 틈*, 돋운 띠* 같은 자리 이름을 쓰고, 사람이 앉는 곳(앉는 자리)은 붙을 자리가 아니라고 적었다.', 'S5', 'actions.json places', '', '원문확인'],
  ['links', '#182 는 두 조작의 관계를 이어받음(앞 것이 만든 것 위에서 일한다), 대비, 따로 셋으로 적었다.', 'S7', 'links.mjs 머리 주석', '', '원문확인'],
  ['depth', '#183 의 사전은 창 물리기 깊이를 +0.2 ~ +1.1 m, 띠·벽기둥 돋우기를 −0.02 ~ −0.3 m 로 모았다.', 'S8', 'ENTRIES E2, E7', '', '원문확인'],
  ['balc', '발코니(노대)는 외벽에 접한 길이에 1.5 m 를 곱한 넓이를 넘는 몫만 바닥면적에 넣는다(건축법 시행령 제119조, 원문 미확인).', 'S9', '', '', '추정'],
  ['window', '이웃 땅 경계에서 2 m 안에 이웃 집 안을 볼 수 있는 창을 내면 차면시설을 해야 한다(민법 제243조, 원문 미확인).', 'S9', '', '', '추정'],
  ['height', '주차장의 유효 높이는 2.1 m 이상이어야 한다(주차장법 시행규칙 제6조, 원문 미확인).', 'S9', '', '', '추정'],
  ['wall', '벽 단면의 켜 값(벽돌 0.19 m, 단열 0.1 m, RC 벽 0.2~0.3 m, 바닥판 0.25 m, 보 0.55 m)은 흔한 값이며 이 안을 위해 고른 예시다.', 'S9', '', '', '추정'],
];
const claims = CL.map(([k, claim, source, locator, quote, grade], i) => ({ key: k, id: `C${i + 1}`, claim, source, locator, quote, grade, verifier: 'Claude(#200)' }));
const c = Object.fromEntries(claims.map((q) => [q.key, q.id]));
const g = claims.reduce((a, q) => ({ ...a, [q.grade]: (a[q.grade] ?? 0) + 1 }), {});

// ---- 자리 표(안마다). 한 안에 줄 여럿
const placeTable = (M, cap) => ({ table: { caption: cap, head: ['안', '받는 자리', '하는 일', '내놓는 자리', '말'], rows: KEYS.flatMap((k, i) => scheme(k, M).rows.map((r, j) => [j ? '' : `${M.id === 'plain' ? 'a' : 'b'}${i + 1} ${ATT[k].n}`, ...r])) } });

// ---- 그림
const F = {};
const add = (f) => { F[f.id] = f; return f.id; };
add(massFig('F1', `생성기가 낸 매스 둘과 그 매스가 내놓은 자리. (a) 네모 그대로: 폭 ${r2(Wf)} m, 4층, 1층 동쪽을 주차 ${P0.N}대로 비웠다. (b) 볕 계단: 3·4층을 길 쪽에서 3.0 m 씩 물려 턱 면* 둘이 생긴다. 남쪽(화면 오른쪽)이 길, 서쪽(왼쪽)이 이웃 땅이다 [${c.plain}][${c.park}][${c.terrace}].`));
const capAtt = {
  order: `정갈한 질서. 생성기의 주차 폭 5.6 m 를 칸 둘로 읽어 길 쪽 면 14 m 를 ${r2(P0.P)} m 다섯 칸으로 가르고, 층선과 칸선에 0.12 m 띠를 돋운다. (b)에서 띠는 턱마다 끊겨 층마다 제 얼굴을 갖는다. 파랑이 이 태도가 한 일.`,
  screen: `스크린. 칸마다 벽을 걷어 유리로 두고 1.0 m 앞에 0.08 m 살을 건다. (a)의 겹은 길 쪽 띄움 ${RULE.roadSet} m 를 다 쓰고 땅 경계선에 선다. (b)는 겹이 턱 면* 위에 서서 띄움 안으로 들어온다 [${c.road}].`,
  weight: '무거움. 0.6 m 벽에 창을 셋만 크게 내고 유리를 벽 두께만큼 물린다. 비운 1층은 덩어리 밑의 가장 큰 구멍으로 읽힌다. (b)는 층마다 구멍이 하나씩이라 셋이 계단을 따라 흩어진다.',
  clear: '투명. 바깥 선에는 유리만 두고 기둥을 1.0 m 안으로, 계단을 뒤로 옮긴다. 서쪽 면은 이웃 땅에서 0.5 m 라 막은 벽으로 둔다. (b)에서는 턱이 곧 유리 상자의 지붕이 된다.',
  volume: `볼륨. 비운 1층의 서쪽 선(x = ${P0.vr.a})을 위로 이어 주차 위 모서리를 3·4층에서 2.4 m 판다. 2층에는 창 하나만 1.2 m 내민다. (b)는 계단 위에서 한 번 더 판 꼴이다.`,
  surface: '표면의 통제와 변형. 1.4 × 1.1 m 조각을 깔고 내민 깊이만 0.06~0.40 m 로 자리 따라 바꾼다. 창 자리에서 조각을 빼고, 1층(주차와 입구)에서 끊는다.',
  plan: '평면과 이어진 공간. 유리 선을 2.0 m 안으로 옮기고(다섯 칸 가운데 칸마다 번갈아 한 칸은 앞으로), 사이를 칸막이 벽으로 나눠 방처럼 쓴다. 바닥판 끝에는 여닫는 겹(투명 선)만 둔다.',
  struct: `구조의 표현. 칸선마다 기둥(0.75 → 0.45 m, 위로 갈수록 가늘게)과 0.55 m 보를 바깥 선에 두르고 유리를 0.9 m 뒤로 물린다. 1층 주차 칸 사이에는 칸선 기둥을 내릴 수 없어 2층 바닥에 0.9 m 전이보를 건다.`,
};
KEYS.forEach((k, i) => add(attFig(`F${i + 2}`, k, `${capAtt[k]} 치수는 우리 예시값이고, 말은 회의 종합의 세 손이다 [${c.say}].`)));
add(pairFig('F10', `입면 여덟 장 ${C8.rows.length}채에서 한 채에 함께 적힌 태도 짝 28개(셈: gen.mjs). 파랑 = 이 보고서가 섞은 자주 만난 짝 셋, 테두리 = 드문 짝 셋. 이름 뒤 점(·)은 우리 분류에서 두 태도가 같은 선을 붙드는 짝이다 [${c.freq}][${c.rare}].`, pairs));
add(freqFig('F11', `자주 만난 짝 셋을 네모 매스에 섞은 것. (a) 스크린 + 표면: 살이 곧 조각이 되어 살마다 깊이만 바꾼다. (b) 투명 + 구조: 바깥 뼈대 뒤에 유리만. (c) 무거움 + 정갈: 두꺼운 벽에 고른 칸의 깊은 창. 세 짝 모두 한쪽이 다른 쪽의 선을 그대로 쓴다 [${c.freq}].`));
add(rareFig('F12', ['order', 'screen'], `드문 짝 ① 정갈 + 스크린. (a) 이어받게 한 것: 스크린이 정갈의 칸선(2.8 m)과 층선에서 시작하고 끝난다. (b) 다투게 둔 것: 가르는 선이 칸선 밖(6.5 m)이고 스크린이 제 간격을 쓴다. 두 칸 모두 왼쪽이 정갈, 오른쪽이 스크린 [${c.rare}].`));
add(rareFig('F13', ['weight', 'screen'], `드문 짝 ② 무거움 + 스크린. (a) 이어받음: 겹이 무거운 벽의 칸선에서 시작한다. (b) 다툼: 벽의 구멍이 가르는 선에 잘린다. 왼쪽이 무거움, 오른쪽이 스크린 [${c.rare}].`));
add(rareFig('F14', ['weight', 'clear'], `드문 짝 ③ 무거움 + 투명. (a) 이어받음: 유리 상자가 무거운 벽의 칸선에서 시작하고 기둥이 같은 간격에 선다. (b) 다툼: 유리 상자가 칸선 밖에서 시작하고 기둥 간격이 벽의 창과 어긋난다. 왼쪽이 무거움, 오른쪽이 투명 [${c.rare}].`));
add(sectionFig('F15', ['order', 'screen', 'weight', 'clear'], `벽 단면 ①. 한 층(3.3 m), 왼쪽이 길. 굵은 칠 = 뼈대(바닥판·벽·기둥), 회색 = 벽 바깥, 파란 테두리 = 겹, 두 줄 = 유리. 치수는 바깥 선에서 유리까지와 겹에서 유리까지(m). 켜 값은 예시 [${c.wall}][${c.depth}].`));
add(sectionFig('F16', ['volume', 'surface', 'plan', 'struct'], `벽 단면 ②. (a) 볼륨은 판 벽 뒤 2.4 m 에 유리, (b) 표면은 조각이 0.06~0.40 m 사이를 오간다, (c) 평면 이음은 바닥판 끝의 여닫는 겹과 2.0 m 안의 유리, (d) 구조는 0.9 m 기둥·보 뒤의 유리 [${c.wall}].`));

// ---- 글
const d = (k) => secDims(k);
const abstract = `1/1 회의에서 같은 4층 덩어리에 여덟 태도를 입혀 본 것을, 이번에는 #175 생성기가 실제 땅(300㎡)에 낸 근생 매스 둘에 입혔다. 네모 그대로 한 매스와 위층을 계단처럼 물린 매스에 태도 여덟을 입혀 열여섯 안을 만들고, 1층 주차와 입구까지 그렸다. 같은 덩어리에서 정말 다른 건물이 나온다. 다만 태도마다 매스가 내놓은 자리 가운데 붙드는 곳이 다르다. 정갈과 구조는 주차 폭이 정한 칸선을, 스크린·무거움·투명·표면은 길 쪽 바깥 선을, 볼륨은 모서리와 턱을, 평면 이음은 바닥판을 붙든다. 작은 근생에서는 땅의 띄움(1 m)과 용적률 한도가 태도를 거른다. 겹을 1 m 앞에 거는 스크린은 띄움을 다 쓰고, 유리를 2 m 물리는 평면 이음과 바깥 뼈대를 두르는 구조는 바닥 넓이를 크게 잃는다. 입면 여덟 장 ${C8.rows.length}채에서 짝을 세어 보니 가장 드문 세 짝 가운데 둘이 우리 분류에서 같은 바깥 선을 붙드는 짝이었다. 그 짝을 섞을 때 한쪽이 다른 쪽의 선을 이어받게 하면 한 건물로 읽히고, 다투게 두면 두 건물을 붙인 것처럼 읽힌다. 카드의 가설과 어긋나지 않지만, 판단은 책임자의 고르기(pick.html)로 확인해야 한다.`;
const sections = [
  { title: '1. 생성기가 낸 매스 둘과 그 자리', body: [
    `매스는 #175 생성기가 회의의 300㎡ 땅에 낸 ${GEN.schemes.length}안 가운데 둘을 그대로 가져왔다 [${c.gen}]. 하나는 조작이 없는 "네모 그대로"이고, 하나는 3·4층을 길 쪽에서 3.0 m 씩 물린 "볕 계단"이다 [${c.plain}][${c.terrace}]. 두 매스 모두 1층 동쪽 5.6 m 를 비워 차 ${P0.N}대를 두 대씩 앞뒤로 두고, 서쪽에 가게와 위층 입구가 있다 [${c.park}].`,
    { figure: 'F1' },
    `**자리**, 곧 액션이 붙을 수 있는 곳은 매스가 한꺼번에 내놓는다. 두 매스가 내놓은 자리는 길 쪽 옆면, 이웃 쪽 옆면, 모서리, 지붕 면, 그리고 비운 1층이 만든 몸 아래* 다. 볕 계단은 여기에 턱 면* 둘을 더한다. 자리 이름은 #196 의 것을 쓰고 [${c.places}], 이 보고서가 새로 쓴 이름에는 별표를 단다: **모서리***, 곧 두 옆면이 만나는 세로 선과 그 둘레, **조각 격자***, 곧 같은 조각을 깐 되풀이의 칸.`,
    '우리 말로 바꾸면 태도는 "어느 자리를 붙드나"로 갈린다. 같은 매스를 받아도 어떤 태도는 층선과 칸선을, 어떤 태도는 길 쪽의 바깥 선을, 어떤 태도는 모서리나 턱을 붙든다. 아래 열여섯 안은 이 차이를 그림으로 보인다.',
  ] },
  { title: '2. 여덟 태도, 열여섯 안', body: [
    '여덟 태도는 1/1 회의 종합의 세 손을 그대로 따른다 [' + c.say + ']. 바뀐 것은 덩어리와 치수다. 층 높이, 폭, 주차는 생성기 값이고, 창 크기·겹 거리·물림 깊이는 우리가 고른 예시값이다. 그림마다 (a)가 네모 그대로, (b)가 볕 계단이고, 파랑이 그 태도가 한 일이다.',
    `정갈한 질서는 생성기의 수에서 칸을 얻는다. 가게 폭 ${r2(P0.vr.a - P0.x0)} m 와 주차 폭 ${r2(P0.vr.b - P0.vr.a)} m 가 모두 ${r2(P0.P)} m 의 배수라서, 길 쪽 면 14 m 를 다섯 칸으로 가르면 비운 1층의 가장자리가 칸선 위에 선다 [F2]. 볕 계단에서는 띠가 턱마다 끊겨 한 층씩 제 얼굴을 갖는다.`,
    { figure: 'F2' },
    `스크린은 겹 앞 틈*을 만든다. 겹을 1.0 m 앞에 걸면 네모 매스에서는 길 쪽 띄움 ${RULE.roadSet} m 를 다 쓰고 겹이 땅 경계선에 닿는다 [${c.road}]. 볕 계단에서는 위 두 층의 겹이 아래층의 턱 면* 위에 서서 띄움 안으로 들어온다 [F3]. 같은 태도가 계단 매스에서는 자리가 생기고 네모 매스에서는 자리가 모자란다.`,
    { figure: 'F3' },
    `무거움은 벽 두께를 붙든다. 0.6 m 벽에 창 셋만 크게 내고 유리를 그 두께만큼 물리면 창 둘레 면*이 걸상 깊이가 된다 [F4]. 비운 1층은 이 태도에서 가장 큰 구멍으로 읽힌다. 값은 바닥 넓이다. 흔한 벽 0.3 m 보다 0.3 m 두꺼운 벽을 네 면에 두르면 위층 바닥이 약 ${lossWeight}㎡ 줄어든다(우리 셈, 예시값).`,
    { figure: 'F4' },
    `투명은 바깥 선을 유리에게 넘기고 벽의 일을 안으로 옮긴다 [F5]. 그러나 서쪽 옆면은 이웃 땅에서 ${RULE.sideSet} m 다. 경계에서 2 m 안의 창에는 차면시설을 해야 한다고 기억하므로 [${c.window}], 이 땅에서 투명은 길 쪽 한 면만 된다. 서쪽 면은 받을 자리를 찾지 못했다.`,
    { figure: 'F5' },
    `볼륨은 비운 1층의 선을 위로 잇는다. 주차 칸의 서쪽 선(x = ${P0.vr.a})에서 3·4층 모서리를 2.4 m 파면 턱 면*이 생기고, 파낸 만큼(약 ${lossVolume}㎡) 연면적이 준다 [F6]. 네모 매스는 용적률 한도(600㎡)에 닿아 있어 잃은 넓이를 다른 데서 찾을 수 없다. 볕 계단은 이미 판 매스라 한 번 더 파면 계단이 흐려진다.`,
    { figure: 'F6' },
    '표면의 통제와 변형은 길 쪽 면 전체를 조각 격자*로 덮고 깊이만 바꾼다 [F7]. 조각이 0.4 m 까지 나와도 띄움 안이고 바닥 넓이를 잃지 않는다. 작은 근생에서 가장 값싸게 "다른 건물"이 된다. 대신 1층에서 주차 입구와 가게 입구에 끊겨야 해서, 끊는 자리를 어디로 할지가 남는다.',
    { figure: 'F7' },
    `평면과 이어진 공간은 바닥판을 붙든다. 유리 선을 2.0 m 안으로 옮기면 칸 넷마다 발코니 면*이 생기고, 사람이 그곳에 앉는다(앉는 자리, 붙을 자리가 아님) [F8]. 그러나 안쪽 바닥이 약 ${lossPlan}㎡ 빠지고, 발코니가 1.5 m 를 넘는 몫(약 ${over15}㎡)은 바닥면적에 든다고 기억한다 [${c.balc}]. 용적률이 꽉 찬 작은 근생에서 가장 비싼 태도다.`,
    { figure: 'F8' },
    `구조의 표현은 칸선마다 기둥을 세우는데, 1층에서 막힌다. 주차 칸 두 개(${RULE.car[0]} m × 2) 옆에 남는 폭은 ${spare} m 뿐이고, 칸선 x = ${r2(bayX)} 의 기둥(0.75 m)은 ${hit ? '주차 칸을 먹는다' : '주차 칸 밖에 선다'} [${c.stall}]. 그래서 2층 바닥에 0.9 m 전이보를 걸었다 [F9]. 그래도 1층 천장 아래 ${r2(RULE.levels[1] - 0.9)} m 가 남아 주차 높이(2.1 m)는 된다고 본다 [${c.height}]. 바깥 뼈대 0.9 m 를 길 쪽에 두르면 위층 바닥이 약 ${lossStruct}㎡ 준다.`,
    { figure: 'F9' },
  ] },
  { title: '3. 안마다 자리 표', body: [
    '자리 표는 안마다 매스의 어느 자리를 받아 무엇을 하고 무엇을 내놓았는지를 적는다 [' + c.table + ']. 말 칸은 회의 종합의 세 손 가운데 그 줄에 맞는 것을 옮겼고, 종합에 없는 손(1층에서 한 일)은 "모름"이다. 받을 자리를 찾지 못한 줄은 "받지 못함"으로 적었다. 순서는 적지 않는다(ADR-0066). 실제로는 생성기의 1층과 태도의 칸선이 서로 맞물린다.',
    placeTable(P0, '표 1. 네모 그대로(a) × 여덟 태도의 자리 표'),
    placeTable(T0, '표 2. 볕 계단(b) × 여덟 태도의 자리 표'),
    { note: '받지 못한 액션은 세 곳에 모인다. 투명의 서쪽 면(이웃 땅 0.5 m), 구조의 1층 칸 기둥(주차 칸 사이), 평면 이음의 주차 위 칸. 셋 다 **생성기가 이미 정한 것**(띄움, 주차, 용적률)과 부딪친 자리다. 아무도 받지 않은 자리는 이웃 쪽 옆면(서)과 지붕 면이다. 여덟 태도 모두 길 쪽 한 면의 일이다.' },
  ] },
  { title: '4. 섞기: 자주 만난 짝과 드문 짝', body: [
    `짝은 손으로 고르지 않고 셌다. #183 사례표의 ${C8.rows.length}채에서 한 채에 주 태도와 곁 태도로 함께 적힌 짝을 세면 28짝이 나온다 [${c.cases}]. 맨 위 셋은 ${pairs.slice(0, 3).map((p) => `${p.a} + ${p.b}(${p.n})`).join(', ')}, 맨 아래 셋은 ${pairs.slice(-3).map((p) => `${p.a} + ${p.b}(${p.n})`).join(', ')} 이다 [${c.freq}][${c.rare}].`,
    { figure: 'F10' },
    `가설을 시험하려고 태도마다 **붙드는 것**, 곧 그 태도가 놓치면 그 태도가 아니게 되는 선을 하나씩 정했다(우리 분류): 정갈·구조 = 격자 선, 스크린·무거움·투명·표면 = 바깥 선, 볼륨 = 몸 윤곽, 평면 이음 = 유리 선. 같은 것을 붙드는 짝은 ${sh.length}개이고 평균 ${mean(sh)}채, 다른 것을 붙드는 짝은 ${ns.length}개이고 평균 ${mean(ns)}채다. 평균은 거의 같다. 그러나 드문 세 짝 가운데 ${shRare}짝(무거움 + 스크린, 무거움 + 투명)이 같은 바깥 선을 붙드는 짝이고, 나머지 하나(정갈 + 스크린)는 격자 선과 바깥 선으로 붙드는 것이 다르다. 가설대로라면 이 짝은 잘 섞여야 하는데 사례는 한 채뿐이다.`,
    `자주 만난 세 짝 가운데 같은 선을 붙드는 것은 ${shFreq}개(스크린 + 표면)뿐이다. 이 짝은 살이 곧 조각이 되어, 표면이 스크린의 선을 통째로 이어받는다 [F11]. 나머지 둘은 붙드는 것이 다르다. 투명은 바깥 선을, 구조는 격자 선을 붙들어 뼈대 뒤에 유리가 선다. 무거움은 바깥 선을, 정갈은 격자 선을 붙들어 두꺼운 벽에 고른 칸의 창이 난다. 이것은 #182 의 "이어받음"과 같은 쪽이다 [${c.links}].`,
    { figure: 'F11' },
    '드문 짝은 같은 길 쪽 면을 둘로 갈라 섞었다. 이어받게 한 안은 가르는 선을 먼저 온 태도의 칸선에 두고, 뒤에 온 태도가 그 칸·층선을 쓴다. 다투게 둔 안은 가르는 선을 칸선 밖(면의 43%)에 두고, 뒤에 온 태도가 제 간격(2.3 m)을 쓴다.',
    { figure: 'F12' },
    '정갈 + 스크린에서 이어받게 하면 스크린이 정갈의 한 칸처럼 읽힌다. 다투게 두면 스크린의 왼쪽 끝이 창 한가운데를 지나, 두 건물을 붙여 놓은 것처럼 읽힌다 [F12].',
    { figure: 'F13' },
    '무거움 + 스크린에서 다투게 두면 무거운 벽의 큰 구멍이 가르는 선에 잘린다. 무거움이 붙드는 "셋만 크게"가 깨지므로 무거움이 무거움이 아니게 된다 [F13].',
    { figure: 'F14' },
    '무거움 + 투명은 둘 다 바깥 선을 붙들되 반대로 쓴다. 하나는 두께로, 하나는 유리로. 이어받게 하면 유리 상자가 무거운 벽의 한 칸처럼 끼워져 "벽에 난 가장 큰 창"으로 읽힌다. 다투게 두면 두 재료가 한 면을 반씩 나눠 가진 것으로 읽힌다 [F14]. 사례가 한 채뿐인 까닭이 여기 있다고 본다(우리 해석).',
  ] },
  { title: '5. 벽 단면: 뼈대, 벽 바깥, 유리, 겹', body: [
    `태도마다 한 층의 벽 단면을 그렸다. 바깥 선에서 유리까지의 거리가 태도를 가장 잘 가른다: 투명 ${d('clear').glass} m, 정갈 ${d('order').glass} m, 무거움 ${d('weight').glass} m, 구조 ${d('struct').glass} m, 스크린 ${d('screen').glass} m, 평면 이음 ${d('plan').glass} m, 볼륨 ${d('volume').glass} m [F15][F16]. 이 거리가 #183 사전의 깊이 d 와 같은 값이다 [${c.depth}]. 켜 값은 예시다 [${c.wall}].`,
    { figure: 'F15' },
    '겹이 있는 셋(스크린, 표면, 평면 이음)은 겹과 유리 사이가 따로 있다. 스크린은 1.0 m 의 빈 틈, 평면 이음은 2.0 m 의 방, 표면은 0.06~0.40 m 의 얕은 켜다. 같은 "겹"이라도 거리에 따라 틈, 켜, 방으로 갈린다. 이는 #183 이 깊이로 결·그늘·방을 나눈 것과 같은 쪽이다.',
    { figure: 'F16' },
    { table: { caption: '표 3. 태도마다 바깥 선에서 유리까지, 겹에서 유리까지(m, 예시값)', head: ['태도', '붙드는 것', '바깥 선 → 유리', '겹 → 유리', '뼈대의 자리'], rows: KEYS.map((k) => [ATT[k].n, ATT[k].hold, String(d(k).glass), d(k).layer == null ? '없음' : String(d(k).layer), SECTIONS[k].filter((l) => l[3] === 'frame' && l[0] !== '바닥판').map((l) => `${l[0]} ${l[1]} m`).join(', ') || '바닥판만']) } },
  ] },
  { title: '6. 고르는 화면', body: [
    `책임자가 휴대폰에서 고르는 화면(pick.html)을 만들었다. 열여섯 안과 섞은 아홉 안(자주 만난 짝 셋, 드문 짝 셋의 이어받음·다툼)을 섞은 차례로 보이고, 태도 이름과 파랑을 가렸다. 안마다 "좋다 / 아니다 / 모르겠다"를 누르고, 다 누른 뒤 "이름 열기"로 이름을 연다. 답은 그 휴대폰에만 남고 "답 복사"로 회의에 붙인다. 이름을 연 때(몇 개 답한 뒤였는지)도 함께 복사된다.`,
    `확인 방법은 카드 그대로다 [${c.hyp}]. 마음에 드는 안을 누르고, 이름을 연 뒤 그 태도가 이름처럼 보이는지 본다. 이름처럼 보이지 않는 안이 있으면 그 태도의 손(예시값)이 약한 것이다.`,
  ] },
];
const conclusion = [
  '**같은 덩어리에서 다른 건물이 나온다. 갈리는 것은 붙드는 자리다.** 정갈·구조는 격자 선을, 스크린·무거움·투명·표면은 바깥 선을, 볼륨은 모서리와 턱을, 평면 이음은 바닥판을 붙든다. 그래서 우리에게는 태도를 동사 묶음이 아니라 "받는 자리 하나 + 그 자리에서의 깊이 값"으로 적을 길이 열린다. 생성기는 태도를 고를 때 그 태도가 붙들 자리가 매스에 있는지부터 봐야 한다.',
  '**작은 근생에서는 생성기가 이미 정한 것이 태도를 거른다.** 띄움 1 m(스크린의 겹), 주차 칸 사이 0.6 m(구조의 1층 기둥), 용적률 한도(평면 이음의 2 m 물림, 볼륨의 파내기), 이웃 쪽 0.5 m(투명의 옆면)다. 표면과 정갈이 가장 값싸게 되고, 평면 이음이 가장 비싸다. 그래서 다음 생성기는 태도의 깊이 값을 매스를 만들 때 미리 빼 두어야 한다.',
  '**드문 짝은 대개 같은 바깥 선을 다투는 짝이고, 이어받게 하면 한 건물이 된다.** 셈으로 드문 세 짝 가운데 둘이 같은 선을 붙들었고, 정갈 + 스크린은 붙드는 것이 다른데도 드물었다(가설로 설명되지 않는 하나). 가르는 선을 앞 태도의 칸선에 두면 한 건물로, 칸선 밖에 두면 두 건물로 읽혔다. 카드의 가설과 어긋나지 않는다. 다만 "붙드는 것"은 우리가 정한 분류이고, 같은 것을 붙드는 짝의 평균 빈도는 다른 짝과 거의 같았다. 책임자의 고르기로 확인한 뒤에야 섞는 규칙(결정 요청 가)으로 올릴 수 있다.',
  '남은 일: 책임자의 pick.html 답을 받아 태도마다 이름처럼 보였는지 표로 모으고, 이웃 쪽 옆면과 지붕 면처럼 아무도 받지 않은 자리에 붙을 손을 찾는다.',
];
const claimsOut = claims.map(({ key: _k, ...q }) => q);
const data = {
  id: 'R-2027-01-02-facade-attitudes-on-masses',
  title: '입면의 여덟 태도를 근생 매스에 입혀 고르기: 같은 덩어리에서 다른 건물이 나오나',
  date: '2027-01-02', dept: 'research', issue: 200,
  session: SESSION,
  summary: [
    `#175 생성기가 300㎡ 땅에 낸 근생 매스 둘(네모 그대로, 볕 계단; 실제 크기, 1층 주차 ${P0.N}대와 입구) × 여덟 태도 = 열여섯 안과 안마다 자리 표. 같은 덩어리에서 다른 건물이 나오고, 갈리는 것은 붙드는 자리(격자 선 / 바깥 선 / 모서리·턱 / 바닥판)다.`,
    `작은 근생에서는 생성기 값이 태도를 거른다: 스크린의 겹 1 m 는 띄움 1 m 를 다 쓰고, 구조의 칸 기둥은 주차 칸 사이(${spare} m)에 못 내려 전이보, 평면 이음은 유리 2 m 물림으로 바닥 약 ${lossPlan}㎡ 를 잃는다. 표면·정갈이 가장 값싸다.`,
    `짝 빈도는 cases8.json 216채에서 셈: 자주 = 스크린+표면·구조+투명(22), 무거움+정갈(16), 드묾 = 정갈+스크린·무거움+스크린·무거움+투명(1). 드문 셋 가운데 둘이 같은 바깥 선을 붙드는 짝이고, 이어받게 하면 한 건물, 다투게 두면 두 건물로 읽힌다(가설과 어긋나지 않음).`,
    '벽 단면 여덟(바깥 선 → 유리 0~2.4 m, 겹 → 유리), 휴대폰 고르는 화면 pick.html(스물다섯 안, 이름 가림 → 좋다/아니다/모르겠다 → 이름 열기).',
    `도판 ${Object.keys(F).length}장, 주장 ${claims.length}개: 원문확인 ${g['원문확인'] ?? 0} / 2차자료 ${g['2차자료'] ?? 0} / 추정 ${g['추정'] ?? 0}. 결정 요청 둘(가장 중요: 태도를 "붙드는 자리 + 깊이 값"으로 적기).`,
  ],
  abstract,
  questions: ['매스가 내놓은 자리(면, 모서리, 물러난 턱, 비운 1층)를 태도마다 어떻게 다르게 쓰나.', '작은 근생에서 되는 태도와 안 되는 태도는 무엇이고 까닭은 무엇인가.', '두 태도를 섞을 때 가설(붙드는 것이 다르면 섞이고, 같은 선을 다투면 하나가 이어받아야 한다)이 맞나.'],
  method: `매스는 #175 의 gen2.mjs 를 불러 LOTS[0](회의의 300㎡ 땅)에서 plain 과 terrace 안을 그대로 읽었다(schemes.mjs). 태도는 1/1 회의 종합(models.mjs)의 세 손을 따라 층마다 다시 짰고, 그림은 회의의 facade.mjs(보이는 면만, 그늘 빗금)로 그렸다. 칸 폭은 생성기의 가게 폭을 셋으로 나눈 값(${r2(P0.P)} m)이다. 짝 빈도는 #183 의 cases8.json 에서 한 채의 att 와 also 를 짝지어 셌고, 손으로 고른 자주·드문 짝이 셈의 맨 위·맨 아래 셋과 다르면 gen.mjs 가 멈춘다. 벽 단면의 켜 값과 법 값(발코니, 차면, 주차 높이)은 기억에 기댄 추정이다. 웹 검색은 하지 않았다.`,
  sources: SOURCES,
  claims: claimsOut,
  sections,
  conclusion,
  figures: Object.values(F),
  limitations: [
    '태도의 치수(창, 겹 거리, 물림, 조각 크기)는 우리 예시값이다. 같은 태도도 값에 따라 다르게 읽힌다. 재료는 그림에 색이나 질감으로 나오지 않는다.',
    '"붙드는 것" 분류는 우리 해석이다. 한 태도가 둘 이상을 붙드는 경우(구조는 격자 선과 바깥 선 둘 다)를 하나로 줄였다. 분류를 바꾸면 같은 선을 붙드는 짝의 평균 빈도가 달라진다.',
    '짝 빈도는 여덟 장의 표가 적은 주 태도·곁 태도에서 센 것이다. 곁 태도는 각 카드 작성자의 판단이고, 한 채에 곁 태도가 없는 경우도 있다.',
    '섞기는 길 쪽 면을 둘로 가르는 한 방법만 시험했다. 층으로 가르기, 겹쳐 놓기(앞뒤)는 하지 않았다.',
    '법 값(발코니 바닥면적 산입, 차면시설, 주차 유효 높이)은 원문을 열지 않은 기억이다. 건축면적에 겹·뼈대가 드는지는 다루지 않았다(#183 의 남은 일).',
    '3D 뷰어 도판은 넣지 않았다(선택). 지금 뷰어는 구멍 난 벽을 그리지 못한다(#128).',
  ],
  next: [
    '다음 카드 후보 1: 태도를 생성기의 입력으로 — #175 생성기에 태도를 넣으면 붙드는 자리가 있는지 먼저 보고(예: 스크린은 띄움 ≥ 겹 거리), 깊이 값을 빼고 매스를 만든다. 확인: 같은 땅에서 태도마다 연면적·띄움이 맞는 안이 나오고, 못 받는 태도는 까닭과 함께 빠진다.',
    '다음 카드 후보 2: 아무도 받지 않은 자리 — 이웃 쪽 옆면(0.5 m)과 지붕 면에 붙는 입면의 손을 사례에서 찾는다(막은 벽의 줄눈, 천창, 옥상 난간). 확인: 여덟 태도 각각에 이웃 면과 지붕의 손이 하나씩 생기고 고르는 화면에서 네모 매스가 "뒷면까지" 다르게 보인다.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');

// ---- 고르는 화면: 열여섯 + 섞은 아홉
const cards = [];
MASSES.forEach((M) => KEYS.forEach((k) => cards.push({ id: `${M.id === 'plain' ? 'a' : 'b'}-${k}`, name: `${M.n} × ${ATT[k].n}`, solids: scheme(k, M).solids })));
FREQ.forEach(([a, b]) => cards.push({ id: `mix-${a}-${b}`, name: `${ATT[a].n} + ${ATT[b].n}`, solids: BLEND[key(a, b)](P0) }));
RARE.forEach(([a, b]) => ['take', 'fight'].forEach((m) => cards.push({ id: `${m}-${a}-${b}`, name: `${ATT[a].n} + ${ATT[b].n} (${m === 'take' ? '이어받음' : '다툼'})`, solids: mix(a, b, P0, m) })));
// 고정된 섞은 차례(씨앗 200 의 선형 합동 난수)
let seed = 200; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const order = cards.map((q) => q.id); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
writeFileSync(join(DIR, 'pick.html'), pickHtml(cards, order));
console.log(`도판 ${data.figures.length}, 주장 ${claims.length}`, g, { sh: mean(sh), ns: mean(ns), shRare, shFreq, lossWeight, lossVolume, lossPlan, over15, lossStruct, hit, spare, bayX });
