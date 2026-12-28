// #159 보고서 data.json 을 만든다. node run.mjs && node text.mjs && node variants/make.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { skeleton, dims, build, variant, IDEAS, SUPPORTS } from './gen.mjs';
import { facesOfFloors, facesOfCells, siteFace, frame, proj } from './draw.mjs';
import { v1Population, oldPopulation } from './run.mjs';
import { countSample } from './sheet.mjs';
import { R158 } from './ranges.mjs';
import { AXES } from '../2026-12-28-twisted-mass-variants/axes.mjs';

const here = new URL('.', import.meta.url).pathname;
const R = JSON.parse(readFileSync(here + 'results.json', 'utf8')).groups, NS = JSON.parse(readFileSync(here + 'nonsense.json', 'utf8')).counts;
const r2 = (v) => Math.round(v * 100) / 100, pct = (x) => Math.round(100 * x);
const bad = (k) => NS[k].bad.length;

// ---- 축측 칸 ----
function axPanel(title, { floors, cells, W = 36, D = 30, grid }, Hm) {
  const fr = frame(W, D, Hm), sh = (pts) => pts.map(([u, v]) => [r2(u - fr.u0), r2(v - fr.v0)]);
  const shapes = [{ kind: 'polygon', points: sh(siteFace(W, D)), role: 'grid' }];
  if (grid) {
    for (const x of grid.xs) shapes.push({ kind: 'polyline', points: sh([proj(x, grid.y0, 0), proj(x, grid.y1, 0)]), role: 'grid' });
    for (const y of grid.ys) shapes.push({ kind: 'polyline', points: sh([proj(grid.x0, y, 0), proj(grid.x1, y, 0)]), role: 'grid' });
  }
  const faces = cells ? facesOfCells(cells) : facesOfFloors(floors);
  for (const f of faces) shapes.push({ kind: 'polygon', points: sh(f.pts), role: 'mass' });
  return { title, width: r2(fr.u1 - fr.u0), height: r2(fr.v1 - fr.v0), shapes };
}
const Hof = (m) => (m.floors.at(-1)?.z1 || 0) + 1;

// ---- 무리 ----
const B = v1Population('b'), A1 = v1Population('a'), B1 = v1Population('b1'), OLD = oldPopulation();
const F = [];

// F1 기록 한 안을 한 줄씩: 골격 중 돕는 액션이 둘 이상인 기단 위 물러난 위층 또는 사선 몸통
const pickSk = B.items.find((m) => m.idea === 'sunbar' && m.sups.length >= 3 && m.H > 10) || B.items[0];
const skF1 = skeleton('b', pickSk.s), dmF1 = dims(skF1, pickSk.j);
const steps = [];
const ord = [...skF1.sups.filter((k) => k !== 'slope' && k !== 'step'), ...skF1.sups.filter((k) => k === 'slope' || k === 'step')];
for (let i = 0; i <= ord.length; i++) steps.push(build({ ...skF1, sups: ord.slice(0, i) }, dmF1, pickSk.n));
const HF1 = Hof(steps[0]);
F.push({ id: 'F1', view: 'axon', wide: true, flow: true, caption: `기록 한 안(고친 판, 골격 ${pickSk.s + 1})을 한 줄씩 펼친 것. 남서쪽 위에서 본 등각 축측, 대지 ${pickSk.site.W} × ${pickSk.site.D} m(옅은 선), 바닥의 가는 선은 기둥 줄이다. (a) 주된 생각 '${IDEAS[pickSk.idea].name}'의 몸통을 기둥 줄에 걸어 ${pickSk.n}층으로 놓는다. ${ord.map((k, i) => `(${String.fromCharCode(98 + i)}) ${SUPPORTS[k].act}: ${SUPPORTS[k].reason}`).join('. ')}. 줄마다 까닭이 기록에 남는다(표 1) [C4, C5, C8]`,
  panels: steps.map((m, i) => axPanel(i === 0 ? '놓기' : SUPPORTS[ord[i - 1]].act.replace(/\(.*\)/, ''), { floors: m.floors, W: m.site.W, D: m.site.D, grid: i === 0 ? m.grid : null }, HF1)) });
const recTable = { caption: `표 1. 그림 1 안의 기록. 줄마다 무엇을, 어디에, 얼마나, 왜 [C5, C8]`, head: ['줄', '액션', '자리·크기', '까닭'], rows: pickSk.rec.map((r, i) => [String(i + 1), r.act, [r.at, r.size].filter(Boolean).join(', '), r.reason]) };

// F2 사선과 꺾임: 같은 대지에서 골격만 바꿔
const base = skeleton('b', 3), dm2 = dims(base, 0);
const mk = (idea, sups, n) => build({ ...base, idea, sups, site: { W: 22, D: 22, A: 484 }, far: 250, bcr: 60 }, { ...dm2, d: 15, h: 3.6 }, n);
const F2m = [mk('sunbar', ['slope'], 6), mk('sunbar', ['step'], 6), mk('bent', [], 4), mk('recess', ['setback', 'corner'], 4)];
const HF2 = Math.max(...F2m.map(Hof));
F.push({ id: 'F2', view: 'axon', wide: true, caption: `같은 대지(22 × 22 m, 도로는 남쪽 아래, 몸통 깊이 15 m)에서 선을 기울이고 꺾는 네 가지. (a) 사선 자르기: 높이 10 m 위 층은 위 윤곽을 북쪽 경계에서 h/2 만큼 떼어, 아래 윤곽과 위 윤곽 사이의 북쪽 면이 기운다. 서쪽 벽이 사다리꼴로 보인다. (b) 층마다 물러나기: 같은 규칙을 층마다 곧게. (c) 꺾인 몸통: 둘째 칸부터 기둥 줄을 ${r2(F2m[2].grid.bent?.th || 0)}° 기울였다. (d) 모서리 자르기: 남동 모서리를 기둥 점에서 기둥 점으로 사선으로 자르고 1층을 물렸다. 남동 사선 면은 이 방향에서 거의 옆으로 보인다 [C2, C3, C9]`,
  panels: F2m.map((m, i) => axPanel(['사선 자르기', '층마다 물러나기', '꺾인 몸통', '모서리 자르기'][i], { floors: m.floors, W: 22, D: 22 }, HF2)) });

// F3 치수의 퍼짐: #158 구간, #153, v1 a·b (연면적, 가장 좁은 층 조각 폭)
const strip = (title, rows, max, unit, ticks) => {
  const X = (v) => r2(4.6 + (v / max) * 13.4), sh = [];
  rows.forEach(([lab, q, band158], i) => {
    const y = r2(8.8 - i * 1.7);
    sh.push({ kind: 'text', at: [0.1, y], anchor: 'start', text: lab });
    if (band158) { sh.push({ kind: 'polygon', points: [[X(band158[0]), y - 0.35], [X(band158[1]), y - 0.35], [X(band158[1]), y + 0.35], [X(band158[0]), y + 0.35]], role: 'zone' }); }
    else { sh.push({ kind: 'polyline', points: [[X(q[0]), y], [X(Math.min(q[4], max))]].map((p) => (p.length === 1 ? [p[0], y] : p)), role: 'beyond' }); sh.push({ kind: 'polygon', points: [[X(q[1]), y - 0.35], [X(q[3]), y - 0.35], [X(q[3]), y + 0.35], [X(q[1]), y + 0.35]], role: 'mass' }); sh.push({ kind: 'circle', at: [X(q[2]), y], r: 0.12, role: 'accent' }); }
  });
  sh.push({ kind: 'polyline', points: [[4.6, 1.1], [18, 1.1]], role: 'note' });
  for (const t of ticks) sh.push({ kind: 'text', at: [X(t), 0.4], text: String(t) }), sh.push({ kind: 'polyline', points: [[X(t), 1.1], [X(t), 9.4]], role: 'grid' });
  sh.push({ kind: 'text', at: [18, 9.6], anchor: 'end', text: unit });
  return { title, width: 18.5, height: 10, shapes: sh };
};
F.push({ id: 'F3', view: 'diagram', wide: true, caption: `치수의 퍼짐. (a) 연면적: 파란 띠는 #158 근린생활시설 열세 채의 흔한 구간(25~75 백분위, ${R158.gfa_m2.common.join('~')} m²)과 관측 구간을 겹친 것, 회색 상자는 각 무리 ${R.b.n}안 안팎의 25~75 백분위, 가는 선은 최소~최대(오른쪽 끝에서 자름), 점은 가운데값. #153 은 대지 36 × 30 m 에서 ${R.old.gfa[0]}~${R.old.gfa[4]} m² 로 흔들렸고, v1 은 목표 연면적을 먼저 정해 #158 구간 근처에 모였다. (b) 층마다 가장 좁은 조각의 폭: 문턱 5.5 m 는 #158 몸통 짧은 변의 관측 최솟값이다 [C6, C10, C11, C12]`,
  panels: [
    strip('연면적', [['#158 흔함', null, R158.gfa_m2.common], ['#158 관측', null, R158.gfa_m2.observed], ['#153 (다)', R.old.gfa], ['v1 첫 판', R.a.gfa], ['v1 고친 판', R.b.gfa]], 2000, 'm²', [0, 500, 1000, 1500, 2000]),
    strip('가장 좁은 조각 폭', [['#158 관측', null, R158.body_short_m.observed], ['#153 (다)', R.old.minWidth], ['v1 첫 판', R.a.minWidth], ['v1 고친 판', R.b.minWidth]], 20, 'm', [0, 5.5, 10, 15, 20]),
  ] });

// F4 같은 축척 나란히: #153 여섯, v1 고친 판 여섯
const oldS = OLD.items.slice(0, 3), bS = countSample(B.items, true, 3);
const H4 = Math.max(...oldS.map((it) => Math.max(...it.cells.map((c) => (+c.split(',')[2] + 1) * 3.6))), ...bS.map(Hof)) + 1;
F.push({ id: 'F4', view: 'axon', wide: true, caption: `같은 축척으로 나란히(옅은 선은 각자의 대지). (a)~(c)는 #153 의 방식((다) 꼬기 + 치수)의 앞 세 안, (d)~(f)는 v1 고친 판에서 골격마다 하나씩 고른 세 안이다. 앞의 셋은 칸이 3 m 로 끊기고 한 칸 폭의 판과 기둥이 자주 나오며, 뒤의 셋은 실제 근생 크기의 대지에 몸통 하나와 그것을 돕는 조작이 붙는다. 견주기 화면은 이름을 가리고 같은 그림체로 24안씩 보인다 [C13, C14]`,
  panels: [...oldS.map((it) => axPanel(`#153-${it.i + 1}`, { cells: it.cells }, H4)), ...bS.map((m) => axPanel(`v1-${m.s + 1}${String.fromCharCode(97 + m.g)}`, { floors: m.floors, W: m.site.W, D: m.site.D }, H4))] });

// F5 5×5 칸: 축 두 벌 × 무리 셋
function gridShapes(g, [ox, oy], size = 2) {
  const sh = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
    const x = ox + i * size, y = oy + j * size, n = g[j][i];
    sh.push({ kind: 'polygon', points: [[x, y], [x + size, y], [x + size, y + size], [x, y + size]].map((q) => q.map(r2)), role: n ? 'zone' : 'grid' });
    if (n) sh.push({ kind: 'text', at: [r2(x + size / 2), r2(y + size / 2)], text: String(n) });
  }
  return sh;
}
const gp = (k, set, name) => ({ title: `${name} — ${set === 'A' ? R[k].filledA : R[k].filledB}칸`, width: 12.5, height: 13.4, shapes: [...gridShapes(R[k][set], [1.5, 1.5]), { kind: 'text', at: [6.5, 0.6], text: `${AXES[set].x.label} →` }, { kind: 'text', at: [1.5, 12.6], anchor: 'start', text: `↑ ${AXES[set].y.label}` }] });
F.push({ id: 'F5', view: 'diagram', wide: true, caption: `#153 이 돌리기 전에 적어 둔 축 두 벌로 같은 수(${R.old.n}·${R.a.n}·${R.b.n}안)를 펼친 5 × 5 칸. 윗줄은 카드의 축(가로: 한 덩어리 → 흩어짐, 세로: 꽉 참 → 비어 있음), 아랫줄은 둘째 축(가로: 납작 → 솟음, 세로: 땅을 조금 → 많이 덮음). 셋 다 0.5 m 래스터로 같은 방법으로 쟀다. 카드의 축에서 고친 판은 ${R.b.filledA}칸으로 #153(${R.old.filledA})보다 좁고, 둘째 축은 ${R.b.filledB} 대 ${R.old.filledB}칸으로 비슷하다 [C15, C16]`,
  panels: [gp('old', 'A', '#153 (다)'), gp('a', 'A', 'v1 첫 판'), gp('b', 'A', 'v1 고친 판'), gp('old', 'B', '#153 (다)'), gp('a', 'B', 'v1 첫 판'), gp('b', 'B', 'v1 고친 판')] });

// F6 고치기 전과 뒤: 같은 골격·치수에서 b1 → b
const pairIdx = [1, 11, 24];
const b1S = countSample(B1.items, true, 24), bS24 = countSample(B.items, true, 24), aS24 = countSample(A1.items, true, 24);
const H6 = Math.max(...pairIdx.flatMap((i) => [Hof(b1S[i - 1]), Hof(bS24[i - 1])])) + 1;
F.push({ id: 'F6', view: 'axon', wide: true, caption: `고치기 전과 뒤. 앞의 셋은 고친 판의 첫 모습(b1: 가중치, 어울리는 짝, 선 맞추기, 주와 종만 넣음)의 ${pairIdx.join('·')}번 (a)~(c), 뒤의 셋 (d)~(f)는 같은 골격과 치수에서 b1 을 눈으로 보고 셋을 더 고친 판(b)이다. (a)→(d) 필로티 자리를 몸통 폭 끝까지 넓힐 때 남던 0.6 m 벽 띠를 없앴다. (b)→(e) 두 칸 폭 기단 위의 한 칸 폭 바늘 탑을 폭 전체로, 앞만 물렸다. (c)→(f) 같은 고침이 7층 기단 위 탑에도 걸렸다. 표본 24안에서 센 말이 안 되는 안: 첫 판 ${bad('a')}, b1 ${bad('b1')}, b ${bad('b')} (#153 은 ${bad('old')}) [C17, C18, C19]`,
  panels: [...pairIdx.map((i) => axPanel(`b1-${i}`, { floors: b1S[i - 1].floors, W: b1S[i - 1].site.W, D: b1S[i - 1].site.D }, H6)), ...pairIdx.map((i) => axPanel(`b-${i}`, { floors: bS24[i - 1].floors, W: bS24[i - 1].site.W, D: bS24[i - 1].site.D }, H6))] });

// F7 골격 하나 × 치수 다섯
const skF7 = B.items.filter((m) => m.s === pickSk.s);
const H7 = Math.max(...skF7.map(Hof));
F.push({ id: 'F7', view: 'axon', wide: true, caption: `골격 하나(그림 1 과 같은 골격: ${IDEAS[pickSk.idea].name} + ${pickSk.sups.map((k) => SUPPORTS[k].act).join(', ')})에서 치수를 다섯 번 뽑은 안. 대지와 목표 연면적(${pickSk.target} m²)은 같고, 몸통 깊이·층 높이·조작 크기가 #158 구간에서 바뀐다: ${skF7.map((m, i) => `(${String.fromCharCode(97 + i)}) ${m.n}층·층 높이 ${m.h} m·${m.gfa} m²`).join(', ')}. 펼친 화면은 이 묶음을 골격마다 보여 준다 [C7, C20]`,
  panels: skF7.map((m, i) => axPanel(`치수 ${i + 1}`, { floors: m.floors, W: m.site.W, D: m.site.D }, H7)) });

// ---- 출처와 주장 ----
const sources = [
  { id: 'S1', title: '이슈 #159 카드 본문(배경, 디자인의 기준, 질문, 가져올 것, 주의)', url: 'https://github.com/lvnovrthts/archlang/issues/159', kind: '원전' },
  { id: 'S2', title: '12-28 저녁 회의록 2·4·7절과 결정 목록(meetings/2026-12-28-evening.md), ADR-0075(D-250~D-253)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0075-mass-from-outlines-with-intent.md', kind: '원전' },
  { id: 'S3', title: '#158 근린생활시설의 치수 구간과 매스 조작의 까닭 v0(브랜치 claude/research-158-neighborhood-dims-reasons, ranges.json·ranges.mjs)', url: 'https://github.com/lvnovrthts/archlang/issues/158', kind: '해설' },
  { id: 'S4', title: '#153 매스 여러 안 v0 보고서와 생성기(research/reports/2026-12-28-twisted-mass-variants: axes.mjs, gen.mjs)', url: 'https://github.com/lvnovrthts/archlang/issues/153', kind: '해설' },
  { id: 'S5', title: 'ADR-0072 D-234(치수는 구조 선에), ADR-0073 D-241(거르는 것은 셋뿐)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0072-structure-line-and-mutual-ranges.md', kind: '원전' },
  { id: 'S6', title: '이 카드의 계산: gen.mjs, geom.mjs, measure.mjs, run.mjs, results.json', url: '', kind: '해설' },
  { id: 'S7', title: '이 카드의 눈으로 세기: sheet.mjs 의 한 장 그림과 nonsense.json', url: '', kind: '해설' },
  { id: 'S8', title: '#156 꼭 필요한 것과 기본값 v0 보고서(research/reports/2026-12-28-essential-defaults)', url: 'https://github.com/lvnovrthts/archlang/issues/156', kind: '해설' },
];
const c = (id, claim, source, locator, grade, quote = '') => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : 'research 에이전트' });
const ideaCount = (k) => Object.entries(R[k].ideas).filter(([, v]) => v).map(([i, v]) => `${IDEAS[i].name} ${v}`).join(', ');
const claims = [
  c('C1', '책임자는 #153 의 안을 보고 복셀을 쓰지 않는 것이 맞겠다고 했고, 말이 안 되는 모양이 많다고 했다.', 'S2', '2절 첫 줄', '원문확인', '복셀을 쓰는 건 아닌 것 같아'),
  c('C2', 'ADR-0075 D-250 은 매스를 층마다 닫힌 윤곽선과 층 높이로 만들고 치수를 구조 선에 걸며 사선과 꺾임을 받기로 했다(상태 proposed).', 'S2', 'ADR-0075 결정 1', '원문확인'),
  c('C3', 'D-234 는 구조 선을 기둥 중심선·슬래브 끝선·보 선·내력벽 선으로 보고, 직선이 아니어도 되고 층마다 달라도 된다고 했다.', 'S5', 'ADR-0072 결정 1', '원문확인'),
  c('C4', '카드는 안마다 주된 생각 하나를 먼저 고르고 그것을 돕는 액션만 두셋 붙이며, 어울리는 짝을 더 자주 뽑되 드문 짝도 막지 않으라고 했다.', 'S1', '디자인의 기준 2·5번째 줄', '원문확인'),
  c('C5', `생성기 v1 의 기록은 대지 → 목표 연면적 → 주된 생각의 몸통 → 층 높이·층수 → 돕는 액션 차례로 줄을 쓰고, 모든 줄에 까닭을 적는다(시험에서 ${R.b.n}안 모두 확인).`, 'S6', 'gen.mjs build, gen.test.mjs 셋째 시험', '원문확인'),
  c('C6', `#158 의 흔한 구간(25~75 백분위)은 대지 ${R158.site_m2.common.join('~')} m², 용적률 ${R158.far_pct.common.join('~')}%, 건폐율 ${R158.bcr_pct.common.join('~')}%, 층 높이 ${R158.storey_m.common.join('~')} m, 몸통 짧은 변 ${R158.body_short_m.common.join('~')} m 이다. 층 높이와 몸통 폭은 대부분 셈+가정이다.`, 'S3', 'ranges.mjs ITEMS·STATS(13채)', '추정'),
  c('C7', '#158 은 뽑는 무게로 흔한 구간 0.6, 관측 구간 0.3, 드문 쪽 0.1 을 추천했고 시험값이라고 적었다.', 'S3', 'ranges.json sampling_suggestion', '원문확인'),
  c('C8', '주된 생각 일곱의 뽑는 무게는 #158 표본에서 그 조작을 보인 채 수에 1을 더한 것이다(사선 몸통 5, 필로티 4, 기단 위 물러난 위층 4, 물린 1층 6, 두 동 2, 꺾인 몸통 1, 마당 1). 열세 채 가운데 중정은 0채다.', 'S3', 'ranges.json operations.cases, absent', '추정'),
  c('C9', '정북 일조 사선은 높이 10 m 이하 부분은 경계에서 1.5 m, 넘는 부분은 높이의 1/2 을 떼는 것으로 #158 이 2차자료로 적었다.', 'S3', 'ranges.json rules.sunlight', '2차자료'),
  c('C10', `#153 의 방식((다) 꼬기 + 치수)으로 만든 ${R.old.n}안의 연면적은 ${R.old.gfa[0]}~${R.old.gfa[4]} m²(가운데 ${R.old.gfa[2]})이고, v1 고친 판은 ${R.b.gfa[0]}~${R.b.gfa[4]} m²(가운데 ${R.b.gfa[2]})이다.`, 'S6', 'results.json groups.old·b.gfa', '원문확인'),
  c('C11', `v1 고친 판의 연면적은 목표와의 차이가 가운데 절반에서 ${pct(R.b.gfaErr[1])}~${pct(R.b.gfaErr[3])}% 이다. 층수는 흔함 ${R.b.floorsBand['흔함'] || 0}, 관측 안 ${R.b.floorsBand['관측 안'] || 0}, 드묾 ${R.b.floorsBand['드묾'] || 0}안이다.`, 'S6', 'results.json groups.b.gfaErr, floorsBand', '원문확인'),
  c('C12', `폭 5.5 m 아래인 층 조각의 비율은 #153 ${pct(R.old.thinRatio)}%(${R.old.thin}/${R.old.pieces}), v1 첫 판 ${pct(R.a.thinRatio)}%, b1 ${pct(R.b1.thinRatio)}%, 고친 판 ${pct(R.b.thinRatio)}%(${R.b.thin}/${R.b.pieces})이다. 얇은 조각이 하나라도 있는 안은 ${R.old.withThin}·${R.a.withThin}·${R.b1.withThin}·${R.b.withThin}안이다.`, 'S6', 'results.json groups.*.thin', '원문확인'),
  c('C13', `안을 ${R.b.n}개 얻는 데 든 시도는 #153 ${R.old.tries}번(대지 밖 ${R.old.rejected['대지 밖']}, 떠 있음 ${R.old.rejected['떠 있는 덩어리']}), v1 첫 판 ${R.a.tries}번(대지 밖 ${R.a.rejected['대지 밖']}, 꼬인 윤곽 ${R.a.rejected['꼬인 윤곽']}, ${R.a.n}안에서 멈춤), 고친 판 ${R.b.tries}번(걸러짐 0)이다.`, 'S6', 'results.json groups.*.tries, rejected', '원문확인'),
  c('C14', `#153 의 대지는 36 × 30 m 이고 칸은 3 × 3 × 3.6 m 다.`, 'S4', 'axes.mjs CELL, FLOOR, SITE', '원문확인'),
  c('C15', `#153 의 축 두 벌로 같은 방법(0.5 m 래스터)으로 재면, 채운 칸은 카드의 축에서 #153 ${R.old.filledA}, v1 첫 판 ${R.a.filledA}, b1 ${R.b1.filledA}, 고친 판 ${R.b.filledA}칸이고, 둘째 축에서 ${R.old.filledB}, ${R.a.filledB}, ${R.b1.filledB}, ${R.b.filledB}칸이다.`, 'S6', 'results.json groups.*.A·B', '원문확인'),
  c('C16', `고친 판의 주된 생각은 ${ideaCount('b')}안이고(골격 ${R.b.skeletons}가지), 첫 판은 ${ideaCount('a')}안이다.`, 'S6', 'results.json groups.*.ideas, skeletons', '원문확인'),
  c('C17', `이 카드가 표본 24안씩을 눈으로 보고 센 말이 안 되는 안은 #153 ${bad('old')}, v1 첫 판 ${bad('a')}, b1 ${bad('b1')}, 고친 판 ${bad('b')}안이다. 센 사람은 에이전트 하나이고 기준은 첫 판을 보며 적었다.`, 'S7', 'nonsense.json counts', '추정'),
  c('C18', 'b1 에서 말이 안 되어 보인 것의 대부분은 필로티 자리를 몸통 폭 끝까지 넓힐 때 남은 0.6 m 벽 띠, 일조 사선으로 얇아진 위층, 두 칸 폭 기단 위의 한 칸 폭 탑이었다.', 'S7', 'nonsense.json counts.b1 의 N1·N2', '추정'),
  c('C19', '고친 판에 남은 띠 셋(10·18·20번)은 남동 모서리를 자른 사선 면이 남서쪽에서 거의 옆으로 보여 생긴 것이다.', 'S7', 'nonsense.json caveat', '추정'),
  c('C20', '카드는 골격 먼저·치수 나중의 두 단계가 추천일 뿐 책임자가 확정하지 않았으니 화면으로 보여 주라고 했다.', 'S1', '주의 둘째 줄', '원문확인'),
  c('C21', 'D-253 은 함께 쓸 수 있다(판정)와 함께 쓰면 좋다(뽑는 빈도와 사람의 판단)를 따로 다루기로 했다.', 'S2', 'ADR-0075 결정 4', '원문확인'),
  c('C22', '주된 생각 × 돕는 액션의 뽑는 무게(함께 쓰면 좋다)는 이 카드 작성자의 어림이고 실제 건물에서 센 값이 아니다. 0 인 짝은 없고 가장 낮은 값은 0.02~0.05 다.', 'S6', 'gen.mjs AFF', '추정'),
  c('C23', '기둥 간격 4.5~8.4 m, 옆 경계 0.5 m, 대지 깊이 ÷ 폭 1.0~2.2, 두 동 사이 3~5 m, 계단 코어 약 14 m² 는 작성자의 어림이다.', 'S6', 'gen.mjs SPAN, MARGIN, skeleton, build', '추정'),
];
const grades = claims.reduce((t, x) => ((t[x.grade] = (t[x.grade] || 0) + 1), t), {});
const tally = `원문확인 ${grades['원문확인'] || 0} / 2차자료 ${grades['2차자료'] || 0} / 추정 ${grades['추정'] || 0}`;

const cmpTable = { caption: `표 2. 같은 수로 견준 결과. 얇은 조각은 층마다 안에 그린 가장 큰 원의 지름 < 5.5 m, 칸은 #153 의 축 두 벌(25칸씩), 말이 안 되는 안은 표본 24안을 눈으로 센 것 [C12, C13, C15, C17]`, head: ['무리', '안(시도)', '얇은 조각', '얇은 층이 있는 안', '카드 축 칸', '둘째 축 칸', '말이 안 됨(24 중)'],
  rows: [['#153 (다) 꼬기 + 치수', 'old'], ['v1 첫 판(a)', 'a'], ['v1 고친 판 첫 모습(b1)', 'b1'], ['v1 고친 판(b)', 'b']].map(([n, k]) => [n, `${R[k].n} (${R[k].tries})`, `${pct(R[k].thinRatio)}%`, String(R[k].withThin), String(R[k].filledA), String(R[k].filledB), String(bad(k))]) };
const verTable = { caption: '표 3. 판마다 뽑는 법. 고친 판의 고침 넷은 카드의 기준에서 그림을 보기 전에 정했고, 셋은 b1 을 그린 뒤 더했다 [C4, C7, C8, C18, C22]', head: ['', '첫 판 a', 'b1', '고친 판 b'],
  rows: [
    ['치수(대지·용적률·건폐율·깊이·층 높이)', '#158 관측 구간 안에서 고르게', '흔함 0.6 · 관측 0.3 · 드묾 0.1', '같음'],
    ['주된 생각', '일곱을 고르게', '#158 채 수 + 1, 대지에 안 맞으면 × 0.1', '같음'],
    ['돕는 액션', '아무것 둘~셋을 고르게', '어울리는 짝 무게로 하나~셋', '같음'],
    ['크기와 자리', '이어진 값, 아무 자리', '기둥 줄까지, 어긋남은 1.5 m 이상, 위층은 기단과 두 선을 맞춤', '같음'],
    ['필로티가 몸통 폭에 가까울 때', '0.6 m 벽 띠가 남음', '같음', '한 변 전체를 연다'],
    ['일조 사선으로 얇아진 위층', '둔다', '둔다', '두지 않는다(덜 올림)'],
    ['두 칸 폭 기단 위 탑', '아무 크기', '한 칸 폭', '폭 전체, 앞만 물림'],
  ] };

const data = {
  id: 'R-2026-12-29-outline-mass-v1',
  title: '매스 여러 안 만들기 v1: 복셀 대신 윤곽선 덩어리로, 그럴듯한 범위에서 까닭 있는 액션으로',
  date: '2026-12-29', dept: 'research', issue: 159,
  summary: [
    `생성기를 칸(복셀)에서 층마다 닫힌 윤곽선 + 층 높이로 바꿨다. 아래·위 윤곽이 다르면 면이 기울어 일조 사선이 그대로 나오고, 기둥 줄을 기울이면 꺾인 몸통이 나온다.`,
    `목표 연면적을 먼저 정하고 #158 구간에서 뽑으니 연면적이 실제 근생 크기에 모였고, 얇은 층 조각이 ${pct(R.old.thinRatio)}% → ${pct(R.b.thinRatio)}%, 표본 24안에서 말이 안 되는 안이 ${bad('old')} → ${bad('b')}(에이전트가 셈)으로 줄었다.`,
    `대가로 다양함이 줄었다: #153 의 카드 축에서 ${R.old.filledA} → ${R.b.filledA}칸(둘째 축은 ${R.old.filledB} → ${R.b.filledB}). 드문 생각(마당·두 동·꺾임)은 ${R.b.ideas.yard + R.b.ideas.twin + R.b.ideas.bent}/${R.b.n}안뿐이다.`,
    `가중치와 선 맞추기만 넣은 판(b1)은 말이 안 되는 안이 ${bad('b1')}으로 첫 판(${bad('a')})과 같았다. 줄어든 것은 조작이 남긴 띠와 얇은 위층을 고친 뒤다.`,
    `주장 ${claims.length}개: ${tally}. 이름 가린 견주기와 골격 → 치수 펼친 화면(variants/)을 함께 올린다.`,
  ],
  abstract: `책임자는 #153 의 매스 안을 보고 복셀을 버리자고 했고, 테트리스처럼 대충 쌓은 모양은 안 된다고 했다 [C1]. 이 카드는 같은 생각, 곧 액션 기록을 펼쳐 여러 안을 만든다는 생각을 지키면서 생성기를 다시 만든다. 매스는 층마다 닫힌 윤곽선 둘(바닥과 천장 높이)과 층 높이로 적고, 치수는 기둥 줄에 건다 [C2, C3]. 안마다 주된 생각 하나를 먼저 고르고 그것을 돕는 액션을 하나~셋 붙이며, 줄마다 까닭을 적는다 [C4, C5]. 치수는 선행 카드 #158 이 근린생활시설 열세 채에서 얻은 구간에서 뽑는다 [C6, C7]. 같은 수(${R.b.n}안)로 #153 의 방식과 견주니, v1 은 연면적이 실제 근생 크기에 모이고 얇은 층과 말이 안 되는 안이 줄었지만, #153 이 미리 정한 축에서 채운 칸도 ${R.old.filledA}에서 ${R.b.filledA}로 줄었다 [C12, C15, C17]. 첫 판에서 고친 판으로 가는 동안 눈으로 센 수가 어떻게 바뀌었는지와, 무엇을 고쳐서 줄었는지를 함께 싣는다.`,
  questions: [
    '같은 액션 기록을 윤곽선 + 층 높이 덩어리로 펼치면 사선과 꺾임까지 자연스럽게 나오나.',
    '목표 연면적과 실제 건물의 구간에서 뽑으면 말이 되는 안이 얼마나 느나. 다양함은 얼마나 줄어드나.',
    '액션에 까닭(진입, 주차, 마당, 채광 등)을 붙이면 안을 읽고 고르기 쉬워지나.',
  ],
  sections: [
    { title: '생성기 v1 의 꼴: 윤곽선 둘, 기둥 줄, 까닭 있는 기록', body: [
      `v1 의 매스는 **층 조각**의 모음이다. 층 조각은 바닥 높이의 윤곽(아래 윤곽)과 천장 높이의 윤곽(위 윤곽), 그리고 층 높이로 적는다. 두 윤곽의 꼭짓점 수가 같으면 그 사이의 옆면은 두 윤곽을 잇는 판이 되고, 둘이 다르면 면이 기운다 [C2]. 윤곽의 꼭짓점은 **기둥 줄**, 곧 기둥 중심선이 지나는 자리에 걸린다 [C3]. 칸이 없으므로 치수가 3 m 로 끊기지 않는다 [C14].`,
      `기록은 위에서부터 읽는 줄의 목록이다 [C5]. 대지가 첫 줄, 목표 연면적(대지 × 용적률)이 둘째 줄이다. 셋째 줄이 **주된 생각**, 곧 이 안이 무엇을 하려는지를 정하는 몸통이다: 사선 몸통, 필로티 위 몸통, 기단 위 물러난 위층, 물린 1층, 두 동과 코어, 꺾인 몸통, 마당 둘레 가운데 하나 [C8]. 그 뒤로 **돕는 액션**이 하나~셋 붙는다: 사선 자르기, 층마다 물러나기, 들어올리기, 1층 앞 물러나기, 모서리 자르기, 테라스. 줄마다 까닭을 적는다. 층수는 뽑지 않고 목표 연면적에 가장 가까운 것을 고른다.`,
      { figure: 'F1' },
      { table: recTable },
      `거르는 것은 #153 과 같이 셋뿐이다: 떠 있는 덩어리, 대지 밖, 부피 0 [C13]. 윤곽이 꼬인 것은 생성기의 잘못으로 따로 셌다. 첫 판은 ${R.a.rejected['꼬인 윤곽']}번 꼬였고 고친 판은 0번이다.`,
    ] },
    { title: '질문 1: 사선과 꺾임은 윤곽 둘에서 저절로 나온다', body: [
      `사선은 따로 만들 필요가 없다. 일조 사선은 높이 10 m 를 넘는 부분을 정북 경계에서 높이의 절반만큼 떼는 규칙이다 [C9]. 층 조각마다 아래 윤곽은 바닥 높이의 규칙으로, 위 윤곽은 천장 높이의 규칙으로 자르면 북쪽 면이 그대로 기운다 [F2]. 같은 규칙을 위 윤곽으로만 자르면 층마다 곧게 물러난 계단이 된다. 우리 말로 바꾸면, 사선 자르기와 층마다 물러나기는 같은 까닭(일조)의 두 풀이이고 기록에서 한 낱말만 다르다.`,
      { figure: 'F2' },
      `꺾임은 기둥 줄을 기울이는 것으로 나온다. 몸통의 남쪽 변을 꺾은선으로 두고 북쪽으로 깊이만큼 민 띠를 만들면, 꺾인 자리는 두 기둥 줄이 만나는 마이터가 된다 [F2]. D-234 가 구조 선은 직선이 아니어도 된다고 했으므로 이 기운 줄도 치수를 거는 선이다 [C3]. 모서리 자르기는 기둥 점에서 기둥 점으로 사선을 긋는다. 남은 문제는 보는 방향이다. 남서쪽에서 보는 그림에서는 남동 사선 면이 거의 옆으로 보여 얇은 띠처럼 읽혔다 [C19].`,
    ] },
    { title: '질문 2: 그럴듯한 범위는 말이 안 되는 안을 줄이고, 다양함도 줄인다', body: [
      `목표 연면적을 먼저 정하니 크기가 실제 근생 근처에 모였다 [F3]. #153 의 방식은 대지 36 × 30 m 에서 연면적이 ${R.old.gfa[0]}~${R.old.gfa[4]} m² 로 서른 배 넘게 흔들렸고, v1 고친 판은 ${R.b.gfa[0]}~${R.b.gfa[4]} m² 이며 가운데 절반이 #158 의 흔한 구간과 겹친다 [C6, C10]. 목표와의 차이는 가운데 절반이 ${pct(R.b.gfaErr[1])}~${pct(R.b.gfaErr[3])}% 다 [C11]. 아래쪽 끝의 아주 작은 안은 일조 사선이 위층을 거의 다 먹은 좁은 대지에서 나왔다.`,
      { figure: 'F3' },
      `같은 수로 나란히 놓으면 차이가 눈에 보인다 [F4]. #153 쪽은 한 칸(3 m) 폭의 판과 기둥이 자주 나오고, v1 쪽은 대지 안에 몸통 하나와 그것을 돕는 조작이 붙는다. 폭 5.5 m 아래인 층 조각은 #153 ${pct(R.old.thinRatio)}%, v1 고친 판 ${pct(R.b.thinRatio)}% 다 [C12]. 문턱 5.5 m 는 #158 표본에서 가장 좁은 몸통의 폭이다.`,
      { figure: 'F4' },
      { table: cmpTable },
      `말이 안 되는 안은 이 카드가 표본 24안씩을 눈으로 보고 셌다 [C17]. 기준은 넷이다: 판·기둥처럼 얇음, 쓸 데 없는 띠나 혹, 주와 종 없이 흩어진 덩어리, 주된 생각이 모양에 드러나지 않음. #153 은 ${bad('old')}, v1 첫 판 ${bad('a')}, 고친 판 ${bad('b')}이다. 이것은 책임자의 셈이 아니다. 같은 사람이 기준을 정하고 고치고 셌으므로 고친 판 쪽으로 기울었을 수 있다. 책임자가 이름 가린 화면에서 짚은 수가 이 카드의 확인 방법이다.`,
      `대가는 다양함이다 [F5]. #153 이 돌리기 전에 정해 둔 축으로 재면, 카드의 축(흩어짐 × 비어 있음)에서 고친 판은 ${R.b.filledA}칸으로 #153 의 ${R.old.filledA}칸보다 좁다. 둘째 축(솟음 × 땅 덮음)은 ${R.b.filledB} 대 ${R.old.filledB}칸으로 비슷하다 [C15]. 카드의 축이 줄어든 것은 흩어지고 빈 모양, 곧 책임자가 테트리스라고 한 쪽이 사라졌기 때문이다. 우리 말로 바꾸면, 줄어든 칸의 상당 부분은 줄어야 할 칸이었다. 다만 드문 생각도 함께 줄었다. 마당 둘레·두 동·꺾인 몸통은 고친 판 ${R.b.n}안 가운데 ${R.b.ideas.yard + R.b.ideas.twin + R.b.ideas.bent}안이고, 꺾인 몸통은 0안이다 [C16]. #158 표본에 그런 건물이 거의 없어 무게가 낮고, 좁은 대지에서는 한 번 더 낮췄기 때문이다 [C8].`,
      { figure: 'F5' },
    ] },
    { title: '고치기 전과 뒤: 무엇이 말이 안 되는 안을 줄였나', body: [
      `카드는 말이 안 되는 안이 많으면 거르지 말고 뽑는 법을 고치라고 했다 [C4]. 이 카드는 세 판을 만들었다 [표 3]. 첫 판(a)은 #158 구간 안에서 고르게 뽑고, 생각과 액션을 고르게 고르고, 크기를 이어진 값으로 둔다. b1 은 카드의 기준을 그림을 보기 전에 넣은 판이다: #158 의 무게, 어울리는 짝을 더 자주, 기둥 줄까지 맞추기, 위층과 기단의 두 선 맞추기 [C7, C21, C22]. 고친 판(b)은 b1 을 그려 보고 셋을 더 고쳤다.`,
      { table: verTable },
      `뜻밖에도 b1 은 말이 안 되는 안이 ${bad('b1')}으로 첫 판(${bad('a')})과 같았다 [C17]. 눈에 걸린 것은 대부분 조작이 남긴 찌꺼기였다: 필로티 자리를 몸통 폭 끝까지 넓힐 때 남은 0.6 m 벽 띠, 일조 사선이 깎아 얇아진 위층, 두 칸 폭 기단 위의 한 칸 폭 바늘 탑 [C18, F6]. 셋을 고치자 ${bad('b')}으로 줄었고, 얇은 조각의 비율도 ${pct(R.b1.thinRatio)}% 에서 ${pct(R.b.thinRatio)}% 로 줄었다 [C12]. 우리 말로 바꾸면, 범위와 짝의 무게는 안을 실제 건물 근처로 옮기고, 말이 되게 하는 것은 액션이 끝을 어떻게 남기는지다.`,
      { figure: 'F6' },
    ] },
    { title: '질문 3: 까닭이 있으면 안을 묶어 읽을 수 있다', body: [
      `까닭은 안을 고르는 손잡이가 된다. 기록의 셋째 줄(주된 생각)과 돕는 액션의 까닭을 묶으면 골격이 된다. 고친 판은 ${R.b.n}안이 골격 ${R.b.skeletons}가지로 묶인다 [C16]. 펼친 화면은 골격을 주된 생각별로 먼저 보이고, 하나를 누르면 같은 대지와 목표 연면적에서 치수만 바꾼 다섯 안을 기록과 함께 펼친다 [F7]. 칸마다 1등 하나를 고르지 않았다. 골격 먼저·치수 나중은 추천일 뿐이어서 화면으로 보인다 [C20].`,
      { figure: 'F7' },
      `기록을 읽으면 왜 그 모양인지가 한 줄씩 설명된다 [표 1]. 예를 들어 위층의 북쪽 면이 기운 것은 "사선 자르기 — 까닭: 일조 사선"이고, 1층 남서쪽이 빈 것은 "들어올리기 — 5대, 까닭: 주차"다. 다만 이것이 고르기를 쉽게 하는지는 책임자가 화면을 써 봐야 안다. 까닭의 낱말은 #158 의 조작 × 까닭 표에서 왔고, 무게는 어림이다 [C8, C22].`,
    ] },
  ],
  conclusion: [
    `윤곽선 둘과 층 높이면 사선과 꺾임이 따로 액션을 만들지 않아도 나온다 [C2, F2]. 그래서 우리에게는: D-250 의 꼴(층 조각 = 아래 윤곽 + 위 윤곽 + 높이)을 그대로 쓰면 되고, 일조 사선처럼 높이에 따라 바뀌는 규칙은 "윤곽을 어느 높이에서 자르나"로 적힌다.`,
    `그럴듯한 범위에서 뽑으면 크기는 실제 건물 근처로 오지만, 말이 되게 하는 것은 범위가 아니라 액션이 남기는 끝이었다 [C17, C18]. 그래서 우리에게는: 액션마다 "남기는 것의 최소 폭"(이번에는 5.5 m)을 기본값으로 두고, 모자라면 한 변 전체로 넓히거나 덜 올리는 풀이를 붙이는 것이 거르기보다 낫다. 이것은 막음이 아니라 풀이다(D-238).`,
    `다양함은 #153 의 축에서 ${R.old.filledA} → ${R.b.filledA}칸으로 줄었고, 드문 생각이 거의 나오지 않았다 [C15, C16]. 그래서 우리에게는: 드문 생각의 무게를 표본 수에만 맡기면 #158 의 표본(열셋)에 갇힌다. 화면에서 "생각별로 더 보기"를 두거나 드문 생각의 바닥 무게를 정하는 것은 책임자가 정할 일이다(결정 요청 #159-가).`,
    `남은 일: 책임자가 이름 가린 화면에서 짚는 수, 두 방향(남서·남동)에서 보기, 코어와 계단의 자리, 테라스와 처마 같은 얇은 덧붙이기, 여러 사람이 센 말이 안 되는 안.`,
  ],
  method: `Node ESM 스크립트로 계산했다. ranges.mjs(#158 값 옮김), geom.mjs(다각형 자르기·모서리 자르기·홈·꺾인 띠), gen.mjs(골격·치수·만들기, 판 a·b1·b), measure.mjs(0.5 m 래스터로 재기: #153 축 두 벌, 얇은 조각, 떠 있음), run.mjs(무리 넷, results.json), sheet.mjs(눈으로 세기용 한 장 그림, PNG 는 커밋하지 않음), draw.mjs(남서쪽 위 등각 축측), text.mjs(이 보고서), variants/make.mjs(펼친 화면). v1 은 골격 50 × 치수 5 = 250안, #153 은 (다) 꼬기 + 치수 250안(#153 의 gen.mjs 를 그대로 불렀다). 얇은 조각은 층마다 4-이웃 조각을 나누고 3-4 챔퍼 거리로 안에 그린 가장 큰 원의 지름을 어림했다(±0.5 m). 말이 안 되는 안은 nonsense.json 의 기준 넷으로 표본 24안씩을 에이전트가 보고 셌다.`,
  limitations: [
    '말이 안 되는 안의 수는 에이전트 하나가 센 것이다. 기준은 첫 판을 보며 적었고, 고친 사람과 센 사람이 같다. 책임자의 셈이 아니다.',
    '#153 의 축 두 벌은 칸 매스에 맞춰 정한 것이다. v1 에 맞는 축(주된 생각, 높이, 덮은 비율 등)으로 재면 다르게 나올 수 있다.',
    '견주기 화면은 그림체를 맞췄지만 대지 크기가 달라(36 × 30 m 대 근생 대지) 이름을 완전히 가리지 못한다.',
    '드문 생각(마당·두 동·꺾임)이 고친 판에 거의 없다. 꺾인 몸통은 0안이다.',
    '코어와 계단은 두 동의 연결 말고는 그리지 않았다. 처마와 테라스 난간 같은 얇은 덧붙이기는 없다.',
    '도로는 늘 남쪽, 정북 경계는 늘 북쪽이다. 용도지역(일조 사선이 걸리는지)은 가리지 않았다.',
    '남서쪽에서만 보아 남동 사선 면과 북쪽 사선 면이 잘 보이지 않는다.',
    '#158 은 아직 평가 전(st:review)이다. 구간이 바뀌면 다시 돌린다.',
  ],
  next: [
    '드문 생각을 화면에서 따로 불러오는 법과 바닥 무게(#159-가).',
    '액션마다 남기는 것의 최소 폭을 기본값으로 두고 풀이를 붙이기(#159-나), 그리고 #162 의 건물다움 견주기와 묶기.',
  ],
  sources, claims, figures: F,
};
writeFileSync(here + 'data.json', JSON.stringify(data, null, 1));
console.log('claims', claims.length, tally, 'figures', F.length);
