#!/usr/bin/env node
// #113 동시 편집 시험: 두 사람이 같은 기록(#105 편집 장면 13줄)을 받아 동시에 고친 편집을, 다섯 방식으로 한 기록에 합친다.
// 엔진도 서버도 아니다. 이 보고서의 표와 그림을 재현하는 최소 계산이다. 외부 의존성 없음.
// #105 replay.mjs 를 고치지 않고 가져다 쓴다(replay, snap, QLOG, number). 합친 기록은 #105 동사만 쓰므로 그대로 펼친다.
// 방식: 가 중앙 순서(Δ 그대로) / 나 중앙 순서 + 값 덮어쓰기(피그마 꼴) / 다 OT(우선순위 변환) / 라 CRDT(램포트 + 행위자 LWW, 진 값 보관) / 마 잠금.
// 실행: node collab.mjs → 콘솔 요약 (results.json 은 gen.mjs 가 쓴다)
import { replay, snap, number, QLOG, r3 } from '../2026-12-21-action-log-contract/replay.mjs';

const J = (x) => JSON.stringify(x);
const strip = (L) => L.map(({ n, ...a }) => a);
export const BASE = strip(QLOG); // 13줄. 두 사람 모두 13번까지 본 상태에서 편집한다
export const BASE_N = BASE.length;

// ---------- 편집 (사람이 화면에서 한 일) ----------
// 끌기는 #105 처럼 Δ 로 적되, 사람이 본 자리(기준 번호)와 놓은 자리(목표)를 함께 든다. 목표 = 기준 상태의 x + Δ.
const drag = (who, dx) => ({ who, kind: 'drag', 대상: 'W5', 칸: 'W5.x', Δ: dx, line: { 동사: '끌기', 인자: { 벽: 'W5', Δ: [dx, 0] } } });
const rename = (who, v) => ({ who, kind: 'set', 대상: 'S2', 칸: 'S2.name', 값: v, line: { 동사: '정하기', 인자: { 대상: 'S2', 칸: 'name', 값: v } } });
const del = (who) => ({ who, kind: 'delete', 대상: 'W5', 칸: 'W5', line: { 동사: '지우기', 인자: { 대상: 'W5' }, 결과: { 합침: { to: 'S3' } } } });
const moveDoor = (who, d) => ({ who, kind: 'move', 대상: 'O1', 칸: 'O1.s', 숙주: 'W5', line: { 동사: '옮기기', 인자: { 대상: 'O1', Δ: d } } });

export const CASES = {
  K1: { label: '같은 벽 동시 끌기', A: drag('A', -1.0), B: drag('B', 1.5) },
  K2: { label: '다른 칸: 벽 끌기 + 실 이름', A: drag('A', -1.0), B: rename('B', '서재') },
  K3: { label: '벽 지우기 + 그 벽의 문 옮기기', A: del('A'), B: moveDoor('B', 1.5) },
};

// 기준 상태에서의 W5 x 와 편집의 목표값
const xOf = (log) => snap(replay(number(log))).w5x;
const X0 = xOf(BASE);
const target = (e) => (e.kind === 'drag' ? r3(X0 + e.Δ) : null);
const tag = (line, who, extra = {}) => ({ ...line, 누가: who, ...extra });
const touchesSame = (a, b) => a.칸 === b.칸;
// 뜻이 닿는 짝: 지우기 ↔ 그 숙주에 걸린 것
const hostClash = (a, b) => (a.kind === 'delete' && b.숙주 === a.대상) || (b.kind === 'delete' && a.숙주 === b.대상);

// ---------- 방식 ----------
// 모두 (base, [먼저 도착, 나중 도착]) → { log(합친 기록, 줄마다 누가), refused, kept(진 값 보관), local(사람별 손 뗀 순간 화면 x) }
const local = (A, B) => ({ A: A.kind === 'drag' ? target(A) : null, B: B.kind === 'drag' ? target(B) : null });

export const METHODS = {
  가: {
    name: '중앙 순서(Δ 그대로)',
    merge(base, [p, q]) { // 서버가 도착순으로 번호를 매겨 끝에 붙인다. 줄은 받은 그대로
      return { log: [...base, tag(p.line, p.who), tag(q.line, q.who)], refused: [], kept: [] };
    },
  },
  나: {
    name: '중앙 순서 + 값 덮어쓰기',
    merge(base, [p, q]) { // 피그마 꼴: 같은 칸은 서버에 마지막으로 온 값. 끌기는 목표값으로 읽고, 서버가 지금 자리에서 Δ 를 다시 계산해 적는다
      const log = [...base, tag(p.line, p.who)];
      const kept = [];
      if (q.kind === 'drag' && p.kind === 'drag' && touchesSame(p, q)) {
        const now = xOf(log), dx = r3(target(q) - now);
        log.push(tag({ 동사: '끌기', 인자: { 벽: 'W5', Δ: [dx, 0] } }, q.who, { 다시씀: `Δ ${q.Δ} → ${dx}` }));
        kept.push({ who: p.who, 칸: p.칸, 값: target(p), 남는곳: '기록의 앞 줄(덮임)' });
      } else log.push(tag(q.line, q.who));
      return { log, refused: [], kept };
    },
  },
  다: {
    name: 'OT(우선순위 변환)',
    priority: ['A', 'B'], // 앞이 이긴다(사이트 번호 고정)
    // 변환 T(들어온 것, 이미 건 것): 같은 칸 끌기 → 우선이면 목표로 다시 계산, 아니면 없앰. 숙주 지우기 뒤 문 옮기기 → 없앰
    transform(inc, done, logSoFar) {
      if (inc.kind === 'drag' && done.kind === 'drag' && touchesSame(inc, done)) {
        if (this.priority.indexOf(inc.who) < this.priority.indexOf(done.who)) return { line: { 동사: '끌기', 인자: { 벽: 'W5', Δ: [r3(target(inc) - xOf(logSoFar)), 0] } }, note: '우선, 목표로 다시 계산' };
        return { line: null, note: '진 쪽, 없앰' };
      }
      if (hostClash(inc, done) && inc.kind !== 'delete') return { line: null, note: '숙주가 지워짐, 없앰' };
      return { line: inc.line, note: '그대로' };
    },
    site(base, mine, other) { // 한 사이트: 내 것을 먼저 걸고, 남의 것은 변환해 건다
      const log = [...base, tag(mine.line, mine.who)];
      const t = this.transform(other, mine, log);
      const refused = [], kept = [];
      if (t.line) log.push(tag(t.line, other.who, t.note === '그대로' ? {} : { 다시씀: t.note })); else refused.push({ who: other.who, why: t.note });
      if (t.note.startsWith('우선')) kept.push({ who: mine.who, 칸: mine.칸, 값: target(mine), 남는곳: '기록의 앞 줄(덮임)' });
      return { log, refused, kept };
    },
    merge(base, [p, q]) { // 중앙 OT(서버도 한 사이트): 서버 기록 = 먼저 온 것 + 변환한 나중 것. 두 사람 사이트도 따로 계산해 수렴을 본다
      const server = this.site(base, p, q);
      const siteA = p.who === 'A' ? this.site(base, p, q) : this.site(base, q, p);
      const siteB = p.who === 'B' ? this.site(base, p, q) : this.site(base, q, p);
      return { log: server.log, refused: server.refused, kept: server.kept, sites: { A: siteA.log, B: siteB.log } };
    },
  },
  라: {
    name: 'CRDT(램포트 LWW)',
    // 줄마다 도장 (램포트, 행위자). 받은 순서와 상관없이 도장 순으로 늘어놓고, 같은 칸은 큰 도장이 이긴다(오토머지 꼴). 진 값은 충돌로 보관
    merge(base, arrived) {
      const stamp = (e) => [BASE_N + 1, e.who]; // 둘 다 13번까지 보고 한 편집 → 램포트 14
      const sorted = [...arrived].sort((a, b) => stamp(a)[0] - stamp(b)[0] || stamp(a)[1].localeCompare(stamp(b)[1]));
      const log = [...base], kept = [];
      for (let i = 0; i < sorted.length; i++) {
        const e = sorted[i], prev = sorted[i - 1];
        const st = `(${stamp(e)[0]}, ${e.who})`;
        if (prev && e.kind === 'drag' && prev.kind === 'drag' && touchesSame(e, prev)) {
          const dx = r3(target(e) - xOf(log));
          log.push(tag({ 동사: '끌기', 인자: { 벽: 'W5', Δ: [dx, 0] } }, e.who, { 도장: st, 다시씀: `Δ ${e.Δ} → ${dx}` }));
          kept.push({ who: prev.who, 칸: prev.칸, 값: target(prev), 남는곳: '충돌 목록' });
        } else log.push(tag(e.line, e.who, { 도장: st }));
      }
      return { log, refused: [], kept };
    },
  },
  마: {
    name: '잠금',
    // 누르는 순간 서버에 잠금을 청한다. 범위 = 대상 요소 + 그 숙주 + 거기 걸린 개구부. 먼저 온 쪽이 쥐고, 나중 쪽은 거절되어 화면이 되돌아간다
    merge(base, [p, q]) {
      const scope = (e) => new Set([e.대상, ...(e.숙주 ? [e.숙주] : []), ...(e.대상 === 'W5' ? ['O1'] : [])]);
      const sp = scope(p), clash = [...scope(q)].some((x) => sp.has(x));
      const log = [...base, tag(p.line, p.who)];
      const refused = [];
      if (clash) refused.push({ who: q.who, why: `잠김(${p.대상}, ${p.who} 쥠)` }); else log.push(tag(q.line, q.who));
      return { log, refused, kept: [] };
    },
  },
};

// ---------- 시험 ----------
const key = (s) => J({ w5x: s.w5x, spaces: s.spaces.map(({ at, ...x }) => x), openings: s.openings, held: s.held });
export function view(log) {
  const s = snap(replay(number(log)));
  return { w5x: s.w5x, spaces: s.spaces.map((x) => ({ id: x.id, name: x.name, area: x.area, labels: x.labels })), openings: s.openings, held: s.held, alerts: s.alerts };
}
export function run(caseId, methodId, order) {
  const C = CASES[caseId], M = METHODS[methodId];
  const arrived = order === 'AB' ? [C.A, C.B] : [C.B, C.A];
  const r = M.merge(BASE, arrived);
  const v = view(r.log);
  const out = {
    case: caseId, method: methodId, order,
    lines: r.log.length, added: r.log.slice(BASE_N).map(({ n, ...a }) => a),
    result: v, refused: r.refused, kept: r.kept, local: local(C.A, C.B),
  };
  if (caseId === 'K1') { // 누구의 뜻이 남았나
    out.intent = { A: v.w5x === target(C.A), B: v.w5x === target(C.B) };
  }
  if (r.sites) { // OT 수렴: 두 사이트의 기록은 줄이 달라도 펼친 결과가 같아야 한다(TP1)
    const a = view(r.sites.A), b = view(r.sites.B);
    out.sites = { A: r.sites.A.slice(BASE_N).map(({ n, ...x }) => x), B: r.sites.B.slice(BASE_N).map(({ n, ...x }) => x), converge: key(a) === key(b) && key(a) === key(v) };
  }
  return out;
}

export function matrix() {
  const rows = [];
  for (const k of Object.keys(CASES)) for (const m of Object.keys(METHODS)) for (const o of ['AB', 'BA']) rows.push(run(k, m, o));
  return rows;
}

// 펼치기 시간: 편집 장면 13줄 뒤에 끌기를 ±0.1 m 번갈아 붙여 N줄을 만들고, 처음부터 펼치는 데 걸린 시간(ms, 세 번 중 가운데)
export function timing(Ns = [13, 100, 200, 400, 800]) {
  const out = [];
  replay(QLOG); replay(QLOG); // 덥히기
  for (const N of Ns) {
    const log = [...BASE];
    for (let i = BASE_N; i < N; i++) log.push({ 동사: '끌기', 인자: { 벽: 'W5', Δ: [i % 2 ? 0.1 : -0.1, 0] } });
    const L = number(log), ts = [];
    for (let k = 0; k < 3; k++) { const t0 = process.hrtime.bigint(); replay(L); ts.push(Number(process.hrtime.bigint() - t0) / 1e6); }
    ts.sort((a, b) => a - b);
    out.push({ N, ms: Math.round(ts[1] * 10) / 10 });
  }
  return out;
}

export function runAll({ withTiming = true } = {}) {
  const rows = matrix();
  return { base: { lines: BASE_N, w5x: X0, view: view(BASE) }, targets: { A: target(CASES.K1.A), B: target(CASES.K1.B) }, rows, ...(withTiming ? { timing: timing() } : {}) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const R = runAll();
  for (const r of R.rows) console.log(r.case, r.method, r.order, 'x', r.result.w5x, 'held', J(r.result.held), 'ref', J(r.refused.map((x) => x.who)), 'kept', J(r.kept.map((x) => x.값)), r.intent ? J(r.intent) : '', r.sites ? 'conv ' + r.sites.converge : '', J(r.result.spaces.map((s) => `${s.id}:${s.name}:${s.area}`)), J(r.result.openings.map((o) => o.id + '@' + o.s)));
  console.log(J(R.timing));
}
