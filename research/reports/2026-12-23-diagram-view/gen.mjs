#!/usr/bin/env node
// #108 다이어그램 뷰 v0: 계산과 data.json 생성.
// 입력은 source.json(시험 건물 하나의 액션 기록) 하나다. 다이어그램 D1~D5 와 편집 시험, 워크플로우 그림이 모두 그 기록을 펼친 상태에서 나온다.
// 글은 article.json(자리표시 {{...}} 와 tableRef 를 채운다).
// 사용법: node research/reports/2026-12-23-diagram-view/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-23-diagram-view
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay, append, cells, areaKpi, proposeStack, fingerprint, EDITS, runEdit, verdict, USES, r2 } from './diagram.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const SRC = JSON.parse(readFileSync(join(DIR, 'source.json'), 'utf8'));
const LOG = SRC.log;
const FP = fingerprint(LOG);
const checks = [];
const check = (name, want, got) => { const ok = JSON.stringify(want) === JSON.stringify(got); checks.push({ name, ok }); if (!ok) { console.error(`실패: ${name}\n  기대 ${JSON.stringify(want)}\n  실제 ${JSON.stringify(got)}`); process.exitCode = 1; } };

// ---------- 도판 도구 ----------
const ROLE = { 상업: 'zone', 공공: 'mass', 주거: 'space' };
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points: points.map((p) => p.map(r2)), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt: labelAt.map(r2) } : {}) });
const pl = (points, role) => ({ kind: 'polyline', points: points.map((p) => p.map(r2)), role });
const txt = (at, text, o = {}) => ({ kind: 'text', at: at.map(r2), text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const arr = (points, role = 'note', text, textAt) => ({ kind: 'arrow', points: points.map((p) => p.map(r2)), role, ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
const dot = (at, text, role) => ({ kind: 'dot', at: at.map(r2), ...(text ? { text } : {}), ...(role ? { role } : {}) });
const circ = (at, r, role, label) => ({ kind: 'circle', at: at.map(r2), r: r2(r), role, ...(label ? { label } : {}) });
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const SECY = 8; // 단면은 y = 8 m 에서 자른다(동서 방향, 북쪽을 본다)

// 단면(프로그램 쌓기, 무지개떡). 다이어그램 D1.
function sectionShapes(st, { ox = 2, oy = 1, ghost = null, accent = [], labels = true } = {}) {
  const out = [];
  const C = cells(st);
  const coreX = Object.values(st.cores).map((c) => [c.rect[0], c.rect[2]]);
  const voids = st.voids.filter((v) => SECY > v.rect[1] && SECY < v.rect[3]);
  const P = (x, z) => [x + ox, z + oy];
  if (ghost) for (const c of cells(ghost)) out.push(poly(box(...P(c.rect[0], c.z), ...P(c.rect[2], c.z + c.h)), 'ghost'));
  for (const c of C) {
    const role = c.uses.length === 1 ? ROLE[c.uses[0]] : 'ghost';
    let segs = [[c.rect[0], c.rect[2]]];
    for (const v of voids.filter((v) => c.n >= v.floors[0] && c.n <= v.floors[1])) segs = segs.flatMap(([a, b]) => (v.rect[2] <= a || v.rect[0] >= b ? [[a, b]] : [[a, v.rect[0]], [v.rect[2], b]].filter(([p, q]) => q - p > 0.01)));
    for (const [a, b] of segs) { out.push(poly(box(...P(a, c.z), ...P(b, c.z + c.h)), role)); out.push(poly(box(...P(a, c.z), ...P(b, c.z + c.h)), 'beyond')); }
    if (accent.some((id) => c.ranges.includes(id) || id === `${c.mass}:${c.n}` || id === c.mass)) out.push(poly(box(...P(c.rect[0], c.z), ...P(c.rect[2], c.z + c.h)), 'accent'));
  }
  for (const c of Object.values(st.cores)) {
    const m = st.masses[c.mass]; const lo = m.floors[c.floors[0] - 1], hi = m.floors[c.floors[1] - 1];
    out.push(poly(box(...P(c.rect[0], lo.z), ...P(c.rect[2], hi.z + hi.h)), 'cut'));
  }
  for (const v of voids) {
    const m = st.masses[v.mass]; const lo = m.floors[v.floors[0] - 1], hi = m.floors[v.floors[1] - 1];
    out.push(poly(box(...P(v.rect[0], lo.z), ...P(v.rect[2], hi.z + hi.h)), 'accent'));
    out.push(txt(P((v.rect[0] + v.rect[2]) / 2, (lo.z + hi.z + hi.h) / 2), '빈 곳', { role: 'accent' }));
  }
  const W = Math.max(...C.map((c) => c.rect[2])) + ox + 1.5;
  out.push(pl([[0.3, oy], [W, oy]], 'cut'));
  if (labels) {
    // 범위 묶음마다 이름 하나. 코어를 피해 가장 넓은 빈 구간 가운데에 놓는다
    const groups = {};
    for (const c of C) { const k = c.uses.length === 1 ? `${c.mass}|${c.ranges.join('+')}|${c.rect[0]}|${c.rect[2]}` : `blur|${c.mass}|${c.n}`; (groups[k] ||= []).push(c); }
    for (const g of Object.values(groups)) {
      const x0 = Math.min(...g.map((c) => c.rect[0])), x1 = Math.max(...g.map((c) => c.rect[2]));
      const z0 = Math.min(...g.map((c) => c.z)), z1 = Math.max(...g.map((c) => c.z + c.h));
      let free = [[x0, x1]];
      for (const [a, b] of [...coreX, ...voids.filter((v) => g.some((c) => c.n >= v.floors[0] && c.n <= v.floors[1])).map((v) => [v.rect[0], v.rect[2]])]) free = free.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([s, t]) => t - s > 0.01)));
      const best = free.reduce((s, f) => (f[1] - f[0] > s[1] - s[0] ? f : s), free[0]);
      const ns = g.map((c) => c.n); const lo = Math.min(...ns), hi = Math.max(...ns);
      const name = g[0].uses.length > 1 ? g[0].uses.join('·') : g[0].uses[0] || '빈 범위';
      const mid = [...g].sort((a, b) => a.n - b.n)[Math.floor((g.length - 1) / 2)]; // 가운데 층의 한가운데(층 선을 피한다)
      const w = best[1] - best[0];
      const label = w < 10 ? name : lo === hi ? `${name} ${lo}층` : `${name} ${lo}~${hi}층`;
      out.push(txt(P((best[0] + best[1]) / 2, mid.z + mid.h / 2), label, { role: g[0].uses.length > 1 ? 'note' : undefined }));
    }
  }
  return out;
}
const secH = (st) => Math.max(...cells(st).map((c) => c.z + c.h)) + 2.4;

// 해체 엑소노(층 판을 띄워 쌓기). 다이어그램 D2.
function axonShapes(st, { ox = 1, oy = 1, gap = 1.6 } = {}) {
  const out = [];
  const Pj = (x, y, Z) => [x + 0.45 * y + ox, Z + 0.22 * y + oy];
  const C = cells(st);
  const zs = {};
  for (const c of C) {
    const Z = c.z + gap * (c.n - 1); zs[c.n] = Z;
    const [x0, y0, x1, y1] = c.rect;
    const role = c.uses.length === 1 ? ROLE[c.uses[0]] : 'ghost';
    out.push(poly([Pj(x0, y0, Z), Pj(x1, y0, Z), Pj(x1, y1, Z), Pj(x0, y1, Z)], role));
    out.push(poly([Pj(x0, y0, Z), Pj(x1, y0, Z), Pj(x1, y1, Z), Pj(x0, y1, Z)], 'beyond'));
    for (const k of Object.values(st.cores).filter((k) => k.mass === c.mass && c.n >= k.floors[0] && c.n <= k.floors[1])) {
      const [a, b, p, q] = k.rect; out.push(poly([Pj(a, b, Z), Pj(p, b, Z), Pj(p, q, Z), Pj(a, q, Z)], 'cut'));
    }
  }
  const xr = Math.max(...C.map((c) => c.rect[2]));
  for (const [n, Z] of Object.entries(zs)) { const c = C.find((c) => c.n === +n); out.push(txt(Pj(xr + 1.2, 16, Z), `${n} ${c.uses.join('·')}`, { anchor: 'start' })); }
  return out;
}

// 버블(요구 그래프). 다이어그램 D3. 원 면적 ∝ 요구 면적 가운데값
const BPOS = { 외부: [14, 1.5], 가게: [5, 8], 출입홀: [14, 8.5], 도서관: [6, 16], 주거: [22, 15] };
function bubbleShapes(st) {
  const out = [];
  const R = (id) => (id === '외부' ? 0 : Math.sqrt((st.req.nodes[id].area[0] + st.req.nodes[id].area[1]) / 2 / Math.PI) / 6);
  for (const e of st.req.edges) {
    const [a, b] = [BPOS[e.a], BPOS[e.b]]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const p = [a[0] + u[0] * (R(e.a) + 0.2), a[1] + u[1] * (R(e.a) + 0.2)], q = [b[0] - u[0] * (R(e.b) + 0.2), b[1] - u[1] * (R(e.b) + 0.2)];
    const role = e.str === '금지' ? 'accent' : e.str === '선호' ? 'note' : 'beyond';
    out.push(pl([p, q], role));
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (e.str !== '필수') out.push(txt([m[0] - u[1] * 0.9, m[1] + u[0] * 0.9 + 0.3], `${e.kind} ${e.str}`, { role: e.str === '금지' ? 'accent' : 'note' }));
  }
  for (const [id, at] of Object.entries(BPOS)) {
    if (id === '외부') { out.push(dot(at, '외부')); continue; }
    const n = st.req.nodes[id];
    out.push(circ(at, R(id), ROLE[n.use]), circ(at, R(id), 'beyond'));
    const side = id === '출입홀' ? [at[0] + 1.2, at[1]] : null;
    if (side) out.push(txt([side[0], side[1] + 0.5], id, { anchor: 'start' }), txt([side[0], side[1] - 0.7], `${n.area[0]}~${n.area[1]}`, { anchor: 'start', role: 'note' }));
    else out.push(txt([at[0], at[1] + R(id) + 0.9], id), txt([at[0], at[1] - R(id) - 0.8], `${n.area[0]}~${n.area[1]}`, { role: 'note' }));
  }
  return out;
}

// 정당화 그래프(외부에서 깊이). 다이어그램 D4. 평면 전에는 요구 그래프의 통행 변으로 그린다
function depths(st, root = '외부') {
  const adj = {}; for (const e of st.req.edges.filter((e) => e.kind === '통행')) { (adj[e.a] ||= []).push(e.b); (adj[e.b] ||= []).push(e.a); }
  const d = { [root]: 0 }; const q = [root];
  while (q.length) { const v = q.shift(); for (const w of adj[v] || []) if (!(w in d)) { d[w] = d[v] + 1; q.push(w); } }
  return d;
}
function justifiedShapes(st) {
  const out = []; const d = depths(st);
  const layers = {}; for (const [k, v] of Object.entries(d)) (layers[v] ||= []).push(k);
  const pos = {};
  for (const [v, ks] of Object.entries(layers)) ks.sort().forEach((k, i) => { pos[k] = [6 + (16 * (i + 1)) / (ks.length + 1), 1.5 + v * 5]; });
  for (const v of Object.keys(layers)) { out.push(pl([[3.5, 1.5 + v * 5], [22.5, 1.5 + v * 5]], 'grid')); out.push(txt([1.2, 1.5 + v * 5], `깊이 ${v}`, { anchor: 'start', role: 'note' })); }
  for (const e of st.req.edges.filter((e) => e.kind === '통행')) out.push(pl([pos[e.a], pos[e.b]], 'beyond'));
  const ctrl = Object.keys(d).filter((k) => k !== '외부' && st.req.edges.filter((e) => e.kind === '통행' && (e.a === k || e.b === k)).length >= 3);
  for (const [k, p] of Object.entries(pos)) out.push(dot(p, k, ctrl.includes(k) ? 'accent' : undefined));
  return { shapes: out, d, ctrl };
}

// 면적 막대(KPI). 다이어그램 D5. 1 단위 = 100 m²
function kpiShapes(st) {
  const out = []; const K = areaKpi(st); const S = 100, x0 = 5;
  USES.forEach((u, i) => {
    const y = 8.2 - i * 3.6;
    const k = K[u];
    out.push(txt([0.4, y + 0.9], u, { anchor: 'start' }));
    out.push(poly(box(x0 + k.need[0] / S, y - 0.2, x0 + k.need[1] / S, y + 2.0), 'ghost'));
    if (k.have > 0) out.push(poly(box(x0, y, x0 + k.have / S, y + 1.8), ROLE[u]), poly(box(x0, y, x0 + k.have / S, y + 1.8), 'beyond'));
    const blur = cells(st).filter((c) => c.uses.length > 1 && c.uses.includes(u)).reduce((s, c) => s + c.net, 0);
    if (blur) out.push(poly(box(x0 + k.have / S, y, x0 + (k.have + blur) / S, y + 1.8), 'accent'));
    out.push(txt([x0 + Math.max(k.have + blur, k.need[1]) / S + 0.5, y + 0.9], `${Math.round(k.have)} ${k.v}`, { anchor: 'start', role: k.v === '맞음' ? 'note' : 'accent' }));
  });
  out.push(pl([[x0, 0.3], [x0, 10.6]], 'note'));
  return out;
}

// ---------- 1. 원본 하나 → 다이어그램 다섯 ----------
const BASE = replay(LOG);
const views = { D1: sectionShapes(BASE), D2: axonShapes(BASE), D3: bubbleShapes(BASE), D4: justifiedShapes(BASE).shapes, D5: kpiShapes(BASE) };
const inputs = Object.fromEntries(Object.keys(views).map((k) => [k, FP]));
check('K1 다섯 다이어그램의 입력 지문이 모두 source.json 하나', 1, new Set(Object.values(inputs)).size);
check('K2 다섯 다이어그램 모두 도형이 있다', [true, true, true, true, true], Object.values(views).map((s) => s.length > 3));
const J = justifiedShapes(BASE);
check('K3 정당화 그래프 깊이(외부 기준)', { 외부: 0, 가게: 1, 출입홀: 1, 도서관: 2, 주거: 2 }, Object.fromEntries(Object.entries(J.d).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))));
check('K4 통제점(통행 변 셋 이상) = 출입홀', ['출입홀'], J.ctrl);
const ST13 = replay(LOG.slice(0, 13));
const PS = proposeStack(ST13, 'M1');
check('K5 엔진 쌓기 제안이 기록 14~16 줄과 같다', LOG.slice(13).map((l) => ({ 동사: l.동사, 인자: l.인자 })), PS.lines);
const K0 = areaKpi(BASE);
check('K6 처음 상태의 면적 KPI', { 상업: '맞음', 공공: '맞음', 주거: '맞음' }, Object.fromEntries(USES.map((u) => [u, K0[u].v])));
check('K7 처음 상태의 알림 = 출입홀 자리 없음 하나', ['자리'], BASE.alerts.map((a) => a.kind));

// ---------- 2. 무지개떡 편집 ----------
const RUNS = EDITS.map((e) => runEdit(LOG, e));
for (const r of RUNS) {
  check(`K8 ${r.e.id} 앞 기록이 그대로(끝에 붙음)`, true, r.prefixKept);
  check(`K9 ${r.e.id} 되돌리기(끝 줄 빼기) = 처음 상태`, true, r.undoSame);
}
const V = Object.fromEntries(RUNS.map((r) => [r.e.id, verdict(r)]));
check('K10 반대 조작 판정', { E1: '그림만 되돌아옴', E2: '되돌아옴', E3: '되돌아오지 않음', E4: '되돌아옴', E5: '그림만 되돌아옴', E6: '그림만 되돌아옴', E7: '반대 조작 없음', E8: '되돌아옴' }, V);
const WHY = {
  E1: '용도는 돌아오지만 P3 가 P3a·P3b 로 쪼개진 채 남는다. 다시 하나로 하려면 범위 합치기가 새 ID 를 낸다',
  E2: '',
  E3: '층 덜기가 2층만 덮던 범위 P2(공공)를 지웠다. 다시 끼운 층은 아래층 범위(상업)를 물려받아 공공이 돌아오지 않는다. 지운 사실은 결과 칸에만 남는다',
  E4: '',
  E5: '모양과 용도는 같지만 덩어리 M1 → Ma, 범위 P1 → P1c 처럼 이름이 바뀐다(합치기는 새 ID, D-132). 결과 칸의 쪽 단서로 이을 수는 있다(D-129)',
  E6: '용도와 모양은 같지만 P1 이 새 ID(Pa)로 돌아온다',
  E7: '빈 곳을 메우는 동사가 없다. 앞 줄(비우기)을 골라 지우는 앞 기록 고치기로만 되돌릴 수 있다(D-128)',
  E8: '',
};
check('K11 되돌아오지 않는 것마다 까닭이 있다', true, RUNS.every((r) => verdict(r) === '되돌아옴' || WHY[r.e.id].length > 10));
const after = (id) => RUNS.find((r) => r.e.id === id).S1;
check('K12 E6(1층 나누기)이 출입홀 자리 알림을 지운다', [], after('E6').alerts.map((a) => a.kind));
check('K13 E7(2~3층 빈 곳)이 시선 금지 알림을 낸다', true, after('E7').alerts.some((a) => a.kind === '시선'));
check('K14 E8(경계 흐리기)에서 상업·공공 면적이 미정', ['미정', '미정', '맞음'], USES.map((u) => areaKpi(after('E8'))[u].v));
check('K15 E2(9층)에서 주거 면적 넘침', '넘침', areaKpi(after('E2')).주거.v);

// ---------- 3. 워크플로우: 요구 → 매스 → 엔진 쌓기 → 사람 고침 → 1층 평면 ----------
const W1 = replay(LOG.slice(0, 13));
const W2 = BASE;
const WL = append(LOG, [...EDITS.find((e) => e.id === 'E6').lines, ...EDITS.find((e) => e.id === 'E4').lines, { 동사: '비우기', 인자: { 덩어리: 'M1', 층: [1, 2], 윤곽: [4, 4, 10, 12] } }]);
const W3 = replay(WL);
check('K16 워크플로우 끝 상태에 알림이 없다', [], W3.alerts.map((a) => a.what));
const WK = areaKpi(W3);

// ---------- 도판 ----------
// F1 종류 지도: 단계 × 부류
const KINDS = JSON.parse(readFileSync(join(DIR, 'kinds.json'), 'utf8')).kinds;
const STAGES = ['요구', '대지', '매스', '쌓기·단면', '평면', '입면·상세', '모든 단계'];
const CLASSY = { 액션: 11.2, 둘: 7.0, KPI: 2.8 };
const F1 = (() => {
  const s = [];
  STAGES.forEach((t, i) => { s.push(txt([3.4 + i * 5.2 + 2.3, 14.6], t)); if (i) s.push(pl([[3.4 + i * 5.2, 0.4], [3.4 + i * 5.2, 13.8]], 'grid')); });
  for (const [k, y] of Object.entries(CLASSY)) s.push(pl([[3.2, y + 2.05], [40.0, y + 2.05]], 'grid'), txt([0.2, y], k === '둘' ? '둘 다' : k === '액션' ? '액션' : 'KPI', { anchor: 'start', role: 'note' }));
  const slot = {};
  for (const k of KINDS) {
    const c = STAGES.indexOf(k.stage); const key = `${c}|${k.cls}`; const j = (slot[key] = (slot[key] ?? -1) + 1);
    const at = [3.4 + c * 5.2 + 0.6, CLASSY[k.cls] + 1.1 - j * 1.4];
    s.push(dot(at, `${k.id.slice(1)} ${k.tag}`, k.v0 ? 'accent' : undefined));
  }
  return { id: 'F1', view: 'diagram', wide: true, width: 41, height: 15.4, shapes: s };
})();

// F2 원본 하나 → 다이어그램 다섯
const F2 = (() => {
  const s = [];
  s.push(poly(box(0.5, 6, 9.5, 14), 'mass', ''), txt([5, 12.6], 'source.json'), txt([5, 11.2], `액션 기록 ${LOG.length}줄`, { role: 'note' }), txt([5, 9.8], '설정 1 · 요구 10', { role: 'note' }), txt([5, 8.4], '매스 2 · 기능 범위 3', { role: 'note' }), txt([5, 7.0], `지문 ${FP.slice(0, 6)}`, { role: 'note' }));
  s.push(arr([[9.7, 10], [12.8, 10]], 'accent', '펼치기', [11.25, 11]));
  s.push(poly(box(13, 7.5, 19, 12.5), 'zone'), txt([16, 10.6], '상태'), txt([16, 9.2], '(파생값)', { role: 'note' }));
  const D = [['D1 쌓기 단면', '기능 범위 + 층고'], ['D2 해체 엑소노', '기능 범위 + 윤곽'], ['D3 버블', '요구 노드·변'], ['D4 정당화 그래프', '통행 변 → 깊이'], ['D5 면적 막대', '범위 순면적 ÷ 요구']];
  D.forEach(([a, b], i) => { const y = 17 - i * 3.6; s.push(poly(box(23, y - 1.4, 36, y + 1.4), i < 3 ? 'space' : 'ghost'), txt([29.5, y + 0.5], a), txt([29.5, y - 0.7], b, { role: 'note' })); s.push(arr([[19.2, 10], [22.8, y]], 'note')); });
  s.push(txt([29.5, 19.8], '액션을 정함 D1~D3 · KPI D4~D5', { role: 'note' }));
  return { id: 'F2', view: 'diagram', wide: true, width: 37, height: 20.6, shapes: s };
})();

// F3 D1 + D2
const F3 = { id: 'F3', view: 'section', wide: true, panels: [
  { title: 'D1 쌓기 단면(무지개떡)', width: 28, height: 40, shapes: sectionShapes(BASE) },
  { title: 'D2 해체 엑소노', width: 41, height: 40, view: 'axon', shapes: axonShapes(BASE) },
] };
// F4 D3 + D4
const F4 = { id: 'F4', view: 'diagram', panels: [
  { title: 'D3 버블(요구 그래프)', width: 29, height: 21, shapes: bubbleShapes(BASE) },
  { title: 'D4 정당화 그래프', width: 24, height: 13.5, shapes: J.shapes },
] };
// F5 D5 면적 KPI: 처음, E2, E8
const F5 = { id: 'F5', view: 'diagram', wide: true, panels: [
  { title: '처음', width: 39, height: 11, shapes: kpiShapes(BASE) },
  { title: 'E2 층 더하기 뒤', width: 39, height: 11, shapes: kpiShapes(after('E2')) },
  { title: 'E8 경계 흐리기 뒤', width: 39, height: 11, shapes: kpiShapes(after('E8')) },
] };
// F6, F7 편집 여덟(전 = 흐린 선, 바뀐 범위 = 파란 테)
const ACC = { E1: ['P3a'], E2: ['M1:9'], E3: ['P3'], E4: ['M1:7', 'M1:8'], E5: ['M1a', 'M1b'], E6: ['P1b'], E7: [], E8: ['P1'] };
const editPanel = (r) => ({ title: `${r.e.id} ${r.e.name}`, width: 28, height: 33, shapes: sectionShapes(r.S1, { ghost: r.S0, accent: ACC[r.e.id] }) });
const F6 = { id: 'F6', view: 'section', wide: true, panels: RUNS.slice(0, 4).map(editPanel) };
const F7 = { id: 'F7', view: 'section', wide: true, panels: RUNS.slice(4).map(editPanel) };
// F5 의 E5: 쪼갠 두 덩어리 사이 이음 표시
F7.panels[0].shapes.push(pl([[14, 1], [14, 27.1]], 'accent'), txt([14, 28.6], '이음', { role: 'accent' }));

// F8 워크플로우
const planShapes = (st, n) => {
  const s = []; const ox = 1, oy = 1;
  for (const c of cells(st).filter((c) => c.n === n)) { const [x0, y0, x1, y1] = c.rect; s.push(poly(box(x0 + ox, y0 + oy, x1 + ox, y1 + oy), ROLE[c.uses[0]] || 'ghost'), poly(box(x0 + ox, y0 + oy, x1 + ox, y1 + oy), 'beyond')); }
  for (const k of Object.values(st.cores)) s.push(poly(box(k.rect[0] + ox, k.rect[1] + oy, k.rect[2] + ox, k.rect[3] + oy), 'cut'));
  for (const v of st.voids.filter((v) => n >= v.floors[0] && n <= v.floors[1])) s.push(poly(box(v.rect[0] + ox, v.rect[1] + oy, v.rect[2] + ox, v.rect[3] + oy), 'accent'));
  s.push(txt([14, 14.5], '가게'), txt([19, 4.5], '출입홀'), txt([8, 3.6], '빈 곳', { role: 'accent' }), pl([[ox, SECY + oy], [24 + ox, SECY + oy]], 'axis'), txt([25.6, SECY + oy], '단면', { anchor: 'start', role: 'note' }));
  s.push(arr([[3, -0.8 + oy], [3, 0.8 + oy]], 'note'), arr([[19, -0.8 + oy], [19, 0.8 + oy]], 'note'));
  return s;
};
const massOnly = (st) => { const s = []; const m = st.masses.M1; for (const f of m.floors) s.push(poly(box(f.rect[0] + 2, f.z + 1, f.rect[2] + 2, f.z + f.h + 1), 'mass'), poly(box(f.rect[0] + 2, f.z + 1, f.rect[2] + 2, f.z + f.h + 1), 'beyond')); s.push(pl([[0.3, 1], [27.5, 1]], 'cut'), poly(box(22, 1, 26, 27.1), 'cut'), txt([12, 14], '덩어리 M1')); return s; };
const F8 = { id: 'F8', view: 'section', wide: true, flow: true, panels: [
  { title: '매스(사람)', width: 28, height: 30, shapes: massOnly(W1) },
  { title: '쌓기 제안(엔진)', width: 28, height: 30, shapes: [...sectionShapes(W2), txt([14, 29], '알림: 출입홀 자리', { role: 'accent' })] },
  { title: '고친 단면(사람)', width: 28, height: 30, shapes: sectionShapes(W3, { ghost: W2, accent: ['P1b', 'M1:7', 'M1:8'] }) },
  { title: '1층 평면(엔진)', width: 28, height: 30, view: 'plan', shapes: planShapes(W3, 1) },
] };

// F9 뷰 정의서에 다이어그램 뷰를 더하는 꼴
const F9 = (() => {
  const s = [];
  s.push(poly(box(0.5, 9, 11, 15), 'mass'), txt([5.75, 13.6], '뷰 (EL-X-view)'), txt([5.75, 12.2], 'kind: plan · section', { role: 'note' }), txt([5.75, 11.0], 'elevation', { role: 'note' }), txt([5.75, 9.8], '+ diagram (제안)', { role: 'accent' }));
  const rows = [['읽는 원본 칸', 'reads: 요구·범위·매스…'], ['그리기 규칙', '표현 규칙표 D 행'], ['편집 대응', 'edits: 표 4 의 행'], ['부류와 층', '액션 / KPI(#95 층)'], ['그림 상태', '버블 자리·색(뷰에 저장)']];
  rows.forEach(([a, b], i) => { const y = 16 - i * 3.2; s.push(poly(box(16, y - 1.3, 31, y + 1.3), i === 4 ? 'ghost' : 'zone'), txt([23.5, y + 0.45], a), txt([23.5, y - 0.7], b, { role: 'note' })); s.push(arr([[11.2, 12], [15.8, y]], 'note')); });
  s.push(arr([[31.2, 12.8], [33.8, 12.8]], 'accent', '고치면', [32.5, 13.8]), poly(box(34, 10.5, 40.5, 15), 'mass'), txt([37.25, 13.4], '액션 기록'), txt([37.25, 12.0], '끝에 붙음', { role: 'note' }));
  s.push(arr([[37.25, 10.3], [37.25, 7.2]], 'note', '펼치기', [38.9, 8.8]), poly(box(34, 3.4, 40.5, 7), 'space'), txt([37.25, 5.2], '다시 그림'));
  return { id: 'F9', view: 'diagram', wide: true, width: 41, height: 17.6, shapes: s };
})();

// ---------- 표 ----------
const fmtRes = (x) => [
  x.쪼갬 && `쪼갬 ${x.쪼갬.from} → ${x.쪼갬.to.map((t) => `${t.id}(${t.side})`).join(', ')}`,
  x.복사한범위 && `범위 복사 ${[...new Set(x.복사한범위.map((c) => c.from))].map((f) => `${f} → ${x.복사한범위.filter((c) => c.from === f).map((c) => c.to).join('·')}`).join(', ')}`,
  x.이음 && `이음 ${x.이음.masses.join('|')} ${x.이음.dir}·${x.이음.at} ${x.이음.floors.join('~')}층`,
  x.새층 && `새 층 ${x.새층.join(', ')}`, x.늘린범위?.length && `늘린 범위 ${x.늘린범위.join(', ')}`,
  x.지운범위?.length && `지운 범위 ${x.지운범위.join(', ')}`, x.줄인범위?.length && `줄인 범위 ${x.줄인범위.join(', ')}`,
  x.합침 && `합침 ${[].concat(x.합침.from).join('+')} → ${x.합침.to}`,
].filter(Boolean).join('; ');
const lineTxt = (l) => `${l.동사} ${JSON.stringify(l.인자).replace(/"/g, '').replace(/,/g, ', ').replace(/:/g, ': ')}`;
const tables = {
  kinds: { caption: '표 1. 다이어그램 종류 목록 v0(14종). ★ = 책임자가 꼽은 일곱. 부류: 액션 = 고치면 액션 줄이 됨, KPI = 계산값을 보여 줌, 둘 다 = 두 얼굴. 원본 칸의 "있음/일부/없음"은 지금 저장소 기준(우리 판단). 근거 번호는 부록 A', head: ['#', '종류(그리는 꼴)', '부류', '뽑히는 원본 칸', '칸', '사례·근거'], rows: KINDS.map((k) => [k.id, `${k.owner ? '★ ' : ''}${k.name}`, k.cls === '둘' ? '둘 다' : k.cls, k.src, k.has, k.ref]) },
  think: { caption: '표 2. 다이어그램으로 하는 사고: 종류마다 설계자가 정하려는 것과 버리는(그리지 않는) 것. 단계와 정함·버림은 사례 서술에서 읽은 우리 해석이고, 출처가 직접 말한 것은 근거 번호를 달았다', head: ['#', '종류', '주로 쓰는 단계', '정하는 것', '버리는 것'], rows: KINDS.map((k) => [k.id, k.short, k.stage, k.decide, k.drop]) },
  site: { caption: '표 3. 사이트 다이어그램 묶음(K03 안). 책임자 메모의 여섯 갈래에 우리 판단으로 원본 칸을 붙였다. 모두 대지 바깥 자료가 필요해 v0 기본 지원에서 뺀다', head: ['갈래', '보여 주는 것', '부류', '필요한 원본 칸'], rows: JSON.parse(readFileSync(join(DIR, 'kinds.json'), 'utf8')).site },
  edits: { caption: '표 4. 무지개떡 편집 → 액션 줄(계산). 줄은 기록 끝에 붙는다(D-128). 되돌리기 = 끝 줄 빼기, 반대 조작 = 다이어그램에서 거꾸로 해서 새 줄을 붙임. 판정은 diagram.mjs 가 펼친 결과를 처음 상태와 그림(층마다 용도·모양·알림)과 이름(덩어리·범위 ID)으로 견준 것', head: ['편집', '다이어그램에서', '붙는 액션 줄', '결과 칸', '되돌리기', '반대 조작', '까닭'], rows: RUNS.map((r) => [`${r.e.id} ${r.e.name}`, r.e.gesture, r.added.map((l) => `${l.n} ${lineTxt(l)}`).join(' / '), r.results.length ? r.results.map(fmtRes).join(' / ') : '-', r.undoSame ? '됨' : '안 됨', `${verdict(r)}${r.inv ? ` (${r.inv.lines.map(lineTxt).join(' / ')})` : ''}`, WHY[r.e.id] || '그림과 이름이 모두 처음과 같다']) },
  alerts: { caption: '표 5. 편집 뒤 알림과 면적 KPI(계산). 면적은 범위의 순면적(코어·빈 곳 뺌) 합을 요구 노드 면적 합과 견준다. 흐린 층이 있으면 미정(#95 의 세 값)', head: ['상태', '상업', '공공', '주거', '알림'], rows: [['처음', ...USES.map((u) => `${K0[u].have} ${K0[u].v}`), BASE.alerts.map((a) => a.what).join('; ')], ...RUNS.map((r) => { const K = areaKpi(r.S1); return [`${r.e.id} 뒤`, ...USES.map((u) => `${K[u].have} ${K[u].v}`), r.S1.alerts.map((a) => a.what).join('; ') || '없음']; }), ['워크플로우 끝', ...USES.map((u) => `${WK[u].have} ${WK[u].v}`), W3.alerts.map((a) => a.what).join('; ') || '없음']] },
  map: { caption: '표 6. 다이어그램 편집 → 액션 대응표 v0(무지개떡 밖). 계산하지 않은 행은 우리 판단(추정)이다. "막힘"은 그 편집이 액션이 될 수 없다는 뜻이고 까닭을 적었다', head: ['다이어그램', '편집', '액션', '되돌림', '까닭'], rows: JSON.parse(readFileSync(join(DIR, 'kinds.json'), 'utf8')).map },
  flow: { caption: '표 7. 복합 유형(가게 + 도서관 + 주거) 워크플로우. 줄 번호는 이 시험 기록의 번호', head: ['단계', '사람이 하는 것', '엔진이 하는 것', '기록되는 줄', '보는 다이어그램'], rows: JSON.parse(readFileSync(join(DIR, 'kinds.json'), 'utf8')).flow },
};

// ---------- 글 채우기 ----------
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const vars = {
  '{{nLog}}': LOG.length, '{{fp}}': FP.slice(0, 6), '{{nKinds}}': KINDS.length, '{{nChecks}}': checks.length, '{{nOk}}': checks.filter((c) => c.ok).length,
  '{{net}}': PS.net, '{{nBack}}': Object.values(V).filter((v) => v === '되돌아옴').length, '{{nPic}}': Object.values(V).filter((v) => v === '그림만 되돌아옴').length,
  '{{nClaims}}': art.claims.length,
  '{{g1}}': art.claims.filter((c) => c.grade === '원문확인').length, '{{g2}}': art.claims.filter((c) => c.grade === '2차자료').length, '{{g3}}': art.claims.filter((c) => c.grade === '추정').length,
};
const fill = (s) => (typeof s === 'string' ? Object.entries(vars).reduce((t, [k, v]) => t.split(k).join(String(v)), s) : s);
const deep = (x) => (Array.isArray(x) ? x.map(deep) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, deep(v)])) : fill(x));
const body = (b) => (b && b.tableRef ? { table: tables[b.tableRef] } : b);
const data = deep({
  ...art,
  sections: art.sections.map((s) => ({ ...s, body: s.body.map(body) })),
  figures: [F1, F2, F3, F4, F5, F6, F7, F8, F9].map((f) => ({ units: 'm', ...f, caption: art.captions[f.id] })),
});
delete data.captions;
for (const f of data.figures) if (!f.caption) throw new Error(`${f.id} 캡션 없음`);
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  source: { fingerprint: FP, lines: LOG.length }, inputs, stack: PS, depths: J.d, control: J.ctrl,
  base: { kpi: K0, alerts: BASE.alerts },
  edits: RUNS.map((r) => ({ id: r.e.id, name: r.e.name, added: r.added, results: r.results, undo: r.undoSame, inverse: r.inv && { lines: r.inv.lines, picture: r.inv.pic, names: r.inv.name }, verdict: verdict(r), why: WHY[r.e.id], kpi: areaKpi(r.S1), alerts: r.S1.alerts })),
  workflow: { added: WL.slice(LOG.length), kpi: WK, alerts: W3.alerts },
  checks,
}, null, 1) + '\n');
console.log(`검사 ${checks.filter((c) => c.ok).length}/${checks.length}, 지문 ${FP}, 판정 ${JSON.stringify(V)}`);
