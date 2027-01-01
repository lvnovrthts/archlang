// 표(cases.mjs)를 세어 본문에 넣을 수
import { CASES } from './cases.mjs';
const G = { 판다: ['파내기', '칸마다 파내기*', '창 물리기*'], 내민다: ['돌출창 내밀기*', '발코니 내밀기*', '덧붙이기', '처마 두르기*'], 부풀린다: ['부풀리기*', '겉 굽이기'], 아낀다: ['몇 개만 뚫기*', '한 면 막기*', '한 색 씌우기*'], 색: ['옆면 칠하기*'] };
const has = (c, g) => c.ops.findIndex((o) => G[g].includes(o.name)), n = (f) => CASES.filter(f).length;
export const cnt = {};
for (const g of Object.keys(G)) cnt[g] = n((c) => has(c, g) >= 0);
const all = CASES.flatMap((c) => c.ops), names = [...new Set(all.map((o) => o.name))];
cnt.ops = all.length; cnt.names = names.length; cnt.dict = names.filter((x) => !x.endsWith('*')).length; cnt.star = names.filter((x) => x.endsWith('*')).length;
cnt.first = n((c) => !c.ops[0].name.endsWith('*')); cnt.dictThenStar = n((c) => { const s = c.ops.findIndex((o) => o.name.endsWith('*')); return !c.ops[0].name.endsWith('*') && s > 0; });
cnt.back = n((c) => { const s = c.ops.findIndex((o) => o.name.endsWith('*')); return s >= 0 && c.ops.slice(s).some((o) => !o.name.endsWith('*')); });
cnt.depth = n((c) => has(c, '판다') >= 0 || has(c, '내민다') >= 0 || has(c, '부풀린다') >= 0);
cnt.both = n((c) => has(c, '판다') >= 0 && has(c, '내민다') >= 0); cnt.few = n((c) => has(c, '아낀다') >= 0 && (has(c, '판다') >= 0 || has(c, '내민다') >= 0 || has(c, '부풀린다') >= 0));
cnt.why = all.filter((o) => !o.why.includes('추정')).length; cnt.guess = all.length - cnt.why; cnt.att = n((c) => c.att === '볼륨'); cnt.num = n((c) => /\d/.test(c.depth));
export const uses = (name) => n((c) => c.ops.some((o) => o.name === name));
export const who = (g) => CASES.filter((c) => has(c, g) >= 0).map((c) => c.name);
