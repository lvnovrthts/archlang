// #154 도판 그리기 도우미. 좌표는 m, y 위쪽 +. 위는 평면(남쪽 면이 아래), 아래는 남쪽 입면 한 층.
// 그리는 꼴은 #139 draw.mjs 를 따랐다(출처 S1).
import { L, T_END, T_PART, COL, WARDROBE, ROOMS, WALLS, r3 } from './model.mjs';

export const r2 = (x) => Math.round(x * 100) / 100;
export const OX = 1.3; // 왼쪽 여백(줄 이름 자리)
const X = (x) => r2(x + OX);
export const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
export const line = (points, role = 'note', o = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
export const text = (at, t, size = 's', o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, size, ...o });
export const rect = (x, y, w, h, role, o = {}) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, o);
export const dot = (at, t = '', role) => ({ kind: 'dot', at: [r2(at[0]), r2(at[1])], text: t, ...(role ? { role } : {}) });
export const PANEL_W = r2(L + OX + 0.4);

const EL_H = 3.0; // 입면 한 층
const PF = 3.7; // 평면 바깥면 y
const PIN = PF + T_END;
export const PLAN_H = r2(PIN + 5.0 + 0.15);
const winGeom = (cfg, id, x) => {
  const v = cfg.vars[id];
  const bath = cfg.vars[id].room === 'R4';
  return { a: x[id] - v.w / 2, b: x[id] + v.w / 2, sill: bath ? 1.5 : 0.9, h: bath ? 0.6 : 1.5 };
};

/**
 * 평면(위) + 입면(아래) 한 칸. x: 원소 자리. o.ghost: 바라던 자리(옮긴 것만) 흔적. o.shared: 벽이 실린 기둥 선을 강조.
 */
export function planPanel(cfg, x, o = {}) {
  const S = [];
  const ids = Object.keys(cfg.vars);
  const moved = new Set(ids.filter((id) => Math.abs(x[id] - cfg.vars[id].desired) > 1e-6));
  const cols = ids.filter((id) => id[0] === 'C');
  const wins = ['W1', 'W2', 'W3', 'W4'].filter((id) => !(o.hideWin || []).includes(id));
  const extraWins = o.extraWins || []; // [{a,b,sill,h,role}]
  // ---- 입면 ----
  S.push(rect(X(-T_END / 2), 0, L + T_END, EL_H, 'beyond'));
  S.push(line([[X(-0.4), 0], [X(L + 0.3), 0]], 'note'));
  for (const c of cols) S.push(rect(X(x[c] - COL / 2), 0, COL, EL_H - 0.35, moved.has(c) ? 'zone' : 'beyond'));
  S.push(rect(X(-T_END / 2), EL_H - 0.35, L + T_END, 0.35, 'beyond')); // 판 끝
  const W = [...wins.map((id) => ({ ...winGeom(cfg, id, x), role: moved.has(id) ? 'accent' : 'opening' })), ...extraWins];
  for (const w of W) S.push(rect(X(w.a), w.sill, w.b - w.a, w.h, w.role || 'opening'));
  if (o.ghost !== false) {
    for (const id of wins) if (moved.has(id)) { const g = winGeom(cfg, id, Object.fromEntries(ids.map((q) => [q, cfg.vars[q].desired]))); S.push(rect(X(g.a), g.sill, g.b - g.a, g.h, 'ghost')); }
    for (const c of cols) if (moved.has(c)) S.push(rect(X(cfg.vars[c].desired - COL / 2), 0, COL, EL_H - 0.35, 'ghost'));
  }
  // ---- 평면 ----
  // 바깥벽: 창 구간을 빼고 자른다
  const holes = W.map((w) => [w.a, w.b]).sort((p, q) => p[0] - q[0]);
  let cur = -T_END / 2;
  for (const [a, b] of holes) {
    if (a > cur + 0.005) S.push(rect(X(cur), PF, a - cur, T_END, 'cut'));
    S.push(line([[X(Math.max(a, -T_END / 2)), PF + T_END / 2], [X(b), PF + T_END / 2]], 'opening'));
    cur = Math.max(cur, b);
  }
  if (cur < L + T_END / 2) S.push(rect(X(cur), PF, L + T_END / 2 - cur, T_END, 'cut'));
  const depth = 5.0;
  const cornerOpen = cfg.opts.corner && !(o.hideWin || []).includes('W1') && Math.abs(x.W1 - cfg.vars.W1.desired) < 1e-6;
  S.push(rect(X(-T_END / 2), cornerOpen ? PIN + 0.9 : PIN, T_END, cornerOpen ? depth - 0.9 : depth, 'cut'));
  if (cornerOpen) S.push(line([[X(0), PF], [X(0), PIN + 0.9]], 'opening'));
  S.push(rect(X(L - T_END / 2), PIN, T_END, depth, 'cut'));
  S.push(rect(X(-T_END / 2), PIN + depth, L + T_END, 0.1, 'cut'));
  ['P1', 'P2', 'P3'].forEach((p, i) => {
    const dep = Math.max(ROOMS[i].depth, ROOMS[i + 1].depth);
    S.push(rect(X(x[p] - T_PART / 2), PIN, T_PART, dep, moved.has(p) ? 'accent' : 'cut'));
    if (moved.has(p) && o.ghost !== false) S.push(rect(X(cfg.vars[p].desired - T_PART / 2), PIN, T_PART, dep, 'ghost'));
  });
  ROOMS.forEach((R, i) => {
    const xl = x[WALLS[i]], xr = x[WALLS[i + 1]];
    if (R.depth < depth) S.push(rect(X(xl), PIN + R.depth, xr - xl, 0.08, 'beyond'));
    S.push(rect(X(xl + 0.1), PIN + 0.05, xr - xl - 0.2, R.depth - 0.1, 'space'));
    S.push(text([X((xl + xr) / 2), r2(PIN + R.depth - 0.6)], R.name, 's'));
  });
  // 장(침실1)
  const wr = cfg.opts.corner || cfg.opts.wardrobeRight;
  S.push(rect(X(wr ? x.P1 - T_PART / 2 - WARDROBE : T_END / 2), PIN, WARDROBE, 1.2, 'beyond'));
  // 기둥(구조 선 = 바깥벽 중심선 위)
  for (const c of cols) {
    S.push(rect(X(x[c] - COL / 2), PF + T_END / 2 - COL / 2, COL, COL, moved.has(c) ? 'accent' : 'cut'));
    if (moved.has(c) && o.ghost !== false) S.push(rect(X(cfg.vars[c].desired - COL / 2), PF + T_END / 2 - COL / 2, COL, COL, 'ghost'));
  }
  // 구조 선(기둥 중심선) — 평면에서 입면까지
  for (const c of cols) {
    const sh = WALLS.some((w) => Math.abs(x[w] - x[c]) < 1e-6);
    S.push(line([[X(x[c]), 0.1], [X(x[c]), r2(PIN + depth + 0.05)]], o.shared && sh ? 'accent' : 'axis'));
  }
  if (o.bays) {
    const xs = cols.map((c) => x[c]).sort((p, q) => p - q);
    for (let k = 0; k < xs.length - 1; k++) S.push({ kind: 'dim', points: [[X(xs[k]), r2(PIN + depth + 0.1)], [X(xs[k + 1]), r2(PIN + depth + 0.1)]], offset: 0.35, text: String(r2(xs[k + 1] - xs[k])) });
  }
  for (const t of o.notes || []) S.push(text([X(t.x), t.y], t.text, 's', t.o || {}));
  return { title: o.title, width: PANEL_W, height: r2(PLAN_H + (o.bays ? 0.9 : 0.1)), shapes: S };
}

/** 범위 줄: 원소마다 한 줄, 남은 범위(옅은 띠), 정한 값(파란 막대), 바라던 값(흔적 눈금) */
export function rangePanel(cfg, D, lock, o = {}) {
  const S = [];
  const order = o.order || ['C0', 'C1', 'C2', 'P1', 'P2', 'P3', 'W1', 'W2', 'W3', 'W4'];
  const ids = order.filter((id) => cfg.vars[id]);
  const rowH = 0.85;
  let y = ids.length * rowH + 0.2;
  const top = y + 0.1;
  for (const id of ids) {
    y -= rowH;
    const v = cfg.vars[id];
    S.push(text([OX - 0.15, r2(y - 0.12)], v.type === 'window' ? `창${id.slice(1)}` : v.type === 'wall' ? `벽${id.slice(1)}` : `기둥${id.slice(1)}`, 's', { anchor: 'end' }));
    S.push(line([[X(0), y], [X(L), y]], 'ghost'));
    const u = D[id] || [];
    const isLocked = id in lock;
    if (!u.length) S.push(text([X(6), r2(y - 0.12)], '범위 없음', 's', { role: 'accent' }));
    for (const [a, b] of u) {
      const aa = Math.max(0, a), bb = Math.min(L, b);
      if (bb - aa > 0.03) S.push(rect(X(aa), y - 0.2, bb - aa, 0.4, isLocked ? 'accent' : 'zone'));
      else S.push(rect(X(aa) - 0.06, y - 0.2, 0.12, 0.4, 'accent'));
    }
    S.push(line([[X(v.desired), y - 0.24], [X(v.desired), y + 0.24]], 'note'));
  }
  const yA = r2(y - 0.45);
  S.push(line([[X(0), yA], [X(L), yA]], 'note'));
  for (let t = 0; t <= L; t += 3) S.push(line([[X(t), yA], [X(t), yA - 0.1]], 'note'), text([X(t), yA - 0.42], String(t), 's'));
  const dy = r2(-(yA - 0.65));
  return { title: o.title, width: PANEL_W, height: r2(top - yA + 0.75), shapes: shiftY(S, dy) };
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
export { r3 };
