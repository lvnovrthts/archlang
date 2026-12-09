#!/usr/bin/env node
// #32 경계 표기에서 인접·통행 가능을 계산한다. 세 표기마다 규칙이 하나씩 다르다.
//   벽 단위(wall):      같은 요소를 경계로 가진 두 실은 인접
//   면 단위(face):      같은 요소의 반대 면을 경계로 가진 두 실은 인접
//   면의 구간(segment): 같은 요소, 반대 면, 겹치는 구간(길이 > 0)을 가진 두 실은 인접 (IFC 2차 경계의 짝)
// 외부는 실이 아니라 ext = EXTERNAL 인 행에서 계산되는 노드다(예약 ID "외부").
// 통행 가능(G19 규칙): 경유 개구부 가운데 하나가 비었거나 문으로 채워졌으면 통행, 창만 있으면 보임.
// 정답(truth)은 경계 행과 따로, 실의 축 윤곽(ADR-0016)에서 변이 겹치는지로 계산한다.
// 단독 실행: node adjacency.mjs  → 세 표기 파일을 읽어 결과를 출력한다(gen.mjs 를 먼저 돌린다).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const OUT = '외부';
const EPS = 1e-6;
const OPP = { left: 'right', right: 'left', 북: '남', 남: '북', 동: '서', 서: '동' };
const order = (a, b) => (a === OUT ? [b, a] : b === OUT ? [a, b] : a < b ? [a, b] : [b, a]);

function overlaps(r, q) {
  return r.s && q.s && Math.min(r.s[1], q.s[1]) - Math.max(r.s[0], q.s[0]) > EPS;
}
const RULE = {
  wall: (r, q) => r.element === q.element,
  face: (r, q) => r.element === q.element && OPP[r.face] === q.face,
  segment: (r, q) => r.element === q.element && OPP[r.face] === q.face && overlaps(r, q),
};

export function adjacency(rows, notation, { fills = {} } = {}) {
  const rule = RULE[notation];
  if (!rule) throw new Error(`표기 ${notation} 를 모른다`);
  const groups = new Map();
  const add = (a, b, via) => {
    const [x, y] = order(a, b);
    const k = `${x}|${y}`;
    const g = groups.get(k) || { a: x, b: y, via: new Set() };
    g.via.add(via);
    groups.set(k, g);
  };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r.ext === 'EXTERNAL') add(r.space, OUT, r.element);
    for (let j = i + 1; j < rows.length; j++) {
      const q = rows[j];
      if (q.space !== r.space && rule(r, q)) add(r.space, q.space, r.element);
    }
  }
  return [...groups.values()]
    .map((g) => {
      const via = [...g.via];
      const ops = via.filter((v) => v in fills);
      const door = ops.map((o) => fills[o]).find((f) => f && f.kind === 'door')?.id;
      const empty = ops.find((o) => !fills[o]);
      const win = ops.map((o) => fills[o]).find((f) => f && f.kind === 'window')?.id;
      return { a: g.a, b: g.b, via, passable: Boolean(door || empty), door: door || (empty ? empty : undefined), win };
    })
    .sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`));
}

// 축 윤곽에서 계산한 정답
const edges = (o) => o.map((a, i) => [a, o[(i + 1) % o.length]]);
function sharedLen([a, b], [c, d]) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const cross = (p) => (p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0];
  if (Math.abs(cross(c)) > EPS || Math.abs(cross(d)) > EPS) return null;
  const t = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
  const [t0, t1] = [t(c), t(d)].sort((x, y) => x - y);
  const lo = Math.max(0, t0), hi = Math.min(len, t1);
  return hi - lo > EPS ? [lo, hi] : null;
}
// 정답의 쌍마다 겹친 변의 구간(세계 좌표 두 점)을 segs 로 돌려준다. 경유 요소가 맞는지 볼 때 쓴다
export function truthAdjacency(spaces, { exterior = true } = {}) {
  const out = [];
  const pt = (e, t) => {
    const len = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]);
    return [e[0][0] + ((e[1][0] - e[0][0]) * t) / len, e[0][1] + ((e[1][1] - e[0][1]) * t) / len];
  };
  for (let i = 0; i < spaces.length; i++) {
    for (let j = i + 1; j < spaces.length; j++) {
      const segs = [];
      for (const e of edges(spaces[i].outline)) for (const f of edges(spaces[j].outline)) {
        const sh = sharedLen(e, f);
        if (sh) segs.push([pt(e, sh[0]), pt(e, sh[1])]);
      }
      if (segs.length) { const [a, b] = order(spaces[i].id, spaces[j].id); out.push({ a, b, segs }); }
    }
    if (exterior) {
      const segs = [];
      for (const e of edges(spaces[i].outline)) {
        const len = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]);
        const covered = spaces.filter((_, k) => k !== i).flatMap((sp) => edges(sp.outline).map((f) => sharedLen(e, f)).filter(Boolean)).sort((x, y) => x[0] - y[0]);
        let t = 0;
        for (const [lo, hi] of covered) { if (lo - t > EPS) segs.push([pt(e, t), pt(e, lo)]); t = Math.max(t, hi); }
        if (len - t > EPS) segs.push([pt(e, t), pt(e, len)]);
      }
      if (segs.length) out.push({ a: spaces[i].id, b: OUT, segs });
    }
  }
  return out.sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`));
}

// 경유 요소의 선분 g 가 정답의 겹친 변 가운데 하나와 같은 직선 위에서 양의 길이로 겹치는가
export function onShared(g, segs) {
  return segs.some(([a, b]) => sharedLen([a, b], g));
}

export function depthFrom(res, root) {
  const depth = { [root]: 0 };
  const queue = [root];
  while (queue.length) {
    const n = queue.shift();
    for (const e of res.filter((x) => x.passable && (x.a === n || x.b === n))) {
      const m = e.a === n ? e.b : e.a;
      if (!(m in depth)) { depth[m] = depth[n] + 1; queue.push(m); }
    }
  }
  return depth;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const DIR = dirname(fileURLToPath(import.meta.url));
  const fills = { O1: { id: 'D1', kind: 'door' }, O2: { id: 'D2', kind: 'door' }, O3: { id: 'Wi1', kind: 'window' } };
  for (const [n, f] of [['wall', 'boundaries-wall.json'], ['face', 'boundaries-face.json'], ['segment', 'boundaries-segment.json'], ['segment', 'variant-segment.json']]) {
    const rows = JSON.parse(readFileSync(join(DIR, f), 'utf8')).rows;
    const res = adjacency(rows, n, { fills });
    console.log(`${f} (${n}, ${rows.length}행): ${res.map((e) => `${e.a}–${e.b} [${e.via.join('·')}]${e.passable ? ' 통행' : e.win ? ' 보임' : ''}`).join('  ')}`);
  }
}
