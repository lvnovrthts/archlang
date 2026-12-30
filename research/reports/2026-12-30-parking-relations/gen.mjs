#!/usr/bin/env node
// #167 보고서 생성: 다시 그린 평면(재구성)과 규칙 그림을 만들고 data.json 을 쓴다.
// 사용법: node research/reports/2026-12-30-parking-relations/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-30-parking-relations
// 평면은 실제 도면을 따라 그린 것이 아니다. 지침·공고 문장으로 짠 재구성이고 규칙의 근거로 세지 않는다(C36).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));

// ---- 칸 규칙(앞선 카드 값) ----
const SW = 2.5; // 칸 너비 (#121 C17)
const SD = 5.0; // 칸 깊이
const COL = 0.6; // 기둥 한 변
const PER = 3; // 기둥 사이 칸 수
const SET = 1.0; // 기둥 중심을 통로 선에서 물리는 거리(추정 C34)
const BAY = PER * SW + COL; // 8.1

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const r2 = (v) => Math.round(v * 100) / 100;

// 칸 줄: 통로 선(edge)을 따라 a→b 로 칸을 늘어놓는다. axis 'x' 면 줄이 x 방향, 칸은 edge 에서 dir(+1/-1) 쪽 y 로.
// 칸 셋마다 기둥 하나(0.6)를 끼운다. skip: [[from,to]] 구간(코어 등)은 비운다. 돌려주는 것: shapes, n
function row(axis, a, b, edge, dir, { skip = [], cols = true } = {}) {
  const shapes = [];
  let n = 0;
  let t = a;
  let k = 0;
  const inSkip = (u0, u1) => skip.some(([s0, s1]) => u1 > s0 + 1e-6 && u0 < s1 - 1e-6);
  const put = (u0, u1, v0, v1, role) => {
    const pts = axis === 'x' ? rect(u0, Math.min(v0, v1), u1, Math.max(v0, v1)) : rect(Math.min(v0, v1), u0, Math.max(v0, v1), u1);
    shapes.push({ kind: 'polygon', points: pts.map((p) => p.map(r2)), role });
  };
  while (t + SW <= b + 1e-6) {
    if (inSkip(t, t + SW)) {
      const nxt = Math.min(...skip.filter(([s0, s1]) => t + SW > s0 && t < s1).map(([, s1]) => s1));
      t = nxt;
      k = 0;
      continue;
    }
    put(t, t + SW, edge, edge + dir * SD, 'beyond');
    n++;
    t += SW;
    k++;
    if (k === PER && t + COL + SW <= b + 1e-6 && !inSkip(t, t + COL)) {
      if (cols) {
        const c = edge + dir * SET;
        put(t, t + COL, c - COL / 2, c + COL / 2, 'cut');
      }
      t += COL;
      k = 0;
    }
  }
  return { shapes, n };
}

const T = 0.3; // 벽 두께(그림용)
const band = (x0, y0, x1, y1) => ({ kind: 'polygon', points: rect(x0, y0, x1, y1).map((p) => p.map(r2)), role: 'cut' });
// 지하 벽: 바깥 선에서 안으로 0.3 m 띠 넷. 채움이 칸을 덮지 않게 polygon 띠로 그린다
// gap: { S|N|W|E: [a, b] } 램프가 드는 자리는 벽을 끊는다
function wall(x0, y0, x1, y1, gap = {}) {
  const hz = (y, yy, g) => (g ? [band(x0 - T, y, g[0], yy), band(g[1], y, x1 + T, yy)] : [band(x0 - T, y, x1 + T, yy)]);
  const vt = (x, xx, g) => (g ? [band(x, y0, xx, g[0]), band(x, g[1], xx, y1)] : [band(x, y0, xx, y1)]);
  return [...hz(y0 - T, y0, gap.S), ...hz(y1, y1 + T, gap.N), ...vt(x0 - T, x0, gap.W), ...vt(x1, x1 + T, gap.E)];
}
// 선 벽(램프 옆 벽 등)
const lineWall = (x0, y0, x1, y1) => (x0 === x1 ? band(x0 - T / 2, Math.min(y0, y1), x0 + T / 2, Math.max(y0, y1)) : band(Math.min(x0, x1), y0 - T / 2, Math.max(x0, x1), y0 + T / 2));
const zone = (x0, y0, x1, y1, label, labelAt) => ({ kind: 'polygon', points: rect(x0, y0, x1, y1), role: 'zone', label, ...(labelAt ? { labelAt } : {}) });
const core = (x0, y0, x1, y1, label = '코어', labelAt) => ({ kind: 'polygon', points: rect(x0, y0, x1, y1), role: 'mass', label, ...(labelAt ? { labelAt } : {}) });
const car = (points, text, textAt) => ({ kind: 'arrow', points, role: 'accent', ...(text ? { text, textAt } : {}) });
const walk = (points) => ({ kind: 'arrow', points, role: 'note' });
const txt = (at, text, extra = {}) => ({ kind: 'text', at, text, size: 's', ...extra });
const ghost = (x0, y0, x1, y1, label, labelAt) => ({ kind: 'polygon', points: rect(x0, y0, x1, y1), role: 'ghost', ...(label ? { label, labelAt } : {}) });

function collect(rows) {
  const shapes = [];
  let n = 0;
  for (const r of rows) {
    shapes.push(...r.shapes);
    n += r.n;
  }
  return { shapes, n };
}

// ---- F2 작은 근생·다세대 ----
// (a) 옆 벽 직선 램프 → 끝에서 한 번 돌아 → 한 통로, 막다른 끝
function smallA() {
  const W = 20.6;
  const H = 31;
  const rows = [
    row('y', 6.6, 25.0, 5.0, -1), // 서쪽 줄(통로 선 x 5)
    row('y', 6.6, 30.6, 11.0, +1), // 동쪽 줄(통로 선 x 11)
  ];
  const c = collect(rows);
  const area = W * H;
  const shapes = [
    ...wall(0, 0, W, H, { N: [16.6, 20.2] }),
    zone(16.6, 4.0, 20.2, 31, '램프', [18.4, 20]),
    lineWall(16.4, 7.6, 16.4, 31),
    core(0.4, 25.4, 5.0, 30.6, '코어', [2.7, 28]),
    ...c.shapes,
    car([[18.4, 33.5], [18.4, 3.2], [8, 3.2], [8, 28.5]], '', null),
    txt([8, 30.2], '막다른 끝'),
    txt([18.4, 5.8], '완화', { role: 'note' }),
    walk([[3, 13], [5.6, 13], [5.6, 25.2]]),
    txt([18.4, 34.6], '도로', { role: 'note' }),
  ];
  return { title: `근생 · 옆 벽 램프, 한 번 돌아 · ${c.n}대`, width: 21, height: 36, shapes: shapes.map(fixRampLabel), n: c.n, area };
}
// (b) 도로에서 곧게 들어오는 램프 → 통로와 한 줄, 끝에 T자 돌 자리
function smallB() {
  const W = 21.0;
  const H = 22.0;
  const rows = [
    row('y', 0.4, 10.0, 7.5, -1, { skip: [[0, 6.0]] }), // 서쪽 줄, 아래는 코어
    row('y', 0.4, 10.0, 13.5, +1),
    row('x', 0.4, 20.6, 16.0, +1, { cols: false }), // 북쪽 줄(T 머리)
  ];
  const c = collect(rows);
  const area = W * H;
  const shapes = [
    ...wall(0, 0, W, H, { S: [8.85, 12.15] }),
    zone(8.85, -16.6, 12.15, 0, '램프', [10.5, -8]),
    core(0.4, 0.4, 7.5, 6.0, '코어', [3.9, 3.2]),
    ...c.shapes,
    car([[10.5, -16.2], [10.5, 13.2], [5, 13.2]], '', null),
    txt([16.5, 12.4], 'T자 돌 자리'),
    walk([[4.5, 11], [8.2, 11], [8.2, 6.4]]),
    txt([10.5, -17.4], '도로', { role: 'note' }),
  ];
  return { title: `다세대 · 곧게 들어와 T자 끝 · ${c.n}대`, width: 21, height: 40, shapes: shift(shapes, 0, 18), n: c.n, area };
}
const fixRampLabel = (s) => s;
function shift(shapes, dx, dy) {
  const m = ([x, y]) => [r2(x + dx), r2(y + dy)];
  return shapes.map((s) => {
    const o = { ...s };
    if (o.points) o.points = o.points.map(m);
    if (o.at) o.at = m(o.at);
    if (o.labelAt) o.labelAt = m(o.labelAt);
    if (o.textAt) o.textAt = m(o.textAt);
    return o;
  });
}

// ---- F3 업무·상업 ----
// 공통 몸: 48 × 32, 남 줄 / 통로 / 겹줄 / 통로 / 북 줄, 양 끝 통로 6
function officeBody({ coreAt, northSkip = [], southSkip = [] }) {
  const rows = [
    row('x', 6, 42, 5, -1, { skip: southSkip }),
    row('x', 6, 42, 11, +1, { skip: coreAt }),
    row('x', 6, 42, 21, -1, { skip: coreAt }),
    row('x', 6, 42, 27, +1, { skip: northSkip }),
  ];
  return collect(rows);
}
function officeA() {
  // 램프가 북쪽 통로와 한 줄(동쪽 밖에서 곧게 들어옴), 한 방향 한 바퀴, 코어는 겹줄 가운데
  const c = officeBody({ coreAt: [[19.5, 28.5]] });
  const shapes = [
    ...wall(0, 0, 48, 32, { E: [21, 27] }),
    zone(48, 21, 75, 27, '램프 2차로', [61, 25.2]),
    core(19.5, 11.6, 28.5, 20.4, '코어', [24, 16]),
    ...c.shapes,
    car([[76.5, 24], [3, 24], [3, 8], [45, 8], [45, 22.5], [40, 22.5]], '', null),
    walk([[11, 18.5], [11, 21.6], [19, 21.6]]),
    walk([[36, 2.5], [36, 10.4], [29, 10.4]]),
    txt([60, 29.2], '도로에서 곧게', { role: 'note' }),
  ];
  return { title: `업무 · 곧게 들어와 한 바퀴 · ${c.n}대`, width: 77, height: 34, shapes, n: c.n, area: 48 * 32 };
}
function officeB() {
  // 램프가 서쪽 끝 통로와 한 줄(북쪽 밖에서 내려옴), 곧은 끝 통로를 지나 남쪽 통로로 돎. 두 방향 차로. 코어는 동쪽 짧은 변
  const c = officeBody({ coreAt: [[34.5, 42]] });
  const shapes = [
    ...wall(0, 0, 48, 32, { N: [0, 6] }),
    zone(0, 32, 6, 59, '램프', [3, 46]),
    core(34.5, 11.6, 42, 20.4, '코어', [38.2, 16]),
    ...c.shapes,
    car([[3, 60.5], [3, 8], [30, 8]], '', null),
    car([[3, 13], [3, 24], [30, 24]], '', null),
    walk([[12, 2.5], [12, 10.4], [34, 10.4]]),
    txt([10.5, 46], '도로', { role: 'note' }),
    { kind: 'dim', points: [[6, 32], [6, 21]], offset: 1.2, text: '11' },
  ];
  return { title: `업무 · 끝 통로로 곧게, 한 번 돎 · ${c.n}대`, width: 48, height: 62, shapes, n: c.n, area: 48 * 32 };
}

// ---- F4 아파트 지하 ----
// 몸: 96 × 49, 가로 주 차로 7.0(가운데), 보조 6.0, 세로 연결 통로 6.0. 동 둘(옅은 테두리), 동마다 코어 둘이 겹줄 띠 안에 선다
function aptBody({ cross, cores }) {
  const spans = [];
  let x = 0;
  const xs = [...cross].sort((a, b) => a - b);
  // 세로 통로 사이 칸 줄 구간
  const segs = [];
  let start = 0;
  for (const cx of xs) {
    if (cx > start) segs.push([start, cx]);
    start = cx + 6;
  }
  if (start < 96) segs.push([start, 96]);
  const rows = [];
  for (const [a, b] of segs) {
    const sk = cores.filter(([c0, , c1]) => c0 < b && c1 > a).map(([c0, , c1]) => [c0, c1]);
    rows.push(row('x', a + 0.4, b - 0.4, 5, -1));
    rows.push(row('x', a + 0.4, b - 0.4, 11, +1, { skip: sk.filter((_, i) => cores.find(([c0, y0, c1]) => c0 === _[0] && y0 < 21)) }));
    rows.push(row('x', a + 0.4, b - 0.4, 21, -1, { skip: sk.filter((_, i) => cores.find(([c0, y0, c1]) => c0 === _[0] && y0 < 21)) }));
    rows.push(row('x', a + 0.4, b - 0.4, 28, +1, { skip: sk.filter((_, i) => cores.find(([c0, y0, c1]) => c0 === _[0] && y0 > 21)) }));
    rows.push(row('x', a + 0.4, b - 0.4, 38, -1, { skip: sk.filter((_, i) => cores.find(([c0, y0, c1]) => c0 === _[0] && y0 > 21)) }));
    rows.push(row('x', a + 0.4, b - 0.4, 44, +1));
  }
  void spans;
  void x;
  return collect(rows);
}
function aptCores(cores) {
  return cores.map(([x0, y0, x1, y1], i) => core(x0, y0, x1, y1, i === 0 ? '코어' : '', null));
}
function aptA() {
  const cores = [
    [14, 11.6, 19.6, 20.4],
    [32, 11.6, 37.6, 20.4],
    [60, 28.6, 65.6, 37.4],
    [78, 28.6, 83.6, 37.4],
  ];
  const c = aptBody({ cross: [0, 45, 90], cores });
  const shapes = [
    ...wall(0, 0, 96, 49, { W: [21.25, 27.75] }),
    ghost(8, 9, 44, 23),
    ghost(52, 26, 88, 40),
    zone(-27.4, 21.25, 0, 27.75, '램프', [-13.7, 24.5]),
    ...aptCores(cores),
    ...c.shapes,
    car([[-29, 24.5], [93, 24.5], [93, 41], [48, 41], [48, 26]], '', null),
    walk([[24, 6.5], [24, 10.5], [20, 10.5]]),
  ];
  return { title: `아파트 · 주 차로에 곧게, 고리 · ${c.n}대`, width: 126, height: 51, shapes: shift(shapes, 29, 1), n: c.n, area: 96 * 49 };
}
function aptB() {
  const cores = [
    [14, 11.6, 19.6, 20.4],
    [32, 11.6, 37.6, 20.4],
    [60, 28.6, 65.6, 37.4],
    [78, 28.6, 83.6, 37.4],
  ];
  const c = aptBody({ cross: [0, 45], cores });
  const shapes = [
    ...wall(0, 0, 96, 49, { N: [45, 51] }),
    ghost(8, 9, 44, 23),
    ghost(52, 26, 88, 40),
    zone(45, 49, 51, 76, '램프', [44, 62]),
    ...aptCores(cores),
    ...c.shapes,
    car([[48, 77.5], [48, 24.5], [92, 24.5]], '', null),
    car([[48, 30], [48, 8], [92, 8]], '', null),
    zone(92, 5, 96, 11, ''),
    zone(92, 21, 96, 28, ''),
    zone(92, 38, 96, 44, ''),
    txt([80, 51.5], '동쪽 끝: 막다른 차로 셋 · 돌 자리', { role: 'note' }),
    walk([[70, 42.5], [70, 38.6], [66, 38.6]]),
  ];
  return { title: `아파트 · 짧은 변에서 내려와, 막다른 끝 셋 · ${c.n}대`, width: 96, height: 79, shapes: shift(shapes, 0, 1), n: c.n, area: 96 * 49 };
}

// ---- F5 규칙 그림 ----
function ruleEnd() {
  const s = [
    lineWall(6.75, 24, 6.75, 9.4),
    lineWall(13.25, 24, 13.25, 9.4),
    zone(7, 9.4, 13, 24, '램프', [10, 19]),
    ...row('y', 4.4, 9.4, 7, -1, { cols: false }).shapes,
    ...row('y', 4.4, 9.4, 13, +1, { cols: false }).shapes,
    ...row('x', 0, 22, -1.6, -1, { cols: false }).shapes,
    { kind: 'polyline', points: [[10, 13], [11, 11.6], [21.5, 11.6]], role: 'ghost' },
    txt([18.5, 12.8], '바로 꺾음', { role: 'ghost' }),
    car([[10, 25], [10, 1.4], [21.5, 1.4]]),
    { kind: 'dim', points: [[13.4, 13], [13.4, 9.4]], offset: -1.0, text: '완화' },
    { kind: 'dim', points: [[13.4, 9.4], [13.4, 4.4]], offset: -5.2, text: '곧게 5' },
  ];
  return { title: '램프 끝: 완화 → 곧게 → 갈림에서 돎', width: 22, height: 33, shapes: shift(s, 0, 7) };
}
function ruleColumn() {
  const s = [];
  // 아래 줄(통로 선 y 5), 위 줄(통로 선 y 11), 기둥 셋 사이 한 칸
  for (let i = 0; i < 2; i++) {
    const x0 = 0.3 + i * BAY;
    for (let k = 0; k < 3; k++) {
      s.push({ kind: 'polygon', points: rect(x0 + k * SW, 0, x0 + (k + 1) * SW, 5), role: 'beyond' });
      s.push({ kind: 'polygon', points: rect(x0 + k * SW, 11, x0 + (k + 1) * SW, 16), role: 'beyond' });
    }
  }
  for (const cx of [0.0, BAY, 2 * BAY]) {
    for (const cy of [5 - SET, 11 + SET]) s.push({ kind: 'polygon', points: rect(r2(cx), r2(cy - 0.3), r2(cx + 0.6), r2(cy + 0.3)), role: 'cut' });
  }
  s.push({ kind: 'polyline', points: [[0, 5], [16.8, 5]], role: 'grid' });
  s.push({ kind: 'polyline', points: [[0, 11], [16.8, 11]], role: 'grid' });
  s.push({ kind: 'dim', points: [[0.3, 16], [8.4, 16]], offset: 1.0, text: '8.1' });
  s.push({ kind: 'dim', points: [[17.0, 4], [17.0, 12]], offset: -1.0, text: '8.0' });
  s.push({ kind: 'dim', points: [[17.0, 5], [17.0, 4]], offset: 2.6, text: '1.0' });
  s.push(txt([8.4, 8], '차로 6.0'));
  return { title: '기둥: 칸 셋마다, 통로에서 물려', width: 21, height: 19, shapes: shift(s, 0.5, 0.5) };
}
function ruleHelix() {
  const circ = (cx, cy, r, n = 28) => Array.from({ length: n }, (_, i) => [r2(cx + r * Math.cos((2 * Math.PI * i) / n)), r2(cy + r * Math.sin((2 * Math.PI * i) / n))]);
  const s = [
    ...wall(0, 0, 30, 27),
    lineWall(30, 14, 43, 14),
    lineWall(43, 14, 43, 27),
    lineWall(30, 27, 43, 27),
    ...row('x', 0.4, 29.6, 5, -1, { cols: false }).shapes,
    ...row('x', 0.4, 29.6, 11, +1, { cols: false, skip: [[6, 20]] }).shapes,
    ...row('x', 0.4, 29.6, 21, -1, { cols: false, skip: [[6, 20]] }).shapes,
    { kind: 'polygon', points: circ(13, 16, 6.5), role: 'ghost', label: '가운데', labelAt: [13, 16] },
    { kind: 'polygon', points: circ(36.5, 20.5, 5.8), role: 'zone', label: '모서리', labelAt: [36.5, 20.5] },
  ];
  return { title: '원형 램프: 칸 밖 자기 구역에', width: 44, height: 28, shapes: shift(s, 0, 0.5) };
}

// ---- F1 관계 그림, F6 차례 그림 (diagram) ----
function box(x, y, w, h, label) {
  return { kind: 'polygon', points: rect(x, y, x + w, y + h), role: 'mass', label, labelAt: [x + w / 2, y + h / 2] };
}
function relDiagram() {
  const row = ['도로 · 차 문', '램프', '주 차로(고리)', '칸 줄', '기둥 격자', '위층 구조'];
  const s = [];
  row.forEach((l, i) => s.push(box(i * 15, 14, 12, 5, l)));
  s.push(box(37.5, 1, 12, 5, '코어'));
  const ar = (p, t, at) => ({ kind: 'arrow', points: p, role: 'accent', text: t, textAt: at });
  const tags = ['R1', 'R2·R3', 'R4·R5', 'R6', 'R7'];
  tags.forEach((t, i) => s.push(ar([[i * 15 + 12, 16.5], [i * 15 + 15, 16.5]], t, [i * 15 + 13.5, 20.6])));
  s.push(ar([[41, 6], [36, 14]], 'R9', [36.4, 9.2]));
  s.push(ar([[46, 6], [50, 14]], 'R8', [50.8, 9.2]));
  s.push(ar([[21, 14], [37.5, 4.2]], 'R10', [26.5, 8.2]));
  return { id: 'F1', view: 'diagram', wide: true, width: 88, height: 22, shapes: s };
}
function orderDiagram() {
  const steps = ['1 차 문·사람 문', '2 램프 띠(가장자리)', '3 주 차로 고리', '4 칸 줄 + 기둥', '5 코어를 칸 줄에', '6 위층 맞춤·검사'];
  const s = [];
  steps.forEach((t, i) => {
    const x = (i % 3) * 18;
    const y = i < 3 ? 10 : 0;
    s.push(box(x, y, 14, 5, t));
    if (i % 3 !== 2) s.push({ kind: 'arrow', points: [[x + 14, y + 2.5], [x + 18, y + 2.5]], role: 'accent' });
  });
  s.push({ kind: 'arrow', points: [[43, 10], [43, 7.5], [7, 7.5], [7, 5]], role: 'accent' });
  s.push({ kind: 'arrow', points: [[43, 0], [43, -2], [10, -2], [10, 0]], role: 'note' });
  s.push({ kind: 'text', at: [26.5, -3.2], text: '어긋나면 되돌림', size: 's', role: 'note' });
  return { id: 'F6', view: 'diagram', width: 52, height: 20, shapes: shift(s, 0, 4.2) };
}

const A = smallA();
const Bb = smallB();
const OA = officeA();
const OB = officeB();
const PA = aptA();
const PB = aptB();
const per = (p) => r2(p.area / p.n).toFixed(1);
const R = {
  small: [A, Bb].map((p) => ({ n: p.n, area: r2(p.area), per: per(p) })),
  office: [OA, OB].map((p) => ({ n: p.n, area: r2(p.area), per: per(p) })),
  apt: [PA, PB].map((p) => ({ n: p.n, area: r2(p.area), per: per(p) })),
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(R, null, 1) + '\n');
const pan = (p) => ({ title: p.title, width: p.width, height: p.height, shapes: p.shapes });

const LEG = '굵은 검은 선이 지하 벽, 파란 칸이 램프, 가는 사각형 하나가 주차 한 칸(2.5 × 5.0), 검은 작은 네모가 기둥(칸 셋마다, 통로 선에서 1.0 m 물림), 회색 사각형이 코어, 굵은 파란 화살표가 차가 들어와 도는 길, 가는 화살표가 사람이 칸에서 코어로 가는 길이다';

const figures = [
  {
    ...relDiagram(),
    caption: '주차장 안의 관계 열 가지(R1~R10). 상자는 요소, 화살표는 "앞의 것이 뒤의 것을 정한다"는 방향이다. 규칙의 글과 근거는 표 3 에 있다. 차 문이 램프를 정하고(R1), 램프 끝이 주 차로에 들어가는 꼴을 정하며(R2·R3), 주 차로가 칸 줄을(R4·R5), 칸 줄이 기둥을(R6), 기둥이 위층을 맞추게 한다(R7). 코어는 칸 줄 안에 서고(R8) 주 차로 가에 닿으며(R9), 램프는 코어와 사람 길을 비켜 간다(R10) [C14, C24, C28, C29].',
  },
  {
    id: 'F2',
    view: 'plan',
    wide: true,
    caption: `작은 근생·다세대의 지하 1층 두 꼴(같은 축척, 재구성). ${LEG}. (a) 대지 옆 벽을 따라 1차로 직선 램프(3.3 m)를 내리고, 끝의 완화 칸을 지나 바닥에서 한 번 돌아 통로로 든다. 통로는 막다른 끝이라 차는 칸에 넣었다 빼며 돈다. ${A.n}대, 바닥 ${r2(A.area)}㎡, 대당 ${per(A)}㎡. (b) 도로에서 곧게 내려온 램프가 그대로 통로가 되고, 끝은 T자로 벌려 돌 자리를 만든다. ${Bb.n}대, 대당 ${per(Bb)}㎡. 두 꼴 모두 코어는 도로 쪽(위층 현관 아래) 칸 줄 끝에 선다. 실제 도면을 따라 그린 것이 아니라 표 3 의 규칙과 지침 문장으로 짠 그림이다 [C22, C28, C29, C36].`,
    panels: [pan(A), pan(Bb)],
  },
  {
    id: 'F3',
    view: 'plan',
    wide: true,
    caption: `업무·상업 지하 1층 두 꼴(같은 축척, 재구성). ${LEG}. 몸은 48 × 32 m 로 같고, 남 줄 / 차로 / 겹줄 / 차로 / 북 줄에 양 끝 통로를 두른 꼴이다. (a) 2차로 램프가 북쪽 차로와 한 줄로 동쪽 밖에서 곧게 들어오고, 차는 한 방향으로 한 바퀴 돌아 같은 램프로 나간다. 코어는 겹줄 가운데에 서서 양쪽 차로에서 칸 줄을 따라 걸어 닿는다. ${OA.n}대, 대당 ${per(OA)}㎡(램프 제외). (b) 램프가 서쪽 끝 통로와 한 줄로 북쪽에서 내려와, 곧은 끝 통로(11 m)를 지난 뒤 남쪽·북쪽 차로로 돈다. 코어는 동쪽 짧은 변, 사람이 차로를 건너지 않는 쪽에 둔다. ${OB.n}대, 대당 ${per(OB)}㎡ [C24~C29, C36].`,
    panels: [pan(OA), pan(OB)],
  },
  {
    id: 'F4',
    view: 'plan',
    wide: true,
    caption: `아파트 지하 1층(재구성). ${LEG}. 옅은 테두리 둘은 위의 동이고, 회색 사각형 넷은 동마다 둘인 코어다. 가운데 가로 차로가 주 차로(7.0), 나머지는 보조 차로(6.0)다 [C17]. 차 문이 있는 서쪽 가장자리에서 램프가 주 차로와 한 줄로 들어오고, 세로 연결 통로 셋이 고리를 만든다. 세로·가로 차로가 만나는 곳이 공고가 말하는 "교차로"다 [C15]. ${PA.n}대, 대당 ${per(PA)}㎡. 코어는 겹줄 띠 안, 칸 줄을 끊고 선다 [C10].`,
    ...(({ title, n, area, ...r }) => r)(PA),
  },
  {
    id: 'F8',
    view: 'plan',
    wide: true,
    caption: `아파트 지하 1층의 다른 꼴(그림 4 와 같은 몸과 축척, 재구성). 북쪽 짧은 변에서 램프가 세로 통로와 한 줄로 내려와 주 차로에서 돈다. 동쪽에 세로 통로가 없어 차로 셋이 막다른 끝이 되므로 끝마다 돌 자리(파란 칸)를 둔다 [C18, C29]. ${PB.n}대, 대당 ${per(PB)}㎡. 세로 통로가 하나 줄어 대수는 늘지만 차는 막다른 끝에서 돌아 나와야 한다 [C36].`,
    ...(({ title, n, area, ...r }) => r)(PB),
  },
  {
    id: 'F5',
    view: 'plan',
    wide: true,
    caption: '규칙 그림 둘(같은 축척). (a) 램프 끝: 경사가 바뀌는 곳에 완화 구간을 두고, 곧은 차로를 지난 뒤 차로가 갈라지는 곳에서 돈다. 옅은 선은 #160 그림 2·3 처럼 램프 끝에서 바로 꺾는 길이다 [C2, C27, C28, C29, C30]. (b) 기둥: 칸 셋(7.5)과 기둥(0.6)이 8.1 m 한 칸을 이루고, 기둥 중심을 통로 선에서 1.0 m 물리면 차로 건너 기둥 간격이 8.0 m, 겹줄 안도 8.0 m 가 된다(우리 셈) [C7, C11, C28, C34].',
    panels: [ruleEnd(), ruleColumn()],
  },
  {
    id: 'F7',
    view: 'plan',
    caption: '원형 램프의 자리(재구성). 지름 약 13 m 원을 겹줄 한가운데(옅은 원)에 두면 칸 줄 둘이 14 m 씩 끊기고 원 둘레에 남는 조각은 칸 깊이보다 얕다. 파란 원은 칸 줄 밖 모서리에 덧붙인 자기 구역이다. 지침은 원형을 큰 시설이나 짧고 모난 대지에 쓰고, 이 보고서는 칸 밖 모서리 구역에 따로 둔다고 본다(추정) [C20, C24, C33].',
    ...(({ title, ...r }) => r)(ruleHelix()),
  },
  {
    ...orderDiagram(),
    caption: '우리가 잡는 차례 제안. 차 문과 사람 문 → 램프 띠(가장자리, 끝은 곧게) → 주 차로 고리 → 칸 줄과 기둥(칸 셋마다) → 코어를 칸 줄 안에 → 위층 맞춤과 검사. 6 에서 위층 벽 줄이 기둥과 어긋나면 4 로 돌아가 기둥을 칸 경계 안에서 옮기거나 전이를 고른다(옅은 화살표). 굵은 화살표는 기본 흐름이다 [C8, C9, C10, C14].',
  },
];

// ---- 글 ----
const claims = [
  // 앞선 카드 인용
  { id: 'C1', claim: '경사로 차로 너비는 직선 2차로 6 m·곡선 2차로 6.5 m 이상, 종단경사는 직선 17%·곡선 14% 이하, 곡선부 내변반경 6 m(50대 이하 5 m) 이상이고, 50대 이상 경사로는 2차로 또는 진입·진출 분리다(#142 C1~C5 를 등급 그대로 인용).', source: 'S1', locator: 'R-2026-12-27-parking-ramp C1~C5 (주차장법 시행규칙 제6조 제1항 제5호)', quote: '', grade: '원문확인', verifier: '#142' },
  { id: 'C2', claim: '50대 이상 경사로에는 경사가 최대 종단경사도의 1/2 이하인 완화구간을 둔다(#142 C7 인용).', source: 'S1', locator: 'R-2026-12-27-parking-ramp C7 (제6조 제1항 제5호 사목 2))', quote: '', grade: '원문확인', verifier: '#142' },
  { id: 'C3', claim: '완화구간 길이(별표 1)는 앞선 카드들도 열지 못했고 3.6 m 어림을 쓴다(#142 C8). 이 보고서의 그림도 같은 어림이다.', source: 'S1', locator: 'R-2026-12-27-parking-ramp C8', quote: '', grade: '추정', verifier: '' },
  { id: 'C4', claim: '직각 칸 2.5 × 5.0 과 차로 6.0 으로 칸과 차로만 센 대당 면적은 20.0㎡ 다(#121 C17). 8대 이하 부설주차장은 차로 2.5 m 이상이다(#121 C25).', source: 'S2', locator: 'R-2026-12-25-parking-depth C17, C25', quote: '', grade: '원문확인', verifier: '#121' },
  { id: 'C5', claim: '#155 계산에서 들어오는 차로 3.0 에서 6.0 차로로 90° 도는 램프 끝은 승용이 0.31 m 여유로 지나고 소형은 0.06 m 넘으며, 들어오는 차로가 3.5 m 면 소형도 지난다.', source: 'S3', locator: 'R-2026-12-28-ramp-basement C33, C34', quote: '', grade: '원문확인', verifier: '#155' },
  { id: 'C6', claim: '12-29 회의는 #160 그림 2·3 에서 램프 끝에서 차 길이 바로 꺾임, 램프 끝이 지하 벽을 마주 봄, 반원 램프가 칸 한가운데를 차지함을 찾았고, 77대를 믿을 결과로 쓰지 않기로 했다.', source: 'S4', locator: '회의록 3절 "주차", #160 평가 코멘트', quote: '평면 한 가운데에 원형 호형 램프를 똭 박질 않나', grade: '원문확인', verifier: '' },
  // 실제 사례
  { id: 'C7', claim: 'SH 장수명주택 연구는 지하주차장 기둥을 8~9 m 장스팬으로 두고 8 × 8 m 격자에 칸(2.3 × 5.0) 셋을 넣으며, 두 줄(10 m)과 차로 6 m 로 16 m 한 묶음을 짠다.', source: 'S5', locator: '2.1절 p.86, 3.2절 p.90~91', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C8', claim: '같은 연구의 예제 단지에서 기둥이 주차 격자와 어긋나면 대당 36.3㎡, 맞으면 35.1㎡ 다.', source: 'S5', locator: '표 4, p.90', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C9', claim: 'SH 사례 1(지하 1층, 21,523㎡)은 509대가 전이층을 두면 517대로, 사례 2(지하 2층, 17,873㎡)는 436대가 442대로 는다. 대당 42.3·41.0㎡ 다(우리 나눗셈).', source: 'S5', locator: '2.2절 표 1·표 2, p.87~88', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C10', claim: '같은 연구는 주차장이 지하 코어부에 바로 이어지고 코어 자리는 주차에 쓰지 못하는 면적으로 뺀다고 쓴다.', source: 'S5', locator: '2.1절 p.86, 3.3절 p.91', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C11', claim: '아파트 지하주차장 모듈 연구는 6칸 모듈을 8.1 × 8.0 m(층마다 6대), 8칸 모듈을 10.7 × 8.0 m(기둥 0.5 포함, 안목 10.2)로 둔다.', source: 'S6', locator: '3.1절 p.54, 각주 12', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C12', claim: '2000년 이후 아파트 11곳의 지하주차장 대당 면적 평균은 지상주차가 있으면 31.1㎡, 없으면 37.6㎡ 이고, 부산 한 단지(지하 2층, 약 58,025㎡)는 7.5 × 8.0 m 모듈이다.', source: 'S7', locator: 'p.49 표, 5절 p.52~53', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C13', claim: '강변역 센트럴 아이파크(215세대, 지하 2층) 공고는 필로티와 일부 세대가 지하주차장 램프로 소음·눈부심을 받는다고 쓰고, 지하 차로 너비를 6.0 m 이상, 지하 2층 일부만 높이 2.7 m 로 적는다.', source: 'S8', locator: 'p.44(어림), p.49 표 "주차장 차로 및 출입구의 높이"', quote: '지하주차장 램프로 인한 소음 및 눈부심 현상이 발생할 수 있습니다', grade: '원문확인', verifier: '' },
  { id: 'C14', claim: '공고 넷 가운데 셋(강변역, 시티오씨엘 6단지, 아크로 리츠카운티)은 주차대수를 최대로 확보하려고 기둥 간격이 일정하지 않아 일부 칸에서 문을 열 때 기둥과 간섭한다고 쓴다.', source: 'S8', locator: 'S8 p.46, S10 p.58, S11 p.69·86(어림)', quote: '주차대수 최대확보를 위하여 기둥 간격이 일정하지 않아', grade: '원문확인', verifier: '' },
  { id: 'C15', claim: '공고 넷 모두(강변역, 우미린 어반파크, 시티오씨엘 6단지, 아크로 리츠카운티) 지하주차장 일부 구간에 교차로가 생기고 그곳에서 보행자와 차량 동선이 간섭할 수 있다고 쓴다.', source: 'S9', locator: 'S8 p.46, S9 p.48, S10 p.58, S11 p.68(어림)', quote: '일부 구간에서 교차로가 형성되며', grade: '원문확인', verifier: '' },
  { id: 'C16', claim: '울산 다운2지구 우미린 어반파크(731세대, 11개 동, 지하 2층) 공고는 단지 주출입구·지하주차장 출입구·회차로가 107·108동 옆에 함께 있고, 108동 1호 뒤에 램프가, 111동 지하 1층에 지하주차장 진입 통로가 있다고 쓴다.', source: 'S9', locator: 'p.47, p.52, p.53(어림)', quote: '단지 주출입구, 지하주차장 출입구 및 회차로가 위치하여', grade: '원문확인', verifier: '' },
  { id: 'C17', claim: '같은 공고의 차로 표는 주동선 7 m, 보조동선 6 m 이고, 지하 1층의 택배차 통행 구간(높이 2.7 m)은 전 동에 닿도록 계획했다고 쓴다.', source: 'S9', locator: 'p.48, p.58 표(어림)', quote: '주동선 7m, 보조동선 6m', grade: '원문확인', verifier: '' },
  { id: 'C18', claim: '시티오씨엘 6단지(1,734세대, 지하 2층) 공고는 지하주차장 일부 공간에 회차 공간이 없어 불편할 수 있고, 동마다 주차 뒤 동 출입구까지의 동선과 연결통로의 길이·형태가 다르며, 근생 주차장은 따로 구획한다고 쓴다.', source: 'S10', locator: 'p.53, p.58, p.59(어림)', quote: '일부 공간에 회차 공간이 없어 이용이 불편할 수 있습니다', grade: '원문확인', verifier: '' },
  { id: 'C19', claim: '아크로 리츠카운티(707세대, 지하 5층) 공고는 지상에서 바로 드는 지하 1~2층 차로 높이를 3.0 m, 지하 3~5층을 2.3 m 로 적고, 지하 2층을 근생과 나눠 쓰며 지하 출입구와 엘리베이터 홀 꼴이 동마다 다르다고 쓴다.', source: 'S11', locator: 'p.43 표, p.69, p.86(어림)', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C20', claim: '광주의 주차장 49곳을 조사한 연구에서 곡선 램프는 16곳, 직선 램프는 33곳이고, 곡선 램프는 90° 꺾임 꼴로 다뤘으며 반시계 방향 곡선에 최대 경사 약 12% 를 권한다.', source: 'S12', locator: '1.3절, 4.2절, 표 4·표 7·표 8, 결론', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C21', claim: '광주의 다중이용시설 6곳(마트, 영화관, 관공서 등)의 직선 램프 출입부 경사는 7~17% 였다.', source: 'S13', locator: '표 1, p.610', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C22', claim: '서울연구원 연구는 근린생활시설 건물을 바닥 약 200㎡, 연면적 500~700㎡, 4층 안팎으로 보고, 서울 조례의 134㎡당 1대 기준을 들며, 좁은 대지에는 승강식 기계주차 14~18대를 제안한다.', source: 'S14', locator: 'p.92~93, p.97', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C23', claim: '울산 KTX 복합 주차시설은 지하 1~4층을 주차로 쓰고 약 1,000대가 한꺼번에 드나들게 램프와 출입구를 나눴다. 하남의 주차 사옥은 램프가 지나는 층에 상가를 둘 수 없었고 흩어진 코어를 가운데로 모았다.', source: 'S15', locator: 'SPACE 695호 좌담', quote: '', grade: '2차자료', verifier: '' },
  // 지침
  { id: 'C24', claim: 'Boise 주차건물 지침은 주차하지 않는 램프(원형 나선이 가장 흔함)를 공항·카지노·대형 판매·행사 시설과 작거나 모난 대지에 쓰고, 이것이 효율을 낮춘다고 쓴다.', source: 'S16', locator: 'p.14', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C25', claim: '같은 지침은 계단·엘리베이터 탑을 보행자가 차로를 건너지 않도록 두고, 계단은 대개 죽은 모서리에, 엘리베이터는 보행 방향의 끝에 둔다고 쓴다.', source: 'S16', locator: 'p.22, p.28', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C26', claim: '같은 지침은 두 방향 끝 회전 통로를 26 ft(약 7.9 m) 이상으로, 회전 통로 양쪽 첫 칸을 물리고, 기둥 옆 칸을 약 1 ft 넓히라 하며, 기둥이 시야를 가리는 단스팬을 권하지 않는다.', source: 'S16', locator: 'p.26, p.31', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C27', claim: '미국 주차건물 강의 자료는 이웃 경사 차가 10% 이상이면 그 차의 절반 경사로 10~13 ft 의 이음 경사를 두고, 작은 건물은 계단을 양 끝에 두되 계단실이 차로 회전 폭을 줄이지 않게 하며, 60 ft 장스팬 건물이 대당 275~350 sf(약 25.5~32.5㎡)라고 쓴다.', source: 'S17', locator: 'p.3, p.8, p.19', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C28', claim: 'Vancouver 주차 설계 보충 지침은 차가 10 m 넘게 후진하지 않게 하고, 가파른 램프 아래 끝에 7.5~10% 이음을 4 m 이상 두며, 칸으로 들어온 기둥은 통로에서 물리고, 기둥 사이 칸 셋은 7.5 m 이상, 벽 옆 칸은 2.7 m 로 한다.', source: 'S18', locator: '§1.1, §2.1 주 1·2, §2.3', quote: 'does not require a vehicle to back up for more than 10 m', grade: '원문확인', verifier: '' },
  { id: 'C29', claim: '싱가포르 LTA 지침은 막다른 통로의 끝 칸을 3.0 m 로 넓히고, 한 방향 순환과 입구·출구 분리를 권하며, 칸과 이웃 램프는 같은 높이여야 하고, 램프와 바닥 사이에 1~1.5 m(1:20) 이음을 권한다.', source: 'S19', locator: '항목 1, 4, 9, 10', quote: '', grade: '원문확인', verifier: '' },
  { id: 'C30', claim: '서울시 공영주차장 디자인 가이드라인은 출구 표시 뒤에 갈림길이 없어야 한다고 쓰고, 보행 통로를 1.0 m 로 차로와 나눠 표시한다.', source: 'S20', locator: 'p.109, p.6~7, p.77', quote: '출구 표시 이후 갈림길이 없어야 한다', grade: '원문확인', verifier: '' },
  { id: 'C31', claim: 'Essex 설계 지침은 지하주차장 램프를 도로에서 바로 들고, 모든 지하주차장에 지상 출입 로비로 가는 엘리베이터를 두게 한다.', source: 'S21', locator: 'Underground parking 쪽', quote: 'must be located directly off a street', grade: '원문확인', verifier: '' },
  { id: 'C32', claim: 'IStructE 주차장 설계 권고(목차)는 막다른 주차(5.4.2), 기둥 위치(5.3.7), 엘리베이터와 계단 코어(4.3)를 따로 다루지만, 이번에는 본문을 열지 못했다.', source: 'S22', locator: '목차 p.v~vii', quote: '', grade: '원문확인', verifier: '' },
  // 해석·추정
  { id: 'C33', claim: '원형·반원 램프를 주차 바닥 한가운데에 둔 실제 사례는 이번 자료에서 하나도 보지 못했다. "가운데 금지"는 C24 의 쓰임 조건과 칸 줄이 끊기는 셈에서 나온 추정이다.', source: 'S23', locator: '이 보고서 해석', quote: '', grade: '추정', verifier: '' },
  { id: 'C34', claim: '기둥 중심을 통로 선에서 1.0 m 물리면 차로 건너 기둥 간격이 6.0 + 2 × 1.0 = 8.0 m, 겹줄 안이 10.0 − 2 × 1.0 = 8.0 m 가 되어 C7 의 8 × 8 격자와 맞는다(우리 셈).', source: 'S23', locator: 'gen.mjs SET', quote: '', grade: '추정', verifier: '' },
  { id: 'C35', claim: '부산 단지의 7.5 m 모듈은 옛 칸 너비 2.3 × 3 + 기둥 0.6 = 7.5 로 읽힌다(우리 셈, 원문은 칸 수를 쓰지 않음).', source: 'S23', locator: 'C12 와 견줌', quote: '', grade: '추정', verifier: '' },
  { id: 'C36', claim: '그림 2~4 의 평면 여섯은 실제 도면을 따라 그린 것이 아니라 C13~C31 의 문장과 앞선 카드 값으로 짠 재구성이다. 규칙의 "몇 곳 중 몇 곳"에 넣지 않는다.', source: 'S23', locator: 'gen.mjs', quote: '', grade: '추정', verifier: '' },
  { id: 'C37', claim: '램프 끝에서 완화구간 뒤 곧은 차로를 한 칸 깊이(5 m) 이상 두고 첫 갈림·꺾임을 그 뒤에 두자는 길이는 C27~C30 을 묶은 우리 제안이고, 지침에 그 숫자가 그대로 있지는 않다.', source: 'S23', locator: '이 보고서 해석', quote: '', grade: '추정', verifier: '' },
  { id: 'C38', claim: `재구성 평면의 대수와 대당 면적(벽 안 바닥 ÷ 대수, 램프 제외): 근생 ${A.n}대 ${per(A)}㎡, 다세대 ${Bb.n}대 ${per(Bb)}㎡, 업무 ${OA.n}대 ${per(OA)}㎡ · ${OB.n}대 ${per(OB)}㎡, 아파트 ${PA.n}대 ${per(PA)}㎡ · ${PB.n}대 ${per(PB)}㎡.`, source: 'S23', locator: 'results.json', quote: '', grade: '원문확인', verifier: '' },
];

const sources = [
  { id: 'S1', title: '#142 램프 꼴 넷과 회전 궤적 (R-2026-12-27-parking-ramp)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-27-parking-ramp/', kind: '해설' },
  { id: 'S2', title: '#121 주차 깊이 (R-2026-12-25-parking-depth)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-parking-depth/', kind: '해설' },
  { id: 'S3', title: '#155 램프와 지하 함께 놓기 (R-2026-12-28-ramp-basement)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-28-ramp-basement/', kind: '해설' },
  { id: 'S4', title: '12-29 저녁 회의록과 #160 평가 코멘트', url: 'https://github.com/lvnovrthts/archlang/issues/160', kind: '원전' },
  { id: 'S5', title: '지하공간을 활용한 장수명 공동주택 구조계획(SH 사례 셋), 한국과학기술정보 게재 논문 JAKO201713056891545', url: 'https://koreascience.kr/article/JAKO201713056891545.pdf', kind: '논문' },
  { id: 'S6', title: '공동주택 지하주차장 8-Bay 주차 모듈 공사비 비교, 한국건설관리학회논문집 20(1) 2019', url: 'https://koreascience.or.kr/article/JAKO201912261946655.pdf', kind: '논문' },
  { id: 'S7', title: '김진원·배병호, 지하주차장 층고 축소를 위한 PC공법 적용 사례, 건축구조 14(1) 2007', url: 'https://koreascience.kr/article/JAKO200762680435454.pdf', kind: '논문' },
  { id: 'S8', title: '강변역 센트럴 아이파크 입주자모집공고문(2024)', url: 'https://files-scs.pstatic.net/2024/06/09/EcdzyP91ZJ/2024000226%20강변역%20센트럴%20아이파크%20입주자모집공고문.pdf', kind: '도면' },
  { id: 'S9', title: '울산 다운2지구 우미 린 어반파크 입주자모집공고문(2024)', url: 'https://files-scs.pstatic.net/2024/11/06/JQt1buEZx2/2024000632%20울산%20다운2지구%20우미%20린%20어반파크%20입주자모집공고문.pdf', kind: '도면' },
  { id: 'S10', title: '시티오씨엘 6단지 입주자모집공고문(2024)', url: 'https://files-scs.pstatic.net/2024/09/27/nJB6BOJ6lM/2024000507%20시티오씨엘%206단지%20입주자모집공고문.pdf', kind: '도면' },
  { id: 'S11', title: '아크로 리츠카운티 입주자모집공고문(2024)', url: 'https://files-scs.pstatic.net/2024/11/26/AbsTyfOdgh/2024000672%20아크로%20리츠카운티%20입주자모집공고문%20%281%29.pdf', kind: '도면' },
  { id: 'S12', title: '주차장 램프의 유형과 요소 결정(광주 49곳), 대한토목학회논문집 33(5) 2013', url: 'https://koreascience.kr/article/JAKO201330258587578.pdf', kind: '논문' },
  { id: 'S13', title: '직선 주차램프 출입부 종단곡선(광주 다중이용시설 6곳), 2015', url: 'https://koreascience.kr/article/JAKO201518564243849.pdf', kind: '논문' },
  { id: 'S14', title: '이광훈·홍우식, 근린생활시설 주차 개선 방안, 교통 기술과 정책 11(4) 2014', url: 'https://koreascience.kr/article/JAKO201413361962677.pdf', kind: '논문' },
  { id: 'S15', title: 'SPACE 695호(2025-10) 주차 건물 좌담', url: 'https://vmspace.com/report/report_view.html?base_seq=MzU5OQ==', kind: '해설' },
  { id: 'S16', title: 'CCDC Boise Parking Structure Design Guidelines 발췌(City of Lake Forest Park 게시)', url: 'https://www.cityoflfp.gov/DocumentCenter/View/7697/Excerpts-from-Boise-Parking-Structure-Design-Guidelines', kind: '표준' },
  { id: 'S17', title: 'PDHonline G202 Parking Structure Design 강의 자료', url: 'https://www.pdhonline.com/courses/g202/g202content.pdf', kind: '해설' },
  { id: 'S18', title: 'City of Vancouver Parking and Loading Design Supplement(superseded 판)', url: 'https://vancouver.ca/files/cov/bulletin-parking-loading-design-supplement-superseded.pdf', kind: '표준' },
  { id: 'S19', title: 'LTA Quick Guide 17 (Singapore) 주차 설계 흔한 지적', url: 'https://www.lta.gov.sg/content/dam/ltagov/who_we_are/statistics_and_publications/quick_guide_for_development_proposals/quick_guide_17.pdf', kind: '표준' },
  { id: 'S20', title: '서울시 공영주차장 디자인 가이드라인(서울디자인재단, 2018)', url: 'https://www.designdb.com/usr/upload/board/zboardphotogallery176/20230417102022181_8961.0.pdf', kind: '표준' },
  { id: 'S21', title: 'Essex Design Guide, Underground parking', url: 'https://www.essexdesignguide.co.uk/design-details/parking-design/underground-parking/', kind: '표준' },
  { id: 'S22', title: 'IStructE Design recommendations for multi-storey and underground car parks, 앞부분(목차)', url: 'https://www.istructe.org/IStructE/media/Public/Prelims-Car-park-design.pdf', kind: '표준' },
  { id: 'S23', title: '이 보고서의 셈과 해석(gen.mjs, results.json)', url: 'https://github.com/lvnovrthts/archlang/blob/claude/research-167-parking-relations/research/reports/2026-12-30-parking-relations/gen.mjs', kind: '해설' },
];

const caseTable = {
  caption: '표 1. 모은 실제 사례(원문 문장으로 확인한 것만). 평면 그림을 열어 본 곳은 없다(한계). 빈칸 "—" 은 자료가 말하지 않은 것이다.',
  head: ['곳', '규모', '램프 꼴·자리', '차로', '코어·사람 길', '기둥·칸', '대당 면적', '근거'],
  rows: [
    ['강변역 센트럴 아이파크(서울)', '아파트 215세대, 지하 2층', '동 필로티 곁(소음·눈부심)', '6.0 이상, 교차로 있음', '동별 계단·EV 자리에 따라 거리 다름', '간격 일정하지 않음(문 간섭)', '—', 'C13~C15'],
    ['우미린 어반파크(울산)', '아파트 731세대, 11동, 지하 2층', '단지 주출입구·회차로와 함께(107·108동 곁), 111동 지하 1층 진입 통로', '주동선 7, 보조 6, 교차로 있음', '2.7 m 길이 전 동에 닿음', '—', '—', 'C15~C17'],
    ['시티오씨엘 6단지(인천)', '아파트 1,734세대, 지하 2층', '램프 지붕(캐노피), 출차 경광등', '교차로 있음, 회차 공간 없는 곳 있음', '동마다 연결통로 길이·꼴 다름', '간격 일정하지 않음', '—', 'C14, C15, C18'],
    ['아크로 리츠카운티(서울)', '아파트 707세대, 지하 5층', '지상에서 바로 드는 층은 B1~B2', '교차로 있음, B1~B2 높이 3.0', '지하 출입구·EV 홀 동마다 다름', '기둥·벽 간격 일정하지 않음', '—', 'C14, C15, C19'],
    ['SH 사례 1', '아파트, 지하 1층 21,523㎡', '—', '두 줄 + 6 m = 16 m 묶음', '코어부는 주차에서 뺌', '8 × 8 격자, 칸 셋', '42.3㎡(509대)', 'C7, C9, C10'],
    ['SH 사례 2', '아파트, 지하 2층 17,873㎡', '—', '같음', '같음', '같음, 전이로 +6대', '41.0㎡(436대)', 'C7, C9'],
    ['부산 아파트(PC 적용)', '아파트, 지하 2층 약 58,025㎡', '—', '—', '—', '7.5 × 8.0 모듈', '—', 'C12'],
    ['아파트 11곳 평균(2000~)', '아파트', '—', '—', '—', '—', '31.1(지상주차 있음)/37.6㎡', 'C12'],
    ['광주 주차장 49곳', '여러 용도', '직선 33, 곡선(90°) 16', '—', '—', '—', '—', 'C20'],
    ['광주 다중이용시설 6곳', '마트·영화관·관공서', '직선 램프, 출입부 7~17%', '—', '—', '—', '—', 'C21'],
    ['울산 KTX 복합 주차', '지하 1~4층, 약 1,000대', '램프와 출입구 나눔', '—', '—', '—', '—', 'C23'],
    ['서울 근생(통계)', '바닥 약 200㎡, 4층 안팎', '대개 램프 없음(법정 4~5대)', '8대 이하 차로 2.5', '—', '—', '—', 'C4, C22'],
  ],
};

const ruleTable = {
  caption: '표 3. 관계 규칙표(#170 이 옮겨 쓸 꼴). "몇 곳 중 몇 곳"은 그 짝을 말하는 실제 사례만 분모로 센다. 지침은 따로 센다. 재구성 그림(F2~F4)은 분모에 넣지 않는다 [C36]. "꼭"은 이 보고서가 막음으로 두자고 제안하는 것(결정 요청 #167-가).',
  head: ['번호', '짝', '규칙', '사례', '지침', '어길 수 있는 조건', '제안'],
  rows: [
    ['R1', '램프–대지·차 문', '램프 입구는 차 문(단지 주출입구) 곁의 대지 가장자리에 붙인다', '2곳 중 2곳(C13, C16)', '1/1(C31)', '대지가 좁아 동 아래로 들어야 하면 동 아래 진입 통로(C16 의 111동)', '알림'],
    ['R2', '램프 꼴', '직선이 기본이고 곡선은 90° 꺾임까지. 원형·나선은 큰 시설이나 짧고 모난 대지에서만', '49곳 중 직선 33(C20), 원형 0', '1/1(C24)', '1,000대 넘는 시설, 직선이 들어갈 길이가 없는 대지', '알림'],
    ['R3', '램프–차로', '램프 끝은 완화 → 곧은 차로 → 갈림. 끝에서 바로 꺾지 않고, 출구 앞에 갈림을 두지 않는다', '0곳(평면을 못 봄)', '4/4(C2, C27, C28, C29) + C30', '50대 미만은 완화구간 의무 없음(C2). 회전 궤적이 통과하면 곧은 길이를 줄일 수 있음(C5)', '꼭'],
    ['R4', '차로 고리', '차로는 고리나 격자로 잇고, 막다른 끝에는 돌 자리(끝 칸 3.0 또는 T자)를 둔다', '교차로 4곳 중 4곳(C15), 회차 공간 없음을 불편으로 적은 곳 1곳(C18)', '3/3(C26, C28, C29)', '근생·다세대처럼 칸 스무 대 안팎의 한 통로', '꼭(돌 자리)'],
    ['R5', '차로–칸', '칸 줄은 차로 양쪽에 붙이고 주 차로는 넓힌다(7 m), 램프 경사 옆에는 칸을 두지 않는다', '주·보조 구분 1곳 중 1곳(C17)', '1/1(C29 같은 높이)', '주 차로 구분은 큰 단지에서만', '알림'],
    ['R6', '기둥–칸', '기둥은 칸 셋(2.5 × 3 + 0.6 = 8.1)마다, 칸 깊이 쪽에서 통로 선을 물려 선다', '격자 연구 3건 모두 칸 셋 모듈(C7, C11, C12), 공고 4곳 중 3곳은 간격이 고르지 않음(C14)', '2/2(C26, C28)', '대수를 더 얻으려고 칸 넷 모듈(10.7)이나 고르지 않은 간격', '꼭(통로 안에 기둥 없음)'],
    ['R7', '기둥–위층', '위층 격자와 어긋나면 위층이 전이로 맞추거나 기둥을 맞춘다. 맞추면 대당 면적이 준다', 'SH 2곳 중 2곳 대수 늘어남(C9), 예제 36.3 → 35.1(C8)', '—', '벽식 위층이면 전이 비용(#143)', '알림'],
    ['R8', '코어–칸', '코어는 칸 줄 띠 안에 서서 칸 몇 개를 내주고, 코어 앞은 차로에 닿는다', 'SH 연구(C10), 공고 넷 모두 동마다 거리 다름(C13, C18, C19)', '—', '코어가 동에 묶인 아파트는 자리를 못 고름', '알림'],
    ['R9', '코어–차로', '사람이 차로를 되도록 건너지 않게: 코어를 차로 끝이나 겹줄 가운데에, 계단은 모서리에', '교차부 보차 간섭 4곳 중 4곳(C15)', '3/3(C25, C27, C30)', '큰 단지는 차로 건넘을 피할 수 없음(보행 표시로 대신)', '알림'],
    ['R10', '램프–코어·기둥', '램프 띠는 코어와 칸 줄 밖에 두고, 램프 아래 낮은 쪽은 칸으로 쓰지 않는다', '0곳(평면을 못 봄)', '1/1(C29)', '램프 높은 쪽 아래는 창고·설비', '꼭(겹침 없음)'],
  ],
};

const guideTable = {
  caption: '표 4. 지침이 말하는 규칙과 국내 사례 견주기. "다름"은 실무와 다를 수 있는 줄이다.',
  head: ['주제', '해외 지침', '국내 사례·법', '같음 / 다름'],
  rows: [
    ['램프 끝 이음', '10~13 ft 이음(C27), 4 m 이음(C28), 1~1.5 m(C29)', '50대 이상 완화구간(C2), 길이 3.6 어림(C3)', '같음. 길이는 다름'],
    ['막다른 차로', '후진 10 m 이하(C28), 끝 칸 3.0(C29), 한 줄은 돌기 어려움(C26)', '회차 공간 없음을 불편으로 적음(C18)', '같음'],
    ['원형 램프', '큰 시설·모난 대지(C24)', '49곳 중 곡선 16, 모두 90° 꼴(C20)', '같음'],
    ['기둥 자리', '통로에서 물림, 칸 셋 7.5 이상(C28), 기둥 옆 칸 +1 ft(C26)', '8.1 × 8.0 모듈(C11), 간격 고르지 않음(C14)', '다름: 국내는 대수를 위해 간격을 흔든다'],
    ['스팬', '장스팬 권함, 단스팬은 시야 가림(C26)', '8~9 m 장스팬 권함(C7)', '같음'],
    ['코어', '차로를 건너지 않게, 계단은 모서리(C25)', '코어는 동에 묶이고 교차부 간섭을 알림으로 적음(C15)', '다름: 아파트는 코어 자리를 못 고름'],
    ['순환', '한 방향 순환 권함(C29), 직각 칸은 두 방향(C26)', '교차로 있는 두 방향 격자(C15)', '다름: 국내 아파트는 격자'],
    ['대당 면적', '장스팬 25.5~32.5㎡(C27)', '31.1~42.3㎡(C9, C12)', '국내 아파트가 큼(코어·동 아래·기둥 탓, 추정)'],
  ],
};

const data = {
  id: 'R-2026-12-30-parking-relations',
  title: '주차장의 램프·코어·기둥·칸은 어떻게 관계 맺나',
  date: '2026-12-30',
  dept: 'research',
  issue: 167,
  summary: [
    '실제 사례 12곳(아파트 8, 업무·상업 3, 근생 통계 1)과 지침 7개에서 관계 규칙 열 가지(R1~R10)를 뽑았다. 평면 그림은 열지 못해(이미지 접근 막힘) 공고·논문·지침의 문장으로만 셌다.',
    '램프: 입구는 차 문 곁 가장자리(2/2), 꼴은 직선이 기본(광주 49곳 중 33)이고 곡선은 90° 꺾임까지, 원형은 큰 시설·모난 대지에서만(지침). 가운데 원형은 사례 0.',
    '램프 끝은 완화 → 곧은 차로 → 갈림(지침 4/4), 막다른 끝엔 돌 자리(지침 3/3, 공고 1곳이 불편으로 적음). 기둥은 칸 셋 8.1 마다 통로에서 물려(격자 연구 3/3), 코어는 칸 줄 띠 안.',
    '같은 축척 재구성 평면 여섯(근생 2·업무 2·아파트 2)과 규칙 그림을 그렸다. 꼭 지킬 셋 제안: 램프 끝 곧게, 막다른 끝 돌 자리, 통로·램프에 기둥·칸 겹침 없음.',
    `주장 ${claims.length}개: 원문확인 ${claims.filter((c) => c.grade === '원문확인').length} / 2차자료 ${claims.filter((c) => c.grade === '2차자료').length} / 추정 ${claims.filter((c) => c.grade === '추정').length}`,
  ],
  abstract: `#160 의 지하 그림은 램프 끝에서 차가 바로 꺾이고, 반원 램프가 칸 한가운데를 차지하고, 차로가 막다른 끝으로 남았다 [C6]. 대수만 크게 찾고 "주차장답다"를 정하는 규칙이 없었기 때문이다. 이 보고서는 실제 주차장에서 램프·코어·기둥·칸이 맺는 관계를 찾는다. 아파트 입주자모집공고 넷의 지하주차장 문장, 아파트 지하주차장 격자·대당 면적을 다룬 논문 셋, 주차장 램프 조사 둘, 근생 주차 연구 하나, 주차 건물 좌담 하나에서 사례 열두 곳을 모았고, 미국·캐나다·싱가포르·영국·서울의 지침 일곱을 견줬다. 평면 그림 자체는 열지 못해 문장으로 확인한 것만 셌다. 결론은 셋이다. 첫째, 램프는 차 문 곁 가장자리에 직선으로 두고 끝은 완화 구간과 곧은 차로를 지나 돈다. 둘째, 차로는 고리나 격자로 잇고 막다른 끝에는 돌 자리를 둔다. 셋째, 기둥은 칸 셋(8.1 m)마다 통로에서 물려 서고, 코어는 칸 줄 띠 안에서 칸 몇 개를 내준다. 이를 관계 규칙표 열 줄(R1~R10)로 적고, 그 가운데 셋을 생성기가 꼭 지킬 것으로 제안한다. 다시 그린 평면 여섯은 이 규칙으로 짠 재구성이라 규칙의 근거로 세지 않는다.`,
  questions: [
    '실제 주차장에서 램프는 평면의 어디에 놓이나. 원형·호형 램프는 어떤 조건에서만 쓰이나.',
    '램프 끝은 차로에 어떻게 이어지나. 차로는 한 바퀴 도나, 막다른가.',
    '코어는 차로·칸 줄·램프에 대해 어디에 서나. 사람은 칸에서 코어까지 어떻게 가나.',
    '기둥은 칸 몇 개마다, 칸의 어느 깊이에 서나. 위층 격자와 어긋나면 누가 맞추나.',
    '규모(작은 근생, 중간 업무, 아파트 지하)에 따라 이 관계가 어떻게 달라지나.',
  ],
  method:
    '웹 검색으로 아파트 입주자모집공고(지하주차장 유의사항과 차로 높이 표), 아파트 지하주차장 격자·대당 면적 논문, 램프 조사 논문, 근생 주차 연구, 주차 건물 지침을 찾아 원문(PDF·웹 문서)을 읽었다. 공고는 쪽 번호가 문서 머리말과 어긋나 "어림"을 붙였다. 평면 그림(이미지)은 접근 허가가 나지 않아 열지 못했고, 그래서 사례마다 문장이 말하는 관계만 표 1 에 적었다. 법정 치수·회전 궤적은 #121·#142·#155 의 주장을 등급 그대로 인용했다. 다시 그린 평면은 gen.mjs 가 칸 규칙(2.5 × 5.0, 칸 셋 + 기둥 0.6, 기둥 1.0 물림)으로 짓고 대수를 센다. 규칙표의 "몇 곳 중 몇 곳"은 그 짝을 말하는 실제 사례만 분모로 했다.',
  sources,
  claims,
  sections: [
    {
      title: '무엇을 모았나',
      body: [
        '사례는 열두 곳이다. 아파트가 여덟이고(공고 넷, 논문 사례 넷), 업무·상업은 램프 조사 둘과 대형 주차시설 하나, 근생은 서울연구원의 통계 하나다 [C7~C23]. 표 1 이 곳마다 문장이 말한 것을 적는다.',
        { table: caseTable },
        '모은 자료는 평면이 아니라 평면에 대한 **문장**이다. 문장, 곧 공고의 유의사항이나 논문의 본문은 "교차로가 생긴다", "기둥 간격이 일정하지 않다"처럼 관계를 말하지만 자리를 좌표로 주지 않는다. 그래서 이 보고서의 규칙은 "어디에 몇 m"가 아니라 "무엇 곁에, 무엇의 끝에"로 적힌다. 숫자는 지침과 앞선 카드의 법정 값에서 온다 [C1~C5].',
        '국내 아파트 공고 넷은 같은 관계를 거의 같은 말로 적는다. 넷 모두 지하에 교차로가 있고 그곳에서 사람과 차가 엇갈린다고 쓴다 [C15]. 셋은 대수를 최대로 얻으려고 기둥 간격을 흔들었다고 쓴다 [C14]. 우리 말로 바꾸면, 국내 아파트 지하는 고리 하나가 아니라 격자로 된 차로이고, 기둥은 칸 수를 따라 움직인다.',
        { figure: 'F1' },
        '그림 1 은 이렇게 모은 관계를 열 개의 짝으로 묶은 것이다 [F1]. 화살표 방향은 "앞의 것이 뒤의 것을 정한다"이다. 이 차례는 지침과 사례 문장에서 읽은 것이고, 우리 생성기의 차례 제안은 마지막 절에서 다시 다룬다.',
      ],
    },
    {
      title: '램프는 차 문 곁 가장자리에, 직선으로',
      body: [
        '램프 입구는 차 문 곁에 붙는다. 우미린 어반파크는 단지 주출입구·지하주차장 출입구·회차로를 한 자리(107·108동 곁)에 모았고 [C16], 강변역 센트럴 아이파크는 램프가 동 필로티 곁을 지나 소음을 알린다 [C13]. Essex 지침은 램프를 도로에서 바로 들라고 쓴다 [C31]. 자리를 말한 공고 두 곳이 모두 차 문 곁이다(2곳 중 2곳).',
        '대지가 모자라면 램프는 동 아래로 든다. 우미린의 111동은 지하 1층에 진입 통로가 있다 [C16]. #143·#155 가 "동 아래 램프"로 셈한 꼴이 실제로도 쓰인다는 뜻이다. 다만 이것도 차 문에서 곧게 이어지는 가장자리의 연장이지, 평면 가운데가 아니다.',
        '램프 꼴은 직선이 기본이다. 광주의 주차장 49곳 가운데 33곳이 직선이고, 곡선 16곳은 90° 꺾임으로 다뤄졌다 [C20]. 다중이용시설 여섯 곳도 직선 램프였다 [C21]. **주차하지 않는 램프**, 곧 칸이 붙지 않고 층만 오르내리는 램프 가운데 원형 나선은 공항·카지노·대형 판매·행사 시설과 작거나 모난 대지에 쓰이고 효율을 낮춘다 [C24].',
        '원형·반원 램프를 칸 한가운데에 둔 실제 사례는 이번 자료에 없다 [C33]. 그림 7 은 왜 그런지 보여 준다 [F7]. 지름 13 m 원이 겹줄 한가운데에 들어가면 칸 줄 둘이 끊기고, 원 둘레의 남은 조각은 칸 깊이(5 m)보다 얕아 쓰지 못한다. 그래서 이 보고서는 원형을 "칸 밖 모서리 구역에 따로"로 적는다. 이 줄은 추정이다.',
        { figure: 'F7' },
        { figure: 'F2' },
        '작은 근생과 다세대에서는 램프가 지하의 거의 한 변을 차지한다 [F2]. 층높이 3.3 을 17% 로 내리면 직선 램프만 23 m 이고 [C1, C3], 근생 대지는 바닥 200㎡ 안팎이다 [C22]. 그래서 법정 4~5대인 근생은 대개 램프 없이 지상·기계식으로 풀고 [C22], 램프를 낼 때는 옆 벽에 붙여 한 줄 통로와 잇는다. 그림 2(a)는 옆 벽 램프가 끝에서 한 번 돌아 통로로 드는 꼴, (b)는 도로에서 곧게 내려와 통로가 되는 꼴이다.',
      ],
    },
    {
      title: '램프 끝은 곧게, 차로는 고리로',
      body: [
        '램프 끝에서 바로 꺾지 않는다. 법은 50대 이상 경사로 끝에 경사를 절반으로 줄인 완화구간을 두게 하고 [C2], 미국 자료는 10~13 ft [C27], Vancouver 는 4 m 이상 [C28], 싱가포르는 1~1.5 m [C29]의 이음을 둔다. 지침 넷이 모두 끝에 평평한 이음을 둔다(4/4). 서울시 지침은 출구 표시 뒤에 갈림길을 두지 말라고 쓴다 [C30]. 싱가포르는 칸이 이웃 램프와 같은 높이여야 한다고 해서, 램프 경사 옆에 칸을 붙이지 않는다 [C29].',
        { figure: 'F5' },
        '그림 5(a)는 이 규칙을 #160 의 잘못과 나란히 그린다 [F5]. 옅은 선은 램프 끝에서 바로 옆 차로로 꺾는 길이고, 굵은 선은 완화 구간과 곧은 차로를 지나 갈림에서 도는 길이다. 곧은 차로의 길이는 지침마다 숫자가 달라, 이 보고서는 "한 칸 깊이(5 m) 이상"을 우리 제안으로 둔다 [C37]. #155 셈으로 3.0 m 차로에서 90° 도는 끝은 소형이 0.06 m 넘었으니 [C5], 곧게 들어오면 이 검사 자체가 줄어든다.',
        '차로는 고리나 격자로 잇는다. 국내 아파트는 넷 모두 교차로가 있는 격자다 [C15]. 시티오씨엘 6단지는 회차 공간이 없는 곳을 "불편"으로 적었다 [C18]. 지침은 후진을 10 m 이하로 [C28], 막다른 통로의 끝 칸을 3.0 m 로 넓히게 하고 [C29], 한 줄짜리 통로는 돌기 어렵다고 쓴다 [C26]. 막다른 끝을 둘 때는 돌 자리를 함께 둔다(지침 3/3).',
        { figure: 'F3' },
        '업무·상업 지하는 한 방향 고리가 흔한 꼴이다 [F3]. 싱가포르는 한 방향 순환과 입·출구 분리를 권하고 [C29], Boise 는 직각 칸에는 두 방향 차로를 쓰라고 한다 [C26]. 그림 3(a)는 램프가 차로와 한 줄로 곧게 들어와 한 바퀴 도는 꼴, (b)는 램프가 끝 통로와 한 줄로 내려와 곧은 11 m 를 지난 뒤 도는 꼴이다. 1,000대가 넘으면 램프와 출입구를 나눈다 [C23].',
      ],
    },
    {
      title: '코어는 칸 줄 띠 안에, 차로 가에',
      body: [
        '코어는 칸 줄 띠 안에 서서 칸 몇 개를 내준다. SH 연구는 주차장이 지하 코어부에 바로 이어지고 코어 자리를 주차 면적에서 뺀다고 쓴다 [C10]. 공고 넷은 모두 동마다 주차에서 동 출입구까지의 거리, 연결통로의 길이, 엘리베이터 홀의 꼴이 다르다고 쓴다 [C13, C18, C19]. 우리 말로 바꾸면, 아파트에서 코어는 동이 정하고 지하는 그 둘레에 칸을 채운다.',
        { figure: 'F4' },
        '사람은 칸 줄을 따라 걸어 코어에 닿고, 차로는 되도록 건너지 않는다. Boise 는 계단·엘리베이터 탑을 보행자가 차로를 건너지 않게 두고 계단은 죽은 모서리에 둔다고 쓴다 [C25]. 미국 자료는 계단실이 차로의 회전 폭을 줄이지 않게 하라고 한다 [C27]. 국내 공고는 넷 모두 교차부의 보차 간섭을 알린다 [C15]. 그림 4 는 동의 코어 넷이 겹줄 띠 안에 서고 사람이 칸 줄 가를 따라 걷는 꼴이다 [F4]. 그림 4 는 램프가 주 차로(7 m)와 한 줄로 들어오고 세로 통로 셋이 고리를 만드는 꼴이고, 그림 8 은 동쪽 세로 통로를 빼 막다른 끝 셋에 돌 자리를 둔 꼴이다 [F8].',
        { figure: 'F8' },
        '',
        '코어와 램프는 서로 비켜 간다. 하남의 주차 사옥은 램프가 지나는 층에 상가를 둘 수 없었고 흩어진 코어를 가운데로 모았다 [C23]. #155 셈에서도 램프 끝에 차로를 맞추면 10/12 안에서 차로가 코어 줄을 지났다(#155 C28). 그래서 R10 은 램프 띠를 코어와 칸 줄 밖에 둔다.',
      ],
    },
    {
      title: '기둥은 칸 셋마다, 통로에서 물려',
      body: [
        '기둥은 칸 셋마다 선다. SH 연구는 8 × 8 m 격자에 칸 셋을 넣고 [C7], 모듈 연구는 6칸 모듈을 8.1 × 8.0 m 로 둔다 [C11]. 부산 단지의 7.5 × 8.0 m 모듈은 옛 칸 너비 2.3 으로 읽으면 같은 칸 셋이다 [C12, C35]. 격자 연구 셋이 모두 칸 셋 모듈이다(3/3). 칸 넷 모듈(10.7 m)은 대수를 늘리지만 기둥이 커진다 [C11].',
        '기둥은 칸 깊이 쪽에 서고 통로 선에서 물린다. Vancouver 는 칸으로 들어온 기둥을 통로에서 물리고 기둥 사이 칸 셋을 7.5 m 이상, 벽 옆 칸을 2.7 m 로 한다 [C28]. Boise 는 기둥 옆 칸을 1 ft 넓힌다 [C26]. 그림 5(b)처럼 기둥 중심을 통로 선에서 1.0 m 물리면 차로 건너 간격과 겹줄 안 간격이 모두 8.0 m 가 되어 SH 의 8 × 8 격자와 맞는다 [C34, F5].',
        '국내 실무는 이 격자를 대수 때문에 흔든다. 공고 넷 가운데 셋이 기둥 간격이 일정하지 않아 문을 열 때 기둥과 부딪친다고 쓴다 [C14]. 지침은 기둥 옆 칸을 넓히라는 쪽이고 [C26, C28], 국내 공고는 불편을 알리는 쪽이다. 표 4 의 "다름" 줄이 이것이다.',
        '위층 격자와 어긋나면 위층이 맞춘다. SH 연구는 기둥을 주차 격자에 맞추면 대당 36.3 → 35.1㎡ 가 되고 [C8], 전이층을 두면 509 → 517대, 436 → 442대로 는다고 셈했다 [C9]. 우리 말로 바꾸면, 주차 격자가 먼저이고 위층 구조가 전이로 따라온다. #143 이 셈한 전이 판의 깊이 비용과 함께 읽어야 한다.',
      ],
    },
    {
      title: '규모에 따라, 그리고 우리가 잡는 차례',
      body: [
        '규모가 커지면 관계가 하나씩 더해진다. 근생은 법정 4~5대라 램프가 드물고 [C22], 8대 이하는 차로 2.5 m 로 족하다 [C4]. 램프를 내면 옆 벽 직선 하나와 한 통로, 막다른 끝의 돌 자리가 전부다 [F2]. 50대가 넘으면 2차로 램프와 완화구간이 붙고 [C1, C2], 업무 지하는 고리와 겹줄 가운데 코어를 갖는다 [F3]. 아파트는 동이 코어를 정하고 주·보조 차로의 위계와 교차로 격자가 생긴다 [C15, C17, F4, F8]. 1,000대 규모는 램프와 출입구를 나눈다 [C23].',
        '대당 면적은 규모와 코어가 가른다. 칸과 차로만 세면 20.0㎡ 이고 [C4], 미국 장스팬 주차 건물은 25.5~32.5㎡ [C27], 국내 아파트는 31.1~42.3㎡ 다 [C9, C12]. 우리 재구성 평면은 근생·업무·아파트 순으로 표 2 와 같다 [C38].',
        { table: { caption: '표 2. 재구성 평면의 대수와 대당 면적(벽 안 바닥 ÷ 대수, 램프 제외). 상대 비교용이다 [C36, C38].', head: ['그림', '꼴', '대수', '바닥(㎡)', '대당(㎡)'], rows: [
          ['F2(a)', '근생 · 옆 벽 램프', A.n, r2(A.area), per(A)],
          ['F2(b)', '다세대 · 곧게, T자 끝', Bb.n, r2(Bb.area), per(Bb)],
          ['F3(a)', '업무 · 곧게, 한 바퀴', OA.n, r2(OA.area), per(OA)],
          ['F3(b)', '업무 · 끝 통로로, 한 번 돎', OB.n, r2(OB.area), per(OB)],
          ['F4', '아파트 · 주 차로에 곧게, 고리', PA.n, r2(PA.area), per(PA)],
          ['F8', '아파트 · 짧은 변, 막다른 끝 셋', PB.n, r2(PB.area), per(PB)],
        ].map((r) => r.map(String)) } },
        '표 3 이 관계 규칙표다. #170 이 그대로 옮겨 쓰도록 짝·규칙·조건을 한 줄씩 적었다.',
        { table: ruleTable },
        { table: guideTable },
        { figure: 'F6' },
        '우리가 잡는 차례는 그림 6 과 같다 [F6]. 차 문과 사람 문을 먼저 놓고, 램프 띠를 차 문 곁 가장자리에 둔다. 램프 끝에서 곧게 이어지는 주 차로를 긋고 고리로 닫는다. 차로 양쪽에 칸 줄과 기둥(칸 셋마다)을 펴고, 코어를 칸 줄 띠 안에 맞춘다. 마지막으로 위층 벽 줄과 기둥을 견주어 어긋나면 기둥을 칸 경계 안에서 옮기거나 전이를 고른다 [C8, C9]. ADR-0076 D-256(램프와 코어를 함께)과 다른 점은 램프 자리를 평면 전체에서 찾지 않고 가장자리 띠로 좁히는 것이다.',
      ],
    },
  ],
  conclusion: [
    '첫째, 램프는 차 문 곁 가장자리에 직선으로 두고, 끝은 완화 구간과 곧은 차로를 지나 돈다 [C2, C16, C20, C27~C30]. 그래서 #170 은 램프 자리를 대지 전체에서 찾지 말고 차 문에서 이어지는 가장자리 띠에서만 찾고, 램프 끝 다음 5 m 는 꺾지 못하게 한다.',
    '둘째, 차로는 고리나 격자로 잇고 막다른 끝에는 돌 자리를 둔다 [C15, C18, C26, C28, C29]. 그래서 지하 펴기의 결과에 "막다른 끝 수와 돌 자리 유무"를 검사로 단다. 원형·반원 램프는 기본 꼴에서 빼고 조건(큰 시설, 짧은 대지)이 있을 때만 칸 밖 구역에 둔다 [C24, C33].',
    '셋째, 기둥은 칸 셋(8.1 m)마다 통로에서 물려 서고, 코어는 칸 줄 띠 안에서 칸을 내주며, 위층이 전이로 맞춘다 [C7~C11, C28]. 그래서 기둥 격자는 차로와 칸 줄에서 나오고 위층 벽 줄은 검사로 따라온다. 남은 일은 실제 평면 그림을 열어 R3·R10(사례 0곳)을 세는 것이다.',
  ],
  figures,
  limitations: [
    '평면 그림(이미지)을 하나도 열지 못했다. 이미지 주소의 접근 허가가 나지 않아 공고·논문의 문장만 읽었다. 그래서 램프 끝 이음(R3)과 램프–코어 겹침(R10)은 실제 사례 0곳이고 지침으로만 받친다.',
    '"작은 근생·다세대 넷, 업무·상업 넷, 아파트 넷"을 채우지 못했다. 아파트는 여덟, 업무·상업은 셋(그중 둘은 램프만 다룬 조사), 근생은 통계 하나다.',
    '공고의 쪽 번호는 문서 머리말과 어긋나 "어림"으로 적었다. 공고 문장은 분쟁을 막으려는 유의사항이라 불편을 과장하거나 빠뜨릴 수 있다.',
    'IStructE 권고는 목차만 열었고, NPA/ULI "Parking Structures" 와 Neufert, LH 지침, 국내 주차설계 실무 해설은 열지 못했다(접속 불가 또는 찾지 못함). Birmingham 지침도 목차뿐이었다.',
    '다시 그린 평면 여섯은 재구성이다. 대수와 대당 면적은 이 규칙(칸 셋 + 기둥, 막다른 끝 돌 자리)으로 센 상대값이다.',
    '램프 끝 곧은 길이 5 m, 기둥 물림 1.0 m 는 우리 제안·셈이다(추정).',
    '재구성 평면의 기둥은 칸 줄마다 따로 놓아 차로 건너 줄이 정확히 맞지 않는 곳이 있다. 격자 검사는 #170 에서 한다.',
  ],
  next: [
    '#170 에 이어: 실제 평면 그림을 열 수 있는 경로(공고 PDF 의 지하주차장 계획도, 건축 잡지 도판)로 국내 지하 평면 여섯을 같은 축척으로 다시 그려 R3·R10 과 램프 자리를 센다.',
    '규칙 R1~R10 을 #155·#160 셈에 넣은 뒤, 대수와 "막다른 끝·램프 끝 꺾임·기둥 간섭" 수를 나란히 펴 책임자가 고르는 표를 만든다.',
  ],
};

writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(JSON.stringify(R));
