// #139 도판 그리기 도우미. 좌표는 m, y 위쪽 +. 평면을 위에, 입면을 아래에 같은 x 로 두어 창이 세로로 맞는지 본다.
import { L, rooms, T_END, T_PART, WARDROBE, E3_COL, E5_GX, E5_GY, E2_SILL, E2_H, r3 } from './model.mjs';

export const r2 = (x) => Math.round(x * 100) / 100;
export const OX = 0.5; // 왼쪽 여백
const X = (x) => r2(x + OX);
export const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
export const line = (points, role = 'note', o = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
export const text = (at, t, size = 's', o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, size, ...o });
export const rect = (x, y, w, h, role, o = {}) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, o);
export const dot = (at, t = '', role) => ({ kind: 'dot', at: [r2(at[0]), r2(at[1])], text: t, ...(role ? { role } : {}) });

// 세로 자리
const EL_TOP = 6.3, STRIP = [6.62, 6.92], PF = 7.35; // 입면 위, 자리 띠, 평면 바깥면
const PIN = PF + T_END; // 평면 안쪽 면
export const PANEL_W = r2(L + 2 * OX), PANEL_H = r2(PIN + 5.0 + 0.1 + 0.25);

/**
 * 한 칸: 평면(위) + 창 가운데 자리 띠 + 입면 2개 층(아래).
 * win: 방마다 { room, w, h, sill, set:[{lo,hi}], n?, breaks, glass? } (model.mjs 결과)
 * pick: 방마다 그릴 창 가운데(들). 기본은 set 의 첫 구간 가운데.
 * face: 'punch' | 'band' | 'frame' | 'curtain' | 'panel'
 */
export function fitPanel(plan, win, face, o = {}) {
  const S = [];
  const Rs = rooms(plan);
  const maxD = Math.max(...Rs.map((r) => r.depth));
  // ---- 입면 ----
  S.push(rect(X(-T_END / 2), 0, L + T_END, EL_TOP, 'beyond'));
  S.push(line([[X(-0.4), 0], [X(L + 0.4), 0]], 'note'));
  if (face === 'panel') {
    for (let x = 0; x <= L + 1e-9; x += E5_GX) S.push(line([[X(x), 0], [X(x), EL_TOP]], 'grid'));
    for (let y = E5_GY; y < EL_TOP; y += E5_GY) S.push(line([[X(-0.1), y], [X(L + 0.1), y]], 'grid'));
  }
  if (face === 'frame') {
    for (const c of o.cols) S.push(rect(X(c - E3_COL / 2), 0, E3_COL, EL_TOP, 'beyond'));
    for (const f of [0, 1]) S.push(rect(X(-0.1), 2.55 + 3 * f, L + 0.2, 0.45, 'beyond'));
  }
  if (face === 'curtain') {
    for (const f of [0, 1]) S.push(rect(X(-0.1), 2.7 + 3 * f, L + 0.2, 0.6, 'beyond'));
    for (const x of o.lines) S.push(line([[X(x), 0.3], [X(x), 6.0]], 'beyond'));
  }
  // 창(두 층). 띠·유리 격자는 방의 유리 구간, 나머지는 고른 가운데에 폭 w
  const winRects = [];
  win.forEach((wn, i) => {
    let xs;
    if (wn.glass) xs = [wn.glass];
    else if (face === 'frame') xs = (o.glassBays || []).filter((gl) => gl[0] >= Rs[i].fL - 1e-9 && gl[1] <= Rs[i].fR + 1e-9);
    else {
      const cs = o.pick?.[wn.room] ?? (wn.set.length ? (wn.n === 2 ? wn.set.map((s) => (s.lo + s.hi) / 2) : [mid(wn.set)]) : []);
      xs = cs.map((c) => [c - wn.w / 2, c + wn.w / 2]);
    }
    for (const [a, b] of xs) winRects.push({ a, b, sill: wn.sill, h: wn.h, bad: o.badWin?.includes(wn.room) });
  });
  if (face === 'frame') for (const gl of o.glassBays || []) if (!winRects.some((w) => w.a === gl[0])) winRects.push({ a: gl[0], b: gl[1], sill: 0.9, h: 1.5 });
  for (const f of [0, 1])
    for (const w of winRects) S.push(rect(X(w.a), w.sill + 3 * f, w.b - w.a, w.h, w.bad ? 'accent' : 'opening'));
  if (face === 'band') for (const p of plan.parts) for (const f of [0, 1]) S.push(line([[X(p), E2_SILL + 3 * f], [X(p), E2_SILL + E2_H + 3 * f]], 'beyond'));
  // 칸막이 축(평면에서 입면까지)
  for (const p of plan.parts) S.push(line([[X(p), 0.15], [X(p), PF]], 'axis'));
  // 칸막이가 유리에 닿는 자리
  for (const x of o.hitGlass || []) for (const f of [0, 1]) S.push(line([[X(x), o.hitY[0] + 3 * f], [X(x), o.hitY[1] + 3 * f]], 'accent'));
  // ---- 가운데 자리 띠 ----
  win.forEach((wn) => {
    for (const s of wn.set) {
      if (s.hi - s.lo > 0.02) S.push(rect(X(s.lo), STRIP[0], s.hi - s.lo, STRIP[1] - STRIP[0], 'zone'));
      else S.push(rect(X(s.lo) - 0.07, STRIP[0], 0.14, STRIP[1] - STRIP[0], 'accent'));
    }
  });
  // ---- 평면 ----
  // 바깥벽: 창(유리) 구간을 빼고 자른다
  const holes = winRects.map((w) => [w.a, w.b]).sort((p, q) => p[0] - q[0]);
  let cur = -T_END / 2;
  for (const [a, b] of holes) {
    if (a > cur + 0.005) S.push(rect(X(cur), PF, a - cur, T_END, 'cut'));
    S.push(rect(X(a), PF, b - a, T_END, 'opening'), line([[X(a), PF + T_END / 2], [X(b), PF + T_END / 2]], 'opening'));
    cur = Math.max(cur, b);
  }
  if (cur < L + T_END / 2) S.push(rect(X(cur), PF, L + T_END / 2 - cur, T_END, 'cut'));
  if (face === 'frame') for (const c of o.cols) S.push(rect(X(c - E3_COL / 2), PF, E3_COL, E3_COL, 'cut'));
  if (face === 'curtain') for (const x of o.lines) S.push(rect(X(x - 0.03), PF, 0.06, T_END, 'cut'));
  // 끝벽, 칸막이, 뒷벽, 방
  S.push(rect(X(-T_END / 2), PIN, T_END, maxD, 'cut'), rect(X(L - T_END / 2), PIN, T_END, Rs.at(-1).depth, 'cut'));
  plan.parts.forEach((p, i) => S.push(rect(X(p - T_PART / 2), PIN, T_PART, Math.max(Rs[i].depth, Rs[i + 1]?.depth ?? 0), 'cut')));
  Rs.forEach((R) => {
    S.push(rect(X(R.xL), PIN + R.depth, R.xR - R.xL, 0.1, 'cut'));
    S.push(rect(X(R.fL), PIN, R.fR - R.fL, R.depth, 'space'));
    S.push(text([X((R.fL + R.fR) / 2), r2(PIN + R.depth - 0.7)], R.name, 's'));
    if (R.wardrobe) S.push(rect(X(R.fL), PIN, WARDROBE, 1.2, 'beyond'));
  });
  for (const b of plan.back || []) S.push(rect(X(b.x[0]), PIN + b.y[0], b.x[1] - b.x[0], b.y[1] - b.y[0], 'ghost'), text([X((b.x[0] + b.x[1]) / 2), r2(PIN + (b.y[0] + b.y[1]) / 2 - 0.2)], b.name, 's'));
  for (const x of o.hitGlass || []) S.push(dot([X(x), PF + T_END / 2], '', 'accent'));
  return { title: o.title, width: PANEL_W, height: PANEL_H, shapes: S };
}
const mid = (set) => r3((set[0].lo + set[0].hi) / 2);

/** 막대 줄(구간 그림): rows = [{ name, ivs:[{lo,hi}] , pts?:[x], bad? }], 축 [r0, r1] */
export function barRows(rows, [r0, r1], { x0 = 3.2, xw = 9.4, title = '', step = 0.2, rowH = 0.95, unit = '', marks = [] } = {}) {
  const XV = (v) => r2(x0 + ((Math.max(r0, Math.min(r1, v)) - r0) / (r1 - r0)) * xw);
  const S = [];
  let y = rows.length * rowH + 0.4;
  const top = y + 0.3;
  if (title) S.push(text([0.1, top + 0.1], title, 's', { anchor: 'start' }));
  for (const r of rows) {
    y -= rowH;
    S.push(text([x0 - 0.2, y + 0.05], r.name, 's', { anchor: 'end' }));
    for (const iv of r.ivs || []) {
      const a = XV(iv.lo), b = XV(iv.hi);
      S.push(rect(a, y - 0.22, Math.max(0.08, b - a), 0.44, r.bad ? 'ghost' : 'mass'));
      if (iv.label) S.push(text([iv.labelAt ?? (a + b) / 2, y + 0.42], iv.label, 's'));
    }
    for (const p of r.pts || []) S.push(dot([XV(p), y], '', 'zone'));
  }
  const yAxis = r2(y - 0.55);
  for (const m of marks) {
    S.push(line([[XV(m.v), yAxis], [XV(m.v), top - 0.2]], m.role || 'accent'));
    if (m.label) S.push(text([XV(m.v), top], m.label, 's', { role: 'accent' }));
  }
  S.push(line([[x0, yAxis], [x0 + xw, yAxis]], 'note'));
  for (let v = Math.ceil(r0 / step - 1e-9) * step; v <= r1 + 1e-9; v += step) {
    S.push(line([[XV(v), yAxis], [XV(v), yAxis - 0.12]], 'note'), text([XV(v), yAxis - 0.4], String(r2(v)) + unit, 's'));
  }
  return { shapes: S, height: r2(top + 0.45), bottomShift: r2(-(yAxis - 0.75)) };
}

/** 도형 y 를 옮긴다 */
export function shiftY(shapes, dy) {
  return shapes.map((s) => {
    const n = { ...s };
    if (s.points) n.points = s.points.map(([x, y]) => [x, r2(y + dy)]);
    if (s.at) n.at = [s.at[0], r2(s.at[1] + dy)];
    if (s.labelAt) n.labelAt = [s.labelAt[0], r2(s.labelAt[1] + dy)];
    return n;
  });
}
