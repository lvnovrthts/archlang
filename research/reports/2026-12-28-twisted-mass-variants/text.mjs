// #153 보고서 data.json 을 results.json 에서 만든다. node run.mjs && node text.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { AXES, BASE, N, VOCAB_ORDER } from './axes.mjs';
import { panelOf, gridShapes, recordCells } from './figs.mjs';

const here = new URL('.', import.meta.url).pathname, R = JSON.parse(readFileSync(here + 'results.json', 'utf8'));
const G = R.groups, M = R.methods, RP = R.reps, V = R.vocab;
const span = (k, f) => { const v = [G[k][f], ...RP[k].map((r) => r[f])]; return [Math.min(...v), Math.max(...v)]; };
const sp = (k, f) => { const [a, b] = span(k, f); return a === b ? `${a}` : `${a}~${b}`; };
const rej = (s) => s.rejected['대지 밖'] + s.rejected['떠 있는 덩어리'] + s.rejected['부피 0'];
const pct = (a, b) => Math.round((100 * a) / b);
const say = (rec) => rec.map((s, i) => `${i + 1} ${s.act}·${s.at}`).join(' → ');

// ---- 도판 ----
const F = [];
// F1 기준 기록을 한 줄씩
F.push({ id: 'F1', view: 'axon', wide: true, flow: true, caption: `기준 기록 다섯 줄을 한 줄씩 펼친 것(북서쪽 위에서 본 등각 축측, 3 m × 3 m × 3.6 m 칸). (a) 놓기: 대지 가운데에 21 × 18 m, 5층. (b) 덧붙이기: 북쪽 변에 날개. (c) 쌓기: 남서 모서리 위에 작은 덩어리. (d) 파내기: 남동 모서리를 바닥까지. (e) 들어올리기: 서쪽 1층을 비워 필로티. 옅은 선은 대지(36 × 30 m)다. (가) 무리는 이 다섯 줄과 거는 자리를 두고 치수만 바꾸고, (나) 무리는 치수를 두고 줄을 꼰다 [C1, C2]`,
  panels: BASE.map((s, i) => panelOf(`${s.act}`, recordCells(BASE.slice(0, i + 1)))) });
// F2 꼬는 방법 다섯의 대표
const MN = Object.keys(R.methodSamples);
F.push({ id: 'F2', view: 'axon', wide: true, caption: `꼬는 방법 다섯이 기준 기록(a)에서 만든 안의 보기. 방법마다 그 방법만 1~4번 건 무리에서, 기준과 모양이 다른 첫 안을 그렸다. (b) 차례 바꾸기는 다섯 줄의 차례를 바꿔도 모양이 거의 그대로다. (c) 거는 자리 바꾸기와 (e) 바꿔 끼우기는 모양을 크게 바꾼다. (d) 되풀이는 덧붙이기·쌓기를 한 번 더 걸면 대부분 대지 밖으로 나가 걸러진다. (f) 두 안 섞기는 앞서 만든 안의 꼬리를 붙인다. 각 칸 아래 기록은 표 2 [C9~C13]`,
  panels: [panelOf('기준', recordCells(BASE)), ...MN.map((m, i) => { const s = R.methodSamples[m].find((x) => x.record.map((r) => r.act + r.at).join() !== BASE.map((r) => r.act + r.at).join()) || R.methodSamples[m][0]; return panelOf(`${m}`, s.cells); })] });
// F3, F4 5×5 펼침
const gridFig = (id, set, cap) => ({ id, view: 'diagram', wide: true, caption: cap, panels: ['가', '나', '다'].map((k) => ({ title: `${{ 가: '치수만', 나: '꼬기만', 다: '꼬기 + 치수' }[k]} — ${set === 'A' ? G[k].filledA : G[k].filledB}칸`, width: 12.5, height: 13.4, shapes: [...gridShapes(G[k][set], [1.5, 1.5]), { kind: 'text', at: [6.5, 0.6], text: `${AXES[set].x.label} →` }, { kind: 'text', at: [1.5, 12.6], anchor: 'start', text: `↑ ${AXES[set].y.label}` }] })) });
F.push(gridFig('F3', 'A', `카드의 축(가로: 한 덩어리 → 흩어짐, 세로: 꽉 참 → 비어 있음)으로 펼친 5 × 5 칸. 칸 안의 수는 그 칸에 든 안의 수(무리마다 ${N}). 파란 칸이 채운 칸이다. (a) 치수만 ${G.가.filledA}칸, (b) 꼬기만 ${G.나.filledA}칸, (c) 둘 다 ${G.다.filledA}칸. (b)는 116안이 한 칸에 몰렸다. 축과 경계값은 돌리기 전에 적어 두었다(axes.mjs 의 첫 커밋) [C3, C14~C16]`));
F.push(gridFig('F4', 'B', `둘째 축(가로: 납작 → 솟음, 세로: 땅을 조금 → 많이 덮음)으로 다시 펼친 것. (a) 치수만 ${G.가.filledB}칸, (b) 꼬기만 ${G.나.filledB}칸, (c) 둘 다 ${G.다.filledB}칸. 카드의 축에서는 (b)가 (a)보다 한 칸 많았지만, 이 축에서는 (a)가 ${G.가.filledB - G.나.filledB}칸 많다. 결론이 축에 기댄다 [C3, C17]`));
// F5 어휘 곡선
const gx = (v) => 1 + v * 1.6, gy = (n) => 1 + n * 0.45, line = (f, key) => V.map((r) => [+gx(r.v).toFixed(2), +gy(f(r[key])).toFixed(2)]);
F.push({ id: 'F5', view: 'diagram', wide: true, caption: `액션 가짓수를 1 → 11로 늘리며 카드의 축에서 채운 칸 수(세로, 25칸 중). 굵은 파란 선은 꼬기만(나), 회색 실선은 치수만(가), 옅은 선은 둘 다(다). 점선 자리 3·6·11이 카드가 물은 셋·여섯·전부다. 꼬기만은 1개일 때 ${V[0].twist.filledA}칸에서 3개에 ${V[2].twist.filledA}칸까지 가파르게 늘고 그 뒤로는 ${Math.min(...V.slice(3).map((r) => r.twist.filledA))}~${Math.max(...V.slice(3).map((r) => r.twist.filledA))}칸에서 무뎌진다. 서로 다른 모양 수는 꼬기만에서 ${V[0].twist.shapes} → ${V[2].twist.shapes} → ${V[5].twist.shapes} → ${V[10].twist.shapes} [C18, C19]`,
  width: 20, height: 12, shapes: [
    { kind: 'polyline', points: [[1, 1], [19.2, 1]], role: 'note' }, { kind: 'polyline', points: [[1, 1], [1, 11.6]], role: 'note' },
    ...[5, 10, 15, 20].map((n) => ({ kind: 'polyline', points: [[1, +gy(n).toFixed(2)], [19.2, +gy(n).toFixed(2)]], role: 'grid' })),
    ...[5, 10, 15, 20].map((n) => ({ kind: 'text', at: [0.4, +gy(n).toFixed(2)], text: String(n) })),
    ...[3, 6, 11].map((v) => ({ kind: 'polyline', points: [[gx(v), 1], [gx(v), 11.2]], role: 'axis' })),
    ...[3, 6, 11].map((v) => ({ kind: 'text', at: [gx(v), 0.4], text: `${v}개` })),
    { kind: 'polyline', points: line((x) => x.filledA, 'dims'), role: 'beyond' },
    { kind: 'polyline', points: line((x) => x.filledA, 'both'), role: 'ghost' },
    { kind: 'polyline', points: line((x) => x.filledA, 'twist'), role: 'accent' },
    ...V.map((r) => ({ kind: 'circle', at: [+gx(r.v).toFixed(2), +gy(r.twist.filledA).toFixed(2)], r: 0.12, role: 'accent' })),
    { kind: 'text', at: [+gx(11).toFixed(2) - 1.4, +gy(V[10].twist.filledA).toFixed(2) + 0.6], text: '꼬기만' },
    { kind: 'text', at: [+gx(11).toFixed(2) - 1.4, +gy(V[10].dims.filledA).toFixed(2) - 0.6], text: '치수만' },
    { kind: 'text', at: [+gx(11).toFixed(2) - 1.4, +gy(V[10].both.filledA).toFixed(2) + 0.6], text: '둘 다' },
  ] });
// F6 표본 나란히: 치수만 여섯, 꼬기만 여섯
F.push({ id: 'F6', view: 'axon', wide: true, caption: `두 무리의 앞 여섯 안을 같은 축척으로. 윗줄 (a)~(f)는 치수만(가), 아랫줄 (g)~(l)은 꼬기만(나). (가)는 같은 다섯 줄이라 "가운데 덩어리 + 북쪽 날개 + 남서 위 덩어리"의 골격이 늘 보이고 크기와 비례가 흔들린다. (나)는 크기가 같고 골격이 바뀐다: 날개가 동쪽으로 가거나, 필로티가 중정으로 바뀐다. 무리 이름을 가린 견주기는 스물다섯 안 페이지에서 한다 [C14, C20]`,
  panels: [...R.samples.가.slice(0, 6).map((s, i) => panelOf(`가-${s.i}`, s.cells)), ...R.samples.나.slice(0, 6).map((s, i) => panelOf(`나-${s.i}`, s.cells))] });

// ---- 출처와 주장 ----
const sources = [
  { id: 'S1', title: '이슈 #153 카드 본문(배경, 질문, 가져올 것, 주의)', url: 'https://github.com/lvnovrthts/archlang/issues/153', kind: '원전' },
  { id: 'S2', title: '12-27 계획 회의록 3절(왜 자꾸 안 된다고 하나)과 ADR-0073 D-241', url: 'https://github.com/lvnovrthts/archlang/pull/157', kind: '원전' },
  { id: 'S3', title: '#98 매스 유형 심화 보고서(research/reports/2026-12-21-mass-forms)', url: 'https://github.com/lvnovrthts/archlang/issues/98', kind: '해설' },
  { id: 'S4', title: '#101 단면 형식 유형 v0 보고서(research/reports/2026-12-21-section-forms)', url: 'https://github.com/lvnovrthts/archlang/issues/101', kind: '해설' },
  { id: 'S5', title: '#120 순서 없는 액션 관계 v0 보고서(research/reports/2026-12-25-action-relations)', url: 'https://github.com/lvnovrthts/archlang/issues/120', kind: '해설' },
  { id: 'S6', title: '이 카드의 계산: axes.mjs(돌리기 전 커밋 020c3f6), gen.mjs, run.mjs, results.json', url: '', kind: '해설' },
  { id: 'S7', title: 'J.-B. Mouret, J. Clune, "Illuminating search spaces by mapping elites", arXiv:1504.04909 (2015)', url: 'https://arxiv.org/abs/1504.04909', kind: '논문' },
];
const c = (id, claim, source, locator, grade, quote = '') => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : 'research 에이전트' });
const g = (k) => G[k];
const claims = [
  c('C1', '책임자는 다양함을 액션의 조합을 꼬아 얻을 수 있다는 것을 가설로 냈고, 이 카드는 그것을 시험한다.', 'S1', '배경 셋째 줄', '원문확인', '다양한 건 사실 액션의 조합을 꼬아보면서 이루면 되지 않을까 싶은데'),
  c('C2', '이 카드는 모양이 깨진 것(떠 있는 덩어리, 대지 밖, 부피 0)만 거르고 구조·법규와 #149 의 막음은 쓰지 않는다.', 'S1', '주의 첫 줄', '원문확인'),
  c('C3', '축 두 벌과 경계값, 무리 셋의 규칙, 기준 기록은 생성기를 돌리기 전에 axes.mjs 로 커밋했다(020c3f6). 그 뒤 기준 기록의 덧붙이기 깊이 하나를 고쳤는데, 기준 기록 자체가 대지 밖이었기 때문이고 축 결과를 보기 전이다(4f9921c).', 'S6', 'git log, axes.mjs 45행', '원문확인'),
  c('C4', '만들기 → 펼치기 → KPI 로 보여 주기 → 사람이 고르고 최적화하는 차례는 12-27 회의의 결정 D-241 이다.', 'S2', '결정 목록 D-241', '원문확인'),
  c('C5', '#98 은 같은 ㄱ자가 덧붙이기·파내기·꺾기·맞물리기의 네 기록에서 나와, 결과만으로는 조작을 되살릴 수 없다고 적었다.', 'S3', '요약 둘째 줄, 그림 1', '원문확인'),
  c('C6', '생성기의 액션 열둘(놓기, 덧붙이기, 쌓기, 파내기, 물러나기, 들어올리기, 중정, 내밀기, 나누기, 보이드, 계단꼴, 돌리기)은 #98 의 매스 조작과 #101 의 단면 형식(필로티, 보이드, 계단꼴) 가운데 칸으로 적히는 것만 고른 것이다. 기울기·곡면·꺾기(휘기)는 빠졌다.', 'S4', '요약 둘째 줄과 #98 요약 셋째 줄', '원문확인'),
  c('C7', 'MAP-Elites 는 사람이 고른 특징 축으로 공간을 칸으로 나누고 칸마다 가장 좋은 안 하나를 남겨, 좋은 안의 지도를 비춘다.', 'S7', '초록', '추정'),
  c('C8', `세 무리를 ${N}안씩 만드는 데 든 시도는 치수만 ${g('가').tries}번(걸러짐 ${rej(g('가'))}: 대지 밖 ${g('가').rejected['대지 밖']}, 떠 있음 ${g('가').rejected['떠 있는 덩어리']}), 꼬기만 ${g('나').tries}번(걸러짐 ${rej(g('나'))}), 둘 다 ${g('다').tries}번(걸러짐 ${rej(g('다'))})이다.`, 'S6', 'results.json groups.*.tries, rejected', '원문확인'),
  c('C9', `차례 바꾸기만 1~4번 건 ${N}안은 서로 다른 모양이 ${M['차례 바꾸기'].shapes}개뿐이다. 다섯 줄 가운데 넷의 차례를 바꿔도 모양이 거의 같다.`, 'S6', 'results.json methods.차례 바꾸기', '원문확인'),
  c('C10', `거는 자리 바꾸기만 건 무리는 모양 ${M['거는 자리 바꾸기'].shapes}개, 카드 축 ${M['거는 자리 바꾸기'].filledA}칸을 채웠다.`, 'S6', 'results.json methods', '원문확인'),
  c('C11', `되풀이만 건 무리는 ${M['되풀이'].tries}번 시도에서 ${M['되풀이'].rejected['대지 밖']}번이 대지 밖으로 걸러졌고, 남은 안의 모양은 ${M['되풀이'].shapes}개다.`, 'S6', 'results.json methods.되풀이', '원문확인'),
  c('C12', `하나 바꿔 끼우기만 건 무리는 모양 ${M['하나 바꿔 끼우기'].shapes}개, 카드 축 ${M['하나 바꿔 끼우기'].filledA}칸, 둘째 축 ${M['하나 바꿔 끼우기'].filledB}칸으로 방법 다섯 가운데 가장 넓다.`, 'S6', 'results.json methods', '원문확인'),
  c('C13', `두 안 섞기만 건 무리는 모양 ${M['두 안 섞기'].shapes}개, 카드 축 ${M['두 안 섞기'].filledA}칸이다. 처음에는 섞을 짝이 기준 기록뿐이라 같은 안이 되풀이된다.`, 'S6', 'results.json methods', '원문확인'),
  c('C14', `카드의 축에서 채운 칸은 여섯 번(씨앗 이름만 바꿈) 돌려 치수만 ${sp('가', 'filledA')}, 꼬기만 ${sp('나', 'filledA')}, 둘 다 ${sp('다', 'filledA')}칸이다.`, 'S6', 'results.json groups, reps', '원문확인'),
  c('C15', `꼬기만 무리에서는 ${G.나.A[3][1]}안(${pct(G.나.A[3][1], N)}%)이 한 칸(꽉 참 넷째, 흩어짐 둘째)에 몰렸다. 치수만은 가장 많은 칸이 ${Math.max(...G.가.A.flat())}안이다.`, 'S6', 'results.json groups.*.A', '원문확인'),
  c('C16', `서로 다른 모양 수와 모양끼리의 평균 거리(자카드, 0~1)는 치수만 ${sp('가', 'shapes')}개·${sp('가', 'meanDist')}, 꼬기만 ${sp('나', 'shapes')}개·${sp('나', 'meanDist')}, 둘 다 ${sp('다', 'shapes')}개·${sp('다', 'meanDist')}이다.`, 'S6', 'results.json groups, reps', '원문확인'),
  c('C17', `둘째 축에서 채운 칸은 치수만 ${sp('가', 'filledB')}, 꼬기만 ${sp('나', 'filledB')}, 둘 다 ${sp('다', 'filledB')}칸이다.`, 'S6', 'results.json groups, reps', '원문확인'),
  c('C18', `꼬기만 무리의 카드 축 칸 수는 어휘 1·3·6·11개에서 ${V[0].twist.filledA}·${V[2].twist.filledA}·${V[5].twist.filledA}·${V[10].twist.filledA}칸, 치수만은 ${V[0].dims.filledA}·${V[2].dims.filledA}·${V[5].dims.filledA}·${V[10].dims.filledA}칸, 둘 다는 ${V[0].both.filledA}·${V[2].both.filledA}·${V[5].both.filledA}·${V[10].both.filledA}칸이다.`, 'S6', 'results.json vocab', '원문확인'),
  c('C19', `어휘 넷째부터 기준 기록이 늘지 않는다(기준 다섯 줄 가운데 넷째 액션 '들어올리기'가 어휘 다섯째에 든다). 어휘가 늘어나는 효과는 바꿔 끼우기로만 들어온다.`, 'S6', 'run.mjs vocab, axes.mjs VOCAB_ORDER', '원문확인'),
  c('C20', `꼬기만 무리 ${N}안의 기록은 ${G.나.records}가지인데 모양은 ${G.나.shapes}가지다. ${G.나.sameShapeDiffRec}안이 기록은 다르고 모양은 다른 안과 같다.`, 'S6', 'results.json groups.나', '원문확인'),
  c('C21', `둘 다 무리에서 조합(액션과 거는 자리의 줄)은 ${G.다.sigs}가지이고 그 가운데 ${G.다.sigMulti}가지는 치수에 따라 모양이 둘 이상이다. 치수만 무리는 조합 하나에서 모양 ${G.가.shapes}가지가 나왔다.`, 'S6', 'results.json groups', '원문확인'),
  c('C22', `KPI 의 범위(최소·가운데·최대): 연면적 치수만 ${G.가.kpi.gfa.join('·')} m², 꼬기만 ${G.나.kpi.gfa.join('·')} m², 볕 비율 치수만 ${G.가.kpi.sun.join('·')}, 꼬기만 ${G.나.kpi.sun.join('·')}.`, 'S6', 'results.json groups.*.kpi', '원문확인'),
  c('C23', '볕 비율은 서울 동지 남중 고도를 약 29°로 어림해 남쪽 빛선만 막힘을 보았고, 동·서 면은 막힘을 보지 않는다. 그늘 계산이 아니라 어림이다.', 'S6', 'axes.mjs SUN_ALT_DEG, gen.mjs measure', '추정'),
  c('C24', '#120 은 액션 짝 276개 가운데 157개를 "상관없다"(순서를 바꿔도 같은 끝)로 계산했다.', 'S5', '요약 첫째·둘째 줄', '원문확인'),
  c('C25', `떠 있는 덩어리가 아니면서 땅에서 떨어진 두 몸통 이상인 안(흩어진 동)은 치수만 ${G.가.parts}, 꼬기만 ${G.나.parts}, 둘 다 ${G.다.parts}안이다.`, 'S6', 'results.json groups.*.parts', '원문확인'),
];
const grades = claims.reduce((t, x) => ((t[x.grade] = (t[x.grade] || 0) + 1), t), {});
const tally = `원문확인 ${grades['원문확인'] || 0} / 2차자료 ${grades['2차자료'] || 0} / 추정 ${grades['추정'] || 0}`;

const nameTable = { caption: '표 1. 무리 셋의 결과. 시도·걸러짐은 첫 번째 돌림, 칸·모양·거리는 여섯 번 돌린 범위 [C8, C14, C16, C17]', head: ['무리', '바꾸는 것', '시도(걸러짐)', '카드 축 칸', '둘째 축 칸', '다른 모양', '평균 거리'],
  rows: [['(가) 치수만', '치수 a·b·c', `${G.가.tries} (${rej(G.가)})`, sp('가', 'filledA'), sp('가', 'filledB'), sp('가', 'shapes'), sp('가', 'meanDist')], ['(나) 꼬기만', '줄의 조합', `${G.나.tries} (${rej(G.나)})`, sp('나', 'filledA'), sp('나', 'filledB'), sp('나', 'shapes'), sp('나', 'meanDist')], ['(다) 둘 다', '조합 + 치수', `${G.다.tries} (${rej(G.다)})`, sp('다', 'filledA'), sp('다', 'filledB'), sp('다', 'shapes'), sp('다', 'meanDist')]] };
const methodTable = { caption: `표 2. 꼬는 방법 다섯을 하나씩만 1~4번 건 무리(각 ${N}안). 그림 2의 (b)~(f) 기록은 마지막 열 [C9~C13]`, head: ['방법', '시도(걸러짐)', '다른 모양', '카드 축 칸', '둘째 축 칸', '그림의 기록'],
  rows: MN.map((m) => { const s = M[m], ex = R.methodSamples[m].find((x) => x.record.map((r) => r.act + r.at).join() !== BASE.map((r) => r.act + r.at).join()) || R.methodSamples[m][0]; return [m, `${s.tries} (${rej(s)})`, String(s.shapes), String(s.filledA), String(s.filledB), say(ex.record)]; }) };
const vocabTable = { caption: '표 3. 어휘를 늘리며 카드 축 칸 / 둘째 축 칸 / 다른 모양 수. 굵은 줄은 카드가 물은 셋·여섯·전부 [C18, C19]', head: ['어휘', '더한 액션', '치수만', '꼬기만', '둘 다'],
  rows: V.map((r) => [[3, 6, 11].includes(r.v) ? `**${r.v}**` : String(r.v), r.vocab, `${r.dims.filledA} / ${r.dims.filledB} / ${r.dims.shapes}`, `${r.twist.filledA} / ${r.twist.filledB} / ${r.twist.shapes}`, `${r.both.filledA} / ${r.both.filledB} / ${r.both.shapes}`]) };
const kpiTable = { caption: 'KPI 넷의 범위(최소 · 가운데 · 최대). 거르는 데 쓰지 않았고, 스물다섯 안 페이지에서 칸마다 대표를 고를 때만 볕 비율을 썼다 [C22, C23]', head: ['무리', '연면적 m²', '볕 드는 바닥 비율', '겉면적 m²', '빈터 m²'],
  rows: ['가', '나', '다'].map((k) => [k, G[k].kpi.gfa.join(' · '), G[k].kpi.sun.join(' · '), G[k].kpi.skin.map(Math.round).join(' · '), G[k].kpi.open.join(' · ')]) };

const data = {
  id: 'R-2026-12-28-twisted-mass-variants',
  title: '액션을 꼬아 매스 여러 안 만들기 v0: 치수만 바꾼 것과 조합을 꼰 것 가운데 무엇이 더 다양한가',
  date: '2026-12-28', dept: 'research', issue: 153,
  summary: [
    `같은 기록 다섯 줄에서 (가) 치수만 바꾼 ${N}안, (나) 조합만 꼰 ${N}안, (다) 둘 다 한 ${N}안을 칸 매스로 만들어, 돌리기 전에 적어 둔 5×5 축 두 벌로 펼쳤다.`,
    `가설은 반만 맞았다. 카드의 축에서 꼬기만은 ${sp('나', 'filledA')}칸으로 치수만(${sp('가', 'filledA')})과 비슷하거나 조금 넓지만, 둘째 축에서는 ${sp('나', 'filledB')}칸으로 치수만(${sp('가', 'filledB')})보다 좁고, 모양 ${G.나.shapes}가지·평균 거리 ${G.나.meanDist}로 덜 흩어졌다. 둘 다 한 쪽이 두 축 모두 가장 넓다(${sp('다', 'filledA')} / ${sp('다', 'filledB')}칸).`,
    `꼬는 방법 가운데 하나 바꿔 끼우기가 가장 다른 모양을 낸다(모양 ${M['하나 바꿔 끼우기'].shapes}, ${M['하나 바꿔 끼우기'].filledA}칸). 차례 바꾸기는 모양 ${M['차례 바꾸기'].shapes}가지뿐이고, 되풀이는 대개 대지 밖으로 나간다.`,
    `액션 가짓수를 늘리면 꼬기만의 칸은 1→3개에서 ${V[0].twist.filledA}→${V[2].twist.filledA}칸으로 크게 늘고 넷째부터 무뎌진다. 기록은 다른데 모양이 같은 안이 꼬기만에서 ${G.나.sameShapeDiffRec}안이다.`,
    `주장 ${claims.length}개: ${tally}. 스물다섯 안을 이름을 가려 견주는 페이지를 따로 올렸다.`,
  ],
  abstract: `책임자는 형식을 막는 쪽으로 판정하지 말고 먼저 여러 안을 만들어 펼쳐 보자고 했고, 다양함은 액션의 조합을 꼬아 얻을 수 있으리라는 가설을 냈다 [C1, C4]. 이 보고서는 그 가설을 작게 시험한다. 대지 36 × 30 m 에 근린생활시설 한 채를 3 m × 3 m × 3.6 m 칸으로 짓는 매스 생성기를 만들고, 다섯 줄짜리 기준 기록에서 치수만 바꾼 무리, 조합만 꼰 무리, 둘 다 한 무리를 ${N}안씩 만들었다. 꼬는 방법은 차례 바꾸기, 거는 자리 바꾸기, 되풀이, 하나 바꿔 끼우기, 두 안 섞기의 다섯이다. 다양함은 MAP-Elites 처럼 축 두 벌의 5 × 5 칸을 몇 개 채웠는지로 쟀고, 축은 돌리기 전에 커밋했다 [C3, C7]. 결과는 가설에 반만 맞는다. 꼬기만으로는 카드의 축에서 치수만과 비슷하게 채우지만 다른 축에서는 좁고, 같은 모양이 자주 되풀이된다. 꼬기와 치수를 함께 할 때 두 축 모두 가장 넓다. 그래서 조합을 꼬는 것은 치수의 대신이 아니라, 치수가 닿지 못하는 골격을 여는 손잡이다. 꼬는 방법 가운데에서는 액션을 바꿔 끼우는 것이 거의 전부의 다양함을 낸다.`,
  questions: [
    '같은 수를 만들 때, 액션의 조합을 꼬는 쪽이 치수만 바꾸는 쪽보다 정말 더 다양한가.',
    '꼬는 방법(차례 바꾸기, 거는 자리 바꾸기, 되풀이, 하나 바꿔 끼우기, 두 안 섞기) 가운데 무엇이 가장 다른 형태를 내나.',
    '조합은 다른데 모양이 같은 것, 조합은 같은데 모양이 다른 것은 얼마나 되나. 쓰는 액션의 가짓수를 늘리면 다양함도 따라 느나, 어디서 무뎌지나.',
  ],
  sections: [
    { title: '시험의 꼴: 기록 다섯 줄, 무리 셋, 축 두 벌', body: [
      '이 시험은 엔진이 아니라 가설 하나를 재는 최소 생성기다. 매스는 3 m × 3 m 평면 칸에 층 높이 3.6 m 를 쌓은 칸의 모음이고, **기록**, 곧 액션 줄의 목록을 위에서부터 펼쳐 만든다 [C6]. 줄마다 액션 이름, **거는 자리**(동서남북, 네 모서리, 가운데 가운데 하나), 0~1 의 치수 셋을 적는다. 치수는 그 줄을 걸 때의 둘레 상자에 맞춰 칸 수로 바뀐다. #98 이 보였듯 같은 모양이 여러 기록에서 나올 수 있으므로, 안마다 기록을 함께 남겼다 [C5].',
      { figure: 'F1' },
      `기준 기록은 놓기 → 덧붙이기 → 쌓기 → 파내기 → 들어올리기의 다섯 줄이다 [F1]. 여기서 세 무리를 만든다. **(가) 치수만**은 다섯 줄과 거는 자리를 그대로 두고 치수만 새로 뽑는다. **(나) 꼬기만**은 치수를 그대로 두고 꼬는 방법을 1~4번 건다. 바꿔 끼운 액션은 그 자리의 치수를 물려받으므로 새 치수가 하나도 들어오지 않는다. **(다) 둘 다**는 꼰 뒤 치수를 새로 뽑는다. 씨앗은 무리 이름과 안 번호로 정해 세 무리가 같은 규칙을 쓴다 [C3].`,
      `거르는 것은 셋뿐이다: 떠 있는 덩어리, 대지 밖, 부피 0 [C2]. 그래도 걸러진 수가 적지 않다. 치수만은 ${N}안을 얻는 데 ${G.가.tries}번, 꼬기만은 ${G.나.tries}번, 둘 다는 ${G.다.tries}번을 시도했다 [C8]. 치수를 새로 뽑는 무리가 대지 밖으로 더 자주 나간다.`,
      `다양함은 축 두 벌로 쟀다. **카드의 축**은 한 덩어리 ↔ 흩어짐(땅에 닿은 면을 뺀 겉면적을 같은 부피 정육면체의 다섯 면과 견준 값)과 꽉 참 ↔ 비어 있음(둘레 상자에서 빈 비율)이다. **둘째 축**은 납작 ↔ 솟음(높이 ÷ 바닥 둘레의 너비)과 땅을 덮은 비율이다. 축마다 경계값 넷으로 5칸을 나눴고, 두 벌 모두 생성기를 처음 돌리기 전에 커밋했다 [C3]. 칸을 몇 개 채웠는지는 MAP-Elites 가 보는 값이고 [C7], 거기에 서로 다른 모양의 수와 모양끼리의 평균 거리를 곁들였다.`,
    ] },
    { title: '질문 1: 꼬기만으로는 치수만보다 더 다양하지 않다', body: [
      `카드의 축에서는 꼬기만이 치수만과 비슷하거나 조금 넓다. 여섯 번 돌린 범위로 치수만 ${sp('가', 'filledA')}칸, 꼬기만 ${sp('나', 'filledA')}칸이다 [C14, F3]. 그러나 꼬기만은 안이 한 칸에 몰린다. ${N}안 가운데 ${G.나.A[3][1]}안(${pct(G.나.A[3][1], N)}%)이 같은 칸에 들었고, 치수만은 가장 많은 칸도 ${Math.max(...G.가.A.flat())}안이다 [C15].`,
      { figure: 'F3' },
      `둘째 축으로 다시 펼치면 순서가 뒤집힌다. 치수만 ${sp('가', 'filledB')}칸, 꼬기만 ${sp('나', 'filledB')}칸이다 [C17, F4]. 카드는 결론이 축에 기대는지 보라고 했는데, 기댄다. 꼬기만은 높이와 땅을 덮는 비율을 거의 바꾸지 못한다. 치수를 그대로 두면 놓기의 크기(21 × 18 m, 5층)가 그대로 남기 때문이다.`,
      { figure: 'F4' },
      { table: nameTable },
      `칸 수 말고 다른 두 잣대도 같은 쪽을 가리킨다. 서로 다른 모양은 치수만이 ${sp('가', 'shapes')}개로 거의 전부 다르고, 꼬기만은 ${sp('나', 'shapes')}개다. 모양끼리의 평균 거리도 치수만 ${sp('가', 'meanDist')}, 꼬기만 ${sp('나', 'meanDist')}이다 [C16]. 우리 말로 바꾸면, 조합만 꼬면 같은 골격의 변주가 많이 되풀이되고, 치수만 바꾸면 크기와 비례가 넓게 흩어진다.`,
      { figure: 'F6' },
      `그런데 두 무리가 내는 다양함의 종류가 다르다 [F6]. 치수만은 늘 "가운데 덩어리 + 북쪽 날개 + 남서 위 덩어리"라는 골격 안에서 크기만 움직인다. 꼬기만은 크기가 같고 골격이 바뀐다: 날개의 방향, 필로티 자리, 중정의 유무. 둘을 합친 (다)가 두 축 모두 가장 넓은 것(${sp('다', 'filledA')}칸, ${sp('다', 'filledB')}칸)은 둘이 서로 다른 칸을 채운다는 뜻이다 [C14, C17]. 그래서 가설은 "조합을 꼬면 더 다양하다"가 아니라 "조합을 꼬면 치수로는 닿지 못하는 골격이 열린다"로 고쳐 적는 것이 맞다고 본다.`,
    ] },
    { title: '질문 2: 바꿔 끼우기가 다양함의 대부분을 낸다', body: [
      `꼬는 방법 다섯을 하나씩 따로 돌리면 차이가 크다 [F2, 표 2]. 하나 바꿔 끼우기가 모양 ${M['하나 바꿔 끼우기'].shapes}개, 카드 축 ${M['하나 바꿔 끼우기'].filledA}칸으로 가장 넓고, 혼자서 꼬기만 전체(${G.나.filledA}칸)에 가깝다 [C12]. 거는 자리 바꾸기는 모양은 ${M['거는 자리 바꾸기'].shapes}개로 많지만 칸은 ${M['거는 자리 바꾸기'].filledA}칸이다. 날개를 북쪽에서 동쪽으로 옮겨도 겉면적과 빈 비율은 비슷하기 때문이다 [C10].`,
      { figure: 'F2' },
      { table: methodTable },
      `차례 바꾸기는 ${N}안에서 모양이 ${M['차례 바꾸기'].shapes}개뿐이다 [C9]. 기준 기록의 줄은 대부분 서로 "상관없다". #120 이 액션 짝의 절반 넘게(276 중 157)를 순서를 바꿔도 같은 끝으로 계산한 것과 같은 결과다 [C24]. 되풀이는 덧붙이기나 쌓기를 한 번 더 걸면 대지 밖이나 높이 한계를 넘어 ${M['되풀이'].tries}번 시도에서 ${M['되풀이'].rejected['대지 밖']}번이 걸러졌다 [C11]. 두 안 섞기는 섞을 짝이 앞서 만든 안뿐이라, 처음에 다양하지 않으면 다양함을 키우지 못한다 [C13].`,
    ] },
    { title: '질문 3: 같은 모양, 다른 기록과 액션 가짓수', body: [
      `기록은 다른데 모양이 같은 안이 많다. 꼬기만 ${N}안의 기록은 ${G.나.records}가지인데 모양은 ${G.나.shapes}가지이고, ${G.나.sameShapeDiffRec}안이 다른 기록의 안과 모양이 같다 [C20]. 대부분은 차례만 바뀐 것과, 거는 자리를 바꿨지만 둘레 상자 안에서 같은 자리로 떨어진 것이다. 반대로 조합이 같은데 모양이 다른 것은 치수만 무리 전체다: 조합 하나에서 모양 ${G.가.shapes}가지 [C21]. 둘 다 무리에서는 조합 ${G.다.sigs}가지 가운데 ${G.다.sigMulti}가지가 치수에 따라 모양이 둘 이상이다.`,
      `액션 가짓수를 늘리면 다양함이 늘지만 금방 무뎌진다 [F5, C18]. 꼬기만의 카드 축 칸은 어휘 1개일 때 ${V[0].twist.filledA}칸, 3개에서 ${V[2].twist.filledA}칸, 6개에서 ${V[5].twist.filledA}칸, 11개에서 ${V[10].twist.filledA}칸이다. 치수만은 어휘와 거의 상관없이 ${Math.min(...V.map((r) => r.dims.filledA))}~${Math.max(...V.map((r) => r.dims.filledA))}칸에 머문다. 셋째부터 무뎌지는 까닭 하나는 이 시험의 꼴에 있다. 기준 기록은 다섯 줄로 정해져 있어, 새 액션은 바꿔 끼우기로만 들어오고 한 안에 고작 1~4번 들어온다 [C19]. 책임자의 "액션을 늘려나가면 점점 더 많은 가능성"은 기록을 길게 하거나 처음부터 짜는 시험에서 다시 봐야 한다.`,
      { figure: 'F5' },
      { table: vocabTable },
      `KPI 넷은 곁들이기만 했다 [C22]. 치수만은 연면적이 ${G.가.kpi.gfa[0]}~${G.가.kpi.gfa[2]} m² 로 스무 배 넘게 흔들리고, 꼬기만은 ${G.나.kpi.gfa[0]}~${G.나.kpi.gfa[2]} m² 이다. 프로그램 면적을 맞춰 견주려면 연면적을 고정하는 조건이 필요하다. 볕 비율은 남쪽 빛선만 본 어림이다 [C23].`,
      { table: kpiTable },
    ] },
  ],
  conclusion: [
    `조합을 꼬는 것은 치수를 바꾸는 것의 대신이 아니다. 꼬기만으로는 카드의 축에서 비슷하고 둘째 축에서 좁으며, 같은 모양이 되풀이된다. 둘을 함께 할 때 두 축 모두 가장 넓다 [C14, C16, C17]. 그래서 우리에게는: 생성기의 다양함은 "골격(조합)을 몇 가지 뽑고, 골격마다 치수를 여러 번" 의 두 겹으로 짜는 것이 맞다고 본다. 펼친 화면도 골격별 묶음과 치수별 묶음을 따로 보여 줄 수 있어야 한다.`,
    `꼬는 방법 가운데 바꿔 끼우기가 거의 전부다. 차례 바꾸기는 대부분의 액션이 서로 상관없어 모양을 바꾸지 못하고, 되풀이는 대지 밖으로 나간다 [C9, C11, C12]. 그래서 우리에게는: 액션 관계(#120)의 "상관없다" 짝은 생성할 때 차례를 바꿔 볼 필요가 없는 짝이고, 되풀이는 치수를 줄이며 걸어야 쓸모가 있다.`,
    `기록은 달라도 모양이 같은 안이 꼬기만에서 다섯에 하나꼴이다 [C20]. 그래서 우리에게는: 여러 안을 보여 줄 때 같은 모양은 하나로 묶고 "같은 모양이 기록 n 가지에서 나왔다"고 적어야 하고, 이는 원본이 기록이라는 결정(D-115)과 맞물린다.`,
    `남은 일: 기록 길이를 늘리거나 처음부터 짜는 생성, 연면적을 맞춘 견주기, 볕 계산을 그림자로 바꾸기, 그리고 책임자가 이름을 가린 화면에서 (가)·(나) 가운데 고르는 것.`,
  ],
  method: `Node ESM 스크립트로 계산했다. axes.mjs(축·무리 규칙·기준 기록, 돌리기 전 커밋), gen.mjs(액션 열둘·거르기·재기·꼬는 방법), run.mjs(무리를 만들고 results.json 을 씀), text.mjs(이 보고서). 무리마다 ${N}안, 씨앗 이름만 바꿔 다섯 번 더 돌려 범위를 적었다. 모양이 같은지는 둘레 상자의 구석으로 옮긴 칸 모음으로 보았다(대지 위 자리는 무시). 평균 거리는 같은 방식으로 맞춘 두 칸 모음의 자카드 거리를 모든 짝에 대해 평균했다. 스물다섯 안 페이지(variants/)는 칸마다 볕 비율이 가장 높은 안을 대표로 보인다.`,
  limitations: [
    '칸 매스다. 기울기, 곡면, 돌림(90° 말고), 꺾기(휘기)는 없다. #98 이 모자란 동사로 꼽은 것들이 여기서도 빠졌다.',
    '기준 기록이 하나다. 다른 기준 기록에서는 결론이 달라질 수 있다.',
    '(나)는 새 치수를 하나도 들이지 않는 가장 엄격한 꼬기다. 바꿔 끼운 액션이 다른 액션의 치수를 물려받는 것도 결과에 영향을 준다.',
    '축의 경계값은 짐작으로 미리 정했다. 꽉 참 0번 칸(빈 비율 0.1 미만)은 어느 무리도 거의 채우지 못한다.',
    '볕 비율은 남쪽 빛선과 동·서로 열린 면만 본 어림이다. 대지 밖의 이웃 건물은 없다고 보았다.',
    '스물다섯 안 페이지(variants/)는 three.js 대신 화면 그리기(canvas)로 칠했다. 카드 148 의 나무 그림체가 canvas 선 따기라 같은 그림 안에 심으려고 그렇게 했다. 그림자는 땅에만 떨어지고 매스 면에는 떨어지지 않는다.',
    'MAP-Elites 원문은 이번에 열지 않았다(검색 결과의 제목과 주소만 확인). 설명은 추정이다.',
  ],
  next: [
    '골격 n 개 × 치수 m 번의 두 겹 생성에서 칸이 어떻게 차나, 그리고 같은 수에서 (다)보다 넓은가.',
    '연면적을 맞춘 조건에서 다시 견주면 치수만의 이점이 얼마나 남나.',
    '책임자가 이름을 가린 (가)·(나) 화면에서 고른 쪽과 칸 수가 같은 쪽을 가리키나.',
  ],
  sources, claims, figures: F,
};
writeFileSync(here + 'data.json', JSON.stringify(data, null, 1));
console.log('claims', claims.length, tally, 'figures', F.length);
