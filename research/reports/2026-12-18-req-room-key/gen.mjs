#!/usr/bin/env node
// #82 보고서 생성: keys.mjs 를 돌려 results.json 을 쓰고, 표와 도판을 계산 결과에서 만들어 article.json 과 합쳐 data.json 을 쓴다.
// 사용법: node research/reports/2026-12-18-req-room-key/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-18-req-room-key
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
import { runAll, REQ, KEYS, RULES, baseState } from './keys.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = runAll();
const S = Object.fromEntries(R.scenes.map((s) => [s.key, s]));
const r2 = (v) => Math.round(v * 100) / 100;
const pairKey = (a, b) => [a, b].sort().join('|');

// ---------- results.json ----------
const slim = (s) => ({
  key: s.key, title: s.title,
  log: s.st.log,
  spaces: s.st.model.spaces.map((x) => ({ id: x.id, tag: s.st.meta[x.id].tag, name: s.st.meta[x.id].name ?? null, req: s.st.meta[x.id].req, labels: s.st.meta[x.id].labels, parents: s.st.meta[x.id].parents, area: s.F.area[x.id], at: x.at })),
  intent: s.intent,
  keys: Object.fromEntries(Object.entries(s.keys).map(([k, v]) => [k, { map: v.map, nodes: v.status.nodes, broken: v.status.broken, tally: v.judge.tally }])),
  rules: Object.fromEntries(Object.entries(s.rules).map(([k, v]) => [k, { tally: v.tally, edges: v.edges.map(({ a, b, kind, str, verdict, fact }) => ({ a, b, kind, str, verdict, fact })), nodes: v.nodes, comps: v.comps }])),
});
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ id: 'KEYS-2026-12-18-results', issue: 82, note: 'keys.mjs 가 계산한 결과. 장면마다 실 기록(키 후보 칸), 키별 대응·끊긴 변·판정 집계, req 키 대응에 판정 규칙 넷을 돌린 결과.', bindings: R.bindings, scenes: R.scenes.map(slim) }, null, 1) + '\n');

// ---------- 표 ----------
const SC = ['split', 'merge', 'lift', 'chain'];
const SCN = { split: '쪼개기', merge: '합치기', lift: '올리기', chain: '연달아' };
const nE = REQ.edges.length, nN = REQ.nodes.length;
const keyCell = (sc, k) => {
  const st = S[sc].keys[k].status;
  const ok = Object.values(st.nodes).filter((x) => x === '이어짐').length;
  const bad = Object.entries(st.nodes).filter(([, x]) => x !== '이어짐').map(([n, x]) => `${n} ${x}`).join(', ');
  return `${ok}/${nN} · ${st.broken.length}/${nE}${bad ? ` (${bad})` : ''}`;
};
const T1 = {
  caption: `표 1. 키 후보별 판정표(results.json, keys.mjs 계산). 칸은 '이어진 노드/11 · 끊긴 변/17'. 이어진 노드 = 설계 의도와 같은 실을 가리킨 요구 노드, 끝점 노드의 대응이 의도와 달라진 요구 변 수. '일부' = 의도한 실 가운데 일부만, '끊김' = 실이 없음, '어긋남' = 의도 밖의 실까지`,
  head: ['키 후보', ...SC.map((s) => SCN[s])],
  rows: KEYS.map((K) => [K.title, ...SC.map((s) => keyCell(s, K.key))]),
};
const field = (sc, tag, f) => { const s = S[sc]; const id = s.st.model.spaces.find((x) => s.st.meta[x.id].tag === tag).id; const m = s.st.meta[id]; const v = f(m, id); return v; };
const T2rows = [];
const kidRow = (sc, tag, label) => T2rows.push([label, field(sc, tag, (m, id) => `${id} ← ${m.parents.map((p) => `${p.id}(${p.role})`).join(' + ')}`), field(sc, tag, (m) => m.req.join(' + ') || '없음'), field(sc, tag, (m) => m.name ?? '없음'), field(sc, tag, (m) => m.labels.join(' ') || '없음')]);
kidRow('split', '침실1', '쪼개기 → 침실1');
kidRow('split', '드레스룸', '쪼개기 → 드레스룸');
kidRow('merge', '거실·주방', '합치기 → 거실·주방');
kidRow('lift', '침실3', '올리기 → 남은 침실3');
kidRow('lift', '침실2', '올리기 → 남은 침실2');
kidRow('lift', '서재', '올리기 → 서재(위 공간)');
const T2 = { caption: '표 2. 편집이 만든 실의 키 칸(results.json). 부모 역할은 ADR-0036 결정 1(D-054). req 는 이 보고서가 제안하는 물림 규칙, 이름은 #47·#49 스크립트의 현재 동작, 라벨은 ADR-0012 5항(물림 규칙 없음)', head: ['새 실', 'ID ← 부모(역할)', 'req', '이름', '라벨'], rows: T2rows };

const tallyText = (t) => Object.entries(t).filter(([k]) => k !== '맞음').map(([k, v]) => `${k} ${v}`).join(', ') || '없음';
const T3 = {
  caption: `표 3. 1:n·n:1 판정 규칙 비교(req 키 대응, results.json). 칸은 오류·경고 집계(맞음 제외). 편집 전은 넷 모두 같다(${tallyText(S.base.rules.rec.tally)}). 굵은 차이: '모두'는 쪼개기에서 필수 없음이 늘고, '실마다'·'노드 합'은 합치기에서 면적 밖이 늘며, 묶음 안 통행 검사가 없으면 문 없는 쪼개기를 놓친다`,
  head: ['규칙(면적 · 변 · 묶음 안 통행)', '쪼개기', '합치기', '올리기', '쪼개기(문 없음)'],
  rows: RULES.map((r) => [r.title, ...['split', 'merge', 'lift', 'splitNoDoor'].map((s) => tallyText(S[s].rules[r.key].tally))]),
};
const T4 = {
  caption: '표 4. 제안하는 1:n·n:1 판정 규칙(v0). 대응 묶음 = 요구 노드와 실을 대응으로 이은 이분 그래프의 연결 성분',
  head: ['판정', '1:1 (#65 그대로)', '1:n (노드 하나 ↔ 실 여럿)', 'n:1 (노드 여럿 ↔ 실 하나)'],
  rows: [
    ['면적', '실 면적 ∈ [최소, 최대]', '묶음의 실 면적 합 ∈ [노드 최소, 최대]', '실 면적 ∈ [묶음 노드 최소 합, 최대 합]'],
    ['통행·인접 필수 / 선호', '쌍 하나에 관계가 있음', '어느 하나: 두 묶음 사이 실 쌍 가운데 하나라도 관계가 있으면 맞음', '두 노드가 같은 실이면 맞음(같은 실 = 통행)'],
    ['통행·인접 금지', '쌍에 관계가 있으면 오류', '어느 하나: 실 쌍 가운데 하나라도 관계가 있으면 오류', '두 노드가 같은 실이면 오류(금지한 관계가 실 안에서 성립)'],
    ['묶음 안 통행(새 검사)', '해당 없음', '노드의 실들이 서로 통행으로 이어지지 않으면 노드 오류 "묶음 끊김"', '해당 없음'],
    ['요구에 없는 실', '정보(#65)', '노드가 없는 새 실(예: 서재)은 정보', '같음'],
  ],
};

// ---------- 도형 도우미 ----------
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role) => ({ kind: 'polyline', points, role });
const txt = (at, text, o = {}) => ({ kind: 'text', at, text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const dot = (at, role) => ({ kind: 'dot', at, ...(role ? { role } : {}) });
const shiftAll = (shapes, dx, dy) => shapes.map((s) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  return o;
});
const base0 = baseState();
const baseIds = new Set(base0.model.spaces.map((s) => s.id));
const edgeLines = (model) => model.edges.map((e) => ({ kind: e.kind, pts: e.path.map((v) => model.vertices[v]) }));
// 평면: 실 채움, 새 ID 실 = zone, 벽 = beyond, 가상 경계 = axis, 지운 요소 = ghost
function planShapes(sc, { ids = false, ghostFrom = null } = {}) {
  const s = S[sc];
  const out = [];
  for (const r of s.F.rooms) out.push(poly(r.poly, baseIds.has(r.id) ? 'space' : 'zone'));
  if (ghostFrom) {
    const now = new Set(s.st.model.edges.map((e) => e.path.map((v) => s.st.model.vertices[v].join(',')).join('>')));
    for (const e of edgeLines(ghostFrom)) if (!now.has(e.pts.map((p) => p.join(',')).join('>'))) out.push(pl(e.pts, 'ghost'));
  }
  for (const e of edgeLines(s.st.model)) out.push(pl(e.pts, e.kind === 'virtual' ? 'axis' : 'beyond'));
  if (ids) for (const x of s.st.model.spaces) { const m = s.st.meta[x.id]; const nw = !baseIds.has(x.id); out.push(txt(x.at, nw ? `${m.tag} ${x.id}` : m.tag, nw ? { role: 'accent' } : {})); }
  return out;
}
const OUTPT = { 현관: [3.9, 7.3], 침실3: [-0.9, 1.7], 침실2: [4.15, -1.0], 침실1: [14.2, 1.7] };
// 판정 도판: 요구 변을 실 점 사이 선으로. 대응이 끊긴 변 = accent + '끊김', 판정 오류 = beyond + 판정 글자, 맞음 = note
function judgeShapes(sc, keyKey, ruleKey = null, { tags = {}, showBroken = true } = {}) {
  const s = S[sc];
  const K = s.keys[keyKey];
  const J = ruleKey ? s.rules[ruleKey] : K.judge;
  const M = K.map;
  const at = (id) => s.st.model.spaces.find((x) => x.id === id).at;
  const out = planShapes(sc, { ghostFrom: base0.model }).map((x) => (x.role === 'beyond' || x.role === 'axis' ? { ...x, role: 'ghost' } : x));
  const brokenSet = new Set(K.status.broken);
  for (const e of J.edges) {
    const Ga = M[e.a], Gb = M[e.b];
    const pt = (node, G, other) => {
      if (node === OUT) return OUTPT[other];
      if (!G.length) return R.bindings[node].at;
      return at(G[0]);
    };
    // 관계가 성립하는 쌍이 있으면 그 쌍을 그린다
    let pa = pt(e.a, Ga, e.b), pb = pt(e.b, Gb, e.a);
    if (Ga.length && Gb.length && e.a !== OUT && e.b !== OUT) {
      const pass = (x, y) => x === y || s.F.pairs.get(pairKey(x, y))?.[e.kind === '통행' ? 'passable' : 'a'];
      for (const x of Ga) for (const y of Gb) if (pass(x, y)) { pa = at(x); pb = at(y); }
    } else if (e.b === OUT && Ga.length > 1) {
      const outIds = Ga.filter((x) => s.F.pairs.get(pairKey(x, OUT)));
      if (outIds.length) pa = at(outIds[0]);
    }
    const isBroken = showBroken && brokenSet.has(pairKey(e.a, e.b) + `:${e.kind}`);
    const mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
    if (isBroken) out.push(pl([pa, pb], 'accent'));
    else if (e.verdict !== '맞음') { out.push(pl([pa, pb], 'beyond')); out.push(txt(tags[pairKey(e.a, e.b)] || [mid[0], mid[1] + 0.2], e.verdict, { role: 'note' })); }
    else out.push(pl([pa, pb], 'note'));
  }
  // 1:n 묶음: 노드의 실끼리 잇는 선(axis)
  for (const n of REQ.nodes) { const G = M[n.id]; for (let i = 1; i < G.length; i++) out.push(pl([at(G[i - 1]), at(G[i])], 'axis')); }
  // 노드 점과 이름
  const drawn = new Set();
  for (const n of REQ.nodes) {
    const G = M[n.id];
    if (!G.length) { out.push(dot(R.bindings[n.id].at, 'accent')); out.push(txt([R.bindings[n.id].at[0], R.bindings[n.id].at[1] + 0.35], `${n.id}?`, { role: 'accent' })); continue; }
    for (const id of G) if (!drawn.has(id)) { drawn.add(id); out.push(dot(at(id))); out.push(txt([at(id)[0], at(id)[1] + 0.35], s.st.meta[id].tag)); }
  }
  for (const x of s.st.model.spaces) if (!drawn.has(x.id)) { out.push(dot(x.at, 'note')); out.push(txt([x.at[0], x.at[1] + 0.35], s.st.meta[x.id].tag, { role: 'note' })); }
  for (const n of J.nodes) if (n.verdict !== '맞음' && n.verdict !== '실 없음' && n.rooms?.length) { const p = at(n.rooms[0]); out.push(txt([p[0], p[1] - 0.45], n.verdict, { role: 'note' })); }
  return out;
}
const DX = 1.3, DY = 1.8, PW = 15.8, PH = 9.6;
const panel = (title, shapes) => ({ title, width: PW, height: PH, shapes: shiftAll(shapes, DX, DY) });

// F1 예제 A 와 세 편집
const F1 = { id: 'F1', view: 'plan', wide: true, panels: [
  panel('쪼개기', planShapes('split', { ids: true, ghostFrom: base0.model })),
  panel('합치기', planShapes('merge', { ids: true, ghostFrom: base0.model })),
  panel('올리기(서재 덮기)', planShapes('lift', { ids: true, ghostFrom: base0.model })),
] };

// F2 계보와 키 칸의 흐름(도식)
function box(x, y, w, h, title, lines, role = 'mass') {
  const out = [poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role)];
  out.push(txt([x + w / 2, y + h - 1.0], title));
  lines.forEach((l, i) => out.push(txt([x + w / 2, y + h - 2.0 - i * 0.9], l, { role: 'note' })));
  return out;
}
const lineOf = (m) => [`req ${m.req.join('+') || '—'}`, `이름 ${m.name ?? '—'}`, `라벨 ${m.labels.length ? 'req:…' : '—'}`];
function lineageFig(sc, parents, kids) {
  const s = S[sc];
  const out = [];
  const W = 7.2, H = 4.8;
  const px = (i, n) => (n === 1 ? 8.4 : n === 2 ? [3.2, 13.6][i] : [0.4, 8.4, 16.4][i]);
  parents.forEach(([id, m], i) => out.push(...box(px(i, parents.length), 9.2, W, H, `${m.tag} ${id}`, lineOf(m), 'mass')));
  kids.forEach((id, i) => {
    const m = s.st.meta[id];
    const x = px(i, kids.length);
    out.push(...box(x, 0.8, W, H, `${m.tag} ${id}`, lineOf(m), 'zone'));
    for (const p of m.parents) {
      const j = parents.findIndex(([pid]) => pid === p.id);
      if (j < 0) continue;
      const from = [px(j, parents.length) + W / 2, 9.2], to = [x + W / 2, 0.8 + H];
      out.push({ kind: 'arrow', points: [from, to], role: p.role === '주' ? 'accent' : 'note', text: p.role, textAt: [(from[0] + to[0]) / 2 + 0.35, (from[1] + to[1]) / 2] });
    }
  });
  return out;
}
const bm = base0.meta;
const upMeta = { tag: '서재', name: '서재', req: [], labels: [] };
const liftKids = S.lift.st.log[0].kids.map((k) => k.id);
const F2 = { id: 'F2', view: 'diagram', wide: true, panels: [
  { title: '쪼개기 1 → 2', width: 24, height: 14.8, shapes: lineageFig('split', [['S4', bm.S4]], S.split.st.log[0].to) },
  { title: '합치기 2 → 1', width: 24, height: 14.8, shapes: lineageFig('merge', [['S3', bm.S3], ['S8', bm.S8]], S.merge.st.log[0].to) },
  { title: '올리기(덮기) 3 → 3', width: 24, height: 14.8, shapes: lineageFig('lift', [['S1', bm.S1], [S.lift.st.log[0].up, upMeta], ['S2', bm.S2]], liftKids) },
] };

const F3 = { id: 'F3', view: 'plan', wide: true, panels: [
  panel('편집 전', judgeShapes('base', 'req')),
  panel('쪼갠 뒤, 이름 키', judgeShapes('split', 'name', null, { tags: { [pairKey('침실1', OUT)]: [13.4, 2.6] } })),
  panel('쪼갠 뒤, req 키 + 제안 규칙', judgeShapes('split', 'req', 'rec')),
] };
const F4 = { id: 'F4', view: 'plan', wide: true, panels: [
  panel('합친 뒤, 이름 키', judgeShapes('merge', 'name')),
  panel('합친 뒤, req 키 + 제안 규칙', judgeShapes('merge', 'req', 'rec')),
] };
const F5 = { id: 'F5', view: 'plan', wide: true, panels: [
  panel('올린 뒤, 라벨·실 ID 키', judgeShapes('lift', 'label')),
  panel('올린 뒤, req 키(주 부모만 물림)', judgeShapes('lift', 'req', 'rec')),
  panel('req 를 영역 부모까지 물림', judgeShapes('liftAll', 'req', 'rec')),
] };
const F6 = { id: 'F6', view: 'plan', wide: true, panels: [
  panel('쪼갠 뒤 모두 규칙', judgeShapes('split', 'req', 'all-comp', { showBroken: false })),
  panel('합친 뒤 실마다 면적', judgeShapes('merge', 'req', 'any-each', { showBroken: false })),
  panel('문 없는 쪼개기, 제안 규칙', judgeShapes('splitNoDoor', 'req', 'rec', { showBroken: false })),
] };
const figures = [F1, F2, F3, F4, F5, F6];

// ---------- data.json ----------
const article = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
for (const f of figures) f.caption = article.captions[f.id];
const TABLES = { T1, T2, T3, T4 };
const data = { ...article, captions: undefined, figures };
delete data.captions;
for (const sec of data.sections) sec.body = sec.body.map((b) => (b && b.tableRef ? { table: TABLES[b.tableRef] } : b));
for (const f of data.figures) if (!f.caption) throw new Error(`캡션 없음: ${f.id}`);
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('T1'); for (const r of T1.rows) console.log(' ', r.join(' | '));
console.log('T3'); for (const r of T3.rows) console.log(' ', r.join(' | '));
