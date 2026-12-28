// #156 칸 계산 v1: 막는 계산을 푸는 길을 알려 주는 계산으로 (ADR-0073 D-238 초안의 시험).
// 읽는 것: forms.mjs(칸 표 v1, 형식 61 의 꼭 필요한 것·기본값·거는 자리), inputs.json(#124 짝 1830 과 #136 v0 칸 표의 스냅숏).
// 규칙(점수를 재기 전에 정함. 우리 해석, 추정):
//   두 형식이 같이 건드리는 칸마다 값 모음이 겹치는지 본다. 겹치지 않으면 부딪침이고, 아래 차례로 푼다.
//   0. 한쪽이라도 기본값(D)이면: 이름 칸이면 기본값을 바꾼다(가능, 적어 둠). 치수 칸이면 치수 조정(조건부).
//   1. 둘 다 꼭 필요한 것(E)이고 둘 다 일부(P)에 걸리면: 자리 나누기(조건부).
//   2. (치수 칸에서 둘 다 E 면 치수로도 못 푼다.)
//   3. 다른 형식 더하기(BRIDGES)가 있으면: 조건부.
//   4. 남으면 막음. 이때는 왜 안 되는지(누가 어디를 무엇으로 요구하나)를 한 줄로 낸다.
//   짝의 값: 막음이 하나라도 있으면 막음, 아니면 조건부가 있으면 조건부, 아니면 함께.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLOT, FORM, FORMS, BRIDGES } from './forms.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const INPUT = JSON.parse(readFileSync(join(HERE, 'inputs.json'), 'utf8'));
export const pairKey = (x, y) => [x, y].sort().join(' | ');
export function fnv(s) { let h = 0x811c9dc5; for (const ch of Buffer.from(s, 'utf8')) { h ^= ch; h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
const inter = (a, b) => a.filter((x) => b.includes(x));
const short = (id) => id.split(':')[1];
// 받침이 있으면 a, 없으면 b (한글 끝 글자 기준)
const j = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? w + a : w + b; };
const vals = (v) => v.join('·');

function side(f, s) {
  if (f.E[s]) return { v: f.E[s][0], at: f.E[s][1], w: f.E[s][2], how: 'E' };
  if (f.D[s]) return { v: f.D[s], at: 'W', w: '', how: 'D' };
  return null;
}

export function compute(x, y) {
  const A = FORM[x], B = FORM[y];
  const steps = [];
  const slots = [...new Set([...Object.keys(A.E), ...Object.keys(A.D)])].filter((s) => B.E[s] || B.D[s]);
  for (const s of slots) {
    const a = side(A, s), b = side(B, s), ok = inter(a.v, b.v);
    const name = SLOT[s].name, dim = SLOT[s].dim;
    if (ok.length) { steps.push({ slot: s, step: a.how === 'E' && b.how === 'E' ? '맞물림' : '맞음', v: ok }); continue; }
    if (a.how === 'D' || b.how === 'D') {
      const [d, e, dx, ex] = a.how === 'D' ? [a, b, x, y] : [b, a, y, x];
      if (dim) steps.push({ slot: s, step: '치수 조정', verdict: '조건부', text: `${name}: ${short(dx)}의 기본값 '${vals(d.v)}'을 ${short(ex)}에 맞춰 '${vals(e.v)}'로 바꾼다` });
      else steps.push({ slot: s, step: '기본값 바꿈', verdict: '함께', text: `${name}: ${short(dx)}의 기본값 '${vals(d.v)}' 대신 ${short(ex)}의 '${vals(e.v)}'` });
      continue;
    }
    if (a.at === 'P' && b.at === 'P') {
      steps.push({ slot: s, step: '자리 나누기', verdict: '조건부', text: `${name}: ${j(short(x), '은', '는')} ${a.w}에(${vals(a.v)}), ${j(short(y), '은', '는')} ${b.w}에(${vals(b.v)}) 둔다` });
      continue;
    }
    const br = BRIDGES.find((g) => (g.form === x || g.form === y) && g.slots.includes(s) && g.via !== x && g.via !== y);
    if (br) { steps.push({ slot: s, step: '다른 형식 더하기', verdict: '조건부', via: br.via, text: `${name}: ${br.text}(${br.via} 더하기)` }); continue; }
    const whole = a.at === 'W' ? [x, a] : [y, b], other = a.at === 'W' ? [y, b] : [x, a];
    steps.push({ slot: s, step: '막음', verdict: '막음', text: `${name}: ${j(short(whole[0]), '은', '는')} ${whole[1].w}가 모두 '${j(vals(whole[1].v), "'이어야", "'여야")} 하는데 ${j(short(other[0]), '은', '는')} ${other[1].w}에 '${vals(other[1].v)}' 값을 요구한다` });
  }
  const vs = steps.map((t) => t.verdict).filter(Boolean);
  const verdict = vs.includes('막음') ? '막음' : vs.includes('조건부') ? '조건부' : '함께';
  const kind = verdict !== '함께' ? [...new Set(steps.filter((t) => t.verdict === verdict).map((t) => t.step))].join('·')
    : steps.some((t) => t.step === '기본값 바꿈') ? '기본값 바꿈' : steps.length ? '맞물림' : '상관없다';
  return { verdict, kind, steps, fix: steps.filter((t) => t.verdict && t.verdict !== '함께').map((t) => t.text) };
}

// ---------- #136 v0 계산(비교용, combo.mjs 의 compute 를 inputs.json 의 v0 칸 표로 다시 씀) ----------
const V0 = Object.fromEntries(INPUT.v0.forms.map((f) => [f.id, f]));
export function computeV0(x, y) {
  const A = V0[x], B = V0[y];
  const cons = (P) => ({ ...Object.fromEntries(Object.entries(P.n).map(([s, v]) => [s, { v, how: 'n' }])), ...Object.fromEntries(Object.entries(P.d).map(([s, v]) => [s, { v, how: 'd' }])) });
  const ca = cons(A), cb = cons(B);
  const shared = Object.keys(ca).filter((s) => cb[s]);
  const clash = [], mesh = [];
  for (const s of shared) {
    const ok = inter(ca[s].v, cb[s].v);
    if (!ok.length) clash.push({ slot: s, fix: A.fix[s] || B.fix[s] || '' }); else mesh.push(s);
  }
  if (clash.length && clash.every((c) => c.fix)) return { verdict: '조건부', clash: clash.map((c) => c.slot) };
  if (clash.length) return { verdict: '막음', clash: clash.map((c) => c.slot) };
  return { verdict: '함께', clash: [], kind: mesh.length ? '맞물림' : '상관없다' };
}

export const ALL = INPUT.pairs.map((p) => ({ ...p, v0: computeV0(...p.pair).verdict, v1: compute(...p.pair) }));
export const MAP = { 함께: '가능', 조건부: '조건부', 막음: '불가' };
export { FORMS, FORM, SLOT };
