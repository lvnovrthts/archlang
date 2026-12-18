// #90 기능 축 v0 의 시험용 표기와 값 계산. 엔진이 아니다(0단계).
// 요구 그래프는 #65(D-060 A) 칸을 그대로 쓴다: 노드 {id, use, area:[최소, 최대]}, 변 {a, b, kind: 통행|인접, str: 필수|선호|금지}, 외부 = 예약 노드.
// 그 위에 시험 칸 여섯을 붙인다(제안이 아니라 무엇이 더 필요한지 보려는 시험):
//   fn    기능 이름 목록           share 함께 쓰는 단위 수('*' = 누구나)     who 손님|안사람 목록
//   time  {기능: [[시작, 끝], ...]}  seat  {cap 한 방 인원, n 방 수, fixed 자리가 정해졌나}  op 운영하는 쪽
export const OUT = '외부';
export const COLS = ['fn', 'share', 'who', 'time', 'seat', 'op'];
const KINDS = ['통행', '인접'];
const STRS = ['필수', '선호', '금지'];
const USES = ['거실', '비거실', '복도', '계단실', '부속실'];
export const pairKey = (a, b) => [a, b].sort().join('|');

// ---------- 형식 검사(#65 lint 와 같은 규칙 + 시험 칸 + 통행 연결) ----------
export function lint(g) {
  const P = [];
  const ids = new Set(g.nodes.map((n) => n.id));
  if (ids.size !== g.nodes.length) P.push('노드 id 중복');
  if (ids.has(OUT)) P.push('외부는 예약 노드라 칸을 두지 않는다');
  for (const n of g.nodes) {
    if (!USES.includes(n.use)) P.push(`${n.id}: use 값`);
    if (!(Array.isArray(n.area) && n.area[0] > 0 && n.area[0] <= n.area[1])) P.push(`${n.id}: area 범위`);
    if (n.fn && !n.fn.every((f) => FN[f])) P.push(`${n.id}: fn 값 ${n.fn}`);
    if (n.share !== undefined && !(n.share === '*' || n.share >= 1)) P.push(`${n.id}: share 값`);
  }
  const by = new Map();
  for (const e of g.edges) {
    for (const x of [e.a, e.b]) if (x !== OUT && !ids.has(x)) P.push(`없는 노드 ${x}`);
    if (!KINDS.includes(e.kind) || !STRS.includes(e.str)) P.push(`변 칸 값 ${e.a}–${e.b}`);
    const k = pairKey(e.a, e.b);
    by.set(k, [...(by.get(k) || []), e]);
  }
  for (const [k, es] of by) {
    const has = (kind, str) => es.some((e) => e.kind === kind && e.str === str);
    if (has('통행', '필수') && has('인접', '금지')) P.push(`모순 ${k}`);
    for (const kind of KINDS) if (es.filter((e) => e.kind === kind).length > 1) P.push(`겹친 변 ${k} ${kind}`);
  }
  const d = depth(g);
  for (const n of g.nodes) if (!(n.id in d)) P.push(`${n.id}: 외부에서 통행·필수로 닿지 않음`);
  return P;
}

// ---------- 통행 그래프와 깊이(#66: 외부를 늘 넣고, 기본 기준 = 외부) ----------
const links = (g) => g.edges.filter((e) => e.kind === '통행' && e.str === '필수');
export const nb = (g, x) => links(g).filter((e) => e.a === x || e.b === x).map((e) => (e.a === x ? e.b : e.a));
export function depth(g) {
  const d = { [OUT]: 0 };
  for (const q = [OUT]; q.length;) { const x = q.shift(); for (const y of nb(g, x)) if (!(y in d)) { d[y] = d[x] + 1; q.push(y); } }
  return d;
}
// 독립 고리 수 μ = 변 − 점 + 1 (연결 그래프, 외부 포함)
export const mu = (g) => links(g).length - (g.nodes.length + 1) + 1;

// ---------- 기능 이름(시험 어휘) ----------
// [묶음(프로그램), 자리 성격]. 성격: 통로 · 방(주된 방) · 모임 · 딸림
export const FN = {
  현관: [null, '통로'], 복도: [null, '통로'], 계단: [null, '통로'],
  취침: ['주거', '방'], 거실: ['주거', '모임'], 식사: ['주거', '모임'], 조리: ['주거', '모임'], 간이조리: ['주거', '딸림'],
  위생: [null, '딸림'], 수납: [null, '딸림'], 마당: [null, '모임'],
  맞이: [null, '모임'], 대기: [null, '모임'], 휴게: [null, '모임'],
  판매: ['판매', '모임'], 응대: [null, '딸림'], 창고: [null, '딸림'],
  식음: ['식음', '모임'], 주점: ['주점', '모임'], 업소주방: [null, '딸림'],
  진료: ['진료', '방'], 처치: ['진료', '딸림'], 수업: ['교육', '방'], 일: ['업무', '방'], 회의: ['업무', '모임'], 민원: [null, '모임'],
};
const progsOf = (n) => [...new Set((n.fn || []).map((f) => FN[f][0]).filter(Boolean))];
const kindOf = (n) => {
  const ks = n.fn.map((f) => FN[f][1]);
  return ks.includes('방') ? '방' : ks.includes('모임') ? '모임' : ks.includes('통로') ? '통로' : '딸림';
};
const all = (g, col) => g.nodes.every((n) => n[col] !== undefined);
const NA = '해당 없음';
const FEW = 6;   // 몇이 / 여럿이 경계(시험값, 뉴먼의 걸어 올라가는 집 예 3~6가구에서)
const BIG = 10;  // 무리 방 / 큰 방 경계(시험값, 다니엘손의 중간 크기 열린 사무실 10~24명에서)

// ---------- 축 값 계산. 필요한 칸이 없으면 null(판정 못 함) ----------
const overlap = (A, B) => A.some(([a, b]) => B.some(([c, d]) => Math.min(b, d) - Math.max(a, c) > 0));
export const AXES = {
  섞임(g) {
    if (!all(g, 'fn')) return null;
    const P = new Set(g.nodes.flatMap(progsOf));
    if (P.size <= 1) return '한 기능';
    const multi = g.nodes.filter((n) => progsOf(n).length > 1);
    if (!multi.length) return '단위 섞임';
    const swap = multi.filter((n) => {
      if (!n.time) return false;
      const t = progsOf(n).map((p) => n.fn.filter((f) => FN[f][0] === p).flatMap((f) => n.time[f] || []));
      return t.every((x) => x.length) && !t.some((x, i) => t.some((y, j) => i < j && overlap(x, y)));
    });
    return swap.length ? '시간 교대' : '겸용';
  },
  운영(g) {
    if (!all(g, 'op') || !all(g, 'share')) return null;
    const own = new Set(g.nodes.filter((n) => n.share === 1 || n.share === '*').map((n) => n.op));
    const shared = g.nodes.filter((n) => typeof n.share === 'number' && n.share > 1).map((n) => n.op);
    if (!shared.length) return '혼자 운영';
    return shared.some((o) => own.has(o)) ? '한 운영자' : '공용만 맡김';
  },
  시간대(g) {
    const T = g.nodes.filter((n) => n.time).flatMap((n) => Object.values(n.time).flat());
    if (!T.length) return null;
    const u = merge(T);
    const len = u.reduce((s, [a, b]) => s + b - a, 0);
    if (len >= 20) return '온종일';
    if (u.length >= 3) return '회차';
    return Math.max(...u.map(([, b]) => b)) > 20 ? '늦게까지' : '낮';
  },
  설비나눔(g) {
    if (!all(g, 'fn') || !all(g, 'share')) return null;
    const of = (f) => g.nodes.filter((n) => n.fn.includes(f));
    const wc = of('위생'), k = of('조리');
    if (!wc.length) return NA;
    const own = (L) => L.some((n) => n.share === 1);
    if (!own(wc)) return '위생까지 나눔';
    return k.length && !own(k) ? '주방만 나눔' : '자족';
  },
  손님접면(g) {
    if (!all(g, 'who')) return null;
    const has = (n, w) => n.who.includes(w);
    if (!g.nodes.some((n) => has(n, '손님'))) return '접면 없음';
    const N = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    const both = g.nodes.filter((n) => has(n, '손님') && has(n, '안사람'));
    // 두 문: 손님에게는 막다른 실인데 안사람만 쓰는 실에서도 바로 들어온다
    const two = both.filter((n) => {
      const L = nb(g, n.id);
      if (L.includes(OUT)) return false;
      const cust = L.filter((x) => has(N[x], '손님')), staff = L.filter((x) => !has(N[x], '손님'));
      return cust.length === 1 && staff.length >= 1;
    });
    if (two.length) return '두 문';
    if (both.length) return '섞임';
    const face = g.edges.some((e) => e.kind === '인접' && e.str === '필수' && N[e.a] && N[e.b] && has(N[e.a], '손님') !== has(N[e.b], '손님'));
    return face ? '마주봄' : '따로';
  },
  자리(g) {
    if (!all(g, 'fn')) return null;
    const W = g.nodes.filter((n) => n.fn.includes('일') && !n.fn.includes('취침'));
    if (!W.length) return NA;
    if (!W.every((n) => n.seat)) return null;
    const tot = W.reduce((s, n) => s + n.seat.cap * n.seat.n, 0);
    const sum = (f) => W.filter(f).reduce((s, n) => s + n.seat.cap * n.seat.n, 0) / tot;
    if (sum((n) => !n.seat.fixed) > 0.5) return '골라 앉기';
    const r = [['혼자 방', sum((n) => n.seat.cap === 1)], ['무리 방', sum((n) => n.seat.cap > 1 && n.seat.cap < BIG)], ['큰 방', sum((n) => n.seat.cap >= BIG)]];
    return r.sort((a, b) => b[1] - a[1])[0][0];
  },
  방구성(g) {
    if (!all(g, 'fn')) return null;
    // 한 단위 몫(share 1) 안에 든 것만 본다. share 칸이 없으면 모두 한 단위로 본다
    const home = g.nodes.filter((n) => (n.share === undefined || n.share === 1) && ['취침', '거실', '식사', '조리'].some((f) => n.fn.includes(f)));
    const bed = home.filter((n) => n.fn.includes('취침'));
    if (!bed.length) return NA;
    if (bed.some((n) => n.fn.includes('조리'))) return '원룸';
    const at = (f) => home.filter((n) => n.fn.includes(f)).map((n) => n.id).join('+');
    const [L, D, K] = [at('거실'), at('식사'), at('조리')];
    if (!K) return '방만';
    return L === D && D === K ? 'LDK' : L === D ? 'LD·K' : D === K ? 'L·DK' : 'L·D·K';
  },
  길목(g) {
    if (!all(g, 'fn')) return null;
    const N = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    const d = depth(g);
    const R = g.nodes.filter((n) => kindOf(n) === '방');
    if (!R.length) return NA;
    const cnt = { 통로: 0, 모임: 0, 방: 0 };
    for (const n of R) {
      const p = nb(g, n.id).filter((x) => d[x] === d[n.id] - 1).map((x) => (x === OUT ? '통로' : kindOf(N[x])));
      cnt[['통로', '모임', '방'].find((k) => p.includes(k)) || '통로'] += 1;
    }
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
    return { 통로: '통로 길목', 모임: '모임방 길목', 방: '방 지나 방' }[top];
  },
  공용겹(g) {
    if (!all(g, 'share')) return null;
    const best = layers(g);
    if (!best.length) return '바로';
    if (best.length >= 2) return '겹겹';
    return best[0] <= FEW ? '몇이 한 겹' : '여럿이 한 겹';
  },
};
// 바깥에서 한 단위 몫의 실까지 최단 통행 길에 놓인, 서로 다른 나눔 수의 열. 가장 긴 것
export function layers(g) {
  const N = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
  const d = depth(g);
  let best = [];
  for (const n of g.nodes.filter((x) => x.share === 1)) {
    const s = [];
    for (let x = n.id; x !== OUT;) { const v = N[x].share; if (typeof v === 'number' && v > 1 && s[0] !== v) s.unshift(v); x = nb(g, x).find((y) => d[y] === d[x] - 1); }
    if (s.length > best.length) best = s;
  }
  return best;
}
export function merge(T) {
  const s = T.map((x) => [...x]).sort((a, b) => a[0] - b[0]);
  const o = [];
  for (const [a, b] of s) { if (o.length && a <= o[o.length - 1][1]) o[o.length - 1][1] = Math.max(o[o.length - 1][1], b); else o.push([a, b]); }
  return o;
}
export const strip = (g, cols) => ({ ...g, nodes: g.nodes.map((n) => Object.fromEntries(Object.entries(n).filter(([k]) => !cols.includes(k)))) });
export const evaluate = (g) => Object.fromEntries(Object.entries(AXES).map(([k, f]) => [k, f(g)]));
