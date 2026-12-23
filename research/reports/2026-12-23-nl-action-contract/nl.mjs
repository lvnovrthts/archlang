#!/usr/bin/env node
// #110 자연어 ↔ 액션 기록 번역 계약 v0 의 시험 계산. 언어 모델을 부르지 않는다. 엔진도 아니다.
// 무엇을 하나
//   1. 시험 문장 29개(쉬운 것 11, 모호한 것 10, 범위 밖 8)를 손으로 옮긴 기대 출력(TESTS)을 둔다.
//      출력은 셋 중 하나: 줄(묶음) / 되물음(후보 줄이 있을 수 있음) / 거절. "기본값 + 알림" 은 줄의 한 꼴이다.
//   2. 줄 → 자연어 읽어 주기(read)는 동사마다 정해진 꼴이다. 그 꼴을 다시 줄로 읽어 들이는 파서(parse)를 함께 둔다.
//      왕복 판정 = 줄 → read → parse → 줄' 이 같은가(결과 칸 out 은 엔진이 채우므로 비교에서 뺀다).
//   3. 검사 세 단: (1) 문법(JSON 스키마 부분집합, SCHEMA) → (2) 이름(지금 기록에 있나) → (3) 펼쳐 보기(#105 replay 로 보류·오류가 없나).
//   4. 기본값을 인자에 적을 때와 비워 둘 때, 설정 줄을 고친 뒤 결과가 갈리는지 본다(defaultsTest).
// 줄 표기는 #105 시험 동사 표기(동사 + 인자)에 #94 기록 칸 이름(by 건 주체, when 조건구, out 결과 칸)을 붙인 시험 표기다. 스키마 제안이 아니다.
// 바탕 기록은 #105 편집 장면 13줄(QLOG): 10 × 6 m 한 실을 축 2 의 칸막이 W5 로 거실 S1 · 침실 S2 로 나누고 문 D1·D2 를 냈다.
// 실행: node nl.mjs → results.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QLOG, replay, number, toModel } from '../2026-12-21-action-log-contract/replay.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const J = (x) => JSON.stringify(x);
const clone = (x) => JSON.parse(J(x));
const base = () => QLOG.map(({ n, ...a }) => clone(a));

// ---------- 줄 만들기(시험 표기) ----------
const L = (동사, 인자, extra = {}) => ({ by: '사람', 동사, 인자, ...extra });
const ax = (x, dx, y, dy) => ({ x: { ref: x, ...(dx ? { d: dx } : {}) }, y: { ref: y, ...(dy ? { d: dy } : {}) } });

// ---------- 1. 동사 어휘와 문법(JSON 스키마 부분집합) ----------
// 지원 키워드: type, enum, required, properties, additionalProperties:false, items, minItems, maxItems, pattern.
const ID = { type: 'string', pattern: '^[A-Za-z][A-Za-z0-9]*$' };
const VID = { type: 'string', pattern: '^[A-Za-z0-9]+$' }; // 꼭짓점 이름(1A, 3B, V1)
const NUM = { type: 'number' };
const XY = { type: 'array', items: NUM, minItems: 2, maxItems: 2 };
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
export const SCHEMA = {
  설정: obj({ tol: NUM, thickness: NUM, level: { type: 'string' } }),
  '격자 놓기': obj({ x: { type: 'object' }, y: { type: 'object' } }),
  '벽 그리기': obj({ 벽: ID, 점: { type: 'array', minItems: 2, maxItems: 2 }, 두께: NUM }, ['벽', '점']),
  뚫기: obj({ 개구부: ID, 숙주: ID, from: VID, s: NUM, 폭: NUM, 채움: obj({ id: ID, kind: { type: 'string', enum: ['door', 'window'] } }, ['id', 'kind']) }, ['개구부', '숙주', 'from', 's', '채움']),
  '실 놓기': obj({ 실: ID, at: XY, 이름: { type: 'string' }, level: { type: 'string' } }, ['실', 'at']),
  정하기: obj({ 대상: ID, 칸: { type: 'string', enum: ['name', 'use', 'width', 'thickness', 'level', 'req'] }, 값: { type: ['string', 'number'] } }, ['대상', '칸', '값']),
  '기둥 놓기': obj({ 기둥: ID, at: XY, half: NUM }, ['기둥', 'at']),
  '라벨 걸기': obj({ 라벨: { type: 'string' } }, ['라벨']),
  끌기: obj({ 벽: ID, Δ: XY }, ['벽', 'Δ']),
  옮기기: obj({ 대상: { type: 'string', pattern: '^([A-Z0-9]|O[0-9]+)$' }, Δ: NUM }, ['대상', 'Δ']),
  지우기: obj({ 대상: ID }, ['대상']),
};
// 사람이 말하지 않아도 되는 인자와 그 기본값이 사는 곳(D-130 설정 / 동사 정의). 값은 시험값(추정).
export const DEFAULTS = { '벽 그리기': { 두께: '설정 기본 두께(0.2 m)' }, 뚫기: { 폭: '동사 정의 기본 폭(0.9 m)' }, '기둥 놓기': { half: '동사 정의 기본 단면(0.4 m 각)' } };
const DEFAULT_VALUE = { 뚫기: { 폭: 0.9 }, '기둥 놓기': { half: 0.2 } }; // 펼칠 때 엔진이 채우는 값(벽 두께는 replay 가 설정에서 읽는다)
const LINE = obj({ by: { type: 'string', enum: ['사람', '탐색', '펼침'] }, 동사: { type: 'string', enum: Object.keys(SCHEMA) }, 인자: { type: 'object' }, when: { type: 'object' }, scope: { type: 'string' }, out: { type: 'object' } }, ['by', '동사', '인자']);

function typeOf(v) { return Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v; }
export function validate(v, s, path = '$') {
  const errs = [];
  const types = [].concat(s.type ?? []);
  if (types.length && !types.includes(typeOf(v))) return [`${path}: ${types.join('|')} 이어야 함`];
  if (s.enum && !s.enum.includes(v)) errs.push(`${path}: ${s.enum.join('|')} 중 하나여야 함`);
  if (s.pattern && typeof v === 'string' && !new RegExp(s.pattern).test(v)) errs.push(`${path}: 꼴 ${s.pattern} 아님`);
  if (typeOf(v) === 'array') {
    if (s.minItems != null && v.length < s.minItems) errs.push(`${path}: 항목 ${s.minItems} 개 이상`);
    if (s.maxItems != null && v.length > s.maxItems) errs.push(`${path}: 항목 ${s.maxItems} 개 이하`);
    if (s.items) v.forEach((x, i) => errs.push(...validate(x, s.items, `${path}[${i}]`)));
  }
  if (typeOf(v) === 'object' && s.properties) {
    for (const k of s.required ?? []) if (!(k in v)) errs.push(`${path}.${k}: 빠짐`);
    for (const [k, x] of Object.entries(v)) {
      if (!(k in s.properties)) { if (s.additionalProperties === false) errs.push(`${path}.${k}: 모르는 칸`); continue; }
      errs.push(...validate(x, s.properties[k], `${path}.${k}`));
    }
  }
  return errs;
}
export function checkGrammar(line) {
  const e = validate(line, LINE);
  if (e.length) return e;
  if (line.동사 === '라벨 걸기' && !(line.when?.마다 === '실' && typeof line.when?.면적이상 === 'number')) e.push('$.when: 라벨 걸기는 조건구(마다 실, 면적이상)가 있어야 함');
  return e.concat(validate(line.인자, SCHEMA[line.동사], '$.인자'));
}

// ---------- 2. 이름 검사: 지목한 이름이 지금 기록에 있나, 새로 만드는 이름은 없던 것인가 ----------
function names(st) {
  return {
    axes: new Set(Object.keys(st.axes)), vertices: new Set(Object.keys(st.vdefs)),
    walls: new Set(st.edges.map((e) => e.id)), openings: new Set(st.openings.map((o) => o.id)), fills: new Set(st.openings.map((o) => o.fill?.id).filter(Boolean)),
    spaces: new Set(st.spaces.map((s) => s.id)), columns: new Set(st.columns.map((c) => c.id)),
  };
}
export function checkNames(line, st) {
  const N = names(st), g = line.인자, errs = [];
  const must = (set, id, what) => { if (!set.has(id)) errs.push(`${what} ${id} 없음`); };
  const fresh = (set, id, what) => { if (set.has(id)) errs.push(`${what} ${id} 이미 있음`); };
  const any = (id) => [N.walls, N.openings, N.spaces, N.columns].some((s) => s.has(id));
  switch (line.동사) {
    case '벽 그리기': fresh(N.walls, g.벽, '벽'); for (const [k, sp] of g.점) { if (sp === null) must(N.vertices, k, '점'); else fresh(N.vertices, k, '점'); for (const c of [sp?.x, sp?.y]) if (c?.ref) must(N.axes, c.ref, '축'); } break;
    case '뚫기': fresh(N.openings, g.개구부, '개구부'); fresh(N.fills, g.채움.id, '채움'); must(N.walls, g.숙주, '벽'); must(N.vertices, g.from, '점'); break;
    case '실 놓기': fresh(N.spaces, g.실, '실'); break;
    case '기둥 놓기': fresh(N.columns, g.기둥, '기둥'); break;
    case '정하기': if (!any(g.대상)) errs.push(`대상 ${g.대상} 없음`); break;
    case '끌기': must(N.walls, g.벽, '벽'); break;
    case '옮기기': if (!N.axes.has(g.대상) && !N.openings.has(g.대상)) errs.push(`대상 ${g.대상} 없음`); break;
    case '지우기': if (!any(g.대상)) errs.push(`대상 ${g.대상} 없음`); break;
    case '격자 놓기': for (const k of [...Object.keys(g.x ?? {}), ...Object.keys(g.y ?? {})]) fresh(N.axes, k, '축'); break;
  }
  return errs;
}

// ---------- 3. 펼쳐 보기: 바탕 기록 + 줄 묶음을 #105 replay 로 펼친다 ----------
export function toReplay(line, { fill = true } = {}) {
  const 인자 = { ...clone(line.인자), ...(fill ? Object.fromEntries(Object.entries(DEFAULT_VALUE[line.동사] ?? {}).filter(([k]) => !(k in line.인자))) : {}) };
  if (line.동사 === '라벨 걸기') Object.assign(인자, { 마다: line.when.마다, 면적이상: line.when.면적이상 });
  return { 동사: line.동사, 인자, ...(line.out ? { 결과: clone(line.out) } : {}) };
}
export function expand(lines, log = base()) {
  const L0 = log.length, st = replay(number([...log, ...lines.map((l) => toReplay(l))]));
  const held = st.held.filter((h) => h.n > L0).map((h) => `${h.n - L0}:${h.why}`);
  const errors = st.alerts.filter((a) => a.n > L0 && a.kind === '오류').map((a) => `${a.n - L0}:${a.what}`);
  const alerts = st.alerts.filter((a) => a.n > L0 && a.kind === '알림').map((a) => `${a.n - L0}:${a.what}`);
  return { ok: !held.length && !errors.length, held, errors, alerts, st };
}
// 세 단 검사. 묶음은 차례로: 줄 k 의 이름은 줄 1..k-1 을 펼친 상태에서 본다.
export function checkAll(lines) {
  const out = [];
  for (let k = 0; k < lines.length; k++) {
    const g = checkGrammar(lines[k]);
    if (g.length) { out.push({ k: k + 1, stage: '문법', errs: g }); continue; }
    const st = replay(number([...base(), ...lines.slice(0, k).map((l) => toReplay(l))]));
    const n = checkNames(lines[k], st);
    if (n.length) { out.push({ k: k + 1, stage: '이름', errs: n }); continue; }
  }
  if (out.length) return { pass: false, at: out[0].stage, fails: out };
  const x = expand(lines);
  if (!x.ok) return { pass: false, at: '펼쳐 보기', fails: [{ stage: '펼쳐 보기', errs: [...x.held, ...x.errors] }] };
  return { pass: true, at: null, fails: [], alerts: x.alerts };
}

// ---------- 4. 읽어 주기(줄 → 정해진 꼴의 자연어)와 읽어 들이기(정해진 꼴 → 줄) ----------
const DIGIT_BATCHIM = { 0: 'ㅇ', 1: 'ㄹ', 2: '', 3: 'ㅁ', 4: '', 5: '', 6: 'ㄱ', 7: 'ㄹ', 8: 'ㄹ', 9: '' };
const LATIN_BATCHIM = { L: 'ㄹ', M: 'ㅁ', N: 'ㄴ', R: 'ㄹ' };
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
function batchim(word) {
  const w = String(word).replace(/['’)\]\s]+$/, ''), c = w.at(-1) ?? '';
  const code = c.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return JONG[(code - 0xac00) % 28];
  if (/[0-9]/.test(c)) return DIGIT_BATCHIM[c];
  return LATIN_BATCHIM[c.toUpperCase()] ?? '';
}
const eul = (w) => (batchim(w) ? '을' : '를');
const ro = (w) => { const b = batchim(w); return b && b !== 'ㄹ' ? '으로' : '로'; };
const num = (x) => String(x);
const xy = (p) => `(${num(p[0])}, ${num(p[1])})`;
const refd = (c) => `축 ${c.ref}${c.d ? (c.d > 0 ? '+' : '') + num(c.d) : ''}`;
const pt = ([k, sp]) => (sp === null ? `점 ${k}` : Array.isArray(sp) ? `점 ${k}${xy(sp)}` : `점 ${k}[${refd(sp.x)}, ${refd(sp.y)}]`);
const val = (v) => (typeof v === 'string' ? `'${v}'` : num(v));
const FIELD_KO = { name: '이름', use: '용도', width: '폭', thickness: '두께', level: '레벨', req: '요구' };
const KO_FIELD = Object.fromEntries(Object.entries(FIELD_KO).map(([k, v]) => [v, k]));
const KIND_KO = { door: '문', window: '창' };
const KO_KIND = { 문: 'door', 창: 'window' };
const target = (t) => (/^O\d+$/.test(t) ? `개구부 ${t}` : `축 ${t}`);

export function read(line, { sayDefaults = false } = {}) {
  const g = line.인자, dflt = (verb, k, txt) => (g[k] != null ? txt : sayDefaults ? `${txt.split(' ')[0]} ${num(DEFAULT_VALUE[verb]?.[k] ?? 0.2)} m` : `${txt.split(' ')[0]} 기본`);
  switch (line.동사) {
    case '설정': return `설정: ${[g.tol != null && `허용 오차 ${num(g.tol)} m`, g.thickness != null && `기본 두께 ${num(g.thickness)} m`, g.level != null && `레벨 ${g.level}`].filter(Boolean).join(', ')}.`;
    case '격자 놓기': return `격자 축을 놓는다: ${[...Object.entries(g.x ?? {}).map(([k, v]) => `x ${k} = ${num(v)} m`), ...Object.entries(g.y ?? {}).map(([k, v]) => `y ${k} = ${num(v)} m`)].join(', ')}.`;
    case '벽 그리기': return `벽 ${g.벽}${eul(g.벽)} ${pt(g.점[0])}에서 ${pt(g.점[1])}까지 그린다, ${dflt('벽 그리기', '두께', `두께 ${num(g.두께)} m`)}.`;
    case '뚫기': return `${g.숙주}의 ${g.from}에서 ${num(g.s)} m 자리에 ${KIND_KO[g.채움.kind]} ${g.채움.id}(개구부 ${g.개구부})${eul(g.채움.id)} 낸다, ${dflt('뚫기', '폭', `폭 ${num(g.폭)} m`)}.`;
    case '실 놓기': return `실 ${g.실}${eul(g.실)} ${xy(g.at)}에 놓는다${g.이름 != null ? `, 이름 '${g.이름}'` : ''}${g.level != null ? `, 레벨 ${g.level}` : ''}.`;
    case '정하기': return `${g.대상}의 ${FIELD_KO[g.칸]}${eul(FIELD_KO[g.칸])} ${val(g.값)}${ro(val(g.값))} 정한다.`;
    case '기둥 놓기': return `기둥 ${g.기둥}${eul(g.기둥)} ${xy(g.at)}에 놓는다, ${g.half != null ? `단면 ${num(g.half * 2)} m 각` : sayDefaults ? `단면 ${num(DEFAULT_VALUE['기둥 놓기'].half * 2)} m 각` : '단면 기본'}.`;
    case '라벨 걸기': return `면적이 ${num(line.when.면적이상)} ㎡ 이상인 실마다 라벨 '${g.라벨}'${eul(`'${g.라벨}'`)} 붙인다.`;
    case '끌기': return `벽 ${g.벽}${eul(g.벽)} ${xy(g.Δ)} m 끈다.`;
    case '옮기기': return `${target(g.대상)}${eul(g.대상)} ${num(g.Δ)} m 옮긴다.`;
    case '지우기': return `${g.대상}${eul(g.대상)} 지운다.`;
    default: throw new Error(`읽는 꼴이 없는 동사 ${line.동사}`);
  }
}

const N = String.raw`(-?\d+(?:\.\d+)?)`;
const P = String.raw`\(${N}, ${N}\)`;
const JO = '(?:을|를)';
function parsePt(s) {
  let m;
  if ((m = s.match(new RegExp(String.raw`^점 (\w+)${P}$`)))) return [m[1], [+m[2], +m[3]]];
  if ((m = s.match(/^점 (\w+)\[축 (\w)([+-][\d.]+)?, 축 (\w)([+-][\d.]+)?\]$/))) return [m[1], ax(m[2], m[3] ? +m[3] : 0, m[4], m[5] ? +m[5] : 0)];
  if ((m = s.match(/^점 (\w+)$/))) return [m[1], null];
  throw new Error(`점을 못 읽음: ${s}`);
}
const RULES = [
  [/^설정: (.*)\.$/, (m) => { const g = {}; for (const p of m[1].split(', ')) { let q; if ((q = p.match(/^허용 오차 (.+) m$/))) g.tol = +q[1]; else if ((q = p.match(/^기본 두께 (.+) m$/))) g.thickness = +q[1]; else if ((q = p.match(/^레벨 (.+)$/))) g.level = q[1]; } return L('설정', g); }],
  [/^격자 축을 놓는다: (.*)\.$/, (m) => { const g = {}; for (const p of m[1].split(', ')) { const q = p.match(/^(x|y) (\w) = (.+) m$/); (g[q[1]] ??= {})[q[2]] = +q[3]; } return L('격자 놓기', g); }],
  [new RegExp(`^벽 (\\w+)${JO} (.+)에서 (.+)까지 그린다, 두께 (?:기본|${N} m)\\.$`), (m) => L('벽 그리기', { 벽: m[1], 점: [parsePt(m[2]), parsePt(m[3])], ...(m[4] != null ? { 두께: +m[4] } : {}) })],
  [new RegExp(`^(\\w+)의 (\\w+)에서 ${N} m 자리에 (문|창) (\\w+)\\(개구부 (\\w+)\\)${JO} 낸다, 폭 (?:기본|${N} m)\\.$`), (m) => L('뚫기', { 개구부: m[6], 숙주: m[1], from: m[2], s: +m[3], ...(m[7] != null ? { 폭: +m[7] } : {}), 채움: { id: m[5], kind: KO_KIND[m[4]] } })],
  [new RegExp(`^실 (\\w+)${JO} ${P}에 놓는다(?:, 이름 '([^']*)')?(?:, 레벨 (\\w+))?\\.$`), (m) => L('실 놓기', { 실: m[1], at: [+m[2], +m[3]], ...(m[4] != null ? { 이름: m[4] } : {}), ...(m[5] != null ? { level: m[5] } : {}) })],
  [new RegExp(`^(\\w+)의 (이름|용도|폭|두께|레벨|요구)${JO} (?:'([^']*)'|${N})(?:으로|로) 정한다\\.$`), (m) => L('정하기', { 대상: m[1], 칸: KO_FIELD[m[2]], 값: m[3] != null ? m[3] : +m[4] })],
  [new RegExp(`^기둥 (\\w+)${JO} ${P}에 놓는다, 단면 (?:기본|${N} m 각)\\.$`), (m) => L('기둥 놓기', { 기둥: m[1], at: [+m[2], +m[3]], ...(m[4] != null ? { half: +m[4] / 2 } : {}) })],
  [new RegExp(`^면적이 ${N} ㎡ 이상인 실마다 라벨 '([^']*)'${JO} 붙인다\\.$`), (m) => L('라벨 걸기', { 라벨: m[2] }, { when: { 마다: '실', 면적이상: +m[1] } })],
  [new RegExp(`^벽 (\\w+)${JO} ${P} m 끈다\\.$`), (m) => L('끌기', { 벽: m[1], Δ: [+m[2], +m[3]] })],
  [new RegExp(`^(?:축|개구부) (\\w+)${JO} ${N} m 옮긴다\\.$`), (m) => L('옮기기', { 대상: m[1], Δ: +m[2] })],
  [new RegExp(`^(\\w+)${JO} 지운다\\.$`), (m) => L('지우기', { 대상: m[1] })],
];
export function parse(text) {
  for (const [re, f] of RULES) { const m = text.match(re); if (m) return f(m); }
  return null; // 정해진 꼴 밖 = 번역기로 보낸다
}
// 비교: 결과 칸(out)은 엔진이 채우므로 뺀다. 열쇠 순서는 무시한다.
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).filter((k) => k !== 'out').sort().map((k) => [k, canon(x[k])])) : x);
export const same = (a, b) => J(canon(a)) === J(canon(b));
export function roundTrip(line, opts) { const text = read(line, opts), back = parse(text); return { text, back, same: !!back && same(line, back) }; }

// ---------- 5. 시험 문장 ----------
// kind: 줄 | 기본값+알림 | 후보 줄 | 되물음 | 거절. lines = 붙일 줄 묶음, cands = 후보 줄 묶음들(되물음·후보 줄), ask = 되묻는 말, fail = 실패 종류, rule = 되물음 규칙
const W6v = L('벽 그리기', { 벽: 'W6', 점: [['V1', ax('1', 3, 'A')], ['V2', ax('1', 3, 'B')]] }, { out: { 쪼갬: { from: 'S1', to: [{ id: 'S3', side: '왼쪽' }, { id: 'S4', side: '오른쪽' }] } } });
const W6h = L('벽 그리기', { 벽: 'W6', 점: [['V1', ax('1', 0, 'A', 3)], ['V2', ax('2', 0, 'A', 3)]] }, { out: { 쪼갬: { from: 'S1', to: [{ id: 'S3', side: '왼쪽' }, { id: 'S4', side: '오른쪽' }] } } });
export const TESTS = [
  // 쉬운 것: 동사·대상·값이 문장(또는 선택)에 모두 있다
  { id: 'T01', group: '쉬움', nl: '축 2 를 동쪽으로 1.2 m 옮겨 줘.', sel: [], kind: '줄', lines: [L('옮기기', { 대상: '2', Δ: 1.2 })] },
  { id: 'T02', group: '쉬움', nl: '침실 이름을 서재로 바꿔 줘.', sel: [], kind: '줄', lines: [L('정하기', { 대상: 'S2', 칸: 'name', 값: '서재' })], note: '"침실" = 이름이 침실인 실 하나(S2)' },
  { id: 'T03', group: '쉬움', nl: 'W5 를 서쪽으로 0.6 m 끌어 줘.', sel: [], kind: '줄', lines: [L('끌기', { 벽: 'W5', Δ: [-0.6, 0] })] },
  { id: 'T04', group: '쉬움', nl: '이 벽을 북쪽으로 0.3 m 끌어 줘.', sel: ['W1'], kind: '줄', lines: [L('끌기', { 벽: 'W1', Δ: [0, 0.3] })], note: '"이 벽" = 선택 W1. 줄에는 ID 로 적는다' },
  { id: 'T05', group: '쉬움', nl: '문 D1 을 위쪽으로 0.5 m 옮겨 줘.', sel: [], kind: '줄', lines: [L('옮기기', { 대상: 'O1', Δ: 0.5 })], note: '문 D1 은 개구부 O1 의 채움. 위쪽 = 숙주 W5 의 2A → 2B 방향 = +s' },
  { id: 'T06', group: '쉬움', nl: 'W3 에 3B 에서 1.5 m 떨어진 자리에 폭 1.2 m 창 N1 을 내 줘.', sel: [], kind: '줄', lines: [L('뚫기', { 개구부: 'O3', 숙주: 'W3', from: '3B', s: 1.5, 폭: 1.2, 채움: { id: 'N1', kind: 'window' } })], note: '개구부 ID O3 은 지금 기록의 다음 번호' },
  { id: 'T07', group: '쉬움', nl: '기둥 C1 을 (6, 6) 에 단면 0.4 m 각으로 놓아 줘.', sel: [], kind: '줄', lines: [L('기둥 놓기', { 기둥: 'C1', at: [6, 6], half: 0.2 })] },
  { id: 'T08', group: '쉬움', nl: '칸막이 W5 를 지워 줘.', sel: [], kind: '줄', lines: [L('지우기', { 대상: 'W5' })], note: '거실·침실이 합쳐져 새 실이 되고 문 D1 이 함께 지워진다는 알림(D-132)' },
  { id: 'T09', group: '쉬움', nl: '면적이 20 ㎡ 이상인 실마다 \'주실\' 라벨을 붙여 줘.', sel: [], kind: '줄', lines: [L('라벨 걸기', { 라벨: '주실' }, { when: { 마다: '실', 면적이상: 20 } })] },
  { id: 'T10', group: '쉬움', nl: 'y 축 C 를 9 m 에 하나 더 놓아 줘.', sel: [], kind: '줄', lines: [L('격자 놓기', { y: { C: 9 } })] },
  { id: 'T11', group: '쉬움', nl: '선택한 실의 용도를 \'거실\' 로 정해 줘.', sel: ['S1'], kind: '줄', lines: [L('정하기', { 대상: 'S1', 칸: 'use', 값: '거실' })] },
  // 모호한 것: 값·대상·방향·범위가 비거나 둘 이상으로 읽힌다
  { id: 'T12', group: '모호', nl: '(6, 3) 에서 (10, 3) 까지 벽 W6 을 그려 줘.', sel: [], kind: '기본값+알림', rule: 'R2', lines: [L('벽 그리기', { 벽: 'W6', 점: [['V1', [6, 3]], ['V2', [10, 3]]] })], notes: ['두께는 설정 기본 두께(0.2 m)', '말한 좌표대로 적음. (6, 3) 은 축 2 위의 점(축에 묶지 않음)'] },
  { id: 'T13', group: '모호', nl: 'W2 에 3A 에서 2 m 떨어진 자리에 문 D3 을 내 줘.', sel: [], kind: '기본값+알림', rule: 'R2', lines: [L('뚫기', { 개구부: 'O3', 숙주: 'W2', from: '3A', s: 2, 채움: { id: 'D3', kind: 'door' } })], notes: ['폭은 동사 정의 기본 폭(0.9 m)'] },
  { id: 'T14', group: '모호', nl: '기둥 C2 를 (10, 6) 에 놓아 줘.', sel: [], kind: '기본값+알림', rule: 'R2', lines: [L('기둥 놓기', { 기둥: 'C2', at: [10, 6] })], notes: ['단면은 동사 정의 기본 단면(0.4 m 각)'] },
  { id: 'T15', group: '모호', nl: '이 벽을 0.5 m 옮겨 줘.', sel: ['W5'], kind: '후보 줄', rule: 'R4', ask: 'W5 를 동쪽으로 옮길까요, 서쪽으로 옮길까요?', cands: [[L('끌기', { 벽: 'W5', Δ: [0.5, 0] })], [L('끌기', { 벽: 'W5', Δ: [-0.5, 0] })]], note: '대상은 선택으로 하나. 방향이 둘' },
  { id: 'T16', group: '모호', nl: '큰 방을 둘로 나눠 줘.', sel: [], kind: '후보 줄', rule: 'R4', ask: '거실 S1 을 세로(x = 3)로 나눌까요, 가로(y = 3)로 나눌까요?', cands: [[W6v], [W6h]], note: '"큰 방" = 라벨 큰 실 · 가장 넓은 실 모두 S1. 6 × 6 m 라 긴 변이 없어 자리가 둘. 결과 칸(쪼갬)은 엔진이 채운다' },
  { id: 'T17', group: '모호', nl: '벽 두께를 0.25 m 로 해 줘.', sel: [], kind: '되물음', rule: 'R5', ask: '지금 있는 벽 W1~W5 모두입니까? 앞으로 그릴 벽의 기본값이면 기록 창에서 1번 설정 줄을 고쳐야 합니다.', cands: [['W1', 'W2', 'W3', 'W4', 'W5'].map((w) => L('정하기', { 대상: w, 칸: 'thickness', 값: 0.25 }))], note: '설정은 기록 첫 줄(D-130), 앞 줄 고치기는 사람이 고를 때만(D-128) → 번역기가 대신하지 않는다' },
  { id: 'T18', group: '모호', nl: 'W5 를 지우고 거실 이름을 \'큰 거실\' 로 바꿔 줘.', sel: [], kind: '되물음', rule: 'R6', ask: 'W5 를 지우면 거실 S1 과 침실 S2 가 합쳐져 새 실 S3 이 됩니다. S3 의 이름을 \'큰 거실\' 로 할까요?', naive: [L('지우기', { 대상: 'W5' }), L('정하기', { 대상: 'S1', 칸: 'name', 값: '큰 거실' })], cands: [[L('지우기', { 대상: 'W5' }), L('정하기', { 대상: 'S3', 칸: 'name', 값: '큰 거실' })]], note: '문장 그대로의 둘째 줄은 첫째 줄이 지운 S1 을 가리킨다' },
  { id: 'T19', group: '모호', nl: '벽을 0.5 m 옮겨 줘.', sel: [], kind: '되물음', rule: 'R3', ask: '어느 벽입니까? (W1~W5, 화면에서 골라 주세요)', cands: [], note: '대상 후보 5 > 3, 방향도 빔. 한 번에 한 칸(대상)만 묻는다' },
  { id: 'T20', group: '모호', nl: '문을 넓혀 줘.', sel: [], kind: '되물음', rule: 'R3', ask: '어느 문입니까? D1(거실–침실) 또는 D2(거실 남쪽)', cands: [], note: '대상 후보 2, 값(폭)도 빔. 대상을 먼저 묻고 폭은 다음 답에서' },
  { id: 'T21', group: '모호', nl: '거실에 창을 내 줘.', sel: [], kind: '되물음', rule: 'R3', ask: '거실의 어느 벽입니까? W1(남) · W3(북) · W4(서)', cands: [], note: '숙주 후보 3, 자리(s)는 기본값이 없음' },
  // 범위 밖: 액션 기록 한 줄로 옮길 동사가 없다
  { id: 'T22', group: '범위 밖', nl: '거실을 더 따뜻한 느낌으로 해 줘.', sel: [], kind: '거절', fail: 'F1', ask: '감성 표현은 아직 기록으로 옮기지 않습니다(다음 단계).' },
  { id: 'T23', group: '범위 밖', nl: '거실과 침실 사이를 더 트이게 해 줘.', sel: [], kind: '되물음', rule: 'R7', ask: '벽 W5 를 지울까요, 문 D1 을 넓힐까요(몇 m)?', cands: [[L('지우기', { 대상: 'W5' })]], note: '"트이게" 는 감성이지만 두 실 사이라는 대상이 있어 동사 후보가 선다' },
  { id: 'T24', group: '범위 밖', nl: '이 집을 투시도로 렌더링해서 보여 줘.', sel: [], kind: '거절', fail: 'F1', ask: '보기·출력은 기록을 바꾸지 않아 번역 계약 밖입니다.' },
  { id: 'T25', group: '범위 밖', nl: '공사비가 얼마나 나와?', sel: [], kind: '거절', fail: 'F1', ask: '질문은 평가 층(#95)이 답할 일이고 기록 줄이 아닙니다.' },
  { id: 'T26', group: '범위 밖', nl: 'W9 를 지워 줘.', sel: [], kind: '거절', fail: 'F3', probe: [L('지우기', { 대상: 'W9' })], ask: 'W9 는 지금 기록에 없습니다(D-111 거부).' },
  { id: 'T27', group: '범위 밖', nl: '방금 한 거 취소해.', sel: [], kind: '거절', fail: 'F1', ask: '되돌리기는 편집기 명령입니다. 마지막 줄(라벨 걸기)을 되돌릴 동사(라벨 떼기)도 없습니다.' },
  { id: 'T28', group: '범위 밖', nl: '법규에 맞게 알아서 고쳐 줘.', sel: [], kind: '거절', fail: 'F1', ask: '탐색·최적화 요청은 한 줄로 옮겨지지 않습니다.' },
  { id: 'T29', group: '범위 밖', nl: 'W5 를 비틀어 줘.', sel: [], kind: '거절', fail: 'F2', ask: '"비틀기" 는 동사 어휘에 없습니다(#106 에서 막힘).' },
];

// 문법 검사가 잡는지 보는 망가진 줄(언어 모델이 낼 법한 꼴). 마지막 둘은 문법은 맞고 뒤 단이 잡는다.
export const BROKEN = [
  { id: 'B1', what: '필수 인자 빠짐', line: L('끌기', { 벽: 'W5' }) },
  { id: 'B2', what: '값의 형 틀림(수 대신 글)', line: L('옮기기', { 대상: '2', Δ: '1.2 m' }) },
  { id: 'B3', what: '어휘에 없는 동사', line: L('비틀기', { 대상: 'W5', 각: 15 }) },
  { id: 'B4', what: '모르는 칸', line: L('지우기', { 대상: 'W5', 이유: '트이게' }) },
  { id: 'B5', what: '칸 이름이 목록 밖', line: L('정하기', { 대상: 'S1', 칸: 'warmth', 값: '따뜻함' }) },
  { id: 'B6', what: '건 주체 빠짐', line: { 동사: '지우기', 인자: { 대상: 'W5' } } },
  { id: 'B7', what: '없는 이름 지목(문법은 맞음)', line: L('정하기', { 대상: 'S9', 칸: 'name', 값: '서재' }) },
  { id: 'B8', what: '묶음 안에서 앞 줄이 지운 이름(문법·이름 단은 첫 줄 기준이면 통과)', lines: [L('지우기', { 대상: 'W5' }), L('정하기', { 대상: 'S1', 칸: 'name', 값: '큰 거실' })] },
];

// ---------- 6. 실행 ----------
export function runTests() {
  return TESTS.map((t) => {
    const sets = t.lines ? [t.lines] : t.cands ?? [];
    const checks = sets.map((ls) => checkAll(ls));
    const trips = sets.map((ls) => ls.map((l) => roundTrip(l)));
    const tripsSay = sets.map((ls) => ls.map((l) => roundTrip(l, { sayDefaults: true })));
    const naive = t.naive ? checkAll(t.naive) : null;
    const probe = t.probe ? checkAll(t.probe) : null;
    const lineCount = sets.reduce((s, ls) => s + ls.length, 0);
    return {
      id: t.id, group: t.group, nl: t.nl, sel: t.sel, kind: t.kind, rule: t.rule ?? null, fail: t.fail ?? null, ask: t.ask ?? null,
      sets: sets.length, lineCount, pass: checks.every((c) => c.pass), checks,
      texts: trips.map((tr) => tr.map((x) => x.text)),
      roundTrip: lineCount ? (trips.flat().every((x) => x.same) ? '같음' : '다름') : '해당 없음',
      roundTripSay: lineCount ? (tripsSay.flat().every((x) => x.same) ? '같음' : '다름') : '해당 없음',
      naive, probe, alerts: checks.flatMap((c) => c.alerts ?? []),
    };
  });
}
export function brokenTests() {
  return BROKEN.map((b) => {
    if (b.lines) {
      const firstOnly = b.lines.map((l) => ({ g: checkGrammar(l), n: checkNames(l, replay(number(base()))) }));
      const seq = checkAll(b.lines);
      return { id: b.id, what: b.what, caughtAt: seq.at, flatPass: firstOnly.every((x) => !x.g.length && !x.n.length), errs: seq.fails.flatMap((f) => f.errs) };
    }
    const r = checkAll([b.line]);
    return { id: b.id, what: b.what, caughtAt: r.at, errs: r.fails.flatMap((f) => f.errs) };
  });
}
// 기본값을 인자에 적을 때(A) / 비워 둘 때(B): 1번 설정 줄의 기본 두께를 0.2 → 0.25 로 고친 뒤 W6 의 두께
export function defaultsTest() {
  const lineB = TESTS.find((t) => t.id === 'T12').lines[0];
  const lineA = { ...lineB, 인자: { ...lineB.인자, 두께: 0.2 } };
  const edited = base(); edited[0] = { ...edited[0], 인자: { ...edited[0].인자, thickness: 0.25 } };
  const th = (line, log) => toModel(expand([line], log).st).edges.find((e) => e.id === 'W6').thickness;
  return {
    before: { A: th(lineA, base()), B: th(lineB, base()) },
    after: { A: th(lineA, edited), B: th(lineB, edited) },
    tripA: roundTrip(lineA).same, tripB: roundTrip(lineB).same, tripBSay: roundTrip(lineB, { sayDefaults: true }).same,
    textA: read(lineA), textB: read(lineB), textBSay: read(lineB, { sayDefaults: true }),
  };
}
// 읽어 주기가 단사인가: 서로 다른 줄이 같은 글이 되지 않는다
export function injective(rows) {
  const all = TESTS.flatMap((t) => [...(t.lines ?? []), ...(t.cands ?? []).flat()]);
  const byText = new Map();
  for (const l of all) { const k = read(l); if (!byText.has(k)) byText.set(k, []); byText.get(k).push(J(canon(l))); }
  const clashes = [...byText.entries()].filter(([, v]) => new Set(v).size > 1).map(([k]) => k);
  return { lines: all.length, distinctLines: new Set(all.map((l) => J(canon(l)))).size, texts: byText.size, clashes, rows: rows.length };
}
// 정해진 꼴 밖의 문장(시험 문장 원문)은 파서가 받지 않고 번역기로 보낸다
export function parserScope() { return TESTS.map((t) => ({ id: t.id, parsed: parse(t.nl) !== null })); }

export function runAll() {
  const rows = runTests();
  const tally = (k) => Object.fromEntries([...new Set(rows.map((r) => r[k]))].map((v) => [v, rows.filter((r) => r[k] === v).length]));
  return { rows, kinds: tally('kind'), groups: tally('group'), broken: brokenTests(), defaults: defaultsTest(), injective: injective(rows), parserScope: parserScope() };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const R = runAll();
  const lean = JSON.parse(J(R, (k, v) => (k === 'st' ? undefined : v)));
  writeFileSync(join(DIR, 'results.json'), JSON.stringify(lean, null, 1) + '\n');
  for (const r of R.rows) console.log(r.id, r.kind, r.pass ? 'pass' : 'FAIL ' + J(r.checks.map((c) => c.fails)), r.roundTrip, r.roundTripSay, r.texts.flat().join(' | '), r.naive ? 'naive:' + J(r.naive.at) : '', r.probe ? 'probe:' + J(r.probe.at) : '', J(r.alerts));
  console.log(J(R.kinds), J(R.groups));
  for (const b of R.broken) console.log(b.id, b.caughtAt, J(b.errs), b.flatPass ?? '');
  console.log(J(R.defaults));
  console.log(J(R.injective));
  console.log(J(R.parserScope.filter((x) => x.parsed)));
}
