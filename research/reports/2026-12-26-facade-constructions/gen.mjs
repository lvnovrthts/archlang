#!/usr/bin/env node
// #138 도판과 표 생성: 재료·구법 짝 아홉(M1~M9)을 데이터로 적고, 같은 창 하나를 구법마다 그린 입면+단면(F1~F3),
// 입면 한 장을 재료 셋으로 바꿔 그린 도판(F4), 줄눈 맞춤 전후(F5), 두께와 창 깊이(F6), 코어와 모듈(F7)을 만든다.
// 줄눈이 창과 모서리에 맞는지, 어중간한 조각이 남는지 검사(K1~K3)하고 results.json 에 적는다.
// 엔진이 아니다. 보고서 도판 파이프라인이다. 외부 의존성 없음.
// 사용법: node research/reports/2026-12-26-facade-constructions/gen.mjs  (그 뒤 scripts/report/build.mjs)
// 좌표는 m, y 위쪽이 +. 입면은 밖에서 본 것, 단면은 왼쪽이 밖이다. 볕은 왼쪽 위 45도(#134 와 같음).
// 겹의 두께·단위·줄눈·창 깊이는 출처가 있는 값을 예로 고른 시험값이다. 제품 추천이 아니다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 1000) / 1000;
const rect = (x0, y0, x1, y1) => [[r2(x0), r2(y0)], [r2(x1), r2(y0)], [r2(x1), r2(y1)], [r2(x0), r2(y1)]];
const poly = (points, role, o = {}) => ({ kind: 'polygon', points, role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, size: 's', role: 'note', ...o });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: [[r2(a[0]), r2(a[1])], [r2(b[0]), r2(b[1])]], offset, ...(t ? { text: t } : {}) });
const EPS = 1e-6;

// ---------- 재료·구법 짝 아홉 ----------
// layers: 밖 → 안. kind: cut(절단 채움) / ins(단열, 회색) / gap(공기층, 그리지 않음) / thin(얇은 판, 선)
// grid: 줄눈 격자. sx·sy 는 단위(줄눈 포함), joint 는 줄눈 폭. mode: grid(격자) / rows(가로 줄만) / band(창 줄에서 가로 줄눈) / panel(판 테두리만) / none
// d: 겉면에서 유리까지(창 깊이). snap: 창 가장자리를 맞출 격자 [x 간격, y 간격] (null 이면 맞추지 않음)
export const PAIRS = [
  { id: 'M1', name: '노출 콘크리트(내단열)', short: '노출 콘크리트', layers: [['콘크리트', 0.2, 'cut'], ['단열', 0.1, 'ins'], ['석고보드', 0.0125, 'thin']],
    unit: '거푸집 판 0.6 × 1.2(유로폼), 일본식 0.9 × 1.8', joint: '판 이음 선(폭 없음) + 폼타이 구멍 격자', grid: { mode: 'grid', sx: 0.6, sy: 1.2, joint: 0 }, ties: true,
    snap: [0.6, 0.6], d: 0.15, refs: 'C1~C5', grade: '2차자료·추정', note: '판 이음과 타이 구멍이 곧 줄눈이다. 창은 판 반 장(0.6)에 맞춘다' },
  { id: 'M2', name: '치장 벽돌 공간쌓기 + RC', short: '치장 벽돌', layers: [['벽돌', 0.09, 'cut'], ['공기층', 0.05, 'gap'], ['단열', 0.1, 'ins'], ['RC 벽', 0.2, 'cut']],
    unit: '벽돌 0.19 × 0.057(+줄눈 0.01) → 단위 0.2 × 0.067', joint: '0.01 모르타르 줄눈, 가로 줄눈이 층을 센다', grid: { mode: 'rows', sx: 0.2, sy: 0.067, joint: 0.01 },
    snap: [0.2, 0.067], d: 0.19, refs: 'C6~C10', grade: '원문확인·2차자료', note: '창 머리에 인방(세워 쌓기 띠)을 둔다' },
  { id: 'M3', name: '석재 판 건식(앵커) + RC', short: '석재 판', layers: [['석재', 0.03, 'cut'], ['공기층', 0.04, 'gap'], ['단열', 0.1, 'ins'], ['RC 벽', 0.2, 'cut']],
    unit: '판 0.6 × 0.75(예), 두께 0.03', joint: '0.008 막힌 줄눈 또는 열린 줄눈', grid: { mode: 'grid', sx: 0.6, sy: 0.75, joint: 0.008 },
    snap: [0.6, 0.75], d: 0.15, refs: 'C11~C13', grade: '2차자료·추정', note: '창 둘레는 석재를 꺾어 넣어(되돌림) 두께를 보인다' },
  { id: 'M4', name: '금속 판(알루미늄 복합판) + RC', short: '금속 판', layers: [['금속 판', 0.004, 'thin'], ['하지·공기층', 0.06, 'gap'], ['단열', 0.1, 'ins'], ['RC 벽', 0.2, 'cut']],
    unit: '판 폭 1.0~2.0, 길이 2.0~6.0(제조사 예), 두께 0.004', joint: '0.008~0.01 줄눈, 창 머리·창대 줄에서 가로 줄눈', grid: { mode: 'band', sx: 1.2, joint: 0.01 },
    snap: [1.2, null], d: 0.12, refs: 'C14~C16', grade: '원문확인(제조사 예)·추정', note: '판 폭은 주문으로 바꿀 수 있어 판이 창을 따른다' },
  { id: 'M5', name: '커튼월(유닛)', short: '커튼월', layers: [['유리·멀리언', 0.2, 'cw']],
    unit: '유닛 한 층 높이 × 폭 1.2~1.5', joint: '멀리언 선(겉 폭 0.05~0.076), 층마다 유닛 이음', grid: { mode: 'cw', sx: 1.2, joint: 0.06 },
    snap: [1.2, null], d: 0.05, refs: 'C17~C19', grade: '원문확인', note: '창이 따로 없다. 시야 유리와 스팬드럴의 경계가 창이다' },
  { id: 'M6', name: '외단열 미장(ETICS)', short: '외단열 미장', layers: [['미장', 0.008, 'thin'], ['단열', 0.15, 'ins'], ['RC 벽', 0.2, 'cut']],
    unit: '단열판은 보이지 않음', joint: '보이는 줄눈 없음. 신축 줄눈은 꼭 둔다', grid: { mode: 'none' },
    snap: null, d: 0.18, refs: 'C20~C24', grade: '원문확인·추정', note: '창은 단열 면에 두고 창 둘레(측면·머리·창대)도 단열한다' },
  { id: 'M7', name: '압출성형 시멘트 판 + RC', short: '시멘트 판', layers: [['시멘트 판', 0.06, 'cut'], ['공기층', 0.04, 'gap'], ['단열', 0.1, 'ins'], ['RC 벽', 0.2, 'cut']],
    unit: '가로 판 높이 0.6, 길이 ~5.0(예)', joint: '가로 줄눈 0.01, 세로 이음은 창 옆과 판 끝', grid: { mode: 'rows', sy: 0.6, joint: 0.01 },
    snap: [null, 0.6], d: 0.15, refs: 'C25, C26', grade: '원문확인(얇은 판 예)·추정', note: '창 높이가 판 높이의 배수가 된다' },
  { id: 'M8', name: '목재 사이딩(경골목구조)', short: '목재 사이딩', layers: [['사이딩', 0.02, 'cut'], ['통기층', 0.02, 'gap'], ['합판', 0.012, 'cut'], ['샛기둥·단열', 0.14, 'ins'], ['석고보드', 0.0125, 'thin']],
    unit: '판 노출 0.15(겹침 0.032 이상)', joint: '겹친 판의 그늘 선, 모서리판과 창 둘레판', grid: { mode: 'rows', sy: 0.15, joint: 0 }, casing: 0.09,
    snap: [null, 0.15], d: 0.07, refs: 'C27~C29', grade: '원문확인·추정', note: '창 머리 높이를 판 치수에 맞춘다' },
  { id: 'M9', name: '건축 프리캐스트 콘크리트 판', short: 'PC 판', layers: [['PC 판', 0.15, 'cut'], ['단열', 0.1, 'ins'], ['석고보드', 0.0125, 'thin']],
    unit: '판 한 층 높이 × 베이 폭(예 3.6 × 3.0)', joint: '0.019 이하 실런트 줄눈, 판 테두리에만', grid: { mode: 'panel', joint: 0.019 },
    snap: null, d: 0.12, refs: 'C30, C31', grade: '원문확인·추정', note: '창은 판 안에 뚫는다. 줄눈은 커튼월 줄눈과 맞춘다' },
];
const thick = (p) => r2(p.layers.reduce((s, l) => s + l[1], 0));

// ---------- 창 맞추기 ----------
// 창 가장자리 [x0,x1] [y0,y1] 를 격자에 맞춘다. 가장 가까운 격자 선, 같으면 원래 크기에 가까운 쪽, 그래도 같으면 작은 창
function snap1(a, b, step) {
  if (!step) return [a, b];
  const near = (v) => { const lo = Math.floor(v / step + EPS) * step, hi = Math.ceil(v / step - EPS) * step; return lo === hi ? [lo] : [lo, hi]; };
  let best = null;
  for (const p of near(a)) for (const q of near(b)) {
    if (q - p < step - EPS) continue;
    const key = [Math.abs(p - a) + Math.abs(q - b), Math.abs((q - p) - (b - a)), q - p];
    if (!best || key[0] < best.key[0] - EPS || (Math.abs(key[0] - best.key[0]) < EPS && (key[1] < best.key[1] - EPS || (Math.abs(key[1] - best.key[1]) < EPS && key[2] < best.key[2])))) best = { p, q, key };
  }
  return [r2(best.p), r2(best.q)];
}
const snapWin = (w, s) => (s ? { x: snap1(w.x[0], w.x[1], s[0]), y: snap1(w.y[0], w.y[1], s[1]) } : { x: [...w.x], y: [...w.y] });

// ---------- 그늘 빗금 ----------
// 사각형 안에 45도 선(y = x + c)을 step 간격으로 긋는다
function hatchRect(x0, y0, x1, y1, step = 0.04) {
  const out = []; if (x1 - x0 < 0.005 || y1 - y0 < 0.005) return out;
  for (let c = Math.ceil((y0 - x1) / step) * step; c <= y1 - x0; c += step) {
    const ax = Math.max(x0, y0 - c), bx = Math.min(x1, y1 - c);
    if (bx - ax > 0.004) out.push(line([[ax, ax + c], [bx, bx + c]], 'note'));
  }
  return out;
}

// ---------- 줄눈 선 ----------
// 사각 면 [X0,Y0,X1,Y1] 에 격자 줄눈을 긋되 창(구멍)들 안은 뺀다
function segsMinusHoles(P0, P1, holes) {
  // 가로 또는 세로 선분만
  let iv = [[0, 1]];
  const horiz = Math.abs(P0[1] - P1[1]) < EPS;
  for (const h of holes) {
    const [hx0, hy0, hx1, hy1] = h;
    if (horiz) { const y = P0[1]; if (y <= hy0 + EPS || y >= hy1 - EPS) continue; const t0 = (hx0 - P0[0]) / (P1[0] - P0[0]), t1 = (hx1 - P0[0]) / (P1[0] - P0[0]); iv = iv.flatMap(([a, b]) => [[a, Math.min(b, Math.min(t0, t1))], [Math.max(a, Math.max(t0, t1)), b]].filter(([p, q]) => q - p > 1e-4)); }
    else { const x = P0[0]; if (x <= hx0 + EPS || x >= hx1 - EPS) continue; const t0 = (hy0 - P0[1]) / (P1[1] - P0[1]), t1 = (hy1 - P0[1]) / (P1[1] - P0[1]); iv = iv.flatMap(([a, b]) => [[a, Math.min(b, Math.min(t0, t1))], [Math.max(a, Math.max(t0, t1)), b]].filter(([p, q]) => q - p > 1e-4)); }
  }
  const at = (t) => [P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t];
  return iv.map(([a, b]) => [at(a), at(b)]);
}
const range = (a, b, s) => { const o = []; for (let v = a; v <= b + EPS; v += s) o.push(r2(v)); return o; };

// 면의 줄눈 선 목록(겉에서 본 것). holes = 창·문 [x0,y0,x1,y1]. 반환: { lines: [[P0,P1]], xs, ys }
function jointLines(p, face, holes, opt = {}) {
  const [X0, Y0, X1, Y1] = face, g = p.grid, L = [];
  const add = (P0, P1) => { for (const s of segsMinusHoles(P0, P1, holes)) L.push(s); };
  let xs = [], ys = [];
  if (g.mode === 'grid') { xs = range(X0, X1, g.sx); ys = range(Y0, Y1, g.sy); }
  if (g.mode === 'rows') { ys = range(Y0, Y1, g.sy); }
  if (g.mode === 'band' || g.mode === 'cw') {
    xs = opt.xs ?? range(X0, X1, g.sx);
    ys = [...new Set([Y0, Y1, ...(opt.floors ?? []), ...holes.flatMap((h) => [h[1], h[3]])])].filter((y) => y >= Y0 - EPS && y <= Y1 + EPS).sort((a, b) => a - b);
  }
  if (g.mode === 'panel') { xs = opt.xs ?? [X0, X1]; ys = opt.floors ?? [Y0, Y1]; }
  for (const y of ys) if (y > Y0 + EPS && y < Y1 - EPS) add([X0, y], [X1, y]);
  for (const x of xs) if (x > X0 + EPS && x < X1 - EPS) {
    if (g.mode === 'grid' && g.stagger) continue;
    add([x, Y0], [x, Y1]);
  }
  return { lines: L, xs, ys };
}

// ---------- 같은 창 하나: 입면 + 단면 ----------
const PW = 3.6, PH = 3.0, WIN = { x: [1.2, 2.4], y: [0.9, 2.4] }, S0 = 4.3;
function windowPanel(p) {
  const out = [], w = snapWin(WIN, p.snap), [wx0, wx1] = w.x, [wy0, wy1] = w.y, d = p.d, T = thick(p);
  const hole = [wx0, wy0, wx1, wy1];
  // 입면: 면 윤곽(왼쪽 끝이 건물 모서리), 줄눈, 유리, 창틀, 그늘
  out.push(line([[0, -0.2], [0, PH]], 'beyond'), line([[0, PH], [PW, PH]], 'ghost'), line([[-0.3, 0], [PW + 0.2, 0]], 'beyond'));
  if (p.grid.mode === 'cw') {
    // 커튼월: 스팬드럴(불투명)과 시야 유리, 멀리언 덮개
    out.push(poly(rect(0, 0, PW, wy0), 'mass'), poly(rect(0, wy1, PW, PH), 'mass'));
    out.push(poly(rect(0, wy0, PW, wy1), 'space'));
    const xs = range(0, PW, p.grid.sx), half = p.grid.joint / 2;
    for (const x of xs) { const a = Math.max(0, x - half), b = Math.min(PW, x + half); out.push(poly(rect(a, 0, b, PH), 'beyond')); out.push(...hatchRect(b, wy0, Math.min(PW, b + d), wy1)); }
    for (const y of [wy0, wy1]) { out.push(poly(rect(0, y - half, PW, y + half), 'beyond')); out.push(...hatchRect(0, y - half - d, PW, y - half)); }
  } else {
    const { lines } = jointLines(p, [0, -0.2, PW, PH], [hole]);
    for (const [a, b] of lines) out.push(line([a, b], 'beyond'));
    if (p.ties) for (const x of range(0, PW, 0.6)) for (const y of range(0.3, PH, 0.6)) if (x > EPS && x < PW - EPS && !(x > wx0 - EPS && x < wx1 + EPS && y > wy0 - EPS && y < wy1 + EPS)) out.push({ kind: 'circle', at: [x, y], r: 0.03, role: 'beyond' });
    if (p.grid.mode === 'panel') out.push(line([[PW, -0.2], [PW, PH]], 'beyond'));
    out.push(poly(rect(wx0, wy0, wx1, wy1), 'space'));
    const fr = 0.06; // 창틀 겉 폭
    out.push(poly(rect(wx0, wy0, wx1, wy1), 'opening'), poly(rect(wx0 + fr, wy0 + fr, wx1 - fr, wy1 - fr), 'opening'));
    out.push(line([[(wx0 + wx1) / 2, wy0 + fr], [(wx0 + wx1) / 2, wy1 - fr]], 'opening'));
    // 창 둘레 그늘: 위와 왼쪽에 폭 d
    out.push(...hatchRect(wx0, wy1 - d, wx1, wy1), ...hatchRect(wx0, wy0, wx0 + d, wy1 - d));
    if (p.id === 'M2') { // 인방: 세워 쌓기 띠
      out.push(poly(rect(wx0 - 0.1, wy1, wx1 + 0.1, wy1 + 0.19), 'beyond'));
      for (const x of range(wx0 - 0.1, wx1 + 0.1, 0.067)) out.push(line([[x, wy1], [x, wy1 + 0.19]], 'beyond'));
    }
    if (p.casing) { // 창 둘레판과 모서리판: 0.02 내밀어 오른쪽 아래로 그늘
      const c = p.casing, pr = 0.02;
      out.push(poly(rect(wx0 - c, wy0 - c, wx1 + c, wy1 + c), 'beyond'), poly(rect(0, -0.2, c, PH), 'beyond'));
      out.push(...hatchRect(wx1 + c, wy0 - c - pr, wx1 + c + pr, wy1 + c - pr), ...hatchRect(wx0 - c + pr, wy0 - c - pr, wx1 + c + pr, wy0 - c));
      out.push(...hatchRect(c, -0.2, c + pr, PH - pr));
    }
    if (p.id === 'M6') out.push(poly(rect(wx0 - 0.03, wy0 - 0.04, wx1 + 0.03, wy0), 'beyond'), ...hatchRect(wx0 - 0.03 + 0.03, wy0 - 0.07, wx1 + 0.06, wy0 - 0.04));
    if (p.id === 'M3') out.push(...hatchRect(wx0 - 0.0, wy0 - 0.03, wx1 + 0.03, wy0)); // 창대 돌 0.03 내밂
  }
  // 단면: 창 가운데를 세로로 자른 것. 왼쪽이 밖
  const Yb = -0.2, Yt = PH;
  const spans = [[Yb, wy0], [wy1, Yt]];
  if (p.grid.mode === 'cw') {
    out.push(line([[S0, Yb], [S0, Yt]], 'cut'));             // 유리(스팬드럴 포함)
    out.push(poly(rect(S0, wy0 - 0.03, S0 + 0.2, wy0 + 0.03), 'beyond'), poly(rect(S0, wy1 - 0.03, S0 + 0.2, wy1 + 0.03), 'beyond'));
    out.push(poly(rect(S0 - 0.05, Yb, S0, Yt), 'beyond'));    // 멀리언 덮개(너머)
    out.push(poly(rect(S0 + 0.3, Yb, S0 + 0.85, 0), 'cut'), poly(rect(S0 + 0.3, PH - 0.2, S0 + 0.85, PH), 'cut'));
    out.push(poly(rect(S0 + 0.2, Yb, S0 + 0.3, 0), 'mass'), poly(rect(S0 + 0.2, PH - 0.2, S0 + 0.3, PH), 'mass')); // 층 사이 막음
  } else {
    let x = S0;
    for (const [name, t, kind] of p.layers) {
      for (const [a, b] of spans) {
        if (kind === 'cut') out.push(poly(rect(x, a, x + t, b), 'cut'));
        if (kind === 'ins') out.push(poly(rect(x, a, x + t, b), 'mass'));
        if (kind === 'thin') out.push(line([[x + t / 2, a], [x + t / 2, b]], 'cut'));
      }
      x += t;
    }
    // 바닥판: 벽 안쪽 면에서 안으로
    const inner = S0 + T;
    out.push(poly(rect(inner, Yb, inner + 0.55, 0), 'cut'), poly(rect(inner, PH - 0.2, inner + 0.55, PH), 'cut'));
    // 창: 유리 선과 위아래 틀
    const g = S0 + d;
    out.push(line([[g, wy0], [g, wy1]], 'opening'), poly(rect(g - 0.02, wy0, g + 0.05, wy0 + 0.06), 'beyond'), poly(rect(g - 0.02, wy1 - 0.06, g + 0.05, wy1), 'beyond'));
    // 창 측면(너머): 창 깊이만큼 물러난 면
    out.push(line([[S0, wy0], [g - 0.02, wy0]], 'beyond'), line([[S0, wy1], [g - 0.02, wy1]], 'beyond'));
  }
  out.push(dim([S0, Yb], [S0 + T, Yb], -0.22, T.toFixed(2)));
  out.push(text([S0 - 0.15, PH - 0.15], '밖', { anchor: 'end' }), text([S0 + T + 0.6, 1.5], '안'));
  return { shapes: out, win: w, T };
}

function windowFigure(id, ids, caption) {
  const panels = ids.map((mid) => {
    const p = PAIRS.find((q) => q.id === mid), r = windowPanel(p);
    p._win = r.win;
    const ww = r2(r.win.x[1] - r.win.x[0]), wh = r2(r.win.y[1] - r.win.y[0]);
    return { title: `${p.id} ${p.short} · 두께 ${r.T.toFixed(2)} · 창 깊이 ${p.d.toFixed(2)} · 창 ${ww.toFixed(2)} × ${wh.toFixed(2)}`, width: 5.6, height: 3.95, shapes: r.shapes.map((s) => shift(s, 0.35, 0.85)) };
  });
  return { id, view: 'elevation', wide: true, caption, panels };
}
function shift(s, dx, dy) {
  const o = { ...s };
  if (o.points) o.points = o.points.map(([x, y]) => [r2(x + dx), r2(y + dy)]);
  if (o.at) o.at = [r2(o.at[0] + dx), r2(o.at[1] + dy)];
  if (o.labelAt) o.labelAt = [r2(o.labelAt[0] + dx), r2(o.labelAt[1] + dy)];
  return o;
}

// ---------- 입면 한 장을 재료 셋으로 ----------
// 3층, 폭 12.0, 층높이 3.0, 난간 0.6. 설계 의도(공칭) 창과 문
const BW = 12.0, FH = 3.0, NF = 3, PAR = 0.6, BH = NF * FH + PAR;
const NOMINAL = [
  { x: [1.2, 2.4], y: [0.9, 2.4], f: 0 }, { x: [5.1, 6.9], y: [0, 2.4], f: 0, door: true }, { x: [9.6, 10.8], y: [0.9, 2.4], f: 0 },
  ...[1, 2].flatMap((f) => [{ x: [1.2, 2.4], y: [0.9, 2.4], f }, { x: [4.8, 7.2], y: [0.9, 2.4], f }, { x: [9.6, 10.8], y: [0.9, 2.4], f }]),
];
const absWin = (w) => ({ ...w, y: [w.y[0] + w.f * FH, w.y[1] + w.f * FH] });

// 재료 셋의 줄눈 체계(F4). 벽돌·석재는 격자에 창을 맞추고, 금속 판은 판 폭 1.5 격자에 창을 맞춘다
const F4MAT = [
  { key: 'brick', p: 'M2', grid: { mode: 'rows', sx: 0.2, sy: 0.067 }, snapX: 0.2, snapY: 0.067, unitX: 0.2, unitY: 0.067 },
  { key: 'stone', p: 'M3', grid: { mode: 'grid', sx: 0.6, sy: 0.75 }, snapX: 0.6, snapY: 0.75, unitX: 0.6, unitY: 0.75 },
  { key: 'metal', p: 'M4', grid: { mode: 'band', sx: 1.5 }, snapX: 1.5, snapY: null, unitX: 1.5, unitY: null },
];

// 층마다 창을 맞춘다. 문은 바닥(0)을 지킨다
function layoutWins(m, how) {
  return NOMINAL.map((w) => {
    if (how === 'none') return absWin(w);
    // 입면 가운데 축에 놓인 것은 가운데를 지킨다: 폭을 (2 × 단위)의 배수로, 같으면 큰 쪽
    const c = (w.x[0] + w.x[1]) / 2, centered = Math.abs(c - BW / 2) < EPS;
    let sx = snap1(w.x[0], w.x[1], m.snapX);
    if (centered && m.snapX) { const u = 2 * m.snapX, n = Math.max(1, Math.round((w.x[1] - w.x[0]) / u + 1e-9)); sx = [r2(c - n * u / 2), r2(c + n * u / 2)]; }
    let y = [...w.y];
    if (m.snapY) { // 층 바닥에서 센 격자. 벽돌은 층높이 3.0 = 45켜
      const base = w.f * FH;
      const ys = w.door ? [0, snap1(0, w.y[1], m.snapY)[1]] : snap1(w.y[0], w.y[1], m.snapY);
      y = ys.map((v) => r2(v));
      void base;
    }
    return absWin({ ...w, x: sx, y });
  });
}

// 판 폭을 창에서 나누는 길(F5 c): 창 사이 벽 구간마다 판 수 n = ceil(구간 / 최대 폭), 폭 = 구간 / n
function splitXs(wins, maxW) {
  const edges = [...new Set([0, BW, ...wins.flatMap((w) => w.x)])].sort((a, b) => a - b);
  const xs = [0];
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i], b = edges[i + 1], n = Math.max(1, Math.ceil((b - a) / maxW - EPS));
    for (let k = 1; k <= n; k++) xs.push(r2(a + (b - a) * k / n));
  }
  return [...new Set(xs)].sort((a, b) => a - b);
}

// 검사: 줄눈 선 xs(세로)와 가로 줄 ys 로 판 조각을 세고, 창 가장자리가 줄눈 위에 있는지 본다
// K1: 창·문의 좌우 가장자리가 세로 줄눈 위에 있다(가로 줄 체계는 위아래). K2: 단위의 절반보다 좁은 조각이 없다. K3: 모서리(양 끝)에서 판이 온장이다
function check(m, wins, xs, ys) {
  const ux = m.unitX, uy = m.unitY;
  const onX = (v) => !ux || (xs ? xs.some((x) => Math.abs(x - v) < 0.002) : Math.abs(v / ux - Math.round(v / ux)) < 0.002 / ux);
  const onY = (v) => !uy || Math.abs(v / uy - Math.round(v / uy)) < 0.01;
  let k1 = 0, k1n = 0;
  for (const w of wins) { for (const v of w.x) { k1n++; if (onX(v)) k1++; } if (uy) for (const v of w.y) { if (v < EPS) continue; k1n++; if (onY(v - Math.floor(v / FH + EPS) * FH)) k1++; } }
  // 조각: 각 층 창 줄(창대~창머리)에서 가로로 판 조각을 센다
  const slivers = [];
  if (ux) {
    const gx = xs ?? range(0, BW, ux);
    for (let f = 0; f < NF; f++) {
      const row = wins.filter((w) => w.y[0] < (f + 1) * FH - EPS && w.y[1] > f * FH + EPS);
      const cuts = [...new Set([...gx, ...row.flatMap((w) => w.x)])].sort((a, b) => a - b);
      for (let i = 0; i < cuts.length - 1; i++) {
        const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2;
        if (row.some((w) => mid > w.x[0] && mid < w.x[1])) continue; // 창 안
        const wd = r2(b - a);
        if (wd < ux * 0.5 - EPS) slivers.push({ f, a, b, wd });
      }
    }
  }
  const unitsOK = ux ? Math.abs(BW / ux - Math.round(BW / ux)) < 1e-6 : true;
  return { k1: `${k1}/${k1n}`, k1ok: k1 === k1n, slivers, k3: unitsOK };
}

function elevationShapes(m, wins, opt = {}) {
  const p = PAIRS.find((q) => q.id === m.p), out = [], T = thick(p), d = p.d;
  out.push(poly(rect(0, 0, BW, BH), 'ghost'));
  out.push(line([[-0.4, 0], [BW + 0.4, 0]], 'beyond'), line([[0, 0], [0, BH], [BW, BH], [BW, 0]], 'beyond'));
  const holes = wins.map((w) => [w.x[0], w.y[0], w.x[1], w.y[1]]);
  const pp = { ...p, grid: m.grid };
  let jl;
  if (m.grid.mode === 'rows') { // 벽돌: 가로 줄눈만(켜 0.067), 그리기는 3켜마다 하나(0.2) — 줄이 너무 촘촘해서
    jl = jointLines({ ...pp, grid: { mode: 'rows', sy: 0.2 } }, [0, 0, BW, BH], holes);
  } else jl = jointLines(pp, [0, 0, BW, BH], holes, { xs: opt.xs, floors: range(0, NF * FH, FH) });
  for (const [a, b] of jl.lines) out.push(line([a, b], 'beyond'));
  for (const w of wins) {
    const [x0, x1] = w.x, [y0, y1] = w.y;
    out.push(poly(rect(x0, y0, x1, y1), 'space'), poly(rect(x0, y0, x1, y1), 'opening'));
    out.push(...hatchRect(x0, y1 - d, x1, y1, 0.12), ...hatchRect(x0, y0, x0 + d, y1 - d, 0.12));
    if (m.key === 'brick') out.push(poly(rect(x0 - 0.1, y1, x1 + 0.1, y1 + 0.19), 'beyond'));
  }
  // 어중간한 조각 표시
  for (const s of opt.slivers ?? []) {
    const row = wins.filter((w) => w.y[0] < (s.f + 1) * FH - EPS && w.y[1] > s.f * FH + EPS);
    const y0 = Math.min(...row.map((w) => w.y[0])), y1 = Math.max(...row.map((w) => w.y[1]));
    out.push(poly(rect(s.a, y0, s.b, y1), 'zone'));
  }
  // 평면 띠(2층 창 높이에서 자름): 겉면 y=-0.9, 안쪽으로 두께 T
  const yf = -0.9, w2 = wins.filter((w) => w.f === 1).sort((a, b) => a.x[0] - b.x[0]);
  const cuts = [0, ...w2.flatMap((w) => w.x), BW];
  for (let i = 0; i < cuts.length; i += 2) out.push(poly(rect(cuts[i], yf - T, cuts[i + 1], yf), 'cut'));
  for (const w of w2) out.push(line([[w.x[0], yf - d], [w.x[1], yf - d]], 'opening'));
  return out;
}

function f4() {
  const res = {};
  const panels = F4MAT.map((m) => {
    const wins = layoutWins(m, 'snap');
    const c = check(m, wins, null, null);
    res[m.key] = { ...c, wins: wins.map((w) => ({ x: w.x, y: w.y, f: w.f })) };
    const p = PAIRS.find((q) => q.id === m.p);
    return { title: `${p.short} · 단위 ${m.unitX}${m.unitY ? ' × ' + m.unitY : ''} · 두께 ${thick(p).toFixed(2)} · 창 깊이 ${p.d.toFixed(2)}`, width: 12.8, height: 11.4, shapes: elevationShapes(m, wins).map((s) => shift(s, 0.4, 1.4)) };
  });
  return { fig: { id: 'F4', view: 'elevation', wide: true, panels, caption: '' }, res };
}

function f5() {
  const m = F4MAT[2], res = {};
  const naive = layoutWins(m, 'none'), cn = check(m, naive, null, null);
  const moved = layoutWins(m, 'snap'), cm = check(m, moved, null, null);
  const xsSplit = splitXs(naive, 1.5), cs = check({ ...m, unitX: 1.5 }, naive, xsSplit, null);
  const widths = xsSplit.slice(1).map((x, i) => r2(x - xsSplit[i])).filter((w) => w >= 0.75 - EPS);
  res.naive = { k1: cn.k1, slivers: cn.slivers.length, sliverWidths: [...new Set(cn.slivers.map((s) => s.wd))] };
  res.moved = { k1: cm.k1, slivers: cm.slivers.length, wins: moved.filter((w) => w.f === 1).map((w) => w.x) };
  res.split = { k1: cs.k1, slivers: cs.slivers.length, sliverAt: cs.slivers.map((q) => [q.a, q.b, q.f]), panelWidths: [Math.min(...widths), Math.max(...widths)], nPanels: xsSplit.length - 1 };
  const panels = [
    { title: '그대로: 판 1.5 격자 위에 공칭 창', width: 12.8, height: 11.4, shapes: elevationShapes(m, naive, { slivers: cn.slivers }).map((s) => shift(s, 0.4, 1.4)) },
    { title: '창이 판을 따름: 창을 1.5 격자로 옮김', width: 12.8, height: 11.4, shapes: elevationShapes(m, moved).map((s) => shift(s, 0.4, 1.4)) },
    { title: '판이 창을 따름: 창 사이를 판 폭 ≤ 1.5 로 고르게 나눔', width: 12.8, height: 11.4, shapes: elevationShapes(m, naive, { xs: xsSplit, slivers: cs.slivers }).map((s) => shift(s, 0.4, 1.4)) },
  ];
  return { fig: { id: 'F5', view: 'elevation', wide: true, flow: false, panels, caption: '' }, res };
}

// ---------- F6 두께와 창 깊이 ----------
function f6() {
  const sh = [], X0 = 3.2, K = 10; // 1 m = 10 단위
  PAIRS.forEach((p, i) => {
    const y = 8.6 - i * 0.9, T = thick(p);
    sh.push(text([X0 - 0.2, y], `${p.id} ${p.short}`, { anchor: 'end', role: 'note' }));
    sh.push(poly(rect(X0, y - 0.28, X0 + T * K, y + 0.28), 'mass'));
    sh.push(poly(rect(X0, y - 0.14, X0 + p.d * K, y + 0.14), 'zone'));
    sh.push(text([X0 + T * K + 0.2, y], `${T.toFixed(2)} / ${p.d.toFixed(2)}`, { anchor: 'start', role: 'note' }));
  });
  for (const v of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) { sh.push(line([[X0 + v * K, 0.35], [X0 + v * K, 9.1]], 'grid')); sh.push(text([X0 + v * K, 0.05], v.toFixed(1))); }
  sh.push(text([X0 + 6.2, 0.05], 'm', { anchor: 'start' }));
  return { id: 'F6', view: 'diagram', width: 10.6, height: 9.4, shapes: sh, caption: '' };
}

// ---------- F7 코어와 모듈 ----------
function f7() {
  const sh = [];
  const box = (x, y, w, h, t, role = 'mass') => { sh.push(poly(rect(x, y, x + w, y + h), role)); sh.push(text([x + w / 2, y + h / 2], t)); };
  sh.push(text([2.6, 9.55], '코어(이름과 꼴)', { size: 'l', role: 'note' }), text([9.4, 9.55], '모듈(값과 묶음)', { size: 'l', role: 'note' }));
  const core = ['벽 한 겹 · 두께', 'material_group', '외피 구법 이름(열쇠)', '줄눈 격자의 꼴', '창 깊이 칸', '맞춤 검사 K1~K3'];
  const mod = ['구법 프리셋 9개(겹·두께)', '단위와 줄눈 값', '창 깊이 기본값', '지역 단위(KS 벽돌·유로폼)', '제조사 예 값(판 최대)', '법규 팩: 단열 두께'];
  core.forEach((t, i) => box(0.3, 8.3 - i * 1.3, 4.6, 0.9, t));
  mod.forEach((t, i) => box(7.1, 8.3 - i * 1.3, 4.6, 0.9, t, 'zone'));
  const pairs = [[0, 0], [2, 0], [3, 1], [3, 3], [3, 4], [4, 2], [0, 5], [5, 1]];
  for (const [c, m] of pairs) sh.push({ kind: 'arrow', points: [[7.1, 8.75 - m * 1.3], [4.9, 8.75 - c * 1.3]], role: 'note', text: '' });
  box(2.6, 0.05, 6.8, 0.6, '출력 단계: 겹(IfcMaterialLayerSet)을 펼쳐 상세·단면에만', 'ghost');
  return { id: 'F7', view: 'diagram', width: 12, height: 10, shapes: sh, caption: '' };
}

// ---------- 표 ----------
function pairsTable() {
  return {
    caption: '표 1. 재료·구법 짝 아홉. 겹은 밖 → 안, 두께는 m. 창 깊이는 겉면에서 유리까지. 제조사 값은 예이고 제품 추천이 아니다. 등급은 그 행 값들의 가장 약한 근거다.',
    head: ['#', '짝', '겹의 차례와 두께', '합', '단위(판·장) 크기', '줄눈', '창 깊이', '근거 · 등급'],
    rows: PAIRS.map((p) => [p.id, `**${p.name}**`, p.layers.map(([n, t]) => `${n} ${t}`).join(' / '), thick(p).toFixed(2), p.unit, p.joint, p.d.toFixed(2), `[${p.refs}] ${p.grade}`]),
  };
}

// ---------- 실행 ----------
const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
const capOf = (id) => (data.figures.find((f) => f.id === id) || {}).caption || '';
const F1 = windowFigure('F1', ['M1', 'M2', 'M3'], capOf('F1'));
const F2 = windowFigure('F2', ['M4', 'M5', 'M6'], capOf('F2'));
const F3 = windowFigure('F3', ['M7', 'M8', 'M9'], capOf('F3'));
const g4 = f4(), g5 = f5();
g4.fig.caption = capOf('F4'); g5.fig.caption = capOf('F5');
const F6 = f6(); F6.caption = capOf('F6');
const F7 = f7(); F7.caption = capOf('F7');
data.figures = [F1, F2, F3, g4.fig, g5.fig, F6, F7];
for (const s of data.sections) for (const b of s.body) if (b && b.gen === 'pairs') b.table = pairsTable();

const results = {
  note: '#138 gen.mjs 의 계산 결과. 치수는 시험값이다.',
  windows: Object.fromEntries(PAIRS.map((p) => [p.id, { thickness: thick(p), d: p.d, win: p._win }])),
  f4: Object.fromEntries(Object.entries(g4.res).map(([k, v]) => [k, { k1: v.k1, slivers: v.slivers.length, k3: v.k3, wins2F: v.wins.filter((w) => w.f === 1).map((w) => ({ x: w.x, y: w.y })), door: v.wins.find((w, i) => i === 1) }])),
  f5: g5.res,
};
// 자체 검사: F4 의 세 재료는 K1 을 모두 채우고 조각이 없어야 한다. F5 그대로는 조각이 있어야 한다
const fails = [];
for (const [k, v] of Object.entries(results.f4)) { if (v.slivers) fails.push(`F4 ${k} 조각 ${v.slivers}`); if (!g4.res[k].k1ok) fails.push(`F4 ${k} K1 ${v.k1}`); if (!v.k3) fails.push(`F4 ${k} K3`); }
if (!results.f5.naive.slivers) fails.push('F5 그대로에 조각이 없다(시험이 무의미)');
if (results.f5.moved.slivers) fails.push('F5 창이 판을 따른 안에 조각이 남았다');
// 판이 창을 따른 안은 1층 문(1.8)과 위층 창(2.4)의 가장자리가 어긋난 자리에만 조각이 남아야 한다(본문 4절)
if (results.f5.split.slivers !== 2 || results.f5.split.sliverAt.some(([a, b, f]) => f !== 0)) fails.push(`F5 판이 창을 따른 안의 조각이 예상과 다르다: ${JSON.stringify(results.f5.split.sliverAt)}`);
results.checks = fails.length ? fails : ['통과'];
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n');
console.log(JSON.stringify(results, null, 1));
if (fails.length) process.exitCode = 1;
