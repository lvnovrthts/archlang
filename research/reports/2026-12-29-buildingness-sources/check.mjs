// #162 밖의 검사. 다 만든 매스를 재서 걸린 까닭과 고치는 길을 적는다. 안을 버리지 않는다(카드의 주의, ADR-0073).
// fix=true 면 고치는 길 가운데 바로 할 수 있는 것(대지 안으로 자르기, 얇은 위층 덜 올리기, 내려 앉히기, 받치는 쪽으로 당기기)을 한다.
// fix=false 면 재기만 한다(언어만·아무것도 없음 무리를 같은 잣대로 재려고).
// 문턱(모두 이 카드의 시험값): 얇음 5.5 m(#158 몸통 짧은 변 관측 최솟값, 2차자료), 받침 50 %(추정), 계단이 지날 겹침 12 m²(#158 CORE 12~16 m² 어림, 추정), 빛 깊이 8 m(추정).
import { inside, clip, area, simple } from './geom.mjs';
import { comps, dist, RES } from './measure.mjs';

export const TH = { thin: 5.5, support: 0.5, stair: 12, light: 8 };
export const CHECKS = {
  out: { name: '대지 밖', fix: '대지 경계로 자른다' },
  broken: { name: '꼬인 윤곽·부피 0', fix: '생성기 잘못: 그 액션의 기록을 다시 읽는다' },
  thin: { name: '얇은 조각', fix: '위층이면 덜 올린다, 1층이면 한 변 전체로 넓힌다' },
  float: { name: '떠 있음', fix: '받치는 것이 나올 때까지 내려 앉힌다' },
  overhang: { name: '받침 모자람', fix: '아래층 쪽으로 당겨 절반 이상을 받친다' },
  path: { name: '닿는 길 없음', fix: '계단(약 14 m²)이 지날 만큼 아래층과 겹치게 당긴다' },
  light: { name: '빛이 안 닿는 깊이', fix: '몸통을 얇게 하거나 가운데에 빛 우물을 둔다' },
};
export const CHECK_IDS = Object.keys(CHECKS);

const mid = (p) => (p.bot.length === p.top.length ? p.bot.map((q, i) => [(q[0] + p.top[i][0]) / 2, (q[1] + p.top[i][1]) / 2]) : p.top);
function cellsOf(P, nx, ny) {
  const xs = P.map((q) => q[0]), ys = P.map((q) => q[1]), out = [];
  const i0 = Math.max(0, Math.floor(Math.min(...xs) / RES)), i1 = Math.min(nx - 1, Math.ceil(Math.max(...xs) / RES)), j0 = Math.max(0, Math.floor(Math.min(...ys) / RES)), j1 = Math.min(ny - 1, Math.ceil(Math.max(...ys) / RES));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inside([(i + 0.5) * RES, (j + 0.5) * RES], P)) out.push(j * nx + i);
  return out;
}
// 층마다 래스터와 조각, 조각마다 넓이·아래와 겹침·폭·가장 깊은 곳
function scan(m) {
  const nx = Math.ceil(m.site.W / RES) + 1, ny = Math.ceil(m.site.D / RES) + 1, A = RES * RES;
  const L = m.floors.map((f) => {
    const g = new Uint8Array(nx * ny), pc = f.parts.map((p) => (p.bot.length >= 3 ? cellsOf(mid(p), nx, ny) : []));
    pc.forEach((cs) => cs.forEach((s) => (g[s] = 1)));
    return { g, pc };
  });
  return L.map((l, k) => {
    const { lab, n } = comps(l.g, nx, ny), dd = dist(l.g, nx, ny), below = k > 0 ? L[k - 1].g : null;
    const C = Array.from({ length: n }, () => ({ size: 0, over: 0, mx: 0 }));
    for (let s = 0; s < l.g.length; s++) { const c = lab[s]; if (c < 0) continue; C[c].size++; if (below && below[s]) C[c].over++; C[c].mx = Math.max(C[c].mx, dd[s]); }
    for (const c of C) { c.area = c.size * A; c.overA = c.over * A; c.frac = k === 0 ? 1 : c.over / c.size; c.width = Math.max(RES, (2 * c.mx - 0.5) * RES); c.deep = c.mx * RES; }
    const partComps = l.pc.map((cs) => [...new Set(cs.map((s) => lab[s]).filter((c) => c >= 0))]);
    return { C, partComps };
  });
}

const translate = (p, dx, dy) => ({ ...p, bot: p.bot.map(([x, y]) => [x + dx, y + dy]), top: p.top.map(([x, y]) => [x + dx, y + dy]) });
const blockIds = (m) => [...new Set(m.floors.flatMap((f) => f.parts.filter((p) => p.x).map((p) => p.id)))];
function moveBlock(m, id, dk, dx = 0, dy = 0) {
  const keep = [];
  for (const f of m.floors) { const mine = f.parts.filter((p) => p.id === id); f.parts = f.parts.filter((p) => p.id !== id); for (const p of mine) keep.push([f.k + dk, translate(p, dx, dy)]); }
  for (const [k, p] of keep) if (k >= 0 && m.floors[k]) m.floors[k].parts.push(p);
}

// 재기(와 고치기). 돌려주는 것: { flags: [{ id, k, what }], fixes: [{ id, how }] }
export function check(m, { fix = false } = {}) {
  const flags = [], fixes = [], W = m.site.W, D = m.site.D;
  // 1. 대지 밖
  const outPass = (log) => {
    for (const f of m.floors) for (const p of f.parts) {
      if ([...p.bot, ...p.top].some(([x, y]) => x < -1e-6 || y < -1e-6 || x > W + 1e-6 || y > D + 1e-6)) {
        if (log) flags.push({ id: 'out', k: f.k, what: p.id });
        if (fix) { const c = (P) => [(q) => q[0], (q) => W - q[0], (q) => q[1], (q) => D - q[1]].reduce((Q, g) => clip(Q, g), P); p.bot = c(p.bot); p.top = c(p.top); if (p.bot.length !== p.top.length) p.bot = p.top; if (log) fixes.push({ id: 'out', how: `${p.id} 를 대지 경계로 잘랐다(${f.k + 1}층)` }); }
      }
    }
    for (const f of m.floors) f.parts = f.parts.filter((p) => p.top.length >= 3 && p.bot.length >= 3);
  };
  outPass(true);
  // 2. 꼬인 윤곽·부피 0
  const all = m.floors.flatMap((f) => f.parts);
  if (!all.length || all.every((p) => Math.abs(area(p.top)) < 1)) flags.push({ id: 'broken', k: 0, what: '부피 0' });
  for (const f of m.floors) for (const p of f.parts) if (!simple(p.top) || !simple(p.bot)) flags.push({ id: 'broken', k: f.k, what: p.id });
  // 3. 얇은 조각(코어 C 는 빼고 센다)
  let S = scan(m);
  m.floors.forEach((f, k) => {
    const thinParts = f.parts.filter((p, i) => p.id !== 'C' && S[k].partComps[i].length && S[k].partComps[i].every((c) => S[k].C[c].width < TH.thin));
    for (const p of thinParts) flags.push({ id: 'thin', k, what: p.id });
    if (fix && k > 0 && thinParts.length) { f.parts = f.parts.filter((p) => !thinParts.includes(p)); fixes.push({ id: 'thin', how: `${k + 1}층의 얇은 조각 ${thinParts.length}개를 덜 올렸다` }); }
  });
  if (fix) for (let k = 1; k < m.floors.length; k++) if (!m.floors[k - 1].parts.length) m.floors[k].parts = m.floors[k].parts.filter((p) => p.x); // 아래층이 덜 올려져 비면 위층 몸통도 덜 올림(덧붙인 덩어리는 아래 4번에서 내려 앉힘)
  // 4. 떠 있음·받침 모자람·닿는 길: 덧붙인 덩어리(x)는 고치고, 나머지는 재기만
  if (fix) {
    for (const id of blockIds(m)) {
      for (let it = 0; it < 12; it++) {
        S = scan(m);
        const k0 = m.floors.findIndex((f) => f.parts.some((p) => p.id === id)); if (k0 <= 0) break;
        const i = m.floors[k0].parts.findIndex((p) => p.id === id), cs = S[k0].partComps[i].map((c) => S[k0].C[c]);
        if (!cs.length) break;
        const fl = Math.min(...cs.map((c) => c.frac)), ov = Math.min(...cs.map((c) => c.overA));
        if (fl === 0) { moveBlock(m, id, -1); if (it === 0) fixes.push({ id: 'float', how: `${id} 를 내려 앉혔다` }); continue; }
        if (fl < TH.support || ov < TH.stair) {
          const below = m.floors[k0 - 1].parts.flatMap((p) => p.top), cx = below.reduce((s, q) => s + q[0], 0) / below.length, cy = below.reduce((s, q) => s + q[1], 0) / below.length;
          const me = m.floors[k0].parts[i].top, mx = me.reduce((s, q) => s + q[0], 0) / me.length, my = me.reduce((s, q) => s + q[1], 0) / me.length, L = Math.hypot(cx - mx, cy - my) || 1;
          moveBlock(m, id, 0, ((cx - mx) / L) * 1, ((cy - my) / L) * 1); if (it === 0) fixes.push({ id: fl < TH.support ? 'overhang' : 'path', how: `${id} 를 받치는 쪽으로 당겼다` }); continue;
        }
        break;
      }
    }
  }
  if (fix) outPass(false); // 당긴 덩어리가 대지 밖으로 나가면 다시 자른다
  S = scan(m);
  m.floors.forEach((f, k) => {
    if (k === 0) return;
    f.parts.forEach((p, i) => {
      const cs = S[k].partComps[i].map((c) => S[k].C[c]); if (!cs.length) return;
      const fl = Math.min(...cs.map((c) => c.frac)), ov = Math.min(...cs.map((c) => c.overA));
      if (fl === 0) flags.push({ id: 'float', k, what: p.id });
      else if (fl < TH.support) flags.push({ id: 'overhang', k, what: p.id });
      else if (ov < TH.stair) flags.push({ id: 'path', k, what: p.id });
    });
  });
  // 5. 빛 깊이
  S.forEach((s, k) => s.C.forEach((c) => { if (c.deep > TH.light) flags.push({ id: 'light', k, what: `${Math.round(c.deep * 10) / 10} m` }); }));
  return { flags, fixes };
}
// 걸린 종류(안 하나에 종류마다 한 번)
export const kinds = (flags) => [...new Set(flags.map((f) => f.id))];
