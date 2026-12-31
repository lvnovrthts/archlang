// #171 셈: cases.mjs 의 108채를 조작 사전(ops.mjs)으로 센다. 모든 수는 이 파일이 낸다(손으로 적지 않는다).
import { cases, REASONS, STARTS, SIZES } from './cases.mjs';
import { OPS, OTHERS, OP_BY, BRANCHES } from './ops.mjs';

export function stats() {
  const C = cases();
  const N = C.length, offices = new Set(C.map((c) => c.office)).size;
  const per = {};
  for (const o of [...OPS, ...OTHERS]) per[o.name] = { n: 0, main: 0, offices: new Set(), why: {}, size: {}, use: {}, names: [], cards: new Set() };
  for (const c of C) for (const o of c.ops) {
    const p = per[o.op]; p.n++; if (o.main) p.main++; p.offices.add(c.office); p.cards.add(c.card);
    p.why[o.why] = (p.why[o.why] || 0) + 1; p.size[c.size] = (p.size[c.size] || 0) + 1; p.use[c.use] = (p.use[c.use] || 0) + 1; p.names.push(c.name);
  }
  const top = (obj, map, k = 2) => Object.entries(obj).filter(([key]) => key !== '?').sort((a, b) => b[1] - a[1]).slice(0, k).map(([key, v]) => `${map ? map[key] ?? key : key} ${v}`).join(', ');
  const branchOf = (name) => OP_BY[name].b;
  // 갈래마다
  const branch = {};
  for (const b of Object.keys(BRANCHES)) branch[b] = { inst: 0, bldg: 0, main: 0, ops: OPS.filter((o) => o.b === b).length, used: 0 };
  for (const c of C) { const bs = new Set(c.ops.map((o) => branchOf(o.op))); bs.forEach((b) => branch[b].bldg++); c.ops.forEach((o) => { branch[branchOf(o.op)].inst++; if (o.main) branch[branchOf(o.op)].main++; }); }
  for (const o of OPS) if (per[o.name].n) branch[o.b].used++;
  const inst = C.reduce((s, c) => s + c.ops.length, 0);
  const distinct = Object.values(per).filter((p) => p.n).length;
  const zero98 = OPS.filter((o) => o.status === '#98' && !per[o.name].n).map((o) => o.name);
  // 시작 도형
  const start = {}; for (const k of Object.keys(STARTS)) start[k] = { n: 0, byCard: { 1: 0, 2: 0, 3: 0, 4: 0 }, size: {} };
  for (const c of C) { start[c.start].n++; start[c.start].byCard[c.card]++; start[c.start].size[c.size] = (start[c.start].size[c.size] || 0) + 1; }
  const altDiff = C.filter((c) => c.alt && c.alt !== c.start);
  // 까닭
  const why = {}; for (const k of Object.keys(REASONS)) why[k] = { all: 0, main: 0 };
  for (const c of C) for (const o of c.ops) { why[o.why].all++; if (o.main) why[o.why].main++; }
  // 정돈 규칙 네 개
  const rules = ['선 맞춤', '어긋냄의 까닭', '주와 종', '큰 생각 하나'].map((name, i) => {
    const v = { Y: 0, N: 0, '-': 0, '?': 0 }; const no = [];
    for (const c of C) { v[c.flags[i]]++; if (c.flags[i] === 'N') no.push(c.name); }
    return { name, ...v, no };
  });
  const allFour = C.filter((c) => !c.flags.includes('N') && !c.flags.includes('?')).length;
  // 기우는 조작(D 갈래)이 둘 이상인 건물
  const multiD = C.filter((c) => new Set(c.ops.filter((o) => branchOf(o.op) === 'D').map((o) => o.op)).size >= 2);
  const mains = C.map((c) => c.ops.filter((o) => o.main).length);
  const oneMain = mains.filter((m) => m === 1).length;
  const opsPer = C.map((c) => c.ops.length), avgOps = opsPer.reduce((a, b) => a + b, 0) / N;
  // 함께 나온 짝
  const pairs = {};
  for (const c of C) { const s = [...new Set(c.ops.map((o) => o.op))].sort(); for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) { const k = `${s[i]} + ${s[j]}`; pairs[k] = (pairs[k] || 0) + 1; } }
  const pairList = Object.entries(pairs).sort((a, b) => b[1] - a[1]);
  // 자주 쓰이는데(5채 이상) 한 번도 함께 나오지 않은 짝과 기대값
  const freq = OPS.filter((o) => per[o.name].n >= 5).map((o) => o.name);
  const absent = [];
  for (let i = 0; i < freq.length; i++) for (let j = i + 1; j < freq.length; j++) {
    const k = [freq[i], freq[j]].sort().join(' + '); const exp = (per[freq[i]].n * per[freq[j]].n) / N;
    if (!pairs[k] && exp >= 0.9) absent.push([k, +exp.toFixed(1)]);
  }
  absent.sort((a, b) => b[1] - a[1]);
  // 갈래 짝
  const bpairs = {};
  for (const c of C) { const s = [...new Set(c.ops.map((o) => branchOf(o.op)))].sort(); for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) { const k = s[i] + s[j]; bpairs[k] = (bpairs[k] || 0) + 1; } }
  // 사전 표의 칸
  const dict = OPS.map((o) => { const p = per[o.name]; return { ...o, n: p.n, main: p.main, offices: p.offices.size, why: top(p.why, REASONS, 2) || '—', size: ['S', 'M', 'L'].filter((s) => p.size[s]).map((s) => `${SIZES[s]} ${p.size[s]}`).join(' · ') || '—', use: top(p.use, null, 2) || '—', names: p.names }; });
  const others = OTHERS.map((o) => ({ ...o, n: per[o.name].n, offices: per[o.name].offices.size, names: per[o.name].names }));
  const sizeN = { S: C.filter((c) => c.size === 'S').length, M: C.filter((c) => c.size === 'M').length, L: C.filter((c) => c.size === 'L').length };
  return { C, N, offices, per, branch, inst, distinct, zero98, start, altDiff, why, rules, allFour, multiD, oneMain, avgOps, pairList, absent, bpairs, dict, others, sizeN };
}
