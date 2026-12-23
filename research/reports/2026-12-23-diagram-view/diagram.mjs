// #108 다이어그램 뷰 v0 의 계산. 엔진이 아니라 보고서의 표와 그림을 재현하는 최소 계산이다. 외부 의존성 없음.
// 원본은 source.json 의 액션 기록 하나다. replay() 가 기록을 차례로 펼쳐 상태(파생값)를 만들고,
// 다이어그램 다섯(D1~D5)은 모두 그 상태만 읽는다. 편집 시험은 기록 끝에 줄을 붙이고(ADR-0047 D-128) 다시 펼친다.
// 동사와 칸 이름은 #105·#94 의 꼴을 흉내 낸 시험 표기다. 스키마가 아니다.
import { createHash } from 'node:crypto';

export const r2 = (x) => Math.round(x * 100) / 100;
const clone = (x) => JSON.parse(JSON.stringify(x));
export const fingerprint = (log) => createHash('sha256').update(JSON.stringify(log)).digest('hex').slice(0, 12);
const USES = ['상업', '공공', '주거'];
export { USES };

// ---------- 펼치기 ----------
function empty() {
  return { masses: {}, cores: {}, ranges: {}, voids: [], joins: [], req: { nodes: {}, edges: [] }, results: [], seq: {} };
}
const newId = (st, base) => { st.seq[base] = (st.seq[base] || 0) + 1; return `${base}${String.fromCharCode(96 + st.seq[base])}`; };
const floorsOf = (m) => m.floors;
function zFloors(h) { let z = 0; return h.map((hh, i) => { const f = { n: i + 1, h: hh, z }; z += hh; return f; }); }

function apply(st, line) {
  const a = line.인자; const res = {};
  switch (line.동사) {
    case '설정': break;
    case '요구 노드 놓기': st.req.nodes[a.노드] = { use: a.용도, area: a.면적 }; break;
    case '요구 변 놓기': st.req.edges.push({ a: a.끝[0], b: a.끝[1], kind: a.종류, str: a.강도 }); break;
    case '덩어리 놓기': st.masses[a.덩어리] = { id: a.덩어리, floors: zFloors(a.층고).map((f) => ({ ...f, rect: [...a.윤곽] })) }; break;
    case '코어 놓기': st.cores[a.코어] = { mass: a.덩어리, rect: a.윤곽, floors: a.층 }; break;
    case '기능 범위 놓기': st.ranges[a.범위] = { id: a.범위, mass: a.덩어리, floors: [...a.층], use: a.용도, ...(a.구역 ? { x: a.구역 } : {}) }; break;
    case '정하기': {
      const r = st.ranges[a.대상]; if (!r) throw new Error(`정하기: ${a.대상} 없음`);
      if (a.칸 === '용도') r.use = a.값; break;
    }
    case '범위 쪼개기': { // 층 k 로(층 구간을 아래·가운데·위로) 또는 x 로(한 층 안에서 왼쪽·오른쪽으로)
      const r = st.ranges[a.범위]; delete st.ranges[a.범위];
      const parts = [];
      if (a.층 !== undefined) {
        const [lo, hi] = r.floors, k = a.층;
        if (lo < k) parts.push({ side: '아래', floors: [lo, k - 1] });
        parts.push({ side: '가운데', floors: [k, k] });
        if (k < hi) parts.push({ side: '위', floors: [k + 1, hi] });
      } else {
        const [x0, x1] = r.x || [rectOfMass(st, r.mass)[0], rectOfMass(st, r.mass)[2]];
        parts.push({ side: '왼쪽', floors: [...r.floors], x: [x0, a.x] }, { side: '오른쪽', floors: [...r.floors], x: [a.x, x1] });
      }
      res.쪼갬 = { from: r.id, to: parts.map((p) => { const id = newId(st, r.id); st.ranges[id] = { id, mass: r.mass, floors: p.floors, use: r.use, ...(p.x ? { x: p.x } : r.x ? { x: r.x } : {}) }; return { id, side: p.side }; }) };
      break;
    }
    case '범위 합치기': {
      const rs = a.범위.map((id) => st.ranges[id]); rs.forEach((r) => delete st.ranges[r.id]);
      const id = newId(st, 'P'); const fl = [Math.min(...rs.map((r) => r.floors[0])), Math.max(...rs.map((r) => r.floors[1]))];
      const xs = rs.every((r) => r.x) ? [Math.min(...rs.map((r) => r.x[0])), Math.max(...rs.map((r) => r.x[1]))] : null;
      const full = xs && xs[0] <= rectOfMass(st, rs[0].mass)[0] && xs[1] >= rectOfMass(st, rs[0].mass)[2];
      st.ranges[id] = { id, mass: rs[0].mass, floors: fl, use: rs[0].use, ...(xs && !full ? { x: xs } : {}) };
      res.합침 = { from: rs.map((r) => r.id), to: id }; break;
    }
    case '범위 늘리기': case '범위 줄이기': st.ranges[a.범위].floors = [...a.층]; break;
    case '층 더하기': { // 층 k 자리(기본: 맨 위)에 층을 끼운다. 바로 아래층을 덮던 범위가 따라 늘어난다(결과 칸에 적음)
      const m = st.masses[a.덩어리]; const k = a.자리 ?? m.floors.length + 1; const below = m.floors[k - 2];
      const add = Array.from({ length: a.수 }, () => ({ h: a.층고, rect: [...below.rect] }));
      m.floors.splice(k - 1, 0, ...add);
      let z = 0; m.floors.forEach((f, i) => { f.n = i + 1; f.z = z; z += f.h; });
      const grown = [];
      for (const r of Object.values(st.ranges).filter((r) => r.mass === m.id)) {
        if (r.floors[0] >= k) r.floors = [r.floors[0] + a.수, r.floors[1] + a.수];
        else if (r.floors[1] >= k - 1) { r.floors = [r.floors[0], r.floors[1] + a.수]; grown.push(r.id); }
      }
      Object.values(st.cores).filter((c) => c.mass === m.id && c.floors[1] >= k - 1).forEach((c) => { c.floors = [c.floors[0], c.floors[1] + a.수]; });
      res.새층 = add.map((f) => f.n); res.늘린범위 = grown; break;
    }
    case '층 덜기': { // 층 k 를 빼고 위층을 내린다. 그 층만 덮던 범위는 지워진다(결과 칸)
      const m = st.masses[a.덩어리]; const k = a.층;
      m.floors = m.floors.filter((f) => f.n !== k).map((f, i) => ({ ...f, n: i + 1 }));
      let z = 0; m.floors.forEach((f) => { f.z = z; z += f.h; });
      res.지운범위 = []; res.줄인범위 = [];
      for (const r of Object.values(st.ranges).filter((r) => r.mass === m.id)) {
        const [lo, hi] = r.floors;
        if (lo === k && hi === k) { delete st.ranges[r.id]; res.지운범위.push(r.id); continue; }
        r.floors = [lo > k ? lo - 1 : lo, hi >= k ? hi - 1 : hi];
        if (lo <= k && hi >= k) res.줄인범위.push(r.id);
      }
      Object.values(st.cores).filter((c) => c.mass === m.id).forEach((c) => { c.floors = [c.floors[0], c.floors[1] - 1]; });
      break;
    }
    case '변 옮기기': { // 층 구간의 한 변을 d 만큼 옮긴다(+ 밖, - 안). #98 '물러나기'
      const m = st.masses[a.덩어리]; const idx = { 서: 0, 남: 1, 동: 2, 북: 3 }[a.변]; const sgn = idx >= 2 ? 1 : -1;
      m.floors.filter((f) => f.n >= a.층[0] && f.n <= a.층[1]).forEach((f) => { f.rect[idx] = r2(f.rect[idx] + sgn * a.d); });
      break;
    }
    case '덩어리 쪼개기': { // 선 x 로 두 덩어리. 범위는 양쪽에 복사(#82 물림: 쪼개기 = 복사), 맞닿은 면에 이음
      const m = st.masses[a.덩어리]; delete st.masses[m.id];
      const L = newId(st, m.id), R = newId(st, m.id);
      st.masses[L] = { id: L, floors: m.floors.map((f) => ({ ...f, rect: [f.rect[0], f.rect[1], Math.min(a.x, f.rect[2]), f.rect[3]] })) };
      st.masses[R] = { id: R, floors: m.floors.filter((f) => f.rect[2] > a.x).map((f) => ({ ...f, rect: [a.x, f.rect[1], f.rect[2], f.rect[3]] })) };
      const copied = [];
      for (const r of Object.values(st.ranges).filter((r) => r.mass === m.id)) {
        delete st.ranges[r.id];
        for (const [mid, side] of [[L, 'l'], [R, 'r']]) { const id = newId(st, r.id); st.ranges[id] = { ...clone(r), id, mass: mid }; copied.push({ from: r.id, to: id, mass: mid, side }); }
      }
      for (const c of Object.values(st.cores).filter((c) => c.mass === m.id)) c.mass = c.rect[0] >= a.x ? R : L;
      const hiR = st.masses[R].floors.at(-1).n;
      st.joins.push({ masses: [L, R], dir: '옆', at: '벽', floors: [1, hiR] });
      res.쪼갬 = { from: m.id, to: [{ id: L, side: '왼쪽' }, { id: R, side: '오른쪽' }] }; res.복사한범위 = copied; res.이음 = st.joins.at(-1); break;
    }
    case '덩어리 합치기': {
      const ms = a.덩어리.map((id) => st.masses[id]); ms.forEach((m) => delete st.masses[m.id]);
      const id = newId(st, 'M');
      const n = Math.max(...ms.map((m) => m.floors.length));
      const floors = [];
      for (let i = 0; i < n; i++) {
        const fs = ms.map((m) => m.floors[i]).filter(Boolean);
        floors.push({ ...fs[0], rect: [Math.min(...fs.map((f) => f.rect[0])), Math.min(...fs.map((f) => f.rect[1])), Math.max(...fs.map((f) => f.rect[2])), Math.max(...fs.map((f) => f.rect[3]))] });
      }
      st.masses[id] = { id, floors };
      // 범위: 같은 원래 범위에서 복사된 짝은 합집합(#82 물림: 합치기 = 합집합), 새 ID
      const byOrigin = {};
      for (const r of Object.values(st.ranges).filter((r) => a.덩어리.includes(r.mass))) { const o = r.id.replace(/[a-z]+$/, ''); (byOrigin[o] ||= []).push(r); delete st.ranges[r.id]; }
      res.합친범위 = [];
      for (const [o, rs] of Object.entries(byOrigin)) { const nid = newId(st, o); st.ranges[nid] = { id: nid, mass: id, floors: [...rs[0].floors], use: rs[0].use }; res.합친범위.push({ from: rs.map((r) => r.id), to: nid }); }
      for (const c of Object.values(st.cores).filter((c) => a.덩어리.includes(c.mass))) c.mass = id;
      st.joins = st.joins.filter((j) => !j.masses.every((x) => a.덩어리.includes(x)));
      res.합침 = { from: a.덩어리, to: id }; break;
    }
    case '비우기': st.voids.push({ mass: a.덩어리, floors: [...a.층], rect: a.윤곽 }); break;
    default: throw new Error(`모르는 동사 ${line.동사}`);
  }
  if (Object.keys(res).length) st.results.push({ n: line.n, ...res });
}
function rectOfMass(st, mid) { return st.masses[mid].floors[0].rect; }

export function replay(log) {
  const st = empty();
  for (const line of log) apply(st, line);
  st.alerts = alerts(st);
  return st;
}

// 기록 끝에 붙이기(D-128). 줄 번호는 이어서 매긴다.
export const append = (log, lines) => [...log, ...lines.map((l, i) => ({ n: log.length + i + 1, 주체: '사람', ...l }))];

// ---------- 읽기: 층마다 용도, 면적, KPI ----------
const rectArea = (r) => (r[2] - r[0]) * (r[3] - r[1]);
const clipX = (r, x) => (x ? [Math.max(r[0], x[0]), r[1], Math.min(r[2], x[1]), r[3]] : r);
const overlapArea = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
// 층 칸(덩어리, 층, x 구간)마다 그 칸을 덮는 범위 목록. 둘 이상이면 '흐림'
export function cells(st) {
  const out = [];
  for (const m of Object.values(st.masses)) for (const f of m.floors) {
    const rs = Object.values(st.ranges).filter((r) => r.mass === m.id && f.n >= r.floors[0] && f.n <= r.floors[1]);
    // x 로 나뉜 범위가 있으면 구간을 나눈다
    const cuts = [...new Set([f.rect[0], f.rect[2], ...rs.flatMap((r) => (r.x ? r.x : []))])].filter((x) => x >= f.rect[0] && x <= f.rect[2]).sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const x = [cuts[i], cuts[i + 1]]; const mid = (x[0] + x[1]) / 2;
      const here = rs.filter((r) => !r.x || (mid > r.x[0] && mid < r.x[1]));
      const rect = clipX(f.rect, x);
      const core = Object.values(st.cores).filter((c) => c.mass === m.id && f.n >= c.floors[0] && f.n <= c.floors[1]).reduce((s, c) => s + overlapArea(rect, c.rect), 0);
      const vd = st.voids.filter((v) => v.mass === m.id && f.n > v.floors[0] && f.n <= v.floors[1]).reduce((s, v) => s + overlapArea(rect, v.rect), 0);
      out.push({ mass: m.id, n: f.n, z: f.z, h: f.h, rect, ranges: here.map((r) => r.id), uses: [...new Set(here.map((r) => r.use))], net: r2(rectArea(rect) - core - vd) });
    }
  }
  return out;
}
export function areaKpi(st) {
  const C = cells(st);
  const out = {};
  for (const u of USES) {
    const need = Object.values(st.req.nodes).filter((n) => n.use === u).reduce((s, n) => [s[0] + n.area[0], s[1] + n.area[1]], [0, 0]);
    const blurred = C.some((c) => c.uses.length > 1 && c.uses.includes(u));
    const have = r2(C.filter((c) => c.uses.length === 1 && c.uses[0] === u).reduce((s, c) => s + c.net, 0));
    const v = blurred ? '미정' : have < need[0] ? '모자람' : have > need[1] ? '넘침' : '맞음';
    out[u] = { need, have, v };
  }
  return out;
}
// 알림: 면적(KPI 판정), 요구 노드의 자리, 시선 금지 변을 가로지르는 빈 곳, 이음 없는 여러 덩어리
export function alerts(st) {
  const A = [];
  const K = areaKpi(st);
  for (const [u, k] of Object.entries(K)) if (k.v !== '맞음') A.push({ kind: '면적', what: k.v === '미정' ? `${u} 면적 미정(흐린 층)` : `${u} 면적 ${k.v} (${k.have} / ${k.need.join('~')})` });
  // 1층에 바깥과 통행 필수인 노드는 그 용도가 1층에 있어야 한다
  const C = cells(st);
  const g = C.filter((c) => c.n === 1);
  for (const e of st.req.edges.filter((e) => e.kind === '통행' && e.str === '필수' && e.a === '외부')) {
    const u = st.req.nodes[e.b].use;
    if (!g.some((c) => c.uses.includes(u))) A.push({ kind: '자리', what: `${e.b}: 바깥과 통행 필수인데 1층에 ${u} 범위가 없다` });
  }
  for (const v of st.voids) {
    const uses = [...new Set(C.filter((c) => c.mass === v.mass && c.n >= v.floors[0] && c.n <= v.floors[1] && overlapArea(c.rect, v.rect) > 0).flatMap((c) => c.uses))];
    for (const e of st.req.edges.filter((e) => e.kind === '시선' && e.str === '금지')) {
      const ua = st.req.nodes[e.a].use, ub = st.req.nodes[e.b].use;
      if (uses.includes(ua) && uses.includes(ub)) A.push({ kind: '시선', what: `빈 곳(${v.floors.join('~')}층)이 ${e.a}·${e.b} 사이 시선 금지를 어긴다` });
    }
  }
  if (Object.keys(st.masses).length > 1 && !st.joins.length) A.push({ kind: '이음', what: '덩어리가 여럿인데 이음이 없다' });
  return A;
}

// ---------- 엔진이 하는 일: 면적에서 쌓기 제안 ----------
// 규칙(시험): 바깥과 통행 필수 노드가 많은 용도부터 아래에, 층 수 = 최소 면적 ÷ 층 순면적 올림, 남는 층은 가장 큰 용도에.
export function proposeStack(st, mid) {
  const m = st.masses[mid];
  const net = r2(rectArea(m.floors[0].rect) - Object.values(st.cores).filter((c) => c.mass === mid).reduce((s, c) => s + rectArea(c.rect), 0));
  const need = Object.fromEntries(USES.map((u) => [u, Object.values(st.req.nodes).filter((n) => n.use === u).reduce((s, n) => s + n.area[0], 0)]));
  const ground = (u) => st.req.edges.filter((e) => e.a === '외부' && st.req.nodes[e.b].use === u).length;
  const order = [...USES].filter((u) => need[u] > 0).sort((a, b) => ground(b) - ground(a) || need[a] - need[b]);
  const count = Object.fromEntries(order.map((u) => [u, Math.ceil(need[u] / net)]));
  const big = order.reduce((a, b) => (need[a] >= need[b] ? a : b));
  count[big] += m.floors.length - Object.values(count).reduce((s, c) => s + c, 0);
  let k = 1; const lines = [];
  order.forEach((u, i) => { lines.push({ 동사: '기능 범위 놓기', 인자: { 범위: `P${i + 1}`, 덩어리: mid, 층: [k, k + count[u] - 1], 용도: u } }); k += count[u]; });
  return { net, need, order, lines };
}

// ---------- 그림 비교: 같은 그림인가, 같은 이름인가 ----------
export function picture(st) { // 층 칸마다 (덩어리 윤곽, 용도) — ID 를 뺀 것
  const C = cells(st).map((c) => `${c.n}:${c.rect.map(r2).join(',')}:${c.uses.join('+')}:${c.net}`).sort();
  return JSON.stringify({ C, voids: st.voids.map((v) => `${v.floors}:${v.rect}`), alerts: st.alerts.map((a) => a.what).sort() });
}
export function names(st) { return JSON.stringify({ masses: Object.keys(st.masses).sort(), ranges: Object.keys(st.ranges).sort() }); }

// ---------- 무지개떡 편집 일곱(책임자 12-22 목록) ----------
// gesture = 다이어그램에서 사람이 하는 일, lines = 기록 끝에 붙는 줄(줄임말은 펼친 꼴), inverse = 다이어그램에서 반대로 하는 일.
// inverse 가 null 이면 반대 조작에 맞는 동사가 없다.
export const EDITS = [
  { id: 'E1', name: '층 용도 바꾸기', gesture: '3층 띠를 눌러 공공으로 칠한다', short: '칠하기(3층, 공공)',
    lines: [{ 동사: '범위 쪼개기', 인자: { 범위: 'P3', 층: 3 } }, { 동사: '정하기', 인자: { 대상: 'P3a', 칸: '용도', 값: '공공' } }],
    inverse: [{ 동사: '정하기', 인자: { 대상: 'P3a', 칸: '용도', 값: '주거' } }], invGesture: '3층을 다시 주거로 칠한다' },
  { id: 'E2', name: '층 더하기', gesture: '맨 위에 층 하나를 끌어 올린다', short: '층 더하기(위, 1)',
    lines: [{ 동사: '층 더하기', 인자: { 덩어리: 'M1', 수: 1, 층고: 2.9 } }],
    inverse: [{ 동사: '층 덜기', 인자: { 덩어리: 'M1', 층: 9 } }], invGesture: '9층을 눌러 덜어 낸다' },
  { id: 'E3', name: '층 덜기', gesture: '2층(공공)을 눌러 덜어 낸다', short: '층 덜기(2층)',
    lines: [{ 동사: '층 덜기', 인자: { 덩어리: 'M1', 층: 2 } }],
    inverse: [{ 동사: '층 더하기', 인자: { 덩어리: 'M1', 자리: 2, 수: 1, 층고: 4.2 } }], invGesture: '2층 자리에 층을 다시 끼운다' },
  { id: 'E4', name: '위쪽 줄이기', gesture: '7~8층의 서쪽 끝을 4 m 안으로 민다', short: '물러나기(7~8층, 서, 4 m)',
    lines: [{ 동사: '변 옮기기', 인자: { 덩어리: 'M1', 층: [7, 8], 변: '서', d: -4 } }],
    inverse: [{ 동사: '변 옮기기', 인자: { 덩어리: 'M1', 층: [7, 8], 변: '서', d: 4 } }], invGesture: '같은 끝을 4 m 밖으로 민다' },
  { id: 'E5', name: '매스 쪼개기·다시 합치기', gesture: 'x = 12 m 에 칼선을 긋는다', short: '덩어리 쪼개기(x 12)',
    lines: [{ 동사: '덩어리 쪼개기', 인자: { 덩어리: 'M1', x: 12 } }],
    inverse: [{ 동사: '덩어리 합치기', 인자: { 덩어리: ['M1a', 'M1b'] } }], invGesture: '두 덩어리를 골라 합친다' },
  { id: 'E6', name: '한 층 안에서 나누기', gesture: '1층 띠의 x = 16 m 에 선을 긋고 오른쪽을 공공으로 칠한다', short: '범위 쪼개기(1층, x 16) + 칠하기',
    lines: [{ 동사: '범위 쪼개기', 인자: { 범위: 'P1', x: 16 } }, { 동사: '정하기', 인자: { 대상: 'P1b', 칸: '용도', 값: '공공' } }],
    inverse: [{ 동사: '정하기', 인자: { 대상: 'P1b', 칸: '용도', 값: '상업' } }, { 동사: '범위 합치기', 인자: { 범위: ['P1a', 'P1b'] } }], invGesture: '오른쪽을 상업으로 칠하고 선을 지운다' },
  { id: 'E7', name: '여러 층을 뚫는 빈 곳', gesture: '2~3층에 걸쳐 상자를 그려 비운다', short: '비우기(2~3층)',
    lines: [{ 동사: '비우기', 인자: { 덩어리: 'M1', 층: [2, 3], 윤곽: [4, 4, 10, 12] } }],
    inverse: null, invGesture: '빈 곳을 다시 채운다' },
  { id: 'E8', name: '경계 흐리기', gesture: '1층과 2층 사이 경계선을 2층 위로 끌어 상업을 2층까지 겹친다', short: '범위 늘리기(P1, 1~2층)',
    lines: [{ 동사: '범위 늘리기', 인자: { 범위: 'P1', 층: [1, 2] } }],
    inverse: [{ 동사: '범위 줄이기', 인자: { 범위: 'P1', 층: [1, 1] } }], invGesture: '경계선을 1층 위로 되돌린다' },
];

// 편집 하나를 걸고, 되돌리기(끝 줄 빼기)와 반대 조작(새 줄)을 각각 해 본다.
export function runEdit(log, e) {
  const S0 = replay(log);
  const L1 = append(log, e.lines);
  const S1 = replay(L1);
  const undo = replay(L1.slice(0, log.length));
  const undoSame = picture(undo) === picture(S0) && names(undo) === names(S0);
  let inv = null;
  if (e.inverse) {
    const L2 = append(L1, e.inverse); const S2 = replay(L2);
    inv = { lines: L2.slice(L1.length), pic: picture(S2) === picture(S0), name: names(S2) === names(S0), S2 };
  }
  const prefixKept = JSON.stringify(L1.slice(0, log.length)) === JSON.stringify(log);
  return { e, S0, S1, added: L1.slice(log.length), results: S1.results.filter((r) => r.n > log.length), undoSame, prefixKept, inv };
}
export function verdict(r) {
  if (!r.inv) return '반대 조작 없음';
  if (r.inv.pic && r.inv.name) return '되돌아옴';
  if (r.inv.pic) return '그림만 되돌아옴';
  return '되돌아오지 않음';
}
