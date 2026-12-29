// #162 네 무리 견주기. node exp.mjs → results.json
// 같은 씨앗 규칙: 씨앗 s(0..N-1)마다 골격(대지·목표 연면적·주된 생각·돕는 액션)과 치수, 덧붙이는 액션의 뽑기를 무리와 무관하게 한 번 뽑는다.
// 무리는 그 뽑기를 어떻게 적고(언어) 다 만든 뒤 무엇을 하느냐(밖의 검사)만 다르다.
//   아무것도 없음(none): 좌표로 자리를 적는 말(free), 검사 없음
//   언어만(lang): 다듬은 말(lang) — 자리는 "무엇 위에 / 무엇에 붙여", 들어올리기·내밀기는 받치는 것, 액션마다 까닭 칸, 선에 걸기, 남기는 최소 폭
//   밖에서만(check): free + 밖의 검사(걸린 까닭을 적고 고칠 수 있는 것은 고친다. 버리지 않는다)
//   둘 다(both): lang + 밖의 검사
// 습관(#158 무게, 어울리는 짝)은 네 무리 모두 같게 켠다. 이 카드는 언어와 밖의 검사만 견준다.
import { writeFileSync } from 'node:fs';
import { skeleton, variant, rng, seedOf, IDEAS, SUPPORTS } from './gen.mjs';
import { rect, clip, area, bbox, r2 } from './geom.mjs';
import { rasterOf, measure } from './measure.mjs';
import { check, kinds, CHECK_IDS } from './check.mjs';

export const N = 250;
export const GROUPS = {
  none: { L: false, X: false, name: '아무것도 없음' },
  lang: { L: true, X: false, name: '언어만' },
  check: { L: false, X: true, name: '밖에서만' },
  both: { L: true, X: true, name: '둘 다' },
};
export const GROUP_IDS = Object.keys(GROUPS);
export const REASONS = ['조망·외부 공간', '면적 더하기', '채광·일사', '가로·진입', '주차'];
export const EXTRA = {
  stack: { act: '덧쌓기', where: '위에', support: '아래 덩어리' },
  cant: { act: '내밀기', where: '붙여', support: '붙는 몸통' },
  lifted: { act: '들어올린 덩어리', where: '붙여', support: '코어' },
};
const pickW = (r, list) => { const tot = list.reduce((s, [, w]) => s + w, 0); let u = r() * tot; for (const [it, w] of list) { if ((u -= w) <= 0) return it; } return list.at(-1)[0]; };

// 덧붙이는 액션의 뽑기(무리와 무관). 늘 두 칸을 뽑고 n 만큼 쓴다(뽑는 횟수를 고정해 씨앗이 어긋나지 않게).
// 까닭 칸은 30 % 가 빈칸이다(좌표로 적는 말은 까닭 없이도 적힌다. 추정: 작성자가 정한 시험값).
export function extrasDraw(s) {
  const r = rng(seedOf('덧붙이기162', s));
  const n = pickW(r, [[0, 0.3], [1, 0.45], [2, 0.25]]);
  const slots = [0, 1].map(() => ({ kind: pickW(r, [['stack', 0.4], ['cant', 0.35], ['lifted', 0.25]]), reason: r() < 0.3 ? '' : REASONS[Math.floor(r() * REASONS.length)], u: Array.from({ length: 8 }, () => r()) }));
  return slots.slice(0, n);
}

const mainPart = (f) => (f ? f.parts.filter((p) => p.id !== 'C').sort((a, b) => (b.role === '주') - (a.role === '주') || Math.abs(area(b.top)) - Math.abs(area(a.top)))[0] : null);
function ensureFloor(m, k) { while (m.floors.length <= k) { const j = m.floors.length; m.floors.push({ k: j, z0: r2(j * m.h), z1: r2((j + 1) * m.h), parts: [] }); } }
function put(m, id, poly, k0, k1, extra = {}) { for (let k = k0; k < k1; k++) { ensureFloor(m, k); m.floors[k].parts.push({ id, role: '덧', x: true, bot: poly, top: poly, ...extra }); } }
const clipRect = (P, x0, y0, x1, y1) => [(q) => q[0] - x0, (q) => x1 - q[0], (q) => q[1] - y0, (q) => y1 - q[1]].reduce((Q, g) => clip(Q, g), P);

// 좌표로 적는 말: 대지 안 아무 자리, 아무 층, 아무 크기(3~12 m)
function applyFree(m, e, i) {
  const { W, D } = m.site, [u0, u1, u2, u3, u4, u5] = e.u, n = m.n, id = 'E' + (i + 1);
  const w = 3 + u0 * 9, d = 3 + u1 * 9, x0 = -1 + u2 * (W - w + 2), y0 = -1 + u3 * (D - d + 2);
  const k0 = e.kind === 'stack' ? Math.floor(u4 * (n + 1)) : e.kind === 'cant' ? 1 + Math.floor(u4 * Math.max(1, n - 1)) : 1 + Math.floor(u4 * 2);
  const nk = e.kind === 'lifted' ? 1 + Math.floor(u5 * 3) : 1 + Math.floor(u5 * 2);
  put(m, id, rect(x0, y0, x0 + w, y0 + d), k0, k0 + nk);
  m.rec.push({ act: EXTRA[e.kind].act, at: `좌표 (${r2(x0)}, ${r2(y0)}) m, ${k0 + 1}층부터`, size: `${r2(w)} × ${r2(d)} m, ${nk}개 층`, reason: e.reason || '(빈칸)', x: true });
}

// 다듬은 말: 자리는 기존 덩어리에 걸고(위에 / 붙여), 받치는 것과 까닭을 꼭 적는다. 까닭이 빈칸이면 적히지 않는다.
// 크기는 남기는 최소 폭(5.5 m, #159-나 시험값)을 지키고, 내민 깊이는 1.2~3 m(추정: 처마·테라스 어림, #158 add_terrace 1.5~3 m 근처).
function applyLang(m, e, i) {
  const { W, D } = m.site, [u0, u1, u2, u3, u4, u5, u6] = e.u, n = m.n, id = 'E' + (i + 1), X = EXTRA[e.kind];
  if (!e.reason) { m.rec.push({ act: X.act, note: '까닭 칸이 비어 적히지 않음', reason: '', x: true, dropped: true }); return; }
  const tops = m.floors.map((f, k) => [k, mainPart(f)]).filter(([, p]) => p);
  if (!tops.length) return;
  const side = u2 < 0.5 ? 'W' : 'E';
  const span = (a0, a1, frac) => { const L = a1 - a0, w = L - 2 < 5.5 ? L : Math.max(5.5, frac * L); return side === 'W' ? [a0, a0 + w] : [a1 - w, a1]; };
  if (e.kind === 'stack') {
    const [kt, host] = tops.at(-1), hb = bbox(host.top);
    const [xa, xb] = span(hb.x0, hb.x1, 0.4 + 0.6 * u0), dd = hb.y1 - hb.y0 - 2 < 5.5 ? hb.y1 - hb.y0 : Math.max(5.5, (0.4 + 0.6 * u1) * (hb.y1 - hb.y0));
    const P = clipRect(host.top, xa, hb.y1 - dd, xb, hb.y1);
    if (P.length < 3 || Math.abs(area(P)) < 20) { m.rec.push({ act: X.act, note: '얹을 자리가 좁아 적히지 않음', reason: e.reason, x: true, dropped: true }); return; }
    const nk = u5 < 0.7 ? 1 : 2;
    put(m, id, P, kt + 1, kt + 1 + nk);
    m.rec.push({ act: X.act, at: `위에: ${host.id} 의 ${kt + 1}층 지붕, ${side === 'W' ? '서' : '동'}·북 선 맞춤`, size: `${r2(xb - xa)} × ${r2(dd)} m, ${nk}개 층`, support: X.support, reason: e.reason, x: true });
    return;
  }
  // 붙여: 받치는 몸통의 한 변. 남쪽(도로 쪽)에 자리가 있으면 남, 아니면 동서 중 자리가 큰 쪽
  const k0 = e.kind === 'cant' ? Math.min(n - 1, 1 + Math.floor(u4 * Math.max(1, n - 1))) : 1 + Math.floor(u4 * 2);
  const hostE = tops.find(([k]) => k === k0) || tops.at(-1), [, host] = hostE, hb = bbox(host.top), kTop = tops.at(-1)[0];
  const want = e.kind === 'cant' ? 1.2 + 1.8 * u1 : 5.5 + 4 * u1;
  const min = e.kind === 'cant' ? 1.2 : 5.5, room = { S: hb.y0, N: D - 1.5 - hb.y1, W: hb.x0, E: W - hb.x1 }; // 북쪽은 일조 1.5 m 를 남긴다
  const edge = room.S >= min && u3 < 0.5 ? 'S' : Object.keys(room).reduce((a, b) => (room[b] > room[a] ? b : a), 'S');
  const t = Math.min(want, room[edge]);
  if (t < min) { m.rec.push({ act: X.act, note: `붙일 변에 자리가 모자라 적히지 않음(${r2(room[edge])} m)`, reason: e.reason, x: true, dropped: true }); return; }
  let P;
  if (edge === 'S' || edge === 'N') { const [xa, xb] = span(hb.x0, hb.x1, 0.5 + 0.5 * u0); P = edge === 'S' ? rect(xa, hb.y0 - t, xb, hb.y0) : rect(xa, hb.y1, xb, hb.y1 + t); }
  else { const L = hb.y1 - hb.y0, w = L - 2 < 5.5 ? L : Math.max(5.5, (0.5 + 0.5 * u0) * L), ya = hb.y1 - w; P = edge === 'W' ? rect(hb.x0 - t, ya, hb.x0, hb.y1) : rect(hb.x1, ya, hb.x1 + t, hb.y1); }
  if (e.kind === 'lifted' && kTop < 1) { m.rec.push({ act: X.act, note: '들어올릴 만큼 높은 몸통이 없어 적히지 않음', reason: e.reason, x: true, dropped: true }); return; }
  const kk0 = Math.min(k0, kTop), nk = Math.max(1, Math.min(e.kind === 'lifted' ? 1 + Math.floor(u5 * 3) : 1 + Math.floor(u5 * 2), kTop + 1 - kk0));
  put(m, id, P, kk0, kk0 + nk);
  let sup = X.support;
  if (e.kind === 'lifted') { // 받치는 것: 코어(4 × 3.5 m, #158 CORE 어림)를 땅에서 들어올린 층 아래까지
    const b = bbox(P), cw = Math.min(4, b.x1 - b.x0), cd = Math.min(3.5, b.y1 - b.y0), cx = edge === 'E' ? b.x1 - cw : b.x0, cy = edge === 'S' ? b.y0 : b.y1 - cd;
    for (let k = 0; k < kk0; k++) m.floors[k].parts.push({ id: 'C', role: '종', x: false, bot: rect(cx, cy, cx + cw, cy + cd), top: rect(cx, cy, cx + cw, cy + cd) });
    sup = `코어 ${r2(cw)} × ${r2(cd)} m, 1~${kk0}층`;
  }
  m.rec.push({ act: X.act, at: `붙여: ${host.id} 의 ${{ S: '남', N: '북', W: '서', E: '동' }[edge]}쪽 변, ${kk0 + 1}층부터`, size: `${edge === 'S' || edge === 'N' ? '깊이' : '폭'} ${r2(t)} m, ${nk}개 층`, support: sup, reason: e.reason, x: true });
}

const clone = (m) => JSON.parse(JSON.stringify(m));
// 씨앗 s, 무리 g → 안 하나
export function make(s, g) {
  const G = GROUPS[g], ver = G.L ? 'lang' : 'free';
  const m = variant(skeleton(ver, s), 0);
  if (G.L && m.sups.includes('lift') && m.floors[0] && !m.floors[0].parts.some((p) => p.id !== 'C')) { // 다듬은 말: 들어올리기는 받치는 것을 적는다. 1층에 남은 것이 없으면 코어를 받치는 것으로 둔다
    const P = m.floors[1]?.parts.find((p) => p.id !== 'C'); if (P) { const b = bbox(P.top), x0 = m.site.W / 2 < (b.x0 + b.x1) / 2 ? b.x1 - 4 : b.x0; m.floors[0].parts.push({ id: 'C', role: '종', bot: rect(x0, b.y1 - 3.5, x0 + 4, b.y1), top: rect(x0, b.y1 - 3.5, x0 + 4, b.y1) }); m.rec.push({ act: '받치는 것', at: '들어올린 몸통 뒤쪽 모서리', size: '코어 4 × 3.5 m', reason: '1층이 모두 비어 받치는 것을 적어야 한다' }); }
  }
  const ex = extrasDraw(s);
  ex.forEach((e, i) => (G.L ? applyLang : applyFree)(m, e, i));
  const before = check(clone(m)).flags;
  let fixes = [];
  if (G.X) fixes = check(m, { fix: true }).fixes;
  while (m.floors.length && !m.floors.at(-1).parts.length) m.floors.pop();
  const after = G.X ? check(clone(m)).flags : before;
  for (const f of m.floors) f.parts = f.parts.map((p) => ({ ...p, bot: p.bot.map(([x, y]) => [r2(x), r2(y)]), top: p.top.map(([x, y]) => [r2(x), r2(y)]) }));
  const me = m.floors.length ? measure(rasterOf(m)) : null;
  return { s, g, idea: m.idea, sups: m.sups, site: m.site, n: m.n, h: m.h, target: m.target, floors: m.floors, rec: m.rec, extras: ex.map((e) => e.kind), written: m.rec.filter((r) => r.x && !r.dropped).map((r) => r.act), dropped: m.rec.filter((r) => r.dropped).length, before: kinds(before), after: kinds(after), fixes, me };
}

// ---- 다양함: #153 이 돌리기 전에 적어 둔 축 두 벌(research/reports/2026-12-28-twisted-mass-variants/axes.mjs AXES, main)의 경계값을 옮김 ----
export const AXES = {
  A: { x: { id: 'scatter', label: '한 덩어리 ↔ 흩어짐', edges: [1.2, 1.45, 1.7, 2.0] }, y: { id: 'hollow', label: '꽉 참 ↔ 비어 있음', edges: [0.1, 0.25, 0.4, 0.55] } },
  B: { x: { id: 'slender', label: '납작 ↔ 솟음', edges: [0.3, 0.55, 0.8, 1.1] }, y: { id: 'cover', label: '땅을 조금 ↔ 많이 덮음', edges: [0.15, 0.3, 0.45, 0.6] } },
};
export const bin = (v, edges) => { let k = 0; while (k < edges.length && v >= edges[k]) k++; return k; };
const grid5 = (items, set) => { const g = Array.from({ length: 5 }, () => Array(5).fill(0)); for (const it of items) if (it.me) g[bin(it.me[AXES[set].y.id], AXES[set].y.edges)][bin(it.me[AXES[set].x.id], AXES[set].x.edges)]++; return g; };
const filled = (g) => g.flat().filter((v) => v > 0).length;
// 자동 셈(참고): 말이 안 되는 안 = 떠 있음·받침 모자람·대지 밖·꼬임·얇은 조각·닿는 길 없음 가운데 하나라도 남은 안. 빛 깊이는 따로 센다.
export const BAD = ['float', 'overhang', 'out', 'broken', 'thin', 'path'];
export function summary(items) {
  const cnt = (key) => Object.fromEntries(CHECK_IDS.map((k) => [k, items.filter((it) => it[key].includes(k)).length]));
  const A = grid5(items, 'A'), B = grid5(items, 'B');
  return {
    n: items.length, before: cnt('before'), after: cnt('after'),
    flagged: items.filter((it) => it.before.length).length, flaggedBad: items.filter((it) => it.before.some((k) => BAD.includes(k))).length,
    fixed: items.filter((it) => it.fixes.length).length, badAfter: items.filter((it) => it.after.some((k) => BAD.includes(k))).length,
    dropped: items.reduce((s, it) => s + it.dropped, 0), written: items.reduce((s, it) => s + it.written.length, 0),
    A, B, filledA: filled(A), filledB: filled(B),
    combos: new Set(items.map((it) => `${it.idea}|${it.sups.join(',')}|${it.written.join(',')}`)).size,
    gfa: (() => { const v = items.map((it) => it.me?.gfa || 0).sort((a, b) => a - b); return [0, 0.25, 0.5, 0.75, 1].map((q) => Math.round(v[Math.min(v.length - 1, Math.floor(q * v.length))])); })(),
    ideas: Object.fromEntries(Object.keys(IDEAS).map((k) => [k, items.filter((x) => x.idea === k).length])),
  };
}
export function population(g) { return Array.from({ length: N }, (_, s) => make(s, g)); }

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now(), P = Object.fromEntries(GROUP_IDS.map((g) => [g, population(g)]));
  const res = { N, groups: Object.fromEntries(GROUP_IDS.map((g) => [g, summary(P[g])])), extrasPerSeed: P.none.reduce((t, it) => ((t[it.extras.length] = (t[it.extras.length] || 0) + 1), t), {}), ms: Date.now() - t0 };
  writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(res, null, 1));
  for (const g of GROUP_IDS) { const s = res.groups[g]; console.log(g, 'flagged', s.flagged, 'bad', s.flaggedBad, '→', s.badAfter, 'fixed', s.fixed, 'dropped', s.dropped, 'A', s.filledA, 'B', s.filledB, 'combos', s.combos, JSON.stringify(s.before), JSON.stringify(s.after), s.gfa.join('·')); }
  console.log(JSON.stringify(res.extrasPerSeed), 'ms', res.ms);
}
