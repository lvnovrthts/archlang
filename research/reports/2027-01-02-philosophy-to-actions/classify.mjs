#!/usr/bin/env node
// #199 시험: 216채(#183 cases8.json)에서 태도 이름을 가리고, 성질만 / 길만 / 둘 다로 태도를 맞혀 본다.
// 학습한 임베딩은 쓰지 않는다(범위 밖). 손으로 정한 칸을 세고, 가장 가까운 무게중심(코사인)으로 맞힌다.
// 나눠 가며 시험: 태도마다 27채를 9 묶음(한 묶음에 3채)으로 나누고, 한 묶음을 가린 채 나머지 24채로 무게중심을 만든다(층화 9겹).
// 씨앗을 바꿔 30 번 되풀이한다. 우연 = 1/8. 이름표를 섞은 시험(200 번)으로 우연의 폭을 잰다.
// 사용: node research/reports/2027-01-02-philosophy-to-actions/classify.mjs  (결과를 classify.json 으로 쓴다)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { C8, WHERE } from '../2027-01-01-facade-as-mass-operation/dict.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
export const A196 = JSON.parse(readFileSync(join(DIR, 'actions196.json'), 'utf8'));
const BYNAME = Object.fromEntries(A196.actions.map((a) => [a.name, a]));
export const ATT = ['정갈한 질서', '스크린', '무거움', '투명', '볼륨', '표면의 통제와 변형', '평면과 이어진 공간', '구조의 표현'];
export const CARD_ATT = { 187: 0, 188: 1, 189: 2, 190: 3, 191: 4, 192: 5, 193: 6, 194: 7 };

// 겉의 조작 열둘(#183 E1~E12)과 사전 밖 여섯 칸을 #196 의 변형 칸과 자리로 옮긴다.
// #196 에 카드가 있는 것(E1 창 뚫기, E2 창 물리기, E3 창 내밀기, E4 바닥판 내밀기, E5 띠·벽기둥, E6 겹 세우기, 매스 M*)은 그 값을 그대로 쓰고,
// 나머지는 같은 꼴로 우리가 채웠다(추정). 새 자리 이름: 조각*(되풀이되는 살·비늘·벽돌 한 장).
const ch = (verb, target, axis, dir, scale, repeat) => ({ verb, target, axis, dir, scale, repeat });
export const CAT = {
  E1: { name: '창 뚫기', change: ch('빼기', '창', '수평', '안', '칸', '되풀이'), takes: ['옆면', '칸 가르기의 칸*'], gives: ['창'], src: '#196 E1' },
  E2: { name: '창 물리기', change: ch('옮기기', '창', '수평', '안', '칸', '되풀이'), takes: ['창'], gives: ['창 둘레 면*'], src: '#196 E2' },
  E3: { name: '칸 파기', change: ch('빼기', '칸', '수평', '안', '칸', '되풀이'), takes: ['칸 가르기의 칸*'], gives: ['턱 면*'], src: '추정' },
  E4: { name: '바닥판 내밀기', change: ch('더하기', '판', '수평', '밖', '층', '되풀이'), takes: ['바닥판', '옆면'], gives: ['발코니 면*', '몸 아래*'], src: '#196 E4' },
  E5: { name: '창 내밀기', change: ch('더하기', '창', '수평', '밖', '칸', '되풀이'), takes: ['창', '옆면'], gives: ['창'], src: '#196 E3' },
  E6: { name: '판 내밀기', change: ch('더하기', '판', '수평', '밖', '층', '한 번'), takes: ['층 높이 선'], gives: ['처마 선*', '몸 아래*'], src: '추정' },
  E7: { name: '띠·벽기둥 돋우기', change: ch('더하기', '선', '수직', '밖', '칸', '되풀이'), takes: ['옆면', '층 높이 선', '격자 선'], gives: ['돋운 띠*'], src: '#196 E5' },
  E8: { name: '창 부풀리기', change: ch('꼴 바꾸기', '창', '수평', '밖', '칸', '되풀이'), takes: ['창'], gives: ['창'], src: '추정' },
  E9: { name: '조각 돌리기', change: ch('꼴 바꾸기', '조각', '둘 다', '없음', '조각', '되풀이'), takes: ['조각*'], gives: ['조각*'], src: '추정' },
  E10: { name: '겹 세우기', change: ch('두르기', '면', '수평', '밖', '건물', '한 번'), takes: ['옆면'], gives: ['겹 앞 틈*', '조각*'], src: '#196 E6' },
  E11: { name: '겹방 두르기', change: ch('두르기', '판', '수평', '밖', '층', '되풀이'), takes: ['옆면', '바닥판'], gives: ['발코니 면*', '겹 앞 틈*'], src: '추정' },
  E12: { name: '겉 굽이기', change: ch('꼴 바꾸기', '면', '수평', '밖', '건물', '한 번'), takes: ['옆면'], gives: ['옆면'], src: '추정' },
  자리: { name: '자리 정하기(칸 가르기 등)', change: ch('나누기', '면', '둘 다', '없음', '칸', '되풀이'), takes: ['옆면', '층 높이 선'], gives: ['칸 가르기의 칸*'], src: '추정' },
  변화: { name: '값 바꿔 되풀이', change: ch('꼴 바꾸기', '창', '둘 다', '없음', '칸', '되풀이'), takes: ['창', '칸 가르기의 칸*'], gives: ['창'], src: '추정' },
  재료: { name: '재료·결 입히기', change: ch('입히기*', '면', '없음', '없음', '조각', '되풀이'), takes: ['옆면'], gives: ['옆면'], src: '추정' },
  구조: { name: '뼈대 드러내기', change: ch('놓기', '선', '수직', '밖', '건물', '되풀이'), takes: ['격자 선', '기둥 점'], gives: ['기둥 점', '보 선'], src: '추정(#196 T1~T3 의 자리)' },
  평면: { name: '안의 방·코어 옮기기', change: ch('나누기', '판', '수평', '없음', '층', '되풀이'), takes: ['바닥판'], gives: ['실'], src: '추정(#196 L1 의 자리)' },
  매스: { name: '매스 조작(#171)', change: ch('꼴 바꾸기', '몸', '둘 다', '없음', '건물', '한 번'), takes: ['몸'], gives: ['옆면'], src: '#196 M* 또는 추정' },
};
/** 조작 이름 하나 → 칸(변형, 받는 자리, 내놓는 자리). 매스 이름은 #196 카드가 있으면 그것을 쓴다 */
export function opOf(name) {
  const k = WHERE[name];
  if (!k) throw new Error(`사전에 없는 이름: ${name}`);
  if (k === '매스' && BYNAME[name]) { const a = BYNAME[name]; return { cat: k, change: a.change, takes: a.takes.map((t) => t[0]), gives: a.gives }; }
  return { cat: k, ...CAT[k] };
}
const SHAPE = Object.fromEntries(Object.entries(A196.places).map(([k, v]) => [k, v.shape]));
SHAPE['조각*'] = '면';
const shapeOf = (p) => SHAPE[p] ?? '면';

// 사례 한 채의 칸 값: "되풀이와 변화"(#183 gen.mjs 의 낱말 규칙을 그대로), 깊이 띠(#183 BANDS), 받는 자리 범위(where 낱말)
const repOf = (s = '') => (!s ? '빈칸' : /없음/.test(s) ? '한 번' : /번갈아|짝|바둑판|섞/.test(s) ? '번갈아' : /조금씩|갈수록|멀어질수록|흐른|번진|벌어진|녹아/.test(s) ? '조금씩'
  : /제각각|다르다|다 다르|흩|고르지 않|하나도 같지|비정형/.test(s) ? '흩어서' : /끊|만 다르|빠진|에서만|만 바뀐|만 높/.test(s) ? '끊기' : /같|끝까지|고르|되풀이|모두/.test(s) ? '같게' : '기타');
const bandOf = (s = '') => { const v = (s.match(/\d+(\.\d+)?/g) || []).map(Number).filter((x) => x < 20); if (!v.length) return '수 없음'; const m = Math.max(...v); return m < 0.3 ? '결' : m < 1.5 ? '그늘' : '방'; };
const WKEY = [['면 전체', /모든 면|네 면|둘레|사방|전체/], ['한 면', /길|남|앞|한 면|정면|물가/], ['층', /층/], ['칸', /칸/], ['아래', /1층|아래|밑|기단|바닥/], ['위', /꼭대기|위|지붕|처마/], ['모서리', /모서리|끝/]];

export function features(c) {
  const ops = c.ops.map((o) => opOf(o.name));
  const P = {}, G = {}, N = {};
  const inc = (o, k, v = 1) => { o[k] = (o[k] ?? 0) + v; };
  // 성질: 어떤 변형을 좋아하나. 순서 없이 센다
  for (const o of ops) for (const f of ['verb', 'target', 'axis', 'dir', 'scale', 'repeat']) inc(P, `${f}:${o.change[f]}`, 1 / ops.length);
  inc(P, `변화:${repOf(c.repeat)}`); inc(P, `깊이:${bandOf(c.depth)}`);
  // 길: 무엇에서 시작해 무엇으로 가나. 첫 조작이 받는 자리, 마지막 조작이 내놓는 자리, 잇단 두 조작 사이의 자리 꼴과 이어받음
  for (const t of ops[0].takes) inc(G, `시작:${t}`, 1 / ops[0].takes.length);
  for (const g of ops.at(-1).gives) inc(G, `끝:${g}`, 1 / ops.at(-1).gives.length);
  for (let i = 0; i + 1 < ops.length; i++) {
    const a = ops[i], b = ops[i + 1], n = ops.length - 1;
    const link = b.takes.some((t) => a.gives.includes(t));
    inc(G, link ? '이음:이어받음' : '이음:따로', 1 / n);
    inc(G, `꼴:${shapeOf(a.gives[0])}→${shapeOf(b.takes[0])}`, 1 / n);
  }
  for (const [k, re] of WKEY) if (re.test(c.where || '')) inc(G, `범위:${k}`);
  for (const o of ops) inc(N, o.cat, 1 / ops.length); // 견줄 것: 조작 이름(사전 항목)만 센 것
  return { P, G, N, B: { ...Object.fromEntries(Object.entries(P).map(([k, v]) => [`P.${k}`, v])), ...Object.fromEntries(Object.entries(G).map(([k, v]) => [`G.${k}`, v])) } };
}

// ---------- 분류 ----------
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (a, r) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
function matrix(rows, kind) {
  const keys = [...new Set(rows.flatMap((f) => Object.keys(f[kind])))].sort();
  return { keys, X: rows.map((f) => keys.map((k) => f[kind][k] ?? 0)) };
}
function standardize(X, train) {
  const d = X[0].length, mu = Array(d).fill(0), sd = Array(d).fill(0);
  for (const i of train) X[i].forEach((v, j) => { mu[j] += v / train.length; });
  for (const i of train) X[i].forEach((v, j) => { sd[j] += (v - mu[j]) ** 2 / train.length; });
  return (x) => x.map((v, j) => (sd[j] > 1e-12 ? (v - mu[j]) / Math.sqrt(sd[j]) : 0));
}
const cos = (a, b) => { let s = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return na && nb ? s / Math.sqrt(na * nb) : 0; };
function predict(X, y, train, test) {
  const z = standardize(X, train), Z = X.map(z);
  const cent = ATT.map((_, k) => { const m = train.filter((i) => y[i] === k); const c = Array(X[0].length).fill(0); for (const i of m) Z[i].forEach((v, j) => { c[j] += v / m.length; }); return c; });
  return test.map((i) => { const s = cent.map((c) => cos(Z[i], c)); const order = s.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0]); return { i, top: order[0][1], top2: order.slice(0, 2).map((o) => o[1]) }; });
}
/** 층화 9겹: 태도마다 27채를 섞어 3채씩 아홉 묶음 */
function folds(y, r, K = 9) {
  const f = Array.from({ length: K }, () => []);
  ATT.forEach((_, k) => shuffle(y.map((v, i) => [v, i]).filter(([v]) => v === k).map(([, i]) => i), r).forEach((i, j) => f[j % K].push(i)));
  return f;
}
function cv(X, y, seed) {
  const r = rng(seed), F = folds(y, r), conf = ATT.map(() => ATT.map(() => 0));
  let hit = 0, hit2 = 0;
  for (const test of F) {
    const testSet = new Set(test), train = y.map((_, i) => i).filter((i) => !testSet.has(i));
    for (const p of predict(X, y, train, test)) { conf[y[p.i]][p.top]++; if (p.top === y[p.i]) hit++; if (p.top2.includes(y[p.i])) hit2++; }
  }
  return { acc: hit / y.length, acc2: hit2 / y.length, conf };
}

export function run({ reps = 30, perms = 200 } = {}) {
  const rows = C8.rows.map(features);
  const y = C8.rows.map((c) => CARD_ATT[c.card]);
  const out = { n: y.length, perAtt: 27, chance: 1 / 8, chance2: 2 / 8, reps, perms, sets: {} };
  for (const [kind, label] of [['P', '성질만'], ['G', '길만'], ['B', '둘 다'], ['N', '견줌: 조작 이름만']]) {
    const { keys, X } = matrix(rows, kind);
    const R = Array.from({ length: reps }, (_, s) => cv(X, y, 1000 + s));
    const accs = R.map((q) => q.acc), acc2 = R.map((q) => q.acc2);
    const conf = ATT.map((_, a) => ATT.map((_, b) => R.reduce((s, q) => s + q.conf[a][b], 0) / reps));
    const perAtt = ATT.map((_, a) => conf[a][a] / 27);
    // 이름표 섞기: 같은 칸으로, 태도 이름만 섞어 한 번씩 시험
    const P = Array.from({ length: perms }, (_, s) => { const r = rng(5000 + s); return cv(X, shuffle(y, r), 7000 + s).acc; }).sort((a, b) => a - b);
    const mean = accs.reduce((s, v) => s + v, 0) / reps;
    out.sets[kind] = { label, dims: keys.length, keys, mean, min: Math.min(...accs), max: Math.max(...accs), top2: acc2.reduce((s, v) => s + v, 0) / reps,
      perAtt, conf, permMean: P.reduce((s, v) => s + v, 0) / perms, perm95: P[Math.floor(perms * 0.95)], permMax: P.at(-1), p: (P.filter((v) => v >= mean).length + 1) / (perms + 1) };
  }
  // 헷갈린 짝(둘 다): a→b 와 b→a 를 더한 평균 채 수
  const cB = out.sets.B.conf, pairs = [];
  for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) pairs.push({ a: ATT[a], b: ATT[b], n: +(cB[a][b] + cB[b][a]).toFixed(1), ab: +cB[a][b].toFixed(1), ba: +cB[b][a].toFixed(1) });
  out.pairs = pairs.sort((p, q) => q.n - p.n);
  // 헷갈린 짝을 성질·길 따로도
  for (const k of ['P', 'G']) { const c = out.sets[k].conf; out.sets[k].pairs = ATT.flatMap((_, a) => ATT.slice(a + 1).map((_, j) => { const b = a + 1 + j; return { a: ATT[a], b: ATT[b], n: +(c[a][b] + c[b][a]).toFixed(1) }; })).sort((p, q) => q.n - p.n).slice(0, 5); }
  // 칸 값의 태도별 평균(무엇이 태도를 가르나): 성질·길 칸마다 태도 평균과 전체 평균의 차가 가장 큰 칸 둘
  const sig = {};
  for (const kind of ['P', 'G']) {
    const { keys, X } = matrix(rows, kind);
    sig[kind] = ATT.map((_, a) => {
      const m = keys.map((_, j) => { const all = X.reduce((s, x) => s + x[j], 0) / X.length, mine = X.filter((_, i) => y[i] === a).reduce((s, x) => s + x[j], 0) / 27; return [keys[j], +(mine - all).toFixed(2), +mine.toFixed(2)]; });
      return m.sort((p, q) => q[1] - p[1]).slice(0, 3);
    });
  }
  out.sig = sig;
  out.attMismatch = C8.rows.filter((c) => c.att !== ATT[CARD_ATT[c.card]]).length;
  out.opsTotal = C8.rows.reduce((s, c) => s + c.ops.length, 0);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now(), R = run();
  writeFileSync(join(DIR, 'classify.json'), JSON.stringify(R, null, 1) + '\n');
  for (const k of ['P', 'G', 'B', 'N']) { const s = R.sets[k]; console.log(`${s.label}: 칸 ${s.dims}, 맞힘 ${(s.mean * 100).toFixed(1)}% (${(s.min * 100).toFixed(1)}~${(s.max * 100).toFixed(1)}), 둘 안에 ${(s.top2 * 100).toFixed(1)}%, 섞은 이름표 평균 ${(s.permMean * 100).toFixed(1)}% 95% ${(s.perm95 * 100).toFixed(1)}% p=${s.p.toFixed(3)}`); console.log('  태도별', s.perAtt.map((v, i) => `${ATT[i]} ${(v * 100).toFixed(0)}`).join(', ')); }
  console.log('헷갈린 짝(둘 다)', R.pairs.slice(0, 6).map((p) => `${p.a}↔${p.b} ${p.n}`).join(' | '));
  console.log('성질', R.sets.P.pairs.map((p) => `${p.a}↔${p.b} ${p.n}`).join(' | '));
  console.log('길', R.sets.G.pairs.map((p) => `${p.a}↔${p.b} ${p.n}`).join(' | '));
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
