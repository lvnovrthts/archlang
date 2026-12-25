// #124 형식 넷의 겹침 표 합치기 v0. 네 보고서의 forms.mjs(FORMS·TOGETHER·BLOCKED)와 data.json(주장 등급)을 읽어
// 한 칸 꼴(짝, 판정, 까닭, 범위, 풀이, 출처 보고서·주장 ID, 원래 등급)로 합친다. 손으로 옮겨 적지 않는다.
// 이 파일에 손으로 적은 것은 셋뿐이다: ADR-0056 결정 2(조건부 둘), 동의어 묶음(우리 해석, 추정), 범위 말 대응(우리 해석, 추정).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as PLAN from '../2026-12-20-plan-forms/forms.mjs';
import * as ELEV from '../2026-12-21-elevation-forms/forms.mjs';
import * as MASS from '../2026-12-21-mass-forms/forms.mjs';
import * as SECT from '../2026-12-21-section-forms/forms.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const json = (d, f) => JSON.parse(readFileSync(join(HERE, '..', d, f), 'utf8'));

// 갈래: 원래 행의 칸 순서가 보고서마다 다르다(단면은 함께에 범위가 없고 막음에 까닭 종류가 없다).
export const BRANCHES = [
  { key: '평면', issue: 99, dir: '2026-12-20-plan-forms', M: PLAN, tog: ([a, b, how, scope, c]) => ({ a, b, how, scope, c }), blk: ([a, b, kind, why, split, c]) => ({ a, b, kind, why, split, c }) },
  { key: '단면', issue: 101, dir: '2026-12-21-section-forms', M: SECT, tog: ([a, b, how, c]) => ({ a, b, how, scope: '', c }), blk: ([a, b, why, split, c]) => ({ a, b, kind: '', why, split, c }) },
  { key: '입면', issue: 97, dir: '2026-12-21-elevation-forms', M: ELEV, tog: ([a, b, how, scope, c]) => ({ a, b, how, scope, c }), blk: ([a, b, kind, why, split, c]) => ({ a, b, kind, why, split, c }) },
  { key: '매스', issue: 98, dir: '2026-12-21-mass-forms', M: MASS, tog: ([a, b, how, scope, c]) => ({ a, b, how, scope, c }), blk: ([a, b, kind, why, split, c]) => ({ a, b, kind, why, split, c }) },
];
for (const B of BRANCHES) { const d = json(B.dir, 'data.json'); B.report = d.id; B.grades = Object.fromEntries(d.claims.map((x) => [x.id, x.grade])); }

const RANK = { 원문확인: 3, '2차자료': 2, 추정: 1 };
const ids = (c) => String(c || '').split(/[,\s]+/).filter(Boolean);
// 원래 등급: 근거로 단 주장 가운데 가장 약한 등급(주장이 둘 이상이면 판정은 가장 약한 근거만큼만 굳다)
const weakest = (B, c) => ids(c).map((i) => B.grades[i]).filter(Boolean).sort((x, y) => RANK[x] - RANK[y])[0] || '추정';
export const node = (br, f) => `${br}:${f}`;
export const pairKey = (x, y) => [x, y].sort().join(' | ');

// ADR-0056 결정 2: 섬기는 칸 모으기 + 중심·아트리움은 "함께, 조건: 섬기는 칸이 가장자리"
export const ADR56 = [['섬기는 칸 모으기', '중심'], ['섬기는 칸 모으기', '아트리움']];

// ---------- 1. 갈래 안의 짝 ----------
export const NODES = BRANCHES.flatMap((B) => B.M.FORMS.map((f) => ({ br: B.key, f, id: node(B.key, f) })));
export const rows = [];
for (const B of BRANCHES) {
  const F = B.M.FORMS;
  const tog = new Map(B.M.TOGETHER.map((r) => B.tog(r)).map((r) => [pairKey(r.a, r.b), r]));
  const blk = new Map(B.M.BLOCKED.map((r) => B.blk(r)).map((r) => [pairKey(r.a, r.b), r]));
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
    const k = pairKey(F[i], F[j]);
    const base = { pair: [node(B.key, F[i]), node(B.key, F[j])], branch: B.key, cross: false, report: B.report, issue: B.issue };
    if (tog.has(k)) { const r = tog.get(k); rows.push({ ...base, verdict: '함께', why: r.how, scope: r.scope, split: '', kind: '', claims: ids(r.c), grade: weakest(B, r.c), was: '함께' }); continue; }
    if (blk.has(k)) {
      const r = blk.get(k);
      const cond = ADR56.some(([x, y]) => pairKey(x, y) === k);
      rows.push({ ...base, verdict: cond ? '조건부' : '막음', why: r.why, scope: '', split: r.split, kind: r.kind, claims: ids(r.c), grade: weakest(B, r.c), was: '막음', ...(cond ? { cond: '섬기는 칸이 가장자리', by: 'ADR-0056 결정 2 (#103)' } : {}) });
      continue;
    }
    rows.push({ ...base, verdict: '빈', why: '', scope: '', split: '', kind: '', claims: [], grade: '', was: '빈' });
  }
}

// ---------- 2. 갈래 사이의 짝: 어느 보고서도 판정하지 않았다 ----------
for (let p = 0; p < BRANCHES.length; p++) for (let q = p + 1; q < BRANCHES.length; q++) {
  for (const a of BRANCHES[p].M.FORMS) for (const b of BRANCHES[q].M.FORMS) {
    rows.push({ pair: [node(BRANCHES[p].key, a), node(BRANCHES[q].key, b)], branch: `${BRANCHES[p].key}×${BRANCHES[q].key}`, cross: true, report: '', issue: null, verdict: '빈', why: '', scope: '', split: '', kind: '', claims: [], grade: '', was: '빈' });
  }
}
export const byPair = new Map(rows.map((r) => [pairKey(...r.pair), r]));
export const verdictOf = (x, y) => byPair.get(pairKey(x, y))?.verdict ?? null;

// ---------- 3. 이름: 같은 이름 다른 뜻, 다른 이름 같은 것 ----------
// 같은 글자의 형식 이름이 두 갈래 이상에 있는가(계산)
export const homonyms = (() => {
  const m = new Map();
  for (const n of NODES) m.set(n.f, [...(m.get(n.f) || []), n.br]);
  return [...m].filter(([, b]) => b.length > 1).map(([f, b]) => ({ f, branches: b }));
})();
// 형식 이름이 다른 갈래의 축 값 이름과 같은가(계산): 입면 축 값에 단면 형식 이름이 있는지 본다
export const axisHomonyms = NODES.filter((n) => n.br !== '입면' && !ELEV.FORMS.includes(n.f) && JSON.stringify(ELEV.AXES).includes(`"${n.f}"`)).map((n) => ({ f: n.f, br: n.br, other: '입면 축 값' }));

// 다른 이름 같은 것: 우리 해석(추정). 근거는 원래 보고서의 뜻풀이 문장과 ADR.
export const ALIASES = [
  { id: 'A1', name: '필로티 묶음', members: ['단면:필로티', '매스:들어올리기', '입면:들어 올림'], level: '같은 것', basis: '#98 의 들어올리기 뜻풀이가 "(필로티)"라 적고, ADR-0046 D-126 이 #89 들어 올림을 필로티 부분을 잰 값, 입면의 땅과 만남을 같은 값을 정면에서 읽은 것이라 했다' },
  { id: 'A2', name: '물러남 묶음', members: ['단면:물러남', '매스:물러나기'], level: '같은 것', basis: '#101 "위로 갈수록 여러 번 줄어드는 단면"과 #98 "위로 갈수록 몇 층씩 벽을 뒤로 물린다". #98 은 층 사이 변화 축을 "단면의 매스 쪽 절반"이라 적었다' },
  { id: 'A3', name: '내밈 묶음', members: ['단면:내밈', '매스:내밀기'], level: '같은 것', basis: '#101 "위로 갈수록 바닥이 밖으로 커지는 단면"과 #98 "위층을 아래층보다 밖으로 내민다"' },
  { id: 'A4', name: '보이드 묶음', members: ['단면:보이드', '평면:아트리움'], level: '일부 겹침', basis: '#101 이 쌓기 + 보이드를 "쌓은 층을 같은 자리에서 뚫는다(아트리움)"라 적었고, #99 아트리움은 여러 층 실과 슬래브 뚫기다. 보이드는 아트리움보다 넓다(천창 없는 빈 칸도 든다)' },
];
const groupOf = new Map(ALIASES.flatMap((g) => g.members.map((m) => [m, g])));

// 동의어 묶음 둘 사이의 짝을 갈래마다 비교한다: 같음 / 한쪽만 / 어긋남
export const aliasCompare = [];
for (let i = 0; i < ALIASES.length; i++) for (let j = i + 1; j < ALIASES.length; j++) {
  const G = ALIASES[i], H = ALIASES[j];
  const per = [];
  for (const B of BRANCHES) {
    const x = G.members.find((m) => m.startsWith(B.key + ':')), y = H.members.find((m) => m.startsWith(B.key + ':'));
    if (x && y) { const r = byPair.get(pairKey(x, y)); per.push({ br: B.key, pair: [x, y], verdict: r.verdict, why: r.why || r.split, claims: r.claims, grade: r.grade }); }
  }
  if (per.length < 2) continue;
  const vs = new Set(per.map((p) => p.verdict));
  const judged = per.filter((p) => p.verdict !== '빈');
  const state = vs.size === 1 ? (judged.length ? '같음' : '둘 다 빈') : (judged.length < per.length && new Set(judged.map((p) => p.verdict)).size === 1 ? '한쪽만' : '어긋남');
  aliasCompare.push({ groups: [G.id, H.id], names: [G.name, H.name], per, state });
}

// 동의어로 옮겨 채울 수 있는 갈래 사이 칸(추정 후보): x(P) × y(Q) 에서 x 의 동의어 x'(Q) 가 있고 (x', y) 가 Q 안에서 판정됐으면 그 판정을 옮긴다
export const aliasFill = [];
for (const r of rows.filter((r) => r.cross)) {
  const [x, y] = r.pair;
  const tries = [];
  for (const [u, v] of [[x, y], [y, x]]) {
    const g = groupOf.get(u); if (!g) continue;
    const vBr = v.split(':')[0];
    const u2 = g.members.find((m) => m.startsWith(vBr + ':'));
    if (!u2) continue;
    if (u2 === v) { tries.push({ via: u2, verdict: '같은 것', from: g.id }); continue; }
    const t = byPair.get(pairKey(u2, v));
    if (t && t.verdict !== '빈') tries.push({ via: `${u2} + ${v}`, verdict: t.verdict, from: g.id, claims: t.claims, report: t.report });
  }
  if (tries.length) aliasFill.push({ pair: r.pair, tries });
}

// ---------- 4. 막는 짝의 풀이: 범위로 떼나, 자리를 옮기나 ----------
// ADR-0056 의 논리: 막음 = "같은 범위에서는 막고 범위로 떼면 선다". 풀이가 범위가 아니라 자리 옮기기면 조건부 함께 후보다.
export const splitKind = (s) => (/^자리|가장자리로|안으로 물린다|앞으로 뗀다|한 베이 안으로|한 층 띄운다/.test(s) ? '자리' : /켜로/.test(s) ? '다른 형식으로' : '범위');
export const blocked = rows.filter((r) => r.was === '막음').map((r) => ({ ...r, splitKind: splitKind(r.split) }));

// ---------- 5. 범위 말: ADR-0042(건물·동·날개·층·구역) + ADR-0043(면·층 띠)에 대어 본다 ----------
export const VOCAB = [
  [/^한 층$|^맨 아래층$/, '층'], [/^여러 층$/, '층 범위'], [/^날개|^날개마다$/, '날개'], [/^본동 \+ 날개$/, '동 + 날개'], [/^본동$/, '동'],
  [/^한 면$|^앞면$/, '면'], [/^이웃한 두 면$/, '면 둘'], [/^몸통 띠$|^1층 \+ 위층$/, '층 띠'],
  [/^한 동$/, '동'], [/^대지, 동$|^대지$/, '대지'], [/^단지$/, '단지'], [/^기단 위$/, '부분(기단)'],
];
const ADR_SCOPES = ['건물', '동', '날개', '층', '구역', '면', '층 띠', '동 + 날개', '면 둘'];
export const scopes = (() => {
  const out = {};
  for (const r of rows.filter((r) => !r.cross && r.verdict === '함께')) {
    const s = r.scope || '(비어 있음)';
    const m = VOCAB.find(([re]) => re.test(s));
    const to = r.scope ? (m ? m[1] : '?') : '(비어 있음)';
    const k = `${r.branch}|${s}`;
    out[k] = out[k] || { branch: r.branch, scope: s, to, inAdr: ADR_SCOPES.includes(to), n: 0 };
    out[k].n++;
  }
  return Object.values(out);
})();

// ---------- 6. 셈 ----------
export function tally() {
  const keyOf = (r) => (r.cross ? r.branch : r.branch);
  const t = {};
  for (const r of rows) { const k = keyOf(r); t[k] = t[k] || { branch: k, cross: r.cross, pairs: 0, 함께: 0, 조건부: 0, 막음: 0, 빈: 0 }; t[k].pairs++; t[k][r.verdict]++; }
  return Object.values(t);
}
