#!/usr/bin/env node
// #90 기능 유형 축 목록 v0. 대표 프로그램(programs.mjs, #65 칸 + 시험 칸)에서 축 값(axes.mjs)을 계산하고,
// 같은 다세대 한 집을 네 기능 값으로 나눈 평면(plans.mjs)을 #38 DCEL 로 대조해 표와 도판, data.json, results.json 을 만든다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 평면 좌표는 m, 도식 좌표는 임의 단위, y 위쪽 +.
// 사용법: node research/reports/2026-12-19-function-type-axes/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-19-function-type-axes
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROGRAMS } from './programs.mjs';
import { AXES, COLS, OUT, depth, evaluate, layers, lint, merge, mu, nb, strip } from './axes.mjs';
import { PLANS, compare, solve } from './plans.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, '..', '..', '..');
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;
const NA = '해당 없음';

const checks = [];
function check(name, expected, got) {
  const pass = String(expected) === String(got);
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}
const article = load(join(DIR, 'article.json'));

// ---------- 1. 축과 값 목록(글은 article.json 의 axes, 계산은 axes.mjs) ----------
const AX = article.axes; // [{ key, name, level, ask, values: [[값, 뜻, 근거]], form, ... }]
check('축 이름이 계산 함수와 같다', Object.keys(AXES).sort().join(), AX.map((a) => a.key).sort().join());
for (const a of AX) check(`축 ${a.name}: 값 3개 이상`, true, a.values.length >= 3);
for (const a of AX) check(`축 ${a.name}: 값마다 근거 칸`, true, a.values.every((v) => /\[C\d+/.test(v[2])));
check('축 수(제목의 아홉)', 9, AX.length);
const nVal = AX.reduce((s, a) => s + a.values.length, 0);

// ---------- 2. 대표 프로그램: 형식 검사와 값 ----------
const by = Object.fromEntries(PROGRAMS.map((g) => [g.id, g]));
for (const g of PROGRAMS) check(`${g.id} 형식 검사(#65 칸·모순·통행 연결)`, '', lint(g).join('; '));
const V = Object.fromEntries(PROGRAMS.map((g) => [g.id, evaluate(g)]));
for (const a of AX) for (const g of PROGRAMS) {
  const v = V[g.id][a.key];
  if (v !== NA && !a.values.some((x) => x[0] === v)) throw new Error(`${g.id} ${a.key}: 목록에 없는 값 ${v}`);
}
// 우리가 미리 적은 기대 값(손 판정)과 계산 값. 순서: 섞임 운영 시간대 설비나눔 손님접면 공용겹 방구성 길목 자리
const EXPECT = {
  H1: '한 기능|공용만 맡김|온종일|자족|접면 없음|몇이 한 겹|LDK|모임방 길목|해당 없음',
  H2: '한 기능|공용만 맡김|온종일|자족|접면 없음|몇이 한 겹|L·DK|통로 길목|해당 없음',
  H3: '한 기능|한 운영자|온종일|위생까지 나눔|접면 없음|겹겹|방만|모임방 길목|해당 없음',
  H4: '한 기능|공용만 맡김|온종일|자족|접면 없음|겹겹|원룸|통로 길목|해당 없음',
  N1: '한 기능|혼자 운영|낮|해당 없음|마주봄|바로|해당 없음|해당 없음|해당 없음',
  N2: '한 기능|혼자 운영|온종일|해당 없음|섞임|바로|해당 없음|해당 없음|해당 없음',
  N3: '한 기능|혼자 운영|낮|해당 없음|섞임|바로|해당 없음|모임방 길목|해당 없음',
  N4: '한 기능|혼자 운영|낮|해당 없음|두 문|바로|해당 없음|통로 길목|해당 없음',
  W1: '한 기능|혼자 운영|낮|해당 없음|섞임|바로|해당 없음|통로 길목|혼자 방',
  W3: '한 기능|혼자 운영|낮|해당 없음|두 문|바로|해당 없음|모임방 길목|큰 방',
  W5: '한 기능|공용만 맡김|낮|위생까지 나눔|섞임|겹겹|해당 없음|통로 길목|무리 방',
};
const row = (id) => AX.map((a) => V[id][a.key]);
for (const [id, e] of Object.entries(EXPECT)) check(`${id} 손 판정 = 계산`, e, row(id).join('|'));

// 값마다 대표가 있는가
const seen = Object.fromEntries(AX.map((a) => [a.key, Object.fromEntries(a.values.map(([v]) => [v, PROGRAMS.filter((g) => V[g.id][a.key] === v).map((g) => g.id)]))]));
const unseen = AX.flatMap((a) => a.values.filter(([v]) => !seen[a.key][v].length).map(([v]) => `${a.name} '${v}'`));
check('대표가 없는 값', "방 묶음의 '방 지나 방'|방 구성의 'L·D·K'".split('|').length, unseen.length);
// 대표가 없는 값은 인위 예로 규칙만 확인한다
const syn = (nodes, edges) => ({ nodes: nodes.map(([id, fn]) => ({ id, use: '거실', area: [5, 20], fn, share: 1 })), edges: edges.map(([a, b]) => ({ a, b, kind: '통행', str: '필수' })) });
const ENF = syn([['방1', ['취침']], ['방2', ['취침']], ['방3', ['취침']]], [[OUT, '방1'], ['방1', '방2'], ['방2', '방3']]);
check('인위 예: 방 셋이 줄줄이 → 방 지나 방', '방 지나 방', AXES.길목(ENF));
const LDK3 = syn([['거', ['거실']], ['식', ['식사']], ['주', ['조리']], ['침', ['취침']]], [[OUT, '거'], ['거', '식'], ['식', '주'], ['거', '침']]);
check('인위 예: 거실·식당·주방이 따로 → L·D·K', 'L·D·K', AXES.방구성(LDK3));

// #65 예제 A 의 요구 그래프(저장소 원본)에 fn 만 붙여도 방 구성·방 묶음이 읽힌다
const RGA = structuredClone(load(join(DIR, '..', '2026-12-15-requirement-graph', 'results.json')).A.requirement_graph);
check('#65 예제 A: 시험 칸이 없으면 아홉 축 모두 판정 못 함', 0, Object.values(evaluate(RGA)).filter((v) => v !== null).length);
const FNA = { 현관: ['현관'], 복도: ['복도'], 거실: ['거실'], 주방: ['조리', '식사'], 침실1: ['취침'], 침실2: ['취침'], 침실3: ['취침'], 욕실1: ['위생'], 욕실2: ['위생'], 다용도: ['수납'], 발코니: ['마당'] };
for (const n of RGA.nodes) n.fn = FNA[n.id];
check('#65 예제 A + fn: 방 구성', 'L·DK', AXES.방구성(RGA));
check('#65 예제 A + fn: 방 묶음', '통로 길목', AXES.길목(RGA));

// ---------- 3. 칸 떼어 보기: 어떤 칸이 어떤 축에 필요한가 ----------
const need = {};
for (const a of AX) for (const c of COLS) {
  const app = PROGRAMS.filter((g) => V[g.id][a.key] !== NA);
  const got = app.map((g) => [V[g.id][a.key], AXES[a.key](strip(g, [c]))]);
  const nulls = got.filter(([, x]) => x === null).length, diff = got.filter(([o, x]) => x !== null && x !== o).length;
  (need[a.key] ||= {})[c] = nulls === app.length ? '필요' : nulls + diff > 0 ? `일부 ${nulls + diff}` : '-';
}
const cells = PROGRAMS.length * AX.length;
const same = (cols) => PROGRAMS.reduce((s, g) => { const e = evaluate(strip(g, COLS.filter((c) => !cols.includes(c)))); return s + AX.filter((a) => e[a.key] === V[g.id][a.key]).length; }, 0);
const axesFull = (cols) => AX.filter((a) => PROGRAMS.every((g) => AXES[a.key](strip(g, COLS.filter((c) => !cols.includes(c)))) === V[g.id][a.key]));
const keep3 = ['fn', 'share', 'who'];
const same0 = same([]), same3 = same(keep3);
const ax3 = axesFull(keep3);
check('v0 칸만으로 판정되는 칸 0', 0, same0);

// ---------- 4. 별표 1 과 대응(INDEX.md 용도코드) ----------
const INDEX = readFileSync(join(ROOT, 'research', 'types', 'INDEX.md'), 'utf8').split('\n').filter((l) => /^\| \d/.test(l)).map((l) => l.split('|').slice(1, -1).map((x) => x.trim()));
const name1 = Object.fromEntries(INDEX.map((r) => [r[0], r[4].replace(/ \(.*/, '').replace(/^.*> /, '')]));
const first = INDEX.filter((r) => r[6] === '1차').map((r) => r[0]);
for (const g of PROGRAMS) for (const c of g.codes) if (!name1[c]) throw new Error(`${g.id}: INDEX.md 에 없는 용도코드 ${c}`);
const codesAll = [...new Set(PROGRAMS.flatMap((g) => g.codes))].sort();
const covered = codesAll.filter((c) => first.includes(c));
const codeRows = AX.map((a) => {
  const spread = a.values.map(([v]) => [v, [...new Set(seen[a.key][v].flatMap((id) => by[id].codes))].sort()]).sort((x, y) => y[1].length - x[1].length)[0];
  const split = codesAll.map((c) => [c, [...new Set(PROGRAMS.filter((g) => g.codes.includes(c)).map((g) => V[g.id][a.key]).filter((v) => v !== NA))]]).sort((x, y) => y[1].length - x[1].length || Number(y[0] === '02c') - Number(x[0] === '02c'))[0];
  return { a, spread, split };
});
// 같은 목에 함께 놓일 수 있는 프로그램 쌍이 기능 값으로 갈리는가
let pairs = 0, pairsSplit = 0;
for (let i = 0; i < PROGRAMS.length; i++) for (let j = i + 1; j < PROGRAMS.length; j++) {
  const [p, q] = [PROGRAMS[i], PROGRAMS[j]];
  if (!p.codes.some((c) => q.codes.includes(c))) continue;
  pairs += 1; if (row(p.id).join() !== row(q.id).join()) pairsSplit += 1;
}

// ---------- 5. 평면 대조(그림 3) ----------
const UN = ['H1', 'H2', 'H3', 'H4'];
const SOL = Object.fromEntries(UN.map((id) => [id, solve(id)]));
const skipStair = (e) => e.a === OUT && e.b === '계단실';
const CMP = {};
for (const id of UN) {
  const g = by[id], S = SOL[id];
  check(`${id} 평면: 실 수 = 노드 수`, g.nodes.length, S.nFace);
  check(`${id} 평면: 겹친 면적`, 0, S.overlap);
  check(`${id} 평면: 계단실을 뺀 면적 합 = 7.2 × 9.6`, '69.12', r2(Object.entries(S.area).filter(([k]) => k !== '계단실').reduce((s, [, v]) => s + v, 0)).toFixed(2));
  CMP[id] = compare(g, S, skipStair);
  check(`${id} 평면: 요구와 어긋남`, 0, CMP[id].bad.length);
  // 요구가 아니라 평면의 통행 그래프로 다시 계산해도 같은 값인가
  const h = { ...g, edges: [{ a: OUT, b: '계단실', kind: '통행', str: '필수' }, ...S.pairs.filter((p) => p.passable).map((p) => ({ a: p.a, b: p.b, kind: '통행', str: '필수' }))] };
  check(`${id} 평면의 통행 그래프에서 다시 계산한 아홉 값 = 요구 그래프의 값`, row(id).join('|'), AX.map((a) => AXES[a.key](h)).join('|'));
  check(`${id} 평면: 모든 실이 계단실에서 닿음`, g.nodes.length + 1, Object.keys(depth(h)).length);
}
const extN = Object.fromEntries(UN.map((id) => [id, by[id].edges.filter((e) => e.kind === '인접' && e.str === '필수' && e.b === OUT).length]));

// ---------- 6. 도형 ----------
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role) => ({ kind: 'polyline', points: points.map((p) => p.map(r2)), role });
const txt = (at, text, o = {}) => ({ kind: 'text', at: at.map(r2), text, size: o.size === undefined ? 's' : o.size, anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const circ = (at, r, role) => ({ kind: 'circle', at: at.map(r2), r: r2(r), role });
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r2));

const suOf = (g, id) => g.suAt?.[id] || g.su || '';
// 요구 그래프 그림: 위 = 바깥(길), 아래로 갈수록 깊다. 줄 = 외부에서의 통행 깊이(계산)
function graphPanel(g, mode, rows) {
  const W = 7, PITCH = 1.95;
  const d = depth(g);
  const lay = g.y ? (id) => g.y[id] : (id) => d[id];
  const D = rows ?? Math.max(...g.nodes.map((n) => lay(n.id)));
  const H = D * PITCH + 2.0;
  const pos = { [OUT]: [g.x ? (g.x[g.nodes[0].id] ?? 3.5) : 3.5, H - 0.55] };
  for (const k of [...new Set(g.nodes.map((n) => lay(n.id)))]) {
    const L = g.nodes.filter((n) => lay(n.id) === k);
    const xs = L.map((n, i) => g.x?.[n.id] ?? (W * (i + 1)) / (L.length + 1));
    const ord = L.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
    L.forEach((n, i) => { const st = !g.y && L.length > 4 && ord.indexOf(i) % 2 ? 1.3 : 0; pos[n.id] = [xs[i], H - 0.55 - k * PITCH - st + (!g.y && L.length > 4 ? 0.25 : 0)]; });
  }
  if (g.out) pos[OUT] = [g.out, H - 0.55];
  const subOf = (n) => ((mode === 'who' && n.seat) ? (n.seat.cap === 1 ? `1명 ×${n.seat.n}` : n.seat.n > 1 ? `${n.seat.cap}명 ×${n.seat.n}` : `${n.seat.cap}명`) : mode === 'share' && typeof n.share === 'number' && n.share > 1 ? `${n.share}${suOf(g, n.id)}` : '');
  const tw = (s) => [...s].reduce((w, c) => w + (/[가-힣]/.test(c) ? 0.5 : 0.3), 0);
  const size = (n) => [Math.max(tw(n.id), tw(subOf(n))) / 2 + 0.12, subOf(n) ? 0.58 : 0.36];
  const B = { [OUT]: [0.36, 0.36], ...Object.fromEntries(g.nodes.map((n) => [n.id, size(n)])) };
  const trim = (a, b) => { const [p, q] = [pos[a], pos[b]]; const u = [q[0] - p[0], q[1] - p[1]]; const k = ([w, h]) => Math.min(Math.abs(u[0]) > 1e-9 ? w / Math.abs(u[0]) : 9, Math.abs(u[1]) > 1e-9 ? h / Math.abs(u[1]) : 9); const [s, t] = [k(B[a]), k(B[b])]; return [[p[0] + u[0] * s, p[1] + u[1] * s], [q[0] - u[0] * t, q[1] - u[1] * t]]; };
  const S = [];
  for (const e of g.edges) {
    if (e.kind === '인접' && (e.a === OUT || e.b === OUT)) continue; // 외기 요구는 데이터에만 둔다
    const [p, q] = trim(e.a, e.b); const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const twin = g.edges.some((x) => x !== e && x.a === e.a && x.b === e.b);
    if (e.kind === '통행' && e.str === '필수') S.push(pl([p, q], 'cut'));
    else if (e.kind === '인접' && e.str === '필수') S.push(pl([p, q], 'accent'));
    else if (e.str === '금지' && twin) S.push(txt(m, '×', { size: 'l', role: 'accent' }));
    else if (e.str === '금지' && !g.hideBan) { S.push(pl([p, q], 'axis')); S.push(txt(m, '×', { size: 'l', role: 'note' })); }
  }
  for (const n of g.nodes) {
    const c = n.who.includes('손님');
    const role = mode === 'who' ? (c && n.who.length > 1 ? 'zone' : c ? 'beyond' : 'mass') : n.share === '*' ? 'beyond' : n.share > 1 ? 'zone' : 'mass';
    const [x, y] = pos[n.id], [w, h] = B[n.id], sub = subOf(n);
    S.push(poly(box(x - w, y - h, x + w, y + h), role));
    if (sub) { S.push(txt([x, y + 0.26], n.id)); S.push(txt([x, y - 0.26], sub, { role: 'zone' })); } else S.push(txt([x, y], n.id));
  }
  S.push(circ(pos[OUT], 0.36, 'note')); S.push(txt(pos[OUT], '길', { role: 'note' }));
  return { title: g.name, width: W, height: r2(H), shapes: S };
}
const panelRows = (ids) => Math.max(...ids.map((id) => { const g = by[id]; const d = depth(g); return Math.max(...g.nodes.map((n) => (g.y ? g.y[n.id] : d[n.id]))); }));
const graphs = (ids, mode) => { const r = panelRows(ids); return ids.map((id) => graphPanel(by[id], mode, r)); };

// 평면 그림
function planPanel(id) {
  const { P, E, doors, wins } = SOL[id];
  const [ox, oy] = [0.15, 0.15], t = 0.1;
  const sh = ([x, y]) => [r2(x + ox), r2(y + oy)];
  const S = [];
  const g = by[id]; const N = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
  for (const [nm, rs] of Object.entries(P.rooms)) for (const [x0, y0, x1, y1] of rs) S.push({ ...poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(sh), 'space') });
  // 여럿이 나눠 쓰는 실은 파란 면(벽 안쪽)
  for (const [nm, rs] of Object.entries(P.rooms)) if (typeof N[nm].share === 'number' && N[nm].share > 1) S.push(...sharedFill(rs).map((q) => ({ ...poly(q.map(sh), 'zone') })));
  for (const e of E) {
    const [p, q] = e.seg;
    if (e.kind === 'virtual') { S.push(pl([p, q].map(sh), 'ghost')); continue; }
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; const nv = [-u[1] * t, u[0] * t];
    const gaps = [...doors.filter((d) => d.e === e.id).map((d) => [d.s, d.s + d.w]), ...wins.filter((d) => d.e === e.id).map((d) => [d.s, d.s + d.w, 'win'])].sort((a, b) => a[0] - b[0]);
    const pt = (s, k = 0) => [p[0] + u[0] * s + nv[0] * k, p[1] + u[1] * s + nv[1] * k];
    let s0 = -t;
    const quad = (a, b, role) => S.push(poly([pt(a, -1), pt(b, -1), pt(b, 1), pt(a, 1)].map(sh), role));
    for (const [a, b, w] of gaps) { quad(s0, a, 'cut'); s0 = b; if (w) { S.push(pl([pt(a, -1), pt(b, -1)].map(sh), 'opening'), pl([pt(a, 1), pt(b, 1)].map(sh), 'opening'), pl([pt(a, 0), pt(b, 0)].map(sh), 'opening')); } }
    quad(s0, L + t, 'cut');
  }
  // 문짝과 여는 자취
  for (const d of doors) {
    const rs = P.rooms[d.into]; const mid = [d.p[0] + d.u[0] * (d.s + d.w / 2), d.p[1] + d.u[1] * (d.s + d.w / 2)];
    let nv = [-d.u[1], d.u[0]]; const probe = [mid[0] + nv[0] * 0.2, mid[1] + nv[1] * 0.2];
    if (!rs.some(([x0, y0, x1, y1]) => probe[0] > x0 && probe[0] < x1 && probe[1] > y0 && probe[1] < y1)) nv = [-nv[0], -nv[1]];
    const h = [d.p[0] + d.u[0] * d.s, d.p[1] + d.u[1] * d.s];
    const arc = []; for (let k = 0; k <= 8; k++) { const a = (k / 8) * (Math.PI / 2); arc.push([h[0] + d.w * (d.u[0] * Math.cos(a) + nv[0] * Math.sin(a)), h[1] + d.w * (d.u[1] * Math.cos(a) + nv[1] * Math.sin(a))]); }
    S.push(pl(arc.map(sh), 'note'), pl([h, arc[8]].map(sh), 'opening'));
  }
  for (const f of P.fix || []) S.push(pl([...f, f[0]].map(sh), 'beyond'));
  // 계단: 계단참 1.5, 디딤판 0.28 간격 아홉, 두 줄
  for (let k = 0; k < 9; k++) S.push(pl([[5.8, 11.1 + k * 0.28], [8.6, 11.1 + k * 0.28]].map(sh), 'beyond'));
  S.push(pl([[7.2, 11.1], [7.2, 13.34]].map(sh), 'beyond'));
  for (const [nm, rs] of Object.entries(P.rooms)) {
    const [x0, y0, x1, y1] = rs[0]; const at = nm === '계단실' ? [7.2, 13.95] : P.at[nm] || [(x0 + x1) / 2, (y0 + y1) / 2];
    S.push(txt(sh(at), nm.replace('욕실', nm.length > 2 ? '욕' : '욕실')));
  }
  S.push(txt(sh([8.05, 1.5]), '옆집', { role: 'note' }));
  return { title: g.name, width: 9.0, height: 14.9, shapes: S };
}
// 나눠 쓰는 실의 파란 면: 조각들의 합집합을 그대로 쓰면 조각 사이 선이 보이므로 실마다 윤곽 하나로 만든다
function sharedFill(rs) {
  if (rs.length === 1) { const [x0, y0, x1, y1] = rs[0]; return [inset(box(x0, y0, x1, y1))]; }
  const xs = [...new Set(rs.flatMap((r) => [r[0], r[2]]))].sort((a, b) => a - b), ys = [...new Set(rs.flatMap((r) => [r[1], r[3]]))].sort((a, b) => a - b);
  const inn = (x, y) => rs.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]);
  const H = [];
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const c = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2]; if (!inn(...c)) continue;
    const nbh = [[(xs[i] + xs[i + 1]) / 2, ys[j] - 1e-6, [xs[i], ys[j]], [xs[i + 1], ys[j]]], [xs[i + 1] + 1e-6, c[1], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]]], [c[0], ys[j + 1] + 1e-6, [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]], [xs[i] - 1e-6, c[1], [xs[i], ys[j + 1]], [xs[i], ys[j]]]];
    for (const [x, y, a, b] of nbh) if (!inn(x, y)) H.push([a, b]);
  }
  const loop = [H[0][0]]; let cur = H[0][1]; const used = new Set([0]);
  while (used.size < H.length) { loop.push(cur); const k = H.findIndex((h, i) => !used.has(i) && h[0][0] === cur[0] && h[0][1] === cur[1]); if (k < 0) break; used.add(k); cur = H[k][1]; }
  return [inset(loop)];
}
// 직각 윤곽(반시계)을 안쪽으로 0.1 들인다
function inset(loop, t = 0.1) {
  const L = loop.filter((p, i) => { const a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-9; });
  return L.map((p, i) => {
    const a = L[(i + L.length - 1) % L.length], b = L[(i + 1) % L.length];
    const n = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; };
    const [n1, n2] = [n(a, p), n(p, b)];
    return [p[0] + (n1[0] + n2[0]) * t, p[1] + (n1[1] + n2[1]) * t];
  });
}

// F1 축 지도
function mapFig() {
  const S = []; const W = 12; const lv = ['건물', '단위', '방'];
  const note = { 건물: '건물 하나를 본다', 단위: '빌리거나 사는 몫 하나를 본다', 방: '그 몫 안의 방을 본다' };
  lv.forEach((l, i) => {
    const y1 = 9.1 - i * 3.1, y0 = y1 - 2.75;
    S.push(poly(box(0, y0, W, y1), 'ghost'));
    S.push(txt([0.25, y1 - 0.42], l, { size: 'l', anchor: 'start' })); S.push(txt([l.length > 1 ? 1.45 : 1.0, y1 - 0.44], note[l], { size: null, anchor: 'start', role: 'note' }));
    AX.filter((a) => a.level === l).forEach((a, k) => {
      const x0 = 0.2 + k * 3.92;
      const full = ax3.includes(a);
      S.push(poly(box(x0, y0 + 0.2, x0 + 3.76, y1 - 0.85), full ? 'zone' : 'mass'));
      S.push(txt([x0 + 1.88, y0 + 1.32], a.name, { size: 'l' }));
      S.push(txt([x0 + 1.88, y0 + 0.7], `값 ${a.values.length}`, { size: 'l', role: 'note' }));
    });
  });
  return { width: W, height: 9.2, shapes: S };
}
// F7 공용 겹 사다리
const LAD = ['N3', 'H5', 'H1', 'H9', 'W5', 'H4', 'H3', 'H7', 'H6', 'H8'];
function ladderFig() {
  const S = []; const W = 12.4, rh = 0.98; const H = LAD.length * rh + 1.0;
  ['1', '2', '3', '4'].forEach((k, i) => S.push(txt([5.35 + i * 1.95, H - 0.42], `깊이 ${k}`, { size: 'l', role: 'note' })));
  const short = { N3: '의원', H5: '단독주택', H1: '다세대, 세 침실', H9: '다중생활시설', W5: '여러 회사 한 층', H4: '다세대 원룸', H3: '다세대 나눠 쓰기', H7: '코리빙', H6: '오피스텔', H8: '기숙사 묶음' };
  LAD.forEach((id, r) => {
    const g = by[id], d = depth(g), N = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    const y = H - 1.0 - r * rh;
    S.push(txt([0.05, y - 0.33], short[id], { size: 'l', anchor: 'start' }));
    const tgt = g.nodes.filter((n) => n.share === 1).sort((a, b) => layersTo(g, b.id).length - layersTo(g, a.id).length || Number(isRoom(b)) - Number(isRoom(a)) || d[a.id] - d[b.id])[0];
    const path = []; for (let x = tgt.id; x !== OUT; x = nb(g, x).find((z) => d[z] === d[x] - 1)) path.unshift(x);
    path.forEach((x, i) => {
      const s = N[x].share; const role = s === '*' ? 'beyond' : s > 1 ? 'zone' : 'mass';
      S.push(poly(box(4.4 + i * 1.95, y - 0.72, 4.4 + i * 1.95 + 1.82, y + 0.08), role));
      S.push(txt([4.4 + i * 1.95 + 0.91, y - 0.32], s === '*' ? '누구나' : s > 1 ? `${s}${suOf(g, x)}` : '한 몫', { size: 'l' }));
    });
  });
  return { width: W, height: r2(H), shapes: S };
}
const isRoom = (n) => n.fn.some((f) => ['취침', '일', '진료', '수업'].includes(f));
function layersTo(g, id) { const d = depth(g), N = Object.fromEntries(g.nodes.map((n) => [n.id, n])); const s = []; for (let x = id; x !== OUT; x = nb(g, x).find((y) => d[y] === d[x] - 1)) { const v = N[x].share; if (typeof v === 'number' && v > 1 && s[0] !== v) s.unshift(v); } return s; }
// F8 시간 띠
const TIM = ['H1', 'N2', 'N3', 'W1', 'N7', 'N5', 'N6', 'X1'];
function timeFig() {
  const S = []; const W = 12.4, x0 = 4.0, k = 0.26, rh = 0.98; const H = TIM.length * rh + 1.0;
  const X = (h) => x0 + h * k;
  for (const h of [0, 6, 12, 18, 24]) { S.push(pl([[X(h), 0.1], [X(h), H - 0.75]], 'grid')); S.push(txt([X(h), H - 0.42], `${h}시`, { size: 'l', role: 'note' })); }
  const short = { H1: '다세대', N2: '골라 담는 상점', N3: '의원', W1: '사무소', N7: '학원', N5: '일반음식점', N6: '낮 카페, 밤 술집', X1: '상가주택' };
  TIM.forEach((id, r) => {
    const y = H - 1.0 - r * rh; const g = by[id];
    S.push(txt([0.05, y - 0.33], short[id], { size: 'l', anchor: 'start' }));
    const parts = {}; for (const n of g.nodes) for (const [f, t] of Object.entries(n.time || {})) parts[f] = merge([...(parts[f] || []), ...t]);
    const P = Object.entries(parts); const hh = 0.78 / P.length;
    P.forEach(([f, T], i) => T.forEach(([a, b]) => S.push(poly(box(X(a), y - 0.72 + (P.length - 1 - i) * hh, X(b), y - 0.72 + (P.length - i) * hh), i ? 'zone' : 'mass'))));
    S.push(txt([11.7, y - 0.33], V[id].시간대, { size: 'l', role: 'zone' }));
  });
  return { width: W, height: r2(H), shapes: S };
}

const figures = [
  { id: 'F1', view: 'diagram', ...mapFig() },
  { id: 'F2', view: 'diagram', wide: true, panels: graphs(UN, 'share') },
  { id: 'F3', view: 'plan', wide: true, panels: UN.map(planPanel) },
  { id: 'F4', view: 'diagram', wide: true, panels: graphs(['H6', 'H7', 'H8', 'H9'], 'share') },
  { id: 'F5', view: 'diagram', wide: true, panels: graphs(['N1', 'N2', 'N3', 'N4'], 'who') },
  { id: 'F6', view: 'diagram', wide: true, panels: graphs(['W1', 'W2', 'W3', 'W4'], 'who') },
  { id: 'F7', view: 'diagram', ...ladderFig() },
  { id: 'F8', view: 'diagram', ...timeFig() },
];

// ---------- 7. 표 ----------
const T = {
  values: {
    caption: `표 1. 기능 축 목록 v0. 축 ${AX.length}개, 값 ${nVal}개. "대표"는 계산해서 그 값이 나온 대표 프로그램 수(표 3). 경계 숫자(6집, 10명, 20시)는 시험값이다`,
    head: ['축(층위)', '값', '뜻(판정 규칙)', '근거와 등급', '대표'],
    rows: AX.flatMap((a) => a.values.map(([v, m, s], i) => [i ? '' : `${a.name}(${a.level})`, v, m, s, String(seen[a.key][v].length)])),
  },
  codes: {
    caption: `표 2. 별표 1 과의 대응. 용도코드는 research/types/INDEX.md 의 것이고, 프로그램을 어느 목에 놓을 수 있는지는 우리 판단이다(추정). 계산: 대표 프로그램 ${PROGRAMS.length}개`,
    head: ['축', '가장 여러 목에 걸친 값', '그 목들', '가장 잘게 갈리는 목', '그 목에서 나온 값'],
    rows: codeRows.map(({ a, spread, split }) => [a.name, `${spread[0]} (${spread[1].length}개 목)`, spread[1].join(', '), `${split[0]} ${name1[split[0]]}`, split[1].join(' / ')]),
  },
  programs: {
    caption: `표 3. 대표 프로그램 ${PROGRAMS.length}개의 기능 값(모두 gen.mjs 가 요구 그래프에서 계산). "-"는 해당 없음`,
    head: ['프로그램', '용도코드', ...AX.map((a) => a.name)],
    rows: PROGRAMS.map((g) => [g.name, g.codes.join(', '), ...row(g.id).map((v) => (v === NA ? '-' : v))]),
  },
  need: {
    caption: '표 4. 칸을 하나씩 떼어 본 결과. "필요" = 떼면 그 축을 전혀 판정하지 못함, "일부 n" = 프로그램 n개의 값이 틀리거나 사라짐, "-" = 떼어도 그대로',
    head: ['축', 'fn 기능', 'share 나눔 수', 'who 쓰는 쪽', 'time 시간', 'seat 자리', 'op 운영'],
    rows: AX.map((a) => [a.name, ...COLS.map((c) => need[a.key][c])]),
  },
  form: {
    caption: '표 5. 기능 값이 형식 축을 건드리는 자리(우리 해석, 추정). 형식 축 이름은 이 카드의 경계 기준으로 적은 것이고 #89 의 목록과 맞춰야 한다',
    head: ['기능 축', '닿는 형식 축', '어떻게', '세기'],
    rows: AX.flatMap((a) => a.form.map(([f, how, w], i) => [i ? '' : a.name, f, how, w])),
  },
};

// ---------- 8. data.json, results.json ----------
const cnt = (g) => article.claims.filter((c) => c.grade === g).length;
const vars = {
  '{{nAxes}}': AX.length, '{{nVal}}': nVal, '{{nProg}}': PROGRAMS.length, '{{nChecks}}': '{{nChecks}}',
  '{{cells}}': cells, '{{same3}}': same3, '{{ax3}}': ax3.length, '{{ax3names}}': ax3.map((a) => a.name).join(', '), '{{axrest}}': AX.filter((a) => !ax3.includes(a)).map((a) => a.name).join(', '),
  '{{pairs}}': pairs, '{{pairsSplit}}': pairsSplit, '{{nFirst}}': first.length, '{{nCov}}': covered.length, '{{nCodes}}': codesAll.length,
  '{{unseen}}': unseen.join(', '), '{{nUnseen}}': unseen.length, '{{nClaims}}': article.claims.length, '{{g1}}': cnt('원문확인'), '{{g2}}': cnt('2차자료'), '{{g3}}': cnt('추정'),
  '{{extH1}}': extN.H1, '{{extH2}}': extN.H2, '{{extH3}}': extN.H3, '{{extH4}}': extN.H4,
  '{{shareCodes}}': codeRows.find((r) => r.a.key === '설비나눔').a && [...new Set(seen.설비나눔['위생까지 나눔'].flatMap((id) => by[id].codes))].length,
  '{{diff12}}': AX.filter((a) => V.H1[a.key] !== V.H2[a.key]).length, '{{diff13}}': AX.filter((a) => V.H1[a.key] !== V.H3[a.key]).length,
  '{{muW}}': mu(by.W3),
};
vars['{{nChecks}}'] = checks.length;
const { axes: _a, captions, ...rest } = article;
let text = JSON.stringify(rest);
let ftext = JSON.stringify(figures.map((f) => ({ ...f, caption: captions[f.id] })));
let ttext = JSON.stringify(T);
for (const [k, v] of Object.entries(vars)) { text = text.split(k).join(String(v)); ftext = ftext.split(k).join(String(v)); ttext = ttext.split(k).join(String(v)); }
if (/\{\{/.test(text + ftext)) throw new Error('치환되지 않은 자리표시: ' + (text + ftext).match(/\{\{[^}]*\}\}/)[0]);
const data = JSON.parse(text); const TT = JSON.parse(ttext);
data.figures = JSON.parse(ftext);
for (const f of data.figures) if (!f.caption) throw new Error(`캡션 없음: ${f.id}`);
for (const s of data.sections) s.body = s.body.map((b) => (b && b.tableRef ? { table: TT[b.tableRef] } : b));
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  checks, vars: Object.fromEntries(Object.entries(vars).map(([k, v]) => [k.slice(2, -2), v])),
  programs: PROGRAMS.map((g) => ({ id: g.id, name: g.name, codes: g.codes, values: V[g.id], layers: layers(g), mu: mu(g), depth: depth(g), requirement_graph: { nodes: g.nodes, edges: g.edges } })),
  need, spread: codeRows.map(({ a, spread, split }) => ({ axis: a.name, spread, split })),
  plans: Object.fromEntries(UN.map((id) => [id, { area: SOL[id].area, passages: SOL[id].pairs.filter((p) => p.passable).map((p) => `${p.a}–${p.b}`), edges: CMP[id].edges.length }])),
}, null, 1) + '\n');
console.log(`검사 ${checks.length}개 통과`); console.log(vars); console.table(need);
for (const r of codeRows) console.log(r.a.name, '|', r.spread[0], r.spread[1].join(','), '|', r.split[0], r.split[1].join('/'));
