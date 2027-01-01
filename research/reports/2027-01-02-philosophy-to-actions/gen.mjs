#!/usr/bin/env node
// #199 생성: quotes.mjs(말 20 + LLM 5) + classify.mjs(216채 시험) + sketch.mjs(같은 매스의 안) → 도판과 글 → data.json.
// 수는 모두 셈에서 온다(손으로 적지 않는다).
// 사용: node research/reports/2027-01-02-philosophy-to-actions/gen.mjs && node scripts/report/build.mjs research/reports/2027-01-02-philosophy-to-actions
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QUOTES, LLM, back, SLOTS, SLOT_KO, words } from './quotes.mjs';
import { run, CAT, A196, ATT } from './classify.mjs';
import { sketchFigures, SKETCH } from './sketch.mjs';
import { B3 } from '../2027-01-01-facade-as-mass-operation/variants.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = run();
writeFileSync(join(DIR, 'classify.json'), JSON.stringify(R, null, 1) + '\n');
const pc = (v) => `${(v * 100).toFixed(1)}%`;
const r2 = (v) => +(+v).toFixed(2);
const rect = (x0, y0, x1, y1, role) => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [r2(x), r2(y)]), role });
const T = (x, y, text, anchor = 'middle', size = 's', role) => ({ kind: 'text', at: [r2(x), r2(y)], text, anchor, size, ...(role ? { role } : {}) });
const L = (pts, role) => ({ kind: 'polyline', points: pts.map(([x, y]) => [r2(x), r2(y)]), role });

for (const q of QUOTES) if (words(q.quote) > 25) throw new Error(`${q.id} 인용이 25단어를 넘는다`);

// ---------- 빈칸에서 몇 갈래가 나오나 ----------
// 후보 = 겉의 조작 열둘 + 자리·재료·구조·평면 칸(#183) + #196 의 매스 액션 열셋. 갈래 = Σ(후보 액션마다 받는 자리 수, 자리가 말에 있으면 1) × (값이 비면 3: 결·그늘·방)
const POOL = [
  ...Object.entries(CAT).filter(([k]) => !['변화', '매스'].includes(k)).map(([k, v]) => ({ key: k, name: v.name, change: v.change, takes: v.takes })),
  ...A196.actions.filter((a) => a.layer === '매스').map((a) => ({ key: a.id, name: a.name, change: a.change, takes: a.takes.map((t) => t[0]) })),
];
function branches(q) {
  if (q.kind === '판정') return null;
  let c = POOL;
  const p = q.pool;
  if (p?.acts) c = c.filter((a) => p.acts.includes(a.key));
  if (p?.verbs) c = c.filter((a) => p.verbs.includes(a.change.verb));
  if (p?.targets) c = c.filter((a) => p.targets.includes(a.change.target));
  const places = q.row.place ? 1 : null;
  const n = c.reduce((s, a) => s + (places ?? a.takes.length), 0) * (q.row.value ? 1 : 3);
  return { n, acts: c.length, names: c.map((a) => a.name) };
}
const ALLQ = [...QUOTES.map((q) => ({ ...q, who2: q.who, src: 'H' })), ...LLM.map((q) => ({ ...q, who2: 'LLM(이 카드의 에이전트)', src: 'L' }))];
for (const q of ALLQ) { q.br = branches(q); q.filled = SLOTS.filter((s) => q.row[s]).length; q.back = back(q.row); }
const H = ALLQ.filter((q) => q.src === 'H'), Lm = ALLQ.filter((q) => q.src === 'L');
const slotCount = Object.fromEntries(SLOTS.map((s) => [s, H.filter((q) => q.row[s]).length]));
const kindCount = H.reduce((a, q) => ({ ...a, [q.kind]: (a[q.kind] ?? 0) + 1 }), {});
const sameCount = H.reduce((a, q) => ({ ...a, [q.same]: (a[q.same] ?? 0) + 1 }), {});
const avgFilled = (xs) => (xs.reduce((s, q) => s + q.filled, 0) / xs.length).toFixed(1);
const brH = H.filter((q) => q.br).map((q) => q.br.n).sort((a, b) => a - b);
const median = (a) => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2);

// ---------- 주장표 ----------
const SOURCES = [], claims = [], cl = {};
const src = (title, url, kind) => { const id = `S${SOURCES.length + 1}`; SOURCES.push({ id, title, ...(url ? { url } : {}), kind }); return id; };
const add = (key, claim, source, locator, grade, quote = '') => { const id = `C${claims.length + 1}`; claims.push({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : 'Claude(#199)' }); cl[key] = id; return id; };
const sOwner = src('ops/owner-notes.md 01-01 줄(책임자의 말)', 'https://github.com/lvnovrthts/archlang/blob/main/ops/owner-notes.md', '원전');
const s183 = src('#183 입면도 매스 조작이다: cases8.json(216채), dict.mjs(겉의 조작 사전 v0)', 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2027-01-01-facade-as-mass-operation', '해설');
const s196 = src('#196 액션 카드 v0 와 관계 그래프(카드 브랜치, 48677c5 의 actions.json 을 actions196.json 으로 옮김)', 'https://github.com/lvnovrthts/archlang/tree/claude/research-196-action-relation-graph/research/reports/2027-01-02-action-relation-graph', '해설');
const sMeet = src('1/1 입면 종합 회의 자료(meetings/2027-01-01-facade-synthesis)', 'https://github.com/lvnovrthts/archlang/tree/main/meetings/2027-01-01-facade-synthesis', '원전');
const sMe = src('이 카드의 quotes.mjs, classify.mjs, classify.json', 'https://github.com/lvnovrthts/archlang/tree/claude/research-199-philosophy-to-actions/research/reports/2027-01-02-philosophy-to-actions', '해설');
add('owner1', '책임자는 각각의 철학이 액션의 성질과 액션 간의 관계로 대응될 수 있고, 전자는 잠재 공간의 유사도로, 후자는 관계 도식으로 평가할 수 있다고 말했다.', sOwner, '01-01 줄(#199 로 이어진 줄)', '원문확인', '각각의 철학이 액션의 성질과 액션 간의 관계로 대응될 수 있겠지.');
add('owner2', '책임자는 철학이 어떤 자리에 어떤 액션을 취하는지로 번역된다면 사람의 말을 그 자리와 대응할 수 있다고 말했다.', sOwner, '01-01 줄(건축가의 말을 자리와 액션으로 옮기는 카드)', '원문확인');
add('cases', `#183 의 cases8.json 은 입면 여덟 장(#187~#194)이 적은 ${R.n}채, 조작 ${R.opsTotal}번을 담고, 카드(태도)마다 ${R.perAtt}채다.`, s183, 'cases8.json 의 rows 전체', '원문확인');
add('mismatch', `${R.n}채 가운데 ${R.attMismatch}채는 사례 줄의 "태도" 칸이 그 카드의 태도와 다르다(다른 카드의 태도로 더 읽힌다고 적은 것). 이 카드는 카드의 태도를 정답으로 썼다.`, s183, 'cases8.json 의 att 칸과 card 칸', '원문확인');
add('dict', '#183 은 조작 이름 134개를 겉의 조작 열둘(E1~E12)과 사전 밖 여섯 칸(자리, 변화, 재료, 구조, 평면, 매스)으로 모두 옮겼다.', s183, 'dict.mjs ENTRIES, OUTSIDE', '원문확인');
add('a196', `#196 은 액션 ${A196.actions.length}장마다 받는 자리, 변형 여섯 칸(동사·대상·축·방향·크기·되풀이), 내놓는 자리, 말을 적었고, 입면 층위에는 창 뚫기·창 물리기·창 내밀기·바닥판 내밀기·띠·벽기둥 돋우기·겹 세우기 여섯 장이 있다.`, s196, 'actions.json 의 change.fields 와 layer 입면', '원문확인');
add('meet', '1/1 입면 종합은 여덟 태도를 모양의 이름이 아니라 "먼저 붙드는 것"(선, 거리, 덩어리, 벽의 일, 손, 조각, 창가, 힘)의 차이로 읽었고, 이를 가설로 두었다.', sMeet, 'gen.mjs 의 접근 절과 한계 목록', '원문확인');
add('b3', `같은 매스는 #172 의 B3 ${B3.name}(땅 ${B3.site} m², 4층)을 #183 이 고정한 것이다.`, s183, 'variants.mjs B3', '2차자료');
// 말 스무 개: 출처마다 한 줄
const QSRC = {
  H1: ['알베르티, De re aedificatoria(1452), 6권 2장 — Rykwert·Leach·Tavernor 영역(1988)', '', '원전'],
  H2: ['Louis H. Sullivan, "The Tall Office Building Artistically Considered", Lippincott\'s Monthly Magazine(1896) — archive.org 판독문', 'https://archive.org/stream/tallofficebuildi00sull/tallofficebuildi00sull_djvu.txt', '원전'],
  H3: ['A. W. N. Pugin, The True Principles of Pointed or Christian Architecture(1841) — archive.org PDF(이 세션에서 열지 못함)', 'https://archive.org/download/trueprinciplesof00pugi/trueprinciplesof00pugi.pdf', '원전'],
  H4: ['Gottfried Semper, Der Stil 1권(1860) — Mallgrave·Robinson 영역(2004)', '', '원전'],
  H5: ['Adolf Loos, "Ornament und Verbrechen"(1910 강연) — 영역', '', '원전'],
  H6: ['Le Corbusier, Vers une architecture(1923), "건축가에게 세 가지 일깨움 1: 덩어리" — Etchells 영역(1927)', '', '원전'],
  H7: ['Le Corbusier, Vers une architecture(1923), "일깨움 3: 평면" 첫머리 — Etchells 영역', '', '원전'],
  H8: ['Le Corbusier, Vers une architecture(1923), "일깨움 3: 평면" 본문 — Etchells 영역', '', '원전'],
  H9: ['Le Corbusier, Vers une architecture(1923), "규준선" — Etchells 영역', '', '원전'],
  H10: ['Philip Johnson, Mies van der Rohe(MoMA, 1947)이 옮긴 미스의 말', '', '해설'],
  H11: ['Mies van der Rohe, Frühlicht(1922)의 유리 고층 건물 글 — 영역', '', '원전'],
  H12: ['Frank Lloyd Wright, An Autobiography(1932)', '', '원전'],
  H13: ['Louis Kahn 강연(1971 무렵) — 여러 책과 영화 My Architect(2003)가 옮김', '', '해설'],
  H14: ['Louis Kahn, "The Room, the Street and Human Agreement"(1971)', '', '원전'],
  H15: ['Robert Venturi, Complexity and Contradiction in Architecture(MoMA, 1966), 2장', '', '원전'],
  H16: ['Venturi, Scott Brown, Izenour, Learning from Las Vegas(1972), "장식된 헛간"', '', '원전'],
  H17: ['Aldo van Eyck, Forum(1960~62) / Team 10 Primer 에 옮긴 말', '', '원전'],
  H18: ['Rem Koolhaas, "Bigness, or the Problem of Large", S,M,L,XL(1995)', '', '원전'],
  H19: ['안도 다다오의 말 — 인터뷰 모음과 인용 사이트가 옮김(원 출처 미확인)', '', '해설'],
  H20: ['NPR, "2021 Pritzker Prize Goes To French Architects Who \'Work With Kindness\'"(2021-03-16)', 'https://www.npr.org/2021/03/16/976893511/2021-pritzker-prize-goes-to-french-architects-who-work-with-kindness', '해설'],
};
const LOC = { H2: '403~409쪽 글의 끝 부분(판독문에서 문장 확인)', H20: '기사 본문: 두 사람이 따르는 신조로 옮김' };
for (const q of QUOTES) {
  const [t, u, k] = QSRC[q.id];
  const s = src(t, u, k);
  const how = q.grade === '원문확인' ? '원문에서 확인했다' : q.grade === '2차자료' ? '보도가 옮긴 것을 확인했다' : '기억으로 적었고 이 세션에서 원문을 열지 못했다';
  add(`q.${q.id}`, `${q.who}(${q.year})는 이렇게 말했다(썼다): "${q.ko}" — ${how}.`, s, LOC[q.id] ?? (q.grade === '추정' ? '미확인(쪽 모름)' : ''), q.grade, q.quote);
}
add('map', `겉의 조작 열둘과 사전 밖 칸을 #196 의 변형 여섯 칸과 받는·내놓는 자리로 옮긴 대응(classify.mjs 의 CAT)은 이 카드의 읽기다. #196 에 카드가 있는 ${Object.values(CAT).filter((c) => c.src.startsWith('#196')).length}개만 그 값을 그대로 썼다.`, sMe, 'classify.mjs CAT', '추정');
const sP = R.sets.P, sG = R.sets.G, sB = R.sets.B, sN = R.sets.N;
add('res', `층화 9겹 시험(씨앗 ${R.reps}번)에서 가장 가까운 무게중심으로 맞힌 비율은 성질만 ${pc(sP.mean)}, 길만 ${pc(sG.mean)}, 둘 다 ${pc(sB.mean)}, 견줌으로 조작 이름만 ${pc(sN.mean)} 이다. 우연은 12.5%, 이름표를 섞은 시험 ${R.perms}번의 95% 선은 ${pc(sB.perm95)} 이다.`, sMe, 'classify.json sets', '추정');
add('pairs', `둘 다로 맞힐 때 가장 자주 헷갈린 짝은 ${R.pairs.slice(0, 4).map((p) => `${p.a}↔${p.b}(${p.n}채)`).join(', ')} 이다(씨앗 평균, 양쪽 방향 합).`, sMe, 'classify.json pairs', '추정');
add('llm', 'LLM 전략 문장 다섯(L1~L5)은 이 카드의 에이전트(Claude)가 사람의 말과 견주려고 직접 쓴 것이다. 사람의 말이 아니다.', sMe, 'quotes.mjs LLM', '원문확인');
add('branch', '빈칸의 갈래 수는 이 카드가 정한 셈 규칙(후보 액션마다 받는 자리 수 × 값이 비면 세 띠)으로 센 것이다. 후보를 고르는 조건(pool)도 우리 읽기다.', sMe, 'gen.mjs branches, quotes.mjs pool', '추정');

// ---------- 도판 ----------
const figs = {};
// F1 말 × 네 칸
{
  const cs = 1.6, lab = 13, rows = ALLQ, n = rows.length, top = n * cs + 1.2, sh = [];
  SLOTS.forEach((s, j) => sh.push(T(lab + j * cs + cs / 2, top + 0.4, SLOT_KO[s])));
  sh.push(T(lab + 4 * cs + 0.6, top + 0.4, '종류', 'start'));
  rows.forEach((q, i) => {
    const y = top - 1.2 - (i + 1) * cs + (q.src === 'L' ? -0.8 : 0);
    sh.push(T(lab - 0.4, y + cs / 2 - 0.25, `${q.id} ${q.src === 'L' ? 'LLM' : q.who}`, 'end'));
    SLOTS.forEach((s, j) => { const x = lab + j * cs; sh.push(rect(x + 0.15, y + 0.15, x + cs - 0.15, y + cs - 0.15, q.row[s] ? (q.src === 'L' ? 'accent' : 'zone') : 'ghost')); });
    sh.push(T(lab + 4 * cs + 0.6, y + cs / 2 - 0.25, q.kind, 'start'));
  });
  sh.push(L([[0.5, top - 1.2 - 20 * cs - 0.4], [lab + 4 * cs + 4, top - 1.2 - 20 * cs - 0.4]], 'grid'));
  figs.F1 = { id: 'F1', view: 'diagram', width: r2(lab + 4 * cs + 5), height: r2(top + 1.6), shapes: sh, caption: `말 스무 개(H1~H20)와 LLM 문장 다섯(L1~L5)이 네 칸 가운데 무엇을 채우나. 파랑 = 사람의 말이 채운 칸, 진한 파랑 = LLM 문장이 채운 칸, 흐린 칸 = 비운 칸. 사람의 말은 자리 ${slotCount.place}, 액션 ${slotCount.act}, 값 ${slotCount.value}, 까닭 ${slotCount.why} 개를 채웠고 평균 ${avgFilled(H)}칸이다. LLM 문장은 다섯 모두 네 칸을 채웠다. 오른쪽 "종류"는 말이 무엇을 말하나(액션 / 길 / 판정)다 [${cl.owner2}, ${cl.llm}].` };
}
// F2 갈래 수(로그 막대)
{
  const lab = 13, k = 7, sh = [], rows = ALLQ, rh = 1.3, H0 = rows.length * rh + 3;
  const lx = (v) => lab + Math.log10(v) * k;
  [1, 10, 100].forEach((v) => { sh.push(L([[lx(v), 0.6], [lx(v), H0 - 2]], 'grid')); sh.push(T(lx(v), H0 - 1.2, String(v))); });
  rows.forEach((q, i) => {
    const y = H0 - 3 - i * rh - (q.src === 'L' ? 0.6 : 0);
    sh.push(T(lab - 0.4, y - 0.2, `${q.id} ${q.src === 'L' ? 'LLM' : q.who}`, 'end'));
    if (!q.br) { sh.push(T(lab + 0.3, y - 0.2, '판정: 갈래를 세지 않음(규칙)', 'start')); return; }
    sh.push(rect(lab, y - 0.45, Math.max(lx(q.br.n), lab + 0.25), y + 0.45, q.src === 'L' ? 'accent' : q.br.n >= 10 ? 'zone' : 'mass'));
    sh.push(T(Math.max(lx(q.br.n), lab + 0.25) + 0.4, y - 0.2, String(q.br.n), 'start'));
  });
  figs.F2 = { id: 'F2', view: 'diagram', width: r2(lab + 3 * k + 4), height: r2(H0), shapes: sh, caption: `빈칸에서 나오는 갈래 수(눈금은 10배씩). 셈: 말이 고른 후보 액션마다 받는 자리 수(자리가 말에 있으면 1)를 더하고, 값이 비면 세 띠(결 · 그늘 · 방)를 곱한다. 사람의 말 가운데 셀 수 있는 ${brH.length}개의 가운뎃값은 ${median(brH)} 갈래, 가장 많은 것은 ${Math.max(...brH)} 갈래다. 판정 ${kindCount['판정']}개(알베르티, 퓨진, 미스, 벤투리)는 한 안을 내지 않고 안들을 거른다. LLM 문장은 모두 1 갈래다 [${cl.branch}].` };
}
Object.assign(figs, sketchFigures(cl));
// F6 시험 막대
{
  const sets = [['P', '성질만'], ['G', '길만'], ['B', '둘 다'], ['N', '견줌: 이름만']], lab = 11, k = 0.5, sh = [], rh = 3.2, H0 = sets.length * rh + 5;
  const x = (v) => lab + v * 100 * k;
  [0, 25, 50, 75].forEach((v) => { sh.push(L([[x(v / 100), 1], [x(v / 100), H0 - 2.2]], 'grid')); sh.push(T(x(v / 100), H0 - 1.4, `${v}%`)); });
  sets.forEach(([key, name], i) => {
    const s = R.sets[key], y = H0 - 4 - i * rh;
    sh.push(T(lab - 0.5, y - 0.2, name, 'end'));
    sh.push(rect(lab, y - 0.1, x(s.top2), y + 1.0, 'ghost'));
    sh.push(rect(lab, y - 1.0, x(s.mean), y + 0.1, key === 'N' ? 'mass' : 'zone'));
    sh.push(L([[x(s.min), y - 0.45], [x(s.max), y - 0.45]], 'accent'));
    sh.push(T(x(s.top2) + 0.5, y + 0.2, `${pc(s.mean)} / 둘 안 ${pc(s.top2)}`, 'start'));
  });
  sh.push(L([[x(0.125), 0.6], [x(0.125), H0 - 2.2]], 'accent')); sh.push(T(x(0.125) + 0.3, 0.9, '우연 12.5%', 'start'));
  sh.push(L([[x(sB.perm95), 0.6], [x(sB.perm95), H0 - 2.6]], 'axis'));
  figs.F6 = { id: 'F6', view: 'diagram', width: r2(x(1) + 2), height: r2(H0), shapes: sh, caption: `216채에서 태도 이름을 가리고 맞힌 비율. 파란 막대 = 가장 가까운 무게중심이 맞힌 비율(층화 9겹, 씨앗 ${R.reps}번 평균), 진한 선 = 씨앗마다의 폭, 흐린 막대 = 가까운 둘 안에 정답이 든 비율. 세로 진한 선은 우연(1/8), 점선은 이름표를 섞은 시험 ${R.perms}번의 95% 선(${pc(sB.perm95)}). 성질 칸 ${sP.dims}개, 길 칸 ${sG.dims}개. 넷 모두 우연의 세 배 반에서 네 배 남짓이고, 섞은 이름표 가운데 이만큼 맞힌 것이 없다(p < 0.01). 견줌(조작 이름만 센 것)과 크게 다르지 않다 [${cl.res}].` };
}
// F7 헷갈림 행렬(둘 다)
{
  const cs = 2.6, lab = 12, sh = [], n = 8, top = n * cs;
  const short = ['질서', '스크린', '무거움', '투명', '볼륨', '표면', '평면', '구조'];
  ATT.forEach((a, i) => {
    sh.push(T(lab - 0.4, top - i * cs - cs / 2 - 0.3, a, 'end'));
    sh.push(T(lab + i * cs + cs / 2, top + 0.8, short[i]));
    ATT.forEach((_, j) => {
      const v = sB.conf[i][j], X = lab + j * cs, Y = top - (i + 1) * cs;
      const role = i === j ? (v >= 13.5 ? 'accent' : 'zone') : v >= 4 ? 'mass' : v >= 2 ? 'ghost' : null;
      if (role) sh.push(rect(X + 0.1, Y + 0.1, X + cs - 0.1, Y + cs - 0.1, role));
      if (v >= 0.95) sh.push(T(X + cs / 2, Y + cs / 2 - 0.3, String(Math.round(v))));
    });
  });
  sh.push(rect(lab, 0, lab + n * cs, top, 'grid'));
  sh.push(T(lab + n * cs / 2, top + 2.2, '맞힌 태도 →'));
  figs.F7 = { id: 'F7', view: 'diagram', width: r2(lab + n * cs + 0.6), height: r2(top + 3), shapes: sh, caption: `둘 다(성질 + 길)로 맞혔을 때의 헷갈림 표(줄 = 참 태도, 칸 = 맞힌 태도, 씨앗 평균 채 수, 줄마다 27채). 대각선 파랑은 맞힌 것(진한 파랑은 절반 넘게), 회색은 4채 이상 빗나간 칸. 스크린(${Math.round(sB.conf[1][1])}/27)과 평면과 이어진 공간(${Math.round(sB.conf[6][6])}/27)은 잘 맞고, 볼륨(${Math.round(sB.conf[4][4])}/27)과 무거움(${Math.round(sB.conf[2][2])}/27)은 흩어진다. 가장 자주 섞인 짝은 ${R.pairs.slice(0, 3).map((p) => `${p.a}↔${p.b}`).join(', ')} [${cl.pairs}].` };
}
// F8 태도마다 성질 vs 길
{
  const lab = 13, k = 0.13, sh = [], rh = 3, H0 = 8 * rh + 4;
  const x = (v) => lab + v * 100 * k;
  [0, 50, 100].forEach((v) => { sh.push(L([[x(v / 100), 0.8], [x(v / 100), H0 - 2]], 'grid')); sh.push(T(x(v / 100), H0 - 1.2, `${v}%`)); });
  ATT.forEach((a, i) => {
    const y = H0 - 3.5 - i * rh, p = sP.perAtt[i], g = sG.perAtt[i];
    sh.push(T(lab - 0.4, y - 0.1, a, 'end'));
    sh.push(rect(lab, y, x(p), y + 0.9, 'zone')); sh.push(T(x(p) + 0.3, y + 0.2, `성질 ${Math.round(p * 100)}`, 'start'));
    sh.push(rect(lab, y - 1.0, x(g), y - 0.1, 'mass')); sh.push(T(x(g) + 0.3, y - 0.8, `길 ${Math.round(g * 100)}`, 'start'));
  });
  sh.push(L([[x(0.125), 0.8], [x(0.125), H0 - 2]], 'accent'));
  figs.F8 = { id: 'F8', view: 'diagram', width: r2(x(1) + 5), height: r2(H0), shapes: sh, caption: `태도마다 성질만(파랑)과 길만(회색)으로 맞힌 비율. 진한 세로선은 우연. 투명(${Math.round(sP.perAtt[3] * 100)} 대 ${Math.round(sG.perAtt[3] * 100)})과 평면과 이어진 공간(${Math.round(sP.perAtt[6] * 100)} 대 ${Math.round(sG.perAtt[6] * 100)})은 성질로 훨씬 잘 맞고, 표면의 통제와 변형(${Math.round(sP.perAtt[5] * 100)} 대 ${Math.round(sG.perAtt[5] * 100)})과 볼륨(${Math.round(sP.perAtt[4] * 100)} 대 ${Math.round(sG.perAtt[4] * 100)})만 길이 조금 낫다 [${cl.res}].` };
}

// ---------- 표 ----------
const giveOf = (q) => { if (q.row.path) return q.row.path[1]; const b = q.br?.names?.[0]; const c = Object.values(CAT).find((v) => v.name === b); return c ? c.gives.join(', ') : ''; };
const quoteTable = { table: { caption: '표 1. 건축가의 말 스무 개를 자리 표로. 원문은 25단어 이하(… 는 줄인 곳), 옮김은 우리 말. 빈칸은 말에 없는 칸이라 비워 두었다. "내놓는 자리"는 말이 아니라 사전(#183·#196)에서 그 액션이 내놓는 자리이고, 말에 액션이 없으면 비운다. 등급은 주장표와 같다', head: ['말', '원문(출처)', '옮김', '종류', '받는 자리', '하는 일(액션)', '값', '까닭', '내놓는 자리', '등급'],
  rows: H.map((q) => [`${q.id} ${q.who}(${q.year})`, `${q.quote} — ${q.work}`, q.ko, q.kind, q.row.place, q.row.act, q.row.value, q.row.why, q.row.act ? giveOf(q) : (q.row.path?.[1] ?? ''), q.grade]) } };
const branchTable = { table: { caption: '표 2. 빈칸에서 나오는 갈래. 후보 액션은 말이 가리킨 동사·대상에 맞는 사전 항목이다(우리 읽기)', head: ['말', '빈칸', '후보 액션', '갈래'],
  rows: H.map((q) => [q.id, SLOTS.filter((s) => !q.row[s]).map((s) => SLOT_KO[s]).join(' · ') || '없음', q.br ? `${q.br.acts}: ${q.br.names.slice(0, 5).join(', ')}${q.br.acts > 5 ? ' …' : ''}` : '판정(한 안이 아니라 안을 거르는 규칙)', q.br ? String(q.br.n) : '—']) } };
const backTable = { table: { caption: '표 3. 되돌려 읽기. 가운데 칸은 표 1 의 줄만 보고 같은 틀(quotes.mjs back)로 기계적으로 만든 문장이다. "뜻"은 원래 말과 견준 우리 판정: 남음 / 일부(뼈대는 남고 무엇이 빠짐) / 다름(뜻이 바뀜)', head: ['말', '원래 말(옮김)', '줄에서 되돌린 문장', '뜻', '사라진 뜻'],
  rows: H.map((q) => [q.id, q.ko, q.back, q.same, q.lost]) } };
const llmTable = { table: { caption: '표 4. LLM 이 쓴 전략 문장 다섯(이 카드의 에이전트가 씀)을 같은 칸으로. 되돌린 문장은 표 3 과 같은 틀', head: ['문장', '원문', '받는 자리', '하는 일', '값', '까닭', '갈래', '되돌린 문장', '뜻'],
  rows: Lm.map((q) => [q.id, q.text, q.row.place, q.row.act, q.row.value, q.row.why, String(q.br.n), q.back, `${q.same}. ${q.lost}`]) } };
const mapTable = { table: { caption: '표 5. 시험에 쓴 칸. 성질은 조작마다 #196 의 변형 여섯 칸을 세고(순서 없음) 사례의 "되풀이와 변화"·"깊이"를 더했다. 길은 첫 조작이 받는 자리, 마지막 조작이 내놓는 자리, 잇단 두 조작이 자리를 이어받는지와 그 꼴, 사례의 "자리" 칸 낱말이다', head: ['겉의 조작(#183)', '동사 · 대상 · 축 · 방향 · 크기 · 되풀이', '받는 자리', '내놓는 자리', '근거'],
  rows: Object.entries(CAT).map(([k, c]) => [`${k} ${c.name}`, Object.values(c.change).join(' · '), c.takes.join(', '), c.gives.join(', '), c.src]) } };
const sigRow = (kind) => ATT.map((a, i) => [a, R.sig[kind][i].map(([k, d]) => `${k.replace(/^.*?:/, (m) => m)} (+${d})`).join(', ')]);
const sigTable = { table: { caption: '표 6. 태도마다 평균보다 가장 많이 나온 칸 셋(성질 / 길). 괄호는 전체 평균과의 차', head: ['태도', '성질', '길'], rows: ATT.map((a, i) => [a, R.sig.P[i].map(([k, d]) => `${k} (+${d})`).join(', '), R.sig.G[i].map(([k, d]) => `${k} (+${d})`).join(', ')]) } };
const pairTable = { table: { caption: '표 7. 헷갈린 짝 다섯(씨앗 평균 채 수, 양쪽 방향 합). 둘 다 / 성질만 / 길만', head: ['순위', '둘 다', '성질만', '길만'],
  rows: [0, 1, 2, 3, 4].map((i) => [String(i + 1), `${R.pairs[i].a} ↔ ${R.pairs[i].b} (${R.pairs[i].n})`, `${sP.pairs[i].a} ↔ ${sP.pairs[i].b} (${sP.pairs[i].n})`, `${sG.pairs[i].a} ↔ ${sG.pairs[i].b} (${sG.pairs[i].n})`]) } };
const placeTable = { table: { caption: '표 8. 자리 표로 본 빈 곳. 말이 가리켰는데 우리 사전에 받을 자리가 없는 것(받지 못한 말)과, 사전이 내놓는데 어떤 말도 받지 않은 자리', head: ['칸', '무엇', '어느 말', '뜻'],
  rows: [
    ['받지 못한 말', '있던 건물*(이미 지어진 몸)', 'H20, L2', '#196 의 자리 출처는 땅 · 이웃 · 법 · 요구 · 액션뿐이다. 고쳐 쓰기의 시작 자리가 없다'],
    ['받지 못한 말', '때*(occasion, 하루·철의 쓰임)', 'H17', '자리 표에 시간 칸이 없다. 앉는 자리(#146)는 점과 방향만 있다'],
    ['받지 못한 말', '바라는 자리 → 몸(쓰임에서 꼴로)', 'H2, H7', '#196 에서 바라는 자리는 평면의 실 놓기만 받는다. 매스·입면까지 가는 길이 없다'],
    ['받지 못한 말', '판정(멈춤, 수 줄이기·늘리기, 까닭 없는 덧붙임 금지)', 'H1, H3, H10, H15', '액션 하나가 아니라 액션의 모음에 거는 규칙. 자리 표의 줄이 아니라 거름 칸이 필요하다'],
    ['아무도 받지 않은 자리', '돋운 띠*, 창 둘레 면*, 처마 선*', '사람의 말 없음(L3, L5 만)', '겉의 잔 조작은 건축가의 말보다 사례 표에 있다'],
  ] } };

// ---------- 본문 ----------
const q = (id) => QUOTES.find((x) => x.id === id);
const C = (id) => cl[`q.${id}`];
const sections = [
  { title: '1. 말을 자리 표로 옮긴다', body: [
    `책임자는 1/1 회의에서 철학이 "어떤 자리에 어떤 액션을 취하는지"로 번역된다면 사람이 한 말을 그 자리와 대응할 수 있다고 했다 [${cl.owner2}]. 이 카드는 그 말을 작게 시험한다. 건축가가 남긴 짧은 말 스무 개를 #196 이 액션 카드에 쓴 칸, 곧 **자리 표**(받는 자리 · 하는 일 · 값 · 말과 까닭)로 옮기고, 말이 채우지 않은 칸은 비운 채 둔다 [${cl.a196}].`,
    `옮긴 결과, 말 하나는 네 칸 가운데 평균 ${avgFilled(H)}칸만 채운다 [F1]. 채운 수는 액션 ${slotCount.act}, 자리 ${slotCount.place}, 까닭 ${slotCount.why} 이고, 값은 ${slotCount.value}개뿐이다. 값을 말한 것은 미스의 "비침"(물림 0)과 칸의 "벽돌" 둘이다 [${C('H11')}, ${C('H13')}].`,
    { figure: 'F1' },
    { note: `**종류 셋.** 말은 무엇을 말하느냐에 따라 셋으로 갈렸다. **액션**은 동사를 말한다(라카톤 & 바살의 "늘 더하라"). **길**은 무엇에서 시작해 무엇으로 가는지를 말하고 동사는 비운다(설리번의 "꼴은 쓰임을 따른다", 르 코르뷔지에의 "바깥은 안의 결과"). **판정**은 한 안이 아니라 여러 안을 거르는 규칙이다(알베르티의 "더하고 빼면 나빠질 뿐", 미스의 "적을수록 많다"). 스무 개 가운데 액션 ${kindCount['액션']}, 길 ${kindCount['길']}, 판정 ${kindCount['판정']} 이다.` },
    quoteTable,
    `원문과 출처의 등급은 고르지 않다. 원문을 열어 문장을 확인한 것은 설리번 하나이고 [${C('H2')}], 라카톤 & 바살의 신조는 프리츠커상 보도가 옮긴 것을 확인했다 [${C('H20')}]. 나머지 열여덟은 널리 옮겨지는 말을 기억으로 적었고, 이 세션에서 원문을 열지 못해 추정으로 두었다. 퓨진의 원문 PDF 와 위키인용 몇 쪽은 접근 허락을 받지 못했다.`,
  ] },
  { title: '2. 빈칸에서 안이 몇 갈래로 나오나', body: [
    `빈칸은 안의 갈래가 된다. 말이 고른 후보 액션마다 받는 자리의 수를 세고, 값이 비면 깊이의 세 띠(결 · 그늘 · 방, #183)를 곱해 갈래를 셌다 [${cl.branch}]. 셀 수 있는 말 ${brH.length}개의 가운뎃값은 ${median(brH)} 갈래이고, 동사도 자리도 없는 설리번은 ${H.find((x) => x.id === 'H2').br.n} 갈래까지 벌어진다 [F2].`,
    { figure: 'F2' }, branchTable,
    `같은 매스에 그려 보면 갈래가 눈에 보인다. 말 셋을 골랐다. 라카톤 & 바살의 "늘 더하라"는 액션만 있고 자리와 값이 비었다. 칸의 "빛 없이는 방이 아니다"는 자리(실)와 까닭만 있고 액션과 값이 비었다. 르 코르뷔지에의 "빛 아래 모인 덩어리의 놀이"는 액션의 갈래(더하고 빼고 옮긴다)만 있다 [${C('H20')}, ${C('H14')}, ${C('H6')}]. 매스는 #183 이 고정한 B3 근생 하나다 [${cl.b3}].`,
    { figure: 'F3' },
    `"늘 더하라"의 세 안은 모두 그 말처럼 보인다 [F3]. 겹방, 발코니 띠, 지붕 위 한 층은 어느 것도 있던 것을 빼지 않는다. 다만 말에 있던 "있던 건물에서"는 그림에 나오지 않는다. B3 는 새 매스라 더할 바탕이 처음부터 우리가 그린 것이다.`,
    { figure: 'F4' },
    `"빛 없이는 방이 아니다"의 세 안은 말처럼 보이는 정도가 다르다 [F4]. 칸 가득 창과 높은 띠창은 빛을 더 들이는 안으로 읽히지만, 깊은 창(0.7 m 물림)은 빛보다 벽의 두께로 먼저 읽힌다. 칸이 실제로 쓴 방법(두꺼운 벽 속의 빛, 빛의 방)은 입면이 아니라 단면에 있어서 이 매스와 도구로는 그리기 어렵다.`,
    { figure: 'F5' },
    `"덩어리의 놀이"는 셋 가운데 가장 잘 그려진다 [F5]. 칸 파기, 상자 덧붙이기, 꼭대기 물러나기 모두 덩어리와 그림자로 읽힌다. 말이 정한 것이 "덩어리를 만진다"는 크기(몸 · 층 · 칸)라서, 어느 후보를 골라도 그 크기를 지키기 때문이다. 우리 말로 바꾸면, 빈칸이 있어도 **크기**가 정해진 말은 안들이 서로 닮고, 크기가 빈 말은 안들이 흩어진다.`,
  ] },
  { title: '3. 여덟 태도는 성질과 길로 갈라지나', body: [
    `책임자는 철학을 액션의 **성질**(어떤 변형을 좋아하나)과 **길**(무엇에서 시작해 무엇으로 가나)로 나눠 보자고 했다 [${cl.owner1}]. 입면 216채로 시험했다. 태도마다 27채다 [${cl.cases}]. 각 사례의 조작을 #183 의 사전 항목으로, 다시 #196 의 변형 여섯 칸과 받는·내놓는 자리로 옮겼다 [${cl.dict}, ${cl.map}].`,
    mapTable,
    { note: `**성질 칸**: 조작마다 동사 · 대상 · 축 · 방향 · 크기 · 되풀이를 세어 조작 수로 나눈 것(순서 없음) + 사례의 변화(같게 · 번갈아 · 조금씩 · 흩어서 · 끊기)와 깊이 띠. 모두 ${sP.dims}칸. **길 칸**: 첫 조작이 받는 자리, 마지막 조작이 내놓는 자리, 잇단 두 조작이 자리를 이어받는지(이어받음 / 따로)와 자리 꼴의 바뀜(면 → 빈 곳 등), 사례의 "자리" 칸 낱말(면 전체 · 한 면 · 층 · 칸 · 아래 · 위 · 모서리). 모두 ${sG.dims}칸. **맞히기**: 칸마다 훈련 묶음으로 표준화하고, 태도마다 무게중심을 내어 코사인이 가장 큰 태도를 고른다. 학습한 임베딩은 쓰지 않았다.` },
    `결과는 갈라진다는 쪽이다. 성질만으로 ${pc(sP.mean)}, 길만으로 ${pc(sG.mean)}, 둘 다로 ${pc(sB.mean)}를 맞혔고, 우연(12.5%)과 이름표를 섞은 시험의 95% 선(${pc(sB.perm95)})을 크게 넘는다 [${cl.res}, F6]. 가까운 둘 안에 정답이 드는 비율은 둘 다로 ${pc(sB.top2)} 이다.`,
    { figure: 'F6' },
    `그러나 둘을 합쳐도 더 나아지지 않는다. 둘 다(${pc(sB.mean)})는 성질만(${pc(sP.mean)})과 같고, 조작 이름만 센 견줌(${pc(sN.mean)})보다 조금 낮다 [${cl.res}]. 우리 해석은 이렇다. 성질과 길은 같은 조작 이름에서 나온 칸이라 새 정보를 거의 더하지 않는다. 길 칸은 조작의 차례를 쓰는데, 여덟 장은 조작을 두세 개씩 적었고 그 차례도 일부는 우리가 세운 것이라 길이 약하게 나온 것일 수 있다 [${cl.meet}].`,
    { figure: 'F8' },
    `태도마다 보면 어느 쪽이 그 태도를 가르는지 다르다 [F8]. 투명과 평면과 이어진 공간은 성질로 훨씬 잘 맞는다. 투명은 건물 크기의 조작이, 평면은 바닥판과 층 크기의 조작이 도드라진다. 볼륨과 표면의 통제와 변형만 길이 조금 낫다. 우리 분류에서는 볼륨이 끝 자리(칸 · 옆면)로, 표면이 면에서 면으로 가는 길(꼴: 면 → 면)로 읽힌다는 뜻이다. 칸별로 태도를 가르는 것은 표 6 에 모았다.`,
    sigTable,
    `헷갈린 짝은 종합 회의의 "먼저 붙드는 것"과 겹친다 [${cl.pairs}, F7]. 정갈한 질서와 표면은 둘 다 한 면에서 같은 것을 되풀이하다 한 곳만 끊는다(두 태도 모두 변화 "끊기"가 도드라진다, 표 6). 무거움과 볼륨은 둘 다 몸이나 칸을 만지고 끝 자리가 칸 · 옆면으로 같다. 입면 종합은 둘을 "선"과 "손", "벽의 일"과 "덩어리"로 갈랐는데 [${cl.meet}], 그 차이(손으로 만든 결, 벽이 짐을 지는 일)는 우리 칸에 없다.`,
    { figure: 'F7' }, pairTable,
  ] },
  { title: '4. 되돌려 읽기와 LLM 의 문장', body: [
    `옮긴 줄만 보고 문장을 다시 만들면 스무 개 가운데 ${sameCount['남음'] ?? 0}개만 뜻이 남는다 [표 3]. ${sameCount['일부'] ?? 0}개는 뼈대가 남고 무엇이 빠지며, ${sameCount['다름'] ?? 0}개는 뜻이 바뀐다. 바뀐 넷은 젬퍼(기원에 대한 말이 지시가 됨), 미스의 "적을수록 많다"와 벤투리의 "적으면 지루하다"(역설과 대꾸가 "줄인다/늘린다"로만 남음), 반 에이크(때가 빠짐)다 [${C('H4')}, ${C('H10')}, ${C('H15')}, ${C('H17')}].`,
    backTable,
    { list: [
      '**세기와 말투**: "언제나", "법칙", 도발(콜하스), 역설(미스). 판정의 세기를 적을 칸이 없다.',
      '**맥락과 대꾸**: 벤투리는 미스에게 대꾸했고, 퓨진은 고딕을 옹호했다. 말과 말 사이의 관계는 줄 하나에 담기지 않는다.',
      '**시간**: 반 에이크의 "때", 라카톤 & 바살의 "있던 건물". 자리 표에는 시간 칸과 "이미 있음"의 자리가 없다.',
      '**차례**: 칸의 벽돌은 재료가 꼴을 고른다. 줄은 액션을 먼저 적어 차례가 거꾸로 읽힌다.',
      '**평가**: "능숙하고 바르고 장엄한", "나빠질 뿐". 좋고 나쁨을 가르는 잣대는 액션이 아니라 판정이다.',
    ] },
    `LLM 이 쓴 전략 문장 다섯은 사람의 말과 정반대로 움직인다 [${cl.llm}, 표 4]. 다섯 모두 네 칸을 다 채워 갈래가 1 이고, 되돌려 읽어도 뜻이 거의 남는다. 대신 까닭은 모두 쓰임(그늘, 넓이, 볕, 입구)이고, 판정과 길은 하나도 없다. 같은 에이전트가 우리 사전을 읽고 쓴 문장이라, 잘 옮겨지는 것은 당연하다. 사람의 말은 칸을 적게 채우는 대신 여러 안을 한꺼번에 거르거나(판정) 시작하는 자리를 바꾼다(길).`,
    llmTable,
    `자리 표로 보면 받지 못한 말이 넷이다 [표 8]. 있던 건물, 때, 쓰임에서 꼴로 가는 길, 그리고 판정이다. 판정은 액션 카드의 줄이 아니라 액션 모음에 거는 거름이라서, 책임자가 말한 "성질의 유사도"는 줄이 아니라 이 거름 쪽에 놓일 것으로 본다.`,
    placeTable,
  ] },
];

const conclusion = [
  `**말은 칸을 적게 채우고, 그 빈칸이 안의 갈래다.** 건축가의 말은 네 칸 가운데 평균 ${avgFilled(H)}칸을 채우고, 빈칸에서 가운뎃값 ${median(brH)} 갈래가 나온다. 크기(몸 · 층 · 칸)가 정해진 말은 안들이 서로 닮고, 크기가 빈 말은 흩어진다. 그래서 우리에게는 말을 옮길 때 자리와 값보다 **크기**를 먼저 읽어야 한다는 뜻이다. LLM 전략 문장은 반대로 모든 칸을 채워 한 안만 낸다.`,
  `**여덟 태도는 성질로도 길로도 우연의 세 배 반에서 네 배까지 갈리지만, 둘을 합쳐도 더 나아지지 않는다.** 성질 ${pc(sP.mean)}, 길 ${pc(sG.mean)}, 둘 다 ${pc(sB.mean)}, 조작 이름만 ${pc(sN.mean)}. 지금 칸으로는 성질과 길이 같은 정보를 두 번 센다. 길을 따로 재려면 조작의 차례와 이어받음을 사례에서 직접 적어야 한다(지금은 적힌 순서를 빌렸다). 헷갈린 짝(질서↔표면, 무거움↔볼륨)은 손의 결과 벽의 일처럼 우리 칸에 없는 것에서 갈린다.`,
  `**말에는 액션 말고 판정과 길이 있다.** 스무 개 가운데 판정 ${kindCount['판정']}, 길 ${kindCount['길']}. 되돌려 읽으면 뜻이 바뀐 넷이 모두 판정이거나 시간이다. 그래서 자리 표에 "판정(거름)" 칸과 "있던 건물"·"때"의 자리를 더할지를 결정 요청으로 올린다. 자리 표 자체를 바꾸는 일이라 결정하지 않았다.`,
  `남은 일: 말 열여덟의 원문 확인(도서관 판본의 쪽), 사례의 조작 차례를 원자료에서 다시 적어 길 칸을 독립시키기, 판정을 거름으로 써서 같은 매스의 안 여러 개를 걸러 보기, 책임자가 F3~F5 의 안이 말처럼 보이는지 가르기.`,
];

const g = claims.reduce((a, c) => ({ ...a, [c.grade]: (a[c.grade] ?? 0) + 1 }), {});
const data = {
  id: 'R-2027-01-02-philosophy-to-actions',
  title: '철학을 액션의 성질과 길로 옮기기 v0: 건축가의 말 스무 개와 입면의 여덟 태도로 시험',
  date: '2027-01-02', dept: 'research', issue: 199,
  summary: [
    `건축가의 말 20개를 자리·액션·값·까닭으로 옮겼다. 말 하나는 평균 ${avgFilled(H)}칸만 채우고(값은 ${slotCount.value}개뿐), 빈칸에서 가운뎃값 ${median(brH)} 갈래의 안이 나온다. 말은 액션 ${kindCount['액션']} · 길 ${kindCount['길']} · 판정 ${kindCount['판정']} 으로 갈렸다.`,
    `216채 시험(태도 가림, 층화 9겹): 성질만 ${pc(sP.mean)}, 길만 ${pc(sG.mean)}, 둘 다 ${pc(sB.mean)}, 견줌(이름만) ${pc(sN.mean)}. 우연 12.5%. 합쳐도 나아지지 않는다. 헷갈린 짝: ${R.pairs.slice(0, 2).map((p) => `${p.a}↔${p.b}`).join(', ')}.`,
    `되돌려 읽기: 뜻이 남은 것 ${sameCount['남음']}, 일부 ${sameCount['일부']}, 바뀐 것 ${sameCount['다름']}(젬퍼, 미스, 벤투리, 반 에이크). 빠진 것은 세기·대꾸·시간·평가. LLM 문장 다섯은 모두 네 칸을 채워 1 갈래.`,
    `같은 매스(B3)에 말 셋 × 안 셋. "덩어리의 놀이"는 세 안이 다 그 말 같고, "빛 없이는 방이 아니다"는 깊은 창 안이 빛보다 두께로 읽힌다.`,
    `도판 ${Object.keys(figs).length}장, 주장 ${claims.length}개: 원문확인 ${g['원문확인'] ?? 0} / 2차자료 ${g['2차자료'] ?? 0} / 추정 ${g['추정'] ?? 0}. 말 원문은 18개가 추정(원문 미확인). 결정 요청 둘(가장 중요: 자리 표에 판정 칸).`,
  ],
  abstract: `건축가의 짧은 말 스무 개를 #196 의 자리 표(받는 자리 · 하는 일 · 값 · 까닭)로 옮기고, 말이 비운 칸은 비운 채 두었다. 말 하나는 평균 ${avgFilled(H)}칸을 채우며, 가장 드문 것은 값이다. 말은 동사를 말하는 액션, 시작과 끝을 말하는 길, 여러 안을 거르는 판정으로 갈렸다. 빈칸의 후보를 세면 가운뎃값 ${median(brH)} 갈래가 나오고, 같은 근생 매스에 말 셋의 안을 셋씩 그려 보니 크기(몸 · 층 · 칸)가 정해진 말의 안들이 서로 닮았다. 입면 216채에서 태도 이름을 가리고 성질(변형 칸)만, 길(받고 내놓는 자리와 이어받음)만, 둘 다로 맞히면 ${pc(sP.mean)}, ${pc(sG.mean)}, ${pc(sB.mean)}로 우연(12.5%)의 세 배 반에서 네 배 남짓이지만, 둘을 합쳐도 조작 이름만 센 것(${pc(sN.mean)})보다 낫지 않았다. 옮긴 줄만 보고 되돌린 문장은 스무 개 가운데 ${sameCount['남음']}개만 뜻이 남았고, 세기·대꾸·시간·평가가 빠졌다. LLM 이 쓴 전략 문장 다섯은 모두 칸을 다 채워 한 안만 낸다. 결론적으로 철학은 액션 한 줄보다 "판정"과 "시작하는 자리"로 더 많이 옮겨지며, 자리 표에 판정 칸과 있던 건물 · 때의 자리를 더할지 결정이 필요하다.`,
  questions: [
    '말 하나는 자리 · 액션 · 값 · 까닭 가운데 무엇을 말하고 무엇을 비워 두나. 빈칸에서 안이 몇 갈래로 나오나.',
    '여덟 태도가 액션의 성질(어떤 변형을 좋아하나)과 길(무엇에서 시작해 무엇으로 가나)로 갈라지나.',
    '옮긴 것을 다시 말로 풀면 뜻이 남나.',
  ],
  method: `말 스무 개는 입면 여덟 태도와 매스·평면에 걸치도록 골랐고, 원문을 25단어 이하로 줄여 적었다. 설리번은 archive.org 판독문에서, 라카톤 & 바살은 NPR 보도에서 확인했고, 나머지는 기억으로 적어 추정으로 두었다(퓨진 PDF, 위키인용은 이 세션에서 접근 허락을 받지 못함). 옮김은 #196 의 액션 카드 칸과 자리 이름(actions196.json 으로 옮김), #183 의 겉의 조작 사전을 따랐다. 갈래는 gen.mjs 의 셈 규칙으로, 시험은 classify.mjs 로 셈했다: 216채의 조작 ${R.opsTotal}번을 사전 항목 → 변형 칸·자리로 옮겨 성질 ${sP.dims}칸, 길 ${sG.dims}칸을 만들고, 층화 9겹(태도마다 3채씩 가림)에서 가장 가까운 무게중심(코사인, 훈련 묶음으로 표준화)으로 맞혔다. 씨앗 ${R.reps}번 평균, 이름표 섞기 ${R.perms}번으로 우연의 폭을 쟀다. 그림은 #183 의 같은 매스(B3)와 등각 도구를 그대로 썼다. LLM 문장 다섯은 이 카드의 에이전트가 직접 썼다.`,
  sources: SOURCES,
  claims,
  sections,
  conclusion,
  figures: Object.values(figs),
  limitations: [
    `말 스무 개 가운데 열여덟은 원문을 열지 못한 추정이다. 문구가 판본·번역마다 조금씩 다를 수 있다. 퓨진 PDF(archive.org)와 위키인용은 이 세션에서 접근 허락을 받지 못했고, 구텐베르크는 네트워크 설정에서 막혔다(우회하지 않음).`,
    '말을 고른 사람도, 옮긴 사람도, LLM 문장을 쓴 것도 같은 에이전트다. 옮김과 "뜻" 판정(남음/일부/다름)은 책임자가 다시 봐야 한다(확인 방법 1).',
    '시험의 정답은 카드의 태도다. 여덟 장은 태도를 정한 뒤 사례를 고르고 그 태도의 말로 조작 이름을 지었으므로, 맞힘은 부풀어 있을 수 있다. 13채는 사례 줄의 태도가 카드와 다르다.',
    '성질과 길은 같은 조작 이름에서 나온 칸이다. 길은 사례에 적힌 조작의 순서를 빌렸고 그 순서는 일부 카드 작성자가 세운 것이다. 그래서 "길만"은 실제보다 약하게 나왔을 수 있다.',
    '갈래 셈(후보 × 자리 × 세 띠)은 우리가 정한 규칙이다. 재료·차례·되풀이의 변화를 곱하면 훨씬 커진다.',
    '그림은 입면 도구만 써서, 단면의 빛(칸)이나 있던 건물(라카톤 & 바살)은 그리지 못했다. 3D 뷰어 도판은 넣지 않았다(선택).',
    '#196 은 아직 main 에 없다. 카드 브랜치 48677c5 의 actions.json 을 그대로 옮겨 썼다.',
  ],
  next: [
    '다음 카드 후보 1: 판정을 거름으로 — 알베르티·퓨진·미스·벤투리의 판정 넷을 액션 모음에 거는 규칙(수, 까닭 없는 덧붙임, 멈춤)으로 적고, #183 의 같은 매스 열 안과 #182 의 엮음 108채를 걸러 본다. 확인: 책임자가 "미스라면 남길 안"과 "벤투리라면 남길 안"을 그림만 보고 맞히나.',
    '다음 카드 후보 2: 조작의 차례를 원자료에서 — 여덟 태도에서 세 채씩(24채) 도면·글로 조작의 차례와 이어받음을 다시 적어, 길 칸을 성질과 독립으로 만든 뒤 이 시험을 다시 한다. 확인: 길만으로 맞힌 비율이 성질만과 다른 태도(무거움↔볼륨)를 가르나.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`도판 ${data.figures.length}, 주장 ${claims.length}`, g, { avg: avgFilled(H), median: median(brH), kindCount, sameCount });
