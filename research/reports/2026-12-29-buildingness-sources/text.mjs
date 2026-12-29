// #162 보고서 data.json 을 만든다. node exp.mjs && node text.mjs && node blind/make.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { make, population, GROUPS, GROUP_IDS, AXES, EXTRA, N } from './exp.mjs';
import { CHECKS, CHECK_IDS, TH } from './check.mjs';
import { facesOfFloors, siteFace, frame } from './draw.mjs';
import { SEEDS } from './blind/make.mjs';

const here = new URL('.', import.meta.url).pathname;
const R = JSON.parse(readFileSync(here + 'results.json', 'utf8')).groups, NS = JSON.parse(readFileSync(here + 'nonsense159.json', 'utf8')).counts;
const r2 = (v) => Math.round(v * 100) / 100, pct = (a, b = N) => Math.round((100 * a) / b);
const GN = (g) => GROUPS[g].name;
const P = Object.fromEntries(GROUP_IDS.map((g) => [g, population(g)]));

// ---- 축측 칸: 덧붙인 덩어리(x)는 강조 ----
function axPanel(title, m, Hm, W = m.site.W, D = m.site.D) {
  const fr = frame(W, D, Hm), sh = (pts) => pts.map(([u, v]) => [r2(u - fr.u0), r2(v - fr.v0)]);
  const shapes = [{ kind: 'polygon', points: sh(siteFace(m.site.W, m.site.D)), role: 'grid' }];
  const fl = m.floors.map((f) => ({ ...f, parts: f.parts.map((p) => ({ ...p, tag: p.x ? 'x' : p.id === 'C' ? 'c' : '' })) }));
  for (const f of facesOfFloors(fl)) shapes.push({ kind: 'polygon', points: sh(f.pts), role: f.tag === 'x' ? 'zone' : 'mass' });
  return { title, width: r2(fr.u1 - fr.u0), height: r2(fr.v1 - fr.v0), shapes };
}
const Hof = (m) => (m.floors.at(-1)?.z1 || 0) + 1;
const F = [];

// F1 서식 전과 후: 같은 뽑기를 좌표로 적은 것과 다듬은 말로 적은 것
const recOf = (it) => it.rec.find((r) => r.x && !r.dropped) || {};
const pairs = [];
for (const k of ['stack', 'cant', 'lifted']) {
  const s = P.none.findIndex((it, s) => it.extras[0] === k && P.lang[s].written[0] === EXTRA[k].act && !/~0층/.test(recOf(P.lang[s]).support || '') && it.after.some((x) => ['float', 'overhang', 'out'].includes(x)));
  if (s >= 0) pairs.push([k, s]);
}
const H1 = Math.max(...pairs.flatMap(([, s]) => [Hof(P.none[s]), Hof(P.lang[s])]));
const W1 = Math.max(...pairs.map(([, s]) => P.none[s].site.W)), D1 = Math.max(...pairs.map(([, s]) => P.none[s].site.D));
F.push({ id: 'F1', view: 'axon', wide: true, caption: `액션 서식의 전과 후. 같은 씨앗의 같은 뽑기(대지·주된 생각·돕는 액션·덧붙이는 액션과 그 난수)를 윗줄은 좌표로 적는 말로, 아랫줄은 다듬은 말로 적었다. 진한 칸이 덧붙인 덩어리다. ${pairs.map(([k, s], i) => `(${String.fromCharCode(97 + i)})·(${String.fromCharCode(100 + i)}) 씨앗 ${s}의 ${EXTRA[k].act}: 전 "${recOf(P.none[s]).at}" → 후 "${recOf(P.lang[s]).at}, 받치는 것 ${recOf(P.lang[s]).support}"`).join('. ')}. 남서쪽 위에서 본 등각 축측, 같은 축척, 옅은 선은 대지 [C8, C9, C10]`,
  panels: [...pairs.map(([k, s]) => axPanel(`전 · ${EXTRA[k].act}`, P.none[s], H1, W1, D1)), ...pairs.map(([k, s]) => axPanel(`후 · ${EXTRA[k].where}`, P.lang[s], H1, W1, D1))] });

// F2 네 무리, 같은 씨앗
const seeds2 = [1, 2];
const small = Object.fromEntries(GROUP_IDS.map((g) => [g, P[g].filter((it) => it.me.gfa < 0.3 * it.target).length]));
const H2 = Math.max(...seeds2.flatMap((s) => GROUP_IDS.map((g) => Hof(P[g][s])))), W2 = Math.max(...seeds2.map((s) => P.none[s].site.W)), D2 = Math.max(...seeds2.map((s) => P.none[s].site.D));
F.push({ id: 'F2', view: 'axon', wide: true, caption: `네 무리를 같은 씨앗으로 나란히. 줄마다 씨앗 하나(${seeds2.join('·')}), 칸은 왼쪽부터 ${GROUP_IDS.map(GN).join(' · ')}. 같은 대지·같은 주된 생각에서 출발해 적는 말과 밖의 검사만 다르다. 밖에서만 무리는 떠 있던 덩어리를 땅까지 내려 앉혀 작은 덩어리가 대지에 흩어지기 쉽고, 언어만 무리는 까닭 칸이 비거나 붙일 자리가 없는 덧붙이기가 적히지 않아 몸통 하나로 남기 쉽다. 씨앗 2 의 언어만·둘 다는 대지 폭이 10 m 남짓이라 남기는 최소 폭(5.5 m)이 위층을 모두 덜 올려 1층 하나로 무너졌다 [C11, C13, C15, C25]`,
  panels: seeds2.flatMap((s) => GROUP_IDS.map((g) => axPanel(`${s} · ${GN(g)}`, P[g][s], H2, W2, D2))) });

// F3 걸린 수와 남은 수
function barPanel(g) {
  const sh = [], X0 = 7.5, sc = 10 / N, SHORT = { out: '대지 밖', broken: '꼬임·부피 0', thin: '얇음', float: '떠 있음', overhang: '받침 부족', path: '길 없음', light: '빛 깊이' };
  CHECK_IDS.forEach((k, i) => {
    const y = r2(13 - i * 1.8), b = R[g].before[k], a = R[g].after[k];
    sh.push({ kind: 'text', at: [0.1, y], anchor: 'start', text: SHORT[k] });
    if (b) sh.push({ kind: 'polygon', points: [[X0, y - 0.5], [r2(X0 + b * sc), y - 0.5], [r2(X0 + b * sc), y + 0.5], [X0, y + 0.5]], role: 'ghost' });
    if (a) sh.push({ kind: 'polygon', points: [[X0, y - 0.35], [r2(X0 + a * sc), y - 0.35], [r2(X0 + a * sc), y + 0.35], [X0, y + 0.35]], role: 'mass' });
    sh.push({ kind: 'text', at: [r2(X0 + Math.max(a, b) * sc + 0.3), y], anchor: 'start', text: a === b ? String(b) : `${b}→${a}` });
  });
  sh.push({ kind: 'polyline', points: [[X0, 0.6], [X0, 14]], role: 'note' });
  return { title: GN(g), width: 21, height: 14.5, shapes: sh };
}
F.push({ id: 'F3', view: 'diagram', wide: true, caption: `무리마다 검사에 걸린 안의 수(${N}안 가운데, 종류마다 한 번). 빈 막대는 다 만든 직후, 채운 막대는 밖의 검사가 고친 뒤다(아무것도 없음·언어만 무리는 재기만 하고 고치지 않아 둘이 같다). 문턱: 얇음 ${TH.thin} m, 받침 ${TH.support * 100} %, 계단이 지날 겹침 ${TH.stair} m², 빛 깊이 ${TH.light} m(모두 시험값) [C11, C12, C13, C14]`, panels: GROUP_IDS.map(barPanel) });

// F4 다양함: #153 의 축 두 벌
function gridShapes(g, [ox, oy], size = 2) {
  const sh = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
    const x = ox + i * size, y = oy + j * size, n = g[j][i];
    sh.push({ kind: 'polygon', points: [[x, y], [x + size, y], [x + size, y + size], [x, y + size]].map((q) => q.map(r2)), role: n ? 'zone' : 'grid' });
    if (n) sh.push({ kind: 'text', at: [r2(x + size / 2), r2(y + size / 2)], text: String(n) });
  }
  return sh;
}
const gp = (g, set) => ({ title: `${GN(g)} — ${set === 'A' ? R[g].filledA : R[g].filledB}칸`, width: 12.5, height: 13.4, shapes: [...gridShapes(R[g][set], [1.5, 1.5]), { kind: 'text', at: [6.5, 0.6], text: `${AXES[set].x.label} →` }, { kind: 'text', at: [1.5, 12.6], anchor: 'start', text: `↑ ${AXES[set].y.label}` }] });
F.push({ id: 'F4', view: 'diagram', wide: true, caption: `다양함: #153 이 돌리기 전에 적어 둔 축 두 벌로 네 무리(각 ${N}안)를 펼친 5 × 5 칸. 윗줄은 카드의 축(흩어짐 × 비어 있음), 아랫줄은 둘째 축(솟음 × 땅 덮음). 칸 안의 수는 안의 수다. 아무것도 없음 ${R.none.filledA}·${R.none.filledB}칸, 언어만 ${R.lang.filledA}·${R.lang.filledB}칸, 밖에서만 ${R.check.filledA}·${R.check.filledB}칸, 둘 다 ${R.both.filledA}·${R.both.filledB}칸 [C16, C17]`,
  panels: [...GROUP_IDS.map((g) => gp(g, 'A')), ...GROUP_IDS.map((g) => gp(g, 'B'))] });

// F5 건물다움(자동 셈, 참고)과 다양함을 한 판에
{
  const sh = [], X = (v) => r2(2 + (v / 50) * 14), Y = (v) => r2(1.5 + (1 - v) * 10);
  sh.push({ kind: 'polyline', points: [[2, 1.5], [16.5, 1.5]], role: 'note' }, { kind: 'polyline', points: [[2, 1.5], [2, 11.8]], role: 'note' });
  for (const t of [0, 10, 20, 30, 40, 50]) sh.push({ kind: 'polyline', points: [[X(t), 1.5], [X(t), 11.5]], role: 'grid' }, { kind: 'text', at: [X(t), 0.9], text: String(t) });
  for (const t of [0.25, 0.5, 0.75, 1]) sh.push({ kind: 'polyline', points: [[2, Y(1 - t)], [16.5, Y(1 - t)]], role: 'grid' }, { kind: 'text', at: [1.8, Y(1 - t)], anchor: 'end', text: `${t * 100}%` });
  const off = { none: [0.3, 0.5], lang: [0.3, -0.6], check: [-0.3, 0.6], both: [0.3, 0.6] };
  for (const g of GROUP_IDS) { const x = X(R[g].filledA + R[g].filledB), y = Y(R[g].badAfter / N); sh.push({ kind: 'circle', at: [x, y], r: 0.25, role: 'accent' }, { kind: 'text', at: [r2(x + off[g][0]), r2(y + off[g][1])], anchor: off[g][0] > 0 ? 'start' : 'end', text: `${GN(g)} (걸림 ${pct(R[g].badAfter)}%)` }); }
  sh.push({ kind: 'text', at: [16.5, 0.3], anchor: 'end', text: '다양함: 채운 칸(두 벌 합, 50 중) →' }, { kind: 'text', at: [2.2, 12.2], anchor: 'start', text: '↑ 자동 셈에 걸리지 않은 안의 비율' });
  F.push({ id: 'F5', view: 'diagram', caption: `건물다움과 다양함을 한 판에. 가로는 F4 의 채운 칸(두 벌 합), 세로는 자동 셈(떠 있음·받침 모자람·대지 밖·꼬임·얇은 조각·닿는 길 없음)에 하나도 걸리지 않은 안의 비율이다. 자동 셈은 우리가 정한 잣대이고 밖의 검사와 같은 잣대라, 밖의 검사를 쓴 무리에게 유리하다. 판단은 이름 가린 화면에서 책임자가 한다 [C12, C16, C18]`, width: 17, height: 12.6, shapes: sh });
}

// F6 떠 있는 건물을 다듬은 서식으로 적어 보기, 실제 건물 셋(모식 단면, 원문 서술에서 재구성)
{
  const box = (x0, y0, x1, y1, role = 'mass') => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], role });
  const ground = { kind: 'polyline', points: [[0, 0.5], [12, 0.5]], role: 'cut' };
  const T = (x, y, t, anchor = 'start') => ({ kind: 'text', at: [x, y], anchor, text: t });
  const pan = [
    { title: '떠 있는 덩어리', shapes: [ground, box(1, 0.5, 6, 9.5), box(7.5, 6.5, 11, 9.5, 'zone'), box(7.5, 0.5, 11, 6.5, 'ghost'), T(9.25, 3.5, '받치는 것: ?', 'middle'), T(1, 11, '자리: ? (위에도 붙여도 아님)')] },
    { title: '매달기(B12)', shapes: [ground, box(1, 0.5, 4, 3.5), box(1, 3.5, 11, 6.5, 'zone'), box(1, 6.5, 11, 9.5), { kind: 'polyline', points: [[1, 6.5], [3.5, 9.5], [6, 6.5], [8.5, 9.5], [11, 6.5]], role: 'accent' }, { kind: 'arrow', points: [[8, 5], [8, 7.8]], role: 'accent' }, T(1, 11, '받치는 것: 위층 트러스')] },
    { title: '필로티(B11)', shapes: [ground, box(2, 0.5, 2.6, 3.5, 'cut'), box(9.4, 0.5, 10, 3.5, 'cut'), box(1.5, 3.5, 10.5, 12.5), T(1, 13.8, '받치는 것: 기둥')] },
    { title: '크게 내밀기(추정)', shapes: [ground, box(1, 0.5, 6, 12.5), box(6, 6.5, 11, 9.5, 'zone'), T(1, 13.8, '붙는 것: 본체 · 깊이 5 m')] },
  ].map((p) => ({ ...p, width: 12, height: 14.5 }));
  F.push({ id: 'F6', view: 'section', wide: true, caption: `다듬은 서식으로 적어 보기(모식 단면, 우리가 원문 서술에서 재구성). (a) 떠 있는 덩어리는 자리 칸("무엇 위에 / 무엇에 붙여")과 받치는 것 칸이 모두 비어 적히지 않는다. 막히는 자리가 바로 받치는 것 칸이다. (b) 2층을 3층 트러스에 매단 건물(B12)은 받치는 것이 아래가 아니라 위다. 받치는 것을 "아래 덩어리"로만 두면 적지 못한다. (c) 필로티 위 몸통(B11)은 받치는 것이 덩어리가 아니라 기둥이다. (d) 크게 내민 덩어리는 붙는 것은 적히지만 내민 깊이가 이번 기본 구간(1.2~3 m)을 넘는다 [C19, C20, C21, C22]`, panels: pan });
}

// ---- 표 ----
const k = (g, id) => R[g].before[id];
const kindTable = { caption: '표 1. 말이 안 되는 것의 종류. 어디서 잡는 것이 가장 싼가와 그 까닭. 수는 네 무리 가운데 아무것도 없음 → 언어만(재기만, 250안 중) [C3, C4, C5, C6, C11, C13, C14]', head: ['종류', '어디서', '까닭', '근거'],
  rows: [
    ['떠 있는 덩어리', '언어', '자리를 "무엇 위에 / 무엇에 붙여"로 적으면 적을 수 없다', `#153 시도 467 중 52 · 이번 ${k('none', 'float')} → ${k('lang', 'float')}`],
    ['대지 밖', '언어', '자리가 기존 덩어리와 대지 경계에 걸린다', `#153 165/467, #159 첫 판 53/322 · 이번 ${k('none', 'out')} → ${k('lang', 'out')}`],
    ['닿는 길 없음', '언어(대부분) + 밖', '위에·붙여로 적으면 아래·옆과 겹쳐 계단이 지난다. 남는 것은 다 만들어 봐야 안다', `이번 ${k('none', 'path')} → ${k('lang', 'path')}`],
    ['받침 모자람(크게 내밂)', '언어 + 밖', '받치는 것과 내민 깊이를 적게 하면 준다. 밖의 검사는 기둥을 몰라 필로티를 잘못 건다', `이번 ${k('none', 'overhang')} → ${k('lang', 'overhang')}`],
    ['얇은 판·기둥·바늘 탑', '언어의 기본값 + 밖', '남기는 최소 폭을 기본값으로, 그래도 남는 것(일조 사선, 1층 홈)은 덜 올리기', `#159 N1 · 이번 ${k('none', 'thin')} → ${k('lang', 'thin')}`],
    ['띠·혹', '언어의 기본값', '기둥 줄까지 맞추기, 한 변 전체로 열기(#159 고친 판)', `#159 b1 → b 에서 줄어듦(에이전트 셈)`],
    ['흩어짐(테트리스)', '습관 + 언어의 까닭 칸', '밖의 검사는 잡지 못한다. 고치면 오히려 땅에 작은 덩어리가 흩어진다', `#153 표본 24 중 N3 ${NS.old.bad.filter((b) => b[1] === 'N3').length}`],
    ['생각이 안 보임', '습관 + 사람', '주된 생각 하나와 어울리는 짝. 잣대로 재기 어렵다', `#159 b 표본 24 중 N4 ${NS.b.bad.filter((b) => b[1] === 'N4').length}`],
    ['빛이 안 닿는 깊이', '밖', '다 만들어 봐야 안다. 언어로는 줄지 않았다', `이번 ${k('none', 'light')} → ${k('lang', 'light')}`],
    ['꼬인 윤곽·부피 0', '밖', '생성기 잘못. 사람 앞에 내기 전에 잡는다', `#159 첫 판 23/322 · 이번 ${k('none', 'broken')}`],
  ] };
const formTable = { caption: '표 2. 액션 서식의 전과 후. 후의 굵은 칸이 꼭 적는 칸이다. 다듬은 말에서 까닭이 빈칸이면 그 줄은 적히지 않는다(이번 시험의 규칙) [C8, C9, C10]', head: ['액션', '전: 좌표로 적는 말', '후: 자리', '후: 받치는 것', '후: 까닭'],
  rows: [
    ['덧쌓기', '좌표 (x, y), n층부터, 가로 × 세로', '위에: 덩어리의 맨 위층 지붕, 두 선 맞춤', '아래 덩어리', '조망·외부 공간 / 면적 더하기 / 채광·일사 / 가로·진입 / 주차'],
    ['내밀기', '좌표, 층, 크기', '붙여: 덩어리의 한 변(남·북·동·서), 층', '붙는 몸통, 내민 깊이 1.2~3 m', '같음'],
    ['들어올린 덩어리', '좌표, 층(2~3층부터), 크기', '붙여: 덩어리의 한 변', '코어(땅에서 들어올린 층 아래까지)', '같음'],
    ['들어올리기(필로티, #159)', '1층 홈의 자리와 크기', '1층의 남서·남동 모서리', '남은 1층, 없으면 코어', '주차 / 가로·진입'],
  ] };
const resTable = { caption: `표 3. 네 무리(각 ${N}안, 같은 씨앗 0~${N - 1}). 걸림은 자동 셈의 종류(빛 깊이 빼고) 가운데 하나라도 걸린 안. 덧붙이기는 뽑힌 ${R.none.written}줄 가운데 적힌 줄 [C11, C12, C15, C16, C17]`, head: ['무리', '덧붙이기 적힘', '걸린 안', '고친 안', '남은 안', '카드 축 칸', '둘째 축 칸', '골격 조합'],
  rows: GROUP_IDS.map((g) => [GN(g), `${R[g].written}/${R.none.written}`, String(R[g].flaggedBad), GROUPS[g].X ? String(R[g].fixed) : '-', String(R[g].badAfter), String(R[g].filledA), String(R[g].filledB), String(R[g].combos)]) };
const bldTable = { caption: '표 4. 실제 건물을 다듬은 서식으로 적어 보기. B 는 #158 이 출처 페이지에서 읽은 열세 채의 번호. 마지막 둘은 작성자 기억(추정) [C19~C24]', head: ['건물', '조작(#158 의 기록)', '자리', '받치는 것', '까닭', '적히나'],
  rows: [
    ['B4 면목동 클로버', '네 덩어리로 나누기, 1층을 파낸 필로티, 정북 사선', '대지 위 네 덩어리, 서로 붙여', '남은 1층 덩어리와 기둥', '이웃·시선, 주차, 일조 사선', '적힘(받치는 것에 기둥이 있어야)'],
    ['B5 소슴당인', '사선 자르기, 앞에서 물러나기, 처마 내밀기', '몸통 위·앞 도로 쪽 변에 붙여', '몸통', '일조 사선, 가로·진입, 채광·일사', '적힘'],
    ['B11 이유엠 155.3', '필로티로 정방형 매스를 띄움', '대지 위, 1층은 기둥', '기둥', '가로·진입', '받치는 것에 "기둥"이 있으면 적힘'],
    ['B12 드림넥스트', '3층 트러스에 2층을 매달아 1층을 엶', '2층은 3층 아래에 매달아', '위층 트러스', '가로·진입', '받치는 것이 "아래"뿐이면 못 적음'],
    ['B1 신사동 근생', '3·4층 테라스, 1층 상점을 넓게', '아래층 위에 물러나', '아래 덩어리', '조망·외부 공간, 가로·진입', '적힘'],
    ['B2 에이온 빌딩', '층마다 바깥 공간, 1층 큰 열린 공간', '아래층 위에 물러나', '아래 덩어리', '조망·외부 공간', '적힘'],
    ['크게 내민 세대 덩어리(추정)', '본체 북쪽 면에서 세대 덩어리를 크게 내밂', '본체 면에 붙여', '본체(트러스)', '면적 더하기(어림)', '내민 깊이가 기본 구간을 넘음: 기본값이면 적힘, 막는 값이면 못 적음'],
    ['두 탑을 잇는 공중 다리(추정)', '두 탑을 위에서 꺾어 이음', '두 탑에 붙여', '두 탑', '잇기(어림)', '붙는 것이 둘인 칸이 있어야 적힘'],
  ] };

// ---- 출처와 주장 ----
const sources = [
  { id: 'S1', title: '이슈 #162 카드 본문(배경, 질문, 가져올 것, 주의)', url: 'https://github.com/lvnovrthts/archlang/issues/162', kind: '원전' },
  { id: 'S2', title: '12-28 저녁 회의록 7절(meetings/2026-12-28-evening.md)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-28-evening.md', kind: '원전' },
  { id: 'S3', title: 'ADR-0073(D-241 거르는 것은 셋뿐), ADR-0075(D-250, D-251, 정하지 않은 것)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0073-generate-first-judge-as-advice.md', kind: '원전' },
  { id: 'S4', title: '#159 생성기 v1(브랜치 claude/research-159-outline-mass-v1 커밋 4077e5b: gen.mjs, results.json, nonsense.json, decisions.md). 이 폴더에 복사', url: 'https://github.com/lvnovrthts/archlang/issues/159', kind: '해설' },
  { id: 'S5', title: '#158 근린생활시설 열세 채(브랜치 claude/research-158-neighborhood-dims-reasons 커밋 91b2429: buildings.mjs BUILDINGS·MOVES)', url: 'https://github.com/lvnovrthts/archlang/issues/158', kind: '해설' },
  { id: 'S6', title: '#153 매스 여러 안 v0(research/reports/2026-12-28-twisted-mass-variants/axes.mjs)', url: 'https://github.com/lvnovrthts/archlang/issues/153', kind: '해설' },
  { id: 'S7', title: '이 카드의 계산: exp.mjs, check.mjs, results.json, exp.test.mjs', url: '', kind: '해설' },
  { id: 'S8', title: '이 카드의 이름 가린 화면: blind/index.html(blind/make.mjs)', url: '', kind: '해설' },
  { id: 'S9', title: '작성자의 기억(건축 사례 일반)', url: '', kind: '기억' },
];
const c = (id, claim, source, locator, grade, quote = '') => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : 'research 에이전트' });
const liftOver = P.lang.filter((it) => it.after.includes('overhang') && it.sups.includes('lift')).length, langOver = P.lang.filter((it) => it.after.includes('overhang')).length;
const blank = P.lang.reduce((s, it) => s + it.rec.filter((r) => r.dropped && /까닭/.test(r.note)).length, 0), noRoom = R.lang.dropped - blank;
const claims = [
  c('C1', '책임자는 공중에 뜬 건물은 선을 넘는다고 했고, 건물다운 매스를 형식 언어를 다듬어 얻을지 언어 밖의 제한이 필요한지 물었다.', 'S2', '7절 첫 줄', '원문확인', '공중에 뜬 건물 이런 건 선넘이잖아'),
  c('C2', '회의는 언어·사례에서 온 습관·밖의 검사가 맡는 일이 다르다는 가설을 냈고 확정하지 않았다.', 'S1', '배경 셋째 줄', '원문확인'),
  c('C3', 'D-241 은 거르는 것을 떠 있는 덩어리, 대지 밖, 부피 0 셋으로 두었다.', 'S3', 'ADR-0073 결정 4', '원문확인'),
  c('C4', `#153 의 (다) 무리는 250안을 얻는 데 467번 시도했고, 대지 밖 165번과 떠 있는 덩어리 52번을 걸렀다. #159 첫 판은 322번 시도에 대지 밖 53번, 꼬인 윤곽 23번이었다.`, 'S4', 'results.json groups.old·a.rejected', '원문확인'),
  c('C5', `#159 가 표본 24안씩을 보고 센 말이 안 되는 안의 기준은 얇음, 띠·혹, 흩어짐, 생각이 안 보임 넷이고, #153 은 흩어짐이 ${NS.old.bad.filter((b) => b[1] === 'N3').length}안으로 가장 많았다. 센 사람은 에이전트다.`, 'S4', 'nonsense.json criteria, counts.old', '추정'),
  c('C6', '#159 는 가중치와 선 맞추기만 넣은 판에서 말이 안 되는 안이 줄지 않았고, 필로티가 남긴 띠·얇아진 위층·바늘 탑을 고친 뒤에 16 에서 7 로 줄었다고 적었다(에이전트 셈).', 'S4', 'nonsense.json counts.b1·b, 보고서 C17·C18', '추정'),
  c('C7', `네 무리는 같은 씨앗 0~${N - 1}에서 같은 골격(대지·목표 연면적·주된 생각·돕는 액션)과 치수, 덧붙이기 뽑기를 쓰고 무리만 다르다(시험으로 확인).`, 'S7', 'exp.mjs make, exp.test.mjs 첫 시험', '원문확인'),
  c('C8', '다듬은 말은 덧붙이는 액션의 자리를 기존 덩어리의 지붕(위에)이나 한 변(붙여)으로 적고, 받치는 것과 까닭을 꼭 적게 했다. 까닭이 빈칸이면 그 줄은 적히지 않는다.', 'S7', 'exp.mjs applyLang', '원문확인'),
  c('C9', `좌표로 적는 말에서 덧붙이기의 까닭 칸은 30 % 가 빈칸이 되게 뽑았다. 이 비율은 작성자가 정한 시험값이다.`, 'S7', 'exp.mjs extrasDraw', '추정'),
  c('C10', `덧붙이기는 ${R.none.written}줄이 뽑혔고 다듬은 말에서 ${R.lang.written}줄이 적혔다. 적히지 않은 ${R.lang.dropped}줄 가운데 ${blank}줄은 까닭이 빈칸이어서, ${noRoom}줄은 붙이거나 얹을 자리가 모자라서다.`, 'S7', 'results.json groups.lang.written·dropped, exp.mjs', '원문확인'),
  c('C11', `자동 셈의 종류(떠 있음·받침 모자람·대지 밖·꼬임·얇은 조각·닿는 길 없음)에 하나라도 걸린 안은 아무것도 없음 ${R.none.flaggedBad}, 언어만 ${R.lang.flaggedBad}안이다. 떠 있음은 ${k('none', 'float')} → ${k('lang', 'float')}, 대지 밖 ${k('none', 'out')} → ${k('lang', 'out')}, 닿는 길 없음 ${k('none', 'path')} → ${k('lang', 'path')}이다.`, 'S7', 'results.json groups.none·lang.before', '원문확인'),
  c('C12', `밖에서만 무리는 ${R.check.flaggedBad}안이 걸려 ${R.check.fixed}안을 고쳤고 ${R.check.badAfter}안이 남았다. 둘 다 무리는 ${R.both.flaggedBad}안이 걸려 ${R.both.badAfter}안이 남았다. 버린 안은 없다.`, 'S7', 'results.json groups.check·both', '원문확인'),
  c('C13', `밖에서만 무리에서 떠 있던 덩어리는 받치는 것이 나올 때까지 내려 앉혀, 아래에 아무것도 없으면 땅까지 내려온다. 그래서 몸통과 떨어진 작은 덩어리가 대지에 남는다.`, 'S7', 'check.mjs 4번, F2', '원문확인'),
  c('C14', `언어만 무리에 남은 받침 모자람 ${langOver}안 가운데 ${liftOver}안은 필로티(들어올리기)가 있는 안이다. 검사는 기둥을 그리지 않아 필로티 위 몸통을 받침이 모자라다고 잰다.`, 'S7', 'results.json, exp.mjs·check.mjs', '원문확인'),
  c('C15', `언어만 무리에도 얇은 조각이 ${k('lang', 'thin')}안 남았다. #159 고친 판의 남기는 최소 폭이 1층 홈과 일조 사선이 남기는 조각까지는 막지 못한다.`, 'S7', 'results.json groups.lang.before.thin', '원문확인'),
  c('C16', `#153 의 축 두 벌로 재면 채운 칸은 아무것도 없음 ${R.none.filledA}·${R.none.filledB}, 언어만 ${R.lang.filledA}·${R.lang.filledB}, 밖에서만 ${R.check.filledA}·${R.check.filledB}, 둘 다 ${R.both.filledA}·${R.both.filledB}칸이다(25칸씩).`, 'S7', 'results.json groups.*.filledA·filledB', '원문확인'),
  c('C17', `주된 생각·돕는 액션·적힌 덧붙이기의 조합은 아무것도 없음과 밖에서만 ${R.none.combos}가지, 언어만과 둘 다 ${R.lang.combos}가지다.`, 'S7', 'results.json groups.*.combos', '원문확인'),
  c('C18', '자동 셈의 문턱(얇음 5.5 m, 받침 50 %, 계단 겹침 12 m², 빛 깊이 8 m)은 작성자의 시험값이다. 5.5 m 만 #158 의 관측 최솟값에서 왔다.', 'S7', 'check.mjs TH', '추정'),
  c('C19', '#158 은 드림넥스트(B12)가 3층 트러스에 2층을 매달아 1층 구조를 줄이고 도시로 크게 열었다고 적었다.', 'S5', 'buildings.mjs MOVES(B12, 1층 열기)', '2차자료'),
  c('C20', '#158 은 이유엠 155.3(B11)이 지상층에 필로티를 두어 정방형 매스를 띄웠다고 적었다.', 'S5', 'buildings.mjs MOVES(B11, 들어올리기)', '2차자료'),
  c('C21', '#158 은 면목동 클로버(B4)가 네 덩어리로 나뉘고 1층을 파내 필로티 주차장을 두며 정북 사선으로 잘렸다고, 소슴당인(B5)이 사선·물러나기·처마 내밀기를 했다고 적었다.', 'S5', 'buildings.mjs MOVES(B4, B5)', '2차자료'),
  c('C22', '본체 면에서 세대 덩어리를 수 m 넘게 내민 집합주택과, 두 탑을 위에서 꺾어 이은 고층 건물이 지어져 있다(작성자 기억, 이름과 치수는 확인하지 않음).', 'S9', '-', '추정'),
  c('C23', '#158 은 신사동 근생(B1)이 3·4층에 넓은 테라스를 두고, 에이온 빌딩(B2)이 층마다 바깥 공간을 두었다고 적었다.', 'S5', 'buildings.mjs MOVES(B1, B2)', '2차자료'),
  c('C25', `연면적이 목표의 30 % 에 못 미치는 안은 아무것도 없음 ${small.none}, 언어만 ${small.lang}, 밖에서만 ${small.check}, 둘 다 ${small.both}안이다. 언어 쪽의 대부분은 좁은 대지에서 몸통 폭이 5.5 m 에 못 미쳐 위층을 모두 덜 올린 안이다.`, 'S7', 'exp.mjs make, gen.mjs build(fix2 덜 올리기), results 재계산', '원문확인'),
  c('C24', `이름 가린 화면은 씨앗 ${SEEDS[0]}~${SEEDS.at(-1)}의 네 무리 ${SEEDS.length * 4}안을 고정 씨앗으로 섞어 같은 축척으로 보이고, 무리 이름은 "다 골랐어요" 뒤에만 보인다.`, 'S8', 'blind/make.mjs', '원문확인'),
];
const grades = claims.reduce((t, x) => ((t[x.grade] = (t[x.grade] || 0) + 1), t), {});
const tally = `원문확인 ${grades['원문확인'] || 0} / 2차자료 ${grades['2차자료'] || 0} / 추정 ${grades['추정'] || 0}`;

const data = {
  id: 'R-2026-12-29-buildingness-sources',
  title: '건물다움은 어디서 오나 v0: 형식 언어를 다듬기와 밖에서 제한하기를 같은 생성기에서 견주기',
  date: '2026-12-29', dept: 'research', issue: 162,
  summary: [
    `같은 씨앗 250개로 네 무리(아무것도 없음·언어만·밖에서만·둘 다)를 만들었다. 자동 셈에 걸린 안은 ${R.none.flaggedBad} → 언어만 ${R.lang.flaggedBad}, 밖에서만 고친 뒤 ${R.check.badAfter}, 둘 다 ${R.both.badAfter}. 버린 안은 없다.`,
    `떠 있음·대지 밖·닿는 길 없음은 자리를 "무엇 위에 / 무엇에 붙여"로 적으면 거의 사라진다(${k('none', 'float')}·${k('none', 'out')}·${k('none', 'path')} → ${k('lang', 'float')}·${k('lang', 'out')}·${k('lang', 'path')}). 빛 깊이와 흩어짐은 언어로 줄지 않는다.`,
    `밖의 검사로 고치면 떠 있던 덩어리가 땅에 흩어지고(테트리스), 기둥을 몰라 필로티를 잘못 건다. 언어는 덧붙이기 ${R.lang.dropped}/${R.none.written}줄을 적지 못해 다양함(카드 축 ${R.none.filledA} → ${R.lang.filledA}칸)을 잃는다.`,
    `실제 건물 여덟 채를 다듬은 서식으로 적으니 매달린 2층(B12)과 필로티(B11)가 "받치는 것 = 아래 덩어리"로는 안 적힌다. 받치는 것은 아래·위·옆·기둥 넷이어야 한다.`,
    `주장 ${claims.length}개: ${tally}. 이름 가린 화면(blind/, 24안)에서 책임자가 고르는 것이 판단이다.`,
  ],
  abstract: `책임자는 공중에 뜬 건물은 선을 넘는다고 하면서, 건물다운 매스를 형식 언어를 다듬어 얻을지 언어 밖의 제한으로 얻을지 물었다 [C1]. 이 카드는 #159 의 생성기를 그대로 가져와 같은 씨앗 250개로 네 무리를 만들었다: 아무것도 없음, 언어만, 밖에서만, 둘 다 [C7]. 다듬은 말은 덧붙이는 덩어리의 자리를 "무엇 위에 / 무엇에 붙여"로 적고, 받치는 것과 까닭을 꼭 적게 한다 [C8]. 밖의 검사는 떠 있음, 받침, 닿는 길, 얇음, 빛 깊이를 재고, 걸린 까닭을 적은 뒤 고칠 수 있는 것은 고치며 안을 버리지 않는다 [C12]. 떠 있음·대지 밖·닿는 길 없음은 언어만으로 거의 사라졌지만 빛 깊이는 그대로였고, 밖에서만 고친 무리는 자동 셈은 줄었지만 덩어리가 땅에 흩어졌다 [C11, C13]. 대가는 다양함이다. 언어는 까닭이 비거나 자리가 없는 덧붙이기를 적지 못한다 [C10, C16]. 실제 건물을 다듬은 서식으로 적으니, 받치는 것을 "아래 덩어리"로만 두면 매달린 층과 필로티를 적지 못했다 [C19, C20]. 우리가 센 수는 참고이고, 건물다움은 이름 가린 화면에서 책임자가 고른다 [C24].`,
  questions: [
    '말이 안 되는 안은 어떤 종류인가. 종류마다 언어, 습관, 밖의 검사 가운데 어디서 잡는 것이 가장 싼가.',
    '언어만 다듬었을 때와 밖에서만 제한했을 때, 건물다운 안의 비율과 다양함은 각각 얼마나 달라지나.',
    '언어를 다듬으면 적을 수 없게 되는 좋은 건물이 있나.',
  ],
  sections: [
    { title: '시험의 꼴: 같은 뽑기를 두 가지 말로 적고, 검사를 켜고 끈다', body: [
      `네 무리는 같은 씨앗에서 출발한다 [C7]. 씨앗 하나가 대지, 목표 연면적, 주된 생각, 돕는 액션, 치수, 그리고 이번에 더한 **덧붙이는 액션**(덧쌓기, 내밀기, 들어올린 덩어리 가운데 0~2개)과 그 난수를 정한다. 무리는 그 뽑기를 어떤 말로 적고 다 만든 뒤 무엇을 하느냐만 다르다. 습관, 곧 #158 의 무게와 어울리는 짝은 네 무리에 똑같이 켰다. 이 카드는 언어와 밖의 검사만 견준다.`,
      `**좌표로 적는 말**은 덧붙이는 덩어리를 대지 안 아무 자리, 아무 층에 놓는다. 까닭 칸은 비어도 된다 [C9]. **다듬은 말**은 자리를 기존 덩어리에 건다: 맨 위층 지붕 "위에", 또는 한 변에 "붙여". 받치는 것(아래 덩어리, 붙는 몸통, 코어)과 까닭을 꼭 적고, 까닭이 빈칸이면 그 줄은 적히지 않는다 [C8]. 몸통 쪽은 #159 고친 판의 규칙(기둥 줄에 걸기, 두 선 맞추기, 남기는 최소 폭)을 쓴다. 그림 1 은 같은 뽑기가 두 말에서 어떻게 달라지는지 보인다.`,
      { figure: 'F1' },
      { table: formTable },
      `**밖의 검사**는 다 만든 매스를 0.5 m 래스터로 재서 일곱 가지를 본다: 대지 밖, 꼬인 윤곽, 얇은 조각, 떠 있음, 받침 모자람, 닿는 길 없음, 빛이 안 닿는 깊이 [C18]. D-241 은 떠 있음·대지 밖·부피 0 만 거르게 했다 [C3]. 카드의 주의대로 이 카드는 아무것도 버리지 않고, 걸린 까닭을 적은 뒤 바로 할 수 있는 고침(대지 경계로 자르기, 얇은 위층 덜 올리기, 내려 앉히기, 받치는 쪽으로 당기기)만 한다 [C12].`,
    ] },
    { title: '질문 1: 말이 안 되는 것은 열 가지이고, 셋은 언어가 가장 싸게 잡는다', body: [
      `#153 과 #159 에서 모은 것과 이번 시험에서 잰 것을 합치면 말이 안 되는 것은 열 가지다 [표 1]. #153 은 250안을 얻으려고 대지 밖 165번, 떠 있음 52번을 걸렀고, #159 의 눈 셈에서는 흩어짐과 띠·혹이 많았다 [C4, C5, C6].`,
      { table: kindTable },
      `떠 있음, 대지 밖, 닿는 길 없음은 언어가 가장 싸게 잡는다. 자리를 좌표가 아니라 "무엇 위에 / 무엇에 붙여"로 적으면, 아래나 옆에 무엇이 있어야만 줄이 적히기 때문이다. 아무것도 없음 무리에서 ${k('none', 'float')}·${k('none', 'out')}·${k('none', 'path')}안이던 것이 언어만 무리에서 ${k('lang', 'float')}·${k('lang', 'out')}·${k('lang', 'path')}안이 되었다 [C11]. 우리 말로 바꾸면, D-241 이 거르는 셋 가운데 둘은 언어를 다듬으면 거를 일이 없어진다.`,
      `빛 깊이와 흩어짐은 언어로 줄지 않았다. 빛 깊이는 몸통의 깊이에서 오므로 덧붙이기를 어떻게 적든 같다(${k('none', 'light')} → ${k('lang', 'light')}) [C11]. 흩어짐은 거꾸로 밖의 검사가 늘린다. 떠 있던 덩어리를 내려 앉히면 몸통과 떨어진 작은 덩어리가 땅에 남는다 [C13, F2]. 이것은 습관, 곧 주된 생각 하나에 돕는 액션을 몇 개만 붙이는 뽑는 법이 맡을 일이다.`,
      { figure: 'F2' },
    ] },
    { title: '질문 2: 언어는 말이 되게 하고 다양함을 덜고, 밖의 검사는 숫자만 줄인다', body: [
      `걸린 안의 수는 언어만과 밖에서만이 비슷하게 줄었다 [F3, 표 3]. 아무것도 없음은 ${R.none.flaggedBad}안이 걸렸고, 언어만은 ${R.lang.flaggedBad}안, 밖에서만은 고친 뒤 ${R.check.badAfter}안, 둘 다는 ${R.both.badAfter}안이 남았다 [C11, C12]. 다만 밖에서만의 숫자는 같은 잣대로 재고 같은 잣대로 고친 결과라 자기 시험에 자기가 답한 꼴이다.`,
      { figure: 'F3' },
      { table: resTable },
      `밖의 검사는 언어가 준 정보 없이는 잘못 건다. 언어만 무리에 남은 받침 모자람 ${langOver}안 가운데 ${liftOver}안이 필로티가 있는 안이다 [C14]. 검사는 기둥을 모르니 필로티 위 몸통을 받치는 것이 모자란 덩어리로 잰다. 우리 말로 바꾸면, 받침 검사는 기록의 "받치는 것" 칸을 읽어야 제대로 잰다. 얇은 조각은 언어만에도 ${k('lang', 'thin')}안 남아, 남기는 최소 폭만으로는 1층 홈과 일조 사선이 남기는 조각을 막지 못했다 [C15]. 거꾸로 같은 최소 폭이 지나친 곳도 있다. 폭 10 m 남짓한 대지에서는 몸통 자체가 5.5 m 에 못 미쳐 위층이 모두 덜 올려지고, 연면적이 목표의 30 % 에 못 미치는 안이 언어만 무리에 ${small.lang}안 나왔다(아무것도 없음 ${small.none}안) [C25]. 우리 말로 바꾸면, 최소 폭은 막는 값이 아니라 대지 폭에 따라 줄어드는 기본값이어야 한다.`,
      `다양함은 언어가 깎았다 [F4]. 다듬은 말은 덧붙이기 ${R.none.written}줄 가운데 ${R.lang.written}줄만 적었다. ${blank}줄은 까닭이 빈칸이었고, ${noRoom}줄은 좁은 대지에서 붙일 변이나 얹을 지붕이 모자랐다 [C10]. 그래서 카드의 축(흩어짐 × 비어 있음)에서 채운 칸이 ${R.none.filledA}에서 ${R.lang.filledA}로, 조합이 ${R.none.combos}에서 ${R.lang.combos}가지로 줄었다 [C16, C17]. 줄어든 칸은 대부분 흩어지고 빈 쪽, 곧 테트리스 쪽이다. 둘째 축(솟음 × 땅 덮음)은 ${R.none.filledB}에서 ${R.lang.filledB}칸으로 오히려 늘었다. 덩어리가 위에 얹히면서 솟은 안이 생겼기 때문이다.`,
      { figure: 'F4' },
      `건물다움과 다양함을 한 판에 놓으면 셋이 갈린다 [F5]. 아무것도 없음은 다양하지만 절반 넘게 걸리고, 언어만과 둘 다는 덜 걸리고 칸이 조금 적다. 밖에서만은 그 사이다. 이 세로축은 우리가 정한 잣대여서 판단이 아니다 [C18]. 이름 가린 화면은 씨앗 여섯 개를 네 무리로 만든 24안을 섞어 보이고, 고른 수를 무리별로 센다 [C24].`,
      { figure: 'F5' },
    ] },
    { title: '질문 3: 받치는 것을 "아래"로만 두면 좋은 건물이 적히지 않는다', body: [
      `떠 있는 덩어리를 다듬은 서식으로 적으려 하면 받치는 것 칸에서 막힌다 [F6]. 자리 칸에 "위에"도 "붙여"도 쓸 수 없고, 받치는 것 칸에 쓸 것이 없다. 확인 방법 둘째("어디서 막히는지")의 답은 이 칸이다.`,
      { figure: 'F6' },
      `실제 건물 여섯 채(#158)와 기억으로 적은 두 채를 같은 서식으로 적었다 [표 4]. 넷은 그대로 적혔다(B1, B2, B4, B5) [C21, C23]. 드림넥스트(B12)는 2층을 3층 트러스에 매달아 1층을 열었다 [C19]. 받치는 것이 아래가 아니라 위다. 이유엠(B11)은 필로티로 매스를 띄웠다 [C20]. 받치는 것이 덩어리가 아니라 기둥이다. 이번 시험의 다듬은 말에서는 받치는 것이 아래 덩어리, 붙는 몸통, 코어뿐이라 매달기는 적지 못한다.`,
      { table: bldTable },
      `기억으로 적은 두 채는 서식이 지나친 곳을 하나 더 보인다 [C22]. 본체 면에서 세대 덩어리를 크게 내민 집합주택은 내민 깊이가 이번 기본 구간(1.2~3 m)을 넘고, 두 탑을 위에서 이은 건물은 붙는 것이 둘이다. 우리 말로 바꾸면, 서식은 받치는 것을 아래·위(매달림)·옆(붙음)·기둥 네 갈래로 열고, 붙는 것은 여럿을 받으며, 내민 깊이는 막는 값이 아니라 바꿀 수 있는 기본값이어야 좋은 건물을 놓치지 않는다. 이것은 결정이 아니라 결정 요청 #162-가 의 초안이다.`,
    ] },
  ],
  conclusion: [
    `떠 있음·대지 밖·닿는 길 없음은 언어가 가장 싸게 잡는다 [C11]. 그래서 우리에게는: 액션의 자리를 좌표가 아니라 "무엇 위에 / 무엇에 붙여"로, 들어올리기와 내밀기는 받치는 것을 꼭 적게 하면 D-241 의 거르기 셋 가운데 둘이 필요 없어진다. 다만 받치는 것은 아래·위·옆·기둥 넷으로 열어야 매달린 층과 필로티가 적힌다 [C19, C20].`,
    `밖의 검사는 다 만들어 봐야 아는 것(빛 깊이, 남은 얇은 조각)에만 두는 것이 낫다 [C11, C15]. 그래서 우리에게는: 떠 있음을 밖에서 고치면 덩어리가 땅에 흩어지고, 받침 검사는 기록의 받치는 것 칸을 읽어야 필로티를 잘못 걸지 않는다 [C13, C14]. 검사는 기록을 읽는 쪽으로 만든다.`,
    `언어는 말이 되게 하는 대신 다양함을 던다 [C10, C16]. 그래서 우리에게는: 까닭 칸이 빈 줄을 버리면 덧붙이기의 셋에 하나가 사라진다. 까닭은 "미정"으로 적히게 두고 화면에서 표시하는 편이 "막지 않고 많이"(ADR-0073)와 맞는다. 판단은 책임자가 이름 가린 화면에서 고른 수로 한다.`,
    `남은 일: 책임자의 선택 수, 받치는 것 네 갈래와 여럿에 붙기를 생성기에 넣기, 흩어짐을 습관(주와 종의 크기 비)으로 잡는 시험, 여러 사람이 센 눈 셈.`,
  ],
  method: `Node ESM 스크립트로 계산했다. gen.mjs·geom.mjs·ranges.mjs·measure.mjs·draw.mjs 는 #159 브랜치(커밋 4077e5b)에서 복사했고, gen.mjs 에는 네 무리가 같은 골격을 쓰도록 판 둘(free, lang, 같은 씨앗 key)만 더했다. exp.mjs 는 덧붙이는 액션을 뽑아 두 말로 적고(applyFree, applyLang) 무리마다 250안을 만든다(씨앗 0~249, 치수는 골격마다 첫째). check.mjs 는 층마다 0.5 m 래스터를 4-이웃 조각으로 나눠 아래층과의 겹침(받침·계단), 3-4 챔퍼 거리(폭·빛 깊이)를 잰다. 고치기는 덧붙인 덩어리에만 하고 몸통은 재기만 한다(대지 밖 자르기와 얇은 위층 덜 올리기는 모두에). 다양함은 #153 이 돌리기 전에 적어 둔 축 두 벌의 경계값으로 쟀다. blind/make.mjs 는 씨앗 0~5 × 네 무리 = 24안을 고정 씨앗으로 섞은 화면을 만들고, Playwright 로 390 px 폭 스크린샷을 찍어 글자와 그림이 겹치지 않는지 보았다(PNG 는 커밋하지 않음). exp.test.mjs 는 같은 씨앗 규칙, 다듬은 말의 칸, 떠 있음 없음, 버리지 않음, 내려 앉히기를 시험한다.`,
  limitations: [
    '자동 셈은 우리가 정한 잣대이고 밖의 검사와 같은 잣대다. 밖의 검사를 쓴 무리에 유리하다. 이번에는 에이전트의 눈 셈도 하지 않았다.',
    '덧붙이는 액션 셋(덧쌓기, 내밀기, 들어올린 덩어리)과 그 크기·층 범위, 까닭 빈칸 30 % 는 작성자의 시험값이다. 이 값이 언어만 무리의 다양함 손실을 크게 또는 작게 만들 수 있다.',
    '습관은 네 무리에 똑같이 켰다. 습관만 끈 무리(#159 첫 판에 가까움)는 이번에 견주지 않았다.',
    '검사는 기둥을 그리지 않아 필로티를 받침 모자람으로 잰다. 받치는 것 칸을 읽는 검사는 만들지 않았다.',
    '빛 깊이는 바깥까지의 평면 거리로만 쟀다. 창, 층 높이, 방위는 보지 않았다.',
    '실제 건물 여섯 채는 #158 이 출처 페이지의 글을 읽고 적은 것을 옮겼다(도면 못 읽음). 두 채는 작성자 기억이라 이름과 치수를 적지 않았다.',
    '이름 가린 화면은 같은 씨앗을 네 번 보이므로 짝을 지어 견줄 수 있다. 그것이 판단에 미치는 영향은 모른다.',
    '#158 과 #159 는 아직 평가 전이다. 바뀌면 다시 돌린다.',
  ],
  next: [
    '받치는 것 네 갈래(아래·위·옆·기둥)와 여럿에 붙기를 생성기와 검사에 넣고, 실제 건물 열두 채 이상을 적어 보기(#162-가 답을 받은 뒤).',
    '흩어짐(테트리스)을 습관으로 잡기: 주와 종의 크기 비와 덩어리 수를 #158 열세 채에서 재어 뽑는 무게로 쓰고, 책임자의 선택과 견주기.',
  ],
  sources, claims, figures: F,
};
writeFileSync(here + 'data.json', JSON.stringify(data, null, 1));
console.log('claims', claims.length, tally, 'figures', F.length, 'pairs', JSON.stringify(pairs), 'liftOver', liftOver, '/', langOver, 'blank', blank, 'noRoom', noRoom);
