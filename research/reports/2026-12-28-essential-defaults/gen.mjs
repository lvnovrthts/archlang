#!/usr/bin/env node
// #156 형식 61 의 꼭 필요한 것과 기본값 v0 → results.json, data.json.
// 사용법: node research/reports/2026-12-28-essential-defaults/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-28-essential-defaults
import { writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL, SLOT, FORMS, compute, computeV0, MAP } from './combo2.mjs';
import { SLOTS, BRIDGES } from './forms.mjs';
import { R149, R156, table } from './score.mjs';
import { POOLS, poolCount, PICK, SEED, QUOTA } from './split.mjs';
import { f1, f2, f3, f4, f5, f6, rect, T, ground } from './figs.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const HASH = JSON.parse(readFileSync(join(DIR, 'blind', 'hashes.json'), 'utf8'));
const checks = [];
const check = (name, want, got) => { const ok = JSON.stringify(want) === JSON.stringify(got); checks.push({ name, want, got, pass: ok }); if (!ok) { console.error(`실패: ${name}\n  기대 ${JSON.stringify(want)}\n  실제 ${JSON.stringify(got)}`); process.exitCode = 1; } };
const nm = (id) => id.split(':')[1] ?? id;
const pn = (k) => k.split(' | ').map(nm).join(' × ');
const pct = (a, b) => `${Math.round((a / b) * 100)}%`;
const cnt = (arr, f) => arr.reduce((o, x) => ((o[f(x)] = (o[f(x)] || 0) + 1), o), {});

// ---------- 1. 막힌 짝은 얼마나 풀리나 (짝 1830 전체) ----------
const v0b = ALL.filter((r) => r.v0 === '막음');
const v0to1 = cnt(v0b, (r) => r.v1.verdict);
const v1 = cnt(ALL, (r) => r.v1.verdict);
const v1k = cnt(ALL, (r) => `${r.v1.verdict}/${r.v1.kind}`);
const stepCount = (step) => ALL.filter((r) => r.v1.steps.some((s) => s.step === step)).length;
const ladder = { default: stepCount('기본값 바꿈'), place: stepCount('자리 나누기'), dim: stepCount('치수 조정'), add: stepCount('다른 형식 더하기'), block: v1['막음'] };
check('짝 1830', 1830, ALL.length);
check('v0 막음 93 → v1 함께 47 · 조건부 39 · 막음 7', { 조건부: 39, 함께: 47, 막음: 7 }, v0to1);
check('v1 막음 9', 9, v1['막음']);
const blocked = ALL.filter((r) => r.v1.verdict === '막음');
const cond = ALL.filter((r) => r.v1.verdict === '조건부');
check('막음마다 이유 한 줄', 0, blocked.filter((r) => !r.v1.fix.length).length);
check('조건부마다 푸는 길 한 줄', 0, cond.filter((r) => !r.v1.fix.length).length);

// ---------- 2. 다시 잰 점수 ----------
const S56 = table(R149), N = table(R156.filter((r) => r.set === 'N')), H = table(R156.filter((r) => r.set === 'H'));
const avg = (t, k, f) => (t[k][0][f] / t[k][0].n + t[k][1][f] / t[k][1].n) / 2;
check('#149 점수 재현(v0 네 값 27·30)', [27, 30], S56.v0.map((s) => s.agree));
check('새 벌 63 = N 24 + H 39', [24, 39], [R156.filter((r) => r.set === 'N').length, R156.filter((r) => r.set === 'H').length]);
check('판정자마다 63 답', [63, 63], R156.map(() => 0).length === 63 ? [R156.filter((r) => r.hands[0]).length, R156.filter((r) => r.hands[1]).length] : []);
check('답 값은 네 값 가운데 하나', 0, R156.flatMap((r) => r.hands).filter((h) => !['가능', '조건부', '불가', '미정'].includes(h.value)).length);
check('새 벌은 #149 의 56 과 겹치지 않음', 0, R156.filter((r) => R149.some((q) => q.key === r.key)).length);

// ---------- 3. 아는 건물 둘 ----------
const KNOWN = [
  { b: '터닝 토르소', pairs: [['단면:쌓기', '매스:비틀기'], ['매스:비틀기', '입면:드러난 뼈대'], ['평면:섬기는 칸 모으기', '매스:비틀기'], ['단면:쌓기', '입면:드러난 뼈대']] },
  { b: '더 로테르담', pairs: [['단면:쌓기', '매스:기단과 탑'], ['단면:쌓기', '매스:엇갈려 쌓기'], ['매스:기단과 탑', '매스:엇갈려 쌓기'], ['매스:기단과 탑', '매스:나란히 놓기'], ['매스:엇갈려 쌓기', '매스:나란히 놓기']] },
].map((k) => ({ ...k, rows: k.pairs.map((p) => ({ pair: p, v0: computeV0(...p).verdict, v1: compute(...p).verdict, why: compute(...p).steps.map((s) => s.text).filter(Boolean).join(' / ') })) }));
const knownV0 = KNOWN.flatMap((k) => k.rows).filter((r) => r.v0 === '막음').length, knownV1 = KNOWN.flatMap((k) => k.rows).filter((r) => r.v1 === '막음').length;
check('아는 건물 짝 아홉: v0 막음 4 → v1 막음 0', [9, 4, 0], [KNOWN.flatMap((k) => k.rows).length, knownV0, knownV1]);

// ---------- 4. 책임자가 판정할 여섯 짝 ----------
const ROWS = [...R149, ...R156];
const find = (k) => ROWS.find((r) => r.key === k);
const SIX = [
  { key: '평면:격자 | 평면:열린 한 칸', q: '칸막이는 격자(와 중심·선)에 꼭 필요한가, 기본값인가', also: ['평면:선 | 평면:열린 한 칸', '평면:열린 한 칸 | 평면:중심'] },
  { key: '입면:띠창 | 입면:번갈이 베이', q: '번갈이 베이의 낱창은 기본값인가(띠창 안에서 베이 폭을 번갈아도 번갈이인가)', also: ['입면:번갈이 베이 | 입면:온 유리'] },
  { key: '입면:격자 틀 | 입면:띠창', q: '한 면 안에서 층을 나눠 두 창 꼴을 쓰면 같은 대상인가' },
  { key: '단면:쌓기 | 단면:이어진 경사', q: '쌓기의 "층이 갈림" 은 동 전체에 꼭 필요한가' },
  { key: '매스:기단과 탑 | 매스:들어올리기', q: '기단을 들어 올려도 기단과 탑인가' },
  { key: '단면:물러남 | 매스:내밀기', q: '같은 동에서 한 변은 물러나고 다른 변은 내밀면 조건부인가 불가인가' },
].map((s) => { const r = find(s.key); return { ...s, v1: r.v1, A: r.hands[0].value, B: r.hands[1].value, whyA: r.hands[0].why, whyB: r.hands[1].why, fix: r.fix.join(' / '), set: r.set, alsoRows: (s.also || []).map((k) => { const x = find(k); return { key: k, v1: x.v1, A: x.hands[0].value, B: x.hands[1].value }; }) }; });
check('여섯 짝 모두 답이 있음', 6, SIX.filter((s) => s.A && s.B).length);
check('여섯 짝 모두 판정자 사이 또는 판정자와 v1 이 갈림', 6, SIX.filter((s) => s.A !== s.B || s.A !== s.v1).length);

// v1 이 생긴 새 틀림의 갈래(눈 가린 두 판정자가 같은 값을 준 짝만)
const agreeRows = ROWS.filter((r) => r.hands[0].value === r.hands[1].value && r.hands[0].value !== '미정');
const miss = agreeRows.filter((r) => r.hands[0].value !== r.v1);
const missBy = cnt(miss, (r) => `${r.hands[0].value}|${r.v1}`);

// ---------- results.json ----------
const res = {
  note: '#156 결과. 생성: gen.mjs. ladder = 1830 짝의 푸는 길 단계 수, scores = v0/v1 점수, known = 아는 건물, six = 책임자 판정 짝, pairs = 함께·상관없다가 아닌 짝 모두.',
  commits: { table: 'f667d099 (2026-12-28 14:17 KST, 칸 표 v1 고정)', answers: '11a4a49a (2026-12-28 14:20 KST, 새 벌과 답 고정)' },
  hashes: HASH,
  split: { seed: SEED, quota: QUOTA, poolCount, picked: PICK.length },
  ladder, v1Counts: v1, v1Kinds: v1k, v0to1,
  scores: { S56, N, H },
  missAgreed: missBy,
  known: KNOWN,
  six: SIX,
  pairs: ALL.filter((r) => r.v1.verdict !== '함께' || r.v1.kind === '기본값 바꿈').map((r) => ({ key: r.key, hand124: r.hand124, v0: r.v0, v1: r.v1.verdict, kind: r.v1.kind, fix: r.v1.fix, defaults: r.v1.steps.filter((s) => s.step === '기본값 바꿈').map((s) => s.text) })),
  forms: FORMS,
  checks,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(res, null, 1) + '\n');

// ---------- 표 ----------
const ev = (f) => Object.entries(f.E).map(([s, [v, at]]) => `${SLOT[s].name.replace('층 윤곽: ', '')} ${v.join('·')}${at === 'W' ? '(전체)' : ''}`).join('; ');
const dv = (f) => Object.entries(f.D).map(([s, v]) => `${SLOT[s].name.replace('층 윤곽: ', '').replace('(위층이 아래층에 견줘)', '')} ${v.join('·')}`).join('; ') || '-';
const formTable = { caption: '표 A. 형식 61 의 꼭 필요한 것 / 기본값 / 거는 자리. "(전체)" 는 거는 대상 전체가 그 값이어야 한다는 뜻이고, 없으면 일부에 있으면 된다. 모두 이 카드의 읽기(추정) [C6].', head: ['형식', '꼭 필요한 것', '기본값', '거는 자리'], rows: FORMS.map((f) => [f.id, ev(f), dv(f), f.hang]) };
const slotTable = { caption: '표 B. 칸 표 v1(35 칸). 굵은 줄 셋이 v0 의 "층 윤곽" 한 칸을 쪼갠 것이다. 치수 칸은 부딪치면 치수 조정으로 푼다 [C7].', head: ['칸', '범위', '값', '치수 칸'], rows: SLOTS.map((s) => [s.id.startsWith('s_size') || s.id === 's_shift' || s.id === 's_rot' ? `**${s.name}**` : s.name, s.scope, s.values.join(' / '), s.dim ? '예' : '']) };
const pairTable = { caption: `표 C. v1 이 조건부(${v1['조건부']}) 나 막음(${v1['막음']}) 을 준 짝과 한 줄 풀이. 막음 줄은 왜 안 되는지다. 손 판정(#124)도 붙였다 [C8, C15].`, head: ['짝', 'v1', '이렇게 하면 된다 / 안 되는 까닭', '#124'], rows: [...blocked, ...cond].map((r) => [pn(r.key), r.v1.verdict, r.v1.fix.join(' / '), r.hand124]) };
const sc = (t, k) => `${t[k][0].agree}·${t[k][1].agree} / ${t[k][0].n}`;
const sc2 = (t, k) => `${t[k][0].agree2}·${t[k][1].agree2}`;
const scoreTable = { caption: '표 1. 다시 잰 점수(판정자 A·B). 네 값 = 가능·조건부·불가가 그대로 맞음, 두 값 = 선다/안 선다가 맞음. 더 막음 = 계산이 판정자보다 엄한 틀림, 덜 막음 = 더 느슨한 틀림 [C10, C12, C13].', head: ['벌', '계산', '네 값', '두 값', '더 막음', '덜 막음'], rows: [['#149 의 56(이미 본 답)', S56], ['새 빈 짝 24', N], ['손 판정 짝 39', H]].flatMap(([n, t]) => ['v0', 'v1'].map((k) => [n, k, sc(t, k), sc2(t, k), `${t[k][0].strict}·${t[k][1].strict}`, `${t[k][0].loose}·${t[k][1].loose}`])) };
const sixTable = { caption: '표 2. 책임자가 판정할 여섯 짝. 그림 6 의 (a)~(f) 와 같은 차례다 [C16, C17].', head: ['짝', '물음', 'v1', 'A', 'B'], rows: SIX.map((s) => [pn(s.key), s.q, s.v1, s.A, s.B]) };
const knownTable = { caption: '표 3. 아는 건물 둘을 이루는 짝(우리 읽기, 추정)과 계산 값 [C22].', head: ['건물', '짝', 'v0', 'v1'], rows: KNOWN.flatMap((k) => k.rows.map((r) => [k.b, pn(pairKey2(r.pair)), MAP[r.v0], MAP[r.v1]])) };
function pairKey2(p) { return [...p].sort().join(' | '); }

// ---------- 도판 ----------
const F1 = f1();
F1.caption = '그림 1. 층 윤곽 한 칸을 세 칸으로. (a) v0 은 층 윤곽을 다섯 값 가운데 하나만 고르게 했고, 쌓기에 "그대로" 를 필수로 적어 줄어듦·옮김·돌아감을 거는 형식과 모두 부딪쳤다. (b) 크기(같음·줄어듦·커짐), (c) 자리(제자리·옮김), (d) 각도(같음·돌아감)를 따로 두면 한 동이 셋을 함께 가질 수 있고, 쌓기의 "같음·제자리" 는 기본값으로 내려간다 [C2, C7].';
const F2 = f2(ladder);
F2.caption = `그림 2. 부딪침을 푸는 사다리와 짝 1830 에서 각 단계를 쓴 짝 수. 0 은 한쪽이 기본값일 뿐이라 바꾸면 되는 경우(가능), 1~3 은 카드가 정한 차례(자리 나누기 → 치수 조정 → 다른 형식 더하기, 조건부), 마지막은 셋 다 안 될 때 남는 막음이다. 한 짝이 여러 단계를 쓸 수 있어 합은 짝 수보다 크다. v0 의 막음 93 은 가능 ${v0to1['함께']} · 조건부 ${v0to1['조건부']} · 막음 ${v0to1['막음']} 으로 갈렸다 [C8, C9].`;
const F3 = f3([
  { label: '56 판정자 A', v0: S56.v0[0].agree / 56, v1: S56.v1[0].agree / 56 },
  { label: '56 판정자 B', v0: S56.v0[1].agree / 56, v1: S56.v1[1].agree / 56 },
  { label: '빈 짝 24 A·B', v0: avg(N, 'v0', 'agree'), v1: avg(N, 'v1', 'agree') },
  { label: '손 짝 39 A·B', v0: avg(H, 'v0', 'agree'), v1: avg(H, 'v1', 'agree') },
]);
F3.caption = `그림 3. 네 값 맞힘, v0(회색)과 v1(파랑). #149 의 56 짝에서는 ${pct(S56.v0[0].agree, 56)}·${pct(S56.v0[1].agree, 56)} 가 ${pct(S56.v1[0].agree, 56)}·${pct(S56.v1[1].agree, 56)} 로 올랐지만 이 답은 칸 표를 적기 전에 일부를 읽었다. 새 빈 짝 24 는 둘 다 같은 값이라 차이가 없고, 손 판정 짝 39 에서 ${Math.round(avg(H, 'v0', 'agree') * 100)}% 가 ${Math.round(avg(H, 'v1', 'agree') * 100)}% 로 올랐다(A·B 평균) [C10, C12, C13].`;
const F4 = f4();
F4.caption = '그림 4. 아는 건물 둘을 이루는 짝이 막히는지 본다. 원문 서술에서 다시 그린 개념 입면이다. (a) 터닝 토르소: 다섯 층짜리 상자 아홉이 쌓이며 돌고(쌓기 × 비틀기), 바깥 뼈대가 한쪽에 선다(드러난 뼈대). (b) 더 로테르담: 공용 기단 위 세 탑, 위 묶음을 옮겨 쌓았다(기단과 탑 × 엇갈려 쌓기 × 나란히 놓기). v0 은 아홉 짝 가운데 넷을 막았고 v1 은 하나도 막지 않는다 [C18~C22].';
const F5 = f5();
F5.caption = '그림 5. 푸는 길 세 가지의 예. (a) 자리 나누기: 물러남 × 내밈, 한 변은 물러나고 다른 변은 내민다. (b) 치수 조정: 발코니 켜 × 이중 외피, 외피 간격 기본값 0.8 m 를 발코니가 들어갈 만큼 넓힌다(겨울 정원). (c) 다른 형식 더하기: 띠창 × 온 유리, 바깥 유리 외피를 더해 밖은 온 유리, 안은 띠창으로 읽힌다 [C8].';
const sixShapes = [
  [rect(1, 1, 10, 10, 'cut'), ...[4.33, 7.66].flatMap((v) => [{ kind: 'polyline', points: [[v, 1], [v, 11]], role: 'ghost' }, { kind: 'polyline', points: [[1, v], [11, v]], role: 'ghost' }]), ...[4.33, 7.66].flatMap((x) => [4.33, 7.66].map((y) => ({ kind: 'circle', at: [x, y], r: 0.25, role: 'cut' }))), T(6, 6, '칸막이?', 's')],
  [rect(1, 1, 10, 10, 'mass'), rect(1.5, 7, 9, 1.4, 'opening'), rect(1.8, 3.5, 2.2, 2, 'opening'), rect(4.6, 3.5, 1, 2, 'opening'), rect(6.2, 3.5, 2.2, 2, 'opening'), rect(9, 3.5, 1, 2, 'opening'), T(6, 9.4, '띠창', 's'), T(6, 2.1, '번갈이', 's')],
  [rect(1, 1, 10, 10, 'mass'), rect(1.3, 7.2, 9.4, 1.4, 'opening'), ...[1, 4.2, 7.4].map((x) => rect(x, 1, 0.6, 5.8, 'cut')), rect(1.6, 2, 2.6, 4, 'opening'), rect(4.8, 2, 2.6, 4, 'opening'), rect(8, 2, 2.4, 4, 'opening'), T(6, 9.5, '띠창 층', 's')],
  [ground(12), ...[3.5, 6.5, 9.5].map((y) => rect(1, y - 0.25, 5, 0.3, 'cut')), { kind: 'polyline', points: [[6.5, 0.5], [11, 3.5], [6.5, 6.5], [11, 9.5]], role: 'accent' }, T(3.5, 11, '쌓기', 's'), T(9, 11, '경사', 's')],
  [ground(12), rect(1, 3, 10, 3), ...[1.2, 4, 6.8, 9.6].map((x) => rect(x, 0.5, 0.4, 2.5, 'cut')), rect(4, 6, 4, 5.5, 'zone'), T(6, 4.2, '뜬 기단', 's')],
  [ground(12), rect(3, 0.5, 6, 3), rect(2.5, 3.5, 6.5, 3, 'zone'), rect(2, 6.5, 7.5, 3, 'zone'), rect(4.5, 9.5, 5.5, 2, 'zone'), T(0.3, 10.6, '물러남', 's', { anchor: 'start' }), T(11.8, 4.4, '내밈', 's', { anchor: 'end' })],
];
const F6 = f6(SIX.map((s, i) => ({ title: pn(s.key), shapes: sixShapes[i] })));
F6.caption = '그림 6. 책임자가 직접 판정할 여섯 짝(개념도). (a) 격자 × 열린 한 칸: 칸막이를 지우면 아직 격자인가. (b) 띠창 × 번갈이 베이. (c) 격자 틀 × 띠창: 한 면에서 층을 나눈 경우. (d) 쌓기 × 이어진 경사. (e) 기단과 탑 × 들어올리기: 기단을 기둥 위로 띄운 경우. (f) 물러남 × 내밀기: 한 동에서 변을 나눈 경우. 각 짝의 v1 값과 두 판정자의 값은 표 2 [C16, C17].';

// ---------- 주장표 ----------
const REPO = 'https://github.com/lvnovrthts/archlang/tree/';
const sources = [
  { id: 'S1', title: '저장소: #136 조합 판정 시험 v0 (combo.mjs, main 38290155)', url: `${REPO}main/research/reports/2026-12-26-combination-test`, kind: '해설' },
  { id: 'S2', title: '저장소: #149 조합 판정 v1 (blind/, results.json, 브랜치 58e4fe85)', url: `${REPO}claude/research-149-combination-v1/research/reports/2026-12-27-combination-v1`, kind: '해설' },
  { id: 'S3', title: 'ADR-0073 막지 않고 많이 만든다, 12-27 계획 회의록 (회의 브랜치)', url: `${REPO}claude/secretary-meeting-20261227/docs/adr`, kind: '해설' },
  { id: 'S4', title: '이 카드의 계산: forms.mjs, combo2.mjs, split.mjs, score.mjs, blind/, results.json', url: `${REPO}claude/research-156-essential-defaults/research/reports/2026-12-28-essential-defaults`, kind: '해설' },
  { id: 'S5', title: 'Santiago Calatrava, "Turning Torso, Malmö" 사무소 작품 쪽', url: 'https://calatrava.com/projects/turning-torso-malmoe.html', kind: '원전' },
  { id: 'S6', title: 'ArchDaily, "De Rotterdam / OMA" (2013)', url: 'https://www.archdaily.com/451377/de-rotterdam-oma', kind: '해설' },
  { id: 'S7', title: '저장소: #124 형식 겹침 합치기 (merge.mjs, 짝 1830 과 손 판정)', url: `${REPO}main/research/reports/2026-12-25-form-overlap-merge`, kind: '해설' },
];
const C = (id, claim, source, locator, grade, quote = '', verifier = '이 카드(파일을 열어 확인)') => ({ id, claim, source, locator, quote, grade, verifier });
const s56 = S56, h = H, n = N;
const claims = [
  C('C1', `#149 의 눈 가린 시험에서 v0 칸 계산의 네 값 맞힘은 56 짝 가운데 ${s56.v0[0].agree}·${s56.v0[1].agree} 였고, 틀림의 대부분(${s56.v0[0].strict}·${s56.v0[1].strict})은 계산이 더 막은 쪽이었다.`, 'S2', 'results.json blind.scoreA·scoreB, 이 카드 score.mjs 로 재현', '원문확인'),
  C('C2', 'v0 칸 표는 층 윤곽을 그대로·한 번 줄어듦·여러 번 줄어듦·커짐·자리 옮김·돌아감 가운데 하나만 고르는 한 칸(s_profile)으로 두었고, 쌓기는 그 칸을 "그대로" 로 정했다.', 'S1', 'combo.mjs SLOTS s_profile, FORMS 단면:쌓기', '원문확인'),
  C('C3', 'ADR-0073 D-238 은 칸 계산의 막음을 판정이 아닌 신호로 보고, 자리 나누기 → 치수 조정 → 다른 형식 더하기 차례로 푸는 길을 알려 주며, 형식에는 꼭 필요한 것만 적기로 했다(상태 proposed).', 'S3', 'ADR-0073 결정 1', '원문확인'),
  C('C4', '책임자는 12-27 에 "지을 수 없는 건 현실에 거의 없" 다며 떠 있는 것 말고는 형태가 나오게 하는 것이 우선이라고 했다.', 'S3', 'ADR-0073 맥락', '원문확인', '사실 지을 수 없는 건 현실에 거의 없잖아. 냅다 떠있는 거 아니면.'),
  C('C5', `칸 표 v1 과 계산은 커밋 f667d099(12-28 14:17 KST)로 먼저 굳혔고, 새 벌 63 짝과 판정자 답은 그 뒤 커밋 11a4a49a(14:20)로 굳혔으며, 채점은 그다음에 했다.`, 'S4', 'git log, blind/hashes.json', '원문확인'),
  C('C6', '형식 61 마다 꼭 필요한 것·기본값·거는 자리(전체/일부)는 원래 보고서의 액션 문장과 이름에서 이 카드가 읽어 적은 것이다.', 'S4', 'forms.mjs FORMS', '추정', '', ''),
  C('C7', `칸 표 v1 은 ${SLOTS.length} 칸이고, v0 의 층 윤곽을 크기·자리·각도 세 칸으로 쪼갰으며 치수 칸 셋(면 앞 켜 깊이, 높이 비, 덩어리 사이)을 따로 표시했다.`, 'S4', 'forms.mjs SLOTS', '원문확인'),
  C('C8', `짝 1830 에서 v1 은 막음 ${v1['막음']} · 조건부 ${v1['조건부']} · 함께 ${v1['함께']} 을 주었다. 조건부는 자리 나누기 ${v1k['조건부/자리 나누기']}, 다른 형식 더하기 ${v1k['조건부/다른 형식 더하기']}, 치수 조정 ${v1k['조건부/치수 조정']} 이고, 함께 가운데 ${v1k['함께/기본값 바꿈']} 은 기본값을 바꾼 것이다.`, 'S4', 'results.json v1Kinds', '원문확인'),
  C('C9', `v0 이 막은 93 짝은 v1 에서 함께 ${v0to1['함께']}, 조건부 ${v0to1['조건부']}, 막음 ${v0to1['막음']} 이 되었다.`, 'S4', 'results.json v0to1', '원문확인'),
  C('C10', `#149 의 56 짝과 답으로 다시 재면 네 값 맞힘이 ${s56.v0[0].agree}·${s56.v0[1].agree} 에서 ${s56.v1[0].agree}·${s56.v1[1].agree} 로, 두 값 맞힘이 ${s56.v0[0].agree2}·${s56.v0[1].agree2} 에서 ${s56.v1[0].agree2}·${s56.v1[1].agree2} 로 바뀌었고, 더 막은 틀림은 ${s56.v1[0].strict}·${s56.v1[1].strict}, 덜 막은 틀림은 ${s56.v1[0].loose}·${s56.v1[1].loose} 이다.`, 'S4', 'results.json scores.S56', '원문확인'),
  C('C11', '칸 표 v1 을 적은 쪽(이 카드)은 적기 전에 #149 의 요약, 결과 일부, 판정자 A 의 첫 네 답을 읽었다. 그래서 56 짝 점수는 위로 치우쳤을 수 있다.', 'S4', '이 카드 작업 순서(부록 B)', '원문확인', '', '이 카드(작업 기록)'),
  C('C12', `새 빈 짝 24 에서 v0 과 v1 은 모두 함께를 주어 점수가 같다(네 값 ${n.v1[0].agree}·${n.v1[1].agree}/24, 두 값 ${n.v1[0].agree2}·${n.v1[1].agree2}). 빈 짝에는 v1 이 막음·조건부를 줄 짝이 남지 않았다.`, 'S4', 'results.json scores.N, split.poolCount', '원문확인'),
  C('C13', `손 판정 짝 39 에서 네 값 맞힘은 ${h.v0[0].agree}·${h.v0[1].agree} 에서 ${h.v1[0].agree}·${h.v1[1].agree} 로, 두 값 맞힘은 ${h.v0[0].agree2}·${h.v0[1].agree2} 에서 ${h.v1[0].agree2}·${h.v1[1].agree2} 로 올랐고, 더 막은 틀림은 ${h.v0[0].strict}·${h.v0[1].strict} 에서 ${h.v1[0].strict}·${h.v1[1].strict} 로 줄었다.`, 'S4', 'results.json scores.H', '원문확인'),
  C('C14', `새 벌 63 에서 두 판정자는 ${table(R156).ij.same} 짝에 같은 값을 주었고(카파 ${table(R156).ij.kappa}), 둘 다 #149 와 같은 모델(claude-opus-5-6)의 도구 없는 새 프로세스다.`, 'S4', 'blind/judgeA·B.json model, results.json', '원문확인'),
  C('C15', `v1 의 막음 ${v1['막음']} 가운데 판정자 둘이 함께 불가라 한 것은 열린 한 칸 × 복도·방 지나 방·홀 셋이고, 쌓기 × 이어진 경사, 드러난 뼈대 × 장식된 헛간, 나란히 놓기 × 흩어 놓기, 매트 × 흩어 놓기 넷은 조건부, 나란히 놓기 × 매트와 기단과 탑 × 들어올리기 둘은 가능이었다.`, 'S4', 'blind/judgeA·B.json n 6·15·21·9·11·31·59·39·44', '원문확인'),
  C('C16', `두 판정자가 같은 값을 주었는데 v1 과 다른 짝의 갈래는 ${Object.entries(missBy).map(([k, v]) => `${k.replace('|', '→v1 ')} ${v}`).join(', ')} 이다. 판정자 불가 · v1 가능은 모두 한쪽의 기본값(칸막이, 낱창, 띠창의 가로 차례 없음)을 바꾼 짝이다.`, 'S4', 'results.json missAgreed', '원문확인'),
  C('C17', '판정자 둘은 격자 틀 × 띠창·흩은 창·낱창 벽, 띠창 × 흩은 창을 모두 불가로 보았고, v1 은 한 면 안에서 자리를 나눠 조건부로 보았다.', 'S4', 'blind/judgeA·B.json n 12·5·36·62', '원문확인'),
  C('C18', '터닝 토르소는 정육면체 꼴 상자 아홉으로 이루어지고, 상자마다 다섯 층이 든다.', 'S5', '본문 첫 문단', '원문확인', 'nine box units ... Each unit houses five floors', '이 카드(웹 열람)'),
  C('C19', '터닝 토르소의 주 구조는 둥근 철근콘크리트 코어이고, 칠한 강철 트러스가 몸통에서 떨어져 바깥 등뼈처럼 선다.', 'S5', '구조 문단', '원문확인', 'standing apart from the main body of the building like an external spine', '이 카드(웹 열람)'),
  C('C20', '터닝 토르소는 아래에서 꼭대기까지 모두 약 90도 돈다.', 'S5', '쪽에 각도 없음(기억)', '추정', '', ''),
  C('C21', '더 로테르담은 서로 이어진 세 탑이 공용 기단 위에 서고, 44 층 150 m 이며, 옮겨 쌓은 덩어리로 이루어진다.', 'S6', '본문(설계 설명)', '원문확인', 'shifted blocks create a constantly changing appearance', '이 카드(웹 열람)'),
  C('C22', `두 건물을 이루는 짝 아홉(우리 읽기) 가운데 v0 은 ${knownV0} 을 막았고 v1 은 ${knownV1} 을 막았다.`, 'S4', 'results.json known', '원문확인'),
  C('C23', '두 건물을 이루는 형식 짝(쌓기 × 비틀기 등)은 원문 서술에 우리 형식 이름을 대응시킨 것이다.', 'S4', 'gen.mjs KNOWN', '추정', '', ''),
  C('C24', '#124 손 판정 240 짝 가운데 막음 55 짝은 v1 에서 조건부 26, 함께 21, 막음 8 이 되었다.', 'S7', 'merge.mjs rows verdict, inputs.json hand124', '원문확인'),
];
const grades = cnt(claims, (c) => c.grade);

// ---------- 본문 ----------
const data = {
  id: 'R-2026-12-28-essential-defaults',
  title: '형식 61개에서 꼭 필요한 것과 흔한 모습 가르기 v0: 막는 계산을 푸는 길을 알려 주는 계산으로',
  date: '2026-12-28', dept: 'research', issue: 156,
  summary: [
    `형식 61 마다 꼭 필요한 것과 기본값을 가르고 층 윤곽 칸을 크기·자리·각도로 쪼개니, 짝 1830 의 막음이 93 에서 ${v1['막음']} 로 줄었다(풀린 것: 가능 ${v0to1['함께']} · 조건부 ${v0to1['조건부']}).`,
    `#149 의 56 짝(이미 본 답) 네 값 맞힘 ${s56.v0[0].agree}·${s56.v0[1].agree} → ${s56.v1[0].agree}·${s56.v1[1].agree}. 새로 뽑은 손 판정 짝 39 는 ${h.v0[0].agree}·${h.v0[1].agree} → ${h.v1[0].agree}·${h.v1[1].agree}, 새 빈 짝 24 는 변화 없음.`,
    `조건부 ${v1['조건부']} 은 모두 한 줄 풀이(자리 나누기 ${v1k['조건부/자리 나누기']} · 더하기 ${v1k['조건부/다른 형식 더하기']} · 치수 ${v1k['조건부/치수 조정']})를, 막음 ${v1['막음']} 은 모두 까닭을 낸다. 터닝 토르소·더 로테르담 짝 아홉은 하나도 막히지 않는다.`,
    '틀림은 이제 덜 막는 쪽이다. 칸막이·창 꼴처럼 기본값으로 뺀 것을 판정자는 꼭 필요하다고 본다. 책임자 판정 여섯 짝(그림 6).',
    `주장 ${claims.length}: 원문확인 ${grades['원문확인'] || 0} / 2차자료 ${grades['2차자료'] || 0} / 추정 ${grades['추정'] || 0}. 결정 요청 셋(가장 중요: 칸막이·창 꼴은 꼭 필요한 것인가).`,
  ],
  abstract: `#149 는 칸 계산이 지을 수 있는 짝을 너무 많이 막는다는 것을 보였다. 이 카드는 그 까닭 가운데 둘(한 칸에 값 하나, 전형을 필수로 적음)을 고치고 나머지 둘(거는 자리, 치수)을 계산에 넣었다. 형식 61 마다 없으면 그 형식이 아닌 것(꼭 필요한 것)과 흔한 모습일 뿐인 것(기본값)을 가르고, 꼭 필요한 것에는 대상 전체에 걸리는지 일부에 걸리는지를 적었다. 층 윤곽 한 칸은 크기·자리·각도 세 칸으로 쪼갰다. 부딪치면 기본값은 바꾸고, 꼭 필요한 것끼리는 자리 나누기 → 치수 조정 → 다른 형식 더하기 차례로 풀고, 셋 다 안 될 때만 까닭을 달아 막는다. 표를 먼저 커밋하고 점수를 쟀다. 짝 1830 의 막음은 93 에서 ${v1['막음']} 로 줄었고, #149 의 56 짝 네 값 맞힘은 ${s56.v0[0].agree}·${s56.v0[1].agree} 에서 ${s56.v1[0].agree}·${s56.v1[1].agree} 로 올랐다. 이 답은 표를 적기 전에 일부 읽었으므로, 새로 뽑은 63 짝을 같은 눈가림으로 다시 판정받았다. 손 판정이 있던 짝 39 에서 ${h.v0[0].agree}·${h.v0[1].agree} 가 ${h.v1[0].agree}·${h.v1[1].agree} 로 올랐고, 빈 짝 24 는 두 계산이 같은 값을 주어 차이가 없었다. 이제 틀림은 덜 막는 쪽이다. 칸막이와 창 꼴을 기본값으로 뺀 짝을 판정자는 불가로 본다. 이 경계는 책임자가 정할 일이라 여섯 짝을 그림으로 올린다.`,
  questions: ['형식 61개마다, 없으면 더는 그 형식이 아닌 것(꼭 필요한 것)과 흔한 모습일 뿐인 것(기본값)은 무엇인가.', '그렇게 가르면 막힌 짝은 얼마나 풀리나.', '남은 부딪침마다 푸는 길(자리 나누기 → 치수 조정 → 다른 형식 더하기)이 나오나.'],
  sections: [
    { title: '1. 왜 막았나, 무엇을 바꿨나', body: [
      `#149 의 눈 가린 시험에서 v0 칸 계산은 56 짝 가운데 절반쯤만 맞혔고, 틀림은 거의 다 계산이 더 막은 쪽이었다 [C1]. 회의는 그 까닭으로 넷을 짚었고, ADR-0073 은 막음을 신호로 보고 푸는 길을 알려 주라고 정했다 [C3]. 책임자의 말로는 떠 있는 것이 아니면 지을 수 없는 것은 거의 없다 [C4].`,
      `가장 큰 고리는 **층 윤곽** 칸이었다. 층 윤곽은 위층이 아래층에 견줘 어떤 모양인지를 말하는 칸인데, v0 은 여기서 다섯 값 가운데 하나만 고르게 하고 쌓기에 "그대로" 를 필수로 적었다 [C2]. 그러면 쌓기는 줄어듦·옮김·돌아감을 거는 형식과 모두 부딪친다. 터닝 토르소처럼 쌓으면서 도는 건물이 막히는 까닭이 여기 있다.`,
      `v1 은 이 칸을 크기·자리·각도 세 칸으로 쪼갰다 [C7, F1]. 우리 말로 바꾸면, 한 동은 위로 가며 작아지면서 옮겨지고 돌 수도 있다. 쌓기에 남은 꼭 필요한 것은 "층이 갈린다" 하나이고, 같은 크기·제자리·같은 각도는 바꿀 수 있는 기본값이 된다.`,
      { figure: 'F1' },
    ] },
    { title: '2. 꼭 필요한 것, 기본값, 거는 자리', body: [
      `형식마다 세 가지를 적었다 [C6]. **꼭 필요한 것**은 없으면 더는 그 형식이 아닌 성질이다(예: 열린 한 칸은 그 층에 칸막이가 없다). **기본값**은 흔한 모습일 뿐이라 다른 형식이 요구하면 바뀌는 성질이다(예: 쌓기의 층 윤곽 "같음"). **거는 자리**는 형식이 붙는 대상이고, 꼭 필요한 것이 대상 전체에 걸리는지(전체) 한 변·몇 층·한 구역에 걸리는지(일부)를 함께 적었다.`,
      `부딪침은 이 표에서 계산한다 [C8, F2]. 한쪽이 기본값이면 그쪽을 바꾸고 가능으로 둔다. 꼭 필요한 것끼리 부딪치면 둘 다 일부에 걸릴 때 **자리 나누기**(한 변은 물러나고 다른 변은 내민다), 치수 칸이면 **치수 조정**(외피 간격을 넓힌다), 바깥 켜로 옮길 수 있으면 **다른 형식 더하기**(이중 외피로 온 유리를 바깥에 둔다)로 푼다. 셋 다 안 되면 막되, 누가 어디에 무엇을 요구해서 안 되는지를 한 줄로 낸다.`,
      `표와 규칙은 점수를 재기 전에 커밋으로 굳혔다 [C5]. 61 형식 표 전체는 부록 표 A, 칸 표 v1 은 표 B 에 있다.`,
      { figure: 'F2' },
    ] },
    { title: '3. 막힌 짝은 얼마나 풀리나', body: [
      `짝 1830 에서 막음은 93 에서 ${v1['막음']} 로 줄었다 [C8, C9]. v0 이 막은 93 짝 가운데 ${v0to1['함께']} 은 기본값을 바꾸거나 칸을 쪼개자 부딪침이 사라졌고, ${v0to1['조건부']} 은 푸는 길이 붙은 조건부가 되었으며, ${v0to1['막음']} 만 남았다. #124 가 손으로 막음을 준 55 짝도 막음 8 만 남았다 [C24].`,
      `#149 의 56 짝과 답으로 다시 재면 네 값 맞힘이 ${s56.v0[0].agree}·${s56.v0[1].agree} 에서 ${s56.v1[0].agree}·${s56.v1[1].agree} 로 올랐다 [C10, F3]. 다만 이 답은 표를 적기 전에 일부 읽었다 [C11]. 우리 말로 바꾸면, 이 숫자는 위로 치우친 값이다.`,
      `그래서 #149 와 같은 눈가림으로 63 짝을 새로 판정받았다 [C5, C14]. 빈 짝에는 v1 이 막음·조건부를 줄 짝이 남지 않아 빈 짝 24 에서는 두 계산이 같은 점수다 [C12]. 손 판정이 있던 짝 39 에서는 네 값 맞힘이 ${h.v0[0].agree}·${h.v0[1].agree} 에서 ${h.v1[0].agree}·${h.v1[1].agree} 로, 두 값은 ${h.v0[0].agree2}·${h.v0[1].agree2} 에서 ${h.v1[0].agree2}·${h.v1[1].agree2} 로 올랐다 [C13].`,
      { table: scoreTable },
      { figure: 'F3' },
      `아는 건물 둘로 확인했다. 터닝 토르소는 다섯 층 상자 아홉을 쌓아 돌리고 바깥 등뼈 트러스를 세웠다 [C18, C19, C20]. 더 로테르담은 공용 기단 위 세 탑을 옮겨 쌓은 덩어리로 지었다 [C21]. 이 두 건물을 이루는 짝 아홉 가운데 v0 은 넷을 막았고 v1 은 하나도 막지 않는다 [C22, C23, F4].`,
      { table: knownTable },
      { figure: 'F4' },
    ] },
    { title: '4. 남은 부딪침마다 푸는 길', body: [
      `조건부 ${v1['조건부']} 짝은 모두 한 줄 풀이를 낸다 [C8]. 자리 나누기가 ${v1k['조건부/자리 나누기']} 로 가장 많고, 다른 형식 더하기 ${v1k['조건부/다른 형식 더하기']}, 치수 조정 ${v1k['조건부/치수 조정']} 이다. 전체 목록은 부록 표 C 다.`,
      { figure: 'F5' },
      `남은 막음 ${v1['막음']} 은 모두 까닭을 낸다. 판정자 둘이 함께 불가라 한 것은 열린 한 칸과 칸막이가 필요한 형식의 짝 셋뿐이고, 나머지 여섯은 판정자가 조건부나 가능으로 보았다 [C15]. 우리 말로 바꾸면, v1 의 "전체에 걸린다" 표시 가운데 몇은 아직 너무 넓다(쌓기의 층 갈림, 들어올리기의 땅, 배치 셋).`,
      `틀림의 방향은 뒤집혔다. v0 은 더 막았고, v1 은 덜 막는다 [C13, C16]. 판정자가 불가라 하고 v1 이 가능이라 한 짝은 모두 칸막이, 낱창 같은 성질을 기본값으로 뺀 짝이다. 판정자는 격자 틀과 띠창처럼 한 면의 창 꼴이 다른 짝도 자리 나누기로는 풀리지 않는다고 보았다 [C17]. 가장 많은 틀림(${missBy['조건부|가능'] || 0})은 판정자가 조건부, v1 이 가능이라 한 짝인데, 판정자가 치수나 자리에서 작은 간섭(예: 엇갈려 쌓기와 이어진 외피 한 장)을 본 경우다 [C16]. 이 경계, 곧 무엇이 꼭 필요한가는 계산이 아니라 사람이 정할 일이다.`,
      { table: sixTable },
      { figure: 'F6' },
    ] },
    { title: '부록 표', body: [{ table: formTable }, { table: slotTable }, { table: pairTable }, '표 A~C 는 results.json 과 forms.mjs 에서 생성했다 [C6, C7, C8].'] },
  ],
  conclusion: [
    `형식에 꼭 필요한 것만 남기고 층 윤곽을 세 칸으로 쪼개면, 막음은 93 에서 ${v1['막음']} 로 줄고 아는 건물의 짝은 막히지 않는다. 그래서 우리에게: 엔진의 첫 걸러 내기는 이 표로 충분히 너그럽다. "만들기 먼저" (D-241) 흐름에 바로 쓸 수 있다.`,
    `남은 부딪침은 모두 한 줄 풀이나 까닭을 낸다. 그래서 우리에게: 계산 결과를 "가능/조건부(이렇게 하면 된다)/막음(이래서 안 된다)" 세 줄로 사용자에게 보여 줄 수 있다. 문지기가 아니라 조언자다.`,
    `이제 틀림은 덜 막는 쪽이고, 그 원인은 칸막이·창 꼴을 기본값으로 볼지 꼭 필요한 것으로 볼지다. 그래서 우리에게: 여섯 짝(그림 6)을 책임자가 판정하면 표 v1 을 v2 로 고칠 기준이 선다. 남은 일은 그 판정을 덮어쓰기 줄로 받아 표를 고치고, 같은 모델이 아닌 판정자로 다시 재는 것이다.`,
  ],
  claims,
  method: `차례: (1) #136·#124·#149 의 칸 표·짝·답을 inputs.json 과 blind149/ 로 복사했다(출처 커밋은 표 S1·S2·S7). (2) 형식의 액션 문장과 이름만 보고 forms.mjs(칸 표 v1, 꼭 필요한 것·기본값·거는 자리)와 combo2.mjs(푸는 사다리)를 적었다. 이때 #149 의 답과 v1 계산을 견주지 않았다. 짝 1830 전체의 v1 값 분포를 한 번 보고, 선큰을 "1층과 땅" 칸에서 "몸통 옆 땅" 칸으로 옮겼다(선큰은 몸통 옆을 판다는 뜻을 따름). (3) 커밋 f667d099 로 굳혔다. (4) split.mjs 가 새 벌을 뽑았다(시드 "156|"). 빈 짝에 v1 이 할 말이 있는 짝이 없어 벌 N(빈 짝 24)과 벌 H(손 판정 짝 39)로 나눴다. (5) prompt.mjs 가 #149 와 글자 그대로 같은 판정 규칙으로 blind/prompt.txt 를 만들었고, 판정자 둘을 claude -p --tools "" 로 따로 돌렸다. 답의 sha256 을 적고 커밋 11a4a49a 로 굳혔다. (6) score.mjs 로 v0·v1 을 세 벌에 채점했다. 맞춤은 #149 와 같다(함께↔가능, 조건부↔조건부, 막음↔불가). (7) 터닝 토르소·더 로테르담은 웹에서 사무소 쪽과 ArchDaily 쪽을 열었다. ${checks.length} 가지 검사를 gen.mjs 가 돌린다(모두 통과해야 생성).`,
  limitations: [
    '판정자 둘은 칸 표를 적은 쪽과 같은 계열 모델이고 서로도 같은 모델이라 독립이 아니다(카파 0.9 대). 사람 판정이 아니다.',
    '#149 의 56 짝은 표를 적기 전에 결과 일부와 판정자 A 의 첫 네 답을 읽었다. 56 짝 점수는 치우친 값이다.',
    '빈 짝에는 v1 이 막음·조건부를 줄 짝이 남지 않았다. 그래서 막음·조건부는 손 판정이 있던 짝(H)으로만 새로 쟀고, 그 손 판정 일부(#136 재판정 줄)를 표를 적기 전에 읽었다.',
    '형식의 꼭 필요한 것·기본값은 한 사람(이 카드)이 한 번 읽은 것이다(추정). 치수 칸의 경계(1 m, 1.2 m, 10 m)도 어림이다.',
    '터닝 토르소의 도는 각도(약 90도)는 기억이다. 더 로테르담의 외피 재료는 열린 쪽에서 확인하지 못해 온 유리 짝은 넣지 않았다.',
  ],
  next: ['여섯 짝 판정을 받아 칸막이·창 꼴의 자리를 정하고 표 v2 를 만든다.', '다른 모델이나 사람 둘로 같은 63 짝을 다시 판정받는다.'],
  sources,
  figures: [F1, F2, F3, F4, F5, F6],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`검사 ${checks.filter((c) => c.pass).length}/${checks.length} 통과. 등급 ${JSON.stringify(grades)}. ladder ${JSON.stringify(ladder)}`);
