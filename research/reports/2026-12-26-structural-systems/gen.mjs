#!/usr/bin/env node
// #135 구조 형식 v0: 같은 몸통(24 × 12 m, 4층, 층높이 3.3 m)에 구조 형식 여섯을 넣어 평면·단면·축측을 그리고,
// 부재 크기를 값 표(VAL)에서 계산한다. 전이층, 스팬 늘리기, 큰 지붕도 같은 방식으로 그린다.
// 엔진 코드가 아니다(0단계). 구조 계산이 아니다: 개략 설계용 경험값으로 치수를 어림할 뿐, 안전을 말하지 않는다.
// 숫자의 출처는 data.json 주장 번호(주석의 Cn). 실행: node gen.mjs → data.json 의 figures 와 표 1~4, results.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;
const up5 = (v) => Math.ceil(v * 20 - 1e-9) / 20; // 0.05 m 단위로 올림
const checks = [];
const check = (name, pass, got) => checks.push({ name, pass: !!pass, got });

// ---- 0. 몸통과 값 표 ----
const BODY = { L: 24, W: 12, N: 4, H: 3.3 }; // 같은 몸통: 길이 24, 폭 12, 4층, 층높이 3.3 (어림, 모든 형식 공통)
const VAL = {
  slabMinWall: 0.21, // 공동주택 층간 바닥 210 mm 이상 (C5)
  slabMinFrame: 0.15, // 라멘구조 150 mm (C6)
  beamCont: 18.5, // RC 보 한쪽 연속 l/18.5 (C10)
  beamBoth: 21, // 양쪽 연속 l/21 (C10)
  beamSimple: 16, // 단순 l/16 (C10)
  cantBeam: 8, // 내민 보 l/8 (C10)
  flatDrop: 33, // 무량판 기둥머리 판 있음 ln/33 (C11)
  flatNoDrop: 30, // 없음 ln/30 (C11)
  oneWayBoth: 28, // 한 방향 판 양쪽 연속 l/28 (C44, 추정)
  deckSpanMax: 4.5, // 합성 데크 무지보 스팬 (C14, C18)
  deckRatio: 28, // 합성 판 스팬/두께 (C19)
  steelSec: 22, // 철골 작은 보 l/20~l/25 의 가운데 (C20, 추정)
  steelGirder: 18, // 철골 큰 보 l/15~l/20 (C20, 추정)
  glulam: 15, // 집성재 보 l/15~l/18 (C21, 추정)
  clt5: 0.175, // CLT 5겹 (C21, 추정)
  wallRC: 0.2, // 벽식 벽 두께 0.18~0.25 (C33, 추정)
  tubePitch: 1.5, // 외피 튜브 기둥 간격 1~3 m (C36, 추정)
  transfer: 6, // 전이보 스팬/춤 5.5~7.5 (C31 계산) → 6
  spaceTruss: 20, // 입체 트러스 span/12~/20 (C27)
  planeTruss: 12, // 평면 트러스 span/10~/15 (C35, 추정)
  cable: 12, // 케이블 span/sag 10~15 (C28)
  archRise: 5, // 아치 span/rise 4~8 (C35, 추정)
};
const { L, W, N, H } = BODY;
const lv = (k) => k * H; // k 층 바닥 윗면 높이 (k=0 지면 바닥)

// ---- 1. 형식 여섯: 부재 상자 목록 ----
// 상자 = { kind: 'col'|'wall'|'beam'|'slab'|'drop'|'brace'|'found', x:[x0,x1], y:[y0,y1], z:[z0,z1], k: 층(1..N), on: 받치는 쪽 }
const box = (kind, x, y, z, k, extra = {}) => ({ kind, x, y, z, k, ...extra });
const sq = (cx, cy, t) => [[cx - t / 2, cx + t / 2], [cy - t / 2, cy + t / 2]];
const FOUND_T = 0.8;

function frameColumns(xs, ys, t, depthAt, B, kinds = 'col') {
  for (let k = 1; k <= N; k++) for (const x of xs) for (const y of ys) {
    const [bx, by] = sq(x, y, t);
    B.push(box(kinds, bx, by, [lv(k - 1), lv(k) - depthAt(x, y)], k, { cx: x, cy: y }));
  }
  for (const x of xs) for (const y of ys) {
    const f = Math.max(1.6, t * 3);
    const [bx, by] = sq(x, y, f);
    B.push(box('found', bx, by, [-FOUND_T - 0.15, -0.15], 0, { cx: x, cy: y }));
  }
}
function slabs(t, B, x = [-0.3, L + 0.3], y = [-0.3, W + 0.3], holes = []) {
  for (let k = 1; k <= N; k++) B.push(box('slab', x, y, [lv(k) - t, lv(k)], k, { holes }));
}

const SYS = {};

// (a) 벽식: 실 사이 벽 = 내력벽(C41). 가로벽 4.8 m 간격, 세로벽(y=5) 문 자리 1.0 m 비움. 판은 한 방향 4.8 m.
{
  const B = [];
  const pitch = 4.8;
  const xs = [0, 4.8, 9.6, 14.4, 19.2, 24];
  const t = VAL.wallRC;
  const slabT = Math.max(VAL.slabMinWall, up5(pitch / VAL.oneWayBoth));
  for (let k = 1; k <= N; k++) {
    for (const x of xs) B.push(box('wall', [x - t / 2, x + t / 2], [-0.1, W + 0.1], [lv(k - 1), lv(k) - slabT], k, { cx: x, dir: 'y' }));
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i] + t / 2, b = xs[i + 1] - t / 2;
      B.push(box('wall', [a, a + 1.4], [5 - t / 2, 5 + t / 2], [lv(k - 1), lv(k) - slabT], k, { dir: 'x' }));
      B.push(box('wall', [a + 2.4, b], [5 - t / 2, 5 + t / 2], [lv(k - 1), lv(k) - slabT], k, { dir: 'x' }));
    }
  }
  for (const x of xs) B.push(box('found', [x - 0.6, x + 0.6], [-0.6, W + 0.6], [-FOUND_T - 0.15, -0.15], 0, { cx: x }));
  slabs(slabT, B, [-0.1, L + 0.1], [-0.1, W + 0.1]);
  SYS.W = { key: 'W', name: '벽식', B, span: pitch, slabT, wallT: t, depth: slabT, label: `벽 ${t} · 판 ${slabT}`, lateral: '벽 두 방향' };
}

// (b) 라멘(RC 기둥·보): 기둥 격자 8 × 6, 보 춤 l/18.5(C10), 판 0.15(C6).
{
  const B = [];
  const xs = [0, 8, 16, 24], ys = [0, 6, 12];
  const col = 0.6;
  const hx = up5(8 / VAL.beamCont), hy = up5(6 / VAL.beamCont);
  const slabT = VAL.slabMinFrame;
  frameColumns(xs, ys, col, () => Math.max(hx, hy), B);
  for (let k = 1; k <= N; k++) {
    for (const y of ys) for (let i = 0; i < 3; i++) B.push(box('beam', [xs[i] + col / 2, xs[i + 1] - col / 2], [y - 0.2, y + 0.2], [lv(k) - hx, lv(k) - slabT], k, { span: 8, dir: 'x', cy: y }));
    for (const x of xs) for (let j = 0; j < 2; j++) B.push(box('beam', [x - 0.2, x + 0.2], [ys[j] + col / 2, ys[j + 1] - col / 2], [lv(k) - hy, lv(k) - slabT], k, { span: 6, dir: 'y', cx: x }));
  }
  slabs(slabT, B);
  SYS.F = { key: 'F', name: '라멘', B, span: 8, slabT, col, hx, hy, depth: hx, label: `보 ${hx} · 판 ${slabT}`, lateral: '강접 골조' };
}

// (c) 무량판: 같은 기둥 격자, 판 ln/33 + 기둥머리 판(ln/3 폭, +0.1), 옆힘은 코어(C11, C42).
{
  const B = [];
  const xs = [0, 8, 16, 24], ys = [0, 6, 12];
  const col = 0.6;
  const ln = 8 - col;
  const slabT = Math.max(VAL.slabMinWall, up5(ln / VAL.flatDrop));
  const dropT = 0.1;
  frameColumns(xs, ys, col, () => slabT + dropT, B);
  const core = { x: [10.5, 13.5], y: [4, 8], t: 0.25 };
  for (let k = 1; k <= N; k++) {
    for (const x of xs) for (const y of ys) {
      const dx = 8 / 3, dy = 6 / 3;
      B.push(box('drop', [Math.max(-0.3, x - dx / 2), Math.min(L + 0.3, x + dx / 2)], [Math.max(-0.3, y - dy / 2), Math.min(W + 0.3, y + dy / 2)], [lv(k) - slabT - dropT, lv(k) - slabT], k, { cx: x, cy: y }));
    }
    const c = core;
    for (const wx of c.x) B.push(box('wall', [wx - c.t / 2, wx + c.t / 2], c.y, [lv(k - 1), lv(k) - slabT], k, { cx: wx, core: true, dir: 'y' }));
    B.push(box('wall', c.x, [c.y[0] - c.t / 2, c.y[0] + c.t / 2], [lv(k - 1), lv(k) - slabT], k, { core: true, dir: 'x' }));
    B.push(box('wall', [c.x[0], c.x[0] + 1.0], [c.y[1] - c.t / 2, c.y[1] + c.t / 2], [lv(k - 1), lv(k) - slabT], k, { core: true, dir: 'x' }));
  }
  for (const wx of core.x) B.push(box('found', [wx - 0.6, wx + 0.6], [core.y[0] - 0.6, core.y[1] + 0.6], [-FOUND_T - 0.15, -0.15], 0, { cx: wx }));
  slabs(slabT, B);
  SYS.P = { key: 'P', name: '무량판', B, span: 8, slabT, dropT, col, core, depth: slabT + dropT, label: `판 ${slabT} (+${dropT})`, lateral: '코어' };
}

// (d) 철골 골조 + 합성 데크: 큰 보(x, 8 m) l/18, 작은 보(y, 6 m) 2.67 m 간격 l/22, 데크 판(C14, C19, C20). 가새 칸은 y=6 줄 가운데 칸과 양 끝 벽 줄.
{
  const B = [];
  const xs = [0, 8, 16, 24], ys = [0, 6, 12];
  const col = 0.35;
  const hg = up5(8 / VAL.steelGirder), hs = up5(6 / VAL.steelSec);
  const deckSpan = 8 / 3;
  const slabT = Math.max(0.13, up5(deckSpan / VAL.deckRatio));
  frameColumns(xs, ys, col, () => hg, B);
  for (let k = 1; k <= N; k++) {
    for (const y of ys) for (let i = 0; i < 3; i++) B.push(box('beam', [xs[i] + col / 2, xs[i + 1] - col / 2], [y - 0.1, y + 0.1], [lv(k) - slabT - hg, lv(k) - slabT], k, { span: 8, dir: 'x', cy: y }));
    for (let i = 0; i <= 9; i++) {
      const x = i * deckSpan;
      for (let j = 0; j < 2; j++) {
        const onCol = xs.some((c) => Math.abs(c - x) < 1e-6);
        B.push(box('beam', [x - 0.08, x + 0.08], [ys[j] + (onCol ? col / 2 : 0.1), ys[j + 1] - (onCol ? col / 2 : 0.1)], [lv(k) - slabT - hs, lv(k) - slabT], k, { span: 6, dir: 'y', cx: x }));
      }
    }
    // 가새: y=6 줄 x 8~16 칸(X 자), x=0·24 줄 y 0~6 칸
    B.push(box('brace', [8, 16], [6, 6], [lv(k - 1), lv(k) - slabT - hg], k, { plane: 'y', at: 6 }));
    for (const x of [0, 24]) B.push(box('brace', [x, x], [0, 6], [lv(k - 1), lv(k) - slabT - hg], k, { plane: 'x', at: x }));
  }
  slabs(slabT, B);
  SYS.S = { key: 'S', name: '철골 가새 골조', B, span: 8, slabT, col, hg, hs, depth: slabT + hg, label: `큰 보 ${hg} · 작은 보 ${hs} · 판 ${slabT}`, lateral: '가새' };
}

// (e) 외피 튜브: 외피 기둥 1.5 m 간격 + 테두리보 0.9, 안쪽은 코어와 12 m 바닥보(l/20)(C22, C23, C36).
{
  const B = [];
  const p = VAL.tubePitch;
  const col = 0.4;
  const sp = 0.9;
  const hb = up5(W / 20);
  const slabT = 0.13;
  const core = { x: [9, 15], y: [3, 9], t: 0.3 };
  const per = [];
  for (let x = 0; x <= L + 1e-6; x += p) { per.push([x, 0]); per.push([x, W]); }
  for (let y = p; y < W - 1e-6; y += p) { per.push([0, y]); per.push([L, y]); }
  for (let k = 1; k <= N; k++) {
    for (const [x, y] of per) {
      const [bx, by] = sq(x, y, col);
      B.push(box('col', bx, by, [lv(k - 1), lv(k) - sp], k, { cx: x, cy: y, tube: true }));
    }
    for (const y of [0, W]) B.push(box('beam', [-col / 2, L + col / 2], [y - col / 2, y + col / 2], [lv(k) - sp, lv(k)], k, { spandrel: true, dir: 'x', cy: y }));
    for (const x of [0, L]) B.push(box('beam', [x - col / 2, x + col / 2], [col / 2, W - col / 2], [lv(k) - sp, lv(k)], k, { spandrel: true, dir: 'y', cx: x }));
    for (let x = 3; x < L; x += 3) {
      if (x > core.x[0] - 0.01 && x < core.x[1] + 0.01) continue;
      B.push(box('beam', [x - 0.1, x + 0.1], [col / 2, W - col / 2], [lv(k) - slabT - hb, lv(k) - slabT], k, { span: W, dir: 'y', cx: x }));
    }
    for (const wx of core.x) B.push(box('wall', [wx - core.t / 2, wx + core.t / 2], core.y, [lv(k - 1), lv(k) - slabT], k, { cx: wx, core: true, dir: 'y' }));
    B.push(box('wall', core.x, [core.y[0] - core.t / 2, core.y[0] + core.t / 2], [lv(k - 1), lv(k) - slabT], k, { core: true, dir: 'x' }));
    B.push(box('wall', [core.x[0], core.x[0] + 2.0], [core.y[1] - core.t / 2, core.y[1] + core.t / 2], [lv(k - 1), lv(k) - slabT], k, { core: true, dir: 'x' }));
  }
  B.push(box('found', [-0.8, L + 0.8], [-0.8, 0.8], [-FOUND_T - 0.15, -0.15], 0, { ring: true }));
  B.push(box('found', [-0.8, L + 0.8], [W - 0.8, W + 0.8], [-FOUND_T - 0.15, -0.15], 0, { ring: true }));
  for (const x of [0, L]) B.push(box('found', [x - 0.8, x + 0.8], [0.8, W - 0.8], [-FOUND_T - 0.15, -0.15], 0, { ring: true, cx: x }));
  for (const wx of core.x) B.push(box('found', [wx - 0.6, wx + 0.6], [core.y[0] - 0.6, core.y[1] + 0.6], [-FOUND_T - 0.15, -0.15], 0, { cx: wx }));
  slabs(slabT, B, [-col / 2, L + col / 2], [-col / 2, W + col / 2]);
  SYS.T = { key: 'T', name: '외피 튜브', B, span: W, slabT, col, hb, sp, pitch: p, core, depth: slabT + hb, label: `바닥보 ${hb}(12 m) · 테두리보 ${sp}`, lateral: '외피 관 + 코어' };
}

// (f) 목조 기둥·보 + CLT 판: 기둥 4 × 6 격자, 집성재 보(y, 6 m) l/15, CLT 5겹 4 m(C21, 추정). 옆힘은 외벽 줄 가새.
{
  const B = [];
  const xs = [0, 4, 8, 12, 16, 20, 24], ys = [0, 6, 12];
  const col = 0.3;
  const hb = up5(6 / VAL.glulam);
  const slabT = VAL.clt5;
  frameColumns(xs, ys, col, () => slabT + hb, B);
  for (let k = 1; k <= N; k++) {
    for (const x of xs) for (let j = 0; j < 2; j++) B.push(box('beam', [x - 0.12, x + 0.12], [ys[j] + col / 2, ys[j + 1] - col / 2], [lv(k) - slabT - hb, lv(k) - slabT], k, { span: 6, dir: 'y', cx: x }));
    for (const y of [0, 12]) B.push(box('brace', [8, 12], [y, y], [lv(k - 1), lv(k) - slabT - hb], k, { plane: 'y', at: y }));
    B.push(box('brace', [12, 16], [6, 6], [lv(k - 1), lv(k) - slabT - hb], k, { plane: 'y', at: 6 }));
  }
  slabs(slabT, B, [-0.15, L + 0.15], [-0.15, W + 0.15]);
  SYS.M = { key: 'M', name: '목조 기둥·보', B, span: 6, slabT, col, hb, depth: slabT + hb, label: `보 ${hb} · CLT ${slabT}`, lateral: '가새' };
}

const ORDER = ['W', 'F', 'P', 'S', 'T', 'M'];
const LETTER = ['a', 'b', 'c', 'd', 'e', 'f'];

// ---- 2. 검사: 하중이 땅까지 (확인 방법 1) ----
// 세로 부재(벽·기둥)마다 바로 아래 층에 같은 자리의 세로 부재가 있고, 1층 세로 부재 아래에는 기초가 있는가.
const overlaps = (a, b) => a[0] < b[1] - 1e-6 && b[0] < a[1] - 1e-6;
const contains = (outer, inner) => outer[0] <= inner[0] + 1e-6 && inner[1] <= outer[1] + 1e-6;
for (const key of ORDER) {
  const B = SYS[key].B;
  const vert = B.filter((b) => b.kind === 'col' || b.kind === 'wall');
  let broken = 0;
  for (const v of vert) {
    if (v.k === 1) {
      const f = B.some((b) => b.kind === 'found' && contains(b.x, [Math.max(b.x[0], v.x[0]), Math.min(b.x[1], v.x[1])]) && overlaps(b.x, v.x) && overlaps(b.y, v.y));
      if (!f) broken++;
    } else {
      const below = vert.some((b) => b.k === v.k - 1 && contains(b.x, v.x) && contains(b.y, v.y));
      if (!below) broken++;
    }
  }
  check(`${SYS[key].name}: 세로 부재 ${vert.length}개가 모두 아래 세로 부재나 기초에 선다`, broken === 0, broken);
  // 보는 양 끝이 세로 부재(또는 큰 보) 위에 얹히는가
  const beams = B.filter((b) => b.kind === 'beam' && !b.spandrel);
  let loose = 0;
  for (const b of beams) {
    const ends = b.dir === 'x' ? [[b.x[0], (b.y[0] + b.y[1]) / 2], [b.x[1], (b.y[0] + b.y[1]) / 2]] : [[(b.x[0] + b.x[1]) / 2, b.y[0]], [(b.x[0] + b.x[1]) / 2, b.y[1]]];
    const ok = ends.every(([ex, ey]) => B.some((s) => s !== b && s.k === b.k && (s.kind === 'col' || s.kind === 'wall' || (s.kind === 'beam')) && ex >= s.x[0] - 0.35 && ex <= s.x[1] + 0.35 && ey >= s.y[0] - 0.35 && ey <= s.y[1] + 0.35 && s.z[1] >= b.z[0] - 1e-6));
    if (!ok) loose++;
  }
  check(`${SYS[key].name}: 보 ${beams.length}개의 양 끝이 받침 위에 있다`, loose === 0, loose);
  SYS[key].clear = r2(H - SYS[key].depth);
}

// ---- 3. 그리기 도구 ----
const PAD = 1.2;
const rect = (x, y) => [[x[0], y[0]], [x[1], y[0]], [x[1], y[1]], [x[0], y[1]]];
const off = (pts, dx, dy) => pts.map(([a, b]) => [r2(a + dx), r2(b + dy)]);

// 평면: 2층 바닥 위 1.2 m 에서 자른다. 세로 부재는 cut, 위의 보·기둥머리 판은 ghost(천장에 있는 것), 판 가장자리는 beyond.
function planPanel(key, i) {
  const s = SYS[key];
  const sh = [];
  const dx = PAD, dy = PAD;
  const k = 2;
  const slab = s.B.find((b) => b.kind === 'slab' && b.k === 1);
  sh.push({ kind: 'polygon', points: off(rect(slab.x, slab.y), dx, dy), role: 'beyond' });
  for (const b of s.B.filter((b) => b.k === k && (b.kind === 'beam' || b.kind === 'drop'))) sh.push({ kind: 'polygon', points: off(rect(b.x, b.y), dx, dy), role: 'ghost' });
  for (const b of s.B.filter((b) => b.k === k && b.kind === 'brace')) {
    const pts = b.plane === 'y' ? [[b.x[0], b.at], [b.x[1], b.at]] : [[b.at, b.y[0]], [b.at, b.y[1]]];
    sh.push({ kind: 'polyline', points: off(pts, dx, dy), role: 'accent' });
  }
  for (const b of s.B.filter((b) => b.k === k && (b.kind === 'col' || b.kind === 'wall'))) sh.push({ kind: 'polygon', points: off(rect(b.x, b.y), dx, dy), role: 'cut' });
  if (s.core) {
    const inside = s.core.x[1] - s.core.x[0] >= 5; // 좁은 코어는 이름을 코어 위에 둔다
    sh.push({ kind: 'text', at: [r2((s.core.x[0] + s.core.x[1]) / 2 + dx), r2((inside ? (s.core.y[0] + s.core.y[1]) / 2 : s.core.y[1] + 1.5) + dy)], text: '코어', size: 's' });
  }
  sh.push({ kind: 'dim', points: [[dx, dy - 0.3], [L + dx, dy - 0.3]], offset: -0.6, text: `${L}` });
  return { title: `평면: ${s.label}`, width: L + 2 * PAD, height: W + 2 * PAD + 0.6, shapes: sh.map((x) => (x.points ? { ...x, points: off(x.points, 0, 0.6) } : x.at ? { ...x, at: [x.at[0], r2(x.at[1] + 0.6)] } : x)) };
}

// 단면: y = 6 줄에서 자르고 +y 쪽을 본다. 자른 부재는 cut, 너머(y > 6)의 세로 부재는 그리지 않는다(단순화, 캡션에 적음).
function sectionPanel(key, i) {
  const s = SYS[key];
  const yc = 6;
  const sh = [];
  const dz = FOUND_T + 0.15 + 0.6;
  const dx = PAD;
  const T = (pts) => off(pts, dx, dz);
  sh.push({ kind: 'polyline', points: T([[-PAD + 0.2, 0], [L + PAD - 0.2, 0]]), role: 'beyond' });
  for (const b of s.B) {
    const hit = b.y[0] <= yc + 1e-6 && b.y[1] >= yc - 1e-6;
    if (!hit && b.kind !== 'brace') continue;
    if (b.kind === 'brace') {
      if (b.plane === 'y' && Math.abs(b.at - yc) < 1e-6) {
        sh.push({ kind: 'polyline', points: T([[b.x[0], b.z[0]], [b.x[1], b.z[1]]]), role: 'accent' });
        sh.push({ kind: 'polyline', points: T([[b.x[0], b.z[1]], [b.x[1], b.z[0]]]), role: 'accent' });
      }
      continue;
    }
    if (b.kind === 'wall' && b.dir === 'x') continue; // 자르는 면과 나란한 벽(y=5, 코어 앞뒤 벽)은 자른 면 밖
    sh.push({ kind: 'polygon', points: T(rect(b.x, b.z)), role: 'cut' });
  }
  // 하중 화살표 하나: 지붕에서 기초까지(맨 왼쪽 안쪽 세로 부재 줄)
  const v = s.B.filter((b) => (b.kind === 'col' || b.kind === 'wall') && b.k === N && b.y[0] <= yc && b.y[1] >= yc && b.dir !== 'x').sort((a, b) => a.x[0] - b.x[0]);
  const pick = v.find((b) => (b.x[0] + b.x[1]) / 2 > 6) || v[0];
  const ax = (pick.x[0] + pick.x[1]) / 2 + 0.9;
  sh.push({ kind: 'arrow', points: T([[ax, lv(N) + 0.9], [ax, -FOUND_T - 0.1]]), role: 'accent' });
  sh.push({ kind: 'dim', points: T([[L + 1.0, lv(1)], [L + 1.0, lv(2) - s.depth]]), offset: 0, text: ' ' });
  sh.push({ kind: 'text', at: T([[L + 1.3, (lv(1) + lv(2) - s.depth) / 2]])[0], text: `${s.clear}`, size: 's', anchor: 'start' });
  return { title: `단면: 구조 두께 ${r2(s.depth)}, 그 아래 ${s.clear}`, width: L + 2 * PAD + 4.2, height: lv(N) + dz + 1.4, shapes: sh };
}

// 축측(경사 투상): u = x + 0.45 y, v = z + 0.32 y. 1·2층만 그리고 2층 바닥판은 뺀다(안이 보이게). 칠하기는 먼 것부터.
const AX = { a: 0.45, b: 0.32 };
const P3 = (x, y, z) => [x + AX.a * y, z + AX.b * y];
function boxFaces(b) {
  const [x0, x1] = b.x, [y0, y1] = b.y, [z0, z1] = b.z;
  if (b.kind === 'brace') {
    const p = b.plane === 'y' ? [[x0, b.at, z0], [x1, b.at, z1], [x0, b.at, z1], [x1, b.at, z0]] : [[b.at, y0, z0], [b.at, y1, z1], [b.at, y0, z1], [b.at, y1, z0]];
    return [{ kind: 'polyline', points: [P3(...p[0]), P3(...p[1])], role: 'accent' }, { kind: 'polyline', points: [P3(...p[2]), P3(...p[3])], role: 'accent' }];
  }
  return [
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], // 앞(−y)
    [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], // 오른쪽(+x)
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], // 위(+z)
  ].map((f) => ({ kind: 'polygon', points: f.map((p) => P3(...p)), role: 'mass' }));
}
function axonPanel(key, i) {
  const s = SYS[key];
  const items = s.B.filter((b) => (b.k === 1 || b.k === 2 || b.k === 0) && !(b.kind === 'slab' && b.k === 2) && !(b.kind === 'drop' && b.k === 2));
  // 층(아래부터) → 종류(기초·세로·보·판) → 먼 y → 작은 x
  const rank = { found: 0, col: 1, wall: 1, brace: 2, beam: 3, drop: 4, slab: 5 };
  const order = (b) => [b.kind === 'slab' || b.kind === 'drop' ? b.k + 0.5 : b.k, rank[b.kind], -b.y[1], b.x[0]];
  items.sort((p, q) => { const a = order(p), c = order(q); for (let j = 0; j < a.length; j++) if (a[j] !== c[j]) return a[j] - c[j]; return 0; });
  // 2층 보가 1층 판 아래에 가려지지 않도록 그대로 순서를 지킨다(판 k=1 은 1.5, 2층 세로 부재는 2)
  const sh = [];
  const dx = 1.0, dz = FOUND_T + 0.15 + 0.4;
  for (const b of items) for (const f of boxFaces(b)) sh.push({ ...f, points: f.points.map(([u, v]) => [r2(u + dx), r2(v + dz)]) });
  return { title: `축측: 옆힘은 ${s.lateral}`, width: L + AX.a * W + 2.2, height: lv(2) + AX.b * W + dz + 0.6, shapes: sh };
}

// ---- 4. 도판 ----
const FIG = {};
// 형식마다 한 장: (a) 평면 (b) 단면 (c) 축측. 여섯 장 모두 같은 칸 너비라 같은 축척이다.
ORDER.forEach((k, i) => {
  const id = `F${i + 2}`;
  FIG[id] = { id, view: 'plan', wide: true, panels: [{ ...planPanel(k, i), view: 'plan' }, { ...sectionPanel(k, i), view: 'section' }, { ...axonPanel(k, i), view: 'axon' }] };
});

// F1: 가르는 축 다섯과 값(다이어그램)
{
  const axes = [
    ['세로 받침', ['벽', '기둥', '코어', '외피']],
    ['바닥 방식', ['한 방향 판', '보와 판', '무량판', '격자 판', '데크 + 보']],
    ['옆힘 받침', ['벽', '강접 골조', '가새', '코어', '외피 관']],
    ['재료', ['RC', '강', '나무', '조적', '섞음']],
    ['큰 공간', ['보·트러스', '입체 트러스', '아치·볼트', '쉘', '케이블·막']],
  ];
  const sh = [];
  const cw = 6.2, gap = 0.6;
  axes.forEach(([name, vals], i) => {
    const x0 = i * (cw + gap);
    sh.push({ kind: 'polygon', points: rect([x0, x0 + cw], [13, 14.6]), role: 'zone', label: name, labelAt: [x0 + cw / 2, 13.8] });
    vals.forEach((v, j) => {
      const y1 = 12.2 - j * 1.9;
      sh.push({ kind: 'polygon', points: rect([x0 + 0.3, x0 + cw - 0.3], [y1 - 1.5, y1]), role: 'mass', label: v, labelAt: [x0 + cw / 2, y1 - 0.75] });
    });
  });
  const tot = 5 * cw + 4 * gap;
  sh.push({ kind: 'polygon', points: rect([0, tot], [-2.6, -0.8]), role: 'zone', label: '구조 형식 = 축 값의 묶음 @ 범위(층 범위 × 평면 범위)', labelAt: [tot / 2, -1.7] });
  axes.forEach((_, i) => sh.push({ kind: 'arrow', points: [[i * (cw + gap) + cw / 2, 2.2], [i * (cw + gap) + cw / 2, -0.7]], role: 'note' }));
  FIG.F1 = { id: 'F1', view: 'diagram', wide: true, width: tot, height: 17.6, shapes: sh.map((x) => (x.points ? { ...x, points: off(x.points, 0, 2.8), ...(x.labelAt ? { labelAt: [r2(x.labelAt[0]), r2(x.labelAt[1] + 2.8)] } : {}) } : x)) };
}

// F5: 스팬을 늘리면 부재가 커진다(확인 방법 2). (a) 스팬–두께 선 (b)(c) 라멘 한 칸 6 m 와 12 m.
const SCAN = [4, 6, 8, 10, 12, 14];
const LINES = {
  'RC 보 l/18.5': (l) => l / VAL.beamCont,
  '철골 보 l/22': (l) => l / VAL.steelSec,
  '집성재 보 l/15': (l) => l / VAL.glulam,
  '무량판 ln/33 + 0.1': (l) => Math.max(VAL.slabMinWall, (l - 0.6) / VAL.flatDrop) + 0.1,
  '벽식 판 l/28 (≥ 0.21)': (l) => Math.max(VAL.slabMinWall, l / VAL.oneWayBoth),
};
const scan = {};
for (const [k, f] of Object.entries(LINES)) {
  scan[k] = SCAN.map((l) => r2(f(l)));
  check(`스팬을 늘리면 ${k} 두께가 줄지 않는다`, scan[k].every((v, j) => j === 0 || v >= scan[k][j - 1]), scan[k]);
  check(`${k}: 4 m → 14 m 에서 커진다`, scan[k][scan[k].length - 1] > scan[k][0], [scan[k][0], scan[k][scan[k].length - 1]]);
}
{
  // 한 장짜리 다이어그램: 왼쪽 그래프(가로 1 m = 2, 세로 1 m = 12), 오른쪽 라멘 한 칸 둘(실제 축척 1 m = 1)
  const gx = (l) => (l - 4) * 2 + 2.6, gy = (d) => d * 12 + 2.4;
  const sh = [];
  for (let l = 4; l <= 14; l += 2) {
    sh.push({ kind: 'polyline', points: [[gx(l), gy(0)], [gx(l), gy(1.0)]], role: 'grid' });
    sh.push({ kind: 'text', at: [gx(l), gy(0) - 0.8], text: `${l}`, size: 's' });
  }
  for (const d of [0, 0.25, 0.5, 0.75, 1.0]) {
    sh.push({ kind: 'polyline', points: [[gx(4), gy(d)], [gx(14), gy(d)]], role: 'grid' });
    sh.push({ kind: 'text', at: [gx(4) - 0.5, gy(d)], text: `${d}`, size: 's', anchor: 'end' });
  }
  sh.push({ kind: 'text', at: [gx(9), gy(0) - 1.9], text: '스팬 (m)', size: 's' });
  sh.push({ kind: 'text', at: [gx(4) - 2.4, gy(1.0) + 1.0], text: '두께·춤 (m)', size: 's', anchor: 'start' });
  // 끝 라벨: 값 순으로 놓고 1.1 이상 띄운다
  const ends = Object.entries(scan).map(([k, vals]) => ({ k, y: gy(vals[vals.length - 1]) })).sort((a, b) => a.y - b.y);
  ends[0].ly = ends[0].y;
  for (let j = 1; j < ends.length; j++) ends[j].ly = Math.max(ends[j].y, ends[j - 1].ly + 1.1);
  for (const [k, vals] of Object.entries(scan)) {
    const pts = SCAN.map((l, j) => [gx(l), r2(gy(vals[j]))]);
    const role = k.startsWith('RC') ? 'accent' : 'beyond';
    sh.push({ kind: 'polyline', points: pts, role });
    const e = ends.find((x) => x.k === k);
    sh.push({ kind: 'text', at: [gx(14) + 0.4, r2(e.ly)], text: k, size: 's', anchor: 'start', ...(role === 'accent' ? { role: 'accent' } : {}) });
  }
  const bay = (l, X0, Y0) => {
    const col = up5(Math.max(0.5, l / 18)); // 기둥 한 변(어림: l/18, 0.5 이상)
    const h = up5(l / VAL.beamCont);
    const x0 = X0;
    sh.push({ kind: 'polyline', points: [[x0 - 0.6, Y0], [x0 + 12 + 2 * 0.7 + 0.6, Y0]], role: 'beyond' });
    for (const x of [x0, x0 + l + col]) sh.push({ kind: 'polygon', points: rect([x, x + col], [Y0, Y0 + H - h]), role: 'cut' });
    sh.push({ kind: 'polygon', points: rect([x0 - 0.3, x0 + l + 2 * col + 0.3], [Y0 + H - VAL.slabMinFrame, Y0 + H]), role: 'cut' });
    sh.push({ kind: 'polygon', points: rect([x0 + col, x0 + l + col], [Y0 + H - h, Y0 + H]), role: 'cut' });
    sh.push({ kind: 'dim', points: [[x0 + col, Y0 + H], [x0 + l + col, Y0 + H]], offset: 0.4, text: ' ' });
    sh.push({ kind: 'text', at: [x0 + col + l / 2, Y0 + H + 1.3], text: `스팬 ${l} · 보 ${h} · 기둥 ${col}`, size: 's' });
    sh.push({ kind: 'dim', points: [[x0 + col + l * 0.3, Y0], [x0 + col + l * 0.3, Y0 + H - h]], offset: 0, text: ' ' });
    sh.push({ kind: 'text', at: [x0 + col + l * 0.3 + 0.3, Y0 + (H - h) / 2], text: `${r2(H - h)}`, size: 's', anchor: 'start' });
    return { h, col };
  };
  const b12 = bay(12, 34, 1.4), b6 = bay(6, 34, 9.0);
  check('라멘 한 칸: 12 m 보가 6 m 보보다 깊다', b12.h > b6.h, [b6.h, b12.h]);
  check('라멘 한 칸: 12 m 기둥이 6 m 기둥보다 굵다', b12.col >= b6.col, [b6.col, b12.col]);
  FIG.F8 = { id: 'F8', view: 'diagram', wide: true, width: 50, height: 17.8, shapes: sh };
  scan._bays = { 6: { h: b6.h, col: b6.col }, 12: { h: b12.h, col: b12.col } };
}

// F6: 방식이 바뀌는 자리(전이). 벽식 위층(벽 4.8 m) × 아래 기둥(8 m). (a) 필로티 위 전이보 (b) 지하 주차장 천장 전이판 (c) 전이 없음(동 아래 주차를 뺌)
const TR = { wallX: [0, 4.8, 9.6, 14.4, 19.2, 24], colX: [0, 8, 16, 24], up: 5, h: 2.9, pil: 4.5, b1: 3.3, mat: 1.0 };
const transfer = {};
function transferPanel(mode0) {
  const noTr = mode0 === 'bad'; // 검사기 확인용: 필로티인데 전이보 대신 보통 판(그리지 않음)
  const mode = noTr ? 'pilotis' : mode0;
  const sh = [];
  const span = 8;
  const tg = up5(span / VAL.transfer);
  const t = VAL.wallRC, col = 0.9, slabT = VAL.slabMinWall;
  const parts = []; // 검사용: { kind, x:[..], z:[..] }
  const P = (kind, x, z, role = 'cut') => { parts.push({ kind, x, z }); sh.push({ kind: 'polygon', points: rect(x, z), role }); };
  const zB1 = -TR.b1;
  const top0 = mode === 'pilotis' ? TR.pil : 0; // 벽식이 시작하는 높이
  // 기초(매트)
  P('found', [-0.8, L + 0.8], [zB1 - TR.mat, zB1]);
  // 지하 1층
  const b1Top = mode === 'raft' ? 0 : 0; // 지면 판 윗면
  const tTop = mode === 'raft' ? tg : 0.3; // 지하 천장 두께: 전이판이면 tg, 아니면 판(0.3 어림)
  if (mode === 'none') {
    for (const x of TR.wallX) P('wall', [x - t / 2, x + t / 2], [zB1, b1Top - tTop]);
  } else {
    for (const x of TR.colX) P('col', [x - col / 2, x + col / 2], [zB1, b1Top - tTop]);
  }
  P(mode === 'raft' ? 'transfer' : 'slab', [-0.5, L + 0.5], [b1Top - tTop, b1Top], mode === 'raft' ? 'zone' : 'cut');
  // 필로티 층
  if (mode === 'pilotis') {
    for (const x of TR.colX) P('col', [x - col / 2, x + col / 2], [0, TR.pil - (noTr ? slabT : tg)]);
    P(noTr ? 'slab' : 'transfer', [-col / 2, L + col / 2], [TR.pil - (noTr ? slabT : tg), TR.pil], 'zone');
  }
  // 벽식 위층
  for (let k = 0; k < TR.up; k++) {
    const z0 = top0 + k * TR.h;
    for (const x of TR.wallX) P('wall', [x - t / 2, x + t / 2], [z0, z0 + TR.h - slabT]);
    P('slab', [-0.3, L + 0.3], [z0 + TR.h - slabT, z0 + TR.h]);
  }
  const zTop = top0 + TR.up * TR.h;
  sh.push({ kind: 'text', at: [L - 0.2, zTop + 1.2], text: '위로 벽식이 이어진다', size: 's', anchor: 'end' });
  sh.push({ kind: 'polyline', points: [[-1.6, 0], [L + 1.6, 0]], role: 'beyond' });
  sh.push({ kind: 'text', at: [-1.2, zB1 / 2], text: 'B1', size: 's', anchor: 'end' });
  sh.push({ kind: 'text', at: [-1.2, (mode === 'pilotis' ? TR.pil : 0) / 2 + (mode === 'pilotis' ? 0 : TR.h / 2)], text: '1층', size: 's', anchor: 'end' });
  // 하중 길: 벽(9.6) → 전이 → 기둥(8) → 기초
  const wx = 9.6;
  if (mode === 'none') {
    sh.push({ kind: 'arrow', points: [[wx + 0.8, zTop - 0.3], [wx + 0.8, zB1 - 0.2]], role: 'accent' });
  } else {
    const zt = mode === 'pilotis' ? TR.pil - tg / 2 : -tg / 2;
    sh.push({ kind: 'arrow', points: [[wx + 0.8, zTop - 0.3], [wx + 0.8, zt + 0.15]], role: 'accent' });
    sh.push({ kind: 'arrow', points: [[wx + 0.8, zt], [8 + 0.8, zt], [8 + 0.8, zB1 - 0.2]], role: 'accent' });
  }
  // 검사: 세로 부재마다 바로 아래를 따라 내려가 기초에 닿는가. 판을 지나면 판 아래 같은 자리의 세로 부재로,
  // 전이 부재에 얹히면 양쪽 가장 가까운 기둥(간격 ≤ 스팬)으로 이어 간다.
  const cxOf = (p) => (p.x[0] + p.x[1]) / 2;
  const under = (z, x) => parts.filter((p) => Math.abs(p.z[1] - z) < 1e-6 && p.x[0] <= x + 1e-6 && x <= p.x[1] + 1e-6);
  const reaches = (m, depth = 0) => {
    if (depth > 40) return false;
    if (m.kind === 'found') return true;
    const x = cxOf(m);
    const b = under(m.z[0], x).filter((p) => p !== m);
    if (!b.length) return false;
    const f = b.find((p) => p.kind === 'found');
    if (f) return true;
    const v = b.find((p) => p.kind === 'wall' || p.kind === 'col');
    if (v) return reaches(v, depth + 1);
    const tr = b.find((p) => p.kind === 'transfer');
    if (tr) {
      const cs = parts.filter((p) => p.kind === 'col' && Math.abs(p.z[1] - tr.z[0]) < 1e-6);
      const left = cs.filter((c) => cxOf(c) <= x + 1e-6).sort((a, c) => cxOf(c) - cxOf(a))[0];
      const right = cs.filter((c) => cxOf(c) >= x - 1e-6).sort((a, c) => cxOf(a) - cxOf(c))[0];
      return !!left && !!right && cxOf(right) - cxOf(left) <= span + 1e-6 && reaches(left, depth + 1) && reaches(right, depth + 1);
    }
    const sl = b.find((p) => p.kind === 'slab');
    if (sl) { const v2 = under(sl.z[0], x).find((p) => p.kind === 'wall' || p.kind === 'col' || p.kind === 'found'); return !!v2 && reaches(v2, depth + 1); }
    return false;
  };
  const walls = parts.filter((p) => p.kind === 'wall');
  const verts = parts.filter((p) => p.kind === 'wall' || p.kind === 'col');
  const broken = verts.filter((v) => !reaches(v)).length;
  transfer[mode0] = { tg, broken, walls: walls.length };
  if (noTr) check('검사기 확인: 전이보 없는 필로티는 끊긴 벽을 잡는다', broken > 0, broken);
  else check(`전이 ${mode}: 벽·기둥이 모두 땅까지 이어진다`, broken === 0, broken);
  const titles = {
    pilotis: `필로티 위 전이보: 스팬 ${span}, 춤 ${tg}`,
    raft: `지하 천장 전이판: 두께 ${tg}`,
    none: '전이 없음: 벽이 지하까지(동 아래 주차 뺌)',
  };
  const dz = TR.b1 + TR.mat + 0.4;
  return { title: titles[mode], width: L + 5.4, height: zTop + dz + 2.0, shapes: sh.map((x) => (x.points ? { ...x, points: off(x.points, 4.0, dz) } : { ...x, at: [r2(x.at[0] + 4.0), r2(x.at[1] + dz)] })) };
}
transferPanel('bad');
FIG.F9 = { id: 'F9', view: 'section', wide: true, panels: ['pilotis', 'raft', 'none'].map(transferPanel) };
// 벽 줄과 기둥 줄의 어긋남(#121 C39 와 같은 셈)
transfer.offsets = TR.wallX.map((x) => r2(Math.min(...TR.colX.map((c) => Math.abs(c - x)))));
transfer.needTransfer = transfer.offsets.filter((d) => d > 0.45).length;

// F7: 큰 공간 덮기. 같은 스팬 36 m 에 넷. 부재 크기는 값 표의 비.
{
  const S = 36, Hc = 6; // 스팬, 받침 높이
  const panels = [];
  const base = (sh, x0, x1) => sh.push({ kind: 'polyline', points: [[x0 - 2, 0], [x1 + 2, 0]], role: 'beyond' });
  const colPair = (sh, t = 0.6) => { for (const x of [0, S]) sh.push({ kind: 'polygon', points: rect([x - t / 2, x + t / 2], [0, Hc]), role: 'cut' }); };
  // (a) 평면 트러스
  {
    const sh = []; base(sh, 0, S); colPair(sh);
    const d = r2(S / VAL.planeTruss), n = 12;
    sh.push({ kind: 'polyline', points: [[0, Hc], [S, Hc]], role: 'accent' });
    sh.push({ kind: 'polyline', points: [[0, Hc + d], [S, Hc + d]], role: 'accent' });
    for (let i = 0; i <= n; i++) sh.push({ kind: 'polyline', points: [[i * S / n, Hc], [i * S / n, Hc + d]], role: 'beyond' });
    for (let i = 0; i < n; i++) sh.push({ kind: 'polyline', points: i < n / 2 ? [[i * S / n, Hc + d], [(i + 1) * S / n, Hc]] : [[i * S / n, Hc], [(i + 1) * S / n, Hc + d]], role: 'beyond' });
    for (const x of [0, S]) sh.push({ kind: 'arrow', points: [[x + 1.2, Hc - 0.3], [x + 1.2, 0.2]], role: 'accent' });
    panels.push({ title: `평면 트러스: 춤 ${d} (1/${VAL.planeTruss})`, d, sh });
  }
  // (b) 입체 트러스
  {
    const sh = []; base(sh, 0, S); colPair(sh);
    const d = r2(S / VAL.spaceTruss), m = 3;
    sh.push({ kind: 'polyline', points: [[0, Hc], [S, Hc]], role: 'accent' });
    sh.push({ kind: 'polyline', points: [[m / 2, Hc + d], [S - m / 2, Hc + d]], role: 'accent' });
    for (let x = 0; x < S - 1e-6; x += m) { sh.push({ kind: 'polyline', points: [[x, Hc], [x + m / 2, Hc + d], [x + m, Hc]], role: 'beyond' }); }
    for (const x of [0, S]) sh.push({ kind: 'arrow', points: [[x + 1.2, Hc - 0.3], [x + 1.2, 0.2]], role: 'accent' });
    panels.push({ title: `입체 트러스: 춤 ${d} (1/${VAL.spaceTruss})`, d, sh });
  }
  // (c) 아치: 오름 S/5, 밀어내는 힘은 버팀이나 당김줄로
  {
    const sh = []; base(sh, 0, S);
    const f = r2(S / VAL.archRise), t = 0.8;
    const arc = (dy) => Array.from({ length: 25 }, (_, i) => { const x = (i / 24) * S; return [r2(x), r2(dy + 4 * f * (x / S) * (1 - x / S))]; });
    sh.push({ kind: 'polygon', points: [...arc(0), ...arc(t).reverse()], role: 'cut' });
    for (const x of [0, S]) sh.push({ kind: 'polygon', points: rect([x - 1.2, x + 1.2], [-1.2, 0]), role: 'cut' });
    sh.push({ kind: 'polyline', points: [[0, -0.6], [S, -0.6]], role: 'accent' });
    sh.push({ kind: 'text', at: [S / 2, -1.5], text: '당김줄', size: 's', role: 'accent' });
    sh.push({ kind: 'arrow', points: [[3.5, 3.4], [0.8, 0.6]], role: 'accent' });
    sh.push({ kind: 'arrow', points: [[S - 3.5, 3.4], [S - 0.8, 0.6]], role: 'accent' });
    panels.push({ title: `아치: 오름 ${f} (1/${VAL.archRise}), 밀어내는 힘은 당김줄`, d: f, sh });
  }
  // (d) 케이블 지붕: 처짐 S/12, 기둥 위 당김(앵커)
  {
    const sh = []; base(sh, -8, S + 8);
    const sag = r2(S / VAL.cable), top = Hc + sag;
    for (const x of [0, S]) sh.push({ kind: 'polygon', points: rect([x - 0.3, x + 0.3], [0, top]), role: 'cut' });
    const cab = Array.from({ length: 25 }, (_, i) => { const x = (i / 24) * S; return [r2(x), r2(top - 4 * sag * (x / S) * (1 - x / S))]; });
    sh.push({ kind: 'polyline', points: cab, role: 'accent' });
    sh.push({ kind: 'polyline', points: [[0, top], [-7, 0]], role: 'accent' });
    sh.push({ kind: 'polyline', points: [[S, top], [S + 7, 0]], role: 'accent' });
    for (const x of [-7, S + 7]) sh.push({ kind: 'polygon', points: rect([x - 1, x + 1], [-1.2, 0]), role: 'cut' });
    sh.push({ kind: 'arrow', points: [[-1.2, top - 0.5], [-1.2, 0.2]], role: 'accent' });
    panels.push({ title: `케이블 지붕: 처짐 ${sag} (1/${VAL.cable}), 기둥과 앵커`, d: sag, sh });
  }
  const mk = (p) => ({ title: p.title, width: S + 18, height: 16, shapes: p.sh.map((x) => (x.points ? { ...x, points: off(x.points, 9, 2.2), ...(x.labelAt ? { labelAt: [r2(x.labelAt[0] + 9), r2(x.labelAt[1] + 2.2)] } : {}) } : { ...x, at: [r2(x.at[0] + 9), r2(x.at[1] + 2.2)] })) });
  FIG.F10 = { id: 'F10', view: 'section', wide: true, panels: panels.slice(0, 2).map(mk) };
  FIG.F11 = { id: 'F11', view: 'section', wide: true, panels: panels.slice(2).map(mk) };
  scan.longSpan = Object.fromEntries(panels.map((p) => [p.title.split(':')[0], p.d]));
}

// ---- 5. 표 ----
// 표 2: 값 표 (방식 × 스팬·부재·바닥 두께). 줄마다 근거와 등급.
const T_VALUES = {
  head: ['형식', '흔한 스팬', '부재 크기(개략)', '바닥 구조 두께', '근거 · 등급'],
  rows: [
    ['벽식(RC)', '벽 간격 3~6 m', '벽 0.18~0.25', `판 ≥ 0.21 (법). 4.8 m 판은 l/28 = ${r2(4.8 / 28)} 라 법 값이 정한다`, '[C5] 2차, [C33] 추정, [C44] 추정'],
    ['라멘(RC)', '6~10 m', `보 춤 l/16~l/21 (8 m → ${up5(8 / 18.5)}), 기둥 0.5~0.9`, '판 ≥ 0.15 (법, 라멘) + 보 춤', '[C6] [C10] 2차, [C3] 원문'],
    ['무량판(RC)', '6~9 m', `판 ln/30, 기둥머리 판이 있으면 ln/33 (7.4 m → ${up5(7.4 / 33)}), 기둥 0.5~0.8`, `${SYS.P.slabT} + 기둥머리 ${SYS.P.dropT}`, '[C11] 2차, [C42] [C43] 추정'],
    ['철골 + 합성 데크', '보 6~12 m (얕은 보 ≤ 10 m)', `작은 보 l/20~l/25, 큰 보 l/15~l/20 (8 m → ${SYS.S.hg})`, `데크 판 스팬/두께 ≤ 28~30, 무지보 3~4.5 m → ${SYS.S.slabT}`, '[C14~C19] 원문, [C20] 추정'],
    ['외피 튜브', '안쪽 기둥 없이 외피~코어 9~15 m', `외피 기둥 간격 1~3 m, 테두리보 깊게(0.9 어림), 바닥보 12 m → ${SYS.T.hb}`, `${SYS.T.slabT} + 바닥보 ${SYS.T.hb}`, '[C22] [C23] 2차, [C36] 추정'],
    ['목조 기둥·보 + CLT', '4~6 m', `집성재 보 l/15~l/18 (6 m → ${SYS.M.hb}), 기둥 0.24~0.36`, `CLT 5겹 ${VAL.clt5} + 보 춤`, '[C21] 추정'],
    ['조적 내력벽', '벽 간격 3~5 m', '벽 0.2~0.4, 개구부는 인방·아치', '판(RC·나무) 0.15~0.2', '[C45] 추정'],
    ['평면 트러스', '15~60 m', 'span/10~/15', '지붕', '[C35] 추정'],
    ['입체 트러스', '기둥 받침 9~24 m, 벽 받침 9~39 m, 20 m 넘어 경제적', 'span/12~/20', '지붕', '[C27] 2차'],
    ['아치·볼트', '20~100 m', '오름 span/4~/8, 밀어내는 힘 ∝ 스팬 ÷ 오름', '지붕', '[C29] 2차, [C35] 추정'],
    ['케이블·막', '30~200 m', 'span/처짐 10~15', '지붕', '[C28] 2차, [C30] 2차'],
    ['전이보', '위 벽·기둥 줄과 아래 기둥 줄 사이', 'span/5.5~/7.5 (한 층 높이까지)', '전이층 한 층의 상당 부분', '[C31] [C32] 원문, [C34] 추정'],
  ],
};

// 표 3: 방식 × 형식 짝. O 가능 / C 조건부(푸는 법) / X 불가(까닭) / ? 미정
const SYS7 = ['W', 'F', 'P', 'S', 'T', 'M', 'B'];
const SYSNAME = { W: '벽식', F: '라멘', P: '무량판', S: '철골 가새', T: '외피 튜브', M: '목조 기둥·보', B: '조적 내력벽' };
const O = (n = '') => ['가능', n], C = (n) => ['조건부', n], X = (n) => ['불가', n], Q = (n) => ['미정', n];
const PAIRS = {
  '평면:열린 한 칸': { W: C('벽 간격(≈5 m)까지. 넘으면 맨 위층이나 전이'), F: C('기둥 간격까지. 넘으면 보가 깊어짐'), P: C('기둥 간격까지. 판 ln/30'), S: O('보 춤을 키워 12 m+'), T: O('안 기둥 없이 바닥보가 폭을 건넘'), M: C('보 스팬 ≈6 m 까지'), B: C('벽 간격 안') },
  '평면:격자': { W: O('벽 줄 = 격자'), F: O('기둥 줄 = 격자'), P: O(), S: O(), T: C('격자는 외피에만, 안은 비움'), M: O(), B: O('벽 줄 = 격자') },
  '평면:방 지나 방': { W: C('내력벽 문 폭 제한, 문 위 인방'), F: O(), P: O(), S: O('가새 칸은 문 자리에서 비킴'), T: O(), M: O('가새 칸 비킴'), B: C('문 폭 제한, 인방·아치') },
  '평면:복도': { W: O('복도 벽 = 세로 내력벽'), F: O(), P: O(), S: O(), T: O(), M: O(), B: O() },
  '평면:아트리움': { W: C('구멍 둘레를 벽으로 받침'), F: O('기둥 사이 칸을 비움'), P: C('구멍이 기둥머리를 피해야(펀칭)'), S: O(), T: O(), M: O(), B: C('구멍 둘레 벽') },
  '평면:방사': { W: C('벽이 방사로 서면 판 스팬이 바깥으로 커짐'), F: C('방사 기둥 격자'), P: O('기둥 자리가 자유'), S: C('방사 보, 이음이 복잡'), T: C('둘레가 원이면 원통 관'), M: C('방사 보'), B: C('방사 벽') },
  '단면:필로티': { W: C('전이층(그림 6)'), F: O('기둥이 땅까지'), P: O('기둥이 땅까지'), S: O(), T: C('1층에서 외피 기둥을 모아 전이'), M: O(), B: C('RC 전이층과 섞음') },
  '단면:이중 층고': { W: C('판 하나를 빼면 벽이 두 층 높이'), F: O('보 없는 칸, 기둥 두 층 길이'), P: O(), S: O(), T: O(), M: C('긴 기둥은 가새·굵기'), B: C('두 층 높이 벽은 두껍게') },
  '단면:보이드': { W: C('구멍 둘레를 벽으로 받침'), F: O(), P: C('기둥머리를 피해서'), S: O(), T: O(), M: O(), B: C('구멍 둘레 벽') },
  '단면:내밈': { W: C('판 내밈 짧게, 벽 끝을 물림'), F: O('내민 보 춤 l/8'), P: C('판 내밈 짧게'), S: O('내민 보'), T: C('외피 밖으로는 짧게'), M: C('내민 보 짧게'), B: C('까치발·내민 판만') },
  '단면:물러남': { W: C('물러난 벽 줄 아래 벽이 있어야, 아니면 전이'), F: O('기둥 줄에서 물러남'), P: O('위 기둥이 아래 기둥 위에'), S: O('기둥 줄에서'), T: C('관 단면이 바뀌어 전이'), M: O('기둥 줄에서'), B: C('아래 벽 위에서만') },
  '단면:지붕 채광': { W: O('벽 사이 판에 구멍'), F: O('보 사이 구멍'), P: C('기둥머리를 피해서'), S: O(), T: O(), M: O(), B: O() },
  '단면:기울어진 벽': { W: C('기운 벽의 옆힘을 판이 이음'), F: C('기운 기둥 + 판 묶음'), P: C('기운 기둥'), S: C('기운 기둥 + 가새'), T: C('외피가 기울면 사선 격자 꼴'), M: C('기운 기둥 + 가새'), B: C('경사 벽(버팀벽)만') },
  '입면:띠창': { W: C('벽 끝을 외피 안으로 물리고 판을 내밈'), F: C('기둥을 외피 안으로 물리고 판·보 내밈'), P: O('판 내밈 + 기둥 물림(돔이노)'), S: C('기둥 물림 + 내민 보'), T: X('정의상: 외피 기둥 1~3 m 마다 띠가 끊긴다. 띠를 이으면 외피가 관이 아니다'), M: C('기둥 물림 + 내민 보'), B: C('내력벽을 띠와 직각으로 두고 긴 면은 비내력') },
  '입면:온 유리': { W: C('내력벽을 유리면과 직각으로'), F: O('커튼월을 판 끝에 건다'), P: O(), S: O(), T: C('유리를 기둥 앞에 걸면, 기둥이 비침'), M: O('커튼월'), B: C('벽을 유리면과 직각으로') },
  '입면:낱창 벽': { W: O(), F: O('비내력 외벽'), P: O(), S: O(), T: O('관이 곧 낱창 벽'), M: O(), B: O('본래 꼴') },
  '입면:열린 모서리': { W: C('모서리 벽을 물리고 판 내밈'), F: C('모서리 기둥 물림 + 내밈'), P: O('판 내밈으로 쉬움'), S: C('모서리 기둥 물림 + 내민 보'), T: C('한두 층만, 모서리 전이'), M: C('모서리 기둥 물림'), B: C('모서리 벽을 남기고 가까이만') },
  '입면:드러난 뼈대': { W: C('벽 끝과 판 끝을 격자로 드러냄'), F: O(), P: C('가로선은 판 끝뿐(보 없음)'), S: O('내화 피복과 함께'), T: O('외피 기둥 격자'), M: O('나무 격자'), B: Q('기둥·보가 없다. 피어와 인방을 뼈대로 볼지 미정') },
  '입면:격자 틀': { W: C('벽 끝·판 끝 격자'), F: O(), P: O(), S: O(), T: O(), M: O(), B: C('피어와 인방') },
  '매스:들어올리기': { W: C('전이층'), F: O(), P: O(), S: O(), T: C('밑에서 외피 기둥을 모음'), M: O(), B: C('RC 전이와 섞음') },
  '매스:내밀기': { W: C('한 층 높이 벽을 깊은 보로'), F: C('층 높이 트러스·깊은 보'), P: C('층 높이 벽·트러스를 더함'), S: C('층 높이 트러스'), T: C('관 벽을 깊은 보로'), M: C('트러스, 짧게'), B: Q('큰 내밈은 당김힘이 필요. 반례 찾기 전') },
  '매스:엇갈려 쌓기': { W: C('위 벽이 아래 벽 위에, 아니면 벽 보'), F: C('기둥 줄을 나눠 씀'), P: C('기둥 줄 공유'), S: C('트러스로 건넘'), T: C('관마다 따로 받침'), M: C('기둥 줄 공유'), B: C('아래 벽 위에서만') },
  '매스:다리로 잇기': { W: C('다리 = 층 높이 벽 보'), F: C('트러스·깊은 보'), P: C('다리만 트러스'), S: O('트러스 다리'), T: C('다리 구조를 따로'), M: C('트러스, 짧게'), B: C('아치 다리') },
  '매스:기단과 탑': { W: C('탑 벽 줄과 기단 기둥 사이 전이(그림 6)'), F: O('기둥 줄을 맞추면'), P: O('기둥 줄을 맞추면'), S: O(), T: C('탑 외피 기둥을 기단에서 모음'), M: C('기단 RC + 위 나무(섞음)'), B: C('기단 위 낮은 탑') },
};
const merged = JSON.parse(readFileSync(join(DIR, '../2026-12-25-form-overlap-merge/merged.json'), 'utf8'));
const formNames = new Set(merged.forms);
for (const f of Object.keys(PAIRS)) check(`형식 이름 ${f} 가 #124 합친 표에 있다`, formNames.has(f), f);
for (const [f, row] of Object.entries(PAIRS)) check(`${f}: 일곱 형식 모두 판정`, SYS7.every((k) => row[k]), Object.keys(row));
const counts = { 가능: 0, 조건부: 0, 불가: 0, 미정: 0 };
for (const row of Object.values(PAIRS)) for (const k of SYS7) counts[row[k][0]]++;
const T_PAIRS = {
  head: ['형식', ...SYS7.map((k) => SYSNAME[k])],
  rows: Object.entries(PAIRS).map(([f, row]) => [f, ...SYS7.map((k) => (row[k][1] ? `**${row[k][0]}**: ${row[k][1]}` : `**${row[k][0]}**`))]),
};
// 표 4: 형식마다 필요한 것 / 정하는 것
const T_NEEDS = {
  head: ['형식', '필요한 것(조건)', '정하는 것(결과)', '옆힘'],
  rows: [
    ['벽식', '위아래 벽 줄이 겹친다. 벽 간격 ≤ 판 스팬. 두 방향 벽', '실 경계 = 벽 줄. 보가 없어 층높이가 낮다. 평면을 바꾸기 어렵다 [C8, C9]', '벽'],
    ['라멘', '두 방향 기둥 줄. 기둥이 땅까지. 보 춤만큼 층높이', '실 경계와 따로 노는 평면. 입면 리듬 = 기둥 간격 [C9]', '강접 골조'],
    ['무량판', '기둥머리 둘레 판 보강(펀칭). 옆힘 받을 코어·벽', '평평한 천장, 기둥 자리 자유, 판 끝 내밈 [C11, C43]', '코어'],
    ['철골 가새', '가새 칸(평면·입면에 자리). 데크 스팬 ≤ 4.5 m. 내화 피복', '긴 스팬, 가새가 입면에 드러날 수 있다 [C14, C15]', '가새'],
    ['외피 튜브', '닫힌 둘레, 촘촘한 외피 기둥, 깊은 테두리보', '안 기둥 없는 바닥, 낱창 입면(창 ≈ 외피의 절반), 1층 큰 개구부엔 전이 [C22, C23]', '외피 관'],
    ['목조 기둥·보', '짧은 스팬, 가새나 CLT 벽, 내화', '촘촘한 격자, 드러난 나무 [C21]', '가새'],
    ['조적 내력벽', '위아래 벽 겹침, 작은 개구부와 인방, 낮은 층수', '낱창 벽, 두꺼운 벽 [C45]', '벽'],
  ],
};
// 표 1: 구조 형식 목록 v0 (이름, 정의, 축 값, 전형 건물, 우리 원자로 적는 법)
const T_LIST = {
  head: ['이름', '정의', '축 값(세로 · 바닥 · 옆힘 · 재료)', '전형 건물', '우리 원자로(범위 기록)'],
  rows: [
    ['벽식', '실 사이 벽이 하중과 옆힘을 받는다', '벽 · 한 방향 판 · 벽 · RC', '국내 판상형·계단실형 아파트 [C7, C41]', '벽(내력) 줄 + 판 @ 층 범위'],
    ['라멘', '기둥과 보가 단단히 이어져 받는다', '기둥 · 보와 판 · 강접 골조 · RC/강', '장수명 공동주택, 사무소 [C6, C9]', '격자 + 기둥 + 보 + 판 @ 층 범위'],
    ['무량판', '보 없이 판이 기둥에 바로 얹힌다', '기둥(+코어) · 무량판 · 코어 · RC', '돔이노(개념) [C25], 주차장·창고', '격자 + 기둥 + 판(기둥머리 판) + 코어 벽'],
    ['철골 가새 골조', '강 기둥·보에 가새로 옆힘을 받는다', '기둥 · 데크 + 보 · 가새 · 강', '사무소, 공장 [C15]', '격자 + 기둥 + 보(큰·작은) + 판 + 가새 줄'],
    ['코어 + 기둥', '코어가 옆힘, 바깥 기둥은 세로힘만', '기둥 + 코어 · 무량판/보 · 코어 · RC/강', '고층 사무소 (추정)', '코어 벽 묶음 + 기둥 + 판'],
    ['외피 튜브', '촘촘한 외피 기둥과 테두리보가 관처럼 옆힘을 받는다', '외피 · 보와 판 · 외피 관 · 강/RC', 'DeWitt-Chestnut(1965 무렵), 옛 WTC [C22]', '외피 기둥 줄(촘촘) + 테두리보 + 코어'],
    ['가새 튜브', '외피에 큰 가새를 둔 관', '외피 · 보와 판 · 외피 가새 · 강', 'John Hancock Center [C24]', '외피 기둥 줄 + 가새 줄'],
    ['묶음 튜브', '관 여럿을 묶음', '외피 + 안 관 · 보와 판 · 관 묶음 · 강', 'Willis Tower [C24]', '관 여럿 @ 층 범위(관마다 끝 층이 다름)'],
    ['목조 기둥·보', '집성재 기둥·보에 CLT 판', '기둥 · 보와 판 · 가새/CLT 벽 · 나무', '중층 목조 (추정)', '격자 + 기둥 + 보 + 판(CLT)'],
    ['CLT 벽식', 'CLT 판을 벽과 바닥으로 쓴다', '벽 · 한 방향 판 · 벽 · 나무', '중층 목조 주택 (추정)', '벽(내력) + 판'],
    ['조적 내력벽', '쌓은 벽이 받는다. 개구부는 인방·아치', '벽 · 판 · 벽 · 조적', '저층 주택 (추정)', '벽(내력, 조적) + 판'],
    ['트러스 지붕', '삼각 부재 묶음이 큰 스팬을 건넘', '기둥/벽 · 트러스 · (아래 구조) · 강/나무', '체육관, 공장 [C35]', '보(트러스 묶음, 부분 후보) + 기둥'],
    ['입체 트러스', '두 방향 트러스 판', '기둥/벽 · 입체 트러스 · (아래) · 강', '전시장 [C27]', '판(입체 트러스, 새 kind 후보)'],
    ['아치·볼트', '누르는 힘만으로 건너고 끝을 민다', '벽/버팀 · 아치 · 버팀 · 조적/RC/강', '격납고, 역사 [C29]', '새 원자 후보(곡선 부재)'],
    ['쉘', '얇은 곡면이 막처럼 힘을 나눈다', '곡면 · 쉘 · 곡면 · RC', 'CNIT [C30]', '판(곡면) — 지금 원자로 못 적음'],
    ['케이블·막', '당기는 힘만으로 건넌다', '기둥 + 앵커 · 케이블/막 · 당김 · 강/막', '경기장 지붕 [C28]', '새 원자 후보(줄·막)'],
  ],
};

const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
const CAP = data.figureCaptions || {};
data.figures = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11'].map((k) => ({ ...FIG[k], caption: CAP[k] || FIG[k].caption || k }));
const TABLES = { '표 1.': T_LIST, '표 2.': T_VALUES, '표 3.': T_PAIRS, '표 4.': T_NEEDS };
for (const sec of data.sections) for (const b of sec.body) if (b && b.table) for (const [p, t] of Object.entries(TABLES)) if (b.table.caption.startsWith(p)) { b.table.head = t.head; b.table.rows = t.rows; }
writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n');

const results = {
  body: BODY, values: VAL,
  systems: Object.fromEntries(ORDER.map((k) => { const s = SYS[k]; return [k, { name: s.name, span: s.span, depth: r2(s.depth), clear: s.clear, label: s.label, members: s.B.length }]; })),
  scan, transfer, pairCounts: counts, pairs: Object.keys(PAIRS).length * SYS7.length,
  checks,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
const fail = checks.filter((c) => !c.pass);
console.log(`검사 ${checks.length - fail.length}/${checks.length} 통과`);
for (const c of fail) console.log('실패:', c.name, '값', JSON.stringify(c.got));
console.log(JSON.stringify({ systems: results.systems, transfer, counts, scan }, null, 0));
process.exitCode = fail.length ? 1 : 0;
