// #172 보고서 data.json, records.json, side.html 을 만든다.
// node gen.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { ALL, BUILDINGS, DEF, build, r1, sunLimit } from './remake.mjs';
import { tidy, PICKS, TH, REASON_FLOORS, RE } from './tidy.mjs';
import { facesOfFloors, siteFace, frame } from '../2026-12-29-buildingness-sources/draw.mjs';

const here = new URL('.', import.meta.url).pathname;
const S158 = JSON.parse(readFileSync(here + '../2026-12-29-neighborhood-dims-reasons/data.json', 'utf8'));
const C158 = Object.fromEntries(S158.claims.map((c) => [c.id, c]));
const r2 = (v) => Math.round(v * 100) / 100;
const pct = (a, b) => Math.round((100 * a) / b);
const C = ALL();
const byId = Object.fromEntries(C.map((c) => [c.id, c]));
const poly = (r) => [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
const toFloors = (st) => st.map((s) => ({ z0: s.z0, z1: s.z1, parts: s.parts.map((p) => ({ bot: poly(p.bot), top: poly(p.top), tag: p.tag })) }));

// ---- 축측 칸 ----
function axPanel(title, floors, site, [W, D, H]) {
  const fr = frame(W, D, H), sh = (pts) => pts.map(([u, v]) => [r2(u - fr.u0), r2(v - fr.v0)]);
  const shapes = [{ kind: 'polygon', points: sh(siteFace(site.W, site.D)), role: 'grid' }];
  for (const f of facesOfFloors(floors)) shapes.push({ kind: 'polygon', points: sh(f.pts), role: f.tag === 'x' ? 'zone' : 'mass' });
  return { title, width: r2(fr.u1 - fr.u0), height: r2(fr.v1 - fr.v0), shapes };
}

// ---- 기록 줄을 글로 ----
const lineText = (l) => [l.act, l.자리, l.맞춘선 ? `맞춘 선 ${l.맞춘선}` : '', l.받침 ? `받침 ${l.받침}` : '', l.크기, l.꼴 && l.act === '사선 자르기' ? `꼴 ${l.꼴}` : '', `까닭 ${l.why}`].filter(Boolean).join(' · ');
const shortLine = (l) => {
  if (l.act === '땅') return `땅 ${l.크기.split(' (')[0]}${l.g === '추정' ? '(꼴 추정)' : ''}`;
  if (l.act === '놓기(몸통)') return `놓기 ${l.크기.split(' (')[0]}`;
  if (l.act === '층 쌓기') return `층 ${l.크기}`;
  if (l.act === '사선 자르기') return l.drawn === false ? '사선 자르기 뺌' : `사선 자르기(${l.꼴})`;
  if (l.act === '들어올리기' && l.op?.kind === 'park') return l.drawn === false ? `주차 ${l.크기}(앞마당)` : `들어올리기 ${l.크기}`;
  return `${l.act} ${l.자리 || ''}${l.drawn === false ? '(그림 밖)' : ''}`.trim();
};

// ---- records.json: 엔진이 읽을 수 있게 기록 줄을 그대로 ----
const records = C.map((c) => ({ id: c.id, name: c.rec.b.name, src: c.rec.b.src, sun: c.rec.sun, lines: c.rec.lines.map(({ op, m, ...l }) => l), parking: c.rec.parkNote }));
writeFileSync(here + 'records.json', JSON.stringify({ id: 'records-2026-12-31-ordinary-13', issue: 172, note: '근생 13채의 매스 기록. 값과 등급은 #158 buildings.mjs, 줄마다 src·g. drawn=false 는 매스 그림에 안 나오는 줄, gap 은 적지 못한 까닭', records }, null, 1) + '\n');

// ---- 출처 ----
const sources = [
  ...BUILDINGS.map((b) => { const s = S158.sources.find((x) => x.id === b.src); return { id: b.src, title: `${b.id} 사진·도면: ${s.title}`, url: s.url, kind: s.kind }; }),
  { id: 'S14', title: '저장소: #158 근린생활시설의 치수와 까닭(research/reports/2026-12-29-neighborhood-dims-reasons/ buildings.mjs, data.json, ranges.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-29-neighborhood-dims-reasons', kind: '도면' },
  { id: 'S15', title: '저장소: #162 건물다움(research/reports/2026-12-29-buildingness-sources/ blind/make.mjs, exp.mjs, gen.mjs)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-29-buildingness-sources', kind: '도면' },
  { id: 'S16', title: '저장소: 회의록 2026-12-29 저녁 회의(meetings/2026-12-29-evening.md)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-29-evening.md', kind: '도면' },
  { id: 'S17', title: '저장소: 회의록 2026-12-30 저녁 회의와 근생 열 채(meetings/2026-12-30-evening.md, meetings/2026-12-30-mass10/gen.mjs)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-30-evening.md', kind: '도면' },
  { id: 'S18', title: '저장소: ADR-0077 매스는 받치는 것과 맞춘 선을 적고, 보통 건물부터 만든다(docs/adr/ADR-0077-mass-tidy-ordinary-first.md)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0077-mass-tidy-ordinary-first.md', kind: '도면' },
  { id: 'S19', title: '저장소 브랜치(평가 전): #171 매스 조작 사전 v1(claude/research-171-mass-operation-dictionary, research/reports/2026-12-31-mass-operation-dictionary/)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-171-mass-operation-dictionary/research/reports/2026-12-31-mass-operation-dictionary', kind: '해설' },
  { id: 'S20', title: '네플라 법령 위키: 건축법 시행령 제86조(#158 의 S16, 2차 자료)', url: 'https://www.nepla.ai/wiki/국토와-건설-부동산/건설-건축-주거환경/-유권해석-건축법-시행령-제86조-일조-등의-확보를-위한-건축물의-높이-제한-1509xv20nol4', kind: '해설' },
  { id: 'S21', title: '이 보고서의 셈: remake.mjs(기록 → 매스, 견주기), tidy.mjs(선 맞춤·주종 규칙), records.json, side.html(사진 링크와 나란히 보는 화면), remake.test.mjs', kind: '도면' },
  { id: 'S22', title: '작성자의 가정과 기억(땅 꼴, 층 높이, 이격, 주차 1대 크기, 규칙의 문턱 값)', kind: '해설' },
];

// ---- 주장표 ----
const claims = [];
const cl = (claim, source, locator, grade, quote = '') => { const id = 'C' + (claims.length + 1); claims.push({ id, claim, source, locator, quote, grade, verifier: grade === '원문확인' ? (source.startsWith('S1') && Number(source.slice(1)) <= 13 ? '#158 (2026-12-29 WebFetch)' : 'research 에이전트(저장소 파일)') : '' }); return id; };
const Q = {};
Q.owner1 = cl('책임자는 12-29 회의에서 여러 안을 펼치기 전에 보편적이고 합리적인 매스부터 만들 수 있어야 한다고 했다.', 'S16', '논의 2', '원문확인', '일단은 보편적이고 합리적인 매스부터 만들 수 있어야');
Q.owner2 = cl('책임자는 네모난 땅에 까닭 없이 삐죽빼죽한 매스를 내면 납득하기 어렵고, 어긋내려면 이유가 있어야 한다고 했다.', 'S16', '논의 1', '원문확인', '어긋낼 거면 어느정도 이유가 있어야 그게 납득이 되지');
Q.owner3 = cl('책임자는 #162 의 24안 가운데 4·6·12·14·16·22·23 을 고르지 않았고, 난데없이 꽂힌 피자박스 같은 것이 정돈되지 않은 느낌이라고 했다.', 'S16', '논의 1', '원문확인', '난데없이 꽂힌 피자박스 같은 게');
Q.adr = cl('ADR-0077 은 얹거나 붙이는 덩어리에 자리("무엇 위에 / 무엇에 붙여")와 받치는 것(아래·위·옆·기둥)을 꼭 적고(D-260), 맞춘 선을 적고 어긋내면 까닭을 적으며 까닭 없이 어긋난 안은 대안에 올리지 않는다(D-261)고 적었다.', 'S18', '결정 1·2', '원문확인');
Q.adr2 = cl('ADR-0077 은 매스 크기를 대지 → 용적률 → 건폐율 → 층수 차례로 정하고 일조 사선과 주차는 규칙으로 셈한다(D-262)고 적었고, 주와 종의 크기 비는 정하지 않은 것으로 남겼다.', 'S18', '결정 3, 정하지 않은 것', '원문확인');
Q.mass10 = cl('12-30 회의의 근생 열 채는 땅에 맞춘 네모에서 시작, 큰 조작 하나, 기우는 곳은 한 군데, 1층 주차 비움까지 같은 선에 맞추기를 원칙으로 했고, 책임자는 이번엔 다 그럴싸하다고 했다.', 'S17', '논의 1', '원문확인', '이번엔 다 그럴싸해');
Q.sunNew = cl('12-30 회의록은 북쪽 일조 기준이 2026-11-12 에 바뀌어 10 m 초과 17 m 이하는 5 m 고정이 되었고 17 m 초과 구간은 원문을 확인하지 못했다고 적었다.', 'S17', '논의 1', '원문확인');
Q.sun = cl('정북 일조 사선(개정 전): 전용·일반주거지역에서 정북 인접 경계로부터 높이 10 m 이하 부분은 1.5 m 이상, 10 m 넘는 부분은 그 높이의 1/2 이상 띄운다.', 'S20', '#158 C24', '2차자료');
// 13채의 값: #158 주장을 그대로 옮긴다(등급도 그대로)
const bClaim = {};
for (const b of BUILDINGS) {
  const k = 'C' + b.id.slice(1), c = C158[k];
  bClaim[b.id] = cl(`${c.claim}${b.id === 'B1' ? ' (#158 은 연면적과 본문으로 지상 4층·지하 1층으로 읽었다, 층수는 추정)' : ''}`, b.src, `${c.locator} (#158 ${k})`, c.grade);
}
// 13채의 조작: #158 주장
const mvClaim = {};
for (const [b, k] of [['B4', 'C14'], ['B5', 'C15'], ['B5b', 'C18'], ['B1', 'C19'], ['B2', 'C20'], ['B12', 'C21'], ['B11', 'C22'], ['B4b', 'C23'], ['B3', 'C33']]) { const c = C158[k]; mvClaim[b] = cl(c.claim, c.source === 'S14' ? 'S14' : c.source, `${c.locator} (#158 ${k})`, c.grade); }
Q.noMoves = cl('#158 은 열세 채 가운데 B6~B10, B13 여섯 채의 본문에서 매스 조작을 읽지 못했고, 도면 이미지는 열지 못했다.', 'S14', 'data.json C32, buildings.mjs 머리말', '원문확인');

// 셈 결과
const fillRows = C.map((c) => ({ id: c.id, fill: c.fill, g: c.rec.A.g }));
const fill0 = fillRows.filter((r) => r.g === '원문확인' && r.id !== 'B1');
Q.fill = cl(`#158 의 표 값으로 셈하면 지상 연면적 ÷ (건축면적 × 지상 층수)는 ${fill0.map((r) => `${r.id} ${pct(r.fill, 1)}%`).join(', ')}다. 1 인 것은 단층인 B13 하나다.`, 'S14', 'buildings.mjs 의 site·bldg·far·above(용적률이 없는 B6 은 연면적)', '원문확인');
const fillE = fillRows.filter((r) => r.g !== '원문확인' || r.id === 'B1');
Q.fillE = cl(`가정이 들어간 채의 같은 비는 ${fillE.map((r) => `${r.id} ${pct(r.fill, 1)}%`).join(', ')}다(B1 은 층수가 추정, B7·B8·B10 은 지하층 넓이를 건축면적과 같다고 둠).`, 'S21', 'remake.mjs aboveArea', '추정');
const off = C.filter((c) => !c.rec.sun).map((c) => c.id);
const offN = `${off.length}채`;
Q.sunFit = cl(`사선 자르기를 모두에 넣으면 ${off.join('·')} ${offN}의 지상 연면적이 기록보다 ${off.map((id) => `${pct(byId[id].rec.sunFit.on, byId[id].rec.A.v)}%`).join('·')} 로 작아지고, 빼면 ${off.map((id) => `${pct(byId[id].rec.sunFit.off, byId[id].rec.A.v)}%`).join('·')} 가 된다. 그래서 이 채들은 뺀 쪽을 그렸다.`, 'S21', 'remake.mjs compare', '추정');
const baseErr = C.map((c) => [c.id, pct(c.base.area, c.rec.A.v), pct(c.mv.area, c.rec.A.v)]);
Q.base = cl(`보통 매스 규칙(땅에 맞춘 네모 · 층 3.6 m · 사선 자르기 · 주차 들어올리기)만으로 그린 지상 연면적은 기록의 ${baseErr.map(([id, a]) => `${id} ${a}%`).join(', ')}다.`, 'S21', 'remake.mjs build(rec, false)', '추정');
const moved = C.filter((c) => c.rec.lines.some((l) => l.op && l.op.kind !== 'park'));
Q.moves = cl(`그 채의 조작 줄을 더하면 ${moved.map((c) => `${c.id} ${pct(c.base.area, c.rec.A.v)}% → ${pct(c.mv.area, c.rec.A.v)}%`).join(', ')}가 된다.`, 'S21', 'remake.mjs build(rec, true)', '추정');
const hs = C.filter((c) => c.b?.height ?? c.rec.b.height).map((c) => [c.id, c.rec.b.height, c.mv.H]);
Q.H = cl(`높이가 적힌 일곱 채에서 그린 높이 ÷ 기록 높이는 ${hs.map(([id, h, m]) => `${id} ${pct(m, h)}%`).join(', ')}다. 층 높이를 3.6 m(B11 은 원문 4 m)로 둔 탓이 크고, 기록 높이에 난간·계단실이 드는지는 출처에 없다.`, 'S21', 'remake.mjs, buildings.mjs height', '추정');
Q.gapSplit = cl('B4 의 나누기는 덩어리를 이웃 땅과 창에 맞춰 놓았다는 것인데, D-260 의 자리 칸("무엇 위에 / 무엇에 붙여")은 몸통에 거는 말이라 이웃 땅에 거는 자리를 적을 칸이 없고, #158 에 땅 꼴도 없다.', 'S21', 'remake.mjs EXTRA.B4', '추정');
Q.gapFace = cl('1층 열기(B1·B2·B12)와 열기(면)(B2)는 매스를 바꾸지 않는 면의 일이라 기록에는 적히지만 매스 그림에는 나오지 않는다.', 'S21', 'remake.mjs drawn=false', '추정');
Q.gapHang = cl('B12 의 매달린 2층은 D-260 의 받침 "위"로 적힌다. #162 에서는 받침이 "아래 덩어리"뿐이라 적지 못했던 줄이다.', 'S15', '#162 data.json 요약 4줄', '원문확인');
Q.gapSide = cl(`테라스(덧붙이기)를 적은 세 채(B1·B2·B12)는 어느 변에 두었는지 출처에 없어 남쪽 변에 ${DEF.terrace} m 로 두었다. 자리 칸이 비는 것은 언어가 아니라 자료의 빈칸이다.`, 'S22', 'remake.mjs EXTRA', '추정');
Q.zone = cl('#158 의 B2 본문은 앞 도로가 20 m 라 이웃 대지의 일조 제약이 없었다고 적었다. 이 보고서가 연면적으로 사선 자르기를 뺀 채 가운데 하나다.', 'S2', '본문 (#158 C20)', '원문확인');
// #162 여섯 안
const T = PICKS.map((n) => tidy(n));
Q.six = cl(`#162 의 이름 가린 화면에서 4·22 는 씨앗 3, 6·23 은 씨앗 1, 12·16 은 씨앗 2 의 같은 뽑기이고(앞의 것이 밖에서만, 뒤가 아무것도 없음, 12 는 아무것도 없음·16 은 밖에서만), 여섯 안 모두 좌표로 적는 말로 덧붙인 덩어리를 가졌다.`, 'S15', 'blind/make.mjs blindItems() 의 4·6·12·16·22·23 번', '원문확인');
const ex0 = T.flatMap((t) => t.measure.ex0);
Q.before = cl(`여섯 안의 덧붙인 덩어리 ${ex0.length}개는 네 변 가운데 몸통의 어느 선에도 맞지 않은 변이 ${Math.min(...ex0.map((e) => e.off))}~${Math.max(...ex0.map((e) => e.off))}개였고, 같은 층 몸통 넓이에 대한 비는 ${r2(Math.min(...ex0.map((e) => e.share)))}~${r2(Math.max(...ex0.map((e) => e.share)))}배였다. 몸통보다 큰 것이 ${ex0.filter((e) => e.share > 1).length}개다.`, 'S15', 'tidy.mjs split·offLines 로 셈', '원문확인');
Q.blank = cl(`그 ${ex0.length}개의 까닭 칸은 빈칸 ${ex0.filter((e) => e.why === '(빈칸)').length}, 주차 ${ex0.filter((e) => e.why === '주차').length}, 가로·진입 ${ex0.filter((e) => e.why === '가로·진입').length}, 채광·일사 ${ex0.filter((e) => e.why === '채광·일사').length}, 면적 더하기 ${ex0.filter((e) => e.why === '면적 더하기').length} 이고, 주차를 까닭으로 단 덩어리는 6층에 있었다.`, 'S15', 'rec 의 reason, at', '원문확인');
Q.rules = cl(`고침 규칙의 문턱(종 ≤ 몸통 × ${TH.share}, 내민 깊이 ≤ ${TH.cant} m, 얇은 조각 < ${TH.minW} m, 처마 ${TH.eave} m, 주차는 1층·가로·진입은 1~2층의 일)은 이 카드가 정한 시험값이다.`, 'S22', 'tidy.mjs TH, REASON_FLOORS', '추정');
const ga = T.map((t) => [t.no, Math.round(t.measure.gfaBefore), Math.round(t.measure.gfaAfter), t.measure.target]);
Q.after = cl(`고친 뒤 지상 연면적은 목표 대비 ${ga.map(([n, b, a, g]) => `${n}번 ${pct(b, g)}% → ${pct(a, g)}%`).join(', ')}다.`, 'S21', 'tidy.mjs measure', '추정');
Q.d171 = cl('평가 전인 #171 조작 사전은 정돈의 규칙 넷(선 맞춤, 어긋냄의 까닭, 주와 종, 큰 생각 하나)을 건축가 108채에 대어 어긴 예가 0·0·4·3채뿐이라고 세었고, 300 m² 근생에서 되는 조작으로 덧붙이기·내밀기·들어올리기·깎기·물러나기 등을 들었다.', 'S19', 'data.json 요약, ops.mjs 의 site 칸', '2차자료');
Q.photo = cl('이번 실행에서 출처 누리집은 열지 않았다(프록시가 막음). 사진 링크는 #158 이 2026-12-29 에 연 주소를 그대로 옮겼다.', 'S22', '실행 환경', '추정');

// ---- 도판 ----
const F = [];
// F1 보통 매스 규칙의 차례: B5
{
  const c = byId.B5, rec = c.rec;
  const stage = (lines, sun, above, storey) => build({ ...rec, lines, sun, b: { ...rec.b, above: above ?? rec.b.above }, storey: storey ?? rec.storey }, true);
  const L = rec.lines, park = L.filter((l) => l.op?.kind === 'park');
  const st = [
    ['땅', null],
    ['놓기(몸통)', stage([], false, 1, 0.3)],
    ['층 쌓기', stage([], false)],
    ['사선 자르기', stage([], true)],
    ['들어올리기', stage(park, true)],
    ['내밀기(처마)', c.mv],
  ];
  const H = c.mv.H + 1, dims = [rec.W, rec.D, H];
  F.push({ id: 'F1', view: 'axon', wide: true, flow: true,
    caption: `보통 매스 규칙의 차례를 B5 소슴당인(사진 S5)으로. (a) 땅 ${rec.W} × ${rec.D} m, 도로는 남쪽(앞 너비·깊이는 본문). (b) 땅에 맞춘 네모: 동·서 0.5 m, 북쪽 1.5 m 선에 맞추고 넓이는 건축면적. 북쪽 선에 붙이니 앞에 ${r1(c.rec.D - DEF.north - rec.bd)} m 마당이 저절로 남았다. (c) 층 높이 ${DEF.storey} m 로 ${rec.b.above}층. (d) 정북 일조 사선(개정 전 기준)을 비탈로. (e) 주차 ${rec.cars}대를 위해 1층 남서쪽을 들어올림. (f) 이 채의 줄: 맨 위층 남쪽에 처마 ${DEF.eave} m. 진한 칸은 그 단계에서 생긴 것이 아니라 그 채에만 있는 줄이 만든 덩어리다. 남서쪽 위에서 본 등각 축측 [${bClaim.B5}, ${mvClaim.B5}, ${mvClaim.B5b}, ${Q.sun}]`,
    panels: st.map(([t, m]) => (m ? axPanel(t, toFloors(m.storeys), m.site, dims) : axPanel(t, [], { W: rec.W, D: rec.D }, dims))) });
}
// F2~F4 13채(같은 축척, 세 장으로 나눔: 칸이 열 개를 넘으면 번호 글자가 모자란다)
{
  const W = Math.max(...C.map((c) => c.rec.W)), D = Math.max(...C.map((c) => c.rec.D)), H = Math.max(...C.map((c) => c.mv.H)) + 1;
  const groups = [['F2', C.slice(0, 5), '조작 기록이 있는 B1·B2·B4·B5 와 B3(스킵 플로어만 적힘)'], ['F3', C.slice(5, 9), 'B6~B9. 조작 기록이 없어 보통 매스 그대로'], ['F4', C.slice(9), 'B10~B13. B11·B12 는 조작 기록이 있고 B10·B13 은 없다']];
  for (const [id, cs, what] of groups) F.push({ id, view: 'axon', wide: true,
    caption: `열세 채를 지금 언어로 적고 펼친 매스 (${id === 'F2' ? 1 : id === 'F3' ? 2 : 3}/3): ${what}. 한 장 안의 칸은 같은 축척이고 장끼리는 칸 수가 달라 축척 막대(7 m)로 견준다. 남서쪽 위에서 본 등각 축측, 옅은 선은 땅(B5 밖에는 꼴을 몰라 깊이 ÷ 너비 = ${DEF.ratio} 로 둠). 칸 이름의 S 번호가 그 채의 사진·도면 출처다(부록 C, 또는 같은 폴더 side.html 의 그림 옆 링크). 진한 칸은 그 채에만 있는 조작 줄(물러나기, 1층 전체 들어올리기, 처마)이 만든 것이고 나머지는 보통 매스 규칙만으로 나온 것이다 [${Q.noMoves}, ${Q.base}, ${Q.moves}]`,
    panels: cs.map((c) => axPanel(`${c.id} ${c.rec.b.name.replace(' 근린생활시설', '')} · ${c.rec.b.src}`, toFloors(c.mv.storeys), c.mv.site, [W, D, H])) });
}
// F3 견주기 막대
{
  const sh = [], X0 = 4.2, sc = 0.08, rows = C.length;
  C.forEach((c, i) => {
    const y = r2((rows - i) * 1.6), a = pct(c.base.area, c.rec.A.v), m = pct(c.mv.area, c.rec.A.v), h = c.rec.b.height ? pct(c.mv.H, c.rec.b.height) : null;
    sh.push({ kind: 'text', at: [0.1, y], anchor: 'start', text: c.id });
    sh.push({ kind: 'polygon', points: [[X0, y - 0.55], [r2(X0 + a * sc), y - 0.55], [r2(X0 + a * sc), y + 0.55], [X0, y + 0.55]], role: 'ghost' });
    sh.push({ kind: 'polygon', points: [[X0, y - 0.35], [r2(X0 + m * sc), y - 0.35], [r2(X0 + m * sc), y + 0.35], [X0, y + 0.35]], role: a === m ? 'mass' : 'zone' });
    sh.push({ kind: 'text', at: [r2(X0 + Math.max(a, m) * sc + 0.3), y], anchor: 'start', text: a === m ? `${m}%` : `${a}→${m}%` });
    if (h) sh.push({ kind: 'dot', at: [r2(X0 + h * sc), y + 0.75], text: '' });
  });
  sh.push({ kind: 'polyline', points: [[X0 + 100 * sc, 0.4], [X0 + 100 * sc, r2(rows * 1.6 + 1.2)]], role: 'axis' });
  sh.push({ kind: 'text', at: [X0 + 100 * sc, r2(rows * 1.6 + 1.6)], text: '기록 = 100%' });
  sh.push({ kind: 'polyline', points: [[X0, 0.4], [X0, r2(rows * 1.6 + 1.2)]], role: 'note' });
  F.push({ id: 'F5', view: 'diagram', wide: true, caption: `채마다 그린 매스의 지상 연면적 ÷ 기록 지상 연면적. 옅은 막대는 보통 매스 규칙만, 진한 막대는 그 채의 조작 줄을 더한 것(줄이 없으면 둘이 같아 회색 하나). 세로 일점쇄선이 기록(100%), 점은 높이가 적힌 일곱 채의 그린 높이 ÷ 기록 높이. 한 점수로 묶지 않고 항목마다 따로 본다(표 2) [${Q.base}, ${Q.moves}, ${Q.H}, ${Q.fill}]`, width: 23, height: r2(rows * 1.6 + 2.2), shapes: sh });
}
// F4 기본 매스의 단면: B3 (사선 자르기를 넣은 채)
{
  const c = byId.B3, D = c.rec.D, y1 = D - DEF.north, y0 = y1 - c.rec.bd, sh = [];
  sh.push({ kind: 'polyline', points: [[-3, 0], [D + 2, 0]], role: 'cut', label: '' });
  sh.push({ kind: 'polyline', points: [[D, -0.5], [D, 22]], role: 'axis' });
  sh.push({ kind: 'text', at: [D + 0.3, 21], anchor: 'start', text: '정북 경계' });
  sh.push({ kind: 'polyline', points: [[D - 1.5, 0], [D - 1.5, 10], [D - 5, 10], [D - 11, 22]], role: 'accent' });
  sh.push({ kind: 'text', at: [D - 9.5, 19.5], anchor: 'end', text: '사선(10 m 위 h/2)' });
  c.mv.storeys.forEach((s) => { const p = s.parts.filter((q) => q.tag !== 'col'); const yy0 = Math.min(...p.map((q) => q.bot.y0)), yy1 = Math.max(...p.map((q) => q.top.y1)); sh.push({ kind: 'polygon', points: [[yy0, s.z0], [yy1, s.z0], [yy1, s.z1], [yy0, s.z1]], role: 'mass' }); });
  sh.push({ kind: 'polygon', points: [[0.3, 0], [5.3, 0], [5.3, 1.5], [0.3, 1.5]], role: 'zone', label: '주차' });
  sh.push({ kind: 'dim', points: [[y1, 0], [D, 0]], offset: -1.2, text: '1.5' });
  sh.push({ kind: 'dim', points: [[0, 0], [y0, 0]], offset: -1.2, text: `앞마당 ${r1(y0)}` });
  sh.push({ kind: 'text', at: [-2.5, 0.6], anchor: 'start', text: '도로' });
  // 평면 칸
  const p = [];
  p.push({ kind: 'polygon', points: [[0, 0], [c.rec.W, 0], [c.rec.W, D], [0, D]], role: 'grid' });
  p.push({ kind: 'polygon', points: poly({ x0: DEF.side, x1: c.rec.W - DEF.side, y0, y1 }), role: 'mass', label: '몸통' });
  p.push({ kind: 'polyline', points: [[DEF.side, 0], [DEF.side, D]], role: 'axis' });
  p.push({ kind: 'polyline', points: [[c.rec.W - DEF.side, 0], [c.rec.W - DEF.side, D]], role: 'axis' });
  p.push({ kind: 'polyline', points: [[0, y1], [c.rec.W, y1]], role: 'axis' });
  for (let i = 0; i < 4; i++) p.push({ kind: 'polygon', points: poly({ x0: 1 + i * 2.5, x1: 1 + i * 2.5 + 2.5, y0: 0.2, y1: 5.2 }), role: 'zone' });
  p.push({ kind: 'text', at: [c.rec.W / 2, -1.2], text: '도로(남)' });
  F.push({ id: 'F6', view: 'section', wide: true, caption: `네모난 땅의 기본 매스를 B3 압구정 근생(사진 S3)의 값으로. (a) 평면: 몸통은 동·서 이격선(0.5 m)과 북쪽 일조선(1.5 m) 세 선에 맞춘 네모이고, 넓이는 건축면적 ${c.rec.b.bldg} m². 북쪽에 붙이니 앞에 ${r1(y0)} m 마당이 남아 주차 ${c.rec.cars}대가 1층을 먹지 않는다. (b) 남북 단면: 층 높이 3.6 m 로 4층을 쌓으면 맨 위층이 10 m 를 넘어 사선(옛 기준) 안으로 물러난다. 이 셋(세 선에 맞춘 네모, 사선, 주차)이 어긋남 없이 나오는 기본이고, 기록 연면적의 ${pct(c.mv.area, c.rec.A.v)}% 가 된다 [${bClaim.B3}, ${Q.sun}, ${Q.base}]`,
    panels: [{ title: '평면', width: r2(c.rec.W + 1), height: r2(D + 2.5), shapes: p.map((s) => ({ ...s, points: s.points?.map(([x, y]) => [r2(x + 0.5), r2(y + 1.8)]), at: s.at ? [r2(s.at[0] + 0.5), r2(s.at[1] + 1.8)] : undefined })) },
      { title: '남북 단면', width: r2(D + 9), height: 26, shapes: sh.map((s) => ({ ...s, points: s.points?.map(([x, y]) => [r2(x + 3.5), r2(y + 3.5)]), at: s.at ? [r2(s.at[0] + 3.5), r2(s.at[1] + 3.5)] : undefined })) }] });
}
// F5 규칙을 한 안(12번)에 거는 차례(평면)
{
  const t = T.find((x) => x.no === 12), it = t.it, sh0 = [], P = (pts, role, label) => ({ kind: 'polygon', points: pts.map(([x, y]) => [r2(x + 0.5), r2(y + 2.2)]), role, ...(label ? { label } : {}) });
  const site = [[0, 0], [it.site.W, 0], [it.site.W, it.site.D], [0, it.site.D]];
  const host = it.floors[1].parts.find((p) => p.id === 'M').top, ex = it.floors[1].parts.find((p) => p.x).top;
  const hb = { x0: Math.min(...host.map((p) => p[0])), x1: Math.max(...host.map((p) => p[0])), y0: Math.min(...host.map((p) => p[1])), y1: Math.max(...host.map((p) => p[1])) };
  const shrunk = poly({ x0: hb.x1, x1: hb.x1 + 2.08, y0: hb.y0, y1: hb.y1 });
  const a1 = t.after[1].parts[0].top;
  const panels = [
    { title: '전: 2층 몸통과 덩어리', shapes: [P(site, 'grid'), P(host, 'mass', '몸통'), P(ex, 'zone', '덩어리 3.3배')] },
    { title: 'R6 주종: 반 아래로', shapes: [P(site, 'grid'), P(host, 'mass'), P(ex, 'ghost'), P(shrunk, 'accent', '2.08 m')] },
    { title: 'R7·R8: 처마와 넓힌 몸통', shapes: [P(site, 'grid'), P(host, 'ghost'), P(a1, 'mass', '몸통'), P(poly({ x0: Math.min(...a1.map((p) => p[0])), x1: Math.max(...a1.map((p) => p[0])), y0: -1, y1: 0 }), 'zone', '처마')] },
  ].map((p) => ({ ...p, width: r2(it.site.W + 1.5), height: r2(it.site.D + 3.2) }));
  F.push({ id: 'F7', view: 'plan', flow: true, wide: true, caption: `선 맞춤·주종 규칙을 12번 안의 2층 평면에 거는 차례. (a) #162 의 좌표로 적는 말이 "좌표 (0.01, -0.15) m, 11.19 × 11.1 m, 까닭 채광·일사"로 몸통(4.15 × 9.02 m)의 3.3배 되는 덩어리를 얹었다. 네 변이 모두 몸통의 선 밖이다. (b) R5·R6: 몸통의 한 변 전체에 붙이고 몸통 넓이의 반 아래로 줄이면 깊이 2.08 m 라 쓸 수 없는 조각이 되어 덩어리로는 뺀다. (c) R7: 까닭 "채광·일사"는 남쪽 변 전체의 처마 1 m 로 다시 적고, R8: 지상 연면적이 목표의 반도 안 되어 몸통 동쪽 변을 1층 넓이 목표(59 m²)까지 옮긴다 [${Q.before}, ${Q.rules}, ${Q.adr}, ${Q.adr2}]`, panels });
}
// F8·F9 여섯 안의 전과 후(같은 축척)
{
  const W = Math.max(...T.map((t) => t.site.W)), D = Math.max(...T.map((t) => t.site.D)), H = Math.max(...T.flatMap((t) => [...t.before, ...t.after].map((f) => f.z1))) + 1;
  const rulesOf = (t) => [...new Set(t.log.map((l) => l.rule.split(' ')[0]))].join('·');
  const order = [22, 4, 23, 6, 12, 16], tt = (n) => T.find((x) => x.no === n);
  F.push({ id: 'F8', view: 'axon', wide: true, caption: `#162 에서 안 고른 여섯 안의 전. 같은 씨앗끼리 붙여 놓았다(22·4 는 씨앗 3, 23·6 은 씨앗 1, 12·16 은 씨앗 2). 진한 칸이 좌표로 적는 말이 덧붙인 덩어리다. F9 와 같은 축척, 남서쪽 위에서 본 등각 축측 [${Q.six}, ${Q.before}, ${Q.blank}]`,
    panels: order.map((n) => axPanel(`${n}번 전`, tt(n).before, tt(n).site, [W, D, H])) });
  F.push({ id: 'F9', view: 'axon', wide: true, caption: `같은 여섯 안을 규칙으로 고친 뒤. 진한 칸은 규칙이 더한 것(처마, 들어올린 1층의 기둥)이고, 편 몸통·넓힌 몸통은 회색 그대로 두었다. 1층이 빈 자리는 다시 적은 들어올리기다. 칸 이름의 R 번호가 걸린 규칙이다(표 4). 같은 씨앗의 두 안은 고친 뒤 거의 같아진다. 16번은 #162 의 밖의 검사가 위층을 이미 덜어 낸 안이라 낮다 [${Q.rules}, ${Q.after}]`,
    panels: order.map((n) => axPanel(`${n}번 후 · ${rulesOf(tt(n))}`, tt(n).after, tt(n).site, [W, D, H])) });
}

// ---- 표 ----
const cell = (a, b) => (a == null ? `— / ${r1(b)}` : `${r1(a)} / ${r1(b)}`);
const t1 = { caption: '표 1. 열세 채의 매스 기록(줄을 줄여 적음. 줄마다의 자리·맞춘 선·받침·까닭·등급은 records.json). "그림 밖"은 기록에는 있으나 매스를 바꾸지 않는 줄', head: ['채', '사진·출처', '기록(차례대로)', '그 채의 줄의 까닭'],
  rows: C.map((c) => [`${c.id} ${c.rec.b.name}`, `${c.rec.b.src} [${bClaim[c.id]}]`, c.rec.lines.map(shortLine).join(' → '), c.rec.lines.filter((l) => l.m != null).map((l) => l.why).join(', ') || '없음(조작 기록 없음)']) };
const t2 = { caption: '표 2. 기록 값 / 그린 값. 건축면적은 넣은 값(몸통 넓이)이라 거의 맞고(건폐율도 같다), 지상 연면적·용적률·높이가 견주는 값이다. 연면적·용적률은 "기록 / 보통 규칙만 / 조작 더함". 층 넓이 비는 기록 지상 연면적 ÷ (건축면적 × 지상 층수). 사선은 사선 자르기를 넣었는지(뺌 = 넣으면 연면적이 너무 작아짐, 맞춘 값)', head: ['채', '건축면적 m²', '지상 연면적 m²', '높이 m', '용적률 %', '층 넓이 비 · 사선'],
  rows: C.map((c) => [c.id, cell(c.rows.fp[0], c.rows.fp[1]), `${Math.round(c.rows.area[0])} / ${Math.round(c.rows.area[1])} / ${Math.round(c.rows.area[2])}`, cell(c.rows.H[0], c.rows.H[1]), `${Math.round(c.rows.far[0])} / ${Math.round(c.rows.far[1])} / ${Math.round(c.rows.far[2])}`, `${pct(c.fill, 1)}%${c.rec.A.g === '추정' || c.id === 'B1' ? '(추정)' : ''} · ${c.rec.sun ? '넣음' : '뺌'}`]) };
// 채마다 닮은 곳·다른 곳·모자란 것(지금 셈과 기록 줄에서. 사진은 보지 않았다)
const NOTE = {
  B1: ['몸통 넓이, 3·4층 테라스 자리', '높이(3.6 m 층은 기록보다 3 m 낮다), 테라스 방향(운동장 쪽을 모름)', '자료: 테라스 변. 언어: 없음'],
  B2: ['층마다 물러난 바깥 공간, 사선 없음(20 m 도로)', '연면적 +10%: 물러난 깊이를 모른다. 건축면적이 작게 나온 것은 1층 들어올림과 물러남이 겹친 탓', '자료: 바깥 공간의 자리와 깊이. 언어: 열기(면)는 매스 밖'],
  B3: ['네모 + 사선 + 앞마당 주차', '연면적 +10%. 스킵 플로어(반층 엇갈림)는 단면의 일이라 매스에 없다', '언어: 반층 엇갈림(범위 밖, 12-06 회의)'],
  B4: ['작은 몸통, 사선 비탈, 1층 필로티 1대', '네 덩어리로 나눈 꼴이 없다', '언어: 이웃 땅에 거는 자리. 자료: 땅 꼴'],
  B5: ['좁고 깊은 몸통, 앞 도로에서 물러난 자리, 사선 비탈, 처마', '연면적 +23%, 높이 −2.8 m: 층 높이와 비탈의 시작 높이가 다르다', '자료: 층 높이. 언어: 없음'],
  B6: ['5.5 × 12 m 몸통(원문 비례)', '높이 기록 없음. 땅 꼴 추정', '자료: 땅 꼴·높이'],
  B7: ['연면적 −?%: 거의 맞음', '조작 기록이 없어 보통 매스 그대로. 사선은 뺐다', '자료: 조작·사진'],
  B8: ['몸통 넓이', `연면적: 사선을 넣으면 ${pct(byId.B8.rec.sunFit.on, byId.B8.rec.A.v)}%, 빼면 ${pct(byId.B8.rec.sunFit.off, byId.B8.rec.A.v)}% 로 어느 쪽도 맞지 않는다`, '자료: 용도지역·조작'],
  B9: ['연면적이 거의 맞음', '조작 기록 없음', '자료: 조작·사진'],
  B10: ['몸통 넓이', `연면적 ${pct(byId.B10.mv.area, byId.B10.rec.A.v)}%`+': 보통 매스로 설명되지 않는 큰 차이. 주택이 섞여 위층이 크게 줄었을 수 있다', '자료: 조작·지하층 넓이'],
  B11: ['층고 4 m, 1층 전체를 띄운 정방형 몸통, 사선 없음', '높이 −2 m', '언어: 없음(들어올리기 + 받침 기둥·계단실)'],
  B12: ['4층 물러남(테라스), 사선 없음', '높이 +1.3 m(층 3.6 m 가 기록보다 높다). 매달린 2층은 매스로는 안 보인다', '언어: 받침 "위"(D-260 으로 적힘)'],
  B13: ['단층 몸통 하나, 연면적 일치', '조작 없음', '없음'],
};
NOTE.B7[0] = `연면적 ${pct(byId.B7.mv.area, byId.B7.rec.A.v)}%: 거의 맞음(지하층 넓이 가정이 든 값)`;
NOTE.B9[0] = `연면적 ${pct(byId.B9.mv.area, byId.B9.rec.A.v)}%: 거의 맞음`;
const t3 = { caption: '표 3. 채마다 닮은 곳, 다른 곳, 모자란 것. 사진을 보지 않고 셈과 기록 줄로만 적었다(모두 추정). 모자란 것은 "언어"(적을 말이 없음)와 "자료"(적을 말은 있는데 값이 없음)로 나눴다', head: ['채', '닮은 곳', '다른 곳', '모자란 것'], rows: C.map((c) => [c.id, ...NOTE[c.id]]) };
const t4 = { caption: '표 4. 여섯 안에 걸린 규칙(차례대로). R0 어긋남의 까닭, R1 까닭 칸, R2 겹침, R3 자리와 까닭, R4 자리, R5 선 맞춤, R6 주종, R7 까닭 살리기, R8 면적 되찾기', head: ['안', '규칙', '무엇에', '한 일'], rows: T.flatMap((t) => t.log.map((l, i) => [i ? '' : `${t.no}번`, l.rule, l.on, l.what])) };
const t5 = { caption: '표 5. 여섯 안의 전과 후(셈). 선 밖 변: 덧붙인 덩어리 네 변 가운데 몸통의 어느 선에도 맞지 않은 변의 수(내민 바깥 변은 빼고 셈). 몸통 비: 같은 층 몸통 넓이에 대한 덩어리 넓이', head: ['안', '덩어리 전 (선 밖 변 · 몸통 비)', '덩어리 후', '지상 연면적 m² 전 → 후 (목표)'],
  rows: T.map((t) => [`${t.no}번`, t.measure.ex0.map((e) => `${e.id} ${e.act}(${e.why}) ${e.off}/4 · ${r2(e.share)}배`).join('; '), t.measure.ex1.length ? t.measure.ex1.map((e) => `${e.id} ${e.off}/4 · ${r2(e.share)}배`).join('; ') : `덩어리 없음${t.log.some((l) => l.rule.startsWith('R7') && !/따로 더하지/.test(l.what)) ? `(${t.log.filter((l) => l.rule.startsWith('R7') && !/따로 더하지/.test(l.what)).map((l) => l.what.split(':')[0]).join('·')}로 다시 적음)` : '(빼기만 함)'}`, `${Math.round(t.measure.gfaBefore)} → ${Math.round(t.measure.gfaAfter)} (${t.measure.target})`]) };

const ruleCode = `R1 까닭 칸이 비면 뺀다(D-261) · R2 몸통 안에 든 덩어리는 뺀다 · R3 까닭이 맞는 층(주차 1층, 가로·진입 1~2층)이 아니면 빼고 까닭만 남긴다 · R4 자리: 몸통 한 변(북쪽 빼고)에 붙인다(D-260 "무엇에 붙여") · R5 선 맞춤: 붙는 변 전체를 쓴다(D-261) · R6 종 ≤ 몸통 × ${TH.share}, 내민 깊이 ≤ ${TH.cant} m, ${TH.minW} m 보다 얇으면 덩어리로는 뺀다 · R7 남은 까닭을 보통 조작으로 다시 적는다(주차 → 들어올리기, 가로·진입 → 1층 열기, 채광·일사 → 처마 ${TH.eave} m) · R8 지상 연면적이 목표의 0.8 아래면 몸통을 1층 넓이 목표까지 넓힌다(D-262) · R0 꺾인 몸통은 땅 자료에 그 까닭이 없으면 곧게 편다`;

const sun4 = off.join('·');
const data = {
  id: 'R-2026-12-31-ordinary-13-remake',
  title: '보통 근생 13채를 형식 언어로 다시 만들기: 실제 건물과 닮았나',
  date: '2026-12-31', dept: 'research', issue: 172,
  summary: [
    `#158 의 근생 13채를 지금 언어(#158 조작 이름 + D-260 자리·받침 + D-261 맞춘 선)로 적고 펼쳤다. 13채 모두 적혔고, 못 적은 줄은 B4 의 나누기(이웃 땅에 거는 자리) 하나다.`,
    `기본 매스는 "세 선(동·서 0.5 m, 북쪽 1.5 m)에 맞춘 네모 → 층 → 사선 자르기 → 주차"다. 이것만으로 지상 연면적이 기록의 ±10% 안인 채는 ${C.filter((c) => Math.abs(c.base.area / c.rec.A.v - 1) <= 0.1).length}채, 조작 줄을 더하면 ${C.filter((c) => Math.abs(c.mv.area / c.rec.A.v - 1) <= 0.1).length}채다. 사선은 ${sun4} ${offN}에서 빼야 맞았다(용도지역·북쪽 도로를 모름).`,
    `실제 건물은 단층 B13 말고는 모두 위층이 1층보다 작다(층 넓이 비 54~86%). 줄어드는 까닭은 기록된 것만 보면 일조 사선, 테라스(조망), 1층 들어올리기(주차·가로)였다. 모자란 것은 대개 언어가 아니라 자료(땅 꼴, 용도지역, 층 높이, 테라스 변)였다.`,
    `#162 의 안 고른 여섯 안은 덧붙인 덩어리가 네 변 중 3~4변이 몸통 선 밖, 몸통의 0.3~3.3배였다. 규칙 아홉(R0~R8)을 거니 같은 씨앗끼리 셋으로 모였고, 덩어리는 모두 빠지거나 처마·들어올리기로 다시 적혔다.`,
    `주장 ${'{N}'}개: 원문확인 {A} / 2차자료 {B} / 추정 {E}. 확인은 side.html 에서 그림 옆 사진 링크로.`,
  ],
  abstract: '',
  questions: ['지금 언어로 13채의 매스를 적고 펼치면 실제 건물과 닮았나.', '못 적거나 닮지 않은 곳은 어떤 조작이 모자라서인가.'],
  method: `#158 의 buildings.mjs(값과 등급)를 그대로 읽어 채마다 기록 줄을 만들고(remake.mjs), 줄을 매스로 펼쳐 축측으로 그렸다. 줄은 공통 다섯(땅, 놓기(몸통), 층 쌓기, 사선 자르기, 들어올리기)과 #158 이 본문에서 읽은 그 채의 조작이다. 크기는 넣은 값(대지, 건축면적, 층수)과 기본값(층 ${DEF.storey} m, 이격 ${DEF.side} m, 테라스 ${DEF.terrace} m, 처마 ${DEF.eave} m)이고, 지상 연면적·용적률·높이를 기록과 견주었다. 사선 자르기를 넣을지만 기록 연면적에 가까운 쪽으로 골랐다(맞춘 값). #162 의 여섯 안은 blind/make.mjs 를 불러 같은 안을 얻고, tidy.mjs 의 규칙을 차례로 걸어 전후를 셌다. 출처 누리집은 이번 실행에서 열지 않았다.`,
  sources, claims, figures: F,
  sections: [
    { title: '기록하는 법과 보통 매스 규칙', body: [
      `책임자는 여러 안을 펼치기 전에 보편적이고 합리적인 매스부터 만들 수 있어야 한다고 했고 [${Q.owner1}], 12-30 회의의 근생 열 채가 그 기준선이 되었다 [${Q.mass10}]. 이 카드는 그 원칙이 실제 건물에도 맞는지를 본다. 새 조작 이름을 만들지 않고, #158 이 쓴 조작 이름과 ADR-0077 의 두 칸, 곧 **자리·받침**(덩어리를 "무엇 위에 / 무엇에 붙여" 두고 무엇이 받치는지)과 **맞춘 선**(덩어리가 맞춘 몸통의 모서리나 이격선)을 그대로 쓴다 [${Q.adr}].`,
      `**보통 매스 규칙**, 곧 모든 채에 같은 차례로 거는 다섯 줄은 다음과 같다. 땅을 놓고, 동·서 이격선과 북쪽 일조선 세 선에 맞춘 네모를 건축면적만큼 놓고, 층을 쌓고, 정북 일조 사선으로 위를 자르고, 주차 대수만큼 1층을 들어올린다. 크기의 차례는 D-262(대지 → 용적률 → 건폐율 → 층수)를 따른다 [${Q.adr2}, ${Q.sun}]. 그 채에만 있는 줄(테라스, 처마, 들어올리기 전체)은 #158 이 본문에서 읽은 것만 더했다. 줄마다 까닭과 출처, 등급을 단다. 한 채(B5)를 이 차례로 펼친 것이 [F1]이다.`,
      { figure: 'F1' },
      { note: `기록 한 줄의 꼴: { 액션, 자리, 맞춘 선, 받침, 크기, 까닭, 출처, 등급 }. 예: "물러나기 · 3·4층, 남쪽 변 · 2.25 m · 까닭 조망·외부 공간(테라스) · S1 · 추정(변은 출처에 없음)". 13채 모두의 줄은 같은 폴더의 records.json 에 있다.` },
      `개정된 일조 기준(2026-11-12, 10~17 m 구간 5 m 고정)은 13채가 지어진 뒤의 것이라 옛 기준으로 그렸다 [${Q.sunNew}]. 생성기(#175)는 새 기준을 써야 한다.`,
    ] },
    { title: '열세 채를 다시 적고 펼치다', body: [
      `열세 채 모두 지금 언어로 적혔다. 적지 못한 줄은 B4 의 나누기 하나다 [${Q.gapSplit}]. [F2, F3, F4]는 같은 축척으로 펼친 열세 채이고, 칸 이름의 S 번호가 그 채의 사진·도면 출처다. 책임자가 사진과 나란히 보기 쉽게, 같은 폴더의 side.html 은 그림마다 옆에 사진 링크와 기록 줄을 붙였다 [${Q.photo}].`,
      { figure: 'F2' }, { figure: 'F3' }, { figure: 'F4' },
      { table: t1 },
      `건축면적과 건폐율은 넣은 값이라 거의 맞는다. 견줄 값은 지상 연면적, 용적률, 높이다 [표 2]. 보통 매스 규칙만으로 지상 연면적이 기록의 ±10% 안에 든 채는 ${C.filter((c) => Math.abs(c.base.area / c.rec.A.v - 1) <= 0.1).length}채이고, 그 채의 조작 줄을 더하면 ${C.filter((c) => Math.abs(c.mv.area / c.rec.A.v - 1) <= 0.1).length}채다 [${Q.base}, ${Q.moves}]. 조작 줄은 모두 넓이를 줄이는 쪽이었다: 테라스로 물러나기, 1층 전체 들어올리기, 처마(넓이 없음). [F5]가 채마다 차이를 보인다.`,
      { table: t2 },
      { figure: 'F5' },
      `사선 자르기는 ${sun4} ${offN}에서 빼야 기록에 가까웠다 [${Q.sunFit}]. 이 가운데 B2 는 본문이 앞 도로가 20 m 라 일조 제약이 없었다고 적었다 [${Q.zone}]. 우리 말로 바꾸면, 사선 자르기를 걸지 말지는 용도지역과 정북 쪽이 도로인지에 달렸는데 #158 의 기록에 그 칸이 없다. 이것은 언어의 빈칸이 아니라 땅 기록의 빈칸이다.`,
      `높이는 일곱 채 가운데 다섯에서 낮게 나왔다 [${Q.H}]. 층 높이를 3.6 m 로 둔 탓이다. B1·B5 는 층당 4.3~4.4 m 꼴이라, 근생의 층 높이는 3.6 m 보다 높은 쪽이 흔할 수 있다(추정, 표본 7).`,
    ] },
    { title: '닮은 곳, 다른 곳, 모자란 조작', body: [
      `닮지 않은 곳의 대부분은 조작이 모자라서가 아니라 값이 모자라서 생겼다 [표 3]. 테라스를 둔 세 채는 어느 변인지 출처에 없어 남쪽으로 두었고 [${Q.gapSide}], 땅 꼴은 B5 밖에는 없으며, 층 높이 원문 값은 B11 하나다. 이 값이 비면 언어는 적을 수 있어도 그린 것이 사진과 다르다.`,
      { table: t3 },
      `언어가 모자란 곳은 셋이다. 첫째, **이웃에 거는 자리**: B4 는 네 덩어리를 이웃 땅과 창에 맞춰 놓았는데 자리 칸은 몸통에 거는 말뿐이다 [${Q.gapSplit}, ${mvClaim.B4b}]. 둘째, **면의 일**: 1층 열기와 열기(면)는 기록에는 적히지만 매스를 바꾸지 않아 그림에 안 나온다 [${Q.gapFace}]. 셋째, **반층 엇갈림**(B3 의 스킵 플로어)은 단면의 일로 이번 범위 밖이다 [${mvClaim.B3}]. 반대로 #162 에서 못 적던 매달린 층(B12)은 D-260 의 받침 "위"로 이제 적힌다 [${Q.gapHang}, ${mvClaim.B12}].`,
      `조작 기록이 없는 여섯 채(B6~B10, B13) 가운데 B10 은 보통 매스가 기록의 ${pct(byId.B10.mv.area, byId.B10.rec.A.v)}% 다 [${Q.base}]. 사선을 넣어도 크게 남는 차이라, 사진에서 위층이 어떻게 줄었는지 보아야 한다. 이것이 사진과 나란히 볼 때 가장 먼저 볼 곳이다.`,
    ] },
    { title: '네모난 땅의 기본 매스와 어긋남의 까닭', body: [
      `네모난 땅의 기본 매스는 세 선에 맞춘 네모를 북쪽 일조선에 붙여 놓고, 사선으로 위를 줄이고, 남은 앞마당이나 들어올린 1층에 주차를 넣는 꼴이다 [F6]. 실제 건물의 숫자도 이것을 가리킨다. 단층인 B13 말고는 모두 지상 연면적이 건축면적 × 층수보다 작아, 위층이 1층보다 14~46% 작다 [${Q.fill}, ${Q.fillE}].`,
      { figure: 'F6' },
      `어긋남(위층이 줄거나 1층이 비는 것)이 기록된 채에서 까닭은 넷뿐이었다: 일조 사선(B4·B5), 조망·외부 공간의 테라스(B1·B2·B12), 주차(B4), 가로·진입의 들어올리기(B11) [${mvClaim.B4}, ${mvClaim.B5}, ${mvClaim.B1}, ${mvClaim.B2}, ${mvClaim.B11}]. 모두 땅(북쪽 이웃, 앞 도로, 조망 대상)에서 온 까닭이고, 까닭 없이 덩어리를 얹은 채는 없다. 우리 분류에서는 이것이 D-261 의 "어긋내면 까닭을 적는다"가 실제 건물에서 성립한다는 뜻이다. 평가 전인 #171 이 건축가 108채에서 센 결과도 같은 쪽이다 [${Q.d171}].`,
      `또 기록된 조작은 모두 몸통에서 덜어 내는 쪽(물러나기, 사선 자르기, 들어올리기)이었고, 몸통보다 큰 덩어리를 더한 채는 없다. 처마만 더하는 쪽이지만 넓이가 없는 판이다 [${mvClaim.B5b}]. 이것이 #162 의 안 고른 안과 가장 크게 다른 점이다.`,
    ] },
    { title: '#162 의 여섯 안을 선 맞춤·주종 규칙으로 고치다', body: [
      `책임자가 안 고른 여섯 안은 같은 씨앗 셋의 두 판이다 [${Q.six}, ${Q.owner3}]. 덧붙인 덩어리는 모두 네 변 가운데 셋 이상이 몸통의 어느 선에도 맞지 않았고, 몸통보다 큰 것이 ${ex0.filter((e) => e.share > 1).length}개(같은 씨앗을 한 번씩 세면 ${ex0.filter((e) => e.share > 1).length / 2}개)였다 [${Q.before}]. 까닭 칸은 비었거나 그 자리와 맞지 않았다(6층의 "주차") [${Q.blank}].`,
      `고치는 규칙을 코드로 적었다(tidy.mjs). 위에서부터 차례로 걸고, 걸린 규칙을 줄마다 남긴다. 문턱 값은 시험값이다 [${Q.rules}].`,
      { note: ruleCode },
      { figure: 'F7' },
      `여섯 안에 걸린 규칙은 표 4, 전후의 셈은 표 5 와 같다. 같은 씨앗의 두 안은 고친 뒤 거의 같은 꼴로 모였다 [F8, F9]. 4·22 는 까닭 없는 내밀기와 몸통 안에 든 덩어리를 빼니 3층 남쪽이 물러난 몸통만 남아 목표 연면적에 맞았다. 6·23 은 꺾인 몸통을 펴고, 6층의 "주차" 덩어리를 1층 들어올리기로 다시 적었다. 12·16 은 피자 상자를 처마로 바꾸고 몸통을 넓혔지만 땅이 10.5 m 깊이라 사선에 막혀 목표의 반 아래에 머물렀다(16 은 #162 의 밖의 검사가 위층을 이미 덜어 더 작다) [${Q.after}].`,
      { table: t4 },
      { table: t5 },
      { figure: 'F8' }, { figure: 'F9' },
      `우리 판단으로는, 고친 여섯 안은 정돈되었지만 대안으로는 심심하다. 규칙은 덩어리를 빼거나 줄이기만 하고, 큰 조작 하나를 새로 주지 않기 때문이다. 12-30 의 열 채가 그럴싸했던 것은 큰 조작 하나를 먼저 골랐기 때문이라 [${Q.mass10}], 선 맞춤·주종은 거르는 규칙으로 두고 안을 만드는 일은 "큰 조작 하나 + 그 까닭"에서 시작하는 것이 맞다(추정). 대안으로 내놓을 만한지는 책임자가 F8·F9 를 보고 정한다.`,
    ] },
  ],
  conclusion: [
    `첫째, 지금 언어로 보통 근생 13채가 모두 적힌다. 기본 매스는 "세 선에 맞춘 네모 → 층 → 사선 자르기 → 주차"이고, 기록된 조작 줄을 더하면 지상 연면적이 기록의 ±10% 안에 드는 채가 ${C.filter((c) => Math.abs(c.base.area / c.rec.A.v - 1) <= 0.1).length} → ${C.filter((c) => Math.abs(c.mv.area / c.rec.A.v - 1) <= 0.1).length}채로 는다. 그래서 #175 생성기는 이 다섯 줄을 뼈대로 두고, 큰 조작 하나를 그 위에 얹는 차례가 맞다.`,
    `둘째, 닮지 않은 곳의 대부분은 언어가 아니라 땅 기록의 빈칸(땅 꼴, 용도지역·정북 도로, 층 높이, 테라스 변)에서 왔다. 언어가 모자란 곳은 이웃에 거는 자리(B4 나누기)와 면의 일(1층 열기)이다. 그래서 다음 일은 조작을 더 만드는 것보다 땅 기록에 칸을 더하는 것이다(결정 요청 #172-가).`,
    `셋째, 실제 근생의 어긋남은 모두 몸통에서 덜어 내는 쪽이고 까닭이 땅에 있다. #162 의 안 고른 여섯 안은 그 반대(몸통보다 큰 덩어리를 까닭 없이 더함)였고, 규칙 아홉으로 고치면 같은 씨앗끼리 정돈된 셋으로 모인다. 다만 고친 안은 심심하므로, 선 맞춤·주종은 거르는 규칙으로 쓰고 안은 큰 조작 하나에서 만든다(결정 요청 #172-나).`,
    `남은 일: 책임자가 side.html 에서 사진과 나란히 보고 "그 건물 같다"는 채를 세는 것, 출처 사진에서 테라스 변·땅 꼴·위층 줄어든 꼴을 읽어 기록 줄을 고치는 것, 그리고 개정 일조 기준으로 #175 에 옮기는 것.`,
  ],
  limitations: [
    '출처 누리집과 사진을 이번 실행에서 열지 못했다(프록시가 막음). 꼴의 비교는 셈과 #158 의 본문 읽기로만 했고, "닮았나"의 판단은 책임자가 사진과 나란히 봐야 한다.',
    `땅 꼴(B5 밖), 층 높이(B11 밖), 테라스 변, 용도지역은 가정이다. 사선 자르기를 넣을지는 기록 연면적에 가까운 쪽으로 골라(맞춘 값) 그 채의 연면적 견주기는 그만큼 덜 엄격하다.`,
    'B7·B8·B10 의 지상 연면적은 지하층 넓이를 건축면적과 같다고 두고 셈했다(추정).',
    '#162 고침 규칙의 문턱(주종 0.5, 깊이 3 m, 얇은 조각 2.4 m, 까닭과 층의 짝)은 시험값이고, 주와 종의 크기 비는 ADR-0077 이 정하지 않은 것이다.',
    '평면·입면·단면(스킵 플로어)은 범위 밖이다.',
  ],
  next: [
    '사진에서 테라스 변·위층이 줄어든 꼴·땅 꼴을 읽어 13채의 기록 줄을 고치면, 지상 연면적과 높이 차이가 얼마나 줄어드나.',
    '#175 생성기가 보통 매스 다섯 줄 위에 "큰 조작 하나 + 까닭"을 얹고 선 맞춤·주종으로 거르면, 이름 가린 고르기에서 몇 안이 골라지나.',
  ],
};
// 초록과 요약의 등급 셈
const n = (g) => claims.filter((c) => c.grade === g).length;
data.summary[4] = `주장 ${claims.length}개: 원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}. 확인은 같은 폴더 side.html 에서 그림 옆 사진 링크로.`;
data.abstract = `12-29 회의에서 책임자는 여러 안을 펼치기 전에 보편적이고 합리적인 매스부터 만들 수 있어야 하고, 네모난 땅에서 어긋내려면 까닭이 있어야 한다고 했다 [${Q.owner1}, ${Q.owner2}]. 이 카드는 #158 이 모은 근생 열세 채를 새 조작 이름 없이 지금 언어(#158 의 조작 이름과 ADR-0077 의 자리·받침·맞춘 선)로 적고, 기록을 매스로 펼쳐 기록 값과 견주었다. 열세 채 모두 적혔고 적지 못한 줄은 이웃 땅에 거는 나누기 하나였다. 모든 채에 거는 보통 매스 규칙은 세 선(동·서 이격선, 북쪽 일조선)에 맞춘 네모, 층 쌓기, 사선 자르기, 주차 들어올리기의 다섯 줄이고, 여기에 #158 이 읽은 그 채의 조작(테라스로 물러나기, 1층 들어올리기, 처마)을 더하면 지상 연면적이 기록의 ±10% 안에 드는 채가 ${C.filter((c) => Math.abs(c.base.area / c.rec.A.v - 1) <= 0.1).length}채에서 ${C.filter((c) => Math.abs(c.mv.area / c.rec.A.v - 1) <= 0.1).length}채로 늘었다. 닮지 않은 곳은 대개 언어가 아니라 땅 꼴·용도지역·층 높이 같은 기록의 빈칸에서 왔다. 실제 건물의 어긋남은 모두 몸통에서 덜어 내는 쪽이었고 까닭이 땅에 있었다. #162 에서 책임자가 안 고른 여섯 안은 그 반대였으며, 선 맞춤·주종 규칙 아홉을 코드로 걸자 같은 씨앗끼리 정돈된 셋으로 모였지만 대안으로는 심심했다. 사진 확인은 같은 폴더의 side.html 에서 그림과 나란히 한다.`;
writeFileSync(here + 'data.json', JSON.stringify(data, null, 1) + '\n');

// ---- side.html: 그림 옆에 사진 링크 ----
const W0 = Math.max(...C.map((c) => c.rec.W)), D0 = Math.max(...C.map((c) => c.rec.D)), H0 = Math.max(...C.map((c) => c.mv.H)) + 1;
const svgOf = (c) => {
  const p = axPanel('', toFloors(c.mv.storeys), c.mv.site, [W0, D0, H0]), pad = 1;
  const Y = (v) => r2(p.height + pad - v), X = (u) => r2(u + pad);
  const fill = { grid: 'none', mass: 'var(--m)', zone: 'var(--z)' }, stroke = { grid: 'var(--sub)', mass: 'var(--ink)', zone: 'var(--acc)' };
  return `<svg viewBox="0 0 ${r2(p.width + 2 * pad)} ${r2(p.height + 2 * pad)}" role="img" aria-label="${c.id} 매스">${p.shapes.map((s) => `<polygon points="${s.points.map(([u, v]) => `${X(u)},${Y(v)}`).join(' ')}" style="fill:${fill[s.role]};stroke:${stroke[s.role]};stroke-width:.15;stroke-linejoin:round${s.role === 'grid' ? ';stroke-dasharray:.8 .6' : ''}"/>`).join('')}</svg>`;
};
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const srcOf = (b) => sources.find((s) => s.id === b.src);
const side = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>#172 근생 13채 — 그림과 사진 나란히</title>
<style>
:root{--bg:#F6F7F9;--card:#fff;--line:#D5DBE3;--text:#1C2127;--sub:#5B6673;--acc:#2F5FD0;--m:#DFE5EC;--z:#C9D7F5;--ink:#3A4450}
@media (prefers-color-scheme:dark){:root{--bg:#14171B;--card:#1C2025;--line:#2E343C;--text:#E6E9ED;--sub:#9AA4B0;--acc:#7FA2F0;--m:#2F353D;--z:#25345A;--ink:#AAB4BF}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 Inter,system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;word-break:keep-all}
header{padding:16px}h1{font-size:18px;margin:0 0 6px}p.sub{margin:0 0 6px;color:var(--sub);font-size:13px}
main{padding:0 12px 40px;max-width:1100px;margin:0 auto;display:grid;gap:12px;grid-template-columns:1fr}@media(min-width:800px){main{grid-template-columns:1fr 1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px;display:grid;grid-template-columns:44% 1fr;gap:10px;align-items:start}
.card svg{width:100%;height:auto;display:block}h2{font-size:15px;margin:0 0 4px}a{color:var(--acc)}.num{font-size:13px;color:var(--sub);margin:4px 0}
ol{margin:4px 0 0;padding-left:18px;font-size:13px}li.off{color:var(--sub)}.q{margin-top:8px;font-size:13px}.q label{margin-right:10px}
</style></head><body>
<header><h1>근생 13채: 다시 만든 매스와 사진</h1>
<p class="sub">#172. 왼쪽은 #158 의 값과 본문 조작으로 다시 만든 매스(같은 축척, 남서쪽 위에서 본 축측, 파란 칸은 그 채에만 있는 조작). 오른쪽 링크로 사진을 열어 "그 건물 같다"를 골라 주세요. 고른 것은 이 기기에만 남습니다.</p>
<p class="sub">땅 꼴(B5 밖)과 층 높이(B11 밖), 테라스 방향은 가정입니다. 회색 줄은 기록에는 있지만 매스에 안 나오는 줄입니다.</p></header>
<main>
${C.map((c) => { const b = c.rec.b, s = srcOf(b); return `<section class="card" id="${c.id}"><div>${svgOf(c)}</div><div><h2>${c.id} ${esc(b.name)}</h2><div class="num">${esc(b.arch)} · ${esc(b.place)}</div><div><a href="${esc(s.url)}" target="_blank" rel="noopener">사진·도면 열기 (${b.src})</a></div>
<div class="num">지상 연면적 기록 ${r1(c.rec.A.v)} → 그림 ${r1(c.mv.area)} m² · 높이 ${b.height ?? '—'} → ${r1(c.mv.H)} m · ${b.above}층</div>
<ol>${c.rec.lines.map((l) => `<li${l.drawn === false ? ' class="off"' : ''}>${esc(lineText(l))}</li>`).join('')}</ol>
<div class="q"><label><input type="radio" name="${c.id}" value="y"> 그 건물 같다</label><label><input type="radio" name="${c.id}" value="n"> 아니다</label></div></div></section>`; }).join('\n')}
</main>
<script>
const K='archlang-172-side';let v={};try{v=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}
document.querySelectorAll('input[type=radio]').forEach(r=>{if(v[r.name]===r.value)r.checked=true;r.addEventListener('change',()=>{v[r.name]=r.value;try{localStorage.setItem(K,JSON.stringify(v))}catch(e){}})});
</script></body></html>
`;
writeFileSync(here + 'side.html', side);
console.log('data.json', claims.length, '주장', F.length, '도판 · records.json · side.html', (side.length / 1024).toFixed(0), 'KB');
