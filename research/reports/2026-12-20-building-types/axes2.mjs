// #96 기능 축 보강의 시험 표기와 값 계산. 엔진이 아니다(0단계). #90 의 axes.mjs 를 불러 아홉 축은 그대로 쓰고, 새 축 여섯과 새 값 둘을 더한다.
// 시험 칸(제안이 아니라 무엇이 더 필요한지 보려는 시험):
//   노드  h 필요한 높이(m)   occ 바닥을 차지하는 것(사람·물건·차·기계)   sync {at: [[시작, 끝], ...], stay: 건물 안에 남아 방만 바꾸나}
//   변    통행 변의 gate(표·검색·갈아입음) / 새 종류 '시선'(a 가 b 를 본다, way: 앞·둘레·지나며) / 새 종류 '물건'(a 에서 b 로 간다)
//   머리  days 한 주에 쓰는 날 수
import { AXES as V0, FN, OUT, depth, lint as lint0, nb } from '../2026-12-19-function-type-axes/axes.mjs';
export { OUT, depth, nb };

// #90 시험 어휘에 새 기능 이름을 더한다(불러온 객체에만 더한다. #90 파일은 그대로다)
Object.assign(FN, {
  예배: ['종교', '방'], 제단: [null, '방'], 예식: ['집회', '방'], 객석: ['공연', '방'], 무대: ['공연', '방'], 강연: ['집회', '방'], 분장: [null, '딸림'],
  전시: ['전시', '모임'], 수장: [null, '딸림'], 보관: ['물류', '방'], 분류: ['물류', '방'], 포장: [null, '방'], 생산: ['생산', '방'], 하역: [null, '딸림'], 탈의: [null, '통로'],
  운동: ['운동', '방'], 승차: ['교통', '방'], 주차: ['주차', '방'], 기계: ['설비', '방'], 간호: [null, '딸림'], 병실: ['의료', '방'],
  열람: ['도서', '방'], 심리: ['공공', '방'], 빈소: ['장례', '방'], 접객: ['장례', '모임'], 안치: ['장례', '딸림'], 화장: ['장례', '방'], 고별: ['장례', '방'],
});

export const TH = { area: 300, h: 5, gap: 0.5, days: 2 }; // 시험값: 큰 방의 바닥(㎡)과 높이(m), 갈아드는 틈(시간), 날을 정해 쓰는 건물의 주당 날 수
const ways = { 앞: '앞을 봄', 둘레: '둘러봄', 지나며: '지나며 봄' };
const of = (g, kind) => g.edges.filter((e) => e.kind === kind);
const room = (n) => n.fn.some((f) => FN[f][1] === '방');
const mid = (n) => (n.area[0] + n.area[1]) / 2;

export function lint(g) {
  const ids = new Set([OUT, ...g.nodes.map((n) => n.id)]);
  const P = lint0({ ...g, edges: g.edges.filter((e) => ['통행', '인접'].includes(e.kind)) });
  for (const e of g.edges) {
    if (!['통행', '인접', '시선', '물건'].includes(e.kind)) P.push(`변 종류 ${e.kind}`);
    for (const x of [e.a, e.b]) if (!ids.has(x)) P.push(`없는 노드 ${x}`);
    if (e.kind === '시선' && !ways[e.way] && e.way !== '지킴') P.push(`시선 way ${e.way}`);
    if (e.gate && !['표', '검색', '갈아입음'].includes(e.gate)) P.push(`gate ${e.gate}`);
  }
  return P;
}

// ---------- 새 축 여섯 ----------
export const NEW = {
  // 누가 무엇을 보나. 손님이 보는 관계가 있으면 그것이 앞서고, 없으면 안사람만 쓰는 자리에서 둘 이상의 실을 보는지 본다
  보기(g) {
    const N = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    const S = of(g, '시선');
    const c = S.filter((e) => N[e.a].who.includes('손님') && ways[e.way]);
    if (c.length) return ways[c.sort((x, y) => mid(N[y.a]) - mid(N[x.a]))[0].way];
    const w = {};
    for (const e of S) if (!N[e.a].who.includes('손님')) (w[e.a] ||= new Set()).add(e.b);
    return Object.values(w).some((s) => s.size >= 2) ? '지켜봄' : '없음';
  },
  // 바깥에서 들어온 물건이 어떤 실을 지나 바깥으로 나가나
  물건(g) {
    const E = of(g, '물건'); const N = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    const ins = E.filter((e) => e.a === OUT).map((e) => e.b);
    if (!ins.length) return '없음';
    const paths = [];
    const go = (x, p) => { for (const e of E.filter((q) => q.a === x)) { if (e.b === OUT) paths.push(p); else if (!p.includes(e.b)) go(e.b, [...p, e.b]); } };
    for (const i of new Set(ins)) go(i, [i]);
    if (!paths.length) return '들이기만';
    const has = (f) => paths.some((p) => p.some((x) => N[x].fn.includes(f)));
    return has('생산') ? '바뀌어 나감' : has('보관') ? '머물다 나감' : '바로 지나감';
  },
  큰방(g, th = TH) {
    const k = g.nodes.filter((n) => n.area[0] >= th.area && (n.h || 0) >= th.h).length;
    return k === 0 ? '없음' : k === 1 ? '하나' : '여럿';
  },
  // 사람이 정해진 시각에 함께 움직이나
  몰림(g, th = TH) {
    const S = g.nodes.filter((n) => n.sync);
    if (!S.length) return '흩어져 옴';
    if (S.some((n) => n.sync.stay)) return '안에서 함께 옮김';
    const T = [...new Set(S.flatMap((n) => n.sync.at.map((t) => t.join('-'))))].map((t) => t.split('-').map(Number)).sort((a, b) => a[0] - b[0]);
    return T.some((t, i) => i && t[0] - T[i - 1][1] <= th.gap) ? '번갈아 갈아듦' : '한때 오고 감';
  },
  // 주된 방까지 가장 짧은 길에 놓인 확인의 수
  관문(g) {
    const d = depth(g); let best = [];
    const R = g.nodes.some(room) ? g.nodes.filter(room) : g.nodes.filter((n) => n.fn.some((f) => FN[f][1] === '모임'));
    for (const n of R) {
      const s = [];
      for (let x = n.id; x !== OUT;) { const y = nb(g, x).find((z) => d[z] === d[x] - 1); const e = g.edges.find((q) => q.kind === '통행' && q.str === '필수' && [q.a, q.b].sort().join() === [x, y].sort().join()); if (e.gate) s.push(e.gate); x = y; }
      if (s.includes('갈아입음')) return '갈아입고 듦';
      if (s.length > best.length) best = s;
    }
    return best.length === 0 ? '열림' : best.length === 1 ? '한 번 확인' : '여러 번 확인';
  },
  // 바닥을 가장 많이 차지하는 것(면적 범위의 가운데 값으로 합산)
  주인(g) {
    const t = {}; for (const n of g.nodes) t[n.occ || '사람'] = (t[n.occ || '사람'] || 0) + mid(n);
    return Object.entries(t).sort((a, b) => b[1] - a[1])[0][0];
  },
};
// ---------- 옛 축에 더하는 새 값 둘 ----------
export const PATCH = {
  시간대: (g) => (g.days && g.days <= TH.days ? '날을 정해' : V0.시간대(g)),
  손님접면(g) {
    const N = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    const three = g.nodes.some((n) => n.who.length >= 3 && n.who.every((w) => nb(g, n.id).some((x) => x !== OUT && N[x].who.join() === w)));
    return three ? '세 갈래' : V0.손님접면(g);
  },
};
export const OLD = Object.keys(V0);
export const ADD = Object.keys(NEW);
export const AXES = { ...V0, ...PATCH, ...NEW };
export const eval0 = (g) => Object.fromEntries(OLD.map((k) => [k, V0[k](g)]));
export const eval1 = (g) => Object.fromEntries(Object.entries(AXES).map(([k, f]) => [k, f(g)]));
