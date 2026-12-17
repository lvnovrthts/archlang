#!/usr/bin/env node
// #73 보고서 생성: column.mjs 계산 → results.json + data.json 의 도판·계산표. 본문 글은 article.json.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { all, r2, AX, AY, COL, BEAM, DECK } from './column.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [join(DIR, 'column.mjs')]);
const A = all();
const rect = (x0, y0, x1, y1) => [[r2(x0), r2(y0)], [r2(x1), r2(y0)], [r2(x1), r2(y1)], [r2(x0), r2(y1)]];
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points, role, ...extra });
const line = (points, role) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role });
const text = (at, t, extra = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, size: 's', ...extra });

// ---------- F1 세 층 평면 (같은 축척) ----------
const OX = 1.4, OY = 1.5, PW = 15.2, PH = 8.6;
const px = (x) => x + OX, py = (y) => y + OY;
function plan(L) {
  const P = A.P[L], out = [];
  for (const [n, x] of Object.entries(AX)) { out.push(line([[px(x), py(-1.0)], [px(x), py(7.0)]], 'axis')); out.push(text([px(x), py(-1.25)], n, { role: 'note' })); }
  for (const [n, y] of Object.entries(AY)) { out.push(line([[px(-1.0), py(y)], [px(13.0), py(y)]], 'axis')); out.push(text([px(-1.2), py(y)], n, { role: 'note' })); }
  const slab = P.hz.find((e) => e.kind === 'slab' && e.cls === 'beyond');
  if (slab) {
    out.push(poly(rect(px(-0.15), py(-0.15), px(12.15), py(6.15)), 'beyond'));
    out.push(text([px(9), py(3.0)], `${slab.id} 데크 판 (너머)`, { role: 'note' }));
  }
  for (const c of P.cols) {
    const [x0, y0, x1, y1] = c.foot;
    const tier = ['C1A', 'C1B', 'C2A', 'C2B'].includes(c.id);
    if (c.cls === 'cut') out.push(poly(rect(px(x0), py(y0), px(x1), py(y1)), 'cut'));
    else if (c.cls === 'beyond') out.push(poly(rect(px(x0), py(y0), px(x1), py(y1)), 'beyond'));
    else continue;
    const up = c.foot[1] > 3; const cx = (x0 + x1) / 2;
    out.push(text([px(cx + 0.35), py(up ? 6.75 : -0.65)], c.id, { role: tier && c.cls === 'cut' ? 'accent' : 'note', anchor: 'start' }));
  }
  return out;
}
const F1 = {
  id: 'F1', view: 'plan', wide: true,
  caption: `그림 1. 같은 장면의 L1·L2·L3 평면(뷰 정의서 v0.1: 평면 = 레벨 + 절단 1.20, 아래 경계 = 이 레벨, 위 경계 = 위 레벨). 축 1·2 의 철골 기둥 넷은 L1~L3 을 한 요소로, 축 3 의 둘은 층마다 하나씩(C3A·1 = L1~L2, C3A·2 = L2~L3) 적었다. (a) L1 평면(절단 +1.20): 여섯 기둥이 절단된다. (b) L2 평면(절단 +4.80): 축 1·2 는 L1 평면과 같은 ID(파란 글자) 넷이 다시 절단으로 나오고, 축 3 은 위 조각 C3A·2 가 나온다. 아래 조각의 윗면(+3.60)은 같은 자리 절단 포셰가 덮어 그리지 않는다. 데크 판 S2 는 발밑 판이라 너머 선이고, 기둥 자리 joins 는 절단 포셰가 덮는다. (c) L3 평면(절단 +8.40): 기둥은 모두 L3(+7.20)에서 끝나 절단이 없다. 윗면이 아래 경계와 같아 판 S3 의 joins 자리에 기둥 윗면이 너머 선으로 보인다(결정 요청 D-095). 계산 column.mjs 검사 K1~K3. 근거 C12, C30~C32.`,
  panels: ['L1', 'L2', 'L3'].map((L) => ({ title: `${L} 평면, 절단 +${A.P[L].view.cut.toFixed(2)}`, width: PW, height: PH, shapes: plan(L) })),
};

// ---------- F2 단면 (축 A, 북쪽을 봄) ----------
const SX = 2.6, SZ = 0.6, SW = 18.6, SH = 9.6;
const sx = (x) => x + SX, sz = (z) => z + SZ;
const F2shapes = [];
for (const [L, z] of Object.entries(A.LV)) {
  F2shapes.push(line([[0.2, sz(z)], [sx(13.0), sz(z)]], 'axis'));
  F2shapes.push(text([0.25, sz(z) + 0.25], `${L} +${z.toFixed(2)}`, { role: 'note', anchor: 'start' }));
}
for (const L of ['L1', 'L2', 'L3']) {
  const c = A.P[L].view.cut;
  F2shapes.push(line([[sx(-0.9), sz(c)], [sx(13.0), sz(c)]], 'note'));
  F2shapes.push(text([sx(13.15), sz(c)], `${L} 평면 절단 +${c.toFixed(2)}`, { role: L === 'L2' ? 'accent' : 'note', anchor: 'start' }));
}
const h = COL.b / 2;
for (const x of [0, 6, 12]) F2shapes.push(poly(rect(sx(x - h), sz(0), sx(x + h), sz(7.2)), 'cut'));
for (const L of ['L2', 'L3']) {
  const z = A.LV[L];
  for (const [a, b] of [[0, 6], [6, 12]]) {
    F2shapes.push(poly(rect(sx(a + h), sz(z - DECK.t - BEAM.depth), sx(b - h), sz(z - DECK.t)), 'cut'));
    F2shapes.push(poly(rect(sx(a + h), sz(z - DECK.t), sx(b - h), sz(z)), 'cut'));
  }
}
F2shapes.push(text([sx(3), sz(3.6 - 0.4)], '보 B2A', { role: 'note' }));
F2shapes.push(text([sx(3), sz(3.6 + 0.3)], '데크 S2', { role: 'note' }));
F2shapes.push(text([sx(0), sz(7.8)], 'C1A', { role: 'accent' }));
F2shapes.push(text([sx(6), sz(7.8)], 'C2A', { role: 'accent' }));
F2shapes.push(line([[sx(11.6), sz(3.6)], [sx(12.5), sz(3.6)]], 'accent'));
F2shapes.push(text([sx(11.75), sz(1.9)], 'C3A·1', { role: 'note', anchor: 'end' }));
F2shapes.push(text([sx(11.75), sz(5.6)], 'C3A·2', { role: 'note', anchor: 'end' }));
F2shapes.push(text([sx(3), sz(1.9)], '1F', { role: 'note' }));
F2shapes.push(text([sx(3), sz(5.6)], '2F', { role: 'note' }));
F2shapes.push(text([sx(9), sz(7.85)], '3F', { role: 'note' }));
const F2 = {
  id: 'F2', view: 'section', wide: true, width: SW, height: SH,
  caption: '그림 2. 축 A 를 따라 자른 단면(북쪽을 봄). 가는 수평선 셋이 세 평면의 절단 높이(+1.20, +4.80, +8.40)다. 한 요소 기둥 C1A·C2A 는 +0.00 에서 +7.20 까지 한 띠로 데크 S2 를 지나므로 L1 평면과 L2 평면의 절단선이 모두 같은 요소를 지난다. 축 3 은 두 요소 C3A·1 과 C3A·2 가 +3.60(파란 짧은 선)에서 맞닿는다. 같은 재료군(steel)이라 단면 윤곽은 합쳐져(ADR-0017 결정 3) 그림으로는 축 1·2 와 구별되지 않는다. 보는 기둥 면에서 끝나고 데크는 기둥 자리에서 빠진다(D-029 B, D-036 B). 근거 C18, C29, C30, C31, C35.',
  shapes: F2shapes,
};

// ---------- F3 층 소속 (다이어그램) ----------
const F3s = [];
const ZS = 0.6, zz = (z) => z * 0.85 + ZS;
const levels8 = { L1: 0, L2: 3.6, L3: 7.2, L4: 10.8 };
const storeys = [['1F', 0, 3.6], ['2F', 3.6, 7.2], ['3F', 7.2, 10.8], ['4F', 10.8, 12.6]];
storeys.forEach(([n, lo, hi], k) => {
  if (k % 2 === 0) F3s.push(poly(rect(1.6, zz(lo), 16.4, zz(hi)), 'space'));
  F3s.push(text([0.9, zz((lo + hi) / 2)], n, { role: 'note' }));
});
for (const [L, z] of Object.entries(levels8)) F3s.push(line([[1.6, zz(z)], [16.4, zz(z)]], 'grid'));
const bars = [
  { x: 3.6, id: 'C1A', z: [0, 7.2], m: A.M.C1A },
  { x: 7.0, id: 'C3A·1', z: [0, 3.6], m: A.M['C3A·1'] },
  { x: 10.4, id: 'C3A·2', z: [3.6, 7.2], m: A.M['C3A·2'] },
  { x: 13.8, id: 'C1A (top L4)', z: [0, 10.8], m: A.M8 },
];
for (const b of bars) {
  F3s.push(poly(rect(b.x - 0.2, zz(b.z[0]), b.x + 0.2, zz(b.z[1])), 'cut'));
  F3s.push(text([b.x, zz(b.z[1]) + 0.4], b.id, { role: 'note' }));
  for (const [n, lo, hi] of storeys) {
    const mid = (Math.max(lo, b.z[0]) + Math.min(hi, b.z[1])) / 2;
    if (b.m.contained === n) F3s.push({ kind: 'dot', at: [r2(b.x + 0.45), r2(zz(mid))], text: '포함', role: 'accent' });
    else if (b.m.referenced.includes(n)) F3s.push({ kind: 'dot', at: [r2(b.x + 0.45), r2(zz(mid))], text: '참조', role: 'note' });
  }
}
const F3 = {
  id: 'F3', view: 'diagram', width: 17.0, height: 12.4,
  caption: '그림 3. 층 소속의 제안 규칙(결정 요청 D-092 A). 띠가 층(1F~4F, 층이 참조하는 레벨에서 다음 레벨까지), 막대가 기둥의 높이 구간이다. 포함(파란 점, IfcRelContainedInSpatialStructure)은 base_level 을 참조하는 층 하나, 참조(회색 점, IfcRelReferencedInSpatialStructure)는 기둥 구간과 길이가 0 보다 길게 겹치는 나머지 층이다. C1A 는 1F 포함·2F 참조, 층마다 적은 C3A·1·C3A·2 는 참조가 없다. L3 에서 끝나는 기둥은 3F 와 길이 0 으로 닿을 뿐이라 참조하지 않는다. 오른쪽은 L4·4F 를 더하고 top_level 만 L4 로 바꾼 C1A: 참조가 저절로 2F·3F 가 된다(검사 K8). IFC 의 커튼월 예(바닥 층에 포함, 나머지 층에서 참조)와 같은 꼴이다. 근거 C2, C4, C7, C14, C33, C37.',
  shapes: F3s,
};

// ---------- F4 이음에서 쪼개면 ----------
function splicePanel(sp) {
  const s = [], W = 3.4, ox = 1.0, cutZ = 4.8;
  for (const [L, z] of [['L1', 0], ['L2', 3.6], ['L3', 7.2]]) { s.push(line([[0.1, z + 0.4], [W - 0.1, z + 0.4]], 'axis')); s.push(text([W - 0.15, z + 0.62], L, { role: 'note', anchor: 'end' })); }
  s.push(line([[0.1, cutZ + 0.4], [W - 0.1, cutZ + 0.4]], 'note'));
  s.push(text([W - 0.15, cutZ + 0.62], '+4.80', { role: 'accent', anchor: 'end' }));
  const parts = sp ? sp.parts : [{ id: 'C1A', z: [0, 7.2], cls: 'cut' }];
  for (const p of parts) s.push(poly(rect(ox - 0.15, p.z[0] + 0.4, ox + 0.15, p.z[1] + 0.4), p.cls === 'cut' ? 'zone' : 'mass'));
  if (sp) {
    s.push(line([[ox - 0.5, sp.z + 0.4], [ox + 0.5, sp.z + 0.4]], 'accent'));
    s.push(text([ox + 0.6, sp.z + 0.4 + (sp.s < 1.2 ? -0.3 : sp.s === 1.2 ? -0.45 : 0.42)], `이음 +${sp.z.toFixed(2)}`, { role: 'accent', anchor: 'start' }));
  }
  return s;
}
const spl = A.splice.filter((x) => [1.0, 1.2, 1.5].includes(x.s));
const tag = (sp) => (sp.cutId.length ? sp.cutId[0] : '절단 없음');
const F4 = {
  id: 'F4', view: 'section', wide: true,
  caption: `그림 4. 철골 기둥 C1A 를 이음 높이에서 두 요소로 쪼갰다면 L2 평면(절단 +4.80, 가는 선)에 무엇이 나오나. 파란 채움이 L2 평면 절단에 걸리는 조각, 회색이 걸리지 않는 조각, 파란 짧은 선이 이음이다. (a) 이음 L2 + 1.00(국내 관행 추정): 위 조각이 절단된다. (b) 이음 L2 + 1.20: 이음이 절단 높이와 같아 아무 조각도 절단되지 않고, 아래 조각의 윗면만 너머 선으로 남는다(포셰가 사라진다). (c) 이음 L2 + 1.50(미국 철골 잡지 권장 5 ft): 아래 조각이 절단된다. (d) 이음으로 쪼개지 않은 한 요소: 어떤 이음 높이에서도 L2 평면은 C1A 를 자른다. 계산 검사 K5. 근거 C19, C24, C27, C34.`,
  panels: [
    ...spl.map((sp) => ({ title: `이음 +${sp.s.toFixed(2)} → ${tag(sp)}`, width: 3.4, height: 8.0, shapes: splicePanel(sp) })),
    { title: '한 요소 → C1A', width: 3.4, height: 8.0, shapes: splicePanel(null) },
  ],
};

// ---------- F5 정규형: 최대 연속으로 합치기 ----------
function stackPanel(kind) {
  const s = [], W = 4.2, ox = 1.0;
  for (const [L, z] of [['L1', 0], ['L2', 3.6], ['L3', 7.2]]) { s.push(line([[0.1, z + 0.4], [W - 0.1, z + 0.4]], 'axis')); s.push(text([W - 0.15, z + 0.62], L, { role: 'note', anchor: 'end' })); }
  if (kind === 'rc') {
    const b = 0.3;
    for (const [z0, z1, id] of [[0, 2.8, 'C·1'], [3.6, 6.4, 'C·2']]) { s.push(poly(rect(ox - b, z0 + 0.4, ox + b, z1 + 0.4), 'cut')); s.push(text([ox + 0.4, (z0 + z1) / 2 + 0.4], id, { role: 'note', anchor: 'start' })); }
    for (const L of [3.6, 7.2]) s.push(poly([[ox - b, L - 0.8 + 0.4], [ox + b + 0.4, L - 0.8 + 0.4], [ox + b + 0.4, L - 0.2 + 0.4], [3.4, L - 0.2 + 0.4], [3.4, L + 0.4], [ox - b, L + 0.4]], 'cut'));
    return s;
  }
  const pieces = kind === 'split' ? [[0, 3.6, 'C3A·1'], [3.6, 7.2, 'C3A·2']] : [[0, 7.2, 'C3A']];
  for (const [z0, z1] of pieces) s.push(poly(rect(ox - 0.15, z0 + 0.4, ox + 0.15, z1 + 0.4), kind === 'merged' ? 'zone' : 'cut'));
  for (const L of [3.6, 7.2]) {
    s.push(poly(rect(ox + 0.15, L - 0.65 + 0.4, 3.4, L - 0.15 + 0.4), 'cut'));
    s.push(poly(rect(ox + 0.15, L - 0.15 + 0.4, 3.4, L + 0.4), 'cut'));
  }
  if (kind === 'split') s.push(line([[ox - 0.5, 4.0], [ox - 0.15, 4.0]], 'accent'));
  pieces.forEach(([z0, z1, id], k) => s.push(text([ox + 0.35, kind === 'split' ? (k ? 5.95 : 2.2) : 2.2], id, { role: kind === 'merged' ? 'accent' : 'note', anchor: 'start' })));
  return s;
}
const F5 = {
  id: 'F5', view: 'section',
  caption: '그림 5. 같은 그림이 나오는 두 원본과 정규형(결정 요청 D-094). (a) 축 3 처럼 층마다 적은 철골 기둥 C3A·1·C3A·2: 아래 조각이 관통으로 L2(+3.60)까지 가서 위 조각의 아래끝과 맞닿는다(파란 짧은 선). (b) 같은 자리·단면·재료이고 맞닿은 조각을 하나로 합친 C3A(최대 연속): 평면 세 장의 절단 발자국, 판 joins 여섯, 단면 윤곽이 (a)와 모두 같고, 층 소속만 1F 포함·2F 참조로 바뀐다. (c) RC 기둥은 층마다 보 아랫면(+2.80, +6.40)에서 멈춰 다음 기둥과 맞닿지 않으므로 합칠 것이 없다. 검사 K6. 근거 C29, C35.',
  panels: [
    { title: '층마다 적음 (철골)', width: 4.2, height: 8.0, shapes: stackPanel('split') },
    { title: '최대 연속 = C3A', width: 4.2, height: 8.0, shapes: stackPanel('merged') },
    { title: 'RC 층마다 (합칠 것 없음)', width: 4.2, height: 8.0, shapes: stackPanel('rc') },
  ],
};

// ---------- 표 ----------
const clsName = { cut: '절단', beyond: '너머', covered: '덮임(그리지 않음)', overhead: '머리 위(그리지 않음)', out: '범위 밖' };
const tablePlan = {
  caption: '표 1. 평면 세 장에서 기둥 여덟 요소의 판정(column.mjs → results.json, 검사 K1~K3). 높이 구간은 아래끝 ~ 위끝(관통이라 top_level 높이). 판정: 절단 = 아래끝 < 절단 높이 < 위끝, 너머 = 아래 경계 ≤ 위끝 ≤ 절단 높이, 머리 위 = 절단 높이 ≤ 아래끝 < 위 경계',
  head: ['기둥', '원본(base → top)', '높이 구간', 'L1 평면 (+1.20)', 'L2 평면 (+4.80)', 'L3 평면 (+8.40)'],
  rows: A.cols.map((c) => [c.id, `${c.base_level} → ${c.top_level}`, `${c.z[0].toFixed(2)} ~ ${c.z[1].toFixed(2)}`, ...['L1', 'L2', 'L3'].map((L) => clsName[A.P[L].cols.find((r) => r.id === c.id).cls])]),
};
const tableStorey = {
  caption: '표 2. 층 소속(제안 규칙, 검사 K4·K6·K8). 포함 = base_level 을 참조하는 층, 참조 = 높이 구간과 길이 > 0 으로 겹치는 나머지 층. 둘 다 파생이고 원본 칸이 아니다',
  head: ['기둥', '높이 구간', '포함', '참조', 'IFC 로 낼 때'],
  rows: [
    ['C1A (한 요소)', '0.00 ~ 7.20', A.M.C1A.contained, A.M.C1A.referenced.join(', '), 'IfcColumn 하나: 1F 에 Contained, 2F 에 Referenced'],
    ['C3A·1 (층마다)', '0.00 ~ 3.60', A.M['C3A·1'].contained, '-', 'IfcColumn 둘: 각각 제 층에 Contained'],
    ['C3A·2 (층마다)', '3.60 ~ 7.20', A.M['C3A·2'].contained, '-', ''],
    ['C3A (합친 정규형)', '0.00 ~ 7.20', A.mMerged.contained, A.mMerged.referenced.join(', '), 'C1A 와 같음'],
    ['C1A, top_level L4 (L4·4F 추가)', '0.00 ~ 10.80', A.M8.contained, A.M8.referenced.join(', '), '참조 관계 둘, 칸 수정 없음'],
  ],
};
const tableSplice = {
  caption: '표 3. 이음에서 두 요소로 쪼갰을 때 L2 평면(절단 +4.80)의 결과(검사 K5). 이음 높이 = L2 + s',
  head: ['s', '이음 높이', '아래 조각', '위 조각', 'L2 평면에 절단으로 나오는 ID'],
  rows: A.splice.map((sp) => [sp.s.toFixed(2), `+${sp.z.toFixed(2)}`, clsName[sp.parts[0].cls], clsName[sp.parts[1].cls], sp.cutId.join('') || '없음(포셰 사라짐)']),
};

const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const tables = { plan: tablePlan, storey: tableStorey, splice: tableSplice };
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : b));
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...art, figures: [F1, F2, F3, F4, F5] }, null, 1) + '\n');
console.log('data.json 작성');
