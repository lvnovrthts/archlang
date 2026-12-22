#!/usr/bin/env node
// #92 복합 유형 v0 의 계산과 data.json 생성.
// 사용법: node research/reports/2026-12-22-composite-types/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-22-composite-types
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FUNCS, ACCESS, judge, PLANS, checkPlan, accessFloor, budget, WMIN, BACK, ROOMD, FLOORS, ZONE, byId, evaluate, r2, OUT } from './cells.mjs';
import { solve as solve90, compare as compare90 } from '../2026-12-19-function-type-axes/plans.mjs';
import { m1, m2, m3 } from './mixed.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, want, got) => { const ok = JSON.stringify(want) === JSON.stringify(got); checks.push({ name, ok }); if (!ok) { console.error(`실패: ${name}\n  기대 ${JSON.stringify(want)}\n  실제 ${JSON.stringify(got)}`); process.exitCode = 1; } };

// ---------- 1. 조합표 ----------
const CELLS = FUNCS.flatMap((f) => ACCESS.map((a) => judge(f, a)));
const cell = (f, a) => CELLS.find((c) => c.f === f && c.a === a);
const count = (v, key = 'v') => CELLS.filter((c) => c[key] === v).length;
check('칸 16개', 16, CELLS.length);
check('막힌 칸마다 까닭이 한 줄 이상', true, CELLS.filter((c) => c.v === '막힘').every((c) => c.why.length >= 1));
check('좁혀진 칸마다 까닭이 한 줄 이상', true, CELLS.filter((c) => c.v === '좁혀짐').every((c) => c.why.length >= 1));
check('직접 열은 모두 정의로 막힘', [true, true, true, true], FUNCS.map((f) => cell(f.k, '직접').v === '막힘' && cell(f.k, '직접').why[0].kind === '정의'));
check('편복도와 중복도 칸의 판정이 같다(요구 그래프에 방위가 없다)', true, FUNCS.every((f) => JSON.stringify(cell(f.k, '편복도').why) === JSON.stringify(cell(f.k, '중복도').why)));
check('다세대 네 값의 손님 접면 = 접면 없음', [true, true, true, true], FUNCS.map((f) => evaluate(byId[f.id]).손님접면 === '접면 없음'));

// ---------- 2. 접근 값을 #89 판정식으로 다시 읽기 ----------
const accRead = Object.fromEntries(ACCESS.map((a) => [a.k, [accessFloor(a.k, 7.2, 9.6).v.access, accessFloor(a.k, 13.2, 6.0).v.access]]));
for (const a of ACCESS) check(`#89 read(): ${a.k} 시험 층이 ${a.k} 로 읽힌다(폭 7.2·13.2)`, [a.k, a.k], accRead[a.k]);

// ---------- 3. 평면 대조 ----------
const PC = Object.fromEntries(Object.keys(PLANS).map((k) => [k, checkPlan(PLANS[k])]));
for (const [k, r] of Object.entries(PC)) {
  check(`${k}: 실 조각 겹침 0`, 0, r.S.overlap);
  check(`${k}: 요구와 어긋남 0`, [], r.bad.map((b) => `${b.id || `${b.a}-${b.b}`}:${b.verdict}`));
  check(`${k}: 단위 문이 공용 복도에 열린다`, true, r.entryOk);
}
check('a편: 평면에서 다시 계산하면 공용 겹만 바뀐다', ['공용겹'], PC.a편.changed);
for (const k of ['c편', 'c중', 'd편']) check(`${k}: 평면에서 다시 계산한 기능 값이 그대로`, [], PC[k].changed);
// #90 코어 직접 평면 넷을 다시 돌린다(선행 계산 재현)
const skipStair = (e) => e.a === OUT && e.b === '계단실';
const H90 = Object.fromEntries(FUNCS.map((f) => { const S = solve90(f.id); return [f.k, { S, bad: compare90(byId[f.id], S, skipStair).bad }]; }));
for (const f of FUNCS) check(`#90 ${f.id} 평면(${f.k} × 코어 직접): 요구와 어긋남 0`, 0, H90[f.k].bad.length);
// 공용거실이 뒤 띠로 늘어난 비율(a편, c편): 폭 1.5 m 이하 조각의 면적 몫
const strip = (P, room) => { const rs = P.rooms[room]; const tot = rs.reduce((s, [x0, y0, x1, y1]) => s + (x1 - x0) * (y1 - y0), 0); const thin = rs.filter(([x0, y0, x1, y1]) => Math.min(x1 - x0, y1 - y0) <= 1.5).reduce((s, [x0, y0, x1, y1]) => s + (x1 - x0) * (y1 - y0), 0); return r2(thin / tot); };
const stripA = strip(PLANS.a편, 'LDK'), stripC = strip(PLANS.c편, '공용거실');

// 민감도: 취침 최소 폭 2.4 → 2.5, 같은 면적(69.12㎡)으로 묶으면
const sens = (() => { const o = WMIN.취침; WMIN.취침 = 2.5; const r = FUNCS.map((f) => [f.k, judge(f, ACCESS[1]).fc.need, judge(f, ACCESS[1]).fc.have]); WMIN.취침 = o; return r; })();
const sameArea = FUNCS.map((f) => { const B = budget(f); return [f.k, r2(B.need * B.dmin)]; });

// ---------- 4. 섞인 건물 ----------
const M1 = m1(), M2 = m2(), M3 = m3();
check('M1: 판 조각 = 판, 탑 조각 = 점', ['판', '점'], [M1.v.판.윤곽, M1.v.탑.윤곽]);
check('M1: 건물 전체로 읽으면 탑의 점·세움이 사라진다', true, M1.v.전체.윤곽 !== '점' && M1.v.전체.높이비 !== '세움');
check('M1: 이음 벽 길이 = 판 깊이 9.5 m', 9.5, M1.jLen);
check('M2: 전체 단면 = 기단과 탑, 조각은 그대로 쌓기', ['기단과 탑', '그대로 쌓기', '그대로 쌓기'], [M2.sec.전체, M2.sec.기단, M2.sec.탑]);
check('M2: 1층 평면이 요구와 어긋남 0(로비가 가게를 거치지 않는다)', 0, M2.C.bad.length);
check('M3: 1층 평면이 X1 요구와 어긋남 0', [], M3.C.bad.map((b) => b.id || `${b.a}-${b.b}`));
check('M3: 전체 = 단위 섞임, 조각 = 한 기능', ['단위 섞임', '한 기능', '한 기능'], [M3.v.전체.섞임, M3.v.가게.섞임, M3.v.주거.섞임]);

// ---------- 도판 도구 ----------
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points: points.map((p) => p.map(r2)), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role) => ({ kind: 'polyline', points: points.map((p) => p.map(r2)), role });
const txt = (at, text, o = {}) => ({ kind: 'text', at: at.map(r2), text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const arr = (points, role = 'accent', text) => ({ kind: 'arrow', points: points.map((p) => p.map(r2)), role, ...(text ? { text } : {}) });
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const GHOST = /^(옆집|맞은세대)/;

function planShapes(S, { shared = [], at = {}, label = (n) => n, ox = 0, oy = 0, core = [] } = {}) {
  const { P, E, doors, wins } = S;
  const sh = ([x, y]) => [x + ox, y + oy];
  const out = [];
  for (const [nm, rs] of Object.entries(P.rooms)) for (const r of rs) out.push(poly(box(...r).map(sh), GHOST.test(nm) ? 'ghost' : core.includes(nm) ? 'mass' : shared.includes(nm) ? 'zone' : 'space'));
  const t = 0.1;
  for (const e of E) {
    const ends = e.pair.split('|');
    if (ends.every((x) => x === OUT || GHOST.test(x))) continue;
    const [p, q] = e.seg;
    if (e.kind === 'virtual') { out.push(pl([p, q].map(sh), 'ghost')); continue; }
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; const nv = [-u[1] * t, u[0] * t];
    const gaps = [...doors.filter((d) => d.e === e.id).map((d) => [d.s, d.s + d.w]), ...wins.filter((d) => d.e === e.id).map((d) => [d.s, d.s + d.w, 'win'])].sort((a, b) => a[0] - b[0]);
    const pt = (s, k = 0) => [p[0] + u[0] * s + nv[0] * k, p[1] + u[1] * s + nv[1] * k];
    let s0 = -t;
    const quad = (a, b) => out.push(poly([pt(a, -1), pt(b, -1), pt(b, 1), pt(a, 1)].map(sh), 'cut'));
    for (const [a, b, w] of gaps) { quad(s0, a); s0 = b; if (w) out.push(pl([pt(a, -1), pt(b, -1)].map(sh), 'opening'), pl([pt(a, 1), pt(b, 1)].map(sh), 'opening')); }
    quad(s0, L + t);
  }
  for (const d of doors) {
    const rs = P.rooms[d.into]; const mid = [d.p[0] + d.u[0] * (d.s + d.w / 2), d.p[1] + d.u[1] * (d.s + d.w / 2)];
    let nv = [-d.u[1], d.u[0]]; const probe = [mid[0] + nv[0] * 0.2, mid[1] + nv[1] * 0.2];
    if (!rs || !rs.some(([x0, y0, x1, y1]) => probe[0] > x0 && probe[0] < x1 && probe[1] > y0 && probe[1] < y1)) nv = [-nv[0], -nv[1]];
    const h = [d.p[0] + d.u[0] * d.s, d.p[1] + d.u[1] * d.s];
    const arc = []; for (let k = 0; k <= 6; k++) { const a = (k / 6) * (Math.PI / 2); arc.push([h[0] + d.w * (d.u[0] * Math.cos(a) + nv[0] * Math.sin(a)), h[1] + d.w * (d.u[1] * Math.cos(a) + nv[1] * Math.sin(a))]); }
    out.push(pl(arc.map(sh), 'note'), pl([h, arc[6]].map(sh), 'opening'));
  }
  for (const [nm, rs] of Object.entries(P.rooms)) {
    const [x0, y0, x1, y1] = rs[0];
    const name = label(nm); if (!name) continue;
    out.push(txt(sh(at[nm] || [(x0 + x1) / 2, (y0 + y1) / 2]), name, GHOST.test(nm) ? { role: 'note' } : {}));
  }
  return out;
}
const lab = (n) => n.replace(/^욕실(\d|[A-C])?$/, '욕').replace(/^옆집\d$/, '').replace('공용거실', '공용거실').replace('맞은세대', '맞은 세대');

// F1 조합표
const F1 = (() => {
  const S = [];
  const cw = 3.2, x0 = 2.6, top = 10.6, rh = 2.3;
  ACCESS.forEach((a, j) => S.push(txt([x0 + cw * j + cw / 2, top + 0.45], a.k)));
  FUNCS.forEach((f, i) => {
    const y1 = top - rh * i, y0 = y1 - rh;
    S.push(txt([1.25, (y0 + y1) / 2 + 0.25], `${f.k}`, { size: 'l' }), txt([1.25, (y0 + y1) / 2 - 0.55], f.name.replace('방을 나눠 쓰는 집', '나눠 쓰는 집')));
    ACCESS.forEach((a, j) => {
      const c = cell(f.k, a.k), xa = x0 + cw * j;
      S.push(poly(box(xa + 0.06, y0 + 0.06, xa + cw - 0.06, y1 - 0.06), c.v === '섬' ? 'zone' : c.v === '좁혀짐' ? 'space' : 'mass'));
      const sub = c.v === '막힘' ? c.why[0].kind : c.v === '좁혀짐' ? `폭 ≥ ${c.fc.wNeed}` : c.tight ? '빠듯' : '';
      S.push(txt([xa + cw / 2, (y0 + y1) / 2 + (sub ? 0.3 : -0.1)], c.v));
      if (sub) S.push(txt([xa + cw / 2, (y0 + y1) / 2 - 0.55], sub));
    });
  });
  return { id: 'F1', view: 'diagram', width: 15.6, height: 11.4, shapes: S };
})();

// F2 외기 예산 막대
const F2 = (() => {
  const S = [], x0 = 3.2, k = 0.85;
  const X = (m) => x0 + m * k;
  FUNCS.forEach((f, i) => {
    const B = budget(f), y = 7.2 - i * 1.7;
    S.push(txt([1.6, y + 0.1], `${f.k} 방 ${B.nExt}개`));
    S.push(poly(box(X(0), y - 0.35, X(B.need), y + 0.35), 'mass'), txt([X(B.need) + 0.3, y - 0.12], `${B.need} m`, { anchor: 'start' }));
  });
  S.push(pl([[X(7.2), 0.6], [X(7.2), 8.3]], 'accent'), txt([X(7.2), 8.7], '한 면 7.2'));
  S.push(pl([[X(12.9), 0.6], [X(12.9), 8.3]], 'axis'), txt([X(12.9), 8.7], '두 면 12.9'));
  S.push(pl([[X(0), 0.6], [X(15), 0.6]], 'note'));
  for (const m of [0, 5, 10, 15]) S.push(txt([X(m), 0.05], `${m}`));
  return { id: 'F2', view: 'diagram', width: 16.6, height: 9.2, shapes: S };
})();

// F3 c 를 세 접근에, F4 a·d 를 한 면 접근에
const H3S = H90.c.S;
const F3 = {
  id: 'F3', view: 'plan', wide: true,
  panels: [
    { title: 'c × 코어 직접(#90)', width: 9.2, height: 15.0, shapes: [...planShapes(H3S, { shared: ['계단실', '현관', '공용거실', '욕실1', '욕실2'], label: (n) => (n === '계단실' ? '계단' : lab(n)), at: { 공용거실: [5.1, 1.9], 욕실1: [5.1, 5.1], 욕실2: [6.5, 5.1], 계단실: [7.2, 12.6] } }), txt([8.2, 1.5], '옆집', { role: 'note' })] },
    { title: 'c × 편복도', width: 15.9, height: 15.0, shapes: [...planShapes(PC.c편.S, { ox: 1.35, oy: 0.2, shared: ['복도', '현관', '공용거실', '욕실1', '욕실2'], label: lab, at: { 공용거실: [6.6, 2.0], 복도: [6.6, 6.75] } }), txt([1.35 + 6.6, 9.2], '바깥(복도 쪽)', { role: 'note' })] },
    { title: 'c × 중복도', width: 15.9, height: 15.0, shapes: planShapes(PC.c중.S, { ox: 1.35, oy: 0.2, shared: ['복도', '현관', '공용거실', '욕실1', '욕실2'], label: lab, at: { 공용거실: [6.6, 2.0], 복도: [6.6, 6.75], 맞은세대: [6.6, 8.4] } }) },
  ],
};
const F4 = {
  id: 'F4', view: 'plan',
  panels: [
    { title: 'a × 편복도(단위 읽기)', width: 13.7, height: 8.4, shapes: planShapes(PC.a편.S, { ox: 1.3, oy: 0.2, shared: ['복도'], label: lab, at: { LDK: [7.05, 2.0], 복도: [5.55, 6.75], 현관: [10.35, 4.6] } }) },
    { title: 'd × 편복도', width: 11.6, height: 8.4, shapes: planShapes(PC.d편.S, { ox: 1.3, oy: 0.2, shared: ['복도'], label: (n) => lab(n), at: { 복도: [4.5, 7.35] } }) },
  ],
};

// F5 걸러내기 흐름
const F5 = (() => {
  const S = [];
  const stage = [['16칸', '기능 4 × 접근 4'], ['공용 겹', `정의로 막힘 ${count('막힘')}`], ['외기 방 수', `치수로 좁힘 ${count('좁혀짐')}`], ['손님 길', '걸 것 없음']];
  stage.forEach(([a, b], i) => { const x = 0.3 + i * 4.1; S.push(poly(box(x, 2.2, x + 3.3, 4.6), i ? 'mass' : 'zone'), txt([x + 1.65, 3.75], a), txt([x + 1.65, 2.85], b)); if (i < 3) S.push(arr([[x + 3.35, 3.4], [x + 4.05, 3.4]])); });
  S.push(txt([8.3, 1.0], `남은 칸: 섬 ${count('섬')} · 좁혀짐 ${count('좁혀짐')}`));
  return { id: 'F5', view: 'diagram', width: 16.6, height: 5.2, shapes: S };
})();

// F6 M1 판 + 탑
const F6 = (() => {
  const S = [];
  const ox = 0.5, oy = 4.2;
  for (const r of [...M1.slab.rooms, ...M1.tower.rooms]) {
    const p = r.poly.map(([x, y]) => [x + ox, y + oy]);
    S.push(poly(p, r.use === '세대' ? 'space' : ['계단실', '승강로'].includes(r.use) ? 'cut' : r.use === '홀' ? 'zone' : 'mass'));
    if (r.use === '세대') S.push(pl([...p, p[0]], 'beyond'));
  }
  for (const [p, q] of M1.joint) S.push(pl([[p[0] + ox, p[1] + oy], [q[0] + ox, q[1] + oy]], 'accent'));
  S.push(txt([16 + ox, -1.6 + oy], '판 (계단실형)'), txt([40 + ox, -5.0 + oy], '탑 (탑상형)'), txt([31.6 + ox, 11.4 + oy], '이음 벽'));
  const sec = [poly(box(0.5, 0, 32.1, 14.5), 'mass'), poly(box(32.1, 0, 49, 43.5), 'mass'), pl([[-0.5, 0], [50, 0]], 'cut'), pl([[32.1, 0], [32.1, 14.5]], 'accent'), txt([16.3, 7.0], '판 5층'), txt([40.5, 22], '탑 15층'), txt([25.5, 17.5], '이음은 1~5층만')];
  for (let k = 1; k < 15; k++) sec.push(pl([[k < 5 ? 0.5 : 32.1, k * 2.9], [49, k * 2.9]], 'grid'));
  return { id: 'F6', view: 'plan', wide: true, panels: [{ title: '기준층 평면', width: 50, height: 21.5, shapes: S }, { title: '긴 방향 단면', width: 50, height: 44, view: 'section', shapes: sec }] };
})();

// F7 M2 기단과 탑
const F7 = (() => {
  const plan = planShapes(M2.S, { ox: 0.5, oy: 1.0, shared: ['로비'], core: ['코어'] });
  plan.push(pl([[10.5, 1.0], [10.5, 15], [26.5, 15], [26.5, 1.0]], 'accent'), txt([18.5, 16.5], '위층 탑의 자리'), txt([20.5, 0.2], '길', { role: 'note' }));
  const H = 4.2 * 3;
  const sec = [poly(box(0.5, 0, 40.5, H), 'mass'), poly(box(10.5, H, 26.5, H + 8 * 2.9), 'mass'), poly(box(12.5, 0, 18.5, H + 8 * 2.9), 'cut'), pl([[-0.5, 0], [41.5, 0]], 'cut'), pl([[0.5, H], [10.5, H]], 'accent'), pl([[26.5, H], [40.5, H]], 'accent'), txt([5.5, H / 2], '기단 3층'), txt([33.5, H / 2], '가게'), txt([22.5, H + 12], '탑 8층'), txt([33.5, H + 1.2], '기단 지붕')];
  return { id: 'F7', view: 'plan', wide: true, panels: [{ title: '1층 평면', width: 41.5, height: 17.4, shapes: plan }, { title: '단면', width: 41.5, height: 36.5, view: 'section', shapes: sec }] };
})();

// F8 M3 아래 가게 + 위 주거
const F8 = (() => {
  const plan = planShapes(M3.S, { ox: 0.6, oy: 1.0, core: ['계단실'], label: (n) => n, at: { 카페홀: [2.5, 4.0], 계단실: [6.1, 3.2] } });
  plan.push(txt([4.2, 0.2], '길', { role: 'note' }));
  const sec = [];
  const g = 4.0, fh = 2.9;
  sec.push(poly(box(0.6, 0, 12.6, g), 'mass'), poly(box(0.6, g, 12.6, g + 3 * fh), 'space'), poly(box(0.6, 0, 6.0, g + 3 * fh), 'zone'), pl([[-0.4, 0], [13.6, 0]], 'cut'), pl([[6.0, g], [12.6, g]], 'accent'));
  for (let k = 1; k <= 3; k++) sec.push(pl([[0.6, g + k * fh], [12.6, g + k * fh]], 'beyond'), txt([9.3, g + (k - 0.5) * fh], `${k + 1}층 집`));
  sec.push(txt([9.3, g / 2], '카페'), txt([3.3, g + 1.5 * fh], '계단실'), txt([3.3, 0.6], '길에서'));
  return { id: 'F8', view: 'plan', panels: [{ title: '1층 평면', width: 8.4, height: 13.6, shapes: plan }, { title: '깊이 방향 단면', width: 14.2, height: 13.6, view: 'section', shapes: sec }] };
})();

// ---------- 글 ----------
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const cellRows = FUNCS.map((f) => [`${f.k} ${f.name}`, ...ACCESS.map((a) => { const c = cell(f.k, a.k); return c.v === '섬' ? `섬${c.tight ? '(빠듯)' : ''}` : `${c.v}: ${c.why.map((w) => `${w.kind}, ${w.text}`).join('; ')}${c.unit !== c.v ? ` (단위 읽기: ${c.unit})` : ''}`; })]);
const planRows = [
  ...FUNCS.map((f) => [`${f.k} × 코어 직접 (#90 ${f.id})`, '#90 그림 3', `${H90[f.k].bad.length}`, '-', '#90 과 같음']),
  ...Object.entries(PC).map(([k, r]) => [`${k[0]} × ${PLANS[k].acc}`, `${PLANS[k].W} × ${PLANS[k].D} m, ${r.unitArea}㎡`, `${r.bad.length}`, r.entryOk ? '예' : '아니오', r.changed.length ? r.changed.join(', ') + ' 바뀜' : '그대로']),
];
const vars = {
  '{{nSit}}': count('섬'), '{{nNar}}': count('좁혀짐'), '{{nBlk}}': count('막힘'), '{{unitSit}}': count('섬', 'unit'), '{{unitNar}}': count('좁혀짐', 'unit'),
  '{{stripA}}': Math.round(stripA * 100), '{{stripC}}': Math.round(stripC * 100), '{{m1h}}': M1.v.전체.높이비, '{{m1o}}': M1.v.전체.윤곽, '{{m1j}}': M1.v.전체.잇기, '{{jLen}}': M1.jLen, '{{roof}}': M2.roof,
  '{{sensC}}': sens.find((s) => s[0] === 'c')[1], '{{sameB}}': sameArea.find((s) => s[0] === 'b')[1], '{{nClaims}}': art.claims.length, '{{nChecks}}': checks.length,
  '{{g1}}': art.claims.filter((c) => c.grade === '원문확인').length, '{{g2}}': art.claims.filter((c) => c.grade === '2차자료').length, '{{g3}}': art.claims.filter((c) => c.grade === '추정').length,
};
const fill = (s) => (typeof s === 'string' ? Object.entries(vars).reduce((t, [k, v]) => t.split(k).join(String(v)), s) : s);
const deep = (x) => (Array.isArray(x) ? x.map(deep) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, deep(v)])) : fill(x));
const tables = {
  cells: { caption: '표 1. 기능 값 4 × 접근 값 4 조합표(계산). 막힘·좁혀짐의 까닭은 자리(공용 겹, 외기 방 수)와 종류(정의, 치수, 요구)로 적었다. "빠듯"은 외기 예산의 여유가 0.5 m 미만', head: ['기능 값', ...ACCESS.map((a) => a.k)], rows: cellRows },
  plans: { caption: '표 2. 시험 평면 대조(계산). 어긋남 = #65 규칙으로 본 요구 변·면적의 어긋남 수(계단실 변은 공용 겹 자리에서 따로 봄). 다시 계산 = 평면의 통행에서 #90 아홉 축을 다시 잰 결과', head: ['칸', '크기', '어긋남', '단위 문 → 복도', '다시 계산'], rows: planRows },
  m: { caption: '표 4. 섞인 건물 셋을 조각마다, 그리고 건물 하나로 읽은 값(계산)', head: ['건물', '조각', '읽은 값'], rows: [
    ['판 + 탑', '판', Object.entries(M1.v.판).map(([k, v]) => `${k} ${v}`).join(', ')], ['', '탑', Object.entries(M1.v.탑).map(([k, v]) => `${k} ${v}`).join(', ')], ['', '건물 하나', Object.entries(M1.v.전체).map(([k, v]) => `${k} ${v}`).join(', ')],
    ['기단 + 탑', '기단 / 탑', `단면 ${M2.sec.기단} / ${M2.sec.탑}`], ['', '건물 하나', `단면 ${M2.sec.전체}`],
    ['가게 + 주거', '가게', Object.entries(M3.v.가게).map(([k, v]) => `${k} ${v}`).join(', ')], ['', '주거', Object.entries(M3.v.주거).map(([k, v]) => `${k} ${v}`).join(', ')], ['', '건물 하나', Object.entries(M3.v.전체).map(([k, v]) => `${k} ${v}`).join(', ')],
  ] },
};
const body = (b) => (b && b.tableRef ? { table: tables[b.tableRef] } : b);
const data = deep({
  ...art,
  sections: art.sections.map((s) => ({ ...s, body: s.body.map(body) })),
  figures: [F1, F2, F3, F4, F5, F6, F7, F8].map((f) => ({ units: 'm', ...f, caption: art.captions[f.id] })),
});
delete data.captions;
for (const f of data.figures) if (!f.caption) throw new Error(`${f.id} 캡션 없음`);
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  params: { WMIN, BACK, ROOMD, FLOORS, ZONE },
  cells: CELLS.map(({ f, a, v, unit, why, sp, fc, tight }) => ({ f, a, v, unit, tight, why, share: sp, facade: fc })),
  accessRead: accRead, plans: Object.fromEntries(Object.entries(PC).map(([k, r]) => [k, { area: r.S.area, bad: r.bad, entryOk: r.entryOk, changed: r.changed, before: r.before, after: r.after }])),
  strip: { a편: stripA, c편: stripC }, sensitivity: { 취침폭2_5: sens, sameArea }, mixed: { M1: { v: M1.v, jLen: M1.jLen }, M2: { sec: M2.sec, bad: M2.C.bad, roof: M2.roof }, M3: { v: M3.v, bad: M3.C.bad } },
  checks,
}, null, 1) + '\n');
console.log(`검사 ${checks.filter((c) => c.ok).length}/${checks.length}, 섬 ${count('섬')} 좁혀짐 ${count('좁혀짐')} 막힘 ${count('막힘')}`);
