#!/usr/bin/env node
// #72 도판 생성: 재료군 쌍 표 v1 을 함수로 적어 16행 장면을 판정하고(검사 K1~K4), data.json 의 figures 를 채운다.
// 엔진이 아니다. 보고서 도판 파이프라인(0단계)이다. 외부 의존성 없음.
// 사용법: node research/reports/2026-12-17-material-pairs-v1/figures.mjs  (그 뒤 scripts/report/build.mjs)
// 좌표는 m, y 위쪽이 +. 치수(2×6 스터드 벽 0.14, 장선 층 0.26, SRC 기둥 0.80, CFT 0.40 등)는 예시다. 구조 계산이 아니다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;
const rect = (x0, y0, x1, y1) => [[r2(x0), r2(y0)], [r2(x1), r2(y0)], [r2(x1), r2(y1)], [r2(x0), r2(y1)]];
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points, role, ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...extra });
const text = (at, t, extra = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, size: 's', role: 'note', ...extra });
const arrow = (points, t = '', extra = {}) => ({ kind: 'arrow', points: points.map(([x, y]) => [r2(x), r2(y)]), text: t, role: 'note', ...extra });
const fail = (m) => { throw new Error(m); };

// ---------- 재료군 쌍 표 ----------
// v0.5 (기둥 정의서 정본, D-029 B + D-037 B): 수직 steel × 수평 steel·composite 만 관통. 벽은 관통하지 않는다.
function verdictV05(member, v, h) {
  if (member === 'wall') return '수평';
  if (member.pass_through === true || member.pass_through === false) return member.pass_through ? '관통' : '수평';
  return v === 'steel' && (h === 'steel' || h === 'composite') ? '관통' : '수평';
}
// v1 (이 보고서의 제안, 결정 요청 D-090·D-091): 수직 steel·composite × 수평 steel·composite 이면 관통(기둥만).
// 벽은 표를 읽지 않고 기본 수평, pass_through 가 참이면 관통(발룬). 구조 형식은 판정 열쇠가 아니라 설명 열.
const PASS_V = new Set(['steel', 'composite']), PASS_H = new Set(['steel', 'composite']);
function verdictV1(kind, v, h, pass_through) {
  if (pass_through === true) return '관통';
  if (pass_through === false) return '수평';
  if (kind === 'wall') return '수평';
  return PASS_V.has(v) && PASS_H.has(h) ? '관통' : '수평';
}
// 벽이 기둥 표를 그대로 읽는다고 가정한 경우(비교용, 쓰지 않는 안)
const verdictWallReadsColumnTable = (v, h) => (PASS_V.has(v) && PASS_H.has(h) ? '관통' : '수평');

// 행: [id, 부재, 수직 재료군, 수평 재료군, pass_through, 기대 판정, 구조 형식(설명)]
const ROWS = [
  ['P1', 'column', 'steel', 'steel', undefined, '관통', '철골 라멘'],
  ['P2', 'column', 'steel', 'composite', undefined, '관통', '철골 라멘'],
  ['P3', 'column', 'concrete', 'concrete', undefined, '수평', 'RC 라멘'],
  ['P4', 'wall', 'concrete', 'concrete', undefined, '수평', 'RC 벽식·무량판'],
  ['P5', 'wall', 'masonry', 'concrete', undefined, '수평', '조적'],
  ['P7', 'column', 'steel', 'concrete', undefined, '수평', '혼합(철골 기둥 + RC 판)'],
  ['P7′', 'column', 'steel', 'concrete', true, '관통', '혼합, 기둥 연속을 적음'],
  ['P8', 'column', 'composite', 'concrete', undefined, '수평', 'SRC'],
  ['P8′', 'column', 'composite', 'steel', undefined, '관통', 'SRC 기둥 + 철골 보'],
  ['P9', 'column', 'composite', 'composite', undefined, '관통', 'CFT + 데크'],
  ['P10', 'wall', 'wood', 'wood', undefined, '수평', '경골목구조 플랫폼'],
  ['P11', 'wall', 'wood', 'wood', true, '관통', '경골목구조 발룬'],
  ['W1', 'wall', 'concrete', 'composite', undefined, '수평', 'RC 코어 벽 + 데크'],
  ['W2', 'wall', 'steel', 'composite', undefined, '수평', '경량 철골 칸막이 + 데크'],
  ['W3', 'wall', 'gypsum', 'concrete', undefined, '수평', '건식 칸막이'],
  ['W4', 'wall', 'glass', 'concrete', undefined, '수평', '커튼월(판 밖, 쌍 표 대상 아님)'],
];

// K1: v1 함수가 16행 모두 기대 판정을 돌려준다
const K1 = ROWS.map(([id, kind, v, h, pt, want]) => ({ id, got: verdictV1(kind, v, h, pt), want }));
const K1bad = K1.filter((r) => r.got !== r.want);
if (K1bad.length) fail(`K1: v1 판정이 기대와 다르다 ${JSON.stringify(K1bad)}`);
// K2: v0.5 와 비교해 판정이 바뀐 행 (pass_through 없는 행만 표 자체의 차이)
const K2 = ROWS.filter(([, kind, v, h, pt]) => verdictV05(kind === 'wall' ? 'wall' : { pass_through: pt }, v, h) !== verdictV1(kind, v, h, pt)).map((r) => r[0]);
if (JSON.stringify(K2) !== JSON.stringify(['P8′', 'P9', 'P11'])) fail(`K2: 바뀐 행 ${K2}`);
// K3: 벽이 기둥 표를 그대로 읽으면 W2(경량 철골 벽 × 데크)가 관통으로 틀린다
const K3 = ROWS.filter(([, kind, v, h, pt, want]) => kind === 'wall' && pt === undefined && verdictWallReadsColumnTable(v, h) !== want).map((r) => r[0]);
if (JSON.stringify(K3) !== JSON.stringify(['W2'])) fail(`K3: ${K3}`);
// K4: 같은 재료군 짝인데 판정이 갈리는 짝(구조 형식이 가르는 짝)
const byPair = {};
for (const [id, kind, v, h, pt, want] of ROWS) (byPair[`${kind}|${v}|${h}`] ||= new Set()).add(want);
const K4 = Object.entries(byPair).filter(([, s]) => s.size > 1).map(([k]) => k);
if (JSON.stringify(K4) !== JSON.stringify(['column|steel|concrete', 'wall|wood|wood'])) fail(`K4: ${K4}`);

// ---------- 장면 치수 ----------
const T = { wall: 0.14, floor: 0.26, plate: 0.04, ribbon: 0.025 };
const LV = { L1: 0, L2: 2.7, L3: 5.4 };

// ---------- F1 목조 플랫폼 대 발룬 (같은 축척 두 칸) ----------
const OX = 0.7, OY = 0.8, FW = 3.6, FH = 6.4;
const fx = (x) => x + OX, fy = (y) => y + OY;
function levels(width, ox, oy, lv) {
  return Object.entries(lv).flatMap(([k, y]) => [line([[0, y + oy], [width, y + oy]], 'axis'), text([0.05, y + oy + 0.14], k, { anchor: 'start' })]);
}
function woodScene(balloon) {
  const w = T.wall, f = T.floor, span = 2.6;
  const s = [...levels(FW, OX, OY, LV)];
  // 기초(콘크리트)
  s.push(poly(rect(fx(-0.06), fy(-0.5), fx(0.24), fy(-0.0)), 'cut', { label: '기초', labelAt: [fx(0.75), fy(-0.25)] }));
  if (!balloon) {
    // 플랫폼: 1층 바닥 → 1층 벽 → 2층 바닥(벽 위) → 2층 벽 → 지붕 판
    s.push(poly(rect(fx(0), fy(0), fx(w), fy(LV.L2 - f)), 'cut', { label: '1층 벽', labelAt: [fx(0.6), fy(1.3)] }));
    s.push(poly(rect(fx(0), fy(LV.L2 - f), fx(span), fy(LV.L2)), 'cut', { label: '2층 바닥판', labelAt: [fx(1.6), fy(LV.L2 + 0.25)] }));
    s.push(poly(rect(fx(0), fy(LV.L2), fx(w), fy(LV.L3 - f)), 'cut', { label: '2층 벽', labelAt: [fx(0.6), fy(4.0)] }));
    s.push(poly(rect(fx(0), fy(LV.L3 - f), fx(span), fy(LV.L3)), 'cut'));
    s.push(line([[fx(0), fy(LV.L2 - f)], [fx(w), fy(LV.L2 - f)]], 'accent'));
    s.push(line([[fx(0), fy(LV.L3 - f)], [fx(w), fy(LV.L3 - f)]], 'accent'));
    s.push(text([fx(w + 0.1), fy(LV.L2 - f - 0.22)], '벽 위끝 = 바닥 아랫면', { role: 'accent', anchor: 'start' }));
    s.push(text([fx(span - 0.1), fy(LV.L2 - f - 0.5)], '바닥이 이김', { anchor: 'end' }));
  } else {
    // 발룬: 스터드가 기초에서 지붕 깔도리까지 이어짐. 2층 장선은 리본에 얹히고 스터드 옆에 붙음
    s.push(poly(rect(fx(0), fy(0), fx(w), fy(LV.L3 - f)), 'cut', { label: '벽(스터드 연속)', labelAt: [fx(0.95), fy(4.0)] }));
    s.push(poly(rect(fx(w), fy(LV.L2 - f), fx(span), fy(LV.L2)), 'cut', { label: '2층 바닥판', labelAt: [fx(1.6), fy(LV.L2 + 0.25)] }));
    s.push(poly(rect(fx(w - T.ribbon), fy(LV.L2 - f - 0.14), fx(w), fy(LV.L2 - f)), 'zone'));
    s.push(text([fx(w + 0.1), fy(LV.L2 - f - 0.3)], '리본', { role: 'accent', anchor: 'start' }));
    s.push(poly(rect(fx(0.02), fy(LV.L2 - f), fx(w - T.ribbon - 0.01), fy(LV.L2)), 'zone'));
    s.push(text([fx(-0.08), fy(LV.L2 - 0.13)], '화재 차단', { role: 'accent', anchor: 'end' }));
    s.push(poly(rect(fx(0), fy(LV.L3 - f), fx(span), fy(LV.L3)), 'cut'));
    s.push(line([[fx(w), fy(LV.L2 - f)], [fx(w), fy(LV.L2)]], 'accent'));
    s.push(text([fx(span - 0.1), fy(LV.L2 - f - 0.5)], '벽이 관통', { anchor: 'end' }));
  }
  s.push(text([fx(span - 0.1), fy(LV.L2 + 0.6)], balloon ? '판 2.46 (안 면부터)' : '판 2.60 (바깥 면부터)', { anchor: 'end' }));
  return s;
}
const woodCalc = {
  platform: { wallTop: r2(LV.L2 - T.floor), floorStart: 0, floorWidth: 2.6 },
  balloon: { wallTop: r2(LV.L3 - T.floor), floorStart: T.wall, floorWidth: r2(2.6 - T.wall) },
};

// ---------- F2 SRC 기둥 × RC 보·판 (기본설계 수준 / 상세 수준) ----------
const SRC = { col: 0.8, core: 0.3, beamD: 0.6, slab: 0.2, splice: 1.0 };
const SLV = { L1: 0, L2: 3.0 };
const SOX = 0.6, SOY = 0.5, SW = 4.6, SH = 5.4;
const sx = (x) => x + SOX, sy = (y) => y + SOY;
function srcScene(detail) {
  const c = SRC.col / 2, k = SRC.core / 2, x0 = 1.0, slabBot = SLV.L2 - SRC.slab, beamBot = slabBot - SRC.beamD;
  const s = [...levels(SW, SOX, SOY, SLV), line([[sx(x0), 0], [sx(x0), 0.3]], 'axis')];
  const top = SH - SOY; // 위층 기둥은 칸 끝까지
  s.push(poly(rect(sx(x0 - c), sy(0), sx(x0 + c), sy(beamBot)), 'cut', { label: 'SRC 기둥', labelAt: [sx(x0 + c + 0.75), sy(1.1)] }));
  s.push(poly(rect(sx(x0 - c), sy(beamBot), sx(3.8), sy(slabBot)), 'cut', { label: 'RC 보', labelAt: [sx(2.6), sy(beamBot + 0.3)] }));
  s.push(poly(rect(sx(x0 - c), sy(slabBot), sx(3.8), sy(SLV.L2)), 'cut'));
  s.push(text([sx(3.1), sy(SLV.L2 + 0.18)], 'RC 판'));
  s.push(poly(rect(sx(x0 - c), sy(SLV.L2), sx(x0 + c), sy(top)), 'cut'));
  s.push(line([[sx(x0 - c), sy(beamBot)], [sx(x0 + c), sy(beamBot)]], 'accent'));
  if (detail) {
    s.push(poly(rect(sx(x0 - k), sy(0), sx(x0 + k), sy(top)), 'zone'));
    s.push(line([[sx(x0 - k), sy(0)], [sx(x0 - k), sy(top)]], 'accent'), line([[sx(x0 + k), sy(0)], [sx(x0 + k), sy(top)]], 'accent'));
    s.push(line([[sx(x0 - k - 0.08), sy(SLV.L2 + SRC.splice)], [sx(x0 + k + 0.08), sy(SLV.L2 + SRC.splice)]], 'accent'));
    s.push(text([sx(x0 + c + 0.1), sy(SLV.L2 + SRC.splice - 0.06)], '심재 이음', { role: 'accent', anchor: 'start' }));
    s.push({ kind: 'dim', points: [[sx(x0 + c), sy(SLV.L2)], [sx(x0 + c), sy(SLV.L2 + SRC.splice)]], offset: 0.9, text: '1.00' });
    s.push(text([sx(x0 - c - 0.05), sy(1.9)], '심재 연속', { role: 'accent', anchor: 'end' }));
  } else {
    s.push(text([sx(x0 + c + 0.1), sy(beamBot - 0.25)], '위끝 = 보 아랫면', { role: 'accent', anchor: 'start' }));
  }
  return s;
}
const srcCalc = { basicTop: r2(SLV.L2 - SRC.slab - SRC.beamD), coreSplice: r2(SLV.L2 + SRC.splice) };

// ---------- F3 CFT × 철골 보·데크, 철골 기둥 × RC 평판 (pass_through 없음 / 참) ----------
const CW = 3.6, CH = 5.0, COX = 0.5, COY = 0.5;
const cx = (x) => x + COX, cy = (y) => y + COY;
const CLV = { L1: 0, L2: 3.0 };
function cftScene() {
  const D = 0.4, t = 0.03, x0 = 0.8, slab = 0.15, beamD = 0.45, top = CH - COY;
  const s = [...levels(CW, COX, COY, CLV)];
  s.push(poly(rect(cx(x0 - D / 2), cy(0), cx(x0 - D / 2 + t), cy(top)), 'cut'));
  s.push(poly(rect(cx(x0 + D / 2 - t), cy(0), cx(x0 + D / 2), cy(top)), 'cut'));
  s.push(poly(rect(cx(x0 - D / 2 + t), cy(0), cx(x0 + D / 2 - t), cy(top)), 'mass'));
  s.push(text([cx(x0 + D / 2 + 0.1), cy(1.2)], 'CFT 기둥', { anchor: 'start' }));
  s.push(poly(rect(cx(x0 + D / 2), cy(CLV.L2 - slab - beamD), cx(3.0), cy(CLV.L2 - slab)), 'cut', { label: '철골 보', labelAt: [cx(2.1), cy(CLV.L2 - slab - beamD / 2)] }));
  s.push(poly(rect(cx(x0 + D / 2), cy(CLV.L2 - slab), cx(3.0), cy(CLV.L2)), 'cut'));
  s.push(text([cx(2.3), cy(CLV.L2 + 0.18)], '데크 판'));
  s.push(poly(rect(cx(x0 + D / 2), cy(CLV.L2 - slab - 0.02), cx(x0 + D / 2 + 0.25), cy(CLV.L2 - slab)), 'zone'));
  s.push(text([cx(x0 + D / 2 + 0.3), cy(CLV.L2 - slab - beamD - 0.25)], '다이어프램', { role: 'accent', anchor: 'start' }));
  s.push(line([[cx(x0 + D / 2), cy(CLV.L2 - slab - beamD)], [cx(x0 + D / 2), cy(CLV.L2)]], 'accent'));
  return s;
}
function p7Scene(pass) {
  const b = 0.3, x0 = 0.8, slab = 0.25, top = CH - COY;
  const s = [...levels(CW, COX, COY, CLV)];
  if (pass) {
    s.push(poly(rect(cx(x0 - b / 2), cy(0), cx(x0 + b / 2), cy(top)), 'cut', { label: '철골 기둥', labelAt: [cx(x0 + 0.75), cy(1.2)] }));
    s.push(poly(rect(cx(x0 + b / 2), cy(CLV.L2 - slab), cx(3.0), cy(CLV.L2)), 'cut'));
    s.push(line([[cx(x0 + b / 2), cy(CLV.L2 - slab)], [cx(x0 + b / 2), cy(CLV.L2)]], 'accent'));
    s.push(text([cx(x0 + b / 2 + 0.1), cy(CLV.L2 + 0.6)], 'pass_through 참', { role: 'accent', anchor: 'start' }));
  } else {
    s.push(poly(rect(cx(x0 - b / 2), cy(0), cx(x0 + b / 2), cy(CLV.L2 - slab)), 'cut', { label: '철골 기둥', labelAt: [cx(x0 + 0.75), cy(1.2)] }));
    s.push(poly(rect(cx(x0 - b / 2 - 0.3), cy(CLV.L2 - slab), cx(3.0), cy(CLV.L2)), 'cut'));
    s.push(poly(rect(cx(x0 - b / 2), cy(CLV.L2), cx(x0 + b / 2), cy(top)), 'cut'));
    s.push(line([[cx(x0 - b / 2), cy(CLV.L2 - slab)], [cx(x0 + b / 2), cy(CLV.L2 - slab)]], 'accent'));
    s.push(text([cx(x0 + b / 2 + 0.1), cy(CLV.L2 - slab - 0.25)], '위끝 = 판 아랫면', { role: 'accent', anchor: 'start' }));
  }
  s.push(text([cx(2.3), cy(CLV.L2 + 0.18)], 'RC 평판'));
  return s;
}

// ---------- F4 쌍 표 v1 행렬 ----------
function matrix() {
  const V = ['steel', 'composite', 'concrete·masonry', 'wood'], H = ['steel', 'composite', 'concrete', 'wood'];
  const vKey = ['steel', 'composite', 'concrete', 'wood'];
  const x0 = 3.0, y0 = 5.2, cw = 1.9, ch = 0.95, s = [];
  H.forEach((h, j) => s.push(text([x0 + cw * j + cw / 2, y0 + 0.3], h, { anchor: 'middle' })));
  s.push(text([x0 + cw * 2, y0 + 0.8], '수평 부재 →', { anchor: 'middle' }));
  V.forEach((v, i) => s.push(text([x0 - 0.15, y0 - ch * i - ch / 2 - 0.05], v, { anchor: 'end' })));
  s.push(text([0.1, y0 + 0.3], '기둥 ↓', { anchor: 'start' }));
  const changed = new Set(['composite|steel', 'composite|composite']);
  V.forEach((_, i) => H.forEach((h, j) => {
    const vk = vKey[i], got = verdictV1('column', vk, h), cell = rect(x0 + cw * j, y0 - ch * (i + 1), x0 + cw * (j + 1), y0 - ch * i);
    s.push(poly(cell, got === '관통' ? 'zone' : 'grid'));
    s.push(text([x0 + cw * j + cw / 2, y0 - ch * i - ch / 2 - 0.05], got, { anchor: 'middle', role: got === '관통' ? 'accent' : 'note' }));
    if (changed.has(`${vk}|${h}`)) s.push(line([...cell, cell[0]], 'accent'));
  }));
  // 벽 줄
  const wy = y0 - ch * 4 - 0.35;
  s.push(text([x0 - 0.15, wy - ch / 2 - 0.05], '벽(모든 재료군)', { anchor: 'end' }));
  const wcell = rect(x0, wy - ch, x0 + cw * 4, wy);
  s.push(poly(wcell, 'grid'));
  s.push(text([x0 + cw * 2, wy - ch / 2 - 0.05], '수평. pass_through 참이면 관통(발룬)', { anchor: 'middle' }));
  s.push(line([...wcell, wcell[0]], 'accent'));
  return { width: 10.8, height: 6.3, shapes: s };
}

// ---------- F5 P7~P11 등급 변화 ----------
function grades() {
  const GX = { '추정': 3.6, '2차자료': 6.4, '원문확인': 9.2 };
  const rows = [['P7', '추정', '추정'], ['P8', '추정', '2차자료'], ['P9', '추정', '2차자료'], ['P10', '추정', '2차자료'], ['P11', '추정', '2차자료']];
  const s = Object.entries(GX).map(([g, x]) => text([x, 4.2], g, { anchor: 'middle' }));
  Object.values(GX).forEach((x) => s.push(line([[x, 0.3], [x, 3.9]], 'grid')));
  rows.forEach(([id, a, b], i) => {
    const y = 3.4 - i * 0.7;
    s.push(text([0.4, y - 0.05], id, { anchor: 'start' }));
    s.push({ kind: 'dot', at: [GX[a], y], role: a === b ? 'accent' : 'ghost' });
    if (a !== b) { s.push(arrow([[GX[a] + 0.15, y], [GX[b] - 0.15, y]], '', { role: 'accent' })); s.push({ kind: 'dot', at: [GX[b], y], role: 'accent' }); }
  });
  return { width: 10.4, height: 4.6, shapes: s };
}

// ---------- F6 벽 × 데크: 벽 규칙 v1 대 기둥 표를 그대로 읽은 경우 ----------
function wallDeck(wrong) {
  const t = 0.1, x0 = 0.9, slab = 0.15, top = CH - COY;
  const s = [...levels(CW, COX, COY, CLV)];
  s.push(poly(rect(cx(0.2), cy(CLV.L2 - slab), cx(3.0), cy(CLV.L2)), 'cut', { label: '데크 판', labelAt: [cx(2.3), cy(CLV.L2 + 0.18)] }));
  if (!wrong) {
    s.push(poly(rect(cx(x0 - t / 2), cy(0), cx(x0 + t / 2), cy(CLV.L2 - slab)), 'cut', { label: '경량 철골 벽', labelAt: [cx(x0 + 0.85), cy(1.2)] }));
    s.push(poly(rect(cx(x0 - t / 2), cy(CLV.L2), cx(x0 + t / 2), cy(top)), 'cut'));
    s.push(line([[cx(x0 - t / 2), cy(CLV.L2 - slab)], [cx(x0 + t / 2), cy(CLV.L2 - slab)]], 'accent'));
    s.push(text([cx(x0 + 0.15), cy(CLV.L2 - slab - 0.25)], '위끝 = 판 아랫면', { role: 'accent', anchor: 'start' }));
  } else {
    s.push(poly(rect(cx(x0 - t / 2), cy(0), cx(x0 + t / 2), cy(top)), 'ghost', { label: '경량 철골 벽', labelAt: [cx(x0 + 0.85), cy(1.2)] }));
    s.push(text([cx(x0 + 0.15), cy(CLV.L2 + 0.6)], '틀린 관통(K3)', { role: 'accent', anchor: 'start' }));
  }
  return s;
}

function inside(p, title) {
  for (const s of p.shapes) {
    const pts = s.points || [s.at];
    for (const [x, y] of pts) if (x < -1e-9 || y < -1e-9 || x > p.width + 1e-9 || y > p.height + 1e-9) fail(`${title}: 칸 밖 도형 ${JSON.stringify(pts)}`);
  }
}

const figures = [
  { id: 'F1', view: 'section', units: 'm', panels: [{ title: '플랫폼', width: FW, height: FH, shapes: woodScene(false) }, { title: '발룬', width: FW, height: FH, shapes: woodScene(true) }] },
  { id: 'F2', view: 'section', units: 'm', panels: [{ title: '기본설계 수준', width: SW, height: SH, shapes: srcScene(false) }, { title: '상세 수준', width: SW, height: SH, shapes: srcScene(true) }] },
  { id: 'F3', view: 'section', units: 'm', wide: true, panels: [{ title: 'CFT × 철골 보·데크', width: CW, height: CH, shapes: cftScene() }, { title: '철골 기둥 × RC 평판', width: CW, height: CH, shapes: p7Scene(false) }, { title: '같은 장면, pass_through 참', width: CW, height: CH, shapes: p7Scene(true) }] },
  { id: 'F4', view: 'diagram', units: 'm', ...matrix() },
  { id: 'F5', view: 'diagram', units: 'm', ...grades() },
  { id: 'F6', view: 'section', units: 'm', panels: [{ title: '벽 규칙 v1', width: CW, height: CH, shapes: wallDeck(false) }, { title: '벽이 기둥 표를 읽으면', width: CW, height: CH, shapes: wallDeck(true) }] },
];
figures.forEach((f) => (f.panels || [f]).forEach((p) => inside(p, `${f.id} ${p.title || ''}`)));

const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
const caps = Object.fromEntries((data.figures || []).map((f) => [f.id, f.caption]));
data.figures = figures.map((f) => ({ id: f.id, caption: caps[f.id] || `(캡션 없음) ${f.id}`, ...f }));
writeFileSync(dataPath, JSON.stringify(data, null, 1) + '\n');

console.log(JSON.stringify({ K1: `${K1.length}/${K1.length} 기대와 같음`, K2_changed_vs_v05: K2, K3_wall_reads_column_table_wrong: K3, K4_pairs_split_by_form: K4, wood: woodCalc, src: srcCalc }));
