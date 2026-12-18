#!/usr/bin/env node
// #75 보고서 생성: article.json(글·근거·출처) + 이 스크립트가 계산한 도판 → data.json, results.json.
// 평면 도판(F2·F3·F5)은 scene.mjs 의 시험 장면을 rules.mjs 로 계산해 그린다. 손으로 좌표를 고치지 않는다.
// 평면 그리기 함수는 #52 gen.mjs 와 같은 규칙이다(그 파일은 실행하면 data.json 을 쓰므로 불러오지 않고 옮겨 적었다).
// 사용법: node research/reports/2026-12-18-passage-space-doors/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-18-passage-space-doors
import { readFileSync, writeFileSync } from 'node:fs';
import { at, wallFrame } from '../2026-12-11-door-egress/egress.mjs';
import { swingT2p, widthCheck, passThrough, corridorGeom } from './rules.mjs';
import { lobbyScene, hallScene, LOBBY_TAGS, HALL_TAGS } from './scene.mjs';

const here = (p) => new URL(p, import.meta.url);
const article = JSON.parse(readFileSync(here('./article.json'), 'utf8'));
const r3 = (x) => Math.round(x * 1000) / 1000;
const P = (p) => p.map(r3);
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1]));

// ---- 평면 그리기 ----
function wallShapes(m, off) {
  const out = [];
  for (const w of m.walls) {
    const L = Math.hypot(...sub(w.path[1], w.path[0]));
    const e = w.ext === false ? 0 : w.t / 2;
    const gaps = m.openings.filter((o) => o.host === w.id).map((o) => [o.s, o.s + o.w]).sort((a, b) => a[0] - b[0]);
    let s0 = -e;
    for (const [g0, g1] of [...gaps, [L + e, L + e]]) {
      if (g0 - s0 > 1e-6) out.push({ kind: 'polygon', role: 'cut', points: [at(w, s0, -w.t / 2), at(w, g0, -w.t / 2), at(w, g0, w.t / 2), at(w, s0, w.t / 2)].map((p) => P(add(p, off))) });
      s0 = g1;
    }
  }
  return out;
}
function doorShapes(w, o, side, off, role = 'opening') {
  const { n } = wallFrame(w);
  const f = mul(n, side);
  const leftOfF = [-f[1], f[0]];
  const J0 = at(w, o.s), J1 = at(w, o.s + o.w), mid = at(w, o.s + o.w / 2);
  const [hj, kj] = dot(sub(J0, mid), leftOfF) > 0 ? [J0, J1] : [J1, J0];
  const H = add(hj, mul(f, w.t / 2)), K = add(kj, mul(f, w.t / 2));
  const Pt = add(H, mul(f, o.w));
  const e = unit(sub(K, H));
  const leaf = [H, Pt, add(Pt, mul(e, 0.05)), add(H, mul(e, 0.05))];
  const a0 = Math.atan2(f[1], f[0]), a1 = Math.atan2(e[1], e[0]);
  let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const arc = Array.from({ length: 13 }, (_, i) => add(H, mul([Math.cos(a0 + (da * i) / 12), Math.sin(a0 + (da * i) / 12)], o.w)));
  return [
    { kind: 'polygon', role, points: leaf.map((p) => P(add(p, off))) },
    { kind: 'polyline', role: role === 'accent' ? 'accent' : 'opening', points: arc.map((p) => P(add(p, off))) },
  ];
}
function treads(m, off) {
  const st = m.spaces.find((s) => s.id === '계단실');
  if (!st) return [];
  const x0 = st.outline[0][0], x1 = st.outline[1][0], y0 = st.outline[0][1];
  return Array.from({ length: 4 }, (_, i) => ({ kind: 'polyline', role: 'beyond', points: [[x0 + 0.25, y0 + 0.35 + i * 0.28], [x1 - 0.25, y0 + 0.35 + i * 0.28]].map((p) => P(add(p, off))) }));
}
function planShapes(m, off, { sides = {}, roles = {}, names = {}, nameAt = {}, doors = true } = {}) {
  const sh = [];
  for (const s of m.spaces) sh.push({ kind: 'polygon', role: 'space', points: s.outline.map((p) => P(add(p, off))), label: names[s.id] ?? s.id, ...(nameAt[s.id] ? { labelAt: P(add(nameAt[s.id], off)) } : {}) });
  sh.push(...wallShapes(m, off), ...treads(m, off));
  if (doors) for (const o of m.openings) {
    const w = m.walls.find((x) => x.id === o.host);
    if (o.kind === 'door' && sides[o.door] != null) sh.push(...doorShapes(w, o, sides[o.door], off, roles[o.door] ?? 'opening'));
  }
  return sh;
}
function egressArrows(m, res, off, len = 1.0) {
  return res.filter((r) => r.egressTo !== null).map((r) => {
    const o = m.openings.find((x) => x.door === r.id), w = m.walls.find((x) => x.id === o.host);
    const { n } = wallFrame(w);
    const toSide = r.egressTo === r.left ? 1 : -1;
    const c = at(w, o.s + o.w / 2);
    return { kind: 'arrow', role: 'ghost', points: [P(add(add(c, mul(n, -toSide * len)), off)), P(add(add(c, mul(n, toSide * 0.45)), off))] };
  });
}
const sidesOf = (res) => Object.fromEntries(res.map((r) => [r.id, r.side]));
const boxAt = (x0, y0, x1, y1, role = 'mass') => ({ kind: 'polygon', role, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
const zoneOf = (m, id, off, pad = 0.15) => {
  const s = m.spaces.find((x) => x.id === id);
  const xs = s.outline.map((p) => p[0]), ys = s.outline.map((p) => p[1]);
  return { kind: 'polygon', role: 'zone', points: [[Math.min(...xs) + pad, Math.min(...ys) + pad], [Math.max(...xs) - pad, Math.min(...ys) + pad], [Math.max(...xs) - pad, Math.max(...ys) - pad], [Math.min(...xs) + pad, Math.max(...ys) - pad]].map((p) => P(add(p, off))) };
};

// ---- 계산 ----
const SL = lobbyScene(), SH = hallScene();
const L52 = swingT2p(SL, LOBBY_TAGS.t52), LA = swingT2p(SL, LOBBY_TAGS.A), LB = swingT2p(SL, LOBBY_TAGS.B);
const H52 = swingT2p(SH, HALL_TAGS.t52, ['계단실']), HB = swingT2p(SH, HALL_TAGS.B, ['계단실']);
const W_adj = widthCheck(SL, LOBBY_TAGS.B, { reading: 'adj' });
const W_door = widthCheck(SL, LOBBY_TAGS.B, { reading: 'door' });
const W_A = widthCheck(SL, LOBBY_TAGS.A, { reading: 'adj' });
const PT = { lobby: passThrough(SL, LOBBY_TAGS.t52), hall: passThrough(SH, HALL_TAGS.t52, ['계단실']) };
{
  const b = Object.fromEntries(LB.map((r) => [r.id, r])), a = Object.fromEntries(L52.map((r) => [r.id, r]));
  const lobbyDoors = ['D1', 'D2', 'D3', 'Dw'];
  const ok = lobbyDoors.every((k) => a[k].openTo === 'L' && b[k].openTo === b[k].from) && b.Dm.openTo === '외부' && b.Dc.openTo === 'L' &&
    W_adj[0].ok === false && W_door[0].ok === true && W_adj[0].clear === 1.4;
  if (!ok) throw new Error('계산이 본문 서술(로비 쪽 실 문: #52 → 로비, T2′ → 실 / 복도 1.40: 인접 실패·문 통과)과 다르다');
}

// ---- F2: 로비형 1층, #52 표지 vs T2′ ----
const OFF = [0.4, 0.4];
const NL = { R1: 'R1 거실', R2: 'R2 거실', R3: 'R3 거실', WC: 'WC 비거실', R4: 'R4 거실', R5: 'R5 거실', C: '복도 C' };
const NLat = { C: [3.0, 8.8], L: [10.0, 4.6], WC: [16.5, 6.0], R2: [3.5, 6.9] };
const changed = (res, base) => Object.fromEntries(res.map((r) => [r.id, base.find((x) => x.id === r.id).openTo !== r.openTo ? 'accent' : 'opening']));
const lobbyPanel = (title, res, tags, roleMap, extra = []) => ({
  title, width: 20.8, height: 16.2, shapes: [
    ...planShapes(SL, OFF, { sides: sidesOf(res), roles: roleMap, names: { ...NL, L: `로비 L: ${tags.L.use}` }, nameAt: NLat }),
    ...egressArrows(SL, res, OFF),
    ...extra,
  ],
});
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true,
  caption: '로비형 시험 장면(1층, 가상 예: 로비 L 에 실 넷이 바로 붙고, 북쪽 복도 C 너머 실 둘). 목표 face 는 외부이고 통행 깊이는 외부 0, 로비 1, 로비에 붙은 실과 복도 2, 복도 너머 실 3 이다. 흐린 화살표는 피난 방향(규칙 E, 두 칸에서 같다). (a) #52 표지만: 로비를 다섯 값 가운데 비거실로 적을 수밖에 없어 규칙 T2 가 걸리지 않고, 로비 쪽 문 넷(D1·D2·D3·Dw)은 로비 쪽으로 열린다. 복도 쪽 문 D4·D5 만 실 쪽이다. (b) 로비를 홀로 적고 규칙 T2′ 를 쓰면 로비 쪽 문 넷이 실 쪽으로 돌아선다(진한 문짝). 복도 → 로비 문 Dc 와 주출입구 Dm 은 양쪽이 모두 거실·비거실이 아니라 피난 방향 그대로다. 로비 쪽 문 방향은 이 그림에서 본다. rules.mjs 로 계산해 그렸다 [C11, C12, C13].',
  panels: [
    lobbyPanel('#52 표지: 로비 = 비거실', L52, LOBBY_TAGS.t52, Object.fromEntries(L52.map((r) => [r.id, 'opening']))),
    lobbyPanel('T2′: 로비 = 홀', LB, LOBBY_TAGS.B, changed(LB, L52), [zoneOf(SL, 'L', OFF)]),
  ],
};

// ---- F3: 상층 홀형, 계단실 + 홀 ----
const NH = { R1: 'R1 거실', R2: 'R2 거실', R3: 'R3 거실', R4: 'R4 거실', WC: 'WC', 계단실: '계단실·피난' };
const NHat = { R1: [2.5, 9.0], 계단실: [6.5, 1.55], WC: [9.5, 1.2], H: [8.0, 5.0] };
const hallPanel = (title, res, tags, extra = []) => ({
  title, width: 16.8, height: 12.8, shapes: [
    ...planShapes(SH, OFF, { sides: sidesOf(res), roles: Object.fromEntries(res.map((r) => [r.id, r.egress_required ? 'accent' : 'opening'])), names: { ...NH, H: `홀 H: ${tags.H.use}` }, nameAt: NHat }),
    ...egressArrows(SH, res, OFF),
    ...extra,
  ],
});
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true,
  caption: '홀형 상층 시험 장면(가상 예: 가운데 홀 H 에 실 넷, 화장실, 피난계단 계단실이 붙는다). 목표 face 는 계단실이고 깊이는 계단실 0, 홀 1, 나머지 2 다. 진한 문짝은 egress_required 가 참인 문이다. (a) #52 표지: 홀이 비거실이라 실 문 다섯이 홀 쪽으로 열린다. 계단실 문 Ds 는 규칙 T1(제9조②1 바목)으로 법정 대상이고 계단실 쪽으로 열린다. (b) 홀 표지 + T2′: 실 문 다섯이 실 쪽으로 돌아서고, Ds 는 T1 이 먼저라 그대로다. 판정 순서는 덮어쓰기 → T1 → T2·T2′ → 규칙 E 이다 [C11, C14, C24].',
  panels: [
    hallPanel('#52 표지: 홀 = 비거실', H52, HALL_TAGS.t52),
    hallPanel('T2′: 홀 = 홀', HB, HALL_TAGS.B, [zoneOf(SH, 'H', OFF), { kind: 'text', at: P(add([2.5, 1.6], OFF)), text: 'Ds 법정(T1)', size: 's', role: 'accent' }]),
  ],
};

// ---- F1: 통행 공간 묶기 세 안 ----
const F1s = [];
const cols = [[0.3, 4.3, '로비에 적는 값'], [4.5, 8.1, '로비 쪽 문(T2′)'], [8.3, 12.3, '복도 너비 검사'], [12.5, 16.5, '말 · IFC']];
const rows = [
  ['A 복도에 넣기', ['복도', '실 쪽', '로비도 걸림', 'CORRIDOR'], ['mass', 'zone', 'ghost', 'ghost']],
  ['B 여섯째 값 홀', ['홀', '실 쪽', '복도만', 'HALL'], ['zone', 'zone', 'zone', 'zone']],
  ['C 위상에서 계산', ['비거실', '실 쪽(계산)', '복도만', 'NON_HABITABLE'], ['mass', 'zone', 'zone', 'ghost']],
];
cols.forEach(([x0, x1, t]) => F1s.push({ kind: 'text', at: [(x0 + x1) / 2, 11.0], text: t, size: 's', role: 'note' }));
rows.forEach(([name, cells, roles], i) => {
  const y1 = 9.6 - i * 3.1, y0 = y1 - 2.4;
  F1s.push({ kind: 'text', at: [0.3, y1 + 0.3], text: name, anchor: 'start', role: i === 1 ? 'accent' : 'note' });
  cells.forEach((c, j) => {
    const [x0, x1] = cols[j];
    F1s.push(boxAt(x0, y0, x1, y1 - 0.4, roles[j]));
    F1s.push({ kind: 'text', at: [(x0 + x1) / 2, (y0 + y1 - 0.4) / 2], text: c, role: roles[j] === 'ghost' ? 'note' : roles[j] === 'zone' ? 'accent' : 'note' });
    if (j < 3) F1s.push({ kind: 'arrow', role: 'ghost', points: [[x1 + 0.02, (y0 + y1 - 0.4) / 2], [cols[j + 1][0] - 0.02, (y0 + y1 - 0.4) / 2]] });
  });
});
const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 16.8, height: 11.6,
  caption: '홀·로비를 표지로 묶는 세 안. 칸은 로비에 적는 값 → 로비 쪽 실 문이 어디로 열리나 → 복도 너비 검사가 어디에 걸리나 → 자연어와 IFC 로 무엇이라 부르나 의 순서다. 진한 칸은 바라는 결과, 흐린 칸은 어긋나는 결과다. A 는 문은 맞지만 너비 검사가 로비에도 걸리고 로비를 복도(CORRIDOR)라 부른다. C 는 값을 늘리지 않고 "비거실인데 피난 경로가 지나가는 실"을 위상에서 계산하지만, 사용자가 로비라고 말할 자리가 없고 같은 조건의 앞방·탈의실도 휩쓸린다. B 는 여섯째 값 홀을 두고 복도와 홀을 통행 공간으로 묶는다. 추천은 B 이다(결정 요청 1). 개념도.',
  shapes: F1s,
};

// ---- F4: 너비 검사 = 기술자 + 술어 ----
const F4s = [];
const card = (x0, y0, x1, y1, title, lines, role = 'mass') => {
  F4s.push(boxAt(x0, y0, x1, y1, role));
  F4s.push({ kind: 'text', at: [x0 + 0.3, y1 - 0.5], text: title, anchor: 'start', role: role === 'zone' ? 'accent' : 'note' });
  lines.forEach((t, i) => F4s.push({ kind: 'text', at: [x0 + 0.3, y1 - 1.15 - i * 0.6], text: t, anchor: 'start', size: 's', role: 'note' }));
};
card(0.3, 6.2, 5.4, 10.2, '건물 칸 (입력)', ['연면적 > 200㎡ ?', '건축물 용도(#7)', '의료시설 여부']);
card(0.3, 0.6, 5.4, 5.4, '층 계산값', ['거실 바닥면적 합계', '(공용부분 제외)', `예: ${W_adj[0].hab} ㎡`]);
card(6.4, 3.4, 11.0, 7.6, '표의 줄 (규칙)', ['제15조의2① 표', '줄: 용도 · 층 거실 합계', '칸: 양옆 거실 / 기타']);
card(12.0, 6.2, 16.6, 10.2, '복도 기술자 (계산값)', ['유효너비 w', '양옆 거실 여부', `예: w = ${W_adj[0].clear.toFixed(2)}`], 'zone');
card(12.0, 0.6, 16.6, 5.4, '술어 (검사)', ['w(C) ≥ 요구(C)', `인접 읽기: ${W_adj[0].required} → ${W_adj[0].ok ? '통과' : '실패'}`, `문 읽기: ${W_door[0].required} → ${W_door[0].ok ? '통과' : '실패'}`], 'zone');
F4s.push({ kind: 'arrow', role: 'accent', points: [[5.5, 8.2], [6.3, 6.6]] });
F4s.push({ kind: 'arrow', role: 'accent', points: [[5.5, 3.0], [6.3, 4.4]] });
F4s.push({ kind: 'arrow', role: 'accent', points: [[11.1, 5.0], [11.9, 3.6]] });
F4s.push({ kind: 'arrow', role: 'accent', points: [[14.3, 6.1], [14.3, 5.5]] });
F4s.push({ kind: 'arrow', role: 'ghost', points: [[11.9, 7.4], [11.1, 6.6]], text: '양옆?', textAt: [11.5, 7.9] });
const F4 = {
  id: 'F4', view: 'diagram', wide: true, width: 16.9, height: 10.6,
  caption: '복도 너비 검사를 우리 언어로 옮긴 꼴. 복도 실에는 기술자 둘이 붙는다: 유효너비 w(벽 안쪽 면 사이의 가장 좁은 폭)와 양옆에 거실이 있는가. 둘 다 DCEL 에서 계산하는 값이고 DSL 에 저장하지 않는다(ADR-0036 결정 13 의 꼴) [C25]. 요구 너비는 건물 칸(연면적, 용도)과 층 계산값(거실 바닥면적 합계)이 고르는 표의 줄과, 양옆 여부가 고르는 칸에서 나온다 [C1, C2, C3, C5, C8]. 검사는 술어 w(C) ≥ 요구(C) 하나다. 예의 수치는 그림 5 의 로비형 장면이다. 개념도.',
  shapes: F4s,
};

// ---- F5: 로비형 장면의 너비 검사 ----
const gC = corridorGeom(SL.spaces.find((s) => s.id === 'C'));
const gL = corridorGeom(SL.spaces.find((s) => s.id === 'L'));
const dimC = { kind: 'dim', points: [P(add([18.6, gC.box[1] + 0.1], OFF)), P(add([18.6, gC.box[3] - 0.1], OFF))], offset: 0, text: gC.clear.toFixed(2) };
const dimL = { kind: 'dim', points: [P(add([gL.box[0] + 0.1, 3.3], OFF)), P(add([gL.box[2] - 0.1, 3.3], OFF))], offset: 0, text: gL.clear.toFixed(2) };
const resultText = (w, at) => ({ kind: 'text', at: P(add(at, OFF)), text: `${w.id} 요구 ${w.required.toFixed(1)} · ${w.ok ? '통과' : '실패'}`, role: w.ok ? 'note' : 'accent', size: 's' });
const widthPanel = (title, tags, zones, extra) => ({
  title, width: 20.8, height: 16.2, shapes: [
    ...planShapes(SL, OFF, { sides: sidesOf(LB), names: { ...NL, L: `로비 L: ${tags.L.use}` }, nameAt: NLat }),
    ...zones.map((id) => zoneOf(SL, id, OFF, 0.3)),
    ...extra,
  ],
});
const F5 = {
  id: 'F5', view: 'plan', units: 'm', wide: true,
  caption: `그림 2 의 로비형 장면에 복도 너비 검사를 건다. 업무시설로 두고 층 거실 바닥면적 합계는 ${W_adj[0].hab} ㎡(벽 중심선), 연면적은 ${W_adj[0].gross} ㎡ 이므로 표의 셋째 줄(양옆 1.5, 기타 1.2)을 쓴다 [C1, C2]. 복도 C 의 중심선 폭은 1.60 이고 유효너비는 벽 두께를 뺀 ${gC.clear.toFixed(2)} 이다. 흐린 영역이 '옆에 있는 거실'로 센 실이다. (a) 인접 읽기: 남쪽 옆에 R2(거실)가 맞닿아 있어 양옆 → 요구 1.5, 실패. (b) 문 읽기: R2 의 문은 로비로 나 있어 남쪽 옆에는 복도와 문으로 이어진 거실이 없다 → 기타 → 요구 1.2, 통과. 두 읽기가 갈리는 이 자리를 다룬 질의회신은 결론 부분을 보지 못했다 [C19]. (c) A 안처럼 로비를 복도로 적으면 로비 L 에도 검사가 걸린다(유효너비 ${gL.clear.toFixed(2)}, 서·동 옆 모두 거실 → 요구 1.5, 통과). 결과는 통과지만 법령이 로비를 복도로 보는지는 확인하지 못했다 [C6, C27]. rules.mjs 로 계산했다.`,
  panels: [
    widthPanel('인접 읽기: 양옆', LOBBY_TAGS.B, ['C', 'R2', 'R4', 'R5'], [dimC, resultText(W_adj[0], [15, 10.9])]),
    widthPanel('문 읽기: 기타', LOBBY_TAGS.B, ['C', 'R4', 'R5'], [dimC, resultText(W_door[0], [15, 10.9])]),
    widthPanel('A안: 로비도 복도', LOBBY_TAGS.A, ['C', 'L'], [dimC, dimL, resultText(W_A.find((x) => x.id === 'C'), [15, 10.9]), resultText(W_A.find((x) => x.id === 'L'), [10.0, 2.1])]),
  ],
};

const data = { ...article, figures: [F1, F2, F3, F4, F5] };
writeFileSync(here('./data.json'), JSON.stringify(data, null, 2) + '\n');
const pick = (res) => res.map(({ id, from, egressTo, openTo, rule, egress_required }) => ({ id, from, egressTo, openTo, rule, egress_required }));
writeFileSync(here('./results.json'), JSON.stringify({ lobby: { t52: pick(L52), A: pick(LA), B: pick(LB) }, hall: { t52: pick(H52), B: pick(HB) }, width: { adj: W_adj, door: W_door, A: W_A }, passThrough: PT }, null, 2) + '\n');
const tally = data.claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});
console.log('data.json 생성: 도판', data.figures.length, '· 주장', data.claims.length, '· 등급', JSON.stringify(tally));
