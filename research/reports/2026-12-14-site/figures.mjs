#!/usr/bin/env node
// #60 대지 정의서 v0.1: 시험 장면(#43 의 가상 경사 대지를 두 필지로 나눔)에서
// 대지 경계·대지면적을 필지에서 파생하고, 해발 데이텀 → GL → 1층 FL 의 높이 사슬과
// 바깥 실의 소속 규칙(바닥이 정한다)을 검사한다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 좌표는 m, x 동쪽, y 북쪽(위 +). 높이는 가상 해발(m).
// 사용법: node research/reports/2026-12-14-site/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-14-site
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;
const f2 = (v) => r2(v).toFixed(2);
const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const checks = [];
function check(name, expected, got, pass) {
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 도형 도우미 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; // 반시계
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role, label, labelAt) => ({ kind: 'polyline', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const txt = (at, text, o = {}) => ({ kind: 'text', at, text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const dot = (at, role) => ({ kind: 'dot', at, ...(role ? { role } : {}) });
const dim = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, ...(text !== undefined ? { text } : {}) });
const arrow = (points, role, text, textAt) => ({ kind: 'arrow', points, role, ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
const box = (x, y, w, h, label, role = 'mass') => poly(rect(x, y, x + w, y + h), role, label, [x + w / 2, y + h / 2]);
const shift = (s, dx, dy) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  if (o.textAt) o.textAt = m(o.textAt);
  return o;
};
const S = (shapes, dx, dy) => shapes.map((s) => shift(s, dx, dy));
const closed = (pts) => [...pts, pts[0]];

// ---------- 기하 ----------
const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const inside = (p, P) => { // 짝홀 규칙
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
// 반평면 자르기: n·(p − o) ≥ 0 인 쪽을 남긴다
function clipHalf(P, o, n) {
  const f = (p) => n[0] * (p[0] - o[0]) + n[1] * (p[1] - o[1]);
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], fa = f(a), fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
  }
  return out;
}
// 두 필지가 변 하나를 공유할 때 합집합 윤곽: 공유 변을 지우고 잇는다(시험용. 일반 합집합은 엔진의 일)
function unionShared(A, B) {
  const key = (p) => `${p[0]},${p[1]}`;
  const n = A.length, m = B.length;
  for (let i = 0; i < n; i++) {
    const a0 = A[i], a1 = A[(i + 1) % n];
    for (let j = 0; j < m; j++) {
      const b0 = B[j], b1 = B[(j + 1) % m];
      if (key(a0) === key(b1) && key(a1) === key(b0)) {
        const out = [];
        for (let k = 0; k < n; k++) out.push(A[(i + 1 + k) % n]); // a1 … a0
        for (let k = 2; k < m; k++) out.push(B[(j + k) % m]);     // b1(=a0) 다음부터 b0(=a1) 앞까지
        // 한 직선 위 점 지우기
        return out.filter((p, k) => {
          const q = out[(k - 1 + out.length) % out.length], r = out[(k + 1) % out.length];
          return Math.abs((p[0] - q[0]) * (r[1] - q[1]) - (p[1] - q[1]) * (r[0] - q[0])) > 1e-9;
        });
      }
    }
  }
  throw new Error('공유 변 없음');
}
// 표고점 → 평면 맞춤(최소제곱). v0.1 의 지형 보간. TIN 은 다음 카드.
function fitPlane(pts) {
  let Sx = 0, Sy = 0, Sxx = 0, Sxy = 0, Syy = 0, Sz = 0, Sxz = 0, Syz = 0;
  const N = pts.length;
  for (const [x, y, z] of pts) { Sx += x; Sy += y; Sxx += x * x; Sxy += x * y; Syy += y * y; Sz += z; Sxz += x * z; Syz += y * z; }
  const M = [[N, Sx, Sy], [Sx, Sxx, Sxy], [Sy, Sxy, Syy]], v = [Sz, Sxz, Syz];
  const det = (A) => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
  const D = det(M);
  const col = (k) => M.map((row, i) => row.map((c, j) => (j === k ? v[i] : c)));
  const [a, b, c] = [0, 1, 2].map((k) => det(col(k)) / D);
  return (x, y) => a + b * x + c * y;
}
// 둘레 가중평균(건축법 시행령 제119조②의 계산을 평면 지형·직선 변에서): 변마다 중점 높이 × 길이
function perimeterMean(P, z) {
  let s = 0, L = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    s += z((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) * l; L += l;
  }
  return s / L;
}

// =====================================================================
// 시험 장면 (가상 대지. #43 site.json 의 필지를 두 필지로 나눴다. 실제 필지가 아니다)
// =====================================================================
const P1a = [[0, 0], [25, 0], [25.5, 15], [-0.5, 14.5]];        // 남쪽 필지
const P1b = [[-0.5, 14.5], [25.5, 15], [26, 30], [-1, 29]];     // 북쪽 필지
const ROADS = [
  { id: 'R-남', a: [0, 0], b: [25, 0], width: 8, front: true },  // 전면도로
  { id: 'R-북', a: [26, 30], b: [-1, 29], width: 3 },            // 골목
];
const REQ_W = 4;                                               // 소요 너비(건축법 제2조①11, #43 C20 의 계산)
const SPOTS = [[0, 0], [25, 0], [26, 30], [-1, 29], [12, 14]].map(([x, y]) => [x, y, r2(32 + 0.02 * x + 0.2 * y)]); // 표고점(가상)
const FOOT = rect(6, 5, 20, 18);                               // 건물 L1 판 윤곽 = 건물 바닥 윤곽
const LEVELS = [{ id: 'L1', z: 0 }, { id: 'L2', z: 3.5 }, { id: 'L3', z: 7.0 }, { id: 'RF', z: 10.5 }];
const TOP = 10.8;                                              // 건물 꼭대기(FL 위)
const STEP = 0.15;                                             // GL 레벨의 step(FL − GL)
const D1 = [12.5, 5];                                          // 주출입 문 D1 이 외벽 바깥 면과 만나는 점(남쪽)

// ---------- 질문 1: 경계와 대지면적 ----------
const boundary = unionShared(P1a, P1b);
const aA = area(P1a), aB = area(P1b), aU = area(boundary);
check('K1 대지 경계 = 필지 P1a ∪ P1b (공유 변 제거), 꼭짓점 넷', '4점, 면적 = 두 필지 합', `${boundary.length}점, ${f1(aU)} = ${f1(aA)} + ${f1(aB)}`, boundary.length === 4 && near(aU, aA + aB));
const crosses = FOOT.some((p) => inside(p, P1a)) && FOOT.some((p) => inside(p, P1b));
check('K2 건물 윤곽이 두 필지에 걸침 → 합친 땅이 한 대지(시행령 제3조①1)', '걸침', crosses ? '걸침' : '한 필지 안', crosses);
// 건축선: 골목(너비 3 < 4)은 중심선에서 2 물러남 = 대지 경계에서 (4 − 3)/2 = 0.5 안쪽
const nb = ROADS[1];
const ex = nb.b[0] - nb.a[0], ey = nb.b[1] - nb.a[1], eL = Math.hypot(ex, ey);
const nIn = [-ey / eL, ex / eL];                               // 반시계 윤곽의 왼쪽 = 대지 안쪽
const setback = (REQ_W - nb.width) / 2;
const sbO = [nb.a[0] + nIn[0] * setback, nb.a[1] + nIn[1] * setback];
const legal = clipHalf(boundary, sbO, nIn);                    // 건축선 안쪽 = 대지면적 다각형
const aLegal = area(legal);
check('K3 건축선 후퇴 0.50(골목 3m) → 대지면적', '753.5 (#43 과 같음)', f1(aLegal), near(Math.round(aLegal * 10) / 10, 753.5));
check('K4 건물 윤곽이 건축선 안쪽(건축 가능 영역)에 있음', '안', FOOT.every((p) => inside(p, legal)) ? '안' : '밖', FOOT.every((p) => inside(p, legal)));

// ---------- 질문 2: 높이 사슬 ----------
const zT = fitPlane(SPOTS);
check('K5 표고점 5개 → 평면 맞춤, D1 바깥 지반', '33.25', f2(zT(...D1)), near(zT(...D1), 33.25, 1e-6));
// datum = 건물 ±0(L1 FL)의 해발. 입력이되 기본값 = 주출입 바깥 지반 + step (주출입 기준 평탄화)
const datumOf = (entrance) => (entrance ? zT(...entrance) : zT(0, 0)) + STEP;
const chain = (datum, entrance) => {
  const ground = entrance ? zT(...entrance) : zT(0, 0);
  const glRel = LEVELS[0].z - STEP;                            // GL 레벨의 elevation(±0 기준) = FL − step
  return { datum, glRel, glAbs: datum + glRel, flAbs: datum, ground, grading: datum + glRel - ground };
};
const cS = chain(datumOf(D1), D1);
check('K6 주출입 남: datum 기본값 = 33.25 + 0.15, GL elevation = −0.15', 'datum 33.40, GL −0.15(해발 33.25), 평탄화 0', `datum ${f2(cS.datum)}, GL ${f2(cS.glRel)}(해발 ${f2(cS.glAbs)}), 평탄화 ${f2(cS.grading)}`, near(cS.datum, 33.4) && near(cS.glRel, -0.15) && near(cS.grading, 0));
const D1n = [12.5, 18];
const cN = chain(datumOf(D1n), D1n);
check('K7 주출입을 북쪽 벽으로 옮김: datum 이 따라 오르고 레벨 레코드는 그대로', 'datum 36.00, GL −0.15', `datum ${f2(cN.datum)}, GL ${f2(cN.glRel)}`, near(cN.datum, 36.0) && near(cN.glRel, -0.15));
const c0 = chain(datumOf(null), null);
const footMin = Math.min(...FOOT.map((p) => zT(...p))), footMax = Math.max(...FOOT.map((p) => zT(...p)));
check('K8 주출입 없음: GL = 대지 원점 지반 32.00, FL 32.15 는 건물 둘레 지반보다 낮음 → 경고', `FL 32.15 < 둘레 최저 ${f2(footMin)}`, `FL ${f2(c0.datum)}`, near(c0.datum, 32.15) && c0.datum < footMin);
const cO = chain(33.0, D1);
check('K9 datum 을 33.00 으로 덮어씀: 주출입에서 절토 0.40 (평탄화 = GL 해발 − 지반)', '−0.40', f2(cO.grading), near(cO.grading, -0.4));
const legalSurf = perimeterMean(FOOT, zT);
check('K10 법령 지표면(둘레 가중평균)은 주출입·datum 과 무관한 파생값', '34.56 (네 경우 같음)', f2(legalSurf), near(legalSurf, 34.56));

// ---------- 질문 3: 바깥 실의 소속 ----------
// 소속 규칙(작업 가설 H-60-3): 실의 기준점이 그 레벨의 판 위에 있으면 층, 아니면(지반 위) 대지. 대지 경계 밖이면 오류.
const SLABS = { L1: [FOOT], L2: [FOOT, rect(9, 3.5, 16, 5)], RF: [FOOT] }; // L2 는 판 base + adds(노대)
function owner(sp) {
  if (!inside(sp.ref, boundary)) return 'error:대지 밖';
  const onSlab = (SLABS[sp.level] || []).some((P) => inside(sp.ref, P));
  return onSlab ? `storey:${sp.level}` : 'site';
}
const SPACES = [
  { id: 'S1', name: '거실(실내)', level: 'L1', ref: [13, 11] },
  { id: 'Y1', name: '앞마당', level: 'L1', ref: [13, 2.5], outline: rect(4, 1, 22, 5) },
  { id: 'Y2', name: '뒷마당·주차', level: 'L1', ref: [12, 22.5], outline: rect(2, 19, 23, 26) },
  { id: 'B1', name: '노대', level: 'L2', ref: [12.5, 4.25], outline: rect(9, 3.5, 16, 5) },
  { id: 'R1', name: '옥상광장', level: 'RF', ref: [13, 11] },
  { id: 'X1', name: '도로 위(잘못 놓음)', level: 'L1', ref: [13, -3] },
];
const own = Object.fromEntries(SPACES.map((s) => [s.id, owner(s)]));
check('K11 소속: 실내 S1 → 층 L1, 앞마당 Y1·뒷마당 Y2 → 대지, 노대 B1 → 층 L2, 옥상광장 R1 → 층 RF', 'storey:L1 / site / site / storey:L2 / storey:RF', ['S1', 'Y1', 'Y2', 'B1', 'R1'].map((k) => own[k]).join(' / '), own.S1 === 'storey:L1' && own.Y1 === 'site' && own.Y2 === 'site' && own.B1 === 'storey:L2' && own.R1 === 'storey:RF');
check('K12 대지 경계 밖에 놓인 바깥 실 → 오류', 'error:대지 밖', own.X1, own.X1 === 'error:대지 밖');
// 노대 B1 은 평면에서 Y1 위에 겹치지만 레벨이 달라 L1 의 대지 face 를 나누지 않는다
const aFoot = area(FOOT), aY1 = area(SPACES[1].outline), aY2 = area(SPACES[2].outline);
const siteRest = aU - aFoot - aY1 - aY2;
const okDisjoint = !inside(SPACES[1].ref, FOOT) && !inside(SPACES[2].ref, FOOT) && SPACES[1].outline.every((p) => inside(p, boundary)) && SPACES[2].outline.every((p) => inside(p, boundary));
check('K13 L1 대지 face = 경계 − 건물 윤곽 − 바깥 실, 나머지는 대지 자신(실 아님)', `${f1(aU - aFoot)} − ${f1(aY1)} − ${f1(aY2)}`, `나머지 ${f1(siteRest)}`, okDisjoint && near(siteRest, aU - aFoot - aY1 - aY2));

// =====================================================================
// 도판
// =====================================================================
// F1 대응도
const F1 = [
  box(5.6, 4.2, 3.8, 1.8, '대지 (공간 원자)', 'zone'),
  txt([2.3, 9.55], '원본 칸', { size: 's' }),
  box(0.2, 7.8, 4.2, 1.1, '필지 목록'),
  box(0.2, 6.4, 4.2, 1.1, '도로 변 · 너비'),
  box(0.2, 5.0, 4.2, 1.1, '표고점'),
  box(0.2, 3.6, 4.2, 1.1, 'datum (해발)'),
  box(0.2, 2.2, 4.2, 1.1, 'geo (CRS·원점)'),
  box(0.2, 0.8, 4.2, 1.1, '용도지역 · 지정선'),
  txt([12.7, 9.55], '이어지는 원자', { size: 's' }),
  box(10.6, 7.8, 4.2, 1.1, '레벨 GL', 'ghost'),
  box(10.6, 6.4, 4.2, 1.1, '문 (주출입)', 'ghost'),
  box(10.6, 5.0, 4.2, 1.1, '실 (바깥 실)', 'ghost'),
  box(10.6, 3.6, 4.2, 1.1, '판 L1 (건물 윤곽)', 'ghost'),
  box(10.6, 2.2, 4.2, 1.1, '난간 · 울타리', 'ghost'),
  ...[8.35, 6.95, 5.55, 4.15, 2.75, 1.35].map((y) => arrow([[4.4, y], [5.6, 4.6 + (y - 1.35) * 0.18]], 'accent')),
  arrow([[9.4, 5.7], [10.6, 8.35]], 'note'),
  arrow([[10.6, 6.95], [9.4, 5.5]], 'note'),
  arrow([[9.4, 5.1], [10.6, 5.55]], 'note'),
  arrow([[10.6, 4.15], [9.4, 4.7]], 'note'),
  arrow([[10.6, 2.75], [9.4, 4.4]], 'note'),
  txt([7.5, 3.4], 'boundary = ∪ 필지', { size: 's' }),
  txt([7.5, 2.8], '대지면적 · 지표면 = 파생', { size: 's' }),
  txt([7.5, 0.9], 'IFC: IfcSite', { size: 's', role: 'note' }),
  txt([7.5, 0.35], 'RefElevation · MapConversion', { size: 's', role: 'note' }),
];

// F2 시험 장면 평면
const contour = (z) => { const y = (x) => (z - 32 - 0.02 * x) / 0.2; return [[-1, r2(y(-1))], [26, r2(y(26))]]; };
const F2raw = [
  poly([[0, -4], [25, -4], [25, 0], [0, 0]], 'ghost', 'R-남 도로 8m', [12.5, -2]),
  poly([[-1, 29], [26, 30], [26, 32], [-1, 31]], 'ghost', 'R-북 골목 3m', [12.5, 31]),
  poly(boundary, 'space'),
  ...[33, 34, 35, 36, 37].map((z) => pl(contour(z), 'note')),
  ...[33, 35, 37].map((z) => txt([24.2, r2((z - 32 - 0.02 * 24.2) / 0.2) + 0.5], `${z}`, { size: 's', role: 'note' })),
  poly(SPACES[1].outline, 'zone', 'Y1 앞마당', [14.5, 2.3]),
  poly(SPACES[2].outline, 'zone', 'Y2 뒷마당', [12.5, 22.5]),
  poly(FOOT, 'mass', '건물 (L1 판)', [13, 13]),
  pl(closed(FOOT), 'beyond'),
  poly(SPACES[3].outline, 'ghost'),
  txt([12.5, 6.4], 'B1 노대 (L2)', { size: 's', role: 'note' }),
  pl([[-0.5, 14.5], [25.5, 15]], 'ghost'),
  txt([2.8, 15.5], 'P1a | P1b', { size: 's', role: 'note' }),
  pl(closed(boundary), 'accent'),
  pl([[r2(sbO[0]), r2(sbO[1])], [r2(sbO[0] + ex), r2(sbO[1] + ey)]], 'axis'),
  txt([19.5, 28.2], '건축선 −0.50', { size: 's' }),
  dot(D1, 'accent'),
  txt([7.6, 5.7], 'D1 주출입', { size: 's', role: 'accent' }),
  dot([0, 0], 'accent'),
  txt([0.6, -0.9], '원점', { size: 's', anchor: 'start' }),
  arrow([[28, 24], [28, 28]], 'note', 'N', [28, 29]),
];
const F2 = S(F2raw, 3, 5);

// F3 경계 파생 (네 칸)
const pan = (shapes) => S(shapes, 2, 2.2);
const F3a = pan([poly(P1a, 'space', 'P1a', [12.5, 7]), poly(P1b, 'space', 'P1b', [12.5, 25]), pl(closed(P1a), 'beyond'), pl(closed(P1b), 'beyond'), poly(FOOT, 'mass'), pl(closed(FOOT), 'beyond'), txt([13, 11.5], '건물이 걸침', { size: 's', role: 'note' })]);
const F3b = pan([poly(boundary, 'space'), pl([[-0.5, 14.5], [25.5, 15]], 'ghost'), pl(closed(boundary), 'accent'), txt([12.5, 14], `${f1(aU)} ㎡`, { role: 'accent' })]);
const F3c = pan([poly(boundary, 'ghost'), poly(legal, 'space'), pl(closed(legal), 'accent'), pl([[-1, 29], [26, 30]], 'beyond'), txt([12.5, 14], `${f1(aLegal)} ㎡`, { role: 'accent' }), txt([12.5, 26.5], '−0.50', { size: 's' })]);
const F3d = pan([poly(legal, 'space'), pl(closed(legal), 'beyond'), poly(FOOT, 'mass'), pl(closed(FOOT), 'beyond'), dot(D1, 'accent'), txt([13, 11.5], '안', { size: 's', role: 'accent' }), pl([[0, 0], [25, 0]], 'accent'), txt([12.5, 2.0], '접도 25.0 ≥ 2', { size: 's' })]);

// F4 높이 사슬 단면 (x = 12.5 에서 남북으로 자름). 가로 = y, 세로 = 해발 − 30
const Z0 = 31;
const ground = (y) => zT(12.5, y);
function section(c, entY, opts = {}) {
  const yA = -1, yB = 23;
  const terr = [[yA, r2(ground(yA) - Z0)], [yB, r2(ground(yB) - Z0)]];
  const fl = c.datum - Z0;
  const sh = [
    poly([[yA, 0], ...terr, [yB, 0]], 'mass'),
    pl(terr, 'cut'),
    pl(closed([[5, r2(fl - 0.3)], [18, r2(fl - 0.3)], [18, r2(fl + TOP)], [5, r2(fl + TOP)]]), 'beyond'),
    ...LEVELS.slice(1).map((L) => pl([[5, r2(fl + L.z)], [18, r2(fl + L.z)]], 'beyond')),
    pl([[yA, r2(fl)], [yB, r2(fl)]], 'axis'),
    txt([yB - 0.3, r2(fl + 0.45)], `FL ${f2(c.datum)}`, { size: 's', anchor: 'end' }),
    pl([[yA, r2(c.glAbs - Z0)], [5, r2(c.glAbs - Z0)]], 'accent'),
    txt([yA + 0.3, r2(c.glAbs - Z0 - 0.9)], `GL ${f2(c.glAbs)}`, { size: 's', anchor: 'start', role: 'accent' }),
    pl([[5, r2(legalSurf - Z0)], [18, r2(legalSurf - Z0)]], 'ghost'),
    txt([15.5, r2(legalSurf - Z0 + 0.45)], `지표면 ${f2(legalSurf)}`, { size: 's', role: 'note' }),
    txt([5.5, r2(fl + 0.5)], 'L1', { size: 's', anchor: 'start' }),
  ];
  if (entY !== null) sh.push(dot([entY, r2(c.ground - Z0)], 'accent'));
  if (opts.note) sh.push(txt([11.5, r2(fl + TOP + 0.8)], opts.note, { size: 's', role: 'note' }));
  return S(sh, 2.5, 0.5);
}
const F4a = section(cS, 5);
const F4b = section(cN, 18);
const F4c = section(c0, null, { note: 'FL < 둘레 지반: 경고' });
const F4d = section(cO, 5, { note: `주출입 절토 ${f2(-cO.grading)}` });

// F5 바깥 실의 소속 (네 칸 단면, 같은 축척)
const earth = (x0, x1) => poly([[x0, -1.2], [x1, -1.2], [x1, 0], [x0, 0]], 'mass');
const slabBand = (x0, x1, z) => poly([[x0, r2(z - 0.25)], [x1, r2(z - 0.25)], [x1, z], [x0, z]], 'cut');
const wallBand = (x, z0, z1) => poly([[x, z0], [x + 0.25, z0], [x + 0.25, z1], [x, z1]], 'cut');
const F5a = [earth(0, 8), slabBand(4.5, 8, 0.3), wallBand(4.5, 0.05, 3.6), poly([[0.4, 0], [4.5, 0], [4.5, 2.4], [0.4, 2.4]], 'zone'), txt([2.45, 1.3], 'Y1'), txt([2.45, 3.4], '→ 대지', { role: 'accent' }), txt([6.3, 1.6], 'S1 → 층 L1', { size: 's' })];
const F5b = [earth(0, 8), slabBand(0, 2.5, 0.3), slabBand(5.5, 8, 0.3), wallBand(2.25, 0.05, 3.6), wallBand(5.5, 0.05, 3.6), poly([[2.5, 0], [5.5, 0], [5.5, 2.4], [2.5, 2.4]], 'zone'), txt([4.0, 1.3], '중정'), txt([4.0, 3.4], '→ 대지', { role: 'accent' })];
const F5c = [earth(0, 8), slabBand(4.5, 8, 0.3), slabBand(2.5, 8, 3.8), wallBand(4.5, 0.05, 3.55), wallBand(4.5, 3.8, 5.9), poly([[2.5, 3.8], [4.5, 3.8], [4.5, 5.6], [2.5, 5.6]], 'zone'), txt([3.5, 4.7], 'B1'), txt([3.2, 6.5], '→ 층 L2', { role: 'accent' }), txt([2.2, 1.3], '지반 위 = Y1', { size: 's', role: 'note' })];
const F5d = [earth(0, 8), slabBand(1, 7, 0.3), slabBand(1, 7, 3.8), wallBand(1, 0.05, 4.9), wallBand(6.75, 0.05, 4.9), poly([[1.25, 3.8], [6.75, 3.8], [6.75, 5.6], [1.25, 5.6]], 'zone'), txt([4.0, 4.6], 'R1 옥상광장', { size: 's' }), txt([4.0, 6.4], '→ 층 RF', { role: 'accent' })];
const F5 = [F5a, F5b, F5c, F5d].map((sh) => S(sh, 0.3, 1.5));

const figures = [
  { id: 'F1', view: 'diagram', width: 15, height: 10, caption: `그림 1. 대지의 원본 칸과 이어지는 원자. 왼쪽은 대지 레코드의 원본 칸이다: 필지 목록(윤곽 + 지번 속성), 접한 도로 변과 너비, 표고점, 해발 데이텀(건물 ±0 의 해발), 지리 좌표(좌표계 이름과 국지 원점의 동·북), 용도지역과 지정 건축선. 가운데 대지에서 경계(필지 합), 대지면적(건축선 후퇴 뒤), 법령 지표면은 파생한다. 오른쪽은 대지에 이어지는 원자다: GL 레벨(대지 원점 높이와 datum 기본값), 주출입 문(바깥 지반 점), 바깥 실(소속 = 대지), L1 판(건물 바닥 윤곽, 건축선 검사), 대지 위 울타리(난간의 자유 경로). IFC 로는 IfcSite 의 RefElevation 과 IfcMapConversion 으로 나간다(우리 해석, 작업 가설 H-60-1·H-60-2) [C7, C8, C11, C13~C15].`, shapes: F1 },
  { id: 'F2', view: 'plan', width: 33, height: 38, caption: `그림 2. 시험 장면(가상 대지, #43 의 대지를 두 필지 P1a·P1b 로 나눔). 남쪽에 너비 8m 전면도로, 북쪽에 너비 3m 골목이 접하고, 땅은 남에서 북으로 약 20% 오른다(가는 선 = 표고점에서 맞춘 등고선, 1m 간격). 굵은 파란 선이 대지 경계(두 필지의 합), 북쪽의 일점쇄선이 골목 쪽 건축선(0.50 후퇴)이다. 건물(L1 판 윤곽 14×13)은 두 필지에 걸친다. Y1 앞마당·Y2 뒷마당은 지반 위의 바깥 실로 대지에 속하고, 흐린 B1 노대는 평면에서 Y1 위에 겹치지만 L2 판 위라 층 L2 에 속한다. 점 D1 은 주출입 문이 외벽 바깥 면과 만나는 점(바깥 지반 ${f2(cS.ground)}), 원점은 대지 국지 좌표의 0 이다. figures.mjs 검사 K1~K13 [C21~C26].`, shapes: F2 },
  { id: 'F3', view: 'plan', wide: true, flow: true, caption: `그림 3. 경계와 대지면적을 필지에서 파생하는 순서. (a) 원본은 필지 둘이다. 건물이 두 필지에 걸치므로 둘을 합친 땅이 한 대지다(건축법 시행령 제3조 제1항 제1호, 검사 K2). (b) 공유 변을 지운 합이 대지 경계이고 면적은 ${f1(aU)}㎡(K1). (c) 골목 너비 3m 가 소요 너비 4m 에 못 미쳐 건축선이 경계에서 0.50 안으로 물러나고, 그 사이 땅을 뺀 대지면적은 ${f1(aLegal)}㎡ 다(K3, #43 과 같음). (d) 건물 윤곽은 건축선 안에 있고, 전면도로에 25.0m 접해 2m 접도 요건을 넘는다(K4) [C21~C26].`, panels: [
    { title: '필지 둘', width: 30, height: 34, shapes: F3a },
    { title: '합 = 경계', width: 30, height: 34, shapes: F3b },
    { title: '건축선 후퇴', width: 30, height: 34, shapes: F3c },
    { title: '건물 검사', width: 30, height: 34, shapes: F3d },
  ] },
  { id: 'F4', view: 'section', wide: true, caption: `그림 4. 높이 사슬: 해발 데이텀 → GL → 1층 FL (x = 12.5 에서 남북 단면, 왼쪽이 남, 높이는 해발). 레벨 레코드는 두 칸 모두 같다(L1 elevation 0.00, GL step ${f2(STEP)}, 그래서 GL elevation ${f2(cS.glRel)}). 바뀌는 것은 대지의 datum(건물 ±0 의 해발)뿐이다. (a) 주출입 D1 이 남쪽 벽이면 datum 기본값 = 바깥 지반 ${f2(cS.ground)} + step = ${f2(cS.datum)}(검사 K6). (b) 주출입을 북쪽 벽으로 옮기면 바깥 지반 ${f2(cN.ground)} 을 따라 datum 이 ${f2(cN.datum)} 이 된다(K7). 파란 점이 주출입 바깥 지반, 파란 선이 GL, 일점쇄선이 FL, 흐린 선은 법령 지표면 ${f2(legalSurf)}(K10) [C3~C5, C27].`, panels: [
    { title: '주출입 남', width: 26.5, height: 17, shapes: F4a },
    { title: '주출입 북', width: 26.5, height: 17, shapes: F4b },
  ] },
  { id: 'F5', view: 'section', wide: true, caption: `그림 5. 높이 사슬의 두 경계 경우(그림 4 와 같은 단면·축척). (a) 주출입이 없으면 GL = 대지 국지 원점의 지반 ${f2(c0.ground)} 이고 FL ${f2(c0.datum)} 은 건물 둘레 최저 지반 ${f2(footMin)} 보다 낮아 건물이 땅에 묻힌다. 지우지 않고 경고한다(K8). (b) 사용자가 datum 을 33.00 으로 덮어쓰면 GL 해발은 32.85 이고 주출입 바깥 지반 ${f2(cS.ground)} 보다 낮아 ${f2(-cO.grading)} 깎아야 한다. 평탄화 높이 = GL 해발 − 지반(파생, K9). 법령 지표면 ${f2(legalSurf)} 은 두 칸 모두 그림 4 와 같다(K10) [C4, C27].`, panels: [
    { title: '주출입 없음', width: 26.5, height: 17, shapes: F4c },
    { title: 'datum 덮어씀', width: 26.5, height: 17, shapes: F4d },
  ] },
  { id: 'F6', view: 'section', wide: true, caption: `그림 6. 바깥 실의 소속은 바닥이 정한다(작업 가설 H-60-3). 실의 기준점이 그 레벨의 판 위에 있으면 층, 판이 없고 지반 위면 대지에 속한다. (a) 앞마당 Y1: 지반 위 → 대지. 벽 너머 실내 S1 은 L1 판 위 → 층 L1. (b) 건물 안쪽의 중정도 바닥이 지반이면 대지다. (c) 노대 B1 은 평면에서 마당 위에 있어도 L2 판의 덧붙이는 영역(adds) 위 → 층 L2. (d) 옥상광장 R1 은 지붕 판 위 → 층 RF. 대지 경계 밖에 놓인 바깥 실은 오류다(K11·K12). 법령이 '옥상광장'·'노대'라고 부르는 곳이 실내가 아니어도 층에 묶이므로, 그 둘레 난간 검사(#59)가 층 정보를 그대로 쓴다 [C6, C16, C17].`, panels: [
    { title: '마당', width: 8.6, height: 9, shapes: F5[0] },
    { title: '중정', width: 8.6, height: 9, shapes: F5[1] },
    { title: '노대', width: 8.6, height: 9, shapes: F5[2] },
    { title: '옥상광장', width: 8.6, height: 9, shapes: F5[3] },
  ] },
];

// ---------- data.json ----------
const article = load(join(DIR, 'article.json'));
const vars = {
  '{{aA}}': f1(aA), '{{aB}}': f1(aB), '{{aU}}': f1(aU), '{{aLegal}}': f1(aLegal),
  '{{gS}}': f2(cS.ground), '{{dS}}': f2(cS.datum), '{{gN}}': f2(cN.ground), '{{dN}}': f2(cN.datum),
  '{{g0}}': f2(c0.ground), '{{d0}}': f2(c0.datum), '{{footMin}}': f2(footMin), '{{footMax}}': f2(footMax),
  '{{grO}}': f2(-cO.grading), '{{legalSurf}}': f2(legalSurf), '{{glRel}}': f2(cS.glRel), '{{step}}': f2(STEP),
  '{{aFoot}}': f1(aFoot), '{{aY1}}': f1(aY1), '{{aY2}}': f1(aY2), '{{siteRest}}': f1(siteRest), '{{nChecks}}': checks.length,
};
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  checks,
  boundary: boundary.map(([x, y]) => [r2(x), r2(y)]),
  areas: { P1a: r2(aA), P1b: r2(aB), boundary: r2(aU), legal: r2(aLegal), footprint: r2(aFoot), Y1: r2(aY1), Y2: r2(aY2), site_rest: r2(siteRest) },
  chains: { south: cS, north: cN, none: c0, override: cO },
  legal_surface: r2(legalSurf), foot_ground: [r2(footMin), r2(footMax)],
  owners: own,
}, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
