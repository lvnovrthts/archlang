// #99 평면 형식 판정. 엔진 코드가 아니라 표와 그림을 재현하는 최소 계산이다. #89 의 toModel 과 #38 DCEL 을 그대로 쓴다.
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
import { toModel, area, inPoly } from '../2026-12-19-form-type-axes/form.mjs';

// 문턱은 모두 시험값이다(이 보고서의 제안)
export const T = { corridor: 3, centre: 0.15, gap: 135, regular: 0.9, big: 2, fill: 0.9 };
const r1 = (x) => Math.round(x * 10) / 10;
const bbox = (ps) => [Math.min(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1])), Math.max(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[1]))];
const mid = (ps) => { const b = bbox(ps); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const uniq = (xs) => [...new Set(xs)];

export function judge(plan) {
  const d = build(toModel(plan));
  const V = d.vertices, F = Object.fromEntries(d.faces.map((f) => [f.id, f]));
  const use = Object.fromEntries(plan.rooms.map((r) => [r.id, r.use]));
  const pol = Object.fromEntries(plan.rooms.map((r) => [r.id, r.poly]));
  const side = {};
  for (const h of d.halfedges) (side[h.edge] ||= []).push(h);
  const name = (f) => F[f].space;
  const E = d.edges.map((e) => ({ ...e, p: V[e.a], q: V[e.b], sp: side[e.id].map((h) => name(h.face)) }));
  const doors = E.flatMap((e) => e.openings.map((o) => { const t = (o.s[0] + o.s[1]) / 2 - e.s[0], L = dist(e.p, e.q); return { at: [e.p[0] + ((e.q[0] - e.p[0]) * t) / L, e.p[1] + ((e.q[1] - e.p[1]) * t) / L], sp: e.sp, horiz: Math.abs(e.p[1] - e.q[1]) < 1e-6 }; }));
  const inside = (s) => s !== OUT && s !== '이름 없음';
  const key = (a, b) => [a, b].sort().join('|');
  const L = uniq([...doors.filter((x) => x.sp.every(inside) && x.sp[0] !== x.sp[1]).map((x) => key(...x.sp)), ...E.filter((e) => e.kind === 'virtual').map((e) => key(...e.sp))]).map((k) => k.split('|'));
  const nodes = plan.rooms.map((r) => r.id);
  const adj = Object.fromEntries(nodes.map((n) => [n, []]));
  for (const [a, b] of L) { adj[a].push(b); adj[b].push(a); }
  const rooms = nodes.filter((n) => use[n] === '방'), pass = nodes.filter((n) => use[n] === '통행');
  const hole = (n) => { const f = d.faces.find((x) => x.space === n); return f.holes.length > 0; };
  const net = (n) => { const f = d.faces.find((x) => x.space === n); return f.area - f.holes.reduce((s, h) => s + Math.abs(area(h.map((k) => V[k]))), 0); };
  // 통행 칸의 꼴: 안이 뚫렸으면 둘레 복도, 길이 ÷ 폭 ≥ 3 이면 복도, 아니면 홀. 꺾인 칸도 재도록 길이와 폭은 면적과 둘레에서 얻는다(L + W = 둘레 ÷ 2, L × W = 면적)
  const ratio = (p) => { const A = Math.abs(area(p)), h = p.reduce((s, q, i) => s + dist(q, p[(i + 1) % p.length]), 0) / 2, l = (h + Math.sqrt(Math.max(0, h * h - 4 * A))) / 2; return (l * l) / A; };
  const kind = Object.fromEntries(pass.map((n) => [n, hole(n) ? '둘레 복도' : ratio(pol[n]) >= T.corridor ? '복도' : '홀']));

  const onPass = rooms.filter((n) => adj[n].some((m) => pass.includes(m)));
  const rr = L.filter(([a, b]) => rooms.includes(a) && rooms.includes(b));
  const all = plan.rooms.flatMap((r) => r.poly), B = bbox(all), C = [(B[0] + B[2]) / 2, (B[1] + B[3]) / 2], long = Math.max(B[2] - B[0], B[3] - B[1]);

  // ② 이음: 방이 무엇을 거쳐 이어지나
  const path = !pass.length && rooms.length > 1 && L.length === rooms.length - 1 && rooms.every((n) => adj[n].length <= 2);
  const rrDoors = doors.filter((x) => x.sp.every((s) => use[s] === '방'));
  const aligned = rrDoors.length > 1 && (uniq(rrDoors.map((x) => r1(x.at[1]))).length === 1 || uniq(rrDoors.map((x) => r1(x.at[0]))).length === 1);
  const link = !rooms.length ? ['열린 한 칸'] : [...uniq(onPass.flatMap((n) => adj[n].filter((m) => pass.includes(m)).map((m) => kind[m]))), ...(rr.length ? [aligned ? '방 지나 방(한 줄)' : '방 지나 방(그물)'] : [])];

  // ① 배열: 값이 여럿일 수 있다
  const arr = [];
  const arms = pass.filter((h) => kind[h] === '홀' && adj[h].filter((m) => kind[m] === '복도').length >= 3);
  const spread = (c, ns) => { const a = ns.map((n) => (Math.atan2(mid(pol[n])[1] - c[1], mid(pol[n])[0] - c[0]) * 180) / Math.PI).sort((x, y) => x - y); return Math.max(...a.map((x, i) => (i ? x - a[i - 1] : x + 360 - a.at(-1)))); };
  const centre = pass.find((h) => kind[h] !== '복도' && Math.abs(area(pol[h])) / ((bbox(pol[h])[2] - bbox(pol[h])[0]) * (bbox(pol[h])[3] - bbox(pol[h])[1])) >= T.regular && dist(mid(pol[h]), C) <= T.centre * long && spread(mid(pol[h]), rooms) <= T.gap);
  if (centre) arr.push('중심');
  if (pass.some(hole)) arr.push('고리');
  if (arms.length) arr.push('방사');
  if (path || (pass.length === 1 && kind[pass[0]] === '복도')) arr.push('선');
  const dirs = L.filter(([a, b]) => !E.some((e) => e.kind === 'virtual' && e.sp.includes(a) && e.sp.includes(b))).map(([a, b]) => { const p = mid(pol[a]), q = mid(pol[b]); return Math.abs(p[0] - q[0]) > Math.abs(p[1] - q[1]) ? 'x' : 'y'; });
  const cs = nodes.map((n) => mid(pol[n])), xs = uniq(cs.map((p) => r1(p[0]))), ys = uniq(cs.map((p) => r1(p[1])));
  const even = (v) => { const s = [...v].sort((a, b) => a - b); return uniq(s.slice(1).map((x, i) => r1(x - s[i]))).length <= 1; };
  if (rr.length && xs.length > 1 && ys.length > 1 && even(xs) && even(ys) && nodes.length / (xs.length * ys.length) >= T.fill && ['x', 'y'].every((k) => dirs.filter((z) => z === k).length >= 2)) arr.push('격자');
  if (!arr.length) arr.push(rooms.length ? '묶음' : '없음(방이 없다)');

  // ③ 고리: 통행 그래프의 고리 수 + 안이 뚫린 통행 칸
  const mu = L.length - nodes.length + 1 + pass.filter(hole).length;
  const loop = mu === 0 ? '나무' : mu === 1 ? '고리 하나' : '그물';

  // ④ 대칭: 실 윤곽과 빈 칸을 뒤집거나 돌려 자기 자신이 되나
  const shape = [...plan.rooms.map((r) => [r.use, r.poly]), ...(plan.voids ?? []).map((p) => ['빈 칸', p])];
  const sig = (f) => shape.map(([u, p]) => u + p.map((q) => f([q[0] - C[0], q[1] - C[1]]).map((x) => Math.round(x * 100)).join(',')).sort().join(';')).sort().join('/');
  const id = sig((p) => p), same = (f) => sig(f) === id;
  const mx = same(([x, y]) => [-x, y]), my = same(([x, y]) => [x, -y]), turn = same(([x, y]) => [-x, -y]);
  const sym = mx && my ? '거울 두 축' : mx || my ? '거울 한 축' : turn ? '돌림만' : '없음';

  // ⑤ 입구와 축
  const E0 = plan.doors.find((x) => x.entry), en = E0 && doors.find((x) => dist(x.at, E0.at) < 0.01);
  const on = !!en && ((mx && en.horiz && Math.abs(en.at[0] - C[0]) < 0.05) || (my && !en.horiz && Math.abs(en.at[1] - C[1]) < 0.05));
  const entry = !en ? '바깥 문 없음' : !mx && !my ? '축 없음' : on ? '축 위' : '축 밖';

  // ⑥ 가운데
  const near = E.some((e) => e.kind !== 'virtual' && e.sp.every((s) => s !== OUT) && Math.abs(dist(C, e.p) + dist(C, e.q) - dist(e.p, e.q)) < 0.02);
  const at = plan.voids?.some((p) => inPoly(C, p)) ? '빈 칸(중정)' : near ? '벽' : (() => { const n = nodes.find((k) => inPoly(C, pol[k])); return !n ? '바깥' : use[n] === '통행' ? kind[n] : n === '칸' ? '열린 바닥' : '방'; })();

  // ⑦ 크기 차이
  const A = nodes.map(net), rm = nodes.filter((n) => !['복도', '둘레 복도'].includes(kind[n])).map(net), med = [...(rooms.length ? rooms.map(net) : A)].sort((a, b) => a - b)[Math.floor((rooms.length || A.length) / 2)];
  const size = !rooms.length ? '한 칸뿐' : Math.max(...rm) / med >= T.big ? '하나가 큼' : '고름';

  // 깊이: 바깥 0. 방마다 거쳐 온 문 수
  const depth = {}; const q = [];
  for (const x of doors) if (x.sp.includes(OUT)) { const n = x.sp.find((s) => s !== OUT); if (inside(n) && !(n in depth)) { depth[n] = 1; q.push(n); } }
  while (q.length) { const n = q.shift(); for (const m of adj[n]) if (!(m in depth)) { depth[m] = depth[n] + 1; q.push(m); } }
  const total = A.reduce((s, a) => s + a, 0), pa = pass.reduce((s, n) => s + net(n), 0);
  const ends = rooms.filter((n) => adj[n].length + doors.filter((x) => x.sp.includes(n) && x.sp.includes(OUT)).length === 1).length;
  const want = plan.rooms.reduce((s, r) => s + Math.abs(area(r.poly)), 0) - (plan.holeArea ?? 0);
  return {
    id: plan.id, E, doors, en, kind, C, mx, my, ratio: Object.fromEntries(pass.filter((n) => !hole(n)).map((n) => [n, r1(ratio(pol[n]))])),
    v: { arr, link, loop, sym, entry, at, size },
    m: { rooms: rooms.length, total: r1(total), pass: r1(pa), share: Math.round((pa / total) * 100), mu, ends, depth: rooms.length ? r1(rooms.reduce((s, n) => s + depth[n], 0) / rooms.length) : 1, far: Math.max(...Object.values(depth)), big: r1(Math.max(...A)) },
    ok: { faces: d.faces.length - 1 === plan.rooms.length + (plan.voids ?? []).length, area: Math.abs(total - want) < 0.01, reach: nodes.every((n) => n in depth) },
  };
}
