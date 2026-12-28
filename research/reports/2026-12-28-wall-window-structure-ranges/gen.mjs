#!/usr/bin/env node
// #154 보고서 생성: model.mjs 를 돌려 표와 도판을 만들고 data.json 과 results.json 을 쓴다.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from './model.mjs';
import { planPanel, rangePanel, text, line, rect, shiftY, r2, OX, PANEL_W } from './draw.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const f2 = (x) => String(r2(x));
const NAME = (id) => (id[0] === 'W' ? `창${id.slice(1)}` : id[0] === 'P' ? `벽${id.slice(1)}` : id[0] === 'C' ? `기둥${id.slice(1)}` : id === 'E0' ? '서 끝벽' : '동 끝벽');
const mv = (moved) => (moved && moved.length ? moved.map((m) => `${NAME(m.id)} ${m.d > 0 ? '+' : ''}${f2(m.d)}`).join(', ') : '움직임 없음');
const sumMv = (moved) => r2((moved || []).reduce((s, m) => s + Math.abs(m.d), 0));

// ---------------- 계산 ----------------
const R = M.runAll();
const C = Object.fromEntries(Object.keys(M.CONFIGS).map((k) => [k, M.config(k)]));
const K2 = C.K2;
const lockCW = { C0: 0, C1: 6, C2: 12, P1: 3.3, P2: 7.5, P3: 10.2 };
const br2 = M.branches(K2, lockCW, 'window', ['column', 'wall', 'window']);
const q2 = Object.fromEntries(Object.keys(C).map((k) => [k, M.rangesGivenOthers(C[k])]));
const des = (cfg) => Object.fromEntries(Object.values(cfg.vars).map((v) => [v.id, v.desired]));
const bayCases = [
  ['K2 구조 고정', K2, R.K2.fixed.x],
  ['K2 벽 먼저', K2, R.K2.seq.wallFirst.x],
  ['K5 벽 먼저', C.K5, R.K5.seq.wallFirst.x],
];
const bayRes = bayCases.map(([n, cfg, x]) => ({ name: n, ...M.bays(cfg, x) }));
const relCount = K2.rels.length;
const relKinds = K2.rels.reduce((a, r) => ((a[r.kind] = (a[r.kind] || 0) + 1), a), {});

const strip = (k, v) => (v === Infinity ? 'inf' : v === -Infinity ? '-inf' : v);
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ runs: R, q2, branchesK2: br2.map((b) => ({ ...b, x: undefined })), bays: bayRes, relCount, relKinds }, strip, 1) + '\n');

// ---------------- 도판 ----------------
// F1 관계 다섯: 한 줄로 적고 양쪽으로 읽는다
function figRelations() {
  const x = des(K2);
  const pick = (kind, a, b) => K2.rels.find((r) => r.kind === kind && r.a === a && r.b === b);
  const rhythm = M.makeConfig({ ...M.CONFIGS.K4, id: 'K4' });
  const xr = des(rhythm);
  const defs = [
    ['벽–창', K2, pick('벽–창', 'P1', 'W2'), x],
    ['벽–기둥', K2, pick('벽–기둥', 'P2', 'C1'), x],
    ['창–기둥', K2, pick('창–기둥', 'W2', 'C1'), x],
    ['방 폭', K2, pick('방 폭', 'P1', 'P2'), x],
    ['창 줄 맞춤', rhythm, rhythm.rels.find((r) => r.kind === '창 줄 맞춤' && r.a === 'W1'), xr],
  ];
  const S = [];
  const X0 = 6.2, rowH = 0.62;
  const XV = (v) => r2(X0 + v);
  let y = defs.length * 2 * rowH + 0.3;
  const top = y;
  for (const [kind, cfg, r, xx] of defs) {
    for (const [fixedId, freeId] of [[r.a, r.b], [r.b, r.a]]) {
      y -= rowH;
      S.push(text([X0 - 0.2, r2(y - 0.12)], `${NAME(fixedId)} = ${f2(xx[fixedId])} → ${NAME(freeId)}`, 's', { anchor: 'end' }));
      S.push(line([[XV(0), y], [XV(12), y]], 'ghost'));
      const u = M.relRange(cfg, r, freeId, xx);
      for (const [a, b] of u) {
        const aa = Math.max(0, a), bb = Math.min(12, b);
        if (bb - aa > 0.03) S.push(rect(XV(aa), y - 0.17, bb - aa, 0.34, 'zone'));
        else S.push(rect(XV(aa) - 0.05, y - 0.2, 0.1, 0.4, 'accent'));
      }
      S.push(rect(XV(xx[fixedId]) - 0.04, y - 0.26, 0.08, 0.52, 'mass'));
    }
    S.push(text([0.1, r2(y + rowH - 0.1)], kind, 's', { anchor: 'start', role: 'accent' }));
    S.push(line([[0.1, r2(y - rowH / 2)], [XV(12), r2(y - rowH / 2)]], 'grid'));
  }
  const yA = r2(y - 0.5);
  S.push(line([[XV(0), yA], [XV(12), yA]], 'note'));
  for (let t = 0; t <= 12; t += 3) S.push(line([[XV(t), yA], [XV(t), yA - 0.1]], 'note'), text([XV(t), yA - 0.42], String(t), 's'));
  const dy = -(yA - 0.7);
  return { id: 'F1', view: 'diagram', width: r2(X0 + 12.4), height: r2(top - yA + 0.8), shapes: shiftY(S, dy) };
}

const ORDER_T = { wallFirst: '벽 먼저', winFirst: '창 먼저', colFirst: '구조 먼저' };
const GROUP_T = { wall: '벽', window: '창', column: '기둥' };
function figOrder(id, ok) {
  const s = R.K2.seq[ok];
  const panels = s.steps.slice(1).map((st, i) => {
    const moved = (st.moved || []).length ? ` (${mv(st.moved)})` : '';
    return rangePanel(K2, st.D, st.lock, { title: `${i + 1}단계: ${GROUP_T[st.group]}을 정함${moved}` });
  });
  return { id, view: 'diagram', flow: true, wide: true, panels };
}

// 질문 2: 짝마다는 되는데 셋이면 빈다
function figTriple() {
  const mk = (cfg, vid, title) => {
    const row = q2[cfg.id].find((r) => r.id === vid);
    const fam = row.minimal;
    const rows = fam.map((m) => ({ label: `${NAME(m.other)} 가 주는 범위`, u: m.u }));
    if (fam.length >= 3) {
      for (let i = 0; i < fam.length; i++) for (let j = i + 1; j < fam.length; j++) rows.push({ label: `${NAME(fam[i].other)} ∩ ${NAME(fam[j].other)}`, u: M.inter(fam[i].u, fam[j].u) });
    }
    rows.push({ label: '모두 함께', u: fam.reduce((a, m) => M.inter(a, m.u), [[0, 12]]), all: true });
    const S = [];
    const X0 = 3.9, rowH = 0.75;
    const XV = (v) => r2(X0 + v);
    let y = rows.length * rowH + 0.3;
    const top = y;
    for (const r of rows) {
      y -= rowH;
      S.push(text([X0 - 0.2, r2(y - 0.12)], r.label, 's', { anchor: 'end' }));
      S.push(line([[XV(0), y], [XV(12), y]], 'ghost'));
      if (!r.u.length) S.push(text([XV(6), r2(y - 0.12)], '없음', 's', { role: 'accent' }));
      for (const [a, b] of r.u) {
        const aa = Math.max(0, a), bb = Math.min(12, b);
        if (bb - aa > 0.03) S.push(rect(XV(aa), y - 0.17, bb - aa, 0.34, r.all ? 'accent' : 'zone'));
        else S.push(rect(XV(aa) - 0.05, y - 0.2, 0.1, 0.4, 'accent'));
      }
    }
    const yA = r2(y - 0.5);
    S.push(line([[XV(0), yA], [XV(12), yA]], 'note'));
    for (let t = 0; t <= 12; t += 3) S.push(line([[XV(t), yA], [XV(t), yA - 0.1]], 'note'), text([XV(t), yA - 0.42], String(t), 's'));
    return { title, width: r2(X0 + 12.4), height: r2(top - yA + 0.8), shapes: shiftY(S, -(yA - 0.7)) };
  };
  return {
    id: 'F5', view: 'diagram', wide: true,
    panels: [mk(K2, 'W2', '거실 큰 창 2.4: 벽1·벽2·기둥1 이 정해졌을 때 창2'), mk(C.K4, 'W2', '창 줄 맞춤: 창1·창3 이 정해졌을 때 창2')],
  };
}

// 나란히 보기
const P = (cfg, x, title, o = {}) => planPanel(cfg, x, { title, ...o });
const F6 = {
  id: 'F6', view: 'plan', wide: true,
  panels: [
    P(K2, R.K2.fixed.x, `창이 비킴: ${mv(R.K2.fixed.moved)}`),
    P(K2, R.K2.seq.wallFirst.x, `기둥이 비킴: ${mv(R.K2.seq.wallFirst.moved)}`),
    P(K2, R.K2.wt.x, `무게 λ ${M.LAMBDA}, μ ${M.MU}: ${mv(R.K2.wt.moved)}`),
  ],
};
const K3drop = R.K3.wt.x; // 무게 방법에서 뜻을 내려놓은 안
const F7 = {
  id: 'F7', view: 'plan', wide: true,
  panels: [
    P(C.K3, R.K3.seq.wallFirst.x, `기둥이 비킴: ${mv(R.K3.seq.wallFirst.moved)}`),
    P(M.makeConfig({ ...M.CONFIGS.K3, corner: false, wardrobeRight: true }), K3drop, `창이 비킴(모서리를 잃음): ${mv(R.K3.wt.moved)}`),
  ],
};
const F8 = {
  id: 'F8', view: 'plan', wide: true,
  panels: [
    P(C.K1, R.K1.fixed.x, `K1 창이 비킴: ${mv(R.K1.fixed.moved)}`),
    P(C.K1, R.K1.seq.wallFirst.x, `K1 기둥이 비킴: ${mv(R.K1.seq.wallFirst.moved)}`),
    P(C.K4, R.K4.fixed.x, `K4 창이 비킴: ${mv(R.K4.fixed.moved)}`),
    P(C.K4, R.K4.seq.wallFirst.x, `K4 벽 먼저: ${mv(R.K4.seq.wallFirst.moved)}`),
    P(C.K5, R.K5.fixed.x, `K5 벽·창이 비킴: ${mv(R.K5.fixed.moved)}`),
    P(C.K5, R.K5.seq.wallFirst.x, `K5 기둥이 비킴: ${mv(R.K5.seq.wallFirst.moved)}`),
  ],
};

// 가중치 뒤집힘 지도
function figFlip() {
  const S = [];
  const X0 = 1.6, Y0 = 0.9, sx = 1.1, sy = 0.55; // λ 0~10, μ 0~10
  const XV = (l) => r2(X0 + Math.min(10, l) * sx), YV = (m) => r2(Y0 + m * sy);
  S.push(line([[XV(0), YV(0)], [XV(10), YV(0)]], 'note'), line([[XV(0), YV(0)], [XV(0), YV(10.3)]], 'note'));
  for (let l = 0; l <= 10; l += 2) S.push(line([[XV(l), YV(0)], [XV(l), YV(0) - 0.1]], 'note'), text([XV(l), r2(YV(0) - 0.45)], String(l), 's'));
  for (const m of [1, 3, 5, 10]) S.push(line([[XV(0) - 0.1, YV(m)], [XV(0), YV(m)]], 'note'), text([XV(0) - 0.2, r2(YV(m) - 0.12)], String(m), 's', { anchor: 'end' }));
  S.push(text([XV(10), r2(YV(0) - 0.85)], 'λ 구조 무게', 's', { anchor: 'end' }), text([0.1, r2(YV(10.3) + 0.95)], 'μ 중요한 창', 's', { anchor: 'start' }));
  const lab = { K1: 'K1·K5', K2: 'K2', K3: 'K3', K4: 'K4', K5: '' };
  const off = { K1: [0.05, 0.35], K2: [0.15, 0], K3: [0.15, 0], K4: [-0.05, 0.35], K5: [0.15, -0.35] };
  for (const k of Object.keys(R)) {
    const pts = R[k].flips.filter((f) => f.lambda != null && Number.isFinite(f.lambda)).map((f) => [XV(f.lambda), YV(f.mu)]);
    if (pts.length > 1) S.push(line(pts, k === 'K2' || k === 'K3' ? 'accent' : 'axis'));
    const last = pts.at(-1);
    if (last && lab[k]) S.push(text([r2(last[0] + off[k][0]), r2(last[1] + off[k][1])], lab[k], 's', { anchor: off[k][0] < 0 ? 'end' : 'start' }));
  }
  // 추천 후보 점
  S.push(rect(XV(M.LAMBDA) - 0.09, YV(M.MU) - 0.09, 0.18, 0.18, 'mass'));
  S.push(text([XV(M.LAMBDA) + 0.2, r2(YV(M.MU) + 0.25)], `λ ${M.LAMBDA}, μ ${M.MU}`, 's', { anchor: 'start' }));
  return { id: 'F9', view: 'diagram', width: r2(XV(10) + 0.8), height: r2(YV(10.3) + 1.3), shapes: S };
}

const F10 = {
  id: 'F10', view: 'plan', wide: true,
  panels: bayCases.map(([n, cfg, x], i) => P(cfg, x, `${n}: 벽이 실린 기둥 선 ${bayRes[i].sharedCount}`, { shared: true, bays: true, ghost: false })),
};

// 범위가 빈 자리에서 갈라진 안
function figBranches() {
  const x0 = { ...des(K2), ...lockCW };
  const shrink = br2.find((b) => b.kind === 'shrink');
  const split = br2.find((b) => b.kind === 'split');
  const uw = br2.find((b) => b.kind === 'unlock' && b.group === 'wall');
  const uc = br2.find((b) => b.kind === 'unlock' && b.group === 'column');
  const winRect = ([a, b]) => ({ a, b, sill: 0.9, h: 1.5, role: 'accent' });
  return {
    id: 'F11', view: 'plan', wide: true,
    panels: [
      P(K2, x0, `${shrink.label}`, { hideWin: ['W2'], extraWins: [winRect([r2(shrink.at - shrink.w / 2), r2(shrink.at + shrink.w / 2)])] }),
      P(K2, x0, `창 둘: ${split.pieces.map(([a, b]) => f2(b - a)).join(' + ')}`, { hideWin: ['W2'], extraWins: split.pieces.map(winRect) }),
      P(K2, { ...x0, ...uw.x }, `벽 잠금을 풂: ${mv(uw.moved)}`),
      P(K2, { ...x0, ...uc.x }, `기둥 잠금을 풂: ${mv(uc.moved)}`),
    ],
  };
}

const F1 = figRelations();
const F2 = figOrder('F2', 'wallFirst');
const F3 = figOrder('F3', 'winFirst');
const F4 = figOrder('F4', 'colFirst');
const F5 = figTriple();
const F9 = figFlip();
const F11 = figBranches();

// ---------------- 표 ----------------
const relTable = {
  caption: `표 1. 관계 목록 v0. 관계마다 한 줄 "b − a ∈ S" 로 적는다. a 가 정해지면 b ∈ a ⊕ S, b 가 정해지면 a ∈ b ⊖ S 로 같은 줄을 양쪽으로 읽는다. 평면 A·기둥 줄 6 m(K2)에서 관계는 ${relCount} 줄이다(벽–창 ${relKinds['벽–창']}, 방 폭 ${relKinds['방 폭']}, 벽–기둥 ${relKinds['벽–기둥']}, 창–기둥 ${relKinds['창–기둥']}, 기둥 간격 ${relKinds['기둥 간격']}) [C14].`,
  head: ['관계', '한 줄(방향 없음)', 'S 의 꼴', '값의 근거'],
  rows: [
    ['벽–창', '창 − 왼벽 ∈ [벽 두께/2 + 여유 + 창 폭/2, ∞)  (오른벽도 같은 꼴)', '한 토막', '여유 0.1, 침실1 장 0.6 [C1, C12]'],
    ['벽–기둥', '기둥 − 벽 ∈ (−∞, −0.6] ∪ {0} ∪ [0.6, ∞)', '세 토막(같은 선이거나 떨어짐)', '어림 [C12]'],
    ['창–기둥', '기둥 − 창 ∈ (−∞, −d] ∪ [d, ∞),  d = 창 폭/2 + 0.25 + 0.1', '두 토막(피함)', '기둥 0.5 [C3], 여유 0.1 [C12]'],
    ['방 폭', '오른벽 − 왼벽 ∈ [최소 폭, ∞)', '한 토막', '침실 2.7(중심선) [C1], 거실 3.6·욕실 1.5 [C12]'],
    ['창 줄 맞춤', '이웃 창 − 창 ∈ ∪ₖ [1.5k − 0.05, 1.5k + 0.05]', '여러 토막(배수)', '리듬 1.5 [C12]'],
    ['기둥 간격', '이웃 기둥 − 기둥 ∈ [3, 10]', '한 토막', '#135 표 2 의 양 끝 [C2]'],
    ['뜻(모서리 창)', '창1 − 서 끝벽 = 창 폭/2 − 0.1', '한 점(잠금)', '사람이 더함'],
  ],
};
const siteRows = [];
const siteDef = [
  ['K1', '창2–기둥1', '거실 창 1.4 가 기둥 6 에 0.45 걸림'],
  ['K2', '창2–기둥1', '거실 큰 창 2.4 가 기둥 6 에 0.95 걸림'],
  ['K3', '창1–기둥0', '모서리 창이 모서리 기둥에 0.45 걸림'],
  ['K4', '창1–창2, 창2–창3', '창 사이가 1.5 배수에서 0.45, 0.4 어긋남'],
  ['K5', '벽2–기둥2, 창3–기둥2', '기둥 8 이 벽 7.5 에 0.5(틈 모자람), 창에 0.1 걸림'],
];
for (const [k, site, what] of siteDef) {
  const r = R[k];
  const cell = (s) => (s.x ? `${mv(s.moved)} (합 ${f2(sumMv(s.moved))})` : '범위 없음 → 갈래');
  siteRows.push([`${k} ${M.CONFIGS[k].name}`, site, what, cell(r.seq.wallFirst), cell(r.seq.winFirst), cell(r.seq.colFirst), r.fixed.x ? cell(r.fixed) : '범위 없음 → 갈래', `${mv(r.wt.moved)}${r.wt.intent === 'dropped' ? ' (모서리 뜻을 내려놓음)' : ''}`]);
}
const siteTable = {
  caption: `표 2. 부딪친 자리 일곱(구성 다섯)에서 방법마다 무엇이 얼마나 움직였나(m, + 는 동쪽). (가) 는 세 차례로 풀었고, (나) 는 기둥을 잠갔고, (다) 는 벽 1·창 1(중요한 창 μ ${M.MU})·기둥 λ ${M.LAMBDA} 의 무게로 옮긴 거리의 합을 줄였다 [C15, C19, C21].`,
  head: ['구성', '부딪친 짝', '어떻게', '(가) 벽 먼저', '(가) 창 먼저', '(가) 구조 먼저', '(나) 구조 고정', `(다) λ ${M.LAMBDA}, μ ${M.MU}`],
  rows: siteRows,
};
const flipTable = {
  caption: '표 3. 뒤집히는 자리: 중요한 창의 곱 μ 마다, 지켜보는 기둥이 서기 시작하는 구조 무게 λ*. λ 가 λ* 보다 작으면 기둥이 비키고, 크면 창·벽이 비킨다(이분 찾기, 0.01 안) [C20].',
  head: ['구성', '지켜보는 기둥', 'μ = 1', 'μ = 3', 'μ = 5', 'μ = 10'],
  rows: Object.keys(R).map((k) => [`${k} ${M.CONFIGS[k].name}`, NAME(M.WATCH[k]), ...R[k].flips.map((f) => (f.lambda == null ? '늘 선다' : Number.isFinite(f.lambda) ? f2(f.lambda) : '늘 비킨다'))]),
};
const q2Rows = [];
for (const k of Object.keys(q2)) for (const r of q2[k]) if (r.empty) q2Rows.push([`${k}`, NAME(r.id), r.minimal.map((m) => `${m.kind}(${NAME(m.other)})${m.union ? ' *' : ''}`).join(' + '), String(r.minimal.length), r.minimal.length >= 3 ? '예' : '아니오']);
const q2Table = {
  caption: '표 4. 나머지 원소를 모두 바라는 자리에 두었을 때 범위가 빈 원소와, 함께 비는 가장 작은 관계 묶음. * 은 두 토막 이상인 관계(피함·배수)다. 셋이 함께 빌 때만 "짝마다는 남는다" 에 해당한다 [C17, C18].',
  head: ['구성', '빈 원소', '함께 비는 관계', '수', '짝마다는 남나'],
  rows: q2Rows,
};
const bayTable = {
  caption: '표 5. 기둥 선이 벽과 같은 선을 나눠 쓰는가. "칸" 은 이웃한 기둥 선 사이다. 양 끝이 모두 벽과 같은 선이면 그 칸은 방 묶음의 경계와 같다 [C22].',
  head: ['안', '기둥 선', '벽이 실린 선', '칸(폭)', '양 끝이 벽인 칸'],
  rows: bayRes.map((b) => [b.name, b.lines.map((l) => f2(l.x)).join(' · '), b.lines.filter((l) => l.walls.length).map((l) => `${f2(l.x)}(${l.walls.map(NAME).join('')})`).join(' · '), b.segs.map((s) => f2(s.span)).join(' · '), `${b.segs.filter((s) => s.bothShared).length} / ${b.segs.length}`]),
};

// ---------------- 글 ----------------
const K2w = R.K2.seq.wallFirst, K2c = R.K2.seq.colFirst;
const st = (ok, i) => R.K2.seq[ok].steps[i].D;
const uTxt = (u) => (u.length ? u.map(([a, b]) => (Math.abs(b - a) < 1e-6 ? f2(a) : `${f2(a)}~${f2(b)}`)).join(', ') : '없음');
const fl = (k, mu) => R[k].flips.find((f) => f.mu === mu).lambda;
const flS = (k, mu) => { const v = fl(k, mu); return v == null ? '늘 선다' : Number.isFinite(v) ? f2(v) : '늘 비킨다'; };

const data = {
  id: 'R-2026-12-28-wall-window-structure-ranges',
  title: '벽·창·구조의 상호참조 v0: 무엇을 먼저 정해도 나머지 범위가 나오나, 부딪치면 누가 비키나',
  date: '2026-12-28',
  dept: 'research',
  issue: 154,
  summary: [
    `관계를 "b − a ∈ S" 한 줄로 적으니(평면 A 에서 ${relCount} 줄) 벽·창·구조 어느 것을 먼저 정해도 같은 줄로 나머지 범위가 나왔다. 정한 차례에 따라 비키는 쪽만 바뀐다.`,
    '짝마다는 범위가 남는데 셋이면 비는 경우는 "피하는" 관계(창–기둥처럼 범위가 두 토막)가 낄 때만 생긴다. 한 토막 범위끼리는 짝마다 겹치면 모두 겹친다.',
    `부딪친 자리 일곱에서 (가) 는 차례가 답을 정하고, (나) 는 늘 창·벽이 비키고, (다) 는 λ 가 바뀌면 뒤집힌다. 거실 큰 창은 λ* ≈ μ, 모서리 창은 λ* ≈ 0.26μ 에서 뒤집힌다.`,
    '옮긴 거리로 매기는 무게는 "모서리를 연다" 같은 뜻을 싸게 본다(0.45 옮기면 모서리가 사라짐). 이런 뜻은 무게보다 잠금이 맞다.',
    `베이는 따로 적지 않아도 "기둥 선에 벽이 실린 선" 으로 읽혔지만, 같은 폭이 되풀이되는 것은 나오지 않았다. 추천 시험값 λ ${M.LAMBDA}·μ ${M.MU}(확정 아님).`,
  ],
  abstract: `#139 의 평면 A(남쪽 면 12 m, 방 넷)에 기둥 줄을 걸고, 벽(칸막이)·창·기둥의 자리를 남쪽 면 위 x 하나로 보아 관계를 방향 없이 한 줄씩 적었다. 모든 관계는 "b − a ∈ S" 꼴이라, 어느 쪽이 정해지든 같은 줄에서 다른 쪽의 범위가 나왔고, 벽 먼저·창 먼저·구조 먼저로 풀어도 관계를 고쳐 적을 일이 없었다. 짝마다는 범위가 남는데 셋을 함께 놓으면 자리가 없는 경우는 창–기둥처럼 "피하는" 관계, 곧 범위가 두 토막 이상인 관계가 낄 때만 생겼다. 부딪친 자리 일곱(구성 다섯)에서 비키는 방법 셋을 견주니, (가) 먼저 정한 쪽을 지키면 차례가 답을 정했고, (나) 구조를 늘 고정하면 거실 큰 창이 0.95 밀려나고 벽이 0.225 따라 움직였으며, (다) 무게를 두면 구조 무게 λ 와 "중요한 창" 의 곱 μ 의 비가 답을 뒤집었다. 옮긴 거리로 값을 매기는 무게는 모서리 창처럼 "있다/없다" 로 갈리는 뜻을 싸게 보았으므로, 그런 뜻은 잠금으로 두는 편이 맞다. 베이는 따로 적지 않아도 기둥 선과 벽이 같은 선을 나눠 쓰는 데서 읽혔지만, 되풀이(같은 폭)는 나오지 않았다. 가중치 숫자는 시험값이며 추천만 한다.`,
  questions: [
    '관계를 방향 없이 한 번만 적고, 무엇을 먼저 정하든 나머지의 범위를 계산할 수 있나.',
    '짝마다는 범위가 남는데 셋을 함께 놓으면 자리가 없는 경우는 언제 생기나.',
    '부딪쳤을 때 누가 비키나를 정하는 방법 셋, (가) 먼저 정한 쪽을 지킨다 (나) 구조는 늘 고정 (다) 옮기는 값에 가중치, 은 결과를 어떻게 바꾸나.',
    '베이는 따로 적지 않아도, 벽·창·기둥이 같은 선을 나눠 쓰는 데서 나오나.',
  ],
  method: `기준은 #139 의 평면 A 다(값은 #139 model.mjs 에서 가져옴). 남쪽 면의 구조 선(바깥벽 중심선, D-234) 위에서 칸막이 셋, 창 넷, 기둥(6 m 줄은 셋, 4 m 줄은 넷)의 자리를 x 하나로 보았다. 관계는 모두 "b − a ∈ S"(S 는 구간의 합집합)로 적고, 범위는 짝마다 맞춤(arc consistency: a ⊕ S, b ⊖ S 로 서로 깎기)으로, 자리는 가지치기 찾기(옮긴 거리 × 무게의 합이 가장 작은 안, 같은 값이면 덜 옮긴 안)로 셈했다. 구성은 다섯이다: K1 거실 창 1.4, K2 거실 큰 창 2.4(중요), K3 침실1 모서리 창(중요, 장은 동쪽으로), K4 창 줄 맞춤 1.5, K5 기둥 4 m 줄. 비키는 방법은 (가) 차례 셋(앞 단계 잠금, 이 단계는 가장 덜 옮김, 뒤 단계는 있기만 하면 됨), (나) 기둥 잠금, (다) 벽 1·창 1(중요하면 μ)·기둥 λ 의 무게다. 가중치 뒤집힘은 μ = 1, 3, 5, 10 마다 λ 를 이분해 찾았다. 계산은 의존성 없는 ESM(model.mjs), 도판은 gen.mjs·draw.mjs 가 결과에서 만들고, node --test model.test.mjs 가 보고서 수치를 지킨다. 외부 자료는 새로 찾지 않았다(저장소 보고서·결정·회의록만).`,
  sources: [
    { id: 'S1', title: '저장소: #139 입면과 평면 맞추기 v0 (research/reports/2026-12-27-plan-elevation-fit/model.mjs, 브랜치 claude/research-139-plan-elevation-fit)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-139-plan-elevation-fit/research/reports/2026-12-27-plan-elevation-fit', kind: '도면' },
    { id: 'S2', title: '저장소: #135 구조 형식 v0 (research/reports/2026-12-26-structural-systems/data.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-26-structural-systems', kind: '도면' },
    { id: 'S3', title: '저장소: docs/adr/ADR-0072-structure-line-and-mutual-ranges.md (proposed, 브랜치 claude/secretary-meeting-20261227)', url: 'https://github.com/lvnovrthts/archlang/blob/claude/secretary-meeting-20261227/docs/adr/ADR-0072-structure-line-and-mutual-ranges.md', kind: '도면' },
    { id: 'S4', title: '저장소: meetings/2026-12-27-planning.md (계획 회의록, 같은 브랜치)', url: 'https://github.com/lvnovrthts/archlang/blob/claude/secretary-meeting-20261227/meetings/2026-12-27-planning.md', kind: '도면' },
    { id: 'S5', title: '이 보고서의 계산: model.mjs(관계·범위·찾기·방법 셋), results.json(결과), model.test.mjs(수치 고정)', kind: '도면' },
    { id: 'S6', title: '작성자 어림과 기억(출처 미확인 값)', kind: '해설' },
  ],
  claims: [
    { id: 'C1', claim: '#139 의 평면 A 는 남쪽 면 12 m 에 칸막이 중심선 3.3, 7.5, 10.2 를 두고(침실1·거실·침실2·욕실), 창 가장자리와 칸막이 면 사이 여유 0.1, 침실1 서쪽 장 깊이 0.6, 침실 최소 폭 2.7 을 쓴다.', source: 'S1', locator: 'model.mjs PLANS.A, C_SIDE, WARDROBE, BED_MIN', quote: '', grade: '원문확인', verifier: 'research #154 (저장소 파일 열람)' },
    { id: 'C2', claim: '#135 표 2 는 흔한 스팬을 벽식(RC) 벽 간격 3~6 m, 라멘(RC) 6~10 m, 목조 기둥·보 4~6 m 로 적었다(그 칸의 등급은 2차자료·추정).', source: 'S2', locator: '2절 표 2 벽식·라멘·목조 행', quote: '', grade: '원문확인', verifier: 'research #154 (저장소 파일 열람)' },
    { id: 'C3', claim: '#135 는 필로티 기둥 규격이 500×500 mm 부터이고 기둥 중심선 간격이 주로 3,000 × 6,000 mm 라고 적었다(C3, C4).', source: 'S2', locator: 'claims C3, C4', quote: '', grade: '원문확인', verifier: 'research #154 (저장소 파일 열람)' },
    { id: 'C4', claim: 'ADR-0072 D-234 는 치수를 구조 선(기둥 중심선, 슬래브 끝선, 보 선, 내력벽 선)에 건다고 적었다.', source: 'S3', locator: '결정 1', quote: '', grade: '원문확인', verifier: 'research #154' },
    { id: 'C5', claim: 'ADR-0072 D-236 은 창의 자리를 "방이 허락하는 폭" 과 "입면이 허락하는 자리" 의 겹침 안에서 고른다고 적었다.', source: 'S3', locator: '결정 3', quote: '', grade: '원문확인', verifier: 'research #154' },
    { id: 'C6', claim: 'ADR-0072 D-237 은 부딪치면 먼저 정한 쪽을 지키고 나중 쪽이 비키며, 사용자가 잠글 수 있다고 적었다.', source: 'S3', locator: '결정 4', quote: '부딪치면 먼저 정한 쪽을 지키고 나중 쪽이 비킨다', grade: '원문확인', verifier: 'research #154' },
    { id: 'C7', claim: 'ADR-0072 는 구조를 얼마나 무겁게 볼지와 관계를 방향 없이 한 번만 적는 표기를 정하지 않고 #154 로 넘겼다.', source: 'S3', locator: '정하지 않은 것', quote: '', grade: '원문확인', verifier: 'research #154' },
    { id: 'C8', claim: '12-27 회의에서 책임자는 창·벽·구조가 서로 범위를 만들고 결국 범위 제한의 문제로 귀결될 수 있다고 말했다.', source: 'S4', locator: '논의와 결정 4절', quote: '결국은 범위 제한의 문제로 귀결되지 않나 싶기도 하고', grade: '원문확인', verifier: 'research #154' },
    { id: 'C9', claim: '같은 자리에서 책임자는 구조가 피해 줘야 하는 디자인적 이유가 있으니 가중치로 판단해야 할지도 모른다고 말했다.', source: 'S4', locator: '논의와 결정 4절', quote: '', grade: '원문확인', verifier: 'research #154' },
    { id: 'C10', claim: '12-27 회의 결정 목록은 D-238 을 "막음은 신호, 푸는 길을 낸다" 로 적었다.', source: 'S4', locator: '결정 목록 표 D-238', quote: '', grade: '원문확인', verifier: 'research #154' },
    { id: 'C11', claim: '수직선 위의 구간(볼록 집합)들은 짝마다 겹치면 모두가 함께 겹친다(1차원 헬리 정리).', source: 'S6', locator: '작성자 기억(수학 정리, 원문 미확인)', quote: '', grade: '추정', verifier: '' },
    { id: 'C12', claim: '창 가장자리와 기둥 면 사이 여유 0.1, 칸막이가 기둥 선에 안 실릴 때 중심 사이 0.6 이상, 모서리 기둥을 물릴 때 내밈 2.0 이하, 창 줄 리듬 1.5, 거실 최소 폭 3.6·욕실 1.5 는 작성자 어림이다.', source: 'S6', locator: 'model.mjs 값 머리', quote: '', grade: '추정', verifier: '' },
    { id: 'C13', claim: `무게 시험값(구조 λ ${M.LAMBDA}, 중요한 창 μ ${M.MU}, 벽·창 1)은 작성자가 정한 시험값이다.`, source: 'S6', locator: 'model.mjs LAMBDA, MU', quote: '', grade: '추정', verifier: '' },
    { id: 'C14', claim: `계산 결과: 평면 A·기둥 6 m 줄(K2)의 관계는 ${relCount} 줄이고 모두 "b − a ∈ S" 한 꼴이다. 벽·창·구조 어느 차례로 풀어도 같은 줄을 썼다.`, source: 'S5', locator: 'results.json relCount, relKinds', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
    { id: 'C15', claim: `계산 결과: K2 를 벽 먼저·창 먼저로 풀면 기둥1 이 6 → ${f2(K2w.x.C1)} 로 옮겨 벽2 와 같은 선에 서고, 구조 먼저로 풀면 벽1 이 ${f2(K2c.moved.find((m) => m.id === 'P1').d)}, 창2 가 ${f2(K2c.moved.find((m) => m.id === 'W2').d)} 옮긴다.`, source: 'S5', locator: 'results.json runs.K2.seq', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
    { id: 'C16', claim: `계산 결과: K2 에서 벽과 창을 정하고 나면 기둥1 의 범위는 ${uTxt(st('wallFirst', 2).C1)} 두 점(벽1·벽2 의 선)뿐이고, 기둥을 먼저 정하면 창2 의 범위는 ${uTxt(st('colFirst', 1).W2)}, 벽1 은 ${uTxt(st('colFirst', 1).P1)} 로 좁아진다.`, source: 'S5', locator: 'results.json runs.K2.seq.*.steps', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
    { id: 'C17', claim: '계산 결과: K2 에서 벽1·벽2·기둥1 을 바라는 자리에 두면 창2 의 범위는 벽1 과 벽2, 벽1 과 기둥1, 벽2 와 기둥1 의 짝마다는 남지만 셋을 함께 두면 빈다. 셋 가운데 기둥1 이 주는 범위만 두 토막이다.', source: 'S5', locator: 'results.json q2.K2', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
    { id: 'C18', claim: `계산 결과: 구성 다섯에서 나머지를 바라는 자리에 둘 때 범위가 비는 원소는 ${q2Rows.length} 이고(K2 창2, K3 창1, K4 창2), 함께 비는 가장 작은 관계 묶음에는 모두 두 토막 이상인 관계가 들어 있다.`, source: 'S5', locator: 'results.json q2', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
    { id: 'C19', claim: '계산 결과: 부딪친 자리 일곱에서 (나) 구조 고정은 늘 창·벽을 옮기고(K3 은 범위가 비어 갈래), (가) 는 벽 먼저·창 먼저일 때 기둥을, 구조 먼저일 때 창·벽을 옮긴다(표 2).', source: 'S5', locator: 'results.json runs.*.seq, fixed', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
    { id: 'C20', claim: `계산 결과: 기둥이 서기 시작하는 λ* 는 μ = 5 에서 K1 ${flS('K1', 5)}, K2 ${flS('K2', 5)}, K3 ${flS('K3', 5)}, K4 ${flS('K4', 5)}, K5 ${flS('K5', 5)} 이고, K2 는 μ 에 거의 비례(μ = 10 에서 ${flS('K2', 10)}), K3 은 μ 의 약 0.26 배다(μ = 10 에서 ${flS('K3', 10)}).`, source: 'S5', locator: 'results.json runs.*.flips', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
    { id: 'C21', claim: `계산 결과: λ ${M.LAMBDA}, μ ${M.MU} 에서 K2 는 ${mv(R.K2.wt.moved)} 로 풀리고, K3 은 모서리 뜻을 내려놓고 ${mv(R.K3.wt.moved)} 로 풀린다.`, source: 'S5', locator: 'results.json runs.K2.wt, K3.wt', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
    { id: 'C22', claim: `계산 결과: 벽이 실린 기둥 선은 K2 구조 고정 안에서 ${bayRes[0].sharedCount}, K2 벽 먼저 안에서 ${bayRes[1].sharedCount}, K5 벽 먼저 안에서 ${bayRes[2].sharedCount} 이고, 칸 폭은 각각 ${bayRes.map((b) => b.segs.map((s) => f2(s.span)).join('·')).join(' / ')} 이다.`, source: 'S5', locator: 'results.json bays', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
    { id: 'C23', claim: `계산 결과: K2 에서 기둥과 벽을 모두 잠그면 거실 큰 창의 범위가 비고, 갈래는 넷이다: ${br2.map((b) => b.label).join(' / ')}.`, source: 'S5', locator: 'results.json branchesK2', quote: '', grade: '원문확인', verifier: '이 보고서 계산(model.mjs, results.json)' },
  ],
  figures: [
    { ...F1, caption: `관계 다섯을 한 줄씩 적고 양쪽으로 읽었다. 줄마다 왼쪽 원소를 회색 막대 자리에 정하면 오른쪽 원소가 놓일 수 있는 범위가 옅은 띠(한 점이면 파란 막대)로 나온다. 같은 관계의 두 줄은 같은 S 를 a ⊕ S, b ⊖ S 로 읽은 것이다. 가로축은 남쪽 면 위 x(m). 벽–창·방 폭은 한 토막, 벽–기둥은 세 토막(같은 선이거나 0.6 떨어짐), 창–기둥은 두 토막(피함), 창 줄 맞춤은 1.5 걸음의 여러 토막이다. 값은 K2(창 줄 맞춤만 K4) [C1, C12, C14].` },
    { ...F2, caption: `벽 먼저(K2). 줄마다 원소 하나의 남은 범위다: 옅은 띠는 아직 정하지 않은 것의 범위, 파란 띠·막대는 정한 값, 가는 눈금은 사람이 바란 자리. (a) 벽 셋을 3.3·7.5·10.2 에 정하자 창2 는 ${uTxt(st('wallFirst', 1).W2)} 로, 기둥1 은 다섯 조각으로 좁아진다. (b) 창을 바란 자리에 정하자 기둥1 에는 ${uTxt(st('wallFirst', 2).C1)}, 곧 벽1·벽2 의 선만 남는다. (c) 기둥이 나중이라 비켜서 7.5 로 간다 [C15, C16].` },
    { ...F3, caption: `창 먼저(K2). (a) 창 넷을 먼저 정하면 벽1 은 ${uTxt(st('winFirst', 1).P1)}, 벽2 는 ${uTxt(st('winFirst', 1).P2)} 안에서 움직일 수 있다. (b) 벽을 바란 자리에 정하면 기둥1 에는 벽 먼저와 같이 두 점만 남는다. (c) 기둥이 7.5 로 비킨다. 차례가 달라도 같은 관계 ${relCount} 줄을 썼다 [C14, C15].` },
    { ...F4, caption: `구조 먼저(K2). (a) 기둥을 0·6·12 에 정하자 창2 는 ${uTxt(st('colFirst', 1).W2)} 로, 벽1 은 ${uTxt(st('colFirst', 1).P1)} 로 좁아진다: 거실 큰 창이 기둥 서쪽으로 밀리며 벽1 을 밀어낸다. (b) 벽이 나중이라 벽1 이 ${f2(K2c.moved.find((m) => m.id === 'P1').d)} 비킨다. (c) 창2 가 ${f2(K2c.moved.find((m) => m.id === 'W2').d)} 비킨다 [C15, C16].` },
    { ...F5, caption: '짝마다는 남는데 함께 두면 비는 경우. 줄마다 창2 가 놓일 수 있는 x(m)다. (a) K2: 벽1 이 주는 범위(동쪽으로 열림), 벽2 가 주는 범위(서쪽으로 열림), 기둥1 이 주는 범위(기둥 양쪽 두 토막). 짝마다의 겹침은 모두 남지만 셋을 함께 두면 없다. 기둥이 주는 범위가 두 토막이기 때문이다. (b) K4: 창 줄 맞춤이 창1 과 창3 에서 각각 1.5 걸음의 토막들을 주는데, 두 무리의 토막이 서로 0.45 이상 떨어져 겹치지 않는다 [C11, C17, C18].' },
    { ...F6, caption: `확인 방법의 그림: 거실 큰 창(2.4, 중요)과 가운데 기둥(K2)을 같은 축척으로 나란히 놓았다. 위는 평면, 아래는 남쪽 입면 한 층. 파란 것은 옮긴 것, 아주 옅은 것은 바란 자리다. (a) 창이 비킨 안((나), (가) 구조 먼저): 창이 기둥 서쪽으로 0.95 밀리고 벽1 이 0.225 따라간다. 거실 가운데에 기둥이 남는다. (b) 기둥이 비킨 안((가) 벽 먼저·창 먼저): 기둥이 벽2 의 선으로 1.5 옮겨 창이 가운데에 남고 기둥은 칸막이 속에 든다. 칸은 7.5·4.5 가 된다. (c) 무게 안: 기둥이 0.95 옮기고 벽2·벽3 이 0.05 씩 따라간다 [C15, C21].` },
    { ...F7, caption: `모서리를 여는 창(K3, 침실1, 폭 1.5, 중요). (a) 기둥이 비킨 안: 모서리 기둥이 1.75 안으로 들어가 판이 내민다(한계 2.0 어림 안). 기둥1 의 0.45 는 거실 창 때문이다(K1 과 같은 자리). (b) 창이 비킨 안: 창이 기둥 옆으로 0.45 옮기자 모서리가 사라진다. 옮긴 거리는 (b) 가 작지만 디자인의 뜻은 (b) 에서 없어진다 [C12, C20, C21].` },
    { ...F8, caption: '나머지 부딪친 자리 넷을 같은 축척으로 짝지었다. (a)(b) K1 거실 창 1.4: 창이 0.45 서쪽으로 가거나 기둥이 0.45 동쪽으로 간다. 거리가 같아 무게 1 에서 뒤집힌다. (c)(d) K4 창 줄 맞춤 1.5: 구조 고정이면 창2·창3 이 옮기고, 벽 먼저면 창1·창3 이 리듬에 맞춘 뒤 기둥이 비킨다. (e)(f) K5 기둥 4 m 줄: 기둥 8 이 벽2(7.5)와 0.5 떨어져 틈이 어중간하다. 벽2 가 0.1 서쪽으로 가고 창3 이 0.1 동쪽으로 가거나, 기둥이 벽2 의 선으로 0.5 옮긴다 [C19].' },
    { ...F9, caption: `가중치를 바꿀 때 뒤집히는 자리. 가로축은 구조 무게 λ, 세로축은 중요한 창의 곱 μ. 선마다 그 구성에서 지켜보는 기둥이 서기 시작하는 λ* 다: 선 왼쪽에서는 기둥이 비키고 오른쪽에서는 창·벽이 비킨다. 파란 선 둘이 중요한 창이 있는 구성이다: K2 는 λ* ≈ μ, K3 은 λ* ≈ 0.26μ. K1·K5 는 λ* ≈ 1, K4 는 ≈ 0.34 로 μ 와 상관없다(중요한 창이 없다). 회색 점은 시험값 λ ${M.LAMBDA}, μ ${M.MU} [C13, C20].` },
    { ...F10, caption: '베이는 같은 선을 나눠 쓰는 데서 나오나. 기둥 중심선(일점쇄선) 가운데 벽이 실린 선을 파란 선으로, 이웃 기둥 선 사이의 폭을 치수로 그렸다. (a) K2 구조 고정: 선 0·6·12 가운데 6 에는 벽이 없다. 칸은 기둥이 정한 6·6 이다. (b) K2 벽 먼저: 기둥이 벽2 로 옮겨 세 선 모두 벽과 함께다. 칸 7.5·4.5 가 방 묶음(침실1+거실, 침실2+욕실)과 같아진다. (c) K5 벽 먼저: 기둥 넷 가운데 셋이 벽과 함께이고 칸은 4·3.5·4.5 다. 경계는 나오지만 같은 폭의 되풀이는 나오지 않는다 [C22].' },
    { ...F11, caption: '범위가 빈 자리에서 갈라져 나온 안(D-238). 기둥과 벽을 모두 잠근 채 거실 큰 창 2.4 를 놓으려 하면 범위가 빈다. 막는 대신 갈래 넷을 같은 축척으로 냈다: (a) 창을 기둥 서쪽 조각에 맞게 2.15 로 줄인다. (b) 창을 기둥 양쪽 둘로 나눈다(2.175 + 0.975, 합 3.15). (c) 벽 잠금을 풀어 벽1 을 0.225 옮긴다(창은 0.95 밀림). (d) 기둥 잠금을 풀어 기둥이 0.9 옮긴다. 파란 창은 꼴이 바뀐 창이다 [C10, C23].' },
  ],
  sections: [
    {
      title: '1. 관계를 한 줄로 적으면 어느 쪽에서든 범위가 나온다',
      body: [
        `책임자는 창이 정해져 벽의 범위가 생기기도 하고 벽이 정해져 창의 범위가 생기기도 하며, 결국 범위 제한의 문제라고 보았다 [C8]. ADR-0072 는 관계를 방향 없이 한 번만 적는 표기를 이 카드로 넘겼다 [C7]. 이 카드의 답은 "예" 다. 관계를 모두 **차이 관계**, 곧 "b − a ∈ S"(S 는 구간들의 합집합) 한 꼴로 적으면 된다 [C14].`,
        '한 줄이 두 방향으로 읽히는 까닭은 셈이 대칭이기 때문이다. a 가 정해지면 b 는 a ⊕ S(a 에 S 를 더한 범위), b 가 정해지면 a 는 b ⊖ S(b 에서 S 를 뺀 범위)에 있다. 예를 들어 "기둥 − 창 ∈ (−∞, −1.55] ∪ [1.55, ∞)" 한 줄은, 창2 를 5.4 에 두면 기둥1 이 3.85 이하나 6.95 이상이어야 한다고 읽히고, 기둥1 을 6 에 두면 창2 가 4.45 이하나 7.55 이상이어야 한다고 읽힌다 [F1].',
        { figure: 'F1' },
        { table: relTable },
        '평면은 #139 의 평면 A 그대로다. 남쪽 면 12 m 에 침실1·거실·침실2·욕실이 서고, 칸막이 중심선은 3.3·7.5·10.2 다 [C1]. 여기에 기둥 줄을 건다. 기둥 간격은 #135 값 표의 라멘 6~10 m 와 필로티 사례의 6 m 를 따라 0·6·12 로 두었고, 기둥은 0.5 각이다 [C2, C3]. 치수는 모두 구조 선, 곧 바깥벽 중심선 위의 x 다 [C4].',
        `우리 말로 바꾸면, 방향이 없는 관계 하나는 "두 원소 사이 거리의 허용 집합" 이다. 누가 먼저냐는 관계에 적지 않고, 정한 차례(기록)에만 남는다. 이렇게 하면 D-237 의 "먼저 정한 쪽" 은 관계가 아니라 기록의 순서에서 읽힌다 [C6].`,
        { h3: '세 차례로 같은 평면을 풀었다' },
        `거실에 큰 창(2.4, 사람이 "중요" 라고 한 창)을 둔 구성 K2 를 벽 먼저·창 먼저·구조 먼저로 풀었다. 단계마다 앞 단계는 잠그고, 이 단계의 원소는 바란 자리에서 가장 덜 옮기며, 뒤 단계 원소는 어딘가에 놓일 수만 있으면 된다고 보았다 [C6].`,
        `벽 먼저에서는 벽 셋을 정하자 창2 의 범위가 ${uTxt(st('wallFirst', 1).W2)} 로 좁아졌고, 창까지 정하자 기둥1 에는 ${uTxt(st('wallFirst', 2).C1)} 두 점만 남았다 [C16]. 그 두 점은 벽1·벽2 의 선이다. 기둥이 마지막이라 7.5 로 비켰다 [F2, C15].`,
        { figure: 'F2' },
        `창 먼저에서는 창 넷을 정하자 벽1 이 ${uTxt(st('winFirst', 1).P1)}, 벽2 가 ${uTxt(st('winFirst', 1).P2)} 안에서 움직일 수 있었다. 벽을 바란 자리에 정한 뒤에는 벽 먼저와 같은 자리에 닿았다 [F3].`,
        { figure: 'F3' },
        `구조 먼저에서는 기둥 0·6·12 를 정하자 창2 가 ${uTxt(st('colFirst', 1).W2)}, 벽1 이 ${uTxt(st('colFirst', 1).P1)} 로 좁아졌다 [C16]. 거실 큰 창이 기둥 서쪽으로 밀리면서 벽1 을 밀어낸 것이다. 벽1 이 ${f2(K2c.moved.find((m) => m.id === 'P1').d)}, 창2 가 ${f2(K2c.moved.find((m) => m.id === 'W2').d)} 비켰다 [F4, C15].`,
        { figure: 'F4' },
        '세 차례 모두 같은 관계 목록을 썼고, 고쳐 적은 줄은 없었다. 바뀐 것은 누가 비키느냐뿐이다 [C14, C15]. 그래서 우리에게는 관계를 방향 없이 적고, 차례는 기록이 맡게 하면 된다는 뜻이다.',
      ],
    },
    {
      title: '2. 짝마다는 남는데 셋이면 비는 때',
      body: [
        '짝마다 범위가 남는데 셋을 함께 두면 자리가 없는 경우는 **피하는 관계**, 곧 허용 범위가 두 토막 이상으로 갈라지는 관계가 끼어 있을 때만 생겼다 [C17, C18]. 수직선 위의 한 토막 구간들은 짝마다 겹치면 모두가 함께 겹친다는 성질이 있으므로(1차원 헬리 정리) [C11], 한 토막 관계만으로는 이런 일이 생길 수 없다.',
        `K2 에서 벽1·벽2·기둥1 을 바란 자리에 두면, 창2 가 놓일 수 있는 범위는 벽1 에서 [4.675, ∞), 벽2 에서 (−∞, 6.125], 기둥1 에서 4.45 이하 또는 7.55 이상이다. 벽1 과 벽2 의 겹침, 벽1 과 기둥1 의 겹침, 벽2 와 기둥1 의 겹침은 모두 남지만 셋의 겹침은 없다 [F5, C17]. 기둥이 주는 범위가 두 토막이라 두 벽이 각기 다른 토막을 살려 두기 때문이다.`,
        { figure: 'F5' },
        { table: q2Table },
        `구성 다섯 가운데 범위가 비는 원소는 ${q2Rows.length} 이다. K2 창2 는 셋이 함께 빌 때의 예이고, K3 창1(모서리 뜻 + 모서리 기둥)과 K4 창2(창 줄 맞춤 둘)는 둘만으로 빈다. 셋 모두 비는 묶음에 두 토막 이상인 관계가 들어 있다 [C18]. K4 의 경우는 창 줄 맞춤이라는 배수 관계 둘의 토막들이 서로 0.45 이상 떨어져 겹치지 않는 것이다 [F5].`,
        '우리 분류에서는, 관계를 "모으는 것"(한 토막: 벽–창, 방 폭, 기둥 간격)과 "피하는 것"(여러 토막: 창–기둥, 벽–기둥, 창 줄 맞춤)으로 나누면 미리 알 수 있다. 모으는 관계끼리는 짝마다 검사로 충분하고, 피하는 관계가 셋 이상 묶이는 자리만 함께 검사하면 된다. 짝마다 깎기(arc consistency)는 이번 구성에서는 빈 자리를 모두 알아보았지만, 피하는 관계가 고리를 이루면 놓칠 수 있다. 그래서 범위를 그릴 때는 짝마다 깎기로, 확정할 때는 찾기로 확인했다.',
      ],
    },
    {
      title: '3. 누가 비키나: 방법 셋',
      body: [
        `부딪친 자리 일곱(구성 다섯)에서 방법 셋을 견주었다. 결과는 표 2 와 같다 [C19]. 요약하면 (가) 먼저 정한 쪽을 지키면 차례가 답을 정하고, (나) 구조를 늘 고정하면 늘 창·벽이 비키며, (다) 무게를 두면 λ 와 μ 의 비가 답을 정한다.`,
        { table: siteTable },
        '(가) 는 같은 자리라도 차례에 따라 정반대가 된다. K2 는 벽 먼저·창 먼저일 때 기둥이 1.5 옮겼고, 구조 먼저일 때 창이 0.95, 벽이 0.225 옮겼다 [C15]. D-237 은 이것을 받아들인다는 결정이므로, 사용자는 차례만 바꿔 두 안을 다 볼 수 있다 [C6].',
        '(나) 는 단순하지만 디자인을 죽일 때가 있다. 구조가 비켜야 디자인이 사는 경우 둘을 일부러 넣었다. 첫째, 큰 방 가운데 서는 기둥(K2)이다 [F6]. 창이 비킨 안(a)에서는 거실 큰 창이 기둥 서쪽으로 밀리고 거실 남쪽 면 가운데에 기둥이 남는다. 기둥이 비킨 안(b)에서는 기둥이 칸막이 속으로 들어가 창이 가운데에 서고, 칸은 7.5·4.5 가 된다.',
        { figure: 'F6' },
        '둘째, 모서리를 여는 창(K3)이다 [F7]. 구조 고정이면 모서리 창의 범위가 비어 (나) 는 답을 내지 못하고 "모서리 뜻을 내려놓는다" 는 갈래만 남는다 [C19]. 기둥이 비킨 안(a)은 모서리 기둥을 1.75 들여 판을 내밀고, 창이 비킨 안(b)은 창을 0.45 옮겨 모서리를 잃는다.',
        { figure: 'F7' },
        '나머지 넷은 작은 어긋남이다 [F8]. K1 은 거실 창 1.4 가 기둥에 0.45 걸린 것으로, 창이 옮기든 기둥이 옮기든 0.45 라 무게 1 에서 뒤집힌다. K4 는 창 줄 맞춤 때문에 창 둘이 0.45 와 0.55 옮긴다. K5 는 4 m 기둥 줄에서 기둥 8 이 벽2 와 0.5 떨어져 틈이 어중간한 것으로, 벽과 창이 0.1 씩 옮기거나 기둥이 벽2 의 선으로 0.5 옮긴다.',
        { figure: 'F8' },
        { h3: '가중치를 바꿀 때 뒤집히는 자리' },
        `(다) 에서 옮긴 거리에 곱하는 무게를 벽 1, 창 1(사람이 "중요" 라고 하면 μ), 기둥 λ 로 두고, μ 마다 기둥이 서기 시작하는 λ* 를 찾았다 [C20]. 중요한 창이 없는 K1·K4·K5 에서 λ* 는 ${flS('K1', 5)}·${flS('K4', 5)}·${flS('K5', 5)} 로 μ 와 상관없다. 중요한 창이 있는 K2 는 λ* 가 μ 와 거의 같고(μ 5 에서 ${flS('K2', 5)}), K3 은 μ 의 약 0.26 배다(μ 5 에서 ${flS('K3', 5)}) [F9].`,
        { figure: 'F9' },
        { table: flipTable },
        `K3 이 낮은 까닭은 무게가 옮긴 거리로 값을 매기기 때문이다. 모서리 창은 0.45 만 옮겨도 모서리가 사라지지만, 기둥은 1.75 를 옮겨야 한다. 그래서 λ ${M.LAMBDA}, μ ${M.MU} 의 시험값에서는 K2 는 기둥이 비키지만(${mv(R.K2.wt.moved)}) K3 은 모서리를 내려놓는다 [C21]. F7 을 보면 이 고름은 디자인으로는 틀렸다고 우리는 본다.`,
        `책임자의 말대로 무게는 "구조가 피해 줘야 하는 디자인적 이유" 를 담아야 한다 [C9]. 이번 시험에서 그 이유는 두 꼴로 갈렸다. 하나는 거리에 비례하는 이유(큰 창이 방 가운데에서 얼마나 밀리나)로, 무게 μ 가 잘 담는다. 다른 하나는 있다/없다로 갈리는 이유(모서리가 열려 있나)로, 거리 무게가 담지 못하고 잠금(D-237)이 맞다. 우리 말로 바꾸면, 뜻이 관계로 적힐 수 있으면 잠그고, 정도로 적히면 무게를 둔다.`,
        { h3: '범위가 빈 자리에서 갈라진 안' },
        `범위가 비면 "불가" 라 하지 않고 갈래를 낸다(D-238) [C10]. K2 에서 기둥과 벽을 모두 잠그면 거실 큰 창의 범위가 빈다. 이때 낼 수 있는 갈래는 넷이었다: 창을 줄이기, 창을 둘로 나누기, 벽 잠금 풀기, 기둥 잠금 풀기 [F11, C23]. 앞의 둘은 창의 꼴을 바꾸고 뒤의 둘은 차례를 바꾼다. K3 의 구조 고정에서는 "모서리 뜻을 내려놓는다" 하나가 나왔다.`,
        { figure: 'F11' },
      ],
    },
    {
      title: '4. 베이는 같은 선을 나눠 쓰는 데서 나오나',
      body: [
        '베이의 경계는 따로 적지 않아도 나왔다. 그러나 베이의 되풀이는 나오지 않았다 [C22]. 여기서 **벽이 실린 기둥 선**은 기둥 중심선과 벽 중심선이 같은 선인 것이다(벽–기둥 관계의 {0} 토막).',
        `K2 에서 벽과 창을 먼저 정하면 기둥1 이 설 수 있는 자리는 벽1·벽2 의 선 두 점뿐이었다 [C16]. 기둥이 비키는 방법에서는 기둥이 벽의 선으로 가고, 그 결과 기둥 선 세 개가 모두 벽과 함께인 안(칸 7.5·4.5)이 나왔다 [F10]. 이 칸은 방 묶음(침실1+거실, 침실2+욕실)의 경계와 같다. 반대로 구조를 고정한 안에서는 기둥 선 6 에 벽이 없고, 칸 6·6 은 기둥이 정한 것이다.`,
        { figure: 'F10' },
        { table: bayTable },
        '우리 분류에서는 베이를 "놓기" 의 원자로 둘 필요가 없고, 벽이 실린 기둥 선 사이를 **읽어내기**로 얻을 수 있다. 다만 K5 의 칸 4·3.5·4.5 처럼 폭이 제각각이 되므로, "같은 폭이 되풀이된다" 는 뜻은 따로 적어야 한다. 그것은 기둥 셋을 묶는 관계(가운데 기둥이 두 이웃의 가운데)이거나, 창 줄 맞춤처럼 공유하는 간격 값 하나에 기둥들을 거는 관계다. 이번 표기(두 원소 사이 관계)로는 앞의 것을 바로 적을 수 없다.',
      ],
    },
    {
      title: '5. 우리 형식 언어에 주는 것',
      body: [
        '관계 기록의 꼴은 "<원소 b> − <원소 a> ∈ <S>" 한 가지로 충분했다. S 를 한 토막(모음)과 여러 토막(피함·배수)으로 나눠 두면, 함께 검사해야 할 자리를 미리 안다 [C14, C18]. 이것은 D-236 의 "방이 허락하는 폭 ∩ 입면이 허락하는 자리" 를 원소 쌍마다로 넓힌 것이다 [C5].',
        `누가 비키나는 세 겹으로 정하는 안을 추천한다. 첫째, 사람이 잠근 것과 있다/없다로 갈리는 뜻은 잠금이다. 둘째, 그 밖에서는 먼저 정한 쪽을 지킨다(D-237). 셋째, 차례가 없거나 같은 단계 안에서 부딪치면 무게로 정하고, 시험값은 구조 λ ${M.LAMBDA}, 중요한 창 μ ${M.MU}, 나머지 1 이다. 이 값에서 K2 의 기둥은 비키고 K1·K5 의 기둥은 선다 [C20, C21]. 숫자는 확정하지 않는다. 결정 요청 #154-가 에 올린다.`,
        '구조 선에 치수를 건다는 D-234 는 이번 계산과 잘 맞았다. 기둥이 비킬 때 다른 원소의 치수가 따라 바뀌지 않고, 관계만 다시 깎였다 [C4].',
      ],
    },
  ],
  conclusion: [
    `관계를 "b − a ∈ S" 한 줄로 적으면 무엇을 먼저 정해도 같은 줄에서 나머지 범위가 나왔다. 그래서 우리에게는 관계에 방향을 적지 않고, 차례는 기록이 맡게 하면 된다(D-237 과 맞음).`,
    '짝마다 남는데 셋이면 비는 일은 범위가 두 토막 이상인 "피하는" 관계가 낄 때만 생겼다. 그래서 편집기는 피하는 관계가 묶인 자리만 함께 검사하고, 비면 갈래(줄이기, 나누기, 잠금 풀기)를 내면 된다.',
    `옮긴 거리 무게는 정도의 뜻(큰 창이 얼마나 밀리나)은 담지만 있다/없다의 뜻(모서리)은 담지 못했다. 그래서 구조의 무게는 잠금 + 차례 + 무게(시험값 λ ${M.LAMBDA}, μ ${M.MU}) 세 겹으로 다루고, 숫자는 그림을 더 보고 고른다. 남은 일은 여러 층(기둥이 위아래로 끌고 가는 것)과 베이 되풀이를 적는 관계다.`,
  ],
  limitations: [
    '남쪽 면 위 x 하나만 보았다(1차원). 기둥을 안쪽으로 물리는 것(y 방향), 보·슬래브 끝선, 위아래 층의 기둥은 보지 않았다. 그래서 λ 는 "평면 밖에서 딸려 움직이는 것" 을 숫자 하나로 뭉뚱그린 것이다.',
    '여유 값(창–기둥 0.1, 벽–기둥 0.6, 내밈 2.0, 리듬 1.5, 거실·욕실 최소 폭)은 어림(추정)이다. 기둥 간격 3~10 m 는 #135 표의 양 끝을 쓴 것이고 구조 해석은 하지 않았다.',
    '평면 A 의 침실2 는 중심선 2.7 이라 #122 의 안목 2.7 을 걸면 처음부터 0.15 모자란다. 이 카드는 그 다툼을 빼려고 방 폭을 중심선으로 걸었다(판단).',
    '찾기는 범위의 끝·바라는 값·가운데만 후보로 보고, 무게 없는 원소는 범위를 반씩 갈라 찾았다. 차이 관계에서 이 후보로 가장 싼 안이 나온다고 보았지만 증명하지 않았다. 뒤집힘 λ* 는 0.01 안의 이분 찾기 값이다.',
    '창의 꼴 바꾸기(줄이기, 나누기)는 갈래로만 냈고 무게 비교에는 넣지 않았다. 채광은 창 폭을 #139 최소보다 넉넉히 두어 다시 보지 않았다.',
    '1차원 헬리 정리는 작성자의 기억으로 적었다(추정). 계산 결과(표 4)는 그 성질과 맞았다.',
  ],
  next: [
    '여러 층에서 구조 무게: 위아래 기둥이 함께 움직일 때 λ 를 "딸려 움직이는 수" 로 셈하고, 층마다 다른 평면이 기둥을 어디로 끄는지 본다.',
    '뜻의 기록: 모서리 창·큰 방 가운데 비움 같은 "있다/없다" 뜻을 관계로 적고 잠금으로 다루는 꼴, 그리고 베이 되풀이(공유 간격 값)를 같은 표기로 적어 본다.',
  ],
};

writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json 작성: 도판', data.figures.length, '주장', data.claims.length);
