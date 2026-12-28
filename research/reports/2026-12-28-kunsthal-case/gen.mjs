#!/usr/bin/env node
// #140 사례 뜯기 ①: 쿤스트할. model.mjs 의 개념 모형에서 도판·표·검사를 만들어 data.json, results.json 을 쓴다.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
// 경고: 이 실행은 웹 페이지와 도면을 열지 못했다. 높이 차 6 m 와 "기운 바닥판과 경사로들"(#101 이 연 원문 재인용)을
// 뺀 건물 사실은 기억에 기댄 추정이다. 원본 도면을 옮기지 않았고 옮길 수도 없었다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from './model.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = M.results();
const r1 = (v) => Math.round(v * 10) / 10;
const checks = [];
const ck = (name, pass, got) => checks.push({ name, pass: !!pass, got });
const { W, D, dz } = M;
const zn = M.zone;

// ---------------------------------------------------------------- 도형 도우미
const poly = (points, role, label, extra = {}) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...extra });
const line = (points, role, label, extra = {}) => ({ kind: 'polyline', points, role, ...(label ? { label } : {}), ...extra });
const text = (at, t, extra = {}) => ({ kind: 'text', at, text: t, size: 's', anchor: 'middle', role: 'note', ...extra });
const dot = (at, t, role = 'note') => ({ kind: 'dot', at, text: t, role });
const arrow = (points, t, role = 'note', extra = {}) => ({ kind: 'arrow', points, ...(t ? { text: t } : {}), role, ...extra });
const dim = (a, b, offset, t = '') => ({ kind: 'dim', points: [a, b], offset, text: t });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// 그림 칸 안으로 옮기기(단면의 둑이 음수 좌표에 있다)
const mv = ([x, y], dx, dy) => [Math.round((x + dx) * 100) / 100, Math.round((y + dy) * 100) / 100];
const shift = (shapes, dx, dy) => shapes.map((sh) => {
  const o = { ...sh };
  if (o.points) o.points = o.points.map((p) => mv(p, dx, dy));
  if (o.at) o.at = mv(o.at, dx, dy);
  if (o.labelAt) o.labelAt = mv(o.labelAt, dx, dy);
  if (o.textAt) o.textAt = mv(o.textAt, dx, dy);
  return o;
});
const SDX = 17, SDY = 1.2;

// ---------------------------------------------------------------- F1 축측 (30°/60°, 남서쪽에서)
const c30 = Math.cos(Math.PI / 6), s30 = 0.5;
const P = (x, y, z) => [r1((x * c30 - y * s30) * 10) / 10, r1((x * s30 + y * c30 + z) * 10) / 10];
const OX = 32, OY = 8; // 그림 안으로 옮김
const PP = (x, y, z) => { const [a, b] = P(x, y, z); return [Math.round((a + OX) * 100) / 100, Math.round((b + OY) * 100) / 100]; };
function boxFaces([x0, y0, x1, y1], [z0, z1], label, role = 'mass') {
  const top = [PP(x0, y0, z1), PP(x1, y0, z1), PP(x1, y1, z1), PP(x0, y1, z1)];
  const south = [PP(x0, y0, z0), PP(x1, y0, z0), PP(x1, y0, z1), PP(x0, y0, z1)];
  const west = [PP(x0, y0, z0), PP(x0, y1, z0), PP(x0, y1, z1), PP(x0, y0, z1)];
  const out = [poly(west, role), poly(south, role), poly(top, 'space')];
  out.push(line([...top, top[0]], 'beyond'));
  if (label) out.push(text(PP((x0 + x1) / 2, (y0 + y1) / 2, z1), label));
  return out;
}
const axon = [];
// 땅: 공원(북) 높이 0, 둑(남) 높이 6
axon.push(poly([PP(-8, 0, 0), PP(W + 8, 0, 0), PP(W + 8, D + 12, 0), PP(-8, D + 12, 0)], 'ghost'));
axon.push(poly([PP(-8, -14, dz), PP(W + 8, -14, dz), PP(W + 8, -4, dz), PP(-8, -4, dz)], 'ghost'));
axon.push(text(PP(-4, D + 8, 0), '공원'));
axon.push(text(PP(W + 4, -9, dz), '둑'));
// 그리는 차례: 먼 것부터(동 → 경사로 → 서, 북 → 남)
axon.push(...boxFaces([36, 7, 60, 60], [0, dz], ''));
axon.push(...boxFaces([36, 0, 60, 45], [dz, 13], '홀 2'));
axon.push(text(PP(48, 53, dz), '홀 1 · 옥상'));
// 지붕 위 큰 보(주황 보, 추정): 홀 2 지붕 위 남북, 남쪽으로 내민다
axon.push(line([PP(48, -3, 13.9), PP(48, 45, 13.9)], 'accent', '큰 보', { labelAt: PP(48, -8, 15.5) }));
// 안쪽 경사로와 바깥 경사로(기운 판)
const rampTop = (xa, xb, pts) => [...pts.map(([y, z]) => PP(xb, y, z)), ...pts.slice().reverse().map(([y, z]) => PP(xa, y, z))];
axon.push(poly(rampTop(32, 36, M.R2.pts), 'space'));
axon.push(poly(rampTop(26, 32, M.R1.pts), 'zone'));
axon.push(arrow([PP(29, 54, 0.4), PP(29, 16, 6.4)], '경사로', 'accent'));
axon.push(...boxFaces([0, 30, 26, 60], [0, 12], '강당·식당'));
axon.push(...boxFaces([0, 7, 26, 30], [0, dz], ''));
axon.push(...boxFaces([0, 0, 26, 30], [dz, 12], '홀 3'));
// 도로(건물 아래 동서)
axon.push(arrow([PP(-8, 3.5, 0), PP(W + 8, 3.5, 0)], '도로', 'accent', { textAt: PP(4, -2, 0) }));

// 다이어그램: 길 둘이 상자를 넷으로 가른다
const split = [
  poly(rect(0, 0, 60, 60), 'ghost'),
  poly(rect(0, 7, 26, 60), 'mass', '서: 강당·식당·홀 3'),
  poly(rect(36, 7, 60, 60), 'mass', '동: 홀 1·홀 2'),
  poly(rect(0, 0, 60, 7), 'zone', '도로(동서, 공원 높이)', { labelAt: [46, 4.8] }),
  poly(rect(26, -6, 32, 66), 'zone'),
  text([29, 63], '경사로'),
  poly(rect(32, 7, 36, 60), 'space'),
  text([34, 30], '안'),
  arrow([[29, 62], [29, -4]], '', 'accent'),
  arrow([[-6, 1.6], [66, 1.6]], '', 'accent'),
  text([13, -4], '둑 쪽(남, +6)'),
  text([48, 64], '공원 쪽(북, 0)'),
];

// ---------------------------------------------------------------- F2 평면 두 높이 (같은 축척)
function cols(filter) {
  return M.columns().filter(filter).map((c) => ({ kind: 'circle', at: [c.x, c.y], r: 0.35, role: 'cut' }));
}
const outline = poly(rect(0, 0, W, D), 'ghost');
const plan0 = [
  outline,
  poly(rect(0, 0, W, 7), 'zone', '도로'),
  poly(rect(0, 30, 26, 60), 'space', '식당'),
  poly(rect(0, 7, 26, 30), 'space', '아래칸(쓰임 모름)'),
  poly(rect(36, 7, 60, 60), 'space', '홀 1'),
  poly(rect(26, 10, 32, 60), 'zone'),
  poly(rect(32, 10, 36, 60), 'space'),
  arrow([[29, 58], [29, 13]], '오름', 'accent', { textAt: [29, 52] }),
  arrow([[34, 37], [34, 13]], '오름', 'note', { textAt: [34, 20] }),
  dot([30, 35], '입구', 'accent'),
  ...cols((c) => c.z[0] < 1 && c.y > 0.5),
  ...cols((c) => c.y === 0),
  line([[0, 0], [0, 60], [26, 60], [26, 7]], 'beyond'),
  line([[36, 7], [36, 60], [60, 60], [60, 7]], 'beyond'),
  dim([0, 60], [60, 60], 3, '60 (추정)'),
];
const plan6 = [
  outline,
  poly(rect(0, 0, 26, 30), 'space', '홀 3'),
  poly(rect(0, 30, 26, 60), 'space', '강당(기운 바닥)'),
  poly(rect(36, 0, 60, 45), 'space', '홀 2'),
  poly(rect(36, 45, 60, 60), 'ghost', '옥상 마당'),
  poly(rect(26, -4, 32, 10), 'zone', '다리'),
  line([[26, 10], [26, 60]], 'beyond'), line([[32, 10], [32, 60]], 'beyond'),
  text([29, 35], '경사로(아래)'),
  ...cols((c) => c.layer === '위' || c.layer === '통'),
  line([[0, 0], [26, 0], [26, 60], [0, 60], [0, 0]], 'beyond'),
  line([[36, 0], [60, 0], [60, 45], [36, 45], [36, 0]], 'beyond'),
  dim([36, -1], [60, -1], -3, '24 기둥 없음 (추정)'),
];

// ---------------------------------------------------------------- F3 단면 셋 (y 를 가로로, 남 = 왼쪽)
const ground = (extra = []) => [
  poly([[-16, dz], [-4, dz], [0, 0], [D + 12, 0], [D + 12, -1], [-16, -1]], 'cut'),
  ...extra,
];
const secA = ground([
  poly([[-4, dz], [10, dz], [D, 0], [D, -0.5], [10, dz - 0.5], [-4, dz - 0.5]], 'cut', ''),
  poly(rect(0, 0, 7, dz - 0.9), 'zone', '도로'),
  line([[0, dz], [0, 13], [45, 13], [45, dz]], 'beyond'),
  text([30, 11.2], '너머: 홀 2'),
  line([[-3, 13.9], [45, 13.9]], 'accent', '큰 보', { labelAt: [20, 15.2] }),
  ...R.walk.map((s, i) => dot([s.y, s.z + 1.0], String(i + 1), 'accent')),
  text([M.entrance.y - 5, M.entrance.z + 2.6], '입구'),
  text([55, 4.6], `${D - 10} m 에 ${dz} m: 1:${R.rampRatio}`),
  text([-10, dz + 1.5], '둑'), text([D + 6, 1.2], '공원'),
]);
const audPts = [[30, M.zAud(30)], [60, M.zAud(60)]];
const secB = ground([
  poly([[0, dz], [30, dz], [30, dz - 0.5], [0, dz - 0.5]], 'cut'),
  poly([[0, 12], [60, 12], [60, 12.6], [0, 12.6]], 'cut'),
  poly([[30, audPts[0][1]], [60, audPts[1][1]], [60, audPts[1][1] - 0.45], [30, audPts[0][1] - 0.45]], 'cut'),
  poly(rect(0, 0, 7, dz - 0.9), 'zone', '도로'),
  poly([[0, dz], [30, dz], [30, 12], [0, 12]], 'space', '홀 3'),
  poly([[30, audPts[0][1]], [60, audPts[1][1]], [60, 12], [30, 12]], 'space', '강당'),
  poly([[30, 0], [60, 0], [60, audPts[1][1] - 0.45], [30, audPts[0][1] - 0.45]], 'space', '식당'),
  poly(rect(7, 0, 30, dz - 0.5), 'space', '아래칸'),
  poly(rect(-0.2, 0, 0.2, 12.6), 'cut'), poly(rect(59.8, 0, 60.2, 12.6), 'cut'),
  text([-10, dz + 1.5], '둑'), text([D + 6, 1.2], '공원'),
  dim([62, audPts[1][1]], [62, audPts[0][1]], 2, `${r1(audPts[0][1] - audPts[1][1])}`),
]);
const secC = ground([
  poly([[0, dz], [45, dz], [45, dz - 0.6], [0, dz - 0.6]], 'cut'),
  poly([[0, 13], [45, 13], [45, 13.6], [0, 13.6]], 'cut'),
  poly(rect(7, 0, 60, dz - 0.6), 'space', '홀 1'),
  poly(rect(0, dz, 45, 13), 'space', '홀 2'),
  poly(rect(0, 0, 7, dz - 0.9), 'zone', '도로'),
  poly(rect(-0.2, 0, 0.2, 13.6), 'cut'),
  line([[45, dz], [60, dz]], 'beyond', '옥상 마당', { labelAt: [53, dz + 1.2] }),
  poly([[-3, 13.6], [45, 13.6], [45, 14.4], [-3, 14.4]], 'zone', '큰 보'),
  ...[11.5, 16, 20.5, 25, 29.5, 34, 38.5, 43, 47.5, 52, 56.5].map((y) => poly(rect(y - 0.2, 0, y + 0.2, dz - 0.6), 'beyond')),
  text([-10, dz + 1.5], '둑'), text([D + 6, 1.2], '공원'),
]);

// ---------------------------------------------------------------- F4 입면 넷 (재료 구간)
const ROLE = (seg) => (seg.M == null ? (seg.E === '구멍' ? 'ghost' : 'zone') : seg.M === 'M5' ? 'space' : 'mass');
const MAT = { '석재 판(트래버틴)': '석재', '유리': '유리', '유리(식당·강당)': '유리', '골 폴리카보네이트': '폴리카보네이트', '노출 콘크리트 + 유리': '콘크리트+유리', '유리 + 석재 띠': '유리+석재 띠' };
const short = (seg) => (seg.E === '구멍' ? '구멍' : `${MAT[seg.mat] || seg.mat} ${seg.E.split(' ')[0]}`);
function elev(face, len, flip = false) {
  const segs = M.FACES[face];
  const X = (u) => (flip ? len - u : u);
  const sh = [line([[-3, 0], [len + 3, 0]], 'cut')];
  for (const s of segs) {
    const pts = rect(Math.min(X(s.from), X(s.to)), s.z[0], Math.max(X(s.from), X(s.to)), s.z[1]);
    sh.push(poly(pts, ROLE(s)));
    sh.push(text([(X(s.from) + X(s.to)) / 2, (s.z[0] + s.z[1]) / 2], short(s)));
  }
  return sh;
}
const elS = elev('남', W); elS.push(line([[-3, dz], [W + 3, dz]], 'ghost'));
const elN = elev('북', W, true);
const elE = elev('동', D); // 동면: 왼쪽 = 남
const elW = elev('서', D, true);

// ---------------------------------------------------------------- F5 구조: 구역과 기둥, 전이
const tr = M.transfers();
const struct = [
  poly(rect(0, 7, 26, 30), 'space', '라멘 6 m', { labelAt: [13, 18] }),
  poly(rect(0, 30, 26, 60), 'space', '강당: 위 줄 반 칸 어긋남', { labelAt: [13, 46] }),
  poly(rect(36, 7, 60, 60), 'space', '홀 1: 4.5 m 촘촘', { labelAt: [48, 54] }),
  poly(rect(36, 0, 60, 45), 'ghost'),
  poly(rect(26, -2, 36, 62), 'zone', '경사로'),
  line([[36, 3.5], [60, 3.5]], 'accent', '홀 2 지붕 보 24 m', { labelAt: [48, 5] }),
  ...M.columns().filter((c) => c.layer !== '위').map((c) => ({ kind: 'circle', at: [c.x, c.y], r: 0.3, role: 'beyond' })),
  ...tr.map((c) => ({ kind: 'circle', at: [c.x, c.y], r: c.needs ? 0.65 : 0.4, role: c.needs ? 'accent' : 'cut' })),
];

// ---------------------------------------------------------------- F6 특징 22개
const SROLE = { 적힘: 'mass', 부분: 'space', '못 적음': 'zone' };
const feat = [];
M.FEATURES.forEach((f, i) => {
  const col = i % 2, row = Math.floor(i / 2);
  const x0 = col * 31, y0 = 74 - row * 6;
  feat.push(poly(rect(x0, y0 - 5, x0 + 30, y0), SROLE[f.s]));
  feat.push(text([x0 + 15, y0 - 2.7], `${f.id} ${f.t}`));
});
feat.push(poly(rect(0, 1, 6, 5), 'mass'), text([12, 3], '적힘'), poly(rect(22, 1, 28, 5), 'space'), text([34, 3], '부분'), poly(rect(44, 1, 50, 5), 'zone'), text([57, 3], '못 적음'));

// ---------------------------------------------------------------- F7 경사로가 정하는 것
const BR = [['매스', '상자를 동·서로 가른다'], ['평면', '높이마다 끊는 자리가 다르다'], ['단면', '입구 높이 = 경사로 중간'], ['입면', '남·북 면에 구멍'], ['구조', '구조 구역의 경계']];
const ramp7 = [poly(rect(0, 22, 18, 34), 'zone', `경사로 1:${R.rampRatio}`)];
BR.forEach(([b, t], i) => {
  const y = 50 - i * 12;
  ramp7.push(poly(rect(34, y - 4, 78, y + 4), 'mass'));
  ramp7.push(text([56, y + 0.8], b, { size: 'l' }));
  ramp7.push(text([56, y - 2.6], t));
  ramp7.push(arrow([[18, 28], [34, y]], '', 'accent'));
});

// ---------------------------------------------------------------- 검사
ck('높이 차 6 m 는 원문확인 값을 쓴다', M.DIMS.find((d) => d.key === 'dz').grade === '원문확인' && dz === 6, dz);
ck('경사로 끝 높이: 둑 6, 공원 0', M.zOnRamp(-4) === dz && M.zOnRamp(D) === 0, [M.zOnRamp(-4), M.zOnRamp(D)]);
ck('입구는 경사로 위에 있다', Math.abs(M.zOnRamp(M.entrance.y) - M.entrance.z) < 1e-9, M.entrance);
ck('도로 위 다리 밑 높이가 4.5 m 이상(트럭, 추정 문턱)', dz - 0.5 >= 4.5, dz - 0.5);
ck('식당 북쪽 끝 천장 높이가 2.4 m 이상', M.zAud(D) - 0.45 >= 2.4, r1(M.zAud(D) - 0.45));
ck('홀 1 기둥이 도로에 서지 않는다', M.columns().filter((c) => c.zone === 'Z7').every((c) => c.y > 7), true);
ck('위 기둥의 절반 가까이가 전이를 부른다(강당 어긋남)', R.transfers.needs > 0 && R.transfers.needs < R.transfers.up, R.transfers);
ck('구역으로 나누면 막음이 사라진다(이어진 경사 × 쌓기)', (R.coarse.count['막음'] || 0) > 0 && !(R.check.count['막음'] || 0), [R.coarse.count['막음'], R.check.count['막음'] || 0]);
ck('특징 22개를 모두 분류했다', R.features.total === 22 && R.features.ok + R.features.part + R.features.no === 22, R.features);
ck('모든 기록 줄에 등급이 있다', M.LINES.every((l) => ['원문확인', '2차자료', '추정'].includes(l.grade)), M.LINES.length);
const coarseBlocks = M.check(M.LINES, true).filter((r) => r.result === '막음');
const failed = checks.filter((c) => !c.pass);
if (failed.length) { console.error('검사 실패', failed); process.exit(1); }

// ---------------------------------------------------------------- 글
const F = R.features;
const gradeOfLines = M.LINES.reduce((t, l) => ({ ...t, [l.grade]: (t[l.grade] || 0) + 1 }), {});
const dimRows = M.DIMS.map((d) => [d.label, `${d.v} m`, d.kind, d.grade, `[${d.ref}]`]);
const lineRows = M.LINES.map((l) => [l.id, l.br, l.f, l.scope === '건물' ? '건물' : `${l.scope} ${zn(l.scope).name}`, l.grade]);
const featRows = M.FEATURES.map((f) => [f.id, f.t, f.s, f.how, f.need || '-']);
const walkRows = R.walk.map((s, i) => [String(i + 1), `y ${s.y}`, `${s.z} m`, s.left, s.right, s.note || '-']);
const faceRows = Object.entries(M.FACES).flatMap(([k, segs]) => segs.map((s) => [k, `${s.from}~${s.to}`, `${s.z[0]}~${s.z[1]}`, s.mat, s.M || '목록 밖', s.E, s.q.join(' · ')]));
const zoneRows = [
  ['Z6 홀 3', '라멘 6 m, 도로 위는 남쪽 끝 기둥 줄이 땅까지', '도로를 건너야 한다', '구조형식(라멘) @ 둑~지붕 × Z6'],
  ['Z4·Z5 식당·강당', `라멘 6 m, 위 줄만 ${M.DIMS.find((d) => d.key === 'gridW').v / 2} m 어긋남`, '기운 바닥이 층을 끊는다(추정)', '구조형식(라멘) @ Z4, @ Z5 + 어긋남 표시(없음)'],
  ['Z7 홀 1', '4.5 m 촘촘한 기둥, 둑 높이에서 끝', '위에 홀 2 와 옥상 마당을 얹는다', '구조형식(무량판) @ 공원~둑 × Z7'],
  ['Z8 홀 2', '기둥 없이 24 m, 보가 지붕 위로', '전시에 기둥 없는 큰 칸', '구조형식(트러스 지붕·큰 보) @ 둑~지붕 × Z8'],
];
const fixRows = [
  ['치수 표', '값만 적었다', '값 + 출처 종류(적힌 값 / 문으로 추론 / 기억) + 건 구조 선(D-234)', '이번 표 1'],
  ['입면 줄', '면 × 층 띠(D-220)', '면 × 층 띠 × 가로 구간. 한 면에 구간 여럿을 허락', 'F18 콜라주를 못 적었다'],
  ['기운 요소', '레벨 범위만', '기운 판의 양 끝 높이(둑 6 → 공원 0)와 기울기', 'F3, F6, F8, F9'],
  ['지나는 길', '없음', '건물 안을 지나는 바깥 길(도로·공공 경사로)을 범위 구멍으로 적는 줄', 'F2, F3, K2'],
  ['어긋남', '전이 검사만(D-223)', '"의도한 어긋남" 표시. 전이 부재를 요구하지 않고 알림만', 'F15'],
  ['특징 목록', '없음', '건물마다 특징 20개 안팎을 먼저 적고 적힘·부분·못 적음으로 센다', '질문 1 의 백분율'],
  ['시작 전 확인', '없음', '도면을 열 수 있는지 먼저 확인. 못 열면 카드 머리에 "기억 판"이라 적고 치수 채우기 카드를 따로 낸다', '이번 실행'],
];

const C = [];
const claim = (id, claimText, source, locator, grade, quote = '', verifier = '') => C.push({ id, claim: claimText, source, locator, quote, grade, verifier });
claim('C1', 'OMA 는 쿤스트할에서 기운 바닥판과 촘촘하게 짜인 경사로들이 홀과 전시실을 끊김 없이 잇는다고 적는다.', 'S2', '프로젝트 설명 (#101 C37 재인용)', '원문확인', 'Sloping floor planes and a series of tightly organized ramps provide seamless connection', '#101 (페이지 열람)');
claim('C2', '쿤스트할을 가로지르는 경사로는 6 m 높이 차를 건너 뮤지엄파크와 베스트제이데이크(둑길)를 잇고, 이어진 경사로가 전시 공간을 감아 오른다.', 'S3', 'About the building 본문 (#101 C38 재인용)', '원문확인', '', '#101 (페이지 열람)');
claim('C3', '쿤스트할은 OMA(렘 콜하스)가 설계해 1992년에 연 로테르담의 전시관이다.', 'S4', '기억', '추정');
claim('C4', '이 실행은 웹 페이지와 도면을 열 수 없었다: 검색 결과의 제목과 주소만 보였고, 셸의 접속은 막혔다.', 'S9', 'gen.mjs 머리 주석, 부록 B 방법', '원문확인', '', '이번 실행');
claim('C5', '평면은 한 변 60 m 안팎의 정사각 상자이고 지붕은 땅에서 12~13 m 안팎이다.', 'S4', '기억', '추정');
claim('C6', '동서로 차도가 건물 아래를 지나고, 둑 높이의 홀이 그 위에 얹힌다.', 'S4', '기억', '추정');
claim('C7', '공공 경사로는 남북으로 상자를 가르고, 둑 쪽에서는 둑 높이로 도로를 건넌다.', 'S4', '기억(가르는 방향은 C2 와 맞음)', '추정');
claim('C8', '안쪽 경사로가 바깥 경사로와 유리 한 장을 사이에 두고 나란히 놓이고, 입구는 바깥 경사로 중간쯤에 있다.', 'S4', '기억', '추정');
claim('C9', '강당 바닥은 공원 쪽으로 기울고, 그 아래 공원 높이에 식당이 있다.', 'S4', '기억', '추정');
claim('C10', '전시 동선은 경사로와 홀을 한 바퀴로 잇는 이어진 길이다.', 'S4', '기억(C1 의 "끊김 없이"와 맞음)', '추정');
claim('C11', '둑 높이의 큰 홀(홀 2)은 기둥이 없는 칸이다.', 'S4', '기억', '추정');
claim('C12', '구역마다 기둥의 꼴과 간격이 다르다. 강당 쪽 기둥은 줄이 어긋나고, 공원 높이 홀의 기둥은 촘촘하다.', 'S4', '기억', '추정');
claim('C13', '홀 2 지붕 위로 큰 보가 드러나 남쪽으로 내민다.', 'S4', '기억', '추정');
claim('C14', '외피는 면마다 재료가 다르다: 트래버틴 판, 유리, 골 폴리카보네이트, 노출 콘크리트가 한 건물에 섞인다.', 'S4', '기억', '추정');
claim('C15', '구조 설계는 오브 아럽(세실 발몬드)이 맡았다.', 'S4', '기억', '추정');
claim('C16', 'OMA 는 2014년에 쿤스트할을 고쳐 다시 열었다.', 'S4', '기억', '추정');
claim('C20', '#101 은 오차 5 cm 안의 계단 근사로 쿤스트할 경사로 6 m 를 적으면 레벨 60개가 든다고 셌다.', 'S1', '#101 data.json C60', '원문확인', '', 'research (파일 열람)');
claim('C21', 'ADR-0046(제안)은 기운 판·기운 벽·이어지는 바닥을 원자의 칸으로 두자고 한다.', 'S5', 'docs/adr/INDEX.md ADR-0046 줄', '원문확인', '', 'research (파일 열람)');
claim('C22', 'D-223 은 구조 형식을 새 원자 없이 `구조형식(<이름>) @ 층 범위 × 평면 범위` 로 적고, 위아래 세로 부재 줄이 0.45 m(시험값) 넘게 어긋나면 전이 부재를 둔다.', 'S5', 'ADR-0070 결정 4', '원문확인', '', 'research (파일 열람)');
claim('C23', 'D-226 은 외피 구법을 벽 한 겹의 기술자 `구법(<이름>)` 하나로 둔다.', 'S5', 'ADR-0070 결정 7', '원문확인', '', 'research (파일 열람)');
claim('C24', 'D-220 은 사례 카드의 입면 유형 칸에 면과 층 띠마다 유형 이름(E1~E11)과 네 물음의 값을 함께 적게 한다.', 'S5', 'ADR-0070 결정 1', '원문확인', '', 'research (파일 열람)');
claim('C25', '#138 의 외피 구법 짝은 노출 콘크리트, 치장 벽돌, 석재 판, 금속 판, 커튼월, 외단열 미장, 시멘트 판, 목재 사이딩, PC 판 아홉이다.', 'S7', '#138 data.json summary 1줄', '원문확인', '', 'research (파일 열람)');
claim('C26', '#124 의 합친 겹침 표는 단면 "이어진 경사"와 "쌓기"를 막음으로 판정한다.', 'S6', 'merged.json rows, verdictOf', '원문확인', '', 'model.mjs judge');
claim('C27', '#135 의 구조 형식 16개 목록에는 줄이 일부러 어긋난 기둥이나 기운 기둥을 따로 이름 붙인 형식이 없다.', 'S7', '#135 gen.mjs 표 1(T_LIST)', '원문확인', '', 'research (파일 열람)');
claim('C28', 'D-234 는 치수를 구조 선(기둥 중심선, 슬래브 끝선, 보 선, 내력벽 선)에 건다.', 'S5', 'ADR-0072 결정 1 (회의 PR 브랜치)', '원문확인', '', 'research (파일 열람)');
claim('C29', '사례 로드맵은 치수를 적힌 값, 문 폭의 중앙값으로 추론한 값 순서로 잡고, 추론값은 추정으로 매기게 한다.', 'S8', 'research/cases/ROADMAP.md "치수를 재는 법"', '원문확인', '', 'research (파일 열람)');
claim('C30', '#101 그림 12 는 쌓은 동과 이어진 경사 동을 다른 범위로 나누면 막음 알림이 사라진다고 보였다.', 'S1', '#101 gen.mjs F12 캡션', '원문확인', '', 'research (파일 열람)');
claim('C40', `개념 모형의 특징 ${F.total}개 가운데 지금 언어로 적히는 것 ${F.ok}, 부분만 ${F.part}, 못 적는 것 ${F.no} 이다(부분을 반으로 치면 ${F.pct}%).`, 'S9', 'results.json features', '추정', '', 'model.mjs tallyFeatures');
claim('C41', `개념 모형에서 바깥 경사로는 ${D - 10} m 에 ${dz} m 를 내려 1:${R.rampRatio}(${R.rampDeg}°)이고, 비교로 둔 무장애 기울기 1:12 보다 가파르다.`, 'S9', 'results.json rampRatio', '추정', '', 'model.mjs');
claim('C42', `개념 모형의 위 기둥 ${R.transfers.up}개 가운데 ${R.transfers.needs}개(강당 구역)가 아래 기둥과 ${M.DIMS.find((d) => d.key === 'gridW').v / 2} m 어긋나 D-223 검사로는 전이를 부른다.`, 'S9', 'results.json transfers', '추정', '', 'model.mjs transfers');
claim('C43', `기록 ${M.LINES.length}줄을 건물 하나로 뭉쳐 겹침 표에 대면 막음 ${R.coarse.count['막음'] || 0}짝이 나오고, 구역 범위로 나누면 0짝이다.`, 'S9', 'results.json check, coarse', '추정', '', 'model.mjs check');
claim('C44', `구역 범위로 만나는 ${R.check.pairs}짝 가운데 표가 판정할 수 있는 짝은 ${R.check.pairs - (R.check.count['표 밖 형식'] || 0) - (R.check.count['표 밖 갈래'] || 0)}짝이고 모두 빈 칸이다. 나머지는 구조·재료 갈래이거나 표 밖 형식이다.`, 'S9', 'results.json check.count', '추정', '', 'model.mjs check');
claim('C45', '무장애 경사로의 비교 기울기 1:12 는 이 실행에서 원문으로 확인하지 않은 기억값이다.', 'S4', '기억', '추정');
claim('C46', `면 넷을 가로 구간으로 나누면 한 면에 입면 유형이 2~4개 걸린다(구간 ${faceRows.length}개).`, 'S9', 'model.mjs FACES', '추정', '', 'model.mjs');

const grades = C.reduce((t, c) => ({ ...t, [c.grade]: (t[c.grade] || 0) + 1 }), {});
const gradeLine = `원문확인 ${grades['원문확인'] || 0} / 2차자료 ${grades['2차자료'] || 0} / 추정 ${grades['추정'] || 0}`;

const data = {
  id: 'R-2026-12-28-kunsthal-case',
  title: '사례 뜯기 ①: 쿤스트할을 매스·평면·단면·입면·구조·재료로 적기 (기억 판)',
  date: '2026-12-28',
  dept: 'research',
  issue: 140,
  summary: [
    `쿤스트할을 개념 모형(60 × 60 상자, 도로 하나, 경사로 둘, 홀 셋, 강당)으로 다시 그리고 기록 ${M.LINES.length}줄(매스·평면·단면·입면·구조·재료)로 적었다. 이 실행은 페이지와 도면을 못 열어 6 m 높이 차 말고는 치수가 모두 기억(추정)이다.`,
    `특징 ${F.total}개 중 적힘 ${F.ok} · 부분 ${F.part} · 못 적음 ${F.no}(약 ${F.pct}%). 막힌 곳은 기운 요소, 건물을 지나는 바깥 길, 면 안의 재료 콜라주, 골 폴리카보네이트 넷이다.`,
    `경사로 하나가 매스(동·서로 가름), 평면(높이마다 끊는 자리), 단면(입구 = 경사로 중간), 입면(남·북 구멍), 구조(구역 경계)를 함께 정한다. 모형의 경사는 1:${R.rampRatio} 로 가팔라 도면 확인이 먼저다.`,
    `구조는 구역마다 다르게 적힌다(D-223 네 줄). 강당의 어긋난 기둥 ${R.transfers.needs}개는 검사가 전이를 부르지만 의도한 어긋남이라 표시 칸이 필요하다. 양식 고침 일곱.`,
    `주장 ${C.length}: ${gradeLine}. 결정 요청 넷(가장 중요: 치수를 기억으로 둔 이 판을 형식 시험으로만 받고 치수는 도면을 여는 카드로 넘기기).`,
  ],
  abstract:
    `이 보고서는 사례 조사 트랙 1 의 첫 건물인 쿤스트할을 우리 형식 언어로 적어 보고, 몇 퍼센트가 적히는지와 무엇이 적히지 않는지를 센다. 먼저 밝혀 둘 한계가 있다. 이 실행은 웹 페이지와 도면을 하나도 열지 못했다. 그래서 원문으로 확인된 건물 사실은 앞선 카드(#101)가 연 두 문장, 곧 경사로가 6 m 높이 차를 건너 공원과 둑을 잇는다는 것과 기운 바닥판과 경사로들이 홀을 끊김 없이 잇는다는 것뿐이고, 상자의 크기, 홀의 자리, 기둥 간격, 재료는 모두 기억에 기댄 추정이다. 이 추정으로 개념 모형을 세우고, 평면 둘, 단면 셋, 입면 넷, 축측, 구조 평면을 같은 축척으로 그린 뒤 형식 기록 ${M.LINES.length}줄로 적었다. 건물의 특징 ${F.total}개 가운데 ${F.ok}개는 지금 언어로 적히고 ${F.part}개는 부분만, ${F.no}개는 못 적어, 부분을 반으로 치면 ${F.pct}% 쯤이다. 못 적는 자리는 기운 요소, 건물 안을 지나는 바깥 길, 한 면 안의 재료 콜라주, 목록 밖 구법에 모인다. 경사로는 다섯 갈래를 한꺼번에 정하는 하나의 요소였고, 구역마다 다른 구조는 범위 기술자 네 줄로 적혔다. 결론은 형식 기록의 모자람과 양식 고침 일곱이며, 치수는 도면을 여는 다음 실행에서 채워야 한다.`,
  questions: [
    '쿤스트할은 우리 형식으로 몇 퍼센트 적히나. 못 적는 것은 무엇인가.',
    '경사로 두 줄이 매스·평면·단면·입면·구조에 무엇을 정하나.',
    '기둥 방식이 자리마다 다른 까닭은 무엇이고 어떻게 적나.',
  ],
  sections: [
    {
      title: '1. 무엇으로 그렸나: 적힌 값 하나와 기억',
      body: [
        `이 카드의 치수 규칙은 원문에 적힌 값이 먼저이고, 없으면 도면의 문 폭으로 추론한다 [C29]. 이번 실행은 둘 다 하지 못했다. 웹 검색은 제목과 주소만 돌려주었고 셸에서 페이지를 여는 길은 막혀 있었다 [C4]. 그래서 표 1 의 치수는 하나를 빼고 모두 **기억 판**, 곧 기억에 기댄 추정이다.`,
        `원문으로 확인된 사실은 둘이다. 경사로가 6 m 높이 차를 건너 뮤지엄파크와 둑길을 잇는다 [C2]. 그리고 기운 바닥판과 촘촘한 경사로들이 홀과 전시실을 끊김 없이 잇는다 [C1]. 둘 다 앞선 #101 이 연 페이지를 다시 인용한 것이다. 이 두 문장은 이 건물의 뼈대가 경사로라는 것을 말해 준다.`,
        `나머지는 기억이다. 쿤스트할은 OMA 가 1992년에 연 전시관이고 [C3], 한 변 60 m 안팎의 정사각 상자를 동서 차도와 남북 공공 경사로가 가른다고 기억한다 [C5~C7]. 강당 바닥이 공원 쪽으로 기울고 그 아래 식당이 있으며 [C9], 둑 높이의 큰 홀은 기둥이 없고 [C11], 지붕 위로 큰 보가 드러난다 [C13]. 외피는 면마다 재료가 다르다 [C14]. 우리 모형은 이 기억을 한 벌의 숫자로 고정한 것이고, 치수는 구조 선에 걸었다 [C28].`,
        { table: { caption: '표 1. 치수 표. 출처 종류를 따로 적는다(양식 고침 1). 적힌 값은 하나, 문으로 추론한 값은 없다(도면을 열지 못함).', head: ['치수', '값', '출처 종류', '등급', '근거'], rows: dimRows } },
        `그림 1 은 이 모형을 남서쪽에서 본 축측과, 길 둘이 상자를 가르는 꼴이다 [F1]. 그림 2 는 공원 높이와 둑 높이의 평면을 같은 축척으로 놓았다 [F2]. 둘 다 원본 도면을 옮긴 것이 아니라 위의 서술에서 다시 그린 개념도다.`,
        { figure: 'F1' },
        { figure: 'F2' },
      ],
    },
    {
      title: '2. 몇 퍼센트가 적히나',
      body: [
        `건물을 기록하기 전에 **특징 목록**, 곧 이 건물을 이 건물이게 하는 사실을 한 줄씩 먼저 적었다. ${F.total}개다. 그다음 각 특징을 지금 언어(원자, 형식 61개, 구조 형식 16개, 구법 아홉, 입면 유형 열하나)로 적어 보고 적힘·부분·못 적음으로 갈랐다 [C40](그림 6, 표 2).`,
        `결과는 적힘 ${F.ok}, 부분 ${F.part}, 못 적음 ${F.no} 이다. 부분을 반으로 치면 ${F.pct}%, 적힘만 세면 ${F.pctStrict}% 다 [C40]. 이 숫자는 특징 목록을 누가 쓰느냐에 따라 움직이므로, 다음 건물에서도 같은 셈을 해야 견줄 수 있다.`,
        { figure: 'F6' },
        { table: { caption: '표 2. 특징 22개를 적어 본 결과. "부분"은 형식 이름은 있지만 원자가 없거나, 원자는 있지만 관계가 없는 것이다.', head: ['번호', '특징', '판정', '어떻게', '모자란 것'], rows: featRows } },
        `못 적는 것은 네 갈래로 모인다. 첫째, **기운 요소**다. 경사로, 강당 바닥, 그 아래 식당의 기운 천장, 기운 바닥 위의 입구가 모두 여기 걸린다(F3, F6, F8, F9). 기운 판을 원자의 칸으로 두자는 제안은 있으나(ADR-0046) 아직 제안이다 [C21]. 계단으로 근사하면 경사로 하나에 레벨 60개가 들어 원본이 될 수 없다 [C20].`,
        `둘째, **건물을 지나는 바깥 길**이다. 차도와 공공 경사로는 건물 안에 있지만 건물의 방이 아니다(F2, F3). 우리 말로 바꾸면 이것은 매스 형식이라기보다 범위에 뚫린 구멍이고, 지금 기록 꼴에는 그런 줄이 없다. 61개 목록 밖에 "꿰뚫기"를 후보로 적었다(기록 K2).`,
        `셋째, **한 면 안의 재료 콜라주**다(F18). D-220 은 입면 유형을 면과 층 띠마다 적게 하지만 [C24], 쿤스트할의 면은 같은 층 띠 안에서도 가로로 재료가 바뀐다. 면을 가로 구간으로 나누면 한 면에 유형이 2~4개 걸린다 [C46](그림 4·9, 표 4). 넷째, **목록 밖 구법**이다. 골 폴리카보네이트는 #138 의 아홉에 없다 [C25](F19).`,
      ],
    },
    {
      title: '3. 경사로가 정하는 것',
      body: [
        `경사로 둘은 다섯 갈래를 한꺼번에 정한다(그림 7). 우리 해석으로는 이것이 이 건물을 적기 어려운 까닭이다. 한 요소가 여러 갈래의 기록 줄에 동시에 들어가야 하는데, 지금 기록은 갈래마다 따로 쓰고 범위로만 잇는다.`,
        { figure: 'F7' },
        `매스에서 경사로는 상자를 동·서로 가르고, 도로와 함께 넷으로 쪼갠다(그림 1 b). 평면에서는 높이마다 끊는 자리가 다르다. 공원 높이에서는 북쪽 끝이 열려 있고, 둑 높이에서는 남쪽 다리만 바닥이며 나머지는 발아래로 내려간다(그림 2). 그래서 "몇 층 평면"이라는 말이 경사로 구역에서는 뜻을 잃는다.`,
        `단면에서는 입구의 높이를 정한다. 모형에서 입구는 경사로 중간, 높이 ${M.entrance.z} m 에 있다 [C8]. 강당 바닥도 같은 쪽으로 기운다 [C9]. 입면에서는 남·북 면에 구멍을 내어 면을 둘로 가르고(그림 4), 구조에서는 서쪽 라멘 구역과 동쪽 홀 구역의 경계가 된다(그림 5).`,
        `카드의 확인 방법대로 단면에서 경사로를 따라 걸어 보았다(그림 3 a, 표 3). 둑에서 출발해 도로 위 다리를 건너면 양옆이 홀 2 와 홀 3 의 벽이고, 다리가 끝나는 곳부터 공원까지 ${D - 10} m 를 ${dz} m 내려간다 [C41]. 1:${R.rampRatio}(${R.rampDeg}°)다. 비교로 둔 무장애 기울기 1:12 [C45] 보다 가파르니, 실제 경사로가 상자 밖으로 더 길게 나가거나 도로의 자리가 다를 가능성이 크다. 이것이 도면으로 가장 먼저 확인할 숫자다.`,
        { figure: 'F3' },
        `서쪽과 동쪽을 자른 단면이 그림 8 이다. 서쪽에서는 강당 바닥이 경사로와 같은 쪽으로 기울고 그 아래 식당의 천장이 따라 기운다 [C9]. 동쪽에서는 홀 1 의 촘촘한 기둥이 홀 2 를 받친다 [C12].`,
        { figure: 'F8' },
        { table: { caption: '표 3. 바깥 경사로를 따라 걷기(그림 3 a 의 번호). 왼쪽 = 서, 오른쪽 = 동. 모두 개념 모형 위의 추정이다.', head: ['번호', '자리', '발 높이', '왼쪽', '오른쪽', '메모'], rows: walkRows } },
      ],
    },
    {
      title: '4. 구역마다 다른 기둥은 어떻게 적나',
      body: [
        `기억으로는 구역마다 기둥의 꼴과 간격이 다르다 [C12]. 강당 쪽 기둥은 줄이 어긋나고, 공원 높이 홀의 기둥은 촘촘하며, 둑 높이 홀은 기둥 없이 큰 보가 건넌다 [C11, C13]. 구조 설계는 오브 아럽의 세실 발몬드가 맡았다고 기억한다 [C15].`,
        `까닭은 구역마다 받는 요구가 다르기 때문이라고 우리는 읽는다(해석). 둑 높이의 홀 둘은 도로를 건너야 하고, 홀 2 는 전시를 위해 기둥 없는 칸이어야 하며, 홀 1 은 그 무게를 짧은 간격으로 받아 땅에 내린다. 강당은 기운 바닥이 층을 끊으니 위아래 기둥 줄이 맞을 까닭이 약하다(표 5).`,
        `적는 법은 이미 있다. D-223 은 구조 형식을 "구조형식(<이름>) @ 층 범위 × 평면 범위" 로 적는다 [C22]. 쿤스트할은 이 꼴로 네 줄(기록 K14~K17)이면 된다. 막히는 곳은 하나다. 강당의 위 기둥 ${R.transfers.up}개 가운데 ${R.transfers.needs}개가 아래 기둥과 어긋나 D-223 검사는 전이 부재를 요구한다 [C42](그림 5). 그런데 이 어긋남이 의도라면, 기록에는 "의도한 어긋남"을 적을 칸이 있어야 한다. #135 의 형식 16개에도 그런 형식은 없다 [C27].`,
        { figure: 'F5' },
        { table: { caption: '표 5. 구역마다 구조 방식과 그 까닭(우리 해석), 기록 줄. 방식은 기억(추정)이다.', head: ['구역', '방식(추정)', '까닭(해석)', '기록 줄'], rows: zoneRows } },
        `형식 기록 전체는 표 6 이다. 기록 ${M.LINES.length}줄 가운데 원문확인 ${gradeOfLines['원문확인'] || 0}, 추정 ${gradeOfLines['추정'] || 0} 이다. 건물 하나로 뭉쳐 겹침 표에 대면 "이어진 경사 × 쌓기"가 막음으로 걸린다 [C26]. 구역 범위로 나누면 둘은 만나지 않아 막음이 사라진다 [C43]. #101 이 그림으로 보인 것과 같다 [C30]. 구역 범위로 만나는 짝 가운데 표가 판정할 수 있는 짝은 모두 빈 칸이어서 [C44], 사례가 겹침 표의 빈 칸을 채우는 자료가 된다.`,
        { table: { caption: '표 6. 쿤스트할 형식 기록(범위마다 한 줄). 구조·재료 줄은 D-223·D-226 꼴이다.', head: ['줄', '갈래', '형식', '범위', '등급'], rows: lineRows } },
        { figure: 'F4' },
        { figure: 'F9' },
        { table: { caption: '표 4. 면마다 가로 구간, 재료, 구법 번호(#138), 입면 유형(#134), 네 물음(나눔 단위 · 구조와 면 · 규칙 · 겹). 재료와 자리는 기억(추정)이다.', head: ['면', '가로(m)', '높이(m)', '재료', '구법', '입면 유형', '네 물음'], rows: faceRows } },
      ],
    },
    {
      title: '5. 다음 건물을 위한 양식 고침',
      body: [
        `이번에 쓴 양식에서 모자란 칸 일곱을 적는다(표 7). 앞의 다섯은 기록 꼴의 칸이고, 뒤의 둘은 카드를 하는 차례다. 기록 꼴을 바꾸는 일은 A등급이라 여기서는 제안만 하고 결정 요청으로 올린다.`,
        { table: { caption: '표 7. 양식 고침 제안.', head: ['칸', '지금', '고침', '드러난 자리'], rows: fixRows } },
        `가장 큰 고침은 마지막 줄이다. 사례 카드는 도면을 여는 것이 전부인데, 열 수 있는지를 시작 전에 확인하지 않았다 [C4]. 도면을 못 연 판은 이번처럼 "기억 판"이라고 제목에 적고, 형식 기록의 시험으로만 쓴다.`,
      ],
    },
  ],
  conclusion: [
    `첫째, 쿤스트할은 기억 판 기준으로 특징의 ${F.pct}% 쯤 적힌다 [C40]. 못 적는 자리는 기운 요소, 지나는 길, 면 안 콜라주, 목록 밖 구법 넷이다. 그래서 우리에게는 ADR-0046 의 기운 판을 정하는 일과 입면 줄에 가로 구간을 더하는 일이 다음 건물들보다 먼저다.`,
    `둘째, 경사로는 다섯 갈래를 동시에 정하는 요소다(그림 7). 그래서 우리 기록은 갈래마다 따로 쓰는 것만으로는 이 건물을 다 못 담고, 한 요소가 여러 갈래 줄에 걸린다는 것을 적을 길이 필요하다. 경사 1:${R.rampRatio} 는 도면으로 먼저 확인해야 한다 [C41].`,
    `셋째, 구역마다 다른 구조는 D-223 범위 기술자 네 줄로 적힌다 [C22]. 다만 의도한 어긋남이 전이를 부르는 것은 막아야 하니, "의도한 어긋남" 표시가 필요하다 [C42]. 남은 일은 도면을 열 수 있는 실행에서 표 1 의 추정 치수를 적힌 값이나 문으로 추론한 값으로 바꾸고, 그 숫자로 이 보고서의 검사를 다시 돌리는 것이다.`,
  ],
  method:
    `저장소에서 #101 단면 형식(쿤스트할 원문 인용 C37·C38·C60), #124 합친 겹침 표(merge.mjs), #134 입면 유형, #135 구조 형식, #138 재료·구법 보고서, ADR-0046·0070·0072, 사례 로드맵을 읽었다. 웹은 검색만 되었다. 검색은 OMA, 쿤스트할 운영자, ArchDaily, Domus, 출판사(Park Books) 견본 PDF, EPFL 학위논문, TU Delft 저장소의 주소를 돌려주었지만 이 실행에는 페이지를 여는 도구가 없었고 셸의 접속은 프록시가 막았다. 우회하지 않았다. 그래서 건물 사실은 #101 이 연 두 문장(원문확인 재인용)을 빼고 기억으로 적어 추정으로 매겼다. model.mjs 에 개념 모형(구역 10, 경사로 둘, 기둥 ${R.columns}개, 면 넷의 가로 구간)과 형식 기록 ${M.LINES.length}줄, 특징 ${F.total}개를 숫자로 적고, gen.mjs 가 도판·표와 검사 ${checks.length}개(경사로 끝 높이, 입구 자리, 다리 밑 높이, 식당 천장, 기둥과 도로, 전이, 범위 나누기, 특징 분류, 등급)를 돌린다. 겹침 표 판정은 #124 의 verdictOf 를 그대로 불렀다. 원본 도면은 저장소에 넣지 않았다.`,
  limitations: [
    '가장 큰 한계: 이 실행은 웹 페이지와 도면을 열지 못했다. 높이 차 6 m 와 경사로·기운 바닥의 존재(#101 재인용) 말고는 상자 크기, 홀의 자리와 이름, 기둥 간격, 재료, 구조 설계자, 2014 개보수가 모두 기억(추정)이다. 홀 번호와 배치는 틀렸을 수 있다.',
    '그래서 질문 1 의 백분율은 "이 모형이 적히는 정도"이지 실제 건물의 값이 아니다. 특징 목록을 고른 것도 우리다.',
    `경사 1:${R.rampRatio} 는 모형의 숫자에서 나온 것이다. 실제 경사로는 상자 밖으로 길게 나갈 수 있다.`,
    '문 폭으로 배율을 추론하는 로드맵의 방법은 도면을 열지 못해 시험하지 못했다.',
    '3D 뷰어 도판은 넣지 않았다. 뷰어가 경사면을 아직 못 그리고(#128), 이 건물의 요점이 경사로다.',
    '열지 못한 주소(다음 실행이 열 곳): https://www.oma.com/projects/kunsthal , https://www.kunsthal.nl/en/about-kunsthal/building/ , https://www.archdaily.com/102825/ad-classics-kunsthal-oma , https://www.park-books.com/_files_media/ckeditor/23-04-17-kunsthal-screen_090857.pdf , https://infoscience.epfl.ch/record/285068 , https://domusweb.it/en/from-the-archive/2023/03/02/rem-koolhaas-kunsthal-in-rotterdam-from-the-domus-archive.html',
  ],
  next: [
    '치수 채우기 카드(작게): 위 주소를 열어 표 1 의 상자 크기, 도로 폭, 경사로 길이와 기울기, 홀 자리, 기둥 간격을 적힌 값으로 바꾸고, model.mjs 숫자만 고쳐 검사를 다시 돌린다.',
    '기운 판(ADR-0046)과 입면 줄의 가로 구간을 정한 뒤, 같은 특징 22개로 백분율을 다시 센다.',
    '다음 사례(#141, 트랙 1 의 다음 건물)는 시작 전에 도면이 열리는지부터 확인한다.',
  ],
  sources: [
    { id: 'S1', title: 'R-2026-12-21-section-forms (#101) data.json · gen.mjs', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-21-section-forms', kind: '해설' },
    { id: 'S2', title: 'OMA, Kunsthal (설계자 프로젝트 설명, #101 이 열람)', url: 'https://www.oma.com/projects/kunsthal', kind: '원전' },
    { id: 'S3', title: 'Kunsthal Rotterdam, About the building (운영자 설명, #101 이 열람)', url: 'https://kunsthal.nl/en/about-kunsthal/building', kind: '원전' },
    { id: 'S4', title: '기억 (이 실행은 페이지를 열지 못함. 확인할 곳은 부록 B)', kind: '해설' },
    { id: 'S5', title: 'archlang ADR-0046 · ADR-0070 · ADR-0072', url: 'https://github.com/lvnovrthts/archlang/tree/main/docs/adr', kind: '원전' },
    { id: 'S6', title: '#124 합친 겹침 표 merged.json · merge.mjs', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-form-overlap-merge', kind: '해설' },
    { id: 'S7', title: '#134 입면 유형 · #135 구조 형식 · #138 재료·구법 보고서', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports', kind: '해설' },
    { id: 'S8', title: '사례 분석 로드맵 research/cases/ROADMAP.md', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/cases/ROADMAP.md', kind: '해설' },
    { id: 'S9', title: '이 보고서의 model.mjs · gen.mjs · results.json', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-140-kunsthal-case/research/reports/2026-12-28-kunsthal-case', kind: '해설' },
  ],
  claims: C,
  figures: [
    { id: 'F1', view: 'axon', wide: true, caption: `쿤스트할 개념 모형. (a) 남서쪽에서 본 30°/60° 축측. 파란 판이 공공 경사로, 파란 화살표가 건물 아래 동서 도로, 굵은 파란 선이 지붕 위 큰 보다. 동쪽 아래가 홀 1, 위가 홀 2, 서쪽은 북에 강당·식당, 남에 홀 3. (b) 평면 다이어그램: 도로(동서)와 경사로(남북)가 상자를 넷으로 가른다. 6 m 높이 차만 원문확인이고 [C2] 크기와 배치는 기억(추정)이다 [C5~C11]. 원본 도면을 옮기지 않았고 서술에서 다시 그렸다.`, panels: [{ title: '축측', width: 86, height: 104, shapes: axon }, { title: '길 둘이 가르는 상자', width: 76, height: 76, shapes: split }] },
    { id: 'F2', view: 'plan', wide: true, caption: `같은 축척의 평면 둘. (a) 공원 높이(0 m 위): 남쪽 띠가 도로, 경사로는 북에서 남으로 오르고 입구가 중간에 있다. 홀 1 의 기둥이 4.5 m 로 촘촘하다. (b) 둑 높이(6 m 위): 경사로는 남쪽 다리만 이 높이이고 나머지는 발아래(가는 선)다. 홀 2 는 24 m 를 기둥 없이 건넌다. 동쪽 북단은 홀 1 의 지붕, 곧 옥상 마당이다. 치수는 구조 선 기준, 모두 추정 [C5~C12, C28].`, panels: [{ title: '공원 높이', width: 72, height: 72, shapes: plan0 }, { title: '둑 높이', width: 72, height: 72, shapes: plan6 }] },
    { id: 'F3', view: 'section', wide: true, caption: `바깥 경사로를 따라 자른 남북 단면 A-A(x = 29, 왼쪽 = 남, 둑). 둑에서 도로 위 다리를 둑 높이로 건너고, 다리가 끝나는 곳부터 공원까지 ${D - 10} m 에 ${dz} m 를 내려간다(1:${R.rampRatio}). 파란 점 번호는 표 3 의 걷기, 너머의 가는 선은 홀 2, 굵은 파란 선은 지붕 위 큰 보다. 6 m 만 원문확인 [C2], 길이와 자리는 추정 [C6~C8, C13, C41]. 원본 도면을 옮기지 않았다.`, width: 92, height: 18.5, shapes: shift(secA, SDX, SDY) },
    { id: 'F8', view: 'section', wide: true, caption: `같은 축척의 남북 단면 둘(왼쪽 = 남). (a) 서쪽 B-B(x = 13): 홀 3 이 도로 위에 얹히고, 강당 바닥이 북으로 ${r1(M.zAud(30) - M.zAud(60))} m 내려가며 그 아래 식당 천장이 따라 기운다(1:${R.audRatio}). (b) 동쪽 C-C(x = 48): 공원 높이 홀 1 의 촘촘한 기둥 위에 둑 높이 홀 2 가 얹히고, 지붕 위로 큰 보가 남쪽 둑 위까지 내민다. 모두 추정 [C6, C9, C11~C13].`, panels: [{ title: '서쪽 B-B', width: 92, height: 18.5, shapes: shift(secB, SDX, SDY) }, { title: '동쪽 C-C', width: 92, height: 18.5, shapes: shift(secC, SDX, SDY) }] },
    { id: 'F4', view: 'elevation', wide: true, caption: `같은 축척의 입면 둘과 재료 구간. 회색 = 목록 안 불투명 구법(석재 판 M3, 노출 콘크리트 M1), 옅은 칸 = 유리(커튼월 M5), 파란 칸 = 목록 밖 구법(골 폴리카보네이트), 테두리만 = 경사로 구멍. 글자는 재료와 입면 유형 번호(#134). (a) 남(둑 쪽): 가는 선이 둑 높이 (b) 북(공원 쪽, 왼쪽 = 동). 한 면에 유형이 2~3개 걸려 면 × 층 띠(D-220)로는 다 적히지 않는다 [C24, C25, C46]. 재료와 자리는 기억(추정) [C14].`, panels: [{ title: '남', width: 66, height: 16, shapes: elS }, { title: '북', width: 66, height: 16, shapes: elN }] },
    { id: 'F9', view: 'elevation', wide: true, caption: `같은 축척의 입면 둘(그림 4 와 같은 축척, 범례도 같다). (a) 동(왼쪽 = 남): 위는 홀 2 의 폴리카보네이트, 아래는 홀 1 의 유리 (b) 서(왼쪽 = 북): 강당 쪽 유리와 석재 띠, 홀 3 의 석재 판. 재료는 기억(추정) [C14, C46].`, panels: [{ title: '동', width: 66, height: 16, shapes: elE }, { title: '서', width: 66, height: 16, shapes: elW }] },
    { id: 'F5', view: 'plan', caption: `구조 구역과 기둥. 가는 원 = 아래(땅부터) 기둥, 작은 굵은 원 = 위 기둥 중 아래와 맞는 것, 큰 파란 원 = 위 기둥 중 아래와 ${M.DIMS.find((d) => d.key === 'gridW').v / 2} m 어긋나 D-223 검사가 전이를 부르는 것(${R.transfers.needs}/${R.transfers.up}). 파란 띠는 경사로, 굵은 파란 선은 홀 2 의 24 m 지붕 보. 구역마다 방식이 다르고 경사로가 그 경계다. 기둥 자리와 간격은 기억(추정) [C12, C22, C42].`, width: 66, height: 68, shapes: struct },
    { id: 'F6', view: 'diagram', caption: `쿤스트할의 특징 ${F.total}개를 지금 언어로 적어 본 결과. 회색 = 적힘 ${F.ok}, 옅은 칸 = 부분 ${F.part}, 파란 칸 = 못 적음 ${F.no}. 부분을 반으로 치면 ${F.pct}% 다. 특징의 뜻과 모자란 것은 표 2 [C40].`, width: 62, height: 76, shapes: feat },
    { id: 'F7', view: 'diagram', caption: `경사로 하나가 다섯 갈래를 함께 정한다. 매스: 상자를 동·서로 가른다. 평면: 높이마다 끊는 자리가 다르다. 단면: 입구 높이가 경사로 중간(${M.entrance.z} m)이다. 입면: 남·북 면에 구멍을 낸다. 구조: 구역의 경계다. 경사로 자체는 원문확인 [C1, C2], 나머지 연결은 모형 위의 우리 해석이다 [C8, C41].`, width: 80, height: 58, shapes: ramp7 },
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 2) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ note: '#140 gen.mjs 의 계산 결과. 개념 모형(기억 판) 위의 값이다.', ...R, coarseBlocks, checks, grades }, null, 2) + '\n');
console.log('ok', gradeLine, `checks ${checks.length}`, F);
