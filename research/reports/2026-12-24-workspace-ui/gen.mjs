#!/usr/bin/env node
// #112 작업 화면과 조작 방식 v0: 도판·표·글을 만들어 data.json 과 results.json 을 쓴다.
// 계산은 frame.mjs(판 목록, 펜 대응표, 무지개떡 조작, 프레임 고르기). 기하는 #106 기록을 다시 펼친 것이다.
// 사용법: node research/reports/2026-12-24-workspace-ui/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-24-workspace-ui
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clipConvex } from '../2026-12-21-axis-order-forms/geom.mjs';
import { voidsOf } from '../2026-12-21-axis-order-forms/log.mjs';
import { PANELS, PEN, TOUCH, SKETCH, OPTIONS, FISHER_SCENE as FS, JEWISH_SCENE as JS, runFisher, runJewish, summarize, fisherState as FST, jewishState as JST, r2, angleOf } from './frame.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, ok) => { checks.push({ name, ok: !!ok }); if (!ok) { console.error(`실패: ${name}`); process.exitCode = 1; } };

// ---------- 도형 도구 ----------
const R = (p) => p.map(r2);
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points: points.map(R), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt: R(labelAt) } : {}) });
const pl = (points, role, label, labelAt) => ({ kind: 'polyline', points: points.map(R), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt: R(labelAt) } : {}) });
const txt = (at, text, o = {}) => ({ kind: 'text', at: R(at), text, ...(o.size ? { size: o.size } : { size: 's' }), anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const arr = (points, role = 'note', text, textAt) => ({ kind: 'arrow', points: points.map(R), role, ...(text ? { text } : {}), ...(textAt ? { textAt: R(textAt) } : {}) });
const dotS = (at, text, role) => ({ kind: 'dot', at: R(at), ...(text ? { text } : {}), ...(role ? { role } : {}) });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const move = (pts, dx, dy, k = 1) => pts.map(([x, y]) => [x * k + dx, y * k + dy]);
// 손으로 그은 듯한 선: 곧은 선에 작은 물결(결정적)
function wobble(pts, amp = 0.15, n = 10) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d) || 1, nn = [-d[1] / L, d[0] / L];
    for (let k = 0; k < n; k++) { const t = k / n, w = amp * Math.sin((i * n + k) * 1.7); out.push([a[0] + d[0] * t + nn[0] * w, a[1] + d[1] * t + nn[1] * w]); }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const loop = (box, amp) => { const [x0, y0, x1, y1] = box; const w = wobble([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0 + 0.6, y0 + 0.3]], amp, 8); return w; };
const scribble = (c, w, h, n = 7) => Array.from({ length: n * 2 + 1 }, (_, i) => [c[0] - w / 2 + (w * i) / (n * 2), c[1] + (i % 2 ? h / 2 : -h / 2)]);
const wall = (p, q, t = 0.2) => { const d = [q[0] - p[0], q[1] - p[1]], L = Math.hypot(...d), n = [(-d[1] / L) * t / 2, (d[0] / L) * t / 2]; return [[p[0] + n[0], p[1] + n[1]], [q[0] + n[0], q[1] + n[1]], [q[0] - n[0], q[1] - n[1]], [p[0] - n[0], p[1] - n[1]]]; };
// 볼록 다각형과 직선(p + t u)의 교차 구간
function lineInPoly(p, u, P) {
  const ts = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], e = [b[0] - a[0], b[1] - a[1]], den = u[0] * e[1] - u[1] * e[0];
    if (Math.abs(den) < 1e-12) continue;
    const w = [a[0] - p[0], a[1] - p[1]], t = (w[0] * e[1] - w[1] * e[0]) / den, s = (w[0] * u[1] - w[1] * u[0]) / den;
    if (s >= -1e-9 && s <= 1 + 1e-9) ts.push(t);
  }
  if (ts.length < 2) return null;
  const t0 = Math.min(...ts), t1 = Math.max(...ts);
  return t1 - t0 < 1e-6 ? null : [[p[0] + u[0] * t0, p[1] + u[1] * t0], [p[0] + u[0] * t1, p[1] + u[1] * t1]];
}
// 격자 빗금: 각 ang 과 ang+90 으로 간격 sp, 볼록 영역 P 안만
function hatch(P, ang, sp, origin = [0, 0]) {
  if (!P) return [];
  const out = [];
  for (const a of [ang, ang + 90]) {
    const u = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)], n = [-u[1], u[0]];
    const ks = P.map((q) => (q[0] - origin[0]) * n[0] + (q[1] - origin[1]) * n[1]);
    for (let k = Math.ceil(Math.min(...ks) / sp) * sp; k <= Math.max(...ks); k += sp) {
      const seg = lineInPoly([origin[0] + n[0] * k, origin[1] + n[1] * k], u, P);
      if (seg) out.push(pl(seg, 'note'));
    }
  }
  return out;
}
const clip = (P, box) => clipConvex(P, rect(...box));

// ---------- F1 작업 화면 v0 ----------
function wireframe() {
  const S = [];
  S.push(poly(rect(0, 0, 34, 21), 'note'));
  S.push(poly(rect(0, 20, 34, 21), 'mass'));
  S.push(txt([0.3, 20.5], '⑧ 판 E0.3 · 25줄 · 되돌리기', { anchor: 'start' }));
  S.push(txt([21, 20.5], '원본: 설정 줄·판', { role: 'note' }));
  S.push(txt([33.7, 20.5], '평면 | 쌓기 | 버블', { anchor: 'end' }));
  // 왼쪽 질서 층
  S.push(poly(rect(0, 6.5, 7.5, 20), 'space'));
  S.push(pl([[7.5, 6.5], [7.5, 20]], 'note'));
  S.push(txt([0.4, 19.2], '② 질서 층', { anchor: 'start', size: 'm' }));
  ['G1 격자 0°', 'G2 격자 45° · 잠금', 'L0~R 레벨 4', '+ 질서 놓기'].forEach((t, i) => S.push(txt([0.6, 17.8 - i * 1.2], t, { anchor: 'start', role: i === 1 ? 'accent' : undefined })));
  S.push(txt([0.4, 7.3], '원본: 질서 놓기 줄', { anchor: 'start', role: 'note' }));
  // 캔버스: 피셔 하우스를 0.5 배로
  S.push(txt([7.9, 19.3], '④ 캔버스(평면)', { anchor: 'start', size: 'm' }));
  const T = (pts) => move(pts, 13.2, 9.3, 0.5);
  S.push(poly(T(FST.spaces.S1.polys[0]), 'mass', 'S1', T([[2.2, 3]])[0]));
  S.push(poly(T(FST.spaces.S2.polys[0]), 'mass', 'S2', T([[5.2, 13.5]])[0]));
  S.push(poly(T(FS.overlap), 'zone'));
  S.push(pl(T(wobble(FS.stroke, 0.18, 8)), 'ghost'));
  S.push(pl(T(runFisher('가').segs[0]), 'accent'));
  S.push(txt(T([[12.4, 8.2]])[0], '펜 선 → G2 축', { role: 'accent' }));
  // 도구 띠
  ['펜', '칠', '지움', '칩'].forEach((t, i) => { S.push(poly(rect(8, 17.4 - i * 1.6, 10, 18.8 - i * 1.6), i === 0 ? 'zone' : 'note')); S.push(txt([9, 18.1 - i * 1.6], t)); });
  S.push(txt([24.4, 10.4], '원본: 펼친 상태(파생)', { anchor: 'end', role: 'note' }));
  S.push(txt([24.4, 9.3], '⑤ 원본: 후보 줄', { anchor: 'end', role: 'note' }));
  // 줄 미리보기 띠
  S.push(poly(rect(8, 7, 24.6, 8.7), 'zone'));
  S.push(txt([8.3, 7.85], '⑤ 벽 그리기 W6 (G2 축)', { anchor: 'start', role: 'accent' }));
  S.push(txt([24.3, 7.85], '확인 · 바꾸기', { anchor: 'end', role: 'accent' }));
  // 오른쪽: 형식 기록, 평가
  S.push(pl([[25, 6.5], [25, 20]], 'note'));
  S.push(pl([[25, 13.2], [34, 13.2]], 'note'));
  S.push(txt([25.4, 19.2], '③ 형식 기록', { anchor: 'start', size: 'm' }));
  ['K1 돌려 맞댐', '범위: 건물', '걸린 질서: G1, G2', '결과구: 각 45° 통과'].forEach((t, i) => S.push(txt([25.6, 18.0 - i * 0.95], t, { anchor: 'start' })));
  S.push(txt([25.4, 13.75], '원본: 형식 기록', { anchor: 'start', role: 'note' }));
  S.push(txt([25.4, 12.4], '⑦ 평가', { anchor: 'start', size: 'm' }));
  ['거르기: 미정 1', '알림: 2', '점수: 면적 148 m²', '요구로 걸기 +'].forEach((t, i) => S.push(txt([25.6, 11.3 - i * 0.95], t, { anchor: 'start' })));
  S.push(txt([25.4, 7.05], '원본: 평가 층', { anchor: 'start', role: 'note' }));
  // 아래: 기록 창, 대화
  S.push(pl([[0, 6.5], [34, 6.5]], 'note'));
  S.push(pl([[21, 0], [21, 6.5]], 'note'));
  S.push(txt([0.4, 5.8], '① 기록 창', { anchor: 'start', size: 'm' }));
  ['F3  사람  격자 놓기 G2 (G1 기준, 45°)', 'F4  사람  실 놓기 S2 거실동', 'F5  사람  올리기 S2 → S1 교차, 현관'].forEach((t, i) => S.push(txt([0.6, 4.6 - i * 1.0], t, { anchor: 'start' })));
  S.push(poly(rect(0.3, 0.95, 20.7, 2.05), 'zone'));
  S.push(txt([0.6, 1.5], '+1  사람(펜)  벽 그리기 W6 … 끝에 붙음', { anchor: 'start', role: 'accent' }));
  S.push(txt([20.7, 0.45], '원본: 기록 줄 전체', { anchor: 'end', role: 'note' }));
  S.push(txt([21.4, 5.8], '⑥ 대화', { anchor: 'start', size: 'm' }));
  S.push(txt([21.6, 4.5], '사람: 현관에 칸막이', { anchor: 'start' }));
  S.push(txt([21.6, 3.4], '되물음: G1? G2? (후보 2)', { anchor: 'start' }));
  S.push(txt([21.6, 2.3], '[G1 축] [G2 축]', { anchor: 'start', role: 'accent' }));
  S.push(txt([33.7, 0.45], '원본: 번역 출력', { anchor: 'end', role: 'note' }));
  return { id: 'F1', view: 'diagram', wide: true, width: 34, height: 21, shapes: S.map((s) => (s.size === 'm' ? { ...s, size: undefined } : s)).map((s) => { if (s.size === undefined) delete s.size; return s; }),
    caption: '작업 화면 와이어프레임 v0(태블릿 가로). 판 여덟에 번호를 붙이고, 판마다 아래에 "원본:" 으로 보이는 원본 칸을 적었다. 가운데 ④ 캔버스는 기록을 다시 펼친 그림이고, 펜 선(옅은 선)은 ⑤ 줄 미리보기를 거쳐 ① 기록 창 끝에 한 줄로 붙는다(파란 줄). ② 질서 층의 잠금은 겹친 칸에서 어느 질서로 맞출지를 사람이 고르는 칩이다(6절). 캔버스의 두 동은 #106 피셔 하우스 기록을 0.5 배로 줄여 다시 그렸다. 판마다 고치는 법은 표 2 [C34, C38, C40].' };
}

// ---------- 평면 시험 방(#105·#110 기본 장면: 10 × 6 m, 축 1·2·3, A·B, 칸막이 W5 는 축 2) ----------
function room({ dx = 1, dy = 0.8, w5x = 6, w5 = true, door1 = true, names = ['S1 거실', 'S2 침실'], extra = [] } = {}) {
  const S = [];
  const P = (x, y) => [x + dx, y + dy];
  S.push(poly([P(0, 0), P(10, 0), P(10, 6), P(0, 6)], 'space'));
  for (const [a, b] of [[[0, 0], [10, 0]], [[10, 0], [10, 6]], [[10, 6], [0, 6]], [[0, 6], [0, 0]]]) S.push(poly(wall(P(...a), P(...b)), 'cut'));
  S.push(pl([P(1, 0), P(1.9, 0)], 'opening'));
  if (w5) S.push(poly(wall(P(w5x, 0), P(w5x, 6)), 'cut'));
  if (w5 && door1) S.push(pl([P(w5x, 2), P(w5x, 2.9)], 'opening'));
  names.forEach((n, i) => n && S.push(txt(i === 0 ? P(w5 ? w5x / 2 : 5, 4.6) : P((w5x + 10) / 2, 4.6), n)));
  return [...S, ...extra];
}
function penPairs(id, caption, pairs) {
  return { id, view: 'plan', wide: true, units: 'm', caption, panels: pairs.flatMap(([t1, s1, t2, s2]) => [{ title: t1, width: 12, height: 8.6, shapes: s1 }, { title: t2, width: 12, height: 8.6, shapes: s2 }]) };
}

// ---------- F2 펜 모드 흐름 ----------
function penFlow() {
  const frame = (shapes, logLines, names) => {
    const S = [poly(rect(0, 0, 12, 15), 'note'), poly(rect(0, 14.2, 12, 15), 'mass')];
    S.push(...room({ dx: 1, dy: 6.2, ...(names ? { names } : {}) }));
    S.push(pl([[0.2, 3.4], [11.8, 3.4]], 'note'));
    logLines.forEach(([t, role], i) => S.push(txt([0.4, 2.6 - i * 1.1], t, { anchor: 'start', ...(role ? { role } : {}) })));
    return [...S, ...shapes];
  };
  const axes = [1, 7, 11].map((x, i) => pl([[x, 5.4], [x, 13.4]], 'axis', `${i + 1}`, [x, 13.8]));
  const raw = wobble([[3.9, 6.2], [4.3, 12.2]], 0.12, 10);
  return { id: 'F2', view: 'diagram', wide: true, flow: true, caption: '펜 모드의 한 동작. (a) 기록 창을 아래 띠로 접고 캔버스를 넓힌 채 거실 S1 을 가로지르는 선을 긋는다. (b) 손을 떼면 선의 끝이 가까운 축(축 1 + 3 m)에 붙은 모습과 후보 줄이 ⑤ 띠에 뜬다. 축은 이때만 보인다. (c) 확인하면 줄 하나가 기록 끝에 붙고 S1 은 S3·S4 로 쪼개진다(결과 칸). 후보가 하나뿐이면 확인 없이 붙이고 되돌리기를 크게 보이는 안도 있다(D-177). 바탕 장면은 #105·#110 의 10 × 6 m 방이다 [C34, C38, C20].',
    panels: [
      { title: '긋는 중', width: 12, height: 15, shapes: frame([pl(raw, 'ghost')], [['11 라벨 걸기 큰 실', 'ghost']]) },
      { title: '손을 뗀 뒤: 후보 줄', width: 12, height: 15, shapes: frame([...axes, pl(raw, 'ghost'), poly(wall([4, 6.2], [4, 12.2]), 'zone'), poly(rect(0.2, 4, 11.8, 5.3), 'zone'), txt([0.5, 4.65], '⑤ 벽 그리기 W6 · 확인', { anchor: 'start', role: 'accent' })], [['11 라벨 걸기 큰 실', 'ghost']]) },
      { title: '확인: 끝에 붙음', width: 12, height: 15, shapes: frame([poly(wall([4, 6.2], [4, 12.2]), 'cut'), txt([2.5, 9], 'S3'), txt([5.5, 9], 'S4')].map((x) => x), [['11 라벨 걸기 큰 실', 'ghost'], ['12 벽 그리기 W6', 'accent']], ['', 'S2 침실']) },
    ] };
}

// ---------- F3, F4 펜 표시 → 줄 ----------
function penMarks() {
  const f3 = penPairs('F3', '펜 표시가 줄이 되는 예 (1). (a)(b) 칸막이 W5 에서 시작한 화살표는 끌기가 되고, 화살표 길이는 축에 붙인 값(−1.2 m)이 된다. (c)(d) 침실 S2 안에 쓴 손글씨 "서재"는 정하기(이름)가 된다. 손글씨는 글자로 대신 그렸다. 줄의 온전한 꼴은 표 3. 같은 표시도 놓인 자리가 바뀌면 다른 줄이 된다: 문에서 시작한 화살표는 옮기기다 [C31, C34].', [
    ['화살표', room({ extra: [arr([[6.8, 3], [5.6, 3]], 'accent'), txt([5.7, 2.1], '−1.2', { role: 'accent' })] }), '끌기 W5', room({ w5x: 4.8, extra: [poly(wall([7, 0.8], [7, 6.8]), 'ghost'), txt([6, 8.1], '끌기 {벽: W5, Δ: [−1.2, 0]}', { role: 'accent' })] })],
    ['손글씨', room({ names: ['S1 거실', ''], extra: [txt([9, 3.4], '서재', { size: 'l', role: 'accent' })] }), '정하기 이름', room({ names: ['S1 거실', 'S2 서재'], extra: [txt([6, 8.1], '정하기 {S2, name, 서재}', { role: 'accent' })] })],
  ]);
  const f4 = penPairs('F4', '펜 표시가 줄이 되는 예 (2). (a)(b) 칸막이 W5 위의 낙서는 지우기가 되고 두 실은 새 ID 하나(S3)로 합쳐진다(결과 칸). 낙서는 테디처럼 선 길이 대 볼록 껍질 둘레의 비로 가린다 [C33]. (c)(d) 북벽 위에 짧은 두 획을 그으면 뚫기 후보가 되지만, 문인지 창인지는 표시에 없으므로 되묻는다(D-170). 그림의 줄은 줄여 적었다 [C34, C38].', [
    ['낙서', room({ extra: [pl(scribble([7, 3.2], 1.4, 1.2), 'accent')] }), '지우기 W5', room({ w5: false, names: ['S3', ''], extra: [poly(wall([7, 0.8], [7, 6.8]), 'ghost'), txt([6, 8.1], '지우기 {대상: W5}', { role: 'accent' })] })],
    ['두 획', room({ extra: [pl([[8.2, 6.3], [8.2, 7.3]], 'accent'), pl([[9.4, 6.3], [9.4, 7.3]], 'accent')] }), '뚫기 + 되물음', room({ extra: [poly(rect(8.2, 6.65, 9.4, 6.95), 'zone'), txt([6, 8.1], '뚫기 O3 · 문? 창?', { role: 'accent' })] })],
  ]);
  return [f3, f4];
}

// ---------- F5 무지개떡: 층 고르기 → 칠하기 → 경계 끌기 ----------
const H = [4.5, 4.2, 2.9, 2.9, 2.9, 2.9, 2.9, 2.9];
const LV = H.reduce((a, h) => [...a, a[a.length - 1] + h], [9]);
const USE_ROLE = { 상업: 'zone', 공공: 'mass', 주거: 'space' };
function stack(uses, extra = [], log = []) {
  const S = [];
  uses.forEach((u, i) => { S.push(poly(rect(2, LV[i], 26, LV[i + 1]), USE_ROLE[u])); S.push(poly(rect(2, LV[i], 26, LV[i + 1]), 'beyond')); S.push(txt([28, (LV[i] + LV[i + 1]) / 2], `${i + 1}`, { role: 'note' })); });
  ['상업', '공공', '주거'].forEach((u, i) => { S.push(poly(rect(2 + i * 8, 39.2, 8.5 + i * 8, 41.6), USE_ROLE[u])); S.push(txt([5.25 + i * 8, 40.4], u)); });
  S.push(pl([[0.5, 7.8], [29.5, 7.8]], 'note'));
  log.forEach(([t, role], i) => S.push(txt([1, 6.6 - i * 2.1], t, { anchor: 'start', ...(role ? { role } : {}) })));
  return [...S, ...extra];
}
function rainbow() {
  const base = ['상업', '공공', '주거', '주거', '주거', '주거', '주거', '주거'];
  const painted = ['상업', '공공', '공공', '주거', '주거', '주거', '주거', '주거'];
  const t1 = TOUCH.find((t) => t.id === 'T1'), t2 = TOUCH.find((t) => t.id === 'T2');
  check('F5 의 줄은 #108 편집 E1·E8 에서 왔다', t1.lines.length === 2 && t2.lines.length === 1);
  return { id: 'F5', view: 'section', wide: true, flow: true, units: 'm', caption: `매스 + 프로그램(무지개떡)을 손가락과 펜으로 만지는 순서. 기록 창은 아래 띠로 함께 보인다. (a) 손가락으로 3층을 누르면 그 층이 밝아지고 줄은 붙지 않는다. 기록 창은 그 범위를 만든 줄(16)을 가리킨다. (b) 왼손으로 용도 칩 "공공"을 누른 채 펜으로 3층 띠를 문지르면 #108 의 E1 그대로 두 줄이 붙는다: ${t1.lines.join(' + ')}. (c) 펜으로 1층과 2층 사이 경계선을 위로 끌면 E8 의 ${t2.lines[0]} 이 붙고, 2층은 상업과 공공이 겹친 채 면적 KPI 가 미정이 된다. 그림의 줄은 줄여 적었고 번호 17~19 는 예시다. 시험 건물은 #108 의 24 × 16 m 8층 [C37, C40].`,
    panels: [
      { title: '층 고르기(손가락)', width: 30, height: 42, shapes: stack(base, [poly(rect(2, LV[2], 26, LV[3]), 'accent'), dotS([14, (LV[2] + LV[3]) / 2], '', 'accent')], [['줄 없음 · 16 을 가리킴', 'note']]) },
      { title: '용도 칠하기(칩 + 펜)', width: 30, height: 42, shapes: stack(painted, [poly(rect(10, 39.2, 16.5, 41.6), 'accent'), pl(scribble([14, (LV[2] + LV[3]) / 2], 20, 1.8, 6), 'ghost')], [['17 범위 쪼개기 P3 층 3', 'accent'], ['18 정하기 P3a 용도 공공', 'accent']]) },
      { title: '경계 끌기(펜)', width: 30, height: 42, shapes: stack(painted, [poly(rect(2, LV[1], 26, LV[2]), 'zone'), arr([[20, LV[1]], [20, LV[2] - 0.3]], 'accent'), txt([14, (LV[1] + LV[2]) / 2], '상업 + 공공')], [['19 범위 늘리기 P1 층 1~2', 'accent'], ['알림: 면적 KPI 미정', 'note']]) },
    ] };
}

// ---------- F6 매스 스케치 하나 / 여럿 / 칼선 ----------
function massSketch() {
  const D = [3, 9];
  const panel = (k) => {
    const S = [poly(rect(1, 7, 31, 29), 'ghost'), pl([[0.5, 5.8], [31.5, 5.8]], 'note')];
    k.boxes.forEach((b, i) => { S.push(pl(loop([b[0] + D[0], b[1] + D[1], b[2] + D[0], b[3] + D[1]], 0.35), 'ghost')); });
    if (k.cut == null) k.boxes.forEach((b, i) => S.push(poly(rect(b[0] + D[0] + 0.4, b[1] + D[1] + 0.4, b[2] + D[0] - 0.4, b[3] + D[1] - 0.4), 'mass', `M${i + 1}`)));
    else {
      const b = k.boxes[0], x = k.cut + D[0];
      S.push(poly(rect(b[0] + D[0] + 0.4, b[1] + D[1] + 0.4, x - 0.3, b[3] + D[1] - 0.4), 'mass', 'M1a'));
      S.push(poly(rect(x + 0.3, b[1] + D[1] + 0.4, b[2] + D[0] - 0.4, b[3] + D[1] - 0.4), 'mass', 'M1b'));
      S.push(pl(wobble([[x, b[1] + D[1] - 1.5], [x, b[3] + D[1] + 1.5]], 0.25, 10), 'accent'));
    }
    const short = k.lines.map((l) => l.replace(/ \{.*$/, '') + ' ' + (l.match(/덩어리: (M\d)/)?.[1] ?? '') + (l.includes('x: ') ? ' x 12' : ''));
    short.forEach((t, i) => S.push(txt([1, 4.4 - i * 1.9], t, { anchor: 'start', role: 'accent' })));
    if (k.note) S.push(txt([1, 4.4 - short.length * 1.9], k.note.replace(/\(.*\)/, ''), { anchor: 'start', role: 'note' }));
    return { title: k.title, width: 32, height: 30, shapes: S };
  };
  return { id: 'F6', view: 'plan', wide: true, units: 'm', caption: '매스를 하나로 또는 여럿으로 스케치했을 때 붙는 줄. (a) 대지 위 닫힌 선 하나는 덩어리 놓기 한 줄이 된다. (b) 닫힌 선 둘은 덩어리 놓기 두 줄이 되고, 매스가 여럿이므로 이음이 아직 없다고 알린다. 이음을 자동으로 만들지 않는다. (c) 닫힌 선 하나 뒤에 끝에서 끝까지 가로지르는 칼선을 그으면 덩어리 쪼개기가 붙는다(#108 E5). 어느 쪽도 기본이 아니며, 사람의 스케치는 탐색이 만든 후보들과 나란히 놓이는 안 하나다 [C39, C37, C32].',
    panels: SKETCH.map(panel) };
}

// ---------- F7~F10 겹친 질서의 프레임 고르기 ----------
function fisherOverview() {
  const S1 = FST.spaces.S1.polys[0], S2 = FST.spaces.S2.polys[0], dx = 1.5, dy = 0.6;
  const M = (p) => move(p, dx, dy);
  const S = [poly(M(S1), 'mass', 'S1 침실동', M([[2.6, 3]])[0]), poly(M(S2), 'mass', 'S2 거실동', M([[5.2, 13.8]])[0]), ...hatch(M(S1), 0, 1.5, M([[0, 0]])[0]), ...hatch(M(S2), 45, 1.5, M([FST.grids.G2.o])[0]), poly(M(FS.overlap), 'zone')];
  const [x0, y0, x1, y1] = FS.window;
  S.push(poly(M(rect(x0, y0, x1, y1)), 'note'));
  S.push(arr(M([[13.5, 6.2], [5.6, 7.5]]), 'accent'));
  [['현관 = S2 ∩ S1 (올리기, 교차)', 'accent'], ['F1: G1 을 0° 로 놓음', null], ['F3: G2 를 G1 기준 45° 로 놓음', null], ['네모: 그림 8 의 확대 자리', 'note']].forEach(([t, role], i) => S.push(txt(M([[14, 6.2 - i * 1.3]])[0], t, { anchor: 'start', ...(role ? { role } : {}) })));
  S.push(txt(M([[3.9, -0.6]])[0], 'G1 0°'), txt(M([[9.8, 11]])[0], 'G2 45°'));
  return { id: 'F7', view: 'plan', units: 'm', width: 30, height: 19.6, shapes: S, caption: '피셔 하우스(#106 기록 F1~F5 를 다시 펼친 꼴)의 두 질서. 침실동 S1 은 격자 G1(0°), 거실동 S2 는 G1 에 대해 45° 돌린 G2 를 바탕으로 하고, 둘은 올리기(교차)로 겹쳐 작은 삼각형 칸 "현관"을 만든다. 빗금은 공간마다의 격자 방향이다. 겹친 칸은 깊이 0.9 m 로 작아서, 시험 선은 그 칸을 지나 두 동을 잇는 칸막이로 그었다. 네모는 그림 8 의 확대 자리다. 평면 치수 중 두 입방체 변은 #106 의 국가등록문서 값, 맞닿는 자리는 추정이다 [C41].' };
}
function optionPanels(scene, run, win, hatchSp, extraFor) {
  const [x0, y0, x1, y1] = win, W = x1 - x0, Hh = y1 - y0;
  const T = (pts) => move(pts, -x0, -y0);
  return OPTIONS.map((o) => {
    const res = run(o.id), S = [];
    S.push(...extraFor(T));
    S.push(pl(T(wobble(scene.stroke, 0.12 * W / 6, 10)), 'ghost'));
    res.segs.forEach((s) => S.push(pl(T(s), 'accent')));
    if (res.gap) { S.push(pl(T(res.gap), 'ghost')); const m = T([[(res.gap[0][0] + res.gap[1][0]) / 2, (res.gap[0][1] + res.gap[1][1]) / 2]])[0]; S.push(txt([m[0] + W * 0.09, m[1]], '?', { size: 'l', role: 'accent' })); }
    if (res.bridge) S.push(pl(T(res.bridge), 'note'));
    S.push(txt([W / 2, Hh - W * 0.05], res.frame.replace(/\//g, ' · '), { role: 'accent' }));
    return { title: `${o.id}. ${o.name}`, width: W, height: Hh, shapes: S };
  });
}
function fisherOptions() {
  const win = FS.window, box = win;
  const S1 = clip(FST.spaces.S1.polys[0], box), S2 = clip(FST.spaces.S2.polys[0], box);
  const extra = (T) => [poly(T(S1), 'space'), poly(T(S2), 'space'), ...hatch(T(S1), 0, 1, T([[0, 0]])[0]), ...hatch(T(S2), 45, 1, T([FST.grids.G2.o])[0]), poly(T(FS.overlap), 'zone'), pl(T([[win[0], 7.77], [win[2], 7.77]]).map((p) => p), 'ghost')];
  return { id: 'F8', view: 'plan', wide: true, units: 'm', panels: optionPanels(FS, runFisher, win, 0.6, extra),
    caption: '피셔 하우스에서 같은 펜 선(옅은 선, 약 71°)을 네 규칙으로 맞춘 결과. 방향만 맞추고 자리는 펜이 그은 대로 둔다. (a) 나중에 놓인 G2 로 선 전체가 45° 가 된다. (b) 공간마다 맞추면 침실동 쪽은 G1(90°), 거실동 쪽은 G2(45°)가 되지만, 교차로 겹친 현관 안 0.4 m 는 어느 격자인지 정하지 못한다(?). (c) 사람이 G1 을 고르면 선 전체가 90° 다. (d) 겹친 칸을 전이 구역으로 두면 (b) 의 두 조각을 맞추지 않은 짧은 선으로 잇는다. 기하는 #106 기록을 다시 펼친 것이다 [C41, C36, C45].' };
}
function jewishOverview() {
  const st = JST, band = st.spaces.B.polys[0];
  const S = [poly(band, 'mass', '띠 B', [60, 30]), poly(rect(-8, -2, 158, 2), 'space'), pl([[-8, 0], [158, 0]], 'axis', 'G4 축 V', [-18, 0])];
  voidsOf(st).forEach((v) => S.push(poly(v, 'zone')));
  S.push(poly(st.spaces.T.polys[0], 'mass', '탑', [-20, -24]));
  for (const c of st.cols) S.push({ kind: 'circle', at: R(c.at), r: 0.5, role: 'beyond' });
  const [x0, y0, x1, y1] = JS.window;
  S.push(poly(rect(x0, y0, x1, y1), 'note'));
  S.push(txt([36, -63], '정원 G3'));
  S.push(arr([[85, -48], [62, -3]], 'accent', '빈칸 = 띠 ∩ 줄(교차)', [112, -53]));
  const shift = (s) => (s.points ? { ...s, points: s.points.map(([x, y]) => [r2(x + 32), r2(y + 70)]), ...(s.labelAt ? { labelAt: [r2(s.labelAt[0] + 32), r2(s.labelAt[1] + 70)] } : {}), ...(s.textAt ? { textAt: [r2(s.textAt[0] + 32), r2(s.textAt[1] + 70)] } : {}) } : s.at ? { ...s, at: [r2(s.at[0] + 32), r2(s.at[1] + 70)] } : s);
  return { id: 'F9', view: 'plan', units: 'm', width: 196, height: 116, shapes: S.map(shift), caption: '유대인 박물관(#106 기록 J1~J10 을 다시 펼친 꼴)의 두 질서. 꺾인 띠 B 는 경로 P 의 토막마다 방향이 다르고, 빈칸 줄 L 은 0° 격자 G4 의 가운데 축 양쪽 2 m 띠다. 둘을 올리기(교차)로 겹친 다섯 칸이 빈칸(파랑)이다. 기록에서 경로 P(J1)가 먼저, 격자 G4(J4)가 나중에 놓였다. 네모는 그림 10 의 확대 자리(둘째 토막)다. 좌표는 모두 #106 의 추정 도식이다 [C42].' };
}
function jewishOptions() {
  const win = JS.window;
  const bq = clip(JS.bandQuad, win), strip = clip(rect(-8, -2, 158, 2), win), vd = clip(JS.overlap, win);
  const P0 = JST.paths.P[1];
  const extra = (T) => [poly(T(bq), 'space'), poly(T(strip), 'space'), ...hatch(T(bq), JS.A.angle, 3, T([P0])[0]), ...hatch(T(strip), 0, 3, T([[0, 0]])[0]), poly(T(vd), 'zone')];
  return { id: 'F10', view: 'plan', wide: true, units: 'm', panels: optionPanels(JS, runJewish, win, 2.4, extra),
    caption: '유대인 박물관 둘째 토막에서 같은 펜 선(약 75°, 띠 안에서 빈칸을 가로지름)을 네 규칙으로 맞춘 결과. (a) 나중에 놓인 G4 로 선 전체가 90° 가 되어 띠의 벽과 어긋난다. (b) 띠 안 두 끝은 경로 P 의 토막 방향(59°)으로 맞지만, 빈칸 4 m 안은 정하지 못한다(?). (c) 사람이 P 를 고르면 선 전체가 59° 로 띠를 따른다. (d) 빈칸을 전이 구역으로 두면 두 조각을 맞추지 않은 선으로 잇는다. 피셔 하우스와 달리 겹친 칸이 커서 (b)(d) 의 차이가 눈에 띈다 [C42, C36, C45].' };
}

// ---------- 표 ----------
const TOOLS = [
  ['라이노', '명령줄 + 뷰포트 넷 + 오른쪽 패널(추정 C6)', '클릭·창 고르기', '개체 스냅: 끝점·중점·교점 등, 한 번만 또는 계속, 작업 평면에 투영 [C1~C3]', '기록(History): 입력과 결과를 잇고, 결과를 직접 고치면 끊긴다 [C4, C5]', '스냅을 끄고 켜는 손쉬운 길(Alt), 작업 평면 투영', '명령어를 외워야 하는 입력'],
  ['그래스호퍼', '캔버스 위 구성 요소와 선(입력 → 출력) [C7]', '구성 요소 고르기 = 라이노에서 초록으로 보임 [C8]', '없음(값으로 줌)', '정의 자체가 기록. 굽기 전까지 결과는 미리 보기', '고른 것이 모델에서 색으로 보이는 짝 보기', '노드 선이 기록 창을 대신하는 꼴(기록이 그래프가 아니라 줄이므로)'],
  ['피그마', '왼쪽 층 패널, 가운데 캔버스, 오른쪽 속성 [C10]', '누르면 부모, 두 번 누르거나 Enter 로 한 단계 안으로, 수정키로 곧바로 깊이 [C9]', '자동 배치·정렬(이 보고서에서 미확인)', '버전 기록, 동시 편집(추정 C11)', '층 패널 ↔ 캔버스 짝 강조, 한 단계씩 들어가는 고르기', '디자인 시스템 수준의 컴포넌트(이번 범위 밖)'],
  ['VS Code', '활동 막대, 옆 막대, 편집기, 아래 패널, 상태 막대, 둘째 옆 막대(대화) [C12]', '명령 팔레트 하나로 모든 명령 [C13]', '-', '이동 경로(breadcrumbs)와 미니맵 [C14]', '판 배치(옆·아래·둘째 옆), 대화가 옆 막대에 있는 꼴, 명령 팔레트', '파일 나무 중심 구성'],
  ['스케치업', '도구 + 측정 상자', '누르기·두 번 누르기로 묶음 안으로', '추론: 점·선·모양, 축 색, 방향키로 축 잠금 [C15, C16]', '되돌리기. 측정 상자에 정확한 값 입력 [C17]', '추론 미리보기와 잠금, 그린 뒤 수 입력', '한 좌표계만 있는 축 색(질서가 여럿인 우리에게)'],
  ['스케치업 iPad, Shapr3D', '태블릿 전체 캔버스', '펜은 그리기·고르기, 손가락은 둘러보기 [C20]', '펜 끌기 = 추론, 세게 누르기 = 확정(스케치업) [C18, C19]', '두 손가락 누르기 되돌리기(스케치업), 세 손가락 쓸기(Shapr3D) [C18, C20]', '펜과 손가락의 역할 나누기, 손 몸짓 되돌리기', '세게 누르기처럼 기기에 묶인 입력'],
  ['마인크래프트', '1인칭 + 아래 핫바 9칸 [C21]', '화면 가운데 십자선이 겨눈 블록·면 [C21]', '세계 전체가 1 m 블록 격자 하나(추정 C22)', '되돌리기 없음(추정 C23)', '고른 도구를 핫바 한 줄로, 겨눈 면이 다음 놓을 자리', '세계 격자 하나, 되돌리기 없음'],
  ['러스트', '1인칭 + 건축 계획 도구', '오른쪽 버튼으로 부품 고르기 [C24]', '놓을 수 있으면 파랑, 못 놓으면 빨강 미리보기. 놓인 기초의 모서리·변에 붙음 [C24, C25]', '망치로 고치기(이 보고서에서 미확인)', '놓기 전 가부 미리보기, 놓인 것에 붙는 스냅(건물이 자기 격자를 데리고 다님, 추정 C27)', '건축 권한(도구 상자) 같은 놀이 규칙 [C26]'],
  ['젤다 왕국의 눈물', '3인칭', '울트라핸드: 집어 돌려 붙이기 [C28]', '붙는 자리는 물체끼리', '리콜: 물체의 움직임을 되감기 [C29]. 오토빌드: 만든 것을 다시 짓기(추정 C30)', '"되감기"를 물체 하나에 거는 꼴(기록에서 그 물체의 줄만 되돌림)', '물리 시뮬레이션에 기댄 붙이기'],
  ['테디(연구, 1999)', '버튼·메뉴 없는 그리기 화면', '선의 꼴과 모델에 대한 자리로 연산을 고름 [C31]', '-', '-', '표시 종류 × 자리로 연산 고르기, 낙서 = 지우기 [C32, C33]', '자유 곡면(우리 범위 밖)'],
];

function article() {
  const optRows = OPTIONS.map((o) => { const f = summarize(runFisher(o.id)), j = summarize(runJewish(o.id)); return [`${o.id}. ${o.name}`, o.rule, `${f.frame} · 각 ${f.angles.join(', ')}°${f.gap ? ' · 겹친 칸 미정' : ''}${f.bridge ? ' · 전이 선' : ''}`, `${j.frame} · 각 ${j.angles.join(', ')}°${j.gap ? ' · 빈칸 미정' : ''}${j.bridge ? ' · 전이 선' : ''}`]; });
  return {
    sections: [
      { title: '1. 무엇을 정해야 하나: 화면은 기록을 보이는 뷰다', body: [
        '책임자는 작업 화면을 라이노, 그래스호퍼, 피그마, VS Code 와 게임에서 배우자고 했고, 건축가가 마우스를 쥐는 순간을 줄여 태블릿에서 도면 위에 덧그리듯 고치기를 바랐다 [C43]. 이 보고서는 그 바람을 우리 원본에 붙여 본다. 우리 원본은 **액션 기록**, 곧 동사와 인자로 된 줄의 목록이고, 화면에서 손으로 한 편집은 늘 기록 끝에 새 줄로 붙는다 [C34]. 그러므로 작업 화면은 그림을 고치는 곳이 아니라 줄을 만드는 곳이고, 그림은 줄을 다시 펼친 결과다.',
        '네 물음에 답한다. 참고 도구에서 무엇을 가져오고 버릴지(2절), 우리 원본을 보이고 고치는 판이 무엇인지(3절), 펜 표시가 어떤 줄이 되는지(4·5절), 질서가 겹친 자리에서 어느 좌표계로 맞출지(6절)다. 마지막 물음은 12-21 회의에서 책임자가 "잘 고민해야" 한다고 한 것이고, 후보 넷이 이미 나와 있다 [C44, C35].',
      ] },
      { title: '2. 참고 도구 열에서 가져올 것과 버릴 것', body: [
        '도구마다 화면 구성, 고르기, 스냅·좌표계, 기록·되돌리기 네 칸을 보았다(표 1). 공식 도움말을 연 것은 원문확인, 팬 위키·안내서만 본 것은 2차자료, 기억은 추정으로 적었다.',
        { table: { caption: '표 1. 참고 도구 비교(일곱 + 태블릿 앱 둘 + 연구 하나). 근거 번호는 부록 A', head: ['도구', '화면 구성', '고르기', '스냅·좌표계', '기록·되돌리기', '가져올 것', '버릴 것'], rows: TOOLS } },
        '**화면 구성**은 VS Code 의 판 배치가 우리에게 가장 가깝다. 편집기 하나를 가운데 두고 옆 막대, 아래 패널, 대화가 있는 둘째 옆 막대를 둔다 [C12]. 우리 말로 바꾸면 편집기는 캔버스, 아래 패널은 기록 창, 둘째 옆 막대는 대화다. 명령 팔레트처럼 모든 동사를 이름으로 부르는 입구 하나도 가져온다 [C13]. 피그마에서는 층 패널의 항목에 손을 올리면 캔버스의 그 개체가 밝아지는 짝 보기를 가져온다 [C10]. 우리에게 이 짝은 기록 창의 줄과 캔버스의 요소다.',
        '**고르기**는 세 갈래다. 피그마는 누르면 부모를 고르고 두 번 누를 때마다 한 단계씩 안으로 들어간다 [C9]. 마인크래프트는 화면 가운데 십자선이 겨눈 블록과 면이 곧 다음 동작의 대상이다 [C21]. 러스트는 놓기 전에 놓을 수 있는지를 파랑·빨강 미리보기로 보인다 [C24]. 우리 분류에서는 피그마 꼴이 매스 → 층 → 범위 → 실로 내려가는 고르기에 맞고, 러스트 꼴은 펜 선을 놓기 전의 줄 미리보기(검사 통과 여부)에 맞는다.',
        '**스냅과 좌표계**에서는 라이노와 스케치업이 기준이다. 라이노의 개체 스냅은 커서를 기하의 정확한 자리에 묶고, 한 번만 쓰거나 계속 켜 둘 수 있으며, Alt 로 잠시 끈다 [C1, C3]. 스케치업은 그리는 선이 축과 나란하면 축 색으로 알리고, 방향키로 그 축에 잠근다 [C15, C16]. 둘 다 좌표계가 하나라는 전제가 있다. 라이노의 작업 평면 투영이 그나마 "기준 평면을 고른다"는 생각에 가깝다 [C2]. 우리에게는 질서가 여럿이므로 축 색 대신 질서 이름(G1, G2)으로 알리고, 잠금은 질서를 고르는 칩이 된다(6절).',
        '**기록**에서는 라이노의 기록(History)이 경고가 된다. 입력을 고치면 결과가 따라오지만, 결과를 직접 고치면 연결이 끊긴다 [C4, C5]. 우리는 직접 고친 일도 기록 끝의 줄이므로 끊기는 일이 없다 [C34]. 그래스호퍼는 정의가 곧 기록이라는 점이 우리와 같지만 노드 그래프로 보인다 [C7]. 우리 기록은 순서 있는 줄이므로 그래프 창이 아니라 줄 목록 창을 둔다. 게임에서는 젤다의 리콜, 곧 물체 하나의 움직임만 되감는 능력이 눈에 띈다 [C29]. 우리 말로 바꾸면 "이 벽에 걸린 줄만 되돌리기"인데, 이는 앞 줄 고치기와 같아 뒤 줄을 다시 펼쳐야 한다 [C34].',
        '**펜과 손가락**은 Shapr3D 가 분명하게 나눈다. 펜으로 그리고 고르며, 손가락으로 둘러본다 [C20]. 스케치업 iPad 는 펜으로 가볍게 끌면 추론 점만 보이고 세게 누르면 확정하는 방식을 따로 둔다 [C18]. 펜 선을 무엇으로 읽을지는 연구 쪽 테디가 길을 보인다. 테디에는 버튼과 메뉴가 없고, 선의 꼴과 그 선이 모델에 대해 어디에 놓였는지로 연산을 고른다 [C31]. 이 원리를 4절에서 그대로 쓴다.',
      ] },
      { title: '3. 작업 화면 v0: 판 여덟', body: [
        '작업 화면 v0 은 판 여덟이다(그림 1, 표 2) [F1]. 판마다 보이는 원본 칸과 고칠 때 붙는 줄을 정했다. 원칙은 하나다. 원본을 바꾸는 판은 모두 기록 끝에 줄을 붙이고, 앞 줄은 기록 창에서 그 줄을 골랐을 때만 고친다 [C34]. 평가 판은 값을 끌어 바꾸지 않고, 바라는 값을 요구로 거는 손잡이만 준다 [C40].',
        { figure: 'F1' },
        { table: { caption: '표 2. 판 목록 v0: 보이는 원본 칸과 고치는 법', head: ['판', '자리', '보이는 원본 칸', '고치면', '근거'], rows: PANELS.map((p) => [`${'①②③④⑤⑥⑦⑧'[Number(p.id.slice(1)) - 1]} ${p.name}`, p.where, p.shows, p.edits, p.basis]) } },
        '펜으로 일할 때는 기록 창을 아래 띠로 접고 캔버스를 넓힌다(그림 2) [F2]. 펜 선 하나는 세 박자로 줄이 된다. 긋고, 손을 떼면 줄 미리보기가 뜨고, 확인하면 끝에 붙는다. 미리보기는 러스트의 파랑·빨강처럼 붙일 수 있는지를 함께 보인다 [C24]. 번역 계약의 세 단 검사(문법 → 이름 → 펼쳐 보기)를 지난 줄만 파랑이다 [C38].',
        { figure: 'F2' },
      ] },
      { title: '4. 펜 표시를 액션 줄로', body: [
        '펜 표시는 **표시 종류 × 놓인 자리 × 지금 뷰** 세 가지로 줄이 된다. 테디가 선의 꼴과 모델에 대한 자리로 연산을 고른 것과 같은 꼴이다 [C31, C32]. 표시 종류는 곧은 선, 화살표, 동그라미, 닫힌 선, 손글씨, 낙서, 짧은 두 획, 굽은 화살표, 구름 아홉으로 잡았다. 같은 곧은 선도 평면의 실 안에서는 벽 그리기, 쌓기 단면의 띠 안에서는 범위 쪼개기, 매스를 가로지르면 덩어리 쪼개기다(표 3).',
        { table: { caption: '표 3. 펜 표시 → 액션 줄 대응표 v0. 동사는 #105·#106·#108·#110 시험 표기에 있는 것만 썼다', head: ['표시', '놓인 자리', '뷰', '줄(시험 표기)', '동사 출처', '비고'], rows: PEN.map((p) => [p.mark, p.at, p.view, p.line, p.from, p.note]) } },
        { figure: 'F3' },
        { figure: 'F4' },
        `스무 줄 가운데 ${PEN.filter((p) => p.verb && !p.verb.startsWith('(')).length}줄은 이미 있는 동사로 적혔다. 동그라미는 고르기라서 줄을 만들지 않고, 손글씨 문장은 번역 계약으로 넘긴다 [C38]. **동사 없음**은 둘이다. 굽은 화살표(돌리기)는 ADR-0048 에 따라 돌린 국소 격자 놓기와 다시 놓기로 펼칠 줄임말이어야 하는데 펼침 규칙이 아직 없다 [C35]. 구름·물음표는 건축가가 도면에 가장 흔히 덧그리는 표시지만 모델을 바꾸지 않는 메모라서 기록에 들어갈지부터 정해야 한다(D-178).`,
        '표시 하나에 후보 줄이 둘 이상이면 되묻는다. 벽 위의 짧은 두 획은 뚫기지만 문인지 창인지가 표시에 없다(그림 4 d) [F4]. 이것은 번역 계약의 규칙, 곧 인자에는 사람이 준 값만 적고 모호하면 되묻는다는 규칙과 같다 [C38]. 스냅으로 붙은 축은 사람이 미리보기에서 보고 확인한 값이므로 사람이 준 값으로 본다. 이것은 우리 해석이고 D-177 에 올렸다.',
      ] },
      { title: '5. 매스 + 프로그램을 손가락과 펜으로', body: [
        '무지개떡 화면의 조작은 #108 의 편집 여덟을 그대로 쓰고 몸짓만 붙였다(표 4). 손가락은 고르기와 크게 끌기(층 더하기), 펜은 긋기·칠하기·낙서를 맡는다. 왼손으로 용도 칩을 누른 채 오른손 펜으로 층 띠를 문지르면 칠하기다. 칠하기는 범위 쪼개기 + 정하기로 펼치는 줄임말이다 [C37].',
        { table: { caption: '표 4. 무지개떡 손·펜 조작 → 액션 줄(#108 편집표를 입력으로)', head: ['조작', '몸짓', '#108 편집', '붙는 줄'], rows: TOUCH.map((t) => [t.act, t.hand, t.edit ?? '-', t.lines.length ? t.lines.join(' + ') : t.note]) } },
        '그림 5 는 층 고르기 → 칠하기 → 경계 끌기의 순서와 기록 창을 함께 보인다 [F5]. 층을 누르는 일은 줄을 만들지 않지만, 기록 창은 그 층의 용도 범위를 만든 줄을 가리킨다. 피그마의 층 패널 짝 보기를 기록 창으로 옮긴 것이다 [C10]. 경계 끌기 뒤 2층은 상업과 공공이 겹치고 면적 KPI 가 미정이 된다. 이것은 #108 에서 이미 나온 결과다 [C37].',
        { figure: 'F5' },
        '매스를 하나로 그릴지 여럿으로 그릴지는 기본이 없다 [C39]. 스케치에서는 닫힌 선의 수가 덩어리 놓기 줄의 수가 되고, 한 덩어리를 가로지르는 칼선은 덩어리 쪼개기가 된다(그림 6) [F6]. 매스가 둘이면 이음이 아직 없다고 알리기만 하고 이음을 지어내지 않는다. 사람의 스케치는 탐색이 만든 후보들과 같은 판에 놓이는 안 하나다 [C39].',
        { figure: 'F6' },
      ] },
      { title: '6. 겹친 질서에서 프레임 고르기', body: [
        '질서가 겹친 칸에서 펜 선을 어느 격자에 맞출지에 대해 후보 넷을 #106 의 두 건물 위에서 같은 펜 선으로 시험했다(표 5) [C44]. 맞추는 것은 선의 방향뿐이고 자리는 펜이 그은 대로 둔다. 시험 장면은 피셔 하우스의 현관 겹침(그림 7)과 유대인 박물관의 빈칸 하나(그림 9)다 [F7, F9].',
        { table: { caption: '표 5. 프레임 고르기 선택지와 두 건물에서의 결과(frame.mjs 계산)', head: ['선택지', '규칙', '피셔 하우스', '유대인 박물관'], rows: optRows } },
        { figure: 'F7' },
        { figure: 'F8' },
        { figure: 'F9' },
        { figure: 'F10' },
        '네 규칙은 각자 한 곳에서 무너진다 [C45]. (가) 나중 질서는 늘 답을 내지만, 유대인 박물관에서는 나중에 놓인 빈칸 줄의 0° 가 띠 전체를 이겨 벽과 어긋난 선을 만든다 [F10]. 기록 순서는 설계의 위계가 아니다. (나) 공간의 국소 격자(D-005 C′)는 공간이 하나뿐인 곳에서는 옳지만, 올리기(교차)로 겹친 칸은 두 공간 모두의 것이라 답을 내지 못한다 [C36]. 두 건물 모두 겹침이 교차였으므로 두 곳 다 미정이 남았다. (다) 사람이 지정하면 늘 옳지만 매번 고르게 하면 펜이 느려진다. (라) 전이 구역은 미정을 메우지만, 메운 선은 어느 질서에도 맞지 않는다.',
        '그래서 조합을 추천한다(D-176). 공간이 하나인 곳은 (나), 교차로 겹친 칸은 (가)의 답을 미리보기로 먼저 보이고 다른 질서를 칩 하나로 바꾸게 하며(다), 전이 구역은 사람이 그 칸에 "전이"를 지정할 때만 쓴다(라). 어느 규칙으로 맞췄든 줄에는 맞춘 축의 이름이 남는다. 예를 들어 벽 그리기의 끝점이 "축 1 + 3 m" 처럼 축을 가리키므로 [C34], 화면 규칙을 나중에 바꿔도 이미 붙은 줄을 다시 펼친 결과는 바뀌지 않는다. 이것은 우리 해석이며, 덮기로 겹친 칸과 세 질서 이상이 겹친 칸은 시험하지 않았다.',
      ] },
    ],
    conclusion: [
      '첫째, 작업 화면은 판 여덟이고 판마다 원본 칸이 정해진다. 캔버스·기록 창·질서 층·형식 기록·줄 미리보기·대화·평가·위 띠다. 그래서 우리에게는, 화면 설계를 정의서처럼 "판 = 보이는 원본 칸 + 고치면 붙는 줄"로 적으면 화면을 바꿔도 원본 계약이 흔들리지 않는다. VS Code 의 판 배치와 피그마의 짝 보기, 러스트의 놓기 전 미리보기를 가져온다.',
      '둘째, 펜 표시는 종류 × 자리 × 뷰로 줄이 된다. 스무 경우 가운데 열여섯이 이미 있는 동사로 적혔고, 동사 없음은 돌리기 표시와 구름 메모 둘이다. 그래서 우리에게는, 펜 입력이 새 동사를 거의 요구하지 않으며, 남은 일은 표시 분류기와 되물음 규칙을 펜에도 거는 것이다. 무지개떡 조작 여덟도 #108 의 줄 그대로다.',
      '셋째, 겹친 질서의 프레임 고르기는 한 규칙으로 닫히지 않는다. 나중 질서는 위계를 잘못 읽고, 공간의 국소 격자는 교차 칸에서 답이 없다. 그래서 우리에게는, 공간 격자 기본 + 교차 칸은 나중 질서를 미리 보이고 칩으로 바꾸기 + 줄에는 축 이름을 남기는 조합이 되돌리기 쉬운 출발점이다(D-176, 가장 중요).',
      '남은 일은 펜 표시 분류기를 합성 선으로 시험하는 것과, 덮기 겹침·세 질서 겹침·기운 질서에서 프레임 규칙을 다시 보는 것이다.',
    ],
  };
}

// ---------- 출처와 주장 ----------
const SOURCES = [
  { id: 'S1', title: 'McNeel, Rhino 8 도움말: Object snaps', url: 'https://docs.mcneel.com/rhino/8/help/en-us/user_interface/object_snaps.htm', kind: '원전' },
  { id: 'S2', title: 'McNeel, Rhino 8 도움말: History', url: 'https://docs.mcneel.com/rhino/8/help/en-us/commands/history.htm', kind: '원전' },
  { id: 'S3', title: 'Modelab, The Grasshopper Primer (Third Edition) 1.1.2 The Grasshopper UI', url: 'https://modelab.gitbooks.io/grasshopper-primer/1-foundations/1-1/2_the-grasshopper-ui.html', kind: '해설' },
  { id: 'S4', title: 'Figma Learn, Select layers and objects', url: 'https://help.figma.com/hc/en-us/articles/360040449873', kind: '원전' },
  { id: 'S5', title: 'Visual Studio Code 문서, User interface', url: 'https://code.visualstudio.com/docs/getstarted/userinterface', kind: '원전' },
  { id: 'S6', title: 'SketchUp Help, Introducing Drawing Basics and Concepts', url: 'https://help.sketchup.com/en/article/3000083', kind: '원전' },
  { id: 'S7', title: 'SketchUp Help, SketchUp for iPad: Getting Started', url: 'https://help.sketchup.com/de/sketchup-ipad/getting-started', kind: '원전' },
  { id: 'S8', title: 'SketchUp Help, SketchUp for iPad: Freehand Tool', url: 'https://help.sketchup.com/en/sketchup-ipad/freehand-tool', kind: '원전' },
  { id: 'S9', title: 'Shapr3D Help Center, Keyboard shortcuts, gestures, and hotkeys', url: 'https://support.shapr3d.com/hc/en-us/articles/7873906073884', kind: '원전' },
  { id: 'S10', title: 'Minecraft Wiki(팬 위키), Heads-up display', url: 'https://minecraft.fandom.com/wiki/Heads-up_display', kind: '해설' },
  { id: 'S11', title: 'Corrosion Hour(팬 안내서), Rust Building Plan', url: 'https://www.corrosionhour.com/rust-items/building-plan/', kind: '해설' },
  { id: 'S12', title: 'Nintendo, Get to know Link’s four new abilities in Tears of the Kingdom', url: 'https://nintendo.com/whatsnew/get-to-know-links-four-new-abilities-in-the-legend-of-zelda-tears-of-the-kingdom', kind: '원전' },
  { id: 'S13', title: 'Igarashi, Matsuoka, Tanaka, Teddy: A Sketching Interface for 3D Freeform Design, SIGGRAPH 99', url: 'https://www-ui.is.s.u-tokyo.ac.jp/~takeo/papers/siggraph99.pdf', kind: '논문' },
  { id: 'S14', title: 'ADR-0047 직접 편집은 기록 끝에 붙는다 (docs/adr/ADR-0047-action-log-contract-v01.md)', kind: '원전' },
  { id: 'S15', title: 'ADR-0048 걸린 질서, 회전·꺾기는 질서 놓기 (docs/adr/ADR-0048-order-link-and-rotation.md)', kind: '원전' },
  { id: 'S16', title: '12-07 저녁 회의록 6절 D-005 (meetings/2026-12-07-evening.md)', kind: '원전' },
  { id: 'S17', title: 'ADR-0059 다이어그램 뷰와 #108 보고서 (docs/adr/ADR-0059-diagram-view.md, research/reports/2026-12-23-diagram-view/)', kind: '원전' },
  { id: 'S18', title: 'ADR-0060 번역 계약 (docs/adr/ADR-0060-translation-contract.md)', kind: '원전' },
  { id: 'S19', title: 'ADR-0051 기능의 범위와 형식의 범위 (docs/adr/ADR-0051-function-and-form-ranges.md)', kind: '원전' },
  { id: 'S20', title: 'ADR-0054 평가 네 층 (docs/adr/ADR-0054-evaluation-layers.md)', kind: '원전' },
  { id: 'S21', title: '#106 보고서의 액션 기록과 다시 펼치기 (research/reports/2026-12-21-axis-order-forms/log.mjs)', kind: '원전' },
  { id: 'S22', title: '책임자 메모 12-21 (meetings/2026-12-21-owner-memo.md)', kind: '원전' },
  { id: 'S23', title: '12-21 저녁 회의록 (meetings/2026-12-21-evening.md)', kind: '원전' },
  { id: 'S24', title: '우리 계산: frame.mjs, gen.mjs, results.json (이 폴더)', kind: '계산' },
  { id: 'S25', title: '기억과 우리 판단(원문 미확인)', kind: '추정' },
];
const C = (id, claim, source, locator, quote, grade, verifier = '') => ({ id, claim, source, locator, quote, grade, verifier });
const CLAIMS = [
  C('C1', '라이노의 개체 스냅은 마커를 개체 위 정확한 자리로 묶고, 한 번만 쓰거나 계속 켜 둘 수 있다.', 'S1', 'Object snaps 첫 문단, Persistent / One-time', 'Object snaps can persist from pick to pick, or can be activated for one pick only.', '원문확인'),
  C('C2', '라이노 개체 스냅 패널의 Project 는 스냅 점을 지금의 작업 평면에 투영한다.', 'S1', 'Osnap panel, Project', '', '원문확인'),
  C('C3', '라이노는 점을 묻는 동안 Alt 를 누르면 개체 스냅을 잠시 끈다.', 'S1', 'Osnap panel 조작 설명', '', '원문확인'),
  C('C4', '라이노의 기록(History)은 명령의 입력과 결과를 잇고, 입력을 고치면 결과가 갱신된다.', 'S2', 'History 명령, Record History / Update', '', '원문확인'),
  C('C5', '라이노에서 결과 개체를 직접 고치거나 결합하면 기록이 끊긴다.', 'S2', 'BrokenHistoryWarning', 'Joining objects breaks history on the objects.', '원문확인'),
  C('C6', '라이노 화면은 명령줄, 뷰포트 넷, 오른쪽 패널로 구성된다.', 'S25', '기억', '', '추정'),
  C('C7', '그래스호퍼의 캔버스에서 구성 요소의 출력은 다음 구성 요소의 입력으로 선을 따라 이어진다.', 'S3', '1.1.2, 1.1.2.5 The Canvas', 'the primary workspace for creating Grasshopper definitions', '2차자료'),
  C('C8', '그래스호퍼는 고른 구성 요소의 기하를 라이노 뷰포트에서 반투명 초록, 고르지 않은 것을 반투명 빨강으로 보인다.', 'S3', '1.1.2.11 The Canvas Toolbar', '', '2차자료'),
  C('C9', '피그마에서 묶음 안 개체를 누르면 부모가 골라지고, 두 번 누르거나 Enter 로 한 단계 안으로, 수정키를 누른 채 누르면 곧바로 깊은 층을 고른다.', 'S4', 'Select layers and objects, nested layers', 'Hold down the modifier key to select the top-level frame or a nested layer.', '원문확인'),
  C('C10', '피그마는 캔버스의 모든 개체에 층 패널의 항목이 있고, 항목에 손을 올리면 캔버스에서 그 자리가 밝아진다.', 'S4', 'Layers panel', 'Every object in the canvas has a corresponding layer in the Layers panel.', '원문확인'),
  C('C11', '피그마는 버전 기록과 여러 사람의 동시 편집을 지원한다.', 'S25', '기억', '', '추정'),
  C('C12', 'VS Code 화면은 활동 막대, 기본 옆 막대, 편집기, 아래 패널, 상태 막대, 둘째 옆 막대로 나뉘고, 둘째 옆 막대에는 기본으로 대화 뷰가 있다.', 'S5', 'User interface, Basic layout', '', '원문확인'),
  C('C13', 'VS Code 의 명령 팔레트는 여러 명령을 한곳에서 부른다.', 'S5', 'Command Palette', 'The Command Palette provides access to many commands.', '원문확인'),
  C('C14', 'VS Code 는 편집기 위 이동 경로(breadcrumbs)와 오른쪽 미니맵으로 지금 자리와 전체를 보인다.', 'S5', 'Breadcrumbs, Minimap', '', '원문확인'),
  C('C15', '스케치업의 추론은 점·선·모양 추론으로 나뉘고, 선의 색이 그 선이 맞춘 축을 알린다.', 'S6', 'Inference engine, Linear inferences', 'The color of the line represents the axis that line is aligned to.', '원문확인'),
  C('C16', '스케치업에서 방향키는 그리는 선을 축에 잠그고, Shift 는 지금 방향이나 평면에 잠근다.', 'S6', 'Locking inferences', '', '원문확인'),
  C('C17', '스케치업은 그린 뒤 측정 상자에 정확한 길이나 좌표를 넣을 수 있다.', 'S6', 'Measurements box', '', '원문확인'),
  C('C18', '스케치업 iPad 는 펜 설정으로 종이처럼 그리는 Just Draw 와, 가볍게 끌면 추론하고 세게 눌러 확정하는 Click-Move-Click 을 두며, 두 손가락 누르기는 되돌리기, 세 손가락 누르기는 다시 하기다.', 'S7', 'Getting Started, Apple Pencil 설정·제스처', 'we recommend you use an Apple Pencil in Just Draw mode', '원문확인'),
  C('C19', '스케치업 iPad 의 자유 곡선 도구는 손으로 그은 선을 면을 나눌 수 있는 곡선 개체로 만들고, 축 잠금은 한 번만 걸린다.', 'S8', 'Freehand Tool, Overview / Tool Modes', 'Inference Locks are one-time operations.', '원문확인'),
  C('C20', 'Shapr3D 는 펜으로 그리고 기하와 상호작용하며, 손가락으로 모델 공간을 둘러보게 하고, 세 손가락 쓸기로 되돌린다.', 'S9', 'Keyboard shortcuts, gestures, and hotkeys', 'use the pen to sketch and interact with geometry, and your fingers to navigate the modeling space', '원문확인'),
  C('C21', '마인크래프트의 십자선은 화면 가운데에서 초점을 둔 블록이나 개체를 가리키고, 핫바는 아홉 칸이며 마우스 휠이나 1~9 로 고른다.', 'S10', 'Heads-up display, Crosshair / Hotbar', '', '2차자료'),
  C('C22', '마인크래프트의 세계는 1 m 블록 격자 하나로 되어 있고 격자를 돌릴 수 없다.', 'S25', '기억', '', '추정'),
  C('C23', '마인크래프트의 생존 모드에는 되돌리기가 없다.', 'S25', '기억', '', '추정'),
  C('C24', '러스트의 건축 계획은 커서를 따라오는 반투명 미리보기를 보이고, 놓을 수 있으면 밝은 파랑, 못 놓으면 빨강·주황이 된다. 오른쪽 버튼을 누른 채 부품을 고른다.', 'S11', 'Building Plan, 놓기 설명', 'Once the object lights up bright blue, it is ready to place.', '2차자료'),
  C('C25', '러스트에서는 이미 놓인 기초와 벽의 모서리·변을 겨누어 부품을 붙이고, 마우스 휠로 돌린다.', 'S11', 'Building Plan, snapping / rotation', '', '2차자료'),
  C('C26', '러스트의 도구 상자는 주변 반경에 주인만 지을 수 있는 건축 권한을 만든다.', 'S11', 'Tool Cupboard', '', '2차자료'),
  C('C27', '러스트에서 기초를 돌려 놓으면 뒤에 붙는 부품은 세계가 아니라 그 건물의 방향을 따른다.', 'S25', '기억', '', '추정'),
  C('C28', '왕국의 눈물의 울트라핸드는 물체를 집어 돌리고 다른 물체에 붙인다.', 'S12', 'Ultrahand', 'The Ultrahand ability allows you to pick up an object, rotate it, and then attach it to other objects.', '원문확인'),
  C('C29', '왕국의 눈물의 리콜은 물체 하나의 움직임을 되감는다.', 'S12', 'Recall', 'Use Recall to rewind an object’s movement.', '원문확인'),
  C('C30', '왕국의 눈물의 오토빌드는 전에 만든 장치를 다시 짓는다.', 'S25', '기억(zeldawiki 접속 불가)', '', '추정'),
  C('C31', '테디에는 모델링용 버튼과 메뉴가 없고, 선의 꼴과 그 선이 모델에 대해 놓인 자리, 지금 모드로 연산을 고른다.', 'S13', '4.1 절, 그림 4', '', '원문확인'),
  C('C32', '테디에서 빈 화면의 닫힌 선은 새 개체를 만들고, 개체를 가로지르는 선은 자른다.', 'S13', '4.2 Creation, 4.5 Cutting', 'A cutting operation starts when the user draws a stroke that runs across the object.', '원문확인'),
  C('C33', '테디는 선 길이와 볼록 껍질 둘레의 비가 1.5 를 넘으면 낙서로 보고 그린 선을 지운다.', 'S13', '4.3 절, 각주 1', '', '원문확인'),
  C('C34', '직접 편집(끌기·옮기기·정하기·지우기)은 늘 기록 끝에 새 줄로 붙고, 앞 줄은 기록 창에서 그 줄을 골라 고칠 때만 바뀌며, 벽 그리기의 끝점은 축 참조(축 + 거리)로 적는다.', 'S14', '결정 1(D-128), #105 replay.mjs QLOG', '', '원문확인'),
  C('C35', '회전·꺾기는 질서 쪽 표기(국소 격자 놓기, 경로 놓기)가 원본이고 "돌리기"는 줄임말이며, 겹친 영역의 프레임 선택은 열린 질문으로 #112 에 넘어왔다.', 'S15', '결정 2(D-134), 결과: 열린 질문', '', '원문확인'),
  C('C36', 'D-005 C′안은 공간이 자기 국소 축·격자를 데리고 다니고, 겹친 곳은 올리기의 덮기·교차가 정한다는 방향이다.', 'S16', '6절 D-005', '', '원문확인'),
  C('C37', '층 칠하기는 범위 쪼개기 + 정하기로 펼치는 줄임말이고, #108 의 무지개떡 편집 여덟(E1~E8)은 기록 끝에 붙으며 경계 흐리기는 면적 KPI 를 미정으로 만든다.', 'S17', 'ADR-0059 결정 1(D-166), #108 diagram.mjs EDITS, 요약 3줄', '', '원문확인'),
  C('C38', '번역 출력은 줄 묶음·되물음·거절 셋이고, 인자에는 사람이 말하거나 선택으로 가리킨 값만 적으며, 줄은 문법 → 이름 → 펼쳐 보기 세 단 검사를 지나야 붙는다.', 'S18', '결정 1·2(D-170, D-171)', '', '원문확인'),
  C('C39', '한 매스로 갈지 쪼갤지는 기본을 두지 않고, 탐색이 두 쪽을 견주거나 사람이 스케치해 정하며, 이음은 매스가 여럿일 때만 쓴다.', 'S19', '결정 2(D-145)', '', '원문확인'),
  C('C40', '평가는 거르기·알림·점수·다양성 축 네 층이고, KPI 다이어그램의 값 끌기는 막고 바라는 값을 요구로 거는 손잡이를 준다.', 'S20', 'ADR-0054 결정 1, ADR-0059 결정 3(D-168)', '', '원문확인'),
  C('C41', '피셔 하우스 기록에서 G1 이 먼저(F1), G2 가 G1 기준 45° 로 나중에(F3) 놓였고, 거실동은 침실동 위에 교차로 올려 겹친 칸에 "현관" 라벨을 붙였다.', 'S21', 'FISHER F1~F5', '', '원문확인'),
  C('C42', '유대인 박물관 기록에서 경로 P 가 먼저(J1), 격자 G4 가 나중에(J4) 놓였고, 빈칸 줄 L 을 띠 B 위에 교차로 올려 겹친 칸에 "빈칸" 라벨을 붙였다.', 'S21', 'JEWISH J1~J6', '', '원문확인'),
  C('C43', '책임자는 작업 화면을 라이노·그래스호퍼·피그마·VS Code·게임·스케치업에서 참고하자고 했고, 건축가가 마우스를 쥐는 순간을 줄여 태블릿에서 덧그리듯 고치기를 바랐다.', 'S22', 'ui/ux에 대한 고민 1·2', '건축가들이 마우스를 쥐는 순간을 줄이고 싶다.', '원문확인'),
  C('C44', '12-21 회의는 겹치는 영역의 프레임 선택 후보 넷(나중 질서, 공간의 국소 격자, 사람 지정, 전이 구역)을 #112 에서 보기로 했다.', 'S23', '44행', '', '원문확인'),
  C('C45', '같은 펜 선을 네 규칙으로 맞추면 두 건물 모두에서 나중 질서는 나중 격자 하나(G2, G4)로, 공간의 국소 격자는 교차 칸을 미정으로, 사람 지정은 고른 질서로, 전이 구역은 맞추지 않은 이음선으로 끝난다.', 'S24', 'frame.mjs frameStroke·frameJewish, results.json options', '', '원문확인', 'frame.test.mjs'),
];

// ---------- 조립 ----------
const figs = [wireframe(), penFlow(), ...penMarks(), rainbow(), massSketch(), fisherOverview(), fisherOptions(), jewishOverview(), jewishOptions()];
const art = article();
const grades = ['원문확인', '2차자료', '추정'].map((g) => CLAIMS.filter((c) => c.grade === g).length);
const G = `원문확인 ${grades[0]} / 2차자료 ${grades[1]} / 추정 ${grades[2]}`;
const nVerb = PEN.filter((p) => p.verb && !p.verb.startsWith('(')).length, nNone = PEN.filter((p) => !p.verb).length;

// 확인 방법 (1): 판마다 보이는 칸과 고치는 법이 있다
check('확인 1: 판마다 보이는 원본 칸과 고치는 법이 적혀 있다', PANELS.every((p) => p.shows && p.edits && p.basis));
check('확인 1: 그림 1 에 판 여덟의 "원본:" 표시가 있다', figs[0].shapes.filter((s) => s.kind === 'text' && s.text.includes('원본:')).length === PANELS.length);
// 확인 방법 (2): 선택지마다 두 건물에 그렸다
const f8 = figs.find((f) => f.id === 'F8'), f10 = figs.find((f) => f.id === 'F10');
check('확인 2: 선택지 넷 × 피셔 하우스', f8.panels.length === OPTIONS.length && f8.panels.every((p) => p.shapes.some((s) => s.role === 'accent')));
check('확인 2: 선택지 넷 × 유대인 박물관', f10.panels.length === OPTIONS.length && f10.panels.every((p) => p.shapes.some((s) => s.role === 'accent')));
check('펜 대응표의 동사 없음은 D-178 에 올렸다', PEN.filter((p) => !p.verb).every((p) => p.note === 'D-178'));

const data = {
  id: 'R-2026-12-24-workspace-ui',
  title: '작업 화면과 조작 방식 v0: 참고 도구 비교, 펜 표시 → 액션, 겹친 질서의 프레임 고르기',
  date: '2026-12-24', dept: 'research', issue: 112,
  summary: [
    '참고 도구 열(라이노·그래스호퍼·피그마·VS Code·스케치업·마인크래프트·러스트·왕국의 눈물 + 태블릿 앱, 테디)을 화면·고르기·스냅·기록으로 견주고, 작업 화면 v0 을 판 여덟으로 그렸다. 판마다 보이는 원본 칸과 고치면 붙는 줄을 적었다(그림 1·2, 표 2).',
    `펜 표시 → 액션 줄 대응표 v0: 표시 종류 × 놓인 자리 × 뷰로 스무 경우, 있는 동사 ${nVerb}, 줄 없음 2(고르기·번역), 동사 없음 ${nNone}(돌리기 표시, 구름 메모). 무지개떡 조작 여덟은 #108 편집 줄 그대로다(표 3·4, 그림 3~6).`,
    '겹친 질서의 프레임 고르기 넷을 #106 두 건물에 같은 펜 선으로 그렸다. 나중 질서는 유대인 박물관에서 벽과 어긋나고, 공간의 국소 격자(C′)는 교차 칸에서 미정이 남는다(그림 7~10).',
    '추천: 공간 격자 기본 + 교차 칸은 나중 질서를 미리 보이고 칩으로 바꾸기 + 줄에 축 이름을 남기기. 결정 요청 넷(D-176~179), 가장 중요한 것은 D-176.',
    `주장 ${CLAIMS.length}개: ${G}. 젤다 위키(오토빌드)는 접속 불가.`,
  ],
  abstract: '책임자는 건축가가 마우스 대신 태블릿 위에 덧그리듯 설계를 고치기를 바랐다. 이 보고서는 그 작업 화면을 우리 원본, 곧 액션 기록에 붙여 보았다. 참고 도구 열을 공식 도움말로 견주어 VS Code 의 판 배치, 피그마의 층 패널 짝 보기, 러스트의 놓기 전 미리보기, Shapr3D 의 펜·손가락 역할 나누기, 테디의 "선의 꼴 × 자리로 연산 고르기"를 가져왔다. 작업 화면 v0 은 판 여덟이고, 판마다 보이는 원본 칸과 고치면 기록 끝에 붙는 줄을 정했다. 펜 표시 스무 경우 가운데 열여섯은 이미 있는 동사로 적혔고, 동사가 없는 것은 돌리기 표시와 구름 메모 둘이었다. 무지개떡 화면의 조작 여덟은 #108 의 편집 줄을 그대로 쓴다. 마지막으로 질서가 겹친 칸에서 어느 격자에 맞출지에 대한 후보 넷을 #106 의 피셔 하우스와 유대인 박물관에 같은 펜 선으로 시험했다. 어느 하나도 혼자서는 닫히지 않아, 공간 격자를 기본으로 하고 교차 칸에서만 나중 질서를 미리 보여 사람이 바꾸게 하는 조합을 추천한다.',
  questions: [
    '참고 도구(라이노, 그래스호퍼, 피그마, VS Code, 스케치업, 게임 둘 이상)의 화면 구성과 고르기·조작 방식에서 무엇을 가져오고 무엇을 버릴까?',
    '우리 원본(액션 기록, 질서, 형식 기록)을 보이고 고치려면 화면에 어떤 판이 있어야 하나?',
    '도면 위에 덧그린 펜 표시(선, 동그라미, 화살표, 손글씨)는 어떤 액션 줄이 되나? 매스 + 프로그램 화면에서는?',
    '질서가 겹친 자리에서 좌표계·스냅 격자를 무엇으로 고를까: 나중 질서, 공간의 국소 격자(D-005 C′), 사람 지정, 전이 구역?',
  ],
  method: '도구마다 공식 도움말(라이노, 피그마, VS Code, 스케치업, 스케치업 iPad, Shapr3D, 닌텐도)과 연구 논문(테디)을 웹 검색으로 찾아 열었고, 그래스호퍼는 Modelab 의 입문서, 마인크래프트와 러스트는 팬 위키·안내서로 보아 2차자료로 적었다. 저장소에서는 책임자 메모, 12-07·12-21 회의록, ADR-0047·0048·0051·0054·0059·0060, #105·#106·#108·#110 보고서를 읽었다. 펜 대응표는 이미 있는 시험 표기의 동사만 쓰고, 없으면 "동사 없음"으로 적었다. 무지개떡 조작은 #108 의 EDITS 를 코드에서 직접 가져왔다. 프레임 고르기는 #106 의 log.mjs 로 두 건물을 다시 펼친 기하 위에서, 펜 선 하나를 네 규칙으로 맞추는 계산(frame.mjs)을 하고 도판을 같은 결과에서 그렸다. 맞추는 것은 방향뿐이고 자리는 펜대로 둔다. 확인 방법 두 가지(판마다 원본 칸, 선택지마다 두 건물)는 gen.mjs 와 frame.test.mjs 가 검사한다.',
  sources: SOURCES,
  claims: CLAIMS,
  sections: art.sections,
  conclusion: art.conclusion,
  limitations: [
    '화면을 실제로 만들어 사람이 써 보지 않았다. 판 배치와 몸짓은 문헌과 우리 원본에서 끌어낸 제안이다.',
    '펜 표시 분류(낙서·화살표·손글씨 가르기)는 시험하지 않았다. 테디의 낙서 판정 비만 옮겼다.',
    '프레임 시험은 선 하나 × 건물 둘이고 겹침은 모두 교차였다. 덮기 겹침, 세 질서 이상의 겹침, 기운 질서, 층마다 다른 격자는 보지 않았다. 맞추는 것은 방향뿐이고 끝점을 축에 붙이는 일은 빼었다.',
    '#106 의 유대인 박물관 좌표와 피셔 하우스의 맞닿는 자리는 추정 도식이다.',
    'zeldawiki 의 오토빌드 문서는 접속 불가였다(C30 추정). 러스트 공식 위키 문서에는 놓기 방식 설명이 없어 팬 안내서를 썼다. 라이노 화면 구성(C6), 피그마 동시 편집(C11), 마인크래프트(C22, C23), 러스트 건물 방향(C27)은 기억이다.',
    '디자인 시스템(색, 글꼴, 컴포넌트)과 편집기 구현은 범위 밖이다.',
  ],
  next: [
    '펜 표시 분류기 v0 시험: 합성한 손 선(곧은 선, 화살표, 닫힌 선, 낙서, 두 획)을 종류 × 자리 × 뷰로 판정해 맞힌 비율과 되물음 비율을 잰다.',
    '겹친 질서 프레임 규칙 v1: 덮기 겹침, 세 질서 겹침, 기운 질서, 층마다 다른 격자에서 D-176 조합을 다시 시험하고, 끝점 축 붙이기까지 넣는다.',
  ],
  figures: figs,
};

writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ grades: G, options: OPTIONS.map((o) => ({ option: o.id, fisher: summarize(runFisher(o.id)), jewish: summarize(runJewish(o.id)) })), pen: { cases: PEN.length, withVerb: nVerb, none: nNone }, checks }, null, 1) + '\n');
console.log(`data.json: 도판 ${figs.length}, 주장 ${CLAIMS.length} (${G}), 검사 ${checks.filter((c) => c.ok).length}/${checks.length}`);
