#!/usr/bin/env node
// #81 액션 문장 꼴 v0 의 시험 계산. 엔진이 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 무엇을 하나
//   1. 칸(3.6 m 격자 한 칸)의 합집합으로 실을 적는 작은 평면 모델을 둔다(벽 = 서로 다른 실·바깥 사이의 칸 변).
//   2. 액션 문장 { 조건구(양화 + 대상 + 술어), 작용구(동사 순서), 결과구(술어) } 를 데이터(JSON)로 적고,
//      술어는 기술자(바깥면·면적·빛면) 비교, 라벨, 논리곱·합·부정으로만 만든다(D-058).
//   3. 같은 문장을 평가 방식(스냅숏 / 고정점), 대상 순서(ID 오름 / 내림), 평가 시점(한 번 / 계속-제약 / 계속-반응)
//      을 바꿔 돌리고, 같은 기록을 두 번 다시 펼쳐 결과가 같은지(결정성) 본다.
//   4. 문장 데이터에서 한국어 문장을 만든다(DSL → 자연어 방향만).
// 실행: node sentence.mjs → results.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const B = 3.6;
const DIRS = { 북: [0, 1], 동: [1, 0], 남: [0, -1], 서: [-1, 0] };
const k = (c) => `${c[0]},${c[1]}`;
const num = (id) => Number(String(id).replace(/\D/g, ''));
const clone = (x) => JSON.parse(JSON.stringify(x));

// ---------- 모델 ----------
// 격자 nx × ny. 실 번호는 왼쪽 위에서 오른쪽으로, 위에서 아래로(S1 = 왼쪽 위).
export function grid(nx, ny, label = null) {
  const rooms = [];
  let n = 1;
  for (let j = ny - 1; j >= 0; j--) for (let i = 0; i < nx; i++) rooms.push({ id: `S${n++}`, cells: [[i, j]], labels: label ? [label] : [], parents: [] });
  return { nx, ny, rooms, windows: [], next: n, log: [], alerts: [] };
}
const owner = (st) => { const m = new Map(); for (const r of st.rooms) for (const c of r.cells) m.set(k(c), r.id); return m; };
export const room = (st, id) => st.rooms.find((r) => r.id === id);
const cellsOf = (st, x) => (Array.isArray(x) ? x.flatMap((id) => room(st, id)?.cells ?? []) : room(st, x)?.cells ?? []);

// ---------- 기술자 (계산값, 저장하지 않음: D-067 과 같은 처리) ----------
export function outerDirs(st, cells) {
  const own = owner(st), set = new Set(cells.map(k)), out = new Set();
  for (const c of cells) for (const [d, v] of Object.entries(DIRS)) { const nb = [c[0] + v[0], c[1] + v[1]]; if (!set.has(k(nb)) && !own.has(k(nb))) out.add(d); }
  return [...out];
}
export function litDirs(st, id) {
  const own = owner(st), out = new Set();
  for (const w of st.windows) if (w.room === id) { const v = DIRS[w.dir], nb = [w.cell[0] + v[0], w.cell[1] + v[1]]; if (!own.has(k(nb))) out.add(w.dir); }
  return [...out];
}
export const area = (cells) => Math.round(cells.length * B * B * 100) / 100;
export function neighbors(st, id) {
  const own = owner(st), me = new Set(cellsOf(st, id).map(k)), out = new Set();
  for (const c of cellsOf(st, id)) for (const v of Object.values(DIRS)) { const o = own.get(k([c[0] + v[0], c[1] + v[1]])); if (o && o !== id && !me.has(k([c[0] + v[0], c[1] + v[1]]))) out.add(o); }
  return [...out];
}
function northNeighbor(st, id) { // 북쪽 이웃: 모든 칸 바로 위가 한 실일 때 그 실
  const own = owner(st), ids = new Set(cellsOf(st, id).map((c) => own.get(k([c[0], c[1] + 1]))));
  return ids.size === 1 ? [...ids][0] ?? null : null;
}
const mirrorCells = (st, cells) => cells.map(([i, j]) => [st.nx - 1 - i, j]);
const sameCells = (a, b) => a.length === b.length && a.map(k).sort().join(';') === b.map(k).sort().join(';');
export function mirrorOf(st, id) { const m = mirrorCells(st, cellsOf(st, id)); return st.rooms.find((r) => sameCells(r.cells, m))?.id ?? null; }
// 반사 불변: 모든 실의 거울상이 같은 라벨을 가진 실로 있다
export function reflectionInvariant(st) {
  return st.rooms.every((r) => { const m = mirrorOf(st, r.id); return m && [...room(st, m).labels].sort().join() === [...r.labels].sort().join(); });
}

// ---------- 술어 (기술자 + 비교 + 논리 연산, D-058) ----------
const DESC = {
  바깥면: (st, x) => outerDirs(st, cellsOf(st, x)).length,
  면적: (st, x) => area(cellsOf(st, x)),
  빛면: (st, x) => litDirs(st, x).length,
};
const CMP = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '=': (a, b) => a === b, '>=': (a, b) => a >= b, '>': (a, b) => a > b };
const val = (env, x) => (Array.isArray(x) ? x.map((y) => env[y] ?? y) : env[x] ?? x);
export function holds(st, p, env) {
  if (!p) return true;
  switch (p.op) {
    case 'and': return p.args.every((q) => holds(st, q, env));
    case 'or': return p.args.some((q) => holds(st, q, env));
    case 'not': return !holds(st, p.arg, env);
    case 'label': return !!room(st, val(env, p.x))?.labels.includes(p.v);
    case 'mirror-differs': { const id = val(env, p.x), m = mirrorOf(st, id); return !!m && m !== id; }
    case 'reflection': return reflectionInvariant(st);
    default: return CMP[p.op](DESC[p.f](st, val(env, p.x)), p.v);
  }
}

// ---------- 작용 (동사) ----------
function merge(st, a, b) {
  const A = room(st, a), Bm = room(st, b), id = `S${st.next++}`;
  const labels = [...new Set([...A.labels, ...Bm.labels])];
  st.rooms = st.rooms.filter((r) => r.id !== a && r.id !== b);
  st.rooms.push({ id, cells: [...A.cells, ...Bm.cells], labels, parents: [a, b] });
  for (const w of st.windows) if (w.room === a || w.room === b) w.room = id;
  return id;
}
function punch(st, id) { // 바깥 변마다 창(칸 변 하나에 하나)
  const own = owner(st);
  for (const c of room(st, id).cells) for (const [d, v] of Object.entries(DIRS)) {
    if (own.has(k([c[0] + v[0], c[1] + v[1]]))) continue;
    if (!st.windows.some((w) => w.room === id && k(w.cell) === k(c) && w.dir === d)) st.windows.push({ room: id, cell: c, dir: d });
  }
}
export function addRoom(st, cells, label = null) {
  const own = owner(st);
  if (cells.some((c) => own.has(k(c)))) throw new Error('덧붙이기: 칸이 이미 실이다');
  const id = `S${st.next++}`;
  st.rooms.push({ id, cells, labels: label ? [label] : [], parents: [] });
  return id;
}
const sortIds = (ids, order) => [...ids].sort((a, b) => (order === 'desc' ? num(b) - num(a) : num(a) - num(b)));

// 작용구의 두 번째 대상 고르기(국소 탐색, ADR-0003 결정 4). 같은 순서 규약을 쓴다.
function pick(st, env, sel, order) {
  let cand = sel.in === '북쪽 이웃' ? [northNeighbor(st, env[sel.from])].filter(Boolean) : neighbors(st, env[sel.from]);
  cand = sortIds(cand, order);
  if (sel.min) cand = [...cand].sort((a, b) => DESC[sel.min](st, a) - DESC[sel.min](st, b)); // 안정 정렬 → 같으면 ID 순서
  return cand.find((t) => holds(st, sel.where, { ...env, [sel.var]: t })) ?? null;
}
// 작용구 한 번: 동사를 순서대로. 바뀐 대상 이름을 env 에 묶는다.
function act(st, sent, env, order) {
  for (const s of sent.do) {
    if (s.verb === '합치기') {
      const a = env[s.a] ?? s.a;
      const b = typeof s.b === 'object' ? pick(st, env, s.b, order) : env[s.b] ?? s.b;
      if (!b || !room(st, a) || !room(st, b)) return { ok: false, why: `${s.verb}: 짝 없음` };
      if (typeof s.b === 'object') env[s.b.var] = b;
      env.__cells = { ...(env.__cells || {}), [a]: cellsOf(st, a), [b]: cellsOf(st, b) }; // 거울 짝을 찾으려고 합치기 전 칸을 남긴다
      env[s.as] = merge(st, a, b);
    } else if (s.verb === '거울 합치기') {
      const mir = (id) => { const m = mirrorCells(st, env.__cells[id]); return st.rooms.find((r) => sameCells(r.cells, m))?.id ?? null; };
      const ma = mir(env[s.a]), mb = mir(env[s.b]);
      if (!ma || !mb) return { ok: false, why: '거울 짝 없음' };
      env[s.as] = merge(st, ma, mb);
    } else if (s.verb === '뚫기') punch(st, env[s.x]);
    else if (s.verb === '라벨') { for (const x of s.x) { const r = room(st, env[x]); r.labels = [...r.labels.filter((l) => l !== s.from), s.v]; } }
    else throw new Error(`모르는 동사 ${s.verb}`);
  }
  return { ok: true };
}

// ---------- 문장 걸기 ----------
// mode: snapshot = 대상 목록은 첫 작용 전에 한 번, 차례가 오면 대상이 남아 있고 조건이 아직 참인지만 본다
//       fixpoint = 작용마다 목록을 다시 모은다(반복 부사 "~이 없어질 때까지"), 예산 budget
// order: asc(ID 오름) | desc(ID 내림)
export function apply(st, sent, { mode = 'snapshot', order = 'asc', budget = 50, replay = false } = {}) {
  const w = sent.when, entry = { sentence: sent.id, mode, order, matched: [], acted: [], skipped: [], status: null, made: [] };
  const domain = () => sortIds(st.rooms.map((r) => r.id), order).filter((id) => holds(st, w.pred, { [w.var]: id }));
  const one = (id) => {
    const env = { [w.var]: id }, before = clone(st);
    const r = act(st, sent, env, order);
    if (!r.ok) { Object.assign(st, before); entry.skipped.push(`${id}: ${r.why}`); return false; }
    entry.acted.push(id); if (env[sent.made]) entry.made.push(env[sent.made]); return true;
  };
  if (!w || w.quant === 'none') { one(null); entry.status = '적용'; }
  else if (w.quant === 'name') {
    const ok = room(st, w.name) && holds(st, w.pred, { [w.var]: w.name });
    entry.matched = ok ? [w.name] : [];
    if (ok) { one(w.name); entry.status = '적용'; }
    else { entry.status = replay ? '보류' : '거부'; st.alerts.push(`${sent.id}: 지목한 ${w.name} 의 조건구가 거짓 → ${entry.status}`); }
  } else if (mode === 'snapshot') {
    entry.matched = domain();
    for (const id of entry.matched) {
      if (!room(st, id) || !holds(st, w.pred, { [w.var]: id })) { entry.skipped.push(`${id}: 차례에 조건 거짓 또는 사라짐`); continue; }
      one(id);
    }
    entry.status = entry.matched.length ? '적용' : '건너뜀';
    if (!entry.matched.length) st.alerts.push(`${sent.id}: 조건구에 맞는 대상 0 → 건너뜀`);
  } else {
    let n = 0, tried = new Set();
    for (;;) {
      const cand = domain().filter((id) => !tried.has(id));
      if (!cand.length) break;
      if (n++ >= budget) { st.alerts.push(`${sent.id}: 예산 ${budget} 소진`); break; }
      entry.matched.push(cand[0]);
      if (!one(cand[0])) tried.add(cand[0]); // 짝이 없어 못 건 대상은 다시 고르지 않는다(무한 반복 방지)
    }
    entry.status = entry.matched.length ? '적용' : '건너뜀';
  }
  // 결과구: 작용이 만든 대상마다 검사, 거짓이면 알림(결과는 남긴다)
  if (sent.result) for (const m of entry.made) if (room(st, m) && !holds(st, sent.result, { [sent.made]: m })) st.alerts.push(`${sent.id}: 결과구 거짓 (${m})`);
  st.log.push(entry);
  return entry;
}

// 결과 불변식 다시 검사(계속): 기록에 남은 결과구를 지금 상태에서 본다
export function recheck(st, sentences) {
  const bad = [];
  for (const e of st.log) {
    const s = sentences[e.sentence];
    if (!s?.result) continue;
    for (const m of e.made) if (room(st, m) && !holds(st, s.result, { [s.made]: m })) bad.push({ sentence: s.id, target: m });
  }
  return bad;
}

// 편집 하나를 평가 시점 정책에 따라 건다
// once: 편집을 하고 결과 불변식만 다시 본다(거짓 → 알림)
// constraint: 편집 뒤 결과 불변식이 거짓이면 편집을 거부한다(직전 상태 유지)
// reactive: 편집 뒤 조건구가 다시 참이 된 대상에 같은 문장을 자동으로 다시 건다(ECA 꼴)
export function edit(st0, editFn, policy, sentences, reactSentence) {
  const st = clone(st0);
  editFn(st);
  const bad = recheck(st, sentences);
  if (policy === 'once') { for (const b of bad) st.alerts.push(`결과구 거짓: ${b.sentence} (${b.target}) → 알림`); return { st, status: '편집 적용', bad }; }
  if (policy === 'constraint') return bad.length ? { st: clone(st0), status: '편집 거부(오류)', bad } : { st, status: '편집 적용', bad };
  const before = st.log.length;
  const e = apply(st, reactSentence, { mode: 'fixpoint' });
  e.auto = true;
  return { st, status: '편집 적용 + 자동 다시 걸기', bad, auto: st.log.slice(before).flatMap((x) => x.acted) };
}

// 기록 다시 펼치기: 첫 줄(격자)부터 순서대로. 결정성 시험용
export function replay(record, sentences) {
  let st = null;
  for (const r of record) {
    if (r.grid) st = grid(...r.grid, r.label);
    else if (r.add) addRoom(st, r.add.cells, r.add.label);
    else apply(st, sentences[r.sentence], { ...r.opts, replay: true });
  }
  return st;
}
export const fingerprint = (st) => JSON.stringify(st.rooms.map((r) => [r.id, r.cells.map(k).sort(), [...r.labels].sort(), r.parents]).sort((a, b) => num(a[0]) - num(b[0]))) + JSON.stringify(st.windows.map((w) => [w.room, k(w.cell), w.dir]).sort());

// ---------- 문장 (DSL 원본의 시험용 꼴. 표면 문법 제안이 아니다) ----------
export const SENTENCES = {
  P159: {
    id: 'P159', name: '두 면 채광(패턴 159)',
    when: { quant: 'each', var: 'S', domain: '실', pred: { op: '<', f: '바깥면', x: 'S', v: 2 } },
    do: [
      { verb: '합치기', a: 'S', b: { var: 'T', in: '이웃', from: 'S', where: { op: '>=', f: '바깥면', x: ['S', 'T'], v: 2 } }, as: 'U' },
      { verb: '뚫기', what: '창', on: '바깥 변마다', x: 'U' },
    ],
    made: 'U',
    result: { op: '>=', f: '빛면', x: 'U', v: 2 },
    doKo: '합쳤을 때 바깥 면이 둘 이상이 되는 이웃 T 와 S 를 합쳐 U 로 하고, U 의 바깥 변마다 창을 낸다',
  },
  M30: {
    id: 'M30', name: '작은 실 합치기',
    when: { quant: 'each', var: 'S', domain: '실', pred: { op: '<', f: '면적', x: 'S', v: 30 } },
    do: [{ verb: '합치기', a: 'S', b: { var: 'T', in: '이웃', from: 'S', min: '면적' }, as: 'U' }],
    made: 'U',
    doKo: 'S 를 가장 작은 이웃 T 와 합친다',
  },
  PAL: {
    id: 'PAL', name: '팔라디오 방 배치(대칭 보존)',
    when: { quant: 'each', var: 'S', domain: '실', pred: { op: 'and', args: [{ op: 'label', x: 'S', v: 'B' }, { op: 'mirror-differs', x: 'S' }] } },
    do: [
      { verb: '합치기', a: 'S', b: { var: 'T', in: '북쪽 이웃', from: 'S', where: { op: 'and', args: [{ op: 'label', x: 'T', v: 'B' }, { op: 'mirror-differs', x: 'T' }] } }, as: 'U' },
      { verb: '거울 합치기', a: 'S', b: 'T', as: 'U2' },
      { verb: '라벨', x: ['U', 'U2'], from: 'B', v: 'C' },
    ],
    made: 'U',
    result: { op: 'reflection' },
    doKo: 'S 를 라벨 B 인 북쪽 이웃 T 와 합치고, 축 건너편의 대칭 짝 S*·T* 도 합친 뒤 두 실의 라벨 B 를 C 로 바꾼다',
  },
  PAL1: { // 한쪽만 합치는 잘못된 판: 결과구가 거짓이 되는 것을 보이려는 대조군
    id: 'PAL1', name: '팔라디오 한쪽만(대조)',
    when: { quant: 'each', var: 'S', domain: '실', pred: { op: 'and', args: [{ op: 'label', x: 'S', v: 'B' }, { op: 'mirror-differs', x: 'S' }] } },
    do: [
      { verb: '합치기', a: 'S', b: { var: 'T', in: '북쪽 이웃', from: 'S', where: { op: 'and', args: [{ op: 'label', x: 'T', v: 'B' }, { op: 'mirror-differs', x: 'T' }] } }, as: 'U' },
      { verb: '라벨', x: ['U'], from: 'B', v: 'C' },
    ],
    made: 'U',
    result: { op: 'reflection' },
    doKo: 'S 를 라벨 B 인 북쪽 이웃 T 와 합치고 라벨 B 를 C 로 바꾼다',
  },
  NAMED: {
    id: 'NAMED', name: '이름 지목',
    when: { quant: 'name', var: 'S', name: 'S2', domain: '실', pred: { op: '<', f: '바깥면', x: 'S', v: 2 } },
    do: [{ verb: '라벨', x: ['S'], v: '천창' }],
    doKo: 'S2 에 라벨 "천창" 을 붙인다',
  },
};

// ---------- DSL → 자연어 (조건구·결과구) ----------
const F_KO = { 바깥면: '바깥 면 수', 면적: '면적', 빛면: '빛 드는 면 수' };
// 꼴: rel(관형, "~인 실"), conn(잇기, "~이고"), cond(조건, "~일 때"), decl(서술, "~이다")
const OP_KO = {
  '<': ['보다 작은', '보다 작고', '보다 작을', '보다 작다'], '<=': [' 이하인', ' 이하이고', ' 이하일', ' 이하이다'],
  '=': ['인', '이고', '일', '이다'], '>=': [' 이상인', ' 이상이고', ' 이상일', ' 이상이다'], '>': ['보다 큰', '보다 크고', '보다 클', '보다 크다'],
};
const FORM = { rel: 0, conn: 1, cond: 2, decl: 3 };
const batchim = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };
const ig = (w) => `${w}${batchim(w) ? '이' : '가'}`;
const xKo = (x) => (Array.isArray(x) ? `${x.join('·')} 를 합친 실의` : `${x} 의`);
export function predKo(p, form = 'rel', self = null) {
  const f = FORM[form];
  switch (p.op) {
    case 'and': return [...p.args.slice(0, -1).map((q) => predKo(q, 'conn', self)), predKo(p.args.at(-1), form, self)].join(' ');
    case 'or': return p.args.map((q) => predKo(q, form, self)).join(' 또는 ');
    case 'not': return `${predKo(p.arg, 'rel', self)} 것이 아닌`;
    case 'label': return ['라벨 ' + p.v + ' 가 붙은', '라벨 ' + p.v + ' 가 붙어 있고', '라벨 ' + p.v + ' 가 붙어 있을', '라벨 ' + p.v + ' 가 붙어 있다'][f];
    case 'mirror-differs': return ['축 건너편에 대칭 짝이 있는', '축 건너편에 대칭 짝이 있고', '축 건너편에 대칭 짝이 있을', '축 건너편에 대칭 짝이 있다'][f];
    case 'reflection': return ['평면이 축에 반사 대칭인', '평면이 축에 반사 대칭이고', '평면이 축에 반사 대칭일', '평면이 축에 반사 대칭이다'][f];
    default: return `${p.x === self ? '' : xKo(p.x) + ' '}${ig(F_KO[p.f])} ${p.v}${OP_KO[p.op][f]}`;
  }
}
const subst = (p, a, b) => JSON.parse(JSON.stringify(p).replaceAll(`"${a}"`, `"${b}"`));
export function whenKo(w) {
  if (!w || w.quant === 'none') return '';
  if (w.quant === 'name') return `${w.domain} ${predKo(subst(w.pred, w.var, w.name), 'cond')} 때`;
  return `${predKo(w.pred, 'rel', w.var)} ${w.domain} ${w.var} 마다`;
}
export const sentenceKo = (s) => [whenKo(s.when), s.doKo + (s.result ? `. 그러면 ${predKo(s.result, 'decl')}` : '')].filter(Boolean).join(', ') + '.';

// ---------- 시험 묶음 ----------
export function runAll() {
  const out = {};
  // 1. 패턴 159, 대상 순서 둘
  for (const order of ['asc', 'desc']) {
    const st = grid(3, 3);
    const before = clone(st);
    const matched = st.rooms.filter((r) => holds(st, SENTENCES.P159.when.pred, { S: r.id })).map((r) => r.id);
    const e = apply(st, SENTENCES.P159, { order });
    out[`p159_${order}`] = { before, matched, entry: e, after: clone(st), lit: Object.fromEntries(st.rooms.map((r) => [r.id, litDirs(st, r.id)])), outer: Object.fromEntries(st.rooms.map((r) => [r.id, outerDirs(st, r.cells)])) };
  }
  // 합치기만 한 중간 상태(그림용)
  { const st = grid(3, 3); apply(st, { ...SENTENCES.P159, id: 'P159a', do: SENTENCES.P159.do.slice(0, 1), result: null }); out.p159_mergeOnly = clone(st); }
  // 2. 스냅숏 / 고정점
  for (const mode of ['snapshot', 'fixpoint']) {
    const st = grid(3, 3); const e = apply(st, SENTENCES.M30, { mode });
    out[`m30_${mode}`] = { entry: e, after: clone(st), areas: Object.fromEntries(st.rooms.map((r) => [r.id, area(r.cells)])) };
  }
  // 3. 평가 시점: 159(asc) 뒤에 북쪽 덧붙이기
  {
    const st = grid(3, 3); apply(st, SENTENCES.P159, { order: 'asc' });
    const u = out.p159_asc.entry.made.find((m) => room(st, m)?.cells.some((c) => c[1] === 2 && c[0] === 0));
    const addCells = [[0, 3], [1, 3]];
    const fn = (s) => addRoom(s, addCells, '덧붙임');
    out.timing = { base: clone(st), target: u, addCells };
    for (const pol of ['once', 'constraint', 'reactive']) {
      const r = edit(st, fn, pol, SENTENCES, SENTENCES.P159);
      out.timing[pol] = { status: r.status, bad: r.bad, auto: r.auto ?? [], after: clone(r.st), lit: Object.fromEntries(r.st.rooms.map((x) => [x.id, litDirs(r.st, x.id)])), alerts: r.st.alerts };
    }
  }
  // 4. 팔라디오 대칭
  for (const id of ['PAL', 'PAL1']) {
    const st = grid(3, 3, 'B'); const e = apply(st, SENTENCES[id]);
    out[`pal_${id}`] = { entry: e, after: clone(st), invariant: reflectionInvariant(st), alerts: st.alerts };
  }
  out.pal_before = grid(3, 3, 'B');
  // 5. 결정성: 같은 기록을 두 번 다시 펼친다. 대상 순서·평가 방식을 바꾸면 결과가 달라지는지도 본다
  const rec = [{ grid: [3, 3] }, { sentence: 'P159', opts: { order: 'asc' } }, { add: { cells: [[0, 3], [1, 3]], label: '덧붙임' } }];
  const f1 = fingerprint(replay(rec, SENTENCES)), f2 = fingerprint(replay(rec, SENTENCES));
  const fDesc = fingerprint(replay([rec[0], { sentence: 'P159', opts: { order: 'desc' } }, rec[2]], SENTENCES));
  const fSnap = fingerprint(replay([{ grid: [3, 3] }, { sentence: 'M30', opts: { mode: 'snapshot' } }], SENTENCES));
  const fFix = fingerprint(replay([{ grid: [3, 3] }, { sentence: 'M30', opts: { mode: 'fixpoint' } }], SENTENCES));
  out.determinism = { sameRecordTwice: f1 === f2, ascVsDesc: f1 === fDesc, snapshotVsFixpoint: fSnap === fFix };
  // 6. 이름 지목: 처음 거는 순간(3×3, S2 바깥면 1 → 참) / 앞 기록을 고쳐 다시 펼침(3×1, S2 바깥면 2 → 거짓)
  { const st = grid(3, 3); const e = apply(st, SENTENCES.NAMED); out.named_first = { status: e.status }; }
  { const st = grid(3, 1); const e = apply(st, SENTENCES.NAMED); out.named_first_false = { status: e.status }; }
  { const st = replay([{ grid: [3, 1] }, { sentence: 'NAMED', opts: {} }], SENTENCES); out.named_replay = { status: st.log.at(-1).status, alerts: st.alerts }; }
  // 7. 자연어
  out.ko = Object.fromEntries(Object.values(SENTENCES).map((s) => [s.id, sentenceKo(s)]));
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const DIR = dirname(fileURLToPath(import.meta.url));
  const R = runAll();
  writeFileSync(join(DIR, 'results.json'), JSON.stringify(R, null, 1) + '\n');
  const s = (x) => x.after.rooms.map((r) => `${r.id}{${r.cells.map(k).join(' ')}}${r.labels.length ? '[' + r.labels + ']' : ''}`).join(' ');
  console.log('159 asc matched', R.p159_asc.matched, '→', s(R.p159_asc), R.p159_asc.lit);
  console.log('159 desc →', s(R.p159_desc), R.p159_desc.lit);
  console.log('M30 snap →', s(R.m30_snapshot), R.m30_snapshot.areas);
  console.log('M30 fix →', s(R.m30_fixpoint), R.m30_fixpoint.areas);
  for (const p of ['once', 'constraint', 'reactive']) console.log('timing', p, R.timing[p].status, JSON.stringify(R.timing[p].bad), R.timing[p].auto, s(R.timing[p]), R.timing[p].alerts);
  console.log('PAL', s(R.pal_PAL), R.pal_PAL.invariant, '| PAL1', s(R.pal_PAL1), R.pal_PAL1.invariant, R.pal_PAL1.alerts);
  console.log('det', R.determinism, R.named_first, R.named_first_false, R.named_replay);
  console.log(R.ko);
}
