// #153 매스 생성기 v0. 엔진이 아니라 시험용 최소 계산이다. 3 m × 3 m × 3.6 m 칸의 모음으로 매스를 만든다.
// 기록 = 액션 줄의 배열 { act, at, a, b, c }. 치수 a·b·c 는 0~1 의 비율이고, 줄마다 그때의 둘레 상자에 맞춰 칸 수로 바뀐다.
import { SITE, CELL, FLOOR, SUN_ALT_DEG, VOCAB_ORDER } from './axes.mjs';

export const ANCHORS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'C'];
const K = (x, y, z) => `${x},${y},${z}`;
const P = (k) => k.split(',').map(Number);
const R = (f, lo, hi) => (hi <= lo ? lo : lo + Math.round(f * (hi - lo)));

// 씨앗이 같으면 같은 수열
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (str) => [...str].reduce((h, ch) => Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0, 2166136261);
export const seedOf = (group, i) => (hash(group) ^ Math.imul(i + 1, 2654435761)) >>> 0;

function bbox(S) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const k of S) { const [x, y, z] = P(k); x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); z1 = Math.max(z1, z + 1); }
  return { x0, y0, z0, x1, y1, z1, w: x1 - x0, d: y1 - y0, h: z1 - z0 };
}
// 거는 자리 → 정렬. W 는 왼쪽(x 작은 쪽), S 는 아래(y 작은 쪽)
const align = (at) => [at.includes('W') ? 0 : at.includes('E') ? 1 : 0.5, at.includes('S') ? 0 : at.includes('N') ? 1 : 0.5];
const sideOf = (at) => (at === 'C' ? 'S' : at[0]);
// 둘레 [x0, x1) × [y0, y1) 안에 rw × rd 사각형을 at 쪽으로 붙여 놓는다
function place(x0, x1, y0, y1, rw, rd, at) { const [ax, ay] = align(at); const X = x0 + Math.floor((x1 - x0 - rw) * ax), Y = y0 + Math.floor((y1 - y0 - rd) * ay); return [X, X + rw, Y, Y + rd]; }
const fill = (S, [X0, X1, Y0, Y1], z0, z1, on = true) => { for (let x = X0; x < X1; x++) for (let y = Y0; y < Y1; y++) for (let z = z0; z < z1; z++) on ? S.add(K(x, y, z)) : S.delete(K(x, y, z)); };
// 변 s 를 따라 깊이 D, 길이 L 의 띠
function strip(b, s, D, L, at) {
  const horiz = s === 'N' || s === 'S';
  if (horiz) { const [X0, X1] = place(b.x0, b.x1, 0, 1, Math.min(L, b.w), 1, at); return s === 'N' ? [X0, X1, b.y1 - D, b.y1] : [X0, X1, b.y0, b.y0 + D]; }
  const [, , Y0, Y1] = place(0, 1, b.y0, b.y1, 1, Math.min(L, b.d), at); return s === 'E' ? [b.x1 - D, b.x1, Y0, Y1] : [b.x0, b.x0 + D, Y0, Y1];
}

// ---- 액션 열둘 (놓기 + 어휘 열하나). #98 매스 조작과 #101 단면 형식에서 칸으로 적히는 것만 골랐다 ----
export const ACTIONS = {
  놓기: (S, { at, a, b, c }) => { const w = R(a, 3, 10), d = R(b, 3, 8), h = R(c, 2, 8); fill(S, place(0, SITE.nx, 0, SITE.ny, w, d, at), 0, h); },
  덧붙이기: (S, { at, a, b, c }, B) => {
    const s = sideOf(at), horiz = s === 'N' || s === 'S', len = horiz ? B.w : B.d, L = R(a, 1, len), D = R(b, 1, 4), H = R(c, 1, B.h + 2);
    let r;
    if (horiz) { const [X0, X1] = place(B.x0, B.x1, 0, 1, L, 1, at); r = s === 'N' ? [X0, X1, B.y1, B.y1 + D] : [X0, X1, B.y0 - D, B.y0]; }
    else { const [, , Y0, Y1] = place(0, 1, B.y0, B.y1, 1, L, at); r = s === 'E' ? [B.x1, B.x1 + D, Y0, Y1] : [B.x0 - D, B.x0, Y0, Y1]; }
    fill(S, r, B.z0, B.z0 + H);
  },
  쌓기: (S, { at, a, b, c }, B) => fill(S, place(B.x0, B.x1, B.y0, B.y1, R(a, 1, B.w), R(b, 1, B.d), at), B.z1, B.z1 + R(c, 1, 4)),
  파내기: (S, { at, a, b }, B) => fill(S, place(B.x0, B.x1, B.y0, B.y1, R(a, 1, Math.max(1, B.w - 1)), R(b, 1, Math.max(1, B.d - 1)), at), B.z0, B.z1, false),
  물러나기: (S, { at, a, b, c }, B) => { const s = sideOf(at), perp = s === 'N' || s === 'S' ? B.d : B.w, len = s === 'N' || s === 'S' ? B.w : B.d; fill(S, strip(B, s, R(a, 1, Math.max(1, Math.floor(perp / 2))), R(b, 1, len), at), B.z0 + R(c, 1, Math.max(1, B.h - 1)), B.z1, false); },
  들어올리기: (S, { at, a, b, c }, B) => { const s = sideOf(at), perp = s === 'N' || s === 'S' ? B.d : B.w, len = s === 'N' || s === 'S' ? B.w : B.d; fill(S, strip(B, s, R(a, 1, Math.max(1, perp - 1)), R(b, 1, len), at), B.z0, B.z0 + R(c, 1, 2), false); },
  중정: (S, { at, a, b, c }, B) => { if (B.w < 3 || B.d < 3) return; fill(S, place(B.x0 + 1, B.x1 - 1, B.y0 + 1, B.y1 - 1, R(a, 1, B.w - 2), R(b, 1, B.d - 2), at), B.z0 + (c > 0.5 ? 1 : 0), B.z1, false); },
  내밀기: (S, { at, a, c }, B) => {
    const s = sideOf(at), n = R(a, 1, 3), [dx, dy] = { N: [0, n], S: [0, -n], E: [n, 0], W: [-n, 0] }[s], zc = B.z0 + R(c, 1, Math.max(1, B.h - 1));
    const up = [...S].filter((k) => P(k)[2] >= zc); up.forEach((k) => S.delete(k)); up.forEach((k) => { const [x, y, z] = P(k); S.add(K(x + dx, y + dy, z)); });
  },
  나누기: (S, { at, a, b, c }, B) => {
    const s = sideOf(at), g = R(b, 1, 2), top = c > 0.6 ? B.z1 - 1 : B.z1; // c 가 크면 맨 위층을 다리로 남긴다
    if (s === 'E' || s === 'W') { if (B.w < 3) return; const X = B.x0 + R(a, 1, B.w - 1 - g); fill(S, [X, X + g, B.y0, B.y1], B.z0, top, false); }
    else { if (B.d < 3) return; const Y = B.y0 + R(a, 1, B.d - 1 - g); fill(S, [B.x0, B.x1, Y, Y + g], B.z0, top, false); }
  },
  보이드: (S, { at, a, b }, B) => { if (B.w < 3 || B.d < 3 || B.h < 3) return; fill(S, place(B.x0 + 1, B.x1 - 1, B.y0 + 1, B.y1 - 1, R(a, 1, B.w - 2), R(b, 1, B.d - 2), at), B.z0 + 1, B.z1 - 1, false); },
  계단꼴: (S, { at, a, c }, B) => { const s = sideOf(at), n = R(c, 1, 3), st = R(a, 1, 2); for (let z = B.z0 + n; z < B.z1; z++) { const D = Math.floor((z - B.z0) / n) * st; if (D > 0) fill(S, strip(B, s, D, 99, 'C'), z, z + 1, false); } },
  돌리기: (S, { c }, B) => {
    const zc = B.z0 + R(c, 1, Math.max(1, B.h - 1)), up = [...S].filter((k) => P(k)[2] >= zc); if (!up.length) return;
    const u = bbox(up), cx = (u.x0 + u.x1 - 1) / 2, cy = (u.y0 + u.y1 - 1) / 2;
    up.forEach((k) => S.delete(k)); up.forEach((k) => { const [x, y, z] = P(k); S.add(K(Math.floor(cx - (y - cy)), Math.floor(cy + (x - cx)), z)); });
  },
};
export const VERBS = Object.keys(ACTIONS);

// 기록을 펼친다. 빈 모양에 거는 줄(놓기 빼고)은 아무 일도 하지 않는다.
export function run(record) {
  const S = new Set();
  for (const st of record) { if (st.act !== '놓기' && !S.size) continue; ACTIONS[st.act](S, st, S.size ? bbox(S) : null); }
  return S;
}

// 거르기: 부피 0, 대지 밖, 떠 있는 덩어리. 이것 말고는 거르지 않는다
export function why(S) {
  if (!S.size) return '부피 0';
  for (const k of S) { const [x, y, z] = P(k); if (x < 0 || y < 0 || z < 0 || x >= SITE.nx || y >= SITE.ny || z >= SITE.nz) return '대지 밖'; }
  const seen = new Set();
  for (const k of S) {
    if (seen.has(k)) continue; let ground = false; const q = [k]; seen.add(k);
    while (q.length) { const [x, y, z] = P(q.pop()); if (z === 0) ground = true; for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const n = K(x + dx, y + dy, z + dz); if (S.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } } }
    if (!ground) return '떠 있는 덩어리';
  }
  return null;
}
export const parts = (S) => { const seen = new Set(); let n = 0; for (const k of S) { if (seen.has(k)) continue; n++; const q = [k]; seen.add(k); while (q.length) { const [x, y, z] = P(q.pop()); for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const m = K(x + dx, y + dy, z + dz); if (S.has(m) && !seen.has(m)) { seen.add(m); q.push(m); } } } } return n; };

// ---- 재기: 축 넷과 KPI 넷 ----
export function measure(S) {
  const b = bbox(S), V = S.size * CELL * CELL * FLOOR; let area = 0, sun = 0, facing = 0; const foot = new Set();
  const tan = Math.tan((SUN_ALT_DEG * Math.PI) / 180);
  for (const k of S) {
    const [x, y, z] = P(k); if (z === 0) foot.add(`${x},${y}`);
    const open = (dx, dy, dz) => !S.has(K(x + dx, y + dy, z + dz));
    if (open(1, 0, 0)) area += CELL * FLOOR; if (open(-1, 0, 0)) area += CELL * FLOOR; if (open(0, 1, 0)) area += CELL * FLOOR; if (open(0, -1, 0)) area += CELL * FLOOR;
    if (open(0, 0, 1)) area += CELL * CELL; if (z > 0 && open(0, 0, -1)) area += CELL * CELL;
    const s = open(0, -1, 0), ew = open(1, 0, 0) || open(-1, 0, 0);
    if (s || ew) facing++;
    let lit = false;
    if (s) { lit = true; for (let t = 1; y - t >= 0; t++) { const zz = z + Math.floor((t * CELL * tan) / FLOOR + 1e-9); if (S.has(K(x, y - t, zz))) { lit = false; break; } } }
    if (lit || ew) sun++;
  }
  const cube5 = 5 * Math.pow(V, 2 / 3);
  return {
    cells: S.size, scatter: area / cube5, hollow: 1 - S.size / (b.w * b.d * b.h), slender: (b.h * FLOOR) / Math.sqrt(b.w * b.d * CELL * CELL), cover: foot.size / (SITE.nx * SITE.ny), parts: parts(S),
    kpi: { gfa: S.size * CELL * CELL, sun: sun / S.size, skin: area, open: (SITE.nx * SITE.ny - foot.size) * CELL * CELL },
  };
}
// 모양의 열쇠: 둘레 상자의 구석으로 옮겨 같은 꼴이면 같은 열쇠(대지 위 자리는 무시)
export function shapeKey(S) { const b = bbox(S); return [...S].map((k) => { const [x, y, z] = P(k); return K(x - b.x0, y - b.y0, z - b.z0); }).sort().join(';'); }
export function jaccard(A, B) { let i = 0; for (const k of A) if (B.has(k)) i++; return 1 - i / (A.size + B.size - i); }
export const normalize = (S) => new Set(shapeKey(S).split(';'));

// ---- 꼬는 방법 다섯 ----
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
export const TWISTS = {
  '차례 바꾸기': (rec, r) => { if (rec.length < 3) return rec; const i = 1 + Math.floor(r() * (rec.length - 1)); const out = rec.slice(); const [st] = out.splice(i, 1); let j; do { j = 1 + Math.floor(r() * (out.length)); } while (j === i && out.length > 1); out.splice(j, 0, st); return out; },
  '거는 자리 바꾸기': (rec, r) => { const i = Math.floor(r() * rec.length); return rec.map((s, k) => (k === i ? { ...s, at: pick(r, ANCHORS.filter((a) => a !== s.at)) } : s)); },
  '되풀이': (rec, r) => { if (rec.length < 2) return rec; const i = 1 + Math.floor(r() * (rec.length - 1)); const out = rec.slice(); out.splice(i + 1, 0, { ...rec[i] }); return out; },
  '하나 바꿔 끼우기': (rec, r, { vocab }) => { if (rec.length < 2) return rec; const i = 1 + Math.floor(r() * (rec.length - 1)); const alt = vocab.filter((v) => v !== rec[i].act); if (!alt.length) return rec; return rec.map((s, k) => (k === i ? { ...s, act: pick(r, alt) } : s)); },
  '두 안 섞기': (rec, r, { pool }) => { const P2 = pool.length ? pick(r, pool) : rec; const i = 1 + Math.floor(r() * rec.length), j = 1 + Math.floor(r() * P2.length); return [...rec.slice(0, i), ...P2.slice(j)].slice(0, 10).map((s) => ({ ...s })); },
};
export const TWIST_NAMES = Object.keys(TWISTS);
const redraw = (rec, r) => rec.map((s) => ({ ...s, a: r(), b: r(), c: r() }));

// 무리 하나를 만든다. kind: dims(가) | twist(나) | both(다). methods: 쓸 꼬는 방법. vocab: 어휘
export function population({ name, kind, base, vocab = VOCAB_ORDER, methods = TWIST_NAMES, n = 250, maxTry = 20000 }) {
  const out = [], rejected = { '부피 0': 0, '대지 밖': 0, '떠 있는 덩어리': 0 }; let t = 0;
  while (out.length < n && t < maxTry) {
    const r = rng(seedOf(name, t)); t++;
    let rec = base.map((s) => ({ ...s }));
    if (kind !== 'dims') { const k = 1 + Math.floor(r() * 4); for (let m = 0; m < k; m++) rec = TWISTS[pick(r, methods)](rec, r, { vocab, pool: out.map((o) => o.record) }); }
    if (kind !== 'twist') rec = redraw(rec, r);
    const S = run(rec), bad = why(S);
    if (bad) { rejected[bad]++; continue; }
    out.push({ i: out.length, record: rec, S, m: measure(S), key: shapeKey(S) });
  }
  return { name, kind, items: out, tries: t, rejected };
}
