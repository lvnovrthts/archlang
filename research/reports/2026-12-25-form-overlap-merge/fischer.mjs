// #124 피셔 하우스 한 채에 네 갈래 형식 기록(ADR-0042 꼴: 형식 이름 + 범위)을 여러 줄 적고, 합친 표로 검사한다.
// 치수와 자리는 #106 log.mjs(FISHER)에서 가져온다. 형식 이름 붙이기는 우리 일이다(grade 칸).
import { FT } from '../2026-12-21-axis-order-forms/log.mjs';
import { NODES, verdictOf, node } from './merge.mjs';

export const A = 25.5 * FT, LW = 28.5 * FT, LD = 23.5 * FT; // #106 C1·C2
export const O2 = [4.6, A - 0.9]; // #106 F3 (근사, #106 C46 추정)
const c = Math.SQRT1_2;
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k];
const U = [c, c], V = [-c, c];
export const S1 = [[0, 0], [A, 0], [A, A], [0, A]];
export const S2 = [O2, add(O2, U, LW), add(add(O2, U, LW), V, LD), add(O2, V, LD)];
// 겹친 칸(현관): S2 의 남쪽 모서리가 S1 북벽 안으로 0.9 m 든다
const t = 0.9 / c;
export const HALL = [O2, add(O2, U, t), add(O2, V, t)];
export const LEVELS = { B: -4.27, L0: 0, L1: 2.9, R: 6.4 }; // #106 F6

// 범위 나무: 건물 ⊃ S1 ⊃ S1 면, 건물 ⊃ S2 ⊃ S2 면
export const PARENT = { S1: '건물', S2: '건물', 'S1 면': 'S1', 'S2 면': 'S2', 건물: null };
const up = (s) => { const out = []; for (let x = s; x; x = PARENT[x]) out.push(x); return out; };
export const SCOPE_NAME = { 건물: '건물', S1: '침실동 S1', S2: '거실동 S2', 'S1 면': '침실동 바깥 면', 'S2 면': '거실동 바깥 면' };

// 기록 줄. grade = 이 줄(형식 이름 + 범위)의 등급. 기억에만 기댄 줄은 추정이다.
export const LINES = [
  { id: 'K1', br: '매스', f: '맞물리기', scope: '건물', grade: '추정', basis: '#106 C3·F5: 두 입방체가 45° 로 이어지고 거실동 모서리가 침실동 안으로 든다. 맞물리기는 #98 유형 33개 중 하나(겹침 표 13개 밖)' },
  { id: 'K2', br: '평면', f: '돌려 맞댐', scope: '건물', grade: '원문확인', basis: '#106 log.mjs FORMS K1 이 이 이름과 범위로 적었다(평면 겹침 표 13개 밖)' },
  { id: 'K3', br: '단면', f: '쌓기', scope: 'S1', grade: '추정', basis: '#106 F7: 침실동을 L0~L1, L1~R 두 층으로 쪼갠다. 이름 붙이기는 우리 일' },
  { id: 'K4', br: '단면', f: '이중 층고', scope: 'S2', grade: '2차자료', basis: '#106 C4(거실동 천장 18 ft)와 K2(두 층 높이 한 칸, 범위 S2)' },
  { id: 'K5', br: '평면', f: '열린 한 칸', scope: 'S2', grade: '추정', basis: '기억: 거실동은 칸막이 없는 한 칸이다. 원문 접속 불가로 확인하지 못했다' },
  { id: 'K6', br: '입면', f: '낱창 벽', scope: 'S1 면', grade: '추정', basis: '기억: 침실동 면은 판 벽에 창을 낸다. 원문 접속 불가' },
  { id: 'K7', br: '입면', f: '깊은 창', scope: 'S2 면', grade: '추정', basis: '기억: 거실동 창가에 앉는 자리가 든 깊은 창. 원문 접속 불가' },
];
// 검사기 시험용 줄(피셔 하우스의 사실이 아니다): 거실동 면에 온 유리를 더해 본다
export const TEST_LINE = { id: 'T1', br: '입면', f: '온 유리', scope: 'S2 면', grade: '추정', basis: '시험 줄. 검사기가 막는 짝을 잡는지 본다' };

const inTable = (l) => NODES.some((n) => n.id === node(l.br, l.f));
// 두 줄이 만나는가: 가장 작은 범위(ADR-0056) = 한 범위가 다른 범위를 품을 때만 만나고, 판정 자리는 작은 쪽이다.
// coarse = 모두 건물 하나로 뭉쳐 본다(#103 의 층 판정과 같은 거친 셈).
export function meet(a, b, coarse = false) {
  if (coarse) return '건물';
  if (up(a.scope).includes(b.scope)) return a.scope;
  if (up(b.scope).includes(a.scope)) return b.scope;
  return null;
}
export function judge(a, b) {
  if (!inTable(a) || !inTable(b)) return '표 밖';
  const v = verdictOf(node(a.br, a.f), node(b.br, b.f));
  if (a.br !== b.br) return v === '빈' ? '갈래 사이 빈' : v;
  return v === '빈' ? '갈래 안 빈' : v;
}
export function check(lines, coarse = false) {
  const out = [];
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const at = meet(lines[i], lines[j], coarse);
    if (!at) continue;
    out.push({ a: lines[i].id, b: lines[j].id, at, forms: [`${lines[i].br} ${lines[i].f}`, `${lines[j].br} ${lines[j].f}`], result: judge(lines[i], lines[j]) });
  }
  return out;
}
export const count = (res) => res.reduce((t, r) => ({ ...t, [r.result]: (t[r.result] || 0) + 1 }), {});
