// #99 부분 정의 셋을 #68 의 다섯 칸으로 적고 작은 펼치기로 시험한다. 원자 목록은 ADR-0030, 구성원 ID = 부분 ID + 역할
const atom = (id, kind, o = {}) => ({ id, kind, ...o });

export function hall(P, { n = 8, w = 12, d = 12, doorW = 0.9 } = {}) {
  const a = [atom(`${P}.space`, '실', { w, d }), ...['s', 'e', 'n', 'w'].map((k) => atom(`${P}.w.${k}`, '벽'))];
  for (let i = 0; i < n; i++) a.push(atom(`${P}.door.${i}`, '문', { w: doorW }));
  return { atoms: a, inv: { '문 셋 이상': n >= 3, '긴 변 ÷ 짧은 변 < 3': Math.max(w, d) / Math.min(w, d) < 3 } };
}
export function lobby(P, { w = 12, d = 8, air = 2.4, lifts = 2 } = {}) {
  const a = [atom(`${P}.air`, '실', { d: air }), atom(`${P}.space`, '실', { w, d }), ...['s', 'e', 'w', 'in'].map((k) => atom(`${P}.w.${k}`, '벽')), atom(`${P}.door.out`, '문'), atom(`${P}.door.in`, '문'), atom(`${P}.e.lift`, '가상 경계'), atom(`${P}.lift`, '실', { w: lifts * 2.2 })];
  const depth = { 전실: 1, 로비: 2, 승강장: 3 };
  return { atoms: a, depth, inv: { '바깥에서 문 둘을 지나 로비': depth.로비 === 2, '전실 깊이 < 로비 깊이': air < d, '로비에서 승강장이 트임': a.some((x) => x.kind === '가상 경계') } };
}
export function atrium(P, { from = 1, to = 4, w = 8, d = 8, ring = 2 } = {}) {
  const a = [atom(`${P}.void`, '실', { from, to }), atom(`${P}.sky`, '개구부', { at: `지붕` }), atom(`${P}.sky.glass`, '창')];
  for (let L = from + 1; L <= to; L++) {
    a.push(atom(`${P}.hole.${L}`, '개구부', { w, d }), atom(`${P}.ring.${L}`, '실', { hole: true, w: ring }));
    for (const k of ['s', 'e', 'n', 'w']) a.push(atom(`${P}.rail.${L}.${k}`, '난간'));
  }
  const holes = a.filter((x) => x.id.includes('.hole.'));
  return { atoms: a, inv: { '두 층 이상': to - from >= 1, '개구부가 모두 같은 자리': new Set(holes.map((h) => `${h.w}x${h.d}`)).size === 1, '뚫린 층마다 난간 네 줄': a.filter((x) => x.kind === '난간').length === 4 * (to - from), '빛이 위에서 듦': a.some((x) => x.kind === '창') } };
}
export const diff = (a, b) => { const A = new Set(a.atoms.map((x) => x.id)), B = new Set(b.atoms.map((x) => x.id)); return { keep: [...A].filter((x) => B.has(x)).length, add: [...B].filter((x) => !A.has(x)).length, drop: [...A].filter((x) => !B.has(x)).length }; };
export const count = (p) => Object.entries(p.atoms.reduce((s, x) => ({ ...s, [x.kind]: (s[x.kind] ?? 0) + 1 }), {})).map(([k, n]) => `${k} ${n}`).join(', ');
