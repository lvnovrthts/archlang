// #101 단면 모형과 판정. 좌표는 m, y 위가 +. 한 칸 = 폭 24, 높이 18, 지면(GL) y = 4.
// 요소: S 판(윗면 꺾은선, g = 이어진 판 묶음), W 벽(중심선 아래 → 위), C 기둥, G 지면 꺾은선, O 유리·개구(roof 면 지붕 채광), V 실, Z 강조 영역, T 글자, A 화살표
export const GL = 4, H = 3.5, T = 0.3;
export const S = (p, o = {}) => ({ k: 'S', p, t: T, kind: 'floor', ...o });
export const R = (p, o = {}) => S(p, { kind: 'roof', ...o });
export const W = (p, o = {}) => ({ k: 'W', p, t: T, ...o });
export const C = (x, y0, y1, o = {}) => ({ k: 'C', x, y0, y1, ...o });
export const G = (p) => ({ k: 'G', p });
export const O = (p, o = {}) => ({ k: 'O', p, ...o });
export const V = (p) => ({ k: 'V', p });
export const Z = (p) => ({ k: 'Z', p });
export const Tx = (at, text, o = {}) => ({ k: 'T', at, text, ...o });
export const A = (p, o = {}) => ({ k: 'A', p, ...o });
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const flat = (x0, x1, y, o) => S([[x0, y], [x1, y]], o);
export const vw = (x, y0, y1, o) => W([[x, y0], [x, y1]], o);
export const ground = (x0 = 0, x1 = 24) => G([[x0, GL], [x1, GL]]);
// 상자: 층 n, 층고 h, 바닥 GL 부터. 맨 위는 지붕
export function box(x0, x1, n, { h = H, y0 = GL, roof = true } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(flat(x0, x1, y0 + i * h));
  if (roof) out.push(R([[x0, y0 + n * h], [x1, y0 + n * h]]));
  out.push(vw(x0, y0, y0 + n * h), vw(x1, y0, y0 + n * h));
  return out;
}
export const wave = (x0, x1, y, amp, waves, n = 48, phase = 0) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [r3(x), r3(y + amp * Math.sin(phase + (2 * Math.PI * waves * (x - x0)) / (x1 - x0)))]; });
export const r3 = (x) => Math.round(x * 1000) / 1000;

// ---- 판정 ----
const EPS = 1e-6;
const segs = (p) => p.slice(1).map((q, i) => [p[i], q]);
const slopeOf = ([[a, b], [c, d]]) => (Math.abs(c - a) < EPS ? Infinity : (d - b) / (c - a));
const collinear = (p) => p.length <= 2 || segs(p).every((s) => Math.abs(slopeOf(s) - slopeOf(segs(p)[0])) < 1e-6 || (slopeOf(s) === Infinity && slopeOf(segs(p)[0]) === Infinity));
// 판 하나: 수평 / 기울기 / 곡면. 벽 하나: 수직 / 기울기 / 곡면
export function shapeOf(e) {
  if (e.k === 'S') {
    if (e.p.every(([, y]) => Math.abs(y - e.p[0][1]) < EPS)) return '수평';
    return collinear(e.p) && !e.surface ? '기울기' : bends(e.p) || e.surface ? '곡면' : '꺾임';
  }
  if (e.k === 'W') {
    if (e.p.every(([x]) => Math.abs(x - e.p[0][0]) < EPS) && !e.surface) return '수직';
    return collinear(e.p) && !e.surface ? '기울기' : '곡면';
  }
  return null;
}
// 매끈하게 휘었나(꺾인 점이 넷 이상이면 곡면으로 본다)
const bends = (p) => segs(p).filter((s, i, a) => i && Math.abs(slopeOf(s) - slopeOf(a[i - 1])) > 1e-4)/* */.length >= 6;
// 원자로 적히나: 판은 수평, 벽은 수직, 한 판(묶음)의 높이 폭은 1.2 m 미만이어야 한다
export function missing(els) {
  const m = new Set();
  for (const e of els) {
    const s = shapeOf(e);
    if (e.k === 'S' && s !== '수평') m.add(s === '곡면' ? '곡면' : '기울기');
    if (e.k === 'W' && s !== '수직') m.add(s === '곡면' ? '곡면' : '기울기');
    if (e.shell) { m.add('곡면'); m.add('면 구분 없음'); }
  }
  const groups = new Map();
  for (const e of els.filter((x) => x.k === 'S' && x.kind === 'floor')) { const g = e.g ?? e; groups.set(g, [...(groups.get(g) ?? []), ...e.p.map((q) => q[1])]); }
  for (const ys of groups.values()) if (Math.max(...ys) - Math.min(...ys) >= 1.2) m.add('이어지는 바닥');
  const order = ['기울기', '곡면', '이어지는 바닥', '면 구분 없음'];
  return order.filter((x) => m.has(x));
}
// 계단 근사: 판 윗면을 수평 판으로 바꾸면 허용 오차 tol 안에 레벨이 몇 개 드나(오르내림 합 ÷ 2tol)
export function stepCount(p, tol = 0.05) {
  let v = 0;
  for (const [[, b], [, d]] of segs(p)) v += Math.abs(d - b);
  return Math.ceil(v / (2 * tol));
}
export const slopePct = (e) => Math.round(Math.max(...segs(e.p).map((s) => Math.abs(slopeOf(s)))) * 1000) / 10;
export const leanDeg = (e) => { const [[a, b], [c, d]] = [e.p[0], e.p.at(-1)]; return Math.round((Math.atan2(Math.abs(c - a), d - b) * 180) / Math.PI * 10) / 10; };

// ---- 형식 찾기 (시험 단면용) ----
const floors = (els) => els.filter((e) => e.k === 'S' && e.kind === 'floor');
const hz = (els) => floors(els).filter((e) => shapeOf(e) === '수평').map((e) => ({ y: e.p[0][1], x0: Math.min(e.p[0][0], e.p.at(-1)[0]), x1: Math.max(e.p[0][0], e.p.at(-1)[0]) }));
const levelsOf = (els) => [...new Set(hz(els).map((s) => r3(s.y)))].sort((a, b) => a - b);
const lenAt = (els, y) => hz(els).filter((s) => Math.abs(s.y - y) < 0.01).reduce((t, s) => t + s.x1 - s.x0, 0);
const extentAt = (els, y) => { const L = hz(els).filter((s) => Math.abs(s.y - y) < 0.01); return [Math.min(...L.map((s) => s.x0)), Math.max(...L.map((s) => s.x1))]; };
const fam = (els) => { const L = levelsOf(els).filter((y) => y >= GL - 0.01); if (!L.length) return L; const x0 = extentAt(els, L[0])[0]; return L.filter((y) => Math.abs(extentAt(els, y)[0] - x0) < 0.5); };
export const DETECT = {
  쌓기: (els) => { const L = levelsOf(els).filter((y) => y >= GL - 0.01); const n = new Map(); for (const y of L) { const k = extentAt(els, y).map(r3).join(','); n.set(k, (n.get(k) ?? 0) + 1); } return Math.max(0, ...n.values()) >= 3; },
  보이드: (els) => { const L = levelsOf(els); const gaps = L.map((y) => { const s = hz(els).filter((q) => Math.abs(q.y - y) < 0.01).sort((a, b) => a.x0 - b.x0); return s.slice(1).map((q, i) => [s[i].x1, q.x0]).filter(([a, b]) => b - a > 0.5); }); for (let i = 0; i < gaps.length; i++) for (let j = i + 1; j < gaps.length; j++) if (gaps[i].some(([a, b]) => gaps[j].some(([c, d]) => Math.min(b, d) - Math.max(a, c) > 0.5))) return true; return false; },
  물러남: (els) => { const L = fam(els).filter((y) => y > GL + 0.01); let n = 0; for (let i = 1; i < L.length; i++) if (lenAt(els, L[i]) < lenAt(els, L[i - 1]) - 0.5) n++; return n >= 2; },
  내밈: (els) => { const L = fam(els); let n = 0; for (let i = 1; i < L.length; i++) if (lenAt(els, L[i]) > lenAt(els, L[i - 1]) + 0.5) n++; return n >= 2; },
  필로티: (els) => lift(els).pilotis,
  선큰: (els) => els.some((e) => e.k === 'G' && e.p.some(([, y]) => y <= GL - 2)),
  '스킵 플로어': (els) => { const s = hz(els); return s.some((a) => s.some((b) => { const d = Math.abs(a.y - b.y) % H; return a !== b && a.x1 - a.x0 >= 3 && b.x1 - b.x0 >= 3 && d > 0.3 * H && d < 0.7 * H && (Math.abs(a.x1 - b.x0) < 6.5 || Math.abs(b.x1 - a.x0) < 6.5); })); },
  '경사 바닥': (els) => floors(els).some((e) => shapeOf(e) !== '곡면' && segs(e.p).some((q) => { const k = Math.abs(slopeOf(q)) * 100; return k >= 1 && k <= 35; })),
  '이어진 경사': (els) => { const gs = new Map(); for (const e of floors(els)) if (shapeOf(e) !== '곡면') { const g = e.g ?? e; gs.set(g, [...(gs.get(g) ?? []), ...e.p.map((q) => q[1])]); } return [...gs.values()].some((ys) => Math.max(...ys) - Math.min(...ys) >= 3); },
  '물결 바닥': (els) => floors(els).some((e) => shapeOf(e) === '곡면'),
  '기울어진 벽': (els) => els.some((e) => e.k === 'W' && shapeOf(e) !== '수직'),
  '지붕 채광': (els) => els.some((e) => e.k === 'O' && e.roof),
};
// 들어 올림(#89: 1층 바닥 < 2층의 절반)과 필로티(격자 기둥이 비운 1층을 받친다)
export const inScope = (els, x0, x1) => els.filter((e) => { const xs = e.p ? e.p.map((q) => q[0]) : e.outer ? e.outer.map((q) => q[0]) : e.x !== undefined ? [e.x] : e.at ? [e.at[0]] : []; if (!xs.length) return e.k === 'G'; const m = (Math.min(...xs) + Math.max(...xs)) / 2; return e.k === 'G' || (m >= x0 && m <= x1); });
export const detect = (els) => Object.keys(DETECT).filter((k) => DETECT[k](els));
export function lift(els) {
  const L = levelsOf(els).filter((y) => y >= GL - 0.01);
  const l1 = lenAt(els, L[0]) * (Math.abs(L[0] - GL) < 0.01 ? 1 : 0), l2 = lenAt(els, L.find((y) => y > GL + 0.01) ?? L[0]);
  const ground = Math.abs(L[0] - GL) < 0.01 ? l1 : 0;
  const cols = els.filter((e) => e.k === 'C' && e.y0 <= GL + 0.01).map((e) => e.x).sort((a, b) => a - b);
  const sp = cols.slice(1).map((x, i) => r3(x - cols[i]));
  const grid = cols.length >= 3 && sp.every((d) => Math.abs(d - sp[0]) < 0.01);
  const ratio = l2 ? r3(ground / l2) : 1;
  return { ratio, raised: ratio < 0.5, grid, cols: cols.length, pilotis: ratio < 0.5 && grid };
}
