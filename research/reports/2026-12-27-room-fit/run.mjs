// #125 시험을 돌려 results.json 을 쓴다. node run.mjs (1~2분)
import { writeFileSync } from 'node:fs';
import { solve, brief, r3 } from './fit.mjs';
import { PACK, CARDS, SETS, KITCHEN, RACK } from './cards.mjs';

const roomOf = (W, D, door = 'corner', win = true) => {
  const doors = { corner: { wall: 0, at: r3(W - 1.0), w: 0.9 }, middle: { wall: 0, at: r3((W - 0.9) / 2), w: 0.9 }, side: { wall: 1, at: 0.1, w: 0.9 } };
  const ww = Math.min(1.8, W - 0.6);
  return { W, D, door: doors[door], windows: win ? [{ wall: 2, from: r3((W - ww) / 2), to: r3((W + ww) / 2) }] : [] };
};
const range = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v = r3(v + s)) o.push(v); return o; };
const out = { pack: PACK, made: '2026-12-27', rooms: {}, doors: {}, kitchen: {}, rack: {} };

// 1. 문턱 시험: 같은 기물 묶음을 크기가 다른 방에 넣는다(0.1 m 간격). 짧은 변 W ≤ 긴 변 D 만 센다.
for (const [key, set] of Object.entries(SETS)) {
  const grid = {}; let min = null;
  for (const W of range(set.sweep[0], set.sweep[1], 0.1)) for (const D of range(Math.max(W, set.sweep[0]), set.sweep[1], 0.1)) {
    const room = roomOf(W, D, 'corner', set.window !== false);
    const res = solve(room, set.fixtures, { rels: set.rels, r: set.r, need: 1, sample: 25 });
    grid[`${W}x${D}`] = [res.ways, res.waysEasy];
    if (res.ways && (!min || W * D < min.W * min.D - 1e-9)) min = { W, D };
  }
  const minRoom = min ? roomOf(min.W, min.D, 'corner', set.window !== false) : null;
  const best = min ? brief(minRoom, solve(minRoom, set.fixtures, { rels: set.rels, r: set.r, need: 3 }), { lines: true }) : null;
  const showRoom = roomOf(...set.show, 'corner', set.window !== false);
  const show = brief(showRoom, solve(showRoom, set.fixtures, { rels: set.rels, r: set.r, need: 3 }), { lines: true });
  out.rooms[key] = { name: set.name, grid, min, best, show };
  console.log(key, min, best && best.ways, show.ways);
}

// 2. 문과 창: 같은 2인 침실(3.0 × 3.6)에서 문 자리만 바꾼다
for (const door of ['corner', 'middle', 'side']) for (const win of [true, false]) {
  const set = SETS.bed2, room = roomOf(3.0, 3.6, door, win);
  const res = solve(room, set.fixtures, { rels: set.rels, need: 1, sample: 25 });
  out.doors[`${door}${win ? '+창' : ''}`] = { ways: res.ways, waysEasy: res.waysEasy, combos: res.combos, best: brief(room, res, { lines: true }) };
}
console.log(out.doors && Object.fromEntries(Object.entries(out.doors).map(([k, v]) => [k, v.ways])));

// 3. 부엌 배치 형식: 형식마다 방 크기를 키우며 처음 풀리는 크기
for (const [key, k] of Object.entries(KITCHEN)) {
  let min = null; const feas = [];
  for (const W of range(1.6, 4.4, 0.1)) for (const D of range(1.6, 4.4, 0.1)) {
    const room = roomOf(W, D, 'corner', false);
    const res = solve(room, k.fixtures, { rels: k.rels, need: 1, sample: 10 });
    if (res.ways) { feas.push([W, D]); if (!min || W * D < min.W * min.D - 1e-9 || (Math.abs(W * D - min.W * min.D) < 1e-9 && Math.abs(W - D) < Math.abs(min.W - min.D))) min = { W, D }; }
  }
  const minW = Math.min(...feas.map((f) => f[0])), minD = Math.min(...feas.map((f) => f[1]));
  const room = roomOf(min.W, min.D, 'corner', false);
  out.kitchen[key] = { name: k.name, min, minShort: r3(Math.min(...feas.map((f) => Math.min(...f)))), best: brief(room, solve(room, k.fixtures, { rels: k.rels, need: 3 }), { lines: true }), minW, minD };
  console.log(key, min, out.kitchen[key].minShort);
}

// 4. 거꾸로: 랙 줄 + 통로를 기둥 사이 한 칸에 넣고, 칸 폭 X 를 키우며 겹줄이 몇 개 드는지 센다
for (const [key, truck] of Object.entries(RACK.trucks)) {
  const steps = []; let last = -1; const thresholds = [];
  for (const X of range(3.0, 13.0, 0.05)) {
    let kmax = -1;
    for (let k = 0; k <= 2; k++) {
      const { room, fixtures } = RACK.bay(X, truck.aisle, k);
      const res = solve(room, fixtures, { r: RACK.truckR, res: 0.1, step: 0.05, need: 1, sample: 4 });
      if (res.ways) kmax = k; else break;
    }
    steps.push([X, kmax]);
    if (kmax > last) { thresholds.push({ k: kmax, X, rows: 2 + 2 * kmax, formula: r3((kmax + 1) * (truck.aisle + RACK.double)) }); last = kmax; }
  }
  const at81 = steps.find((s) => Math.abs(s[0] - 8.1) < 1e-6)?.[1];
  const ex = thresholds.find((t) => t.k === 1) || thresholds.at(-1);
  const { room, fixtures } = RACK.bay(ex.X, truck.aisle, ex.k);
  out.rack[key] = { name: truck.name, aisle: truck.aisle, steps, thresholds, at81, example: brief(room, solve(room, fixtures, { r: RACK.truckR, res: 0.1, step: 0.05, need: 1 }), { lines: true }) };
  console.log(key, thresholds, at81);
}
writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(out, (k, v) => (typeof v === 'number' ? r3(v) : v)) + '\n');
