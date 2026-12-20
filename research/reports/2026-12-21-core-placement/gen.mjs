#!/usr/bin/env node
// #100 코어 자리 엄밀화: 시험 평면과 지어진 건물을 재고, 도판과 표를 만들어 article.json 의 {{자리}} 에 넣고 data.json 과 results.json 을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHAPES, shapePlan, measure, coreAt, judgeB, walls, ARM, DEPTH, T, r1, r2, rect, dist } from './core.mjs';
import { CASES, AGAINST } from './cases.mjs';
import { RULES, SENTENCES, MAP } from './rules.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });
const pct = (a, b) => Math.round((100 * a) / b);

// ---- 1. 접합부 시험: 다섯 꼴, 코어를 접합부에 둘 때와 날개 끝에 둘 때 ----
const SYN = SHAPES.map((s) => {
  const base = shapePlan(s, []);
  const endAt = s.id === 'Y' ? [0, ARM - 4] : [ARM - 4, 0];
  const J = measure({ ...base, cores: [coreAt([0, 0])] }), E = measure({ ...base, cores: [coreAt(endAt)] });
  return { s, base, J, E, endAt };
});
for (const x of SYN) check(`${x.s.id}: 접합부 코어가 날개 끝 코어보다 최대 보행거리가 짧다`, true, x.J.walk < x.E.walk);
const synDark = Object.fromEntries(SYN.map((x) => [x.s.id, x.J.dark]));
check('한 줄에는 창에서 7.5 m 밖 바닥이 없다', 0, synDark['一']);
check('접합부가 있는 꼴은 모두 창에서 7.5 m 밖 바닥이 접합부 가운데에서 3 m 안에 모인다', true, SYN.filter((x) => x.s.id !== '一').every((x) => x.J.dark > 0 && x.J.darkAt <= 3));

// ---- 2. ㄱ자 하나, 코어 자리 넷 ----
const Lsh = SHAPES.find((s) => s.id === 'ㄱ'), Lbase = shapePlan(Lsh, []);
const core8 = 8, coreDiag = r1(Math.hypot(core8, core8));
const LOPT = [
  { id: 'J', name: '접합부 하나', cores: [coreAt([0, 0])] },
  { id: 'Ji', name: '접합부 안쪽 모서리', cores: [coreAt([3.5, 3.5])] },
  { id: 'E', name: '날개 끝 하나', cores: [coreAt([ARM - 4, 0])] },
  { id: 'EE', name: '두 날개 끝', cores: [coreAt([ARM - 4, 0]), coreAt([0, ARM - 4])] },
  { id: 'JE', name: '접합부 + 먼 끝 계단', cores: [coreAt([0, 0]), { poly: rect(ARM - 4, -3, ARM, 3) }] },
].map((o) => {
  const pl = { ...Lbase, cores: o.cores }, m = measure(pl);
  const sep = o.cores.length === 1 ? coreDiag : r1(dist(...o.cores.map((c) => { const p = c.poly; return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; })));
  return { ...o, pl, m, sep, half: sep >= m.diag / 2, third: sep >= m.diag / 3, value: judgeB(pl).value };
});
const LJ = LOPT.find((o) => o.id === 'J'), LE = LOPT.find((o) => o.id === 'E'), LJE = LOPT.find((o) => o.id === 'JE'), LJi = LOPT.find((o) => o.id === 'Ji');
// 접합부 코어 하나(8 × 8 m)에 계단 둘을 대각선 양끝에 둘 때, 스프링클러 조건(1/3)을 채우는 날개 길이 상한: √2 (a + 깊이/2) / 3 ≤ 코어 대각선
const armMax3 = r1((3 * coreDiag) / Math.SQRT2 - DEPTH / 2), armMax2 = r1((2 * coreDiag) / Math.SQRT2 - DEPTH / 2);
check('ㄱ자: 접합부 하나는 1/3 조건을 못 채우고, 접합부 + 먼 끝 계단은 1/2 조건을 채운다', [false, true], [LJ.third, LJE.half]);
check('ㄱ자: 접합부 안쪽 모서리 코어가 접합부 가운데 코어보다 편심이 작다', true, LJi.m.ecc < LJ.m.ecc);

// ---- 3. 지어진 건물 13동: 두 번 매김 ----
const RATED = CASES.map((c) => { const b = judgeB(c.plan); return { c, b, same: c.A.value === b.value, sameJ: c.A.junction === b.junction }; });
const nCase = RATED.length, nSame = RATED.filter((x) => x.same).length, nSameJ = RATED.filter((x) => x.sameJ).length;
const diffs = RATED.filter((x) => !x.same), diffsJ = RATED.filter((x) => !x.sameJ);
check('지어진 건물 10동 이상', true, nCase >= 10);
check('규칙과 어긋난 사례마다 까닭이 적혀 있다', 0, Object.values(AGAINST).flat().filter((r) => r[1] === '어긋남' && !r[2]).length);
check('모든 사례에 규칙 대조가 있다', 0, CASES.filter((c) => !AGAINST[c.id]).length);
const vs = Object.values(AGAINST).flat(), nApply = vs.filter((r) => r[1] !== '해당 없음').length, nOk = vs.filter((r) => r[1] === '맞음').length, nBad = vs.filter((r) => r[1] === '어긋남').length;
const byRule = Object.fromEntries(RULES.map((r) => [r.id, { ok: vs.filter((v) => v[0] === r.id && v[1] === '맞음').length, bad: vs.filter((v) => v[0] === r.id && v[1] === '어긋남').length }]));

// ---- 4. 도판 도구 ----
const poly = (points, role, o = {}) => ({ kind: 'polygon', points, role, ...o });
const line = (points, role) => ({ kind: 'polyline', points, role });
const text = (at, t, size, o = {}) => ({ kind: 'text', at, text: t, ...(size ? { size } : {}), ...o });
const arrow = (points, role = 'accent', o = {}) => ({ kind: 'arrow', points, role, ...o });
const bb = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const mvP = (pts, dx, dy) => pts.map(([x, y]) => [r2(x + dx), r2(y + dy)]);
const mv = (sh, dx, dy) => sh.map((s) => ({ ...s, ...(s.points ? { points: mvP(s.points, dx, dy) } : {}), ...(s.at ? { at: mvP([s.at], dx, dy)[0] } : {}), ...(s.labelAt ? { labelAt: mvP([s.labelAt], dx, dy)[0] } : {}), ...(s.textAt ? { textAt: mvP([s.textAt], dx, dy)[0] } : {}) }));
// 외벽 선을 이어 붙인다
// 곧은 토막마다 2점 선으로 낸다(채움이 생기지 않게)
const outline = (pl) => { const segs = walls(pl), out = []; for (const [a, b] of segs) { const last = out[out.length - 1]; if (last && dist(last[last.length - 1], a) < 0.01) last.push(b); else out.push([a, b]); }
  const res = []; for (const p of out) { const q = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const a = q[q.length - 1], b = p[i], c = p[i + 1]; if (Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 1e-6) q.push(b); } q.push(p[p.length - 1]); for (let i = 0; i < q.length - 1; i++) res.push([q[i], q[i + 1]].map(([x, y]) => [r2(x), r2(y)])); } return res; };
const hullPts = (pts) => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
const darkPoly = (cells, h = 0.5) => (cells.length ? hullPts(cells.flatMap(([x, y]) => [[x - h / 2, y - h / 2], [x + h / 2, y - h / 2], [x + h / 2, y + h / 2], [x - h / 2, y + h / 2]])).map(([x, y]) => [r2(x), r2(y)]) : null);
const planShapes = (pl, o = {}) => {
  const sh = [];
  for (const f of pl.floor) sh.push(poly(f, 'space'));
  for (const h of pl.holes ?? []) sh.push(poly(h, 'beyond'));
  for (const l of pl.links ?? []) sh.push(poly(l, 'beyond'));
  for (const p of outline(pl)) sh.push(line(p, 'cut'));
  for (const c of pl.cores) sh.push(poly(c.poly, o.coreRole ?? 'cut'));
  if (o.dark) sh.push(poly(o.dark, 'zone'));
  for (const j of o.junctions ?? []) sh.push({ kind: 'dot', at: j, text: '', role: 'accent' });
  return sh;
};
const fit = (sh, pad = 2) => { const pts = sh.flatMap((s) => s.points ?? (s.at ? [s.at] : [])), [x0, y0, x1, y1] = bb(pts); return { width: r1(x1 - x0 + 2 * pad), height: r1(y1 - y0 + 2 * pad), shapes: mv(sh, pad - x0, pad - y0) }; };
const figures = [];

// F1 접합부 다섯 꼴: 창에서 7.5 m 밖 바닥(파랑)과 접합부 코어
figures.push({ id: 'F1', view: 'plan', units: 'm', wide: true, panels: SYN.map((x) => { const pl = { ...x.base, cores: [coreAt([0, 0])] }; return { title: x.s.name, ...fit(planShapes(pl, { dark: darkPoly(x.J.darkCells), coreRole: 'beyond' })) }; }),
  caption: `날개가 만나는 자리만 창에서 멀다. 깊이 15 m 날개를 접합부 가운데에서 30 m 씩 뻗은 다섯 꼴이다. 파란 칸은 외벽에서 7.5 m(깊이의 절반)보다 먼 바닥이고, 가는 선 네모는 접합부에 놓은 8 × 8 m 코어 자리다. 한 줄에는 파란 칸이 없고, 나머지 넷은 모두 접합부에 생긴다. 넓이는 Y ${synDark.Y} m², ㄱ ${synDark['ㄱ']} m², T ${synDark.T} m², 십자 ${synDark['十']} m² 다. 우리 시험 평면이다 [C40].` });

// F2 ㄱ자 하나, 코어 자리 다섯: 가장 먼 자리에서 계단까지(화살표)
figures.push({ id: 'F2', view: 'plan', units: 'm', wide: true, panels: LOPT.map((o) => { const sh = planShapes(o.pl); if (o.m.far) sh.push(arrow([o.m.far, o.m.from], 'accent')); return { title: o.name, ...fit(sh) }; }),
  caption: `ㄱ자 하나에서 코어 자리만 바꾼 다섯 안. 파란 화살표는 코어에서 가장 먼 바닥에서 가장 가까운 계단까지다(벽이 없는 바닥의 칸 최단거리라 실제 보행거리의 아래 경계). 최대 거리는 ${LOPT.map((o) => `${o.name} ${o.m.walk} m`).join(', ')}. 접합부 코어는 거리가 날개 끝 코어의 ${pct(LJ.m.walk, LE.m.walk)}% 이고 편심도 작지만, 혼자서는 계단 둘의 거리 조건을 못 채운다(표 3). 우리 시험 평면이다 [C41, C42].` });

// F3 분류 대응도: 문헌 분류 → #89 값
{
  const sh = [], L = 0, R = 64, bw = 38, rw = 30, bh = 7.2, gap = 2.4;
  const left = MAP.sources, right = MAP.values;
  const ly = (i) => (left.length - 1 - i) * (bh + gap) + 2, ry = (i) => (right.length - 1 - i) * (bh + 2) + 1;
  left.forEach((s, i) => { sh.push(poly(rect(L, ly(i), L + bw, ly(i) + bh), s.grade === '원문확인' ? 'mass' : 'ghost')); sh.push(text([L + 1, ly(i) + bh - 2.3], s.name, null, { anchor: 'start' })); sh.push(text([L + 1, ly(i) + 1.6], s.values, 's', { anchor: 'start', role: 'note' })); });
  right.forEach((v, i) => { sh.push(poly(rect(R, ry(i), R + rw, ry(i) + bh), v.ours ? 'zone' : 'mass')); sh.push(text([R + rw / 2, ry(i) + bh / 2], v.name, null, { anchor: 'middle' })); });
  for (const [a, b, role] of MAP.links) sh.push(arrow([[L + bw + 0.6, ly(a) + bh / 2], [R - 0.6, ry(b) + bh / 2]], role ?? 'note'));
  figures.push({ id: 'F3', view: 'diagram', width: R + rw + 1, height: Math.max(ly(0), ry(0)) + bh + 2, shapes: sh,
    caption: '문헌의 코어 분류와 #89 의 코어 값 다섯. 진한 상자는 이번에 원문으로 확인한 분류, 옅은 상자는 2차자료로만 본 분류다. 파란 상자는 문헌에 대응이 없는 값이다. 가운데·가장자리·바깥은 원문 분류에 짝이 있다. 양끝과 나눠 놓기는 2차자료에만 있고, 원문(일근 2021)에서 나눔은 자리 값이 아니라 모든 자리에 붙는 수식어다. 접합부는 어느 분류에도 없다 [C1, C3, C5, C7, C10].' });
}

// F4~F6 지어진 건물: 같은 축척, 재구성한 단순 평면
const casePanel = (x) => ({ title: `${x.c.name} · ${x.b.value}${x.b.junction ? ' · 접합부' : ''}`, ...fit(planShapes(x.c.plan, { junctions: x.c.plan.junctions })) });
const pick = (ids) => ids.map((id) => RATED.find((x) => x.c.id === id));
figures.push({ id: 'F4', view: 'plan', units: 'm', wide: true, panels: pick(['lake', 'burj', 'highpoint', 'trellick', 'commerz']).map(casePanel),
  caption: '날개 접합부가 있는 다섯 동. 출처의 서술을 따라 다시 그린 단순 평면이고 치수는 어림이다. 굵은 테두리 칸이 코어, 파란 점이 날개 접합부다. 칸 제목은 둘째 매김(폴리곤 규칙)의 값이다. 레이크 포인트와 부르즈 할리파는 세 날개가 만나는 점에, 하이포인트 I 은 십자마다 가운데에 코어가 있다. 트렐릭은 ㄱ자의 모서리 밖에, 코메르츠방크는 세 모서리에 둔다(모서리 자리는 추정) [C29~C32, C36, C37].' });
figures.push({ id: 'F5', view: 'plan', units: 'm', wide: true, panels: pick(['lloyds', 'inland', 'hsbc', 'larkin']).map(casePanel),
  caption: '코어를 바닥 밖이나 끝으로 뺀 네 동. 바닥 안의 가는 선 네모는 아트리움·빛 마당이다. 로이즈와 라킨은 가운데를 비우고 코어를 둘레로 흩었다. 첫째 매김과 둘째 매김이 갈린 것은 로이즈 하나다. 글로는 바깥, 규칙으로는 수가 여섯이라 나눠 놓기가 된다 [C33~C35, C38].' });
figures.push({ id: 'F6', view: 'plan', units: 'm', wide: true, panels: pick(['mesiniaga', 'komtar', 'w57', 'w53']).map(casePanel),
  caption: '점 꼴 네 동. 메나라 메시니아가는 더운 쪽(동쪽)에, 콤타르는 가운데에 코어를 두었다. 두 뉴욕 초고층은 한쪽 가장자리에 코어를 붙였다. 위가 북쪽이 아니고, 동쪽만 오른쪽으로 맞췄다 [C8, C24, C25].' });

// F7 액션 문장 셋을 차례로: ㄱ자 → 접합부 코어 → 먼 끝 계단
{
  const p0 = { ...Lbase, cores: [] }, p1 = { ...Lbase, cores: [coreAt([0, 0])] }, p2 = { ...Lbase, cores: [coreAt([0, 0]), { poly: rect(ARM - 4, -3, ARM, 3) }] };
  const s0 = planShapes(p0, { junctions: [[0, 0]] }), s1 = planShapes(p1), s2 = planShapes(p2);
  s2.push(arrow([[1, -11], [ARM - 3, -11]], 'note'), text([ARM / 2 - 1, -14.5], `계단 사이 ${LJE.sep} m`, 's', { anchor: 'middle' }));
  figures.push({ id: 'F7', view: 'plan', units: 'm', flow: true, panels: [{ title: '접합부 J 를 읽는다', ...fit(s0, 3) }, { title: 'J 에 코어를 놓는다(문장 2)', ...fit(s1, 3) }, { title: '먼 끝에 계단을 놓는다(문장 3)', ...fit(s2, 3) }],
    caption: `액션 문장 둘을 ㄱ자에 차례로 건 것. (a) 날개 두 개가 만나는 접합부 J(파란 점)를 기술자로 읽는다. (b) J 에 코어를 놓으면 가장 먼 바닥까지 ${LJ.m.walk} m 다. (c) 계단 둘이 필요하면 접합부 코어에서 가장 먼 날개 끝에 계단을 더 놓는다. 그러면 두 계단 사이가 평면 대각선의 절반을 넘는다 [C15, C42].` });
}

// ---- 5. 표 ----
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const grade = (id) => art.claims.find((c) => c.id === id)?.grade ?? '?';
const gs = { 원문확인: '원문', '2차자료': '2차', 추정: '추정' };
const TABLES = {
  syn: { caption: `표 2. 접합부 시험(계산값). 깊이 ${DEPTH} m, 날개 ${ARM} m. 어두운 바닥은 외벽에서 7.5 m 밖, 편심은 코어와 바닥의 무게중심 거리 ÷ 바닥의 회전반경이다(비교용 숫자) [C40, C41].`,
    head: ['꼴', '바닥 m²', '어두운 바닥 m²', '그 중심과 접합부 거리', '코어가 덮은 어두운 바닥', '최대 거리: 접합부 / 끝', '편심: 접합부 / 끝'],
    rows: SYN.map((x) => [x.s.name, x.J.floor, x.J.dark, x.J.darkAt === null ? '-' : `${x.J.darkAt} m`, x.J.dark ? `${pct(x.J.coreDark, x.J.dark)}%` : '-', `${x.J.walk} / ${x.E.walk} m`, `${x.J.ecc} / ${x.E.ecc}`]) },
  lopt: { caption: `표 3. ㄱ자의 코어 자리 다섯(계산값). 계단 사이는 코어 하나면 그 대각선(${coreDiag} m, 두 계단을 코어 양 모서리에 둔다고 친 가장 좋은 경우), 둘이면 중심 거리다. 평면 대각선은 ${LJ.m.diag} m 이다. 1/2·1/3 은 피난·방화 규칙 제8조 ② 1호의 조건이다 [C15, C42].`,
    head: ['안', '코어 값(규칙)', '최대 거리', '편심', '계단 사이', '1/2 조건', '1/3 조건(스프링클러)'],
    rows: LOPT.map((o) => [o.name, o.value, `${o.m.walk} m`, o.m.ecc, `${o.sep} m`, o.half ? '채움' : '못 채움', o.third ? '채움' : '못 채움']) },
  rules: { caption: '표 1. 접합부 코어 규칙 후보. 근거 갈래는 이슈의 넷(피난 거리, 채광, 구조 강성, 동선 분기)에 향을 더했다. 등급은 규칙을 그 꼴로 말한 근거 가운데 가장 높은 것이다. 규칙을 받치는 사례나 계산의 등급은 따로 적었다.',
    head: ['규칙', '근거 갈래', '규칙 자체의 근거', '받치는 것', '사례 맞음/어긋남'],
    rows: RULES.map((r) => [`**${r.id}** ${r.text}`, r.basis, `${r.grade} [${r.cite}]`, r.support, `${byRule[r.id]?.ok ?? 0} / ${byRule[r.id]?.bad ?? 0}`]) },
  rated: { caption: `표 4. 지어진 건물 ${nCase}동의 코어 자리 매김. 첫째(A)는 출처의 글을 읽고 손으로, 둘째(B)는 다시 그린 폴리곤에 #89 의 판정 식을 걸어 매겼다. 값 일치 ${nSame}/${nCase}(${pct(nSame, nCase)}%), 접합부 여부 일치 ${nSameJ}/${nCase}(${pct(nSameJ, nCase)}%).`,
    head: ['건물', '꼴', 'A 글', 'B 규칙', '접합부 A/B', '출처의 서술', '근거'],
    rows: RATED.map((x) => [`${x.c.name}(${x.c.city}, ${x.c.use})`, x.c.shape, x.c.A.value, x.same ? x.b.value : `**${x.b.value}**`, `${x.c.A.junction ? '예' : '아니오'} / ${x.b.junction ? '예' : '아니오'}`, x.c.A.text, `${gs[grade(x.c.A.cite)]} [${x.c.A.cite}]`]) },
  against: { caption: `표 5. 규칙과 사례의 대조. 걸리는 규칙만 적었다. 대조 ${nApply}건 가운데 맞음 ${nOk}, 어긋남 ${nBad}. 어긋난 행마다 까닭과 그 까닭의 등급을 적었다.`,
    head: ['건물', '규칙', '판정', '까닭', '까닭의 등급'],
    rows: CASES.flatMap((c) => AGAINST[c.id].map((r) => [c.name, r[0], r[1] === '어긋남' ? '**어긋남**' : r[1], r[2], r[1] === '어긋남' ? r[3] : '-'])) },
  sent: { caption: '표 6. 규칙의 액션 문장(#81 꼴). 조건구·작용구·결과구 열은 시험용 표기이고 표면 문법 제안이 아니다.',
    head: ['문장', '조건구', '작용구', '결과구', '사람 말 문장', '판정', '규칙 근거'],
    rows: SENTENCES.map((s) => [s.id, s.cond, s.act, s.result, s.say, s.judge, s.grade]) },
  verify: { caption: '표 0. #89 의 C5·C27 과 코어 값 다섯을 원문에 대 본 결과.',
    head: ['#89 의 것', '이번에 본 원문', '맞는가', '등급'],
    rows: MAP.verify },
};

// ---- 6. 채우기 ----
const g = (k) => art.claims.filter((c) => c.grade === k).length;
const vars = {
  nCase, nSame, pSame: pct(nSame, nCase), nSameJ, pSameJ: pct(nSameJ, nCase), nApply, nOk, nBad,
  dY: synDark.Y, dL: synDark['ㄱ'], dT: synDark.T, dX: synDark['十'],
  wJ: LJ.m.walk, wE: LE.m.walk, wJE: LJE.m.walk, pW: pct(LJ.m.walk, LE.m.walk), eJ: LJ.m.ecc, eE: LE.m.ecc, eJi: LJi.m.ecc,
  diagL: LJ.m.diag, coreDiag, sepJE: LJE.sep, armMax3, armMax2,
  nRules: RULES.length, nSent: SENTENCES.length, nClaims: art.claims.length, g1: g('원문확인'), g2: g('2차자료'), g3: g('추정'),
  diffs: diffs.map((x) => x.c.name).join(', ') || '없음', diffsJ: diffsJ.map((x) => x.c.name).join(', ') || '없음',
  r1ok: byRule.R1.ok, r1bad: byRule.R1.bad, r5ok: byRule.R5.ok, r5bad: byRule.R5.bad,
};
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`자리 ${k} 없음`); return vars[k]; }) : Array.isArray(x) ? x.map(fill) : x && typeof x === 'object' ? (x.tableFrom ? { table: fill(TABLES[x.tableFrom]) } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v)]))) : x);
const out = { ...fill(art), figures };
writeFileSync(join(DIR, 'data.json'), JSON.stringify(out, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ thresholds: { ...T, window: 7.5, depth: DEPTH, arm: ARM }, checks, vars,
  synthetic: SYN.map((x) => ({ shape: x.s.id, junction: { ...x.J, darkCells: undefined }, end: { ...x.E, darkCells: undefined } })),
  ell: LOPT.map((o) => ({ id: o.id, name: o.name, value: o.value, ...o.m, darkCells: undefined, sep: o.sep, half: o.half, third: o.third })),
  cases: RATED.map((x) => ({ id: x.c.id, name: x.c.name, A: x.c.A, B: x.b, same: x.same, sameJunction: x.sameJ })), against: AGAINST }, null, 1) + '\n');
const bad = checks.filter((c) => !c.pass);
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`, bad.length ? bad : '');
console.log(JSON.stringify(vars));
