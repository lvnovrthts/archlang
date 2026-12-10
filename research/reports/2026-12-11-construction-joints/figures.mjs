#!/usr/bin/env node
// #41 도판 생성: 구법별 접합 단면(같은 축척)과 위끝 규칙 보강안 도판을 아래 표 하나(M)에서 계산해 data.json 의 figures 를 채운다.
// 엔진이 아니다. 보고서 도판 파이프라인(0단계)이다. 외부 의존성 없음.
// 사용법: node research/reports/2026-12-11-construction-joints/figures.mjs  (그 뒤 scripts/report/build.mjs)
// 좌표는 m, y 위쪽이 +. 모든 칸은 폭 2.6 × 높이 3.6 (같은 축척). 아래층 바닥(y=0)은 잘라 냈고 위 레벨 L2 = 슬래브 윗면 y=2.0.
// 치수(벽 0.2, 기둥 0.5, 보 춤 0.5, 슬래브 0.2, 철골 보 0.4·데크 0.15, 테두리보 0.3, 지판 0.15)는 예시다. 구조 계산이 아니다.
// 검사(다르면 멈춘다): 칸 밖으로 나간 도형, 이음 표시마다 등급 꼬리표, 같은 타설 단위의 도형끼리 겹침 없음.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const W = 2.6, H = 3.6, LV = 2.0; // 칸 폭·높이, 위 레벨(슬래브 윗면)
const M = { wall: 0.2, col: 0.5, beam: 0.5, slab: 0.2, sBeam: 0.4, deck: 0.15, sCol: 0.3, ring: 0.3, drop: 0.15, dropW: 1.6, splice: 1.5 };
const X0 = 1.0; // 수직 부재 중심
const GRADE = { 원문확인: '원문', '2차자료': '2차', 추정: '추정' };

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points, role, ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points, role, ...extra });
const text = (at, t, extra = {}) => ({ kind: 'text', at, text: t, size: 's', ...extra });
const arrow = (points, t = '', extra = {}) => ({ kind: 'arrow', points, text: t, role: 'note', ...extra });
const levelLine = () => [line([[0, LV], [W, LV]], 'axis'), text([0.05, LV + 0.14], 'L2', { role: 'note', anchor: 'start' })];
// 이음 표시: 파란 선 + 꼬리표 '이음[등급]'. 등급 꼬리표 없는 이음은 만들 수 없다.
function joint(y, x0, x1, grade, name = '이음', tx = 1.55, dy = 0.13) {
  if (!GRADE[grade]) throw new Error(`이음 등급이 없다: ${name} @ ${y}`);
  return [line([[x0 - 0.08, y], [x1 + 0.08, y]], 'accent'), text([tx, y + dy], `${name}[${GRADE[grade]}]`, { role: 'accent', anchor: 'start' })];
}

// ---------- 구법별 단면 (F3) ----------
const vx = (t) => [X0 - t / 2, X0 + t / 2];
function wallRC() { // 벽식: 아래 벽 + 위 슬래브 = 한 타설 단위, 이음은 슬래브 윗면
  const [a, b] = vx(M.wall), sb = LV - M.slab;
  return {
    units: [[poly([[a, 0], [b, 0], [b, sb], [W, sb], [W, LV], [0, LV], [0, sb], [a, sb]], 'cut')], [poly(rect(a, LV, b, H), 'cut')]],
    marks: [...joint(LV, a, b, '2차자료'), line([[a, sb], [b, sb]], 'ghost'), text([1.55, sb - 0.16], '순서 경계', { role: 'note', anchor: 'start' })],
  };
}
function frameRC() { // 라멘: 기둥 따로 → 보·슬래브·접합부 한 타설, 이음은 슬래브 윗면과 보 아랫면
  const [a, b] = vx(M.col), sb = LV - M.slab, bb = sb - M.beam;
  return {
    units: [[poly(rect(a, 0, b, bb), 'cut')], [poly([[0, bb], [W, bb], [W, LV], [0, LV]], 'cut')], [poly(rect(a, LV, b, H), 'cut')]],
    marks: [...joint(LV, a, b, '2차자료'), ...joint(bb, a, b, '추정', '이음', 1.4, -0.17), text([2.0, bb + M.beam / 2 - 0.02], '보', { role: 'note' })],
  };
}
function flatRC() { // 무량판: 지판은 슬래브와 한 타설(ACI 6.4.6), 이음은 슬래브 윗면과 지판 아랫면
  const [a, b] = vx(M.col), sb = LV - M.slab, db = sb - M.drop, d0 = X0 - M.dropW / 2, d1 = X0 + M.dropW / 2;
  return {
    units: [[poly(rect(a, 0, b, db), 'cut')], [poly([[0, sb], [d0, sb], [d0, db], [d1, db], [d1, sb], [W, sb], [W, LV], [0, LV]], 'cut')], [poly(rect(a, LV, b, H), 'cut')]],
    marks: [...joint(LV, a, b, '2차자료'), ...joint(db, a, b, '추정', '이음', 1.4, -0.17), text([0.15, sb - 0.4], '지판', { role: 'note', anchor: 'start' })],
  };
}
function masonry() { // 조적: 벽 위 테두리보(법령) + 슬래브, 쌓기 줄눈은 가는 선
  const [a, b] = vx(M.wall), sb = LV - M.slab, rb = sb - M.ring;
  const courses = [0.3, 0.6, 0.9, 1.2].map((y) => line([[a, y], [b, y]], 'note'));
  return {
    units: [[poly(rect(a, 0, b, rb), 'cut'), ...courses], [poly([[a, rb], [b, rb], [b, sb], [W, sb], [W, LV], [0, LV], [0, sb], [a, sb]], 'cut')], [poly(rect(a, LV, b, H), 'cut'), ...[2.3, 2.6, 2.9, 3.2].map((y) => line([[a, y], [b, y]], 'note'))]],
    marks: [...joint(rb, a, b, '2차자료', '테두리보', 1.4), ...joint(LV, a, b, '추정')],
  };
}
function steel() { // 철골: 기둥이 레벨을 관통, 이음은 보 위 1.5, 보는 기둥 면에서 끝나고 데크 슬래브는 보 위
  const [a, b] = vx(M.sCol), st = LV - M.deck, bb = st - M.sBeam, sp = st + M.splice;
  return {
    units: [[poly(rect(a, 0, b, sp), 'cut')], [poly(rect(0, bb, a, st), 'cut'), poly(rect(b, bb, W, st), 'cut')], [poly(rect(0, st, a, LV), 'cut'), poly(rect(b, st, W, LV), 'cut')], [poly(rect(a, sp, b, H), 'cut')]],
    marks: [...joint(sp, a, b, '원문확인'), line([[b, bb], [b, st]], 'accent'), text([1.25, bb - 0.18], '보 접합[추정]', { role: 'accent', anchor: 'start' }), text([2.0, bb + M.sBeam / 2 - 0.02], '보', { role: 'note' })],
  };
}
const METHODS = [['벽식', wallRC], ['라멘', frameRC], ['무량판', flatRC], ['조적', masonry], ['철골', steel]];

// ---------- 검사 ----------
const bbox = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
function inPanel(shapes, title) {
  for (const s of shapes) {
    const pts = s.points || [s.at];
    const [x0, y0, x1, y1] = bbox(pts);
    if (x0 < -0.15 || y0 < -1e-9 || x1 > W + 1e-9 || y1 > H + 1e-9) throw new Error(`${title}: 칸 밖 도형 ${JSON.stringify(pts)}`);
  }
}
// 사각 격자 표본으로 절단 폴리곤끼리의 겹침을 잰다(직교 폴리곤만).
function inside(p, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function overlap(cuts) {
  let n = 0;
  for (let x = 0.0125; x < W; x += 0.025) for (let y = 0.0125; y < H; y += 0.025) if (cuts.filter((c) => inside([x, y], c.points)).length > 1) n++;
  return n;
}

function panel(title, fn) {
  const { units, marks } = fn();
  const shapes = [...levelLine(), ...units.flat(), ...marks];
  inPanel(shapes, title);
  const cuts = units.flat().filter((s) => s.role === 'cut');
  const ov = overlap(cuts);
  if (ov) throw new Error(`${title}: 타설·조립 단위끼리 겹침 ${ov} 표본`);
  return { title, width: W, height: H, shapes, nUnits: units.length };
}

// ---------- F2 벽식 타설 순서 ----------
function wallSequence() {
  const [a, b] = vx(M.wall), sb = LV - M.slab;
  const lowerWall = poly(rect(a, 0, b, sb), 'cut');
  return [
    { title: '벽 먼저', shapes: [...levelLine(), lowerWall, poly(rect(0, sb, W, LV), 'ghost'), text([1.55, 1.0], '벽 채움', { role: 'note', anchor: 'start' })] },
    { title: '같은 타설로 슬래브', shapes: [...levelLine(), poly([[a, 0], [b, 0], [b, sb], [W, sb], [W, LV], [0, LV], [0, sb], [a, sb]], 'cut'), line([[a, sb], [b, sb]], 'ghost'), text([1.25, sb - 0.2], '순서 경계[원문]', { role: 'note', anchor: 'start' }), text([1.25, 1.0], '한 번에[원문]', { role: 'accent', anchor: 'start' })] },
    { title: '다음 층 벽', shapes: [...levelLine(), poly([[a, 0], [b, 0], [b, sb], [W, sb], [W, LV], [0, LV], [0, sb], [a, sb]], 'cut'), poly(rect(a, LV, b, H), 'cut'), ...joint(LV, a, b, '2차자료', '타설 이음', 1.25)] },
  ].map((p) => { inPanel(p.shapes, p.title); return { ...p, width: W, height: H }; });
}

// ---------- F1 같은 벽식 단면의 세 층위 ----------
function threeLayers() {
  const [a, b] = vx(M.wall), sb = LV - M.slab;
  const fused = poly([[a, 0], [b, 0], [b, sb], [W, sb], [W, LV], [b, LV], [b, H], [a, H], [a, LV], [0, LV], [0, sb], [a, sb]], 'cut');
  return [
    { title: '하중 경로', shapes: [...levelLine(), fused, arrow([[2.0, 2.45], [2.0, 2.05]]), arrow([[1.8, 1.9], [1.15, 1.9]]), arrow([[1.35, 1.6], [1.35, 0.6]], '', { role: 'accent' }), text([1.45, 1.1], '슬래브→벽', { role: 'accent', anchor: 'start' })] },
    { title: '모델 분할(ADR-0018)', shapes: [...levelLine(), poly(rect(a, 0, b, sb), 'cut'), poly(rect(0, sb, W, LV), 'cut'), poly(rect(a, LV, b, H), 'cut'), line([[a - 0.08, sb], [b + 0.08, sb]], 'accent'), text([1.25, sb - 0.2], '위끝', { role: 'accent', anchor: 'start' })] },
    { title: '시공 단위', shapes: [...levelLine(), poly([[a, 0], [b, 0], [b, sb], [W, sb], [W, LV], [0, LV], [0, sb], [a, sb]], 'cut'), poly(rect(a, LV, b, H), 'cut'), ...joint(LV, a, b, '2차자료', '이음', 1.25)] },
  ].map((p) => { inPanel(p.shapes, p.title); return { ...p, width: W, height: H }; });
}

// ---------- F4 위끝 규칙: 맞지 않는 곳과 보강안 ----------
function reinforce() {
  const [ca, cb] = vx(M.sCol), st = LV - M.deck, bb = st - M.sBeam;
  const [ra, rb] = vx(M.col), sb = LV - M.slab, db = sb - M.drop, d0 = X0 - M.dropW / 2, d1 = X0 + M.dropW / 2;
  const [wa, wb] = vx(M.wall), ringB = sb - M.ring;
  return [
    { title: '철골, 지금 규칙', shapes: [...levelLine(), poly(rect(ca, 0, cb, bb), 'cut'), poly(rect(0, bb, W, st), 'cut'), poly(rect(0, st, W, LV), 'cut'), poly(rect(ca, bb, cb, LV), 'accent'), line([[ca - 0.08, bb], [cb + 0.08, bb]], 'accent'), text([1.25, bb - 0.2], '위끝 =', { role: 'accent', anchor: 'start' }), text([1.25, bb - 0.45], '보 밑', { role: 'accent', anchor: 'start' }), poly(rect(ca, LV, cb, H), 'cut'), text([1.25, 2.6], '실제는 관통', { role: 'accent', anchor: 'start' }), arrow([[1.4, 2.45], [1.1, 2.0]], '', { role: 'accent' })] },
    { title: '철골, 보강안', shapes: [...levelLine(), poly(rect(ca, 0, cb, H), 'cut'), poly(rect(0, bb, ca, st), 'cut'), poly(rect(cb, bb, W, st), 'cut'), poly(rect(0, st, ca, LV), 'cut'), poly(rect(cb, st, W, LV), 'cut'), line([[cb, bb], [cb, LV]], 'accent'), line([[ca, bb], [ca, LV]], 'accent'), text([1.25, 2.6], '기둥 > 보', { role: 'accent', anchor: 'start' })] },
    { title: '무량판, 보강안', shapes: [...levelLine(), poly(rect(ra, 0, rb, db), 'cut'), poly([[0, sb], [d0, sb], [d0, db], [d1, db], [d1, sb], [W, sb], [W, LV], [0, LV]], 'cut'), line([[ra - 0.08, db], [rb + 0.08, db]], 'accent'), text([1.25, db - 0.2], '위끝 =', { role: 'accent', anchor: 'start' }), text([1.25, db - 0.45], '지판 밑', { role: 'accent', anchor: 'start' }), poly(rect(ra, LV, rb, H), 'cut')] },
    { title: '조적, 보강안', shapes: [...levelLine(), poly(rect(wa, 0, wb, ringB), 'cut'), poly(rect(wa, ringB, wb, sb), 'cut'), poly(rect(0, sb, W, LV), 'cut'), line([[wa - 0.08, ringB], [wb + 0.08, ringB]], 'accent'), text([1.25, ringB - 0.2], '위끝 =', { role: 'accent', anchor: 'start' }), text([1.25, ringB - 0.45], '테두리보 밑', { role: 'accent', anchor: 'start' }), poly(rect(wa, LV, wb, H), 'cut')] },
  ].map((p) => { inPanel(p.shapes, p.title); return { ...p, width: W, height: H }; });
}

// ---------- F5 BIM 관행 셋 ----------
function bimPractice() {
  const [a, b] = vx(M.wall), sb = LV - M.slab;
  return [
    { title: '벽이 층 끝까지', shapes: [...levelLine(), poly(rect(a, 0, b, LV), 'cut'), poly(rect(0, sb, a, LV), 'cut'), poly(rect(b, sb, W, LV), 'cut'), poly(rect(a, LV, b, H), 'cut'), line([[a, sb], [a, LV]], 'accent'), line([[b, sb], [b, LV]], 'accent'), text([1.25, 2.6], '슬래브가 끊김', { role: 'accent', anchor: 'start' })] },
    { title: '슬래브가 벽 위로', shapes: [...levelLine(), poly(rect(a, 0, b, sb), 'cut'), poly(rect(0, sb, W, LV), 'cut'), poly(rect(a, LV, b, H), 'cut'), line([[a - 0.08, sb], [b + 0.08, sb]], 'accent'), text([1.25, sb - 0.2], '위에 붙이기[원문]', { role: 'accent', anchor: 'start' })] },
    { title: '겹침 + 우선순위', shapes: [...levelLine(), poly(rect(a, 0, b, sb), 'cut'), poly(rect(0, sb, W, LV), 'cut'), poly(rect(a, sb, b, LV), 'accent'), poly(rect(a, LV, b, H), 'cut'), text([1.25, 2.6], '높은 쪽이 자름[원문]', { role: 'accent', anchor: 'start' }), text([1.25, sb - 0.2], '겹친 칸', { role: 'accent', anchor: 'start' })] },
  ].map((p) => { inPanel(p.shapes, p.title); return { ...p, width: W, height: H }; });
}

// ---------- 캡션 ----------
const CAP = {
  F3: '그림 3. 구법 다섯의 접합 개념 단면(같은 축척, 아래층 벽·기둥의 윗부분과 위 레벨 L2, 위층의 아랫부분). 굵은 채움 하나가 한 번에 붓거나 한 번에 세우는 단위이고, 단위 사이의 선이 실제 이음이다. 파란 선과 꼬리표는 이음 위치와 그 주장의 등급이다([원문] 원문확인, [2차] 2차자료, [추정] 추정). (a) 벽식: 아래층 벽과 위 슬래브가 한 단위이고, 이음은 슬래브 윗면이다. 슬래브 아랫면은 이음이 아니라 한 타설 안의 순서 경계(흐린 선)다. (b) 라멘: 이음은 슬래브 윗면, 기둥을 따로 부으면 보 아랫면에 하나 더. 기둥과 보가 만나는 칸은 바닥 쪽 단위에 든다. (c) 무량판: 지판은 슬래브와 한 단위이고, 이음은 슬래브 윗면과 지판 아랫면. (d) 조적: 벽돌 켜(가는 선)마다 쌓기 단위가 있고, 벽 위에 테두리보가 법령으로 들어간다. 슬래브 윗면 이음은 추정이다. (e) 철골: 기둥이 레벨을 지나 보 위 1.5 m 에서 이어지고, 보는 기둥 옆면에서 끝나며 데크 슬래브가 보 위에 얹힌다. 원문 도판을 옮긴 것이 아니라 근거 문장에서 다시 그렸다. 근거 C5~C9, C12, C14~C17, C20, C22.',
  F2: '그림 2. 벽식의 타설 순서와 이음(확인 방법 1). (a) 벽 거푸집을 채운다. (b) 알루미늄 시스템 거푸집은 벽과 슬래브를 한 번의 작업으로 붓는다[원문]. 다만 기준은 받치는 벽의 콘크리트가 더는 소성 상태가 아닐 때까지 얹히는 슬래브를 붓지 말라고 하므로, 한 타설 안에서도 벽이 먼저고 슬래브 아랫면은 순서 경계다[원문]. (c) 다음 층 벽은 굳은 슬래브 위에 세우므로, 계획된 타설 이음은 슬래브 윗면이다[2차]. 12-10 회의의 답(일체 타설, 이음은 슬래브 윗면)은 2차자료 수준에서 맞고, 국내 알폼 현장이 이렇게 한다는 부분은 아직 추정이다. 근거 C6, C8~C10, C12, C14, C15.',
  F1: '그림 1. 같은 벽식 단면을 세 층위로 나눈 것. (a) 하중 경로: 슬래브가 받은 하중이 벽으로 내려간다. 재료는 하나로 이어진 포셰다. (b) 모델 분할(ADR-0018): 벽 위끝을 위 슬래브 아랫면에 두고 슬래브는 끊기지 않는다. (c) 시공 단위: 아래층 벽과 위 슬래브가 한 단위이고 이음은 슬래브 윗면이다. 세 층위의 경계가 서로 다른 자리에 있다. ADR-0018 은 (a)와 (b)를 맞춘 규칙이고 (c)와는 다르다. 근거 C3, C4, C8, C12.',
  F4: '그림 4. ADR-0018 이 맞지 않는 곳과 보강안(같은 축척). (a) 철골에 지금 규칙을 쓰면 기둥 위끝이 보 아랫면에서 멈추고 보가 기둥을 지나간다. 실제로는 기둥이 레벨을 관통한다(파란 테두리). (b) 보강안: 수직 부재의 우선순위가 수평 부재보다 높으면(철골 기둥 > 보, ADR-0017 과 같은 칸) 기둥이 위 레벨까지 가고 보·슬래브가 기둥 면에서 끝난다. (c) 무량판: 지판을 슬래브의 부분으로 보면 기둥 위끝은 지판 아랫면이다. (d) 조적: 테두리보가 바로 위 수평 부재이고 벽 위끝은 그 아랫면이다. 근거 C3, C7, C17, C20, C22, C25.',
  F5: '그림 5. 저작 도구가 벽과 슬래브의 만남을 정하는 세 방식(같은 축척). (a) 벽을 레벨에서 위 레벨까지 세우고 슬래브를 벽 면에서 끊는다. (b) 벽 윗면을 슬래브에 붙여(Revit 의 Attach Top) 벽 높이가 슬래브 아랫면에 맞춰지고 슬래브는 이어진다. ADR-0018 과 같은 모양이다. (c) 벽과 슬래브를 겹쳐 두고 재료의 우선순위가 높은 쪽이 낮은 쪽을 자른다(Archicad 의 교차 우선순위). 겹친 칸(파란 테두리)의 주인은 우선순위가 정한다. 근거 C23~C27, C36.',
};

const F3 = { id: 'F3', view: 'section', units: 'm', wide: true, panels: METHODS.map(([t, fn]) => panel(t, fn)) };
const units = F3.panels.map((p) => `${p.title} ${p.nUnits}`);
F3.panels.forEach((p) => delete p.nUnits);
const figures = [
  { id: 'F1', view: 'section', units: 'm', panels: threeLayers() },
  { id: 'F2', view: 'section', units: 'm', flow: true, panels: wallSequence() },
  F3,
  { id: 'F4', view: 'section', units: 'm', panels: reinforce() },
  { id: 'F5', view: 'section', units: 'm', panels: bimPractice() },
].map((f) => ({ id: f.id, caption: CAP[f.id], ...f }));

const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
data.figures = figures;
writeFileSync(dataPath, JSON.stringify(data, null, 1) + '\n');
const g = data.claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});
console.log(`도판 ${figures.length}장 생성. 같은 축척 ${W}×${H}. 구법별 단위 수: ${units.join(', ')}. 겹침 검사 통과.`);
console.log(`주장 ${data.claims.length}: 원문확인 ${g['원문확인'] || 0} / 2차자료 ${g['2차자료'] || 0} / 추정 ${g['추정'] || 0}`);
