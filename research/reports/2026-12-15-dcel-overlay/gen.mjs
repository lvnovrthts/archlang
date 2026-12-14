#!/usr/bin/env node
// #49 보고서 생성: overlay.mjs 계산 → results.json + data.json 의 도판·계산표. 본문 글은 article.json.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { runAll } from './overlay.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [join(DIR, 'overlay.mjs')]); // results.json
const R = Object.fromEntries(runAll().map((s) => [s.key, s]));
const r2 = (x) => Math.round(x * 100) / 100;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1])), left = (u) => [-u[1], u[0]];
const rect = (A, B, h) => { const u = unit(sub(B, A)), n = mul(left(u), h); return [add(A, n), add(B, n), sub(B, n), sub(A, n)]; };
const fmt = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(r2(x)));
const run = (k, mode) => R[k].runs.find((r) => r.mode === mode);

// ---------- 그리기 ----------
function walls(model, { ox = 0, oy = 0, up = null } = {}) {
  const V = model.vertices, out = [], T = (p) => [r2(p[0] + ox), r2(p[1] + oy)];
  for (const e of model.edges) {
    for (let i = 0; i + 1 < e.path.length; i++) {
      const A = V[e.path[i]], B = V[e.path[i + 1]];
      if (e.kind === 'virtual') { out.push({ kind: 'polyline', points: [T(A), T(B)], role: e.id === up ? 'accent' : 'note' }); continue; }
      const L = Math.hypot(...sub(B, A)), u = unit(sub(B, A)), at = (s) => add(A, mul(u, s));
      const ops = i === 0 ? (model.openings ?? []).filter((o) => o.host === e.id).map((o) => [o.s, o.s + o.width]) : [];
      let t = 0;
      for (const [s0, s1] of ops) { out.push({ kind: 'polygon', points: rect(at(t), at(s0), 0.1).map(T), role: 'cut' }); out.push({ kind: 'polyline', points: [T(at(s0)), T(at(s1))], role: 'opening' }); t = s1; }
      out.push({ kind: 'polygon', points: rect(at(t), at(L), 0.1).map(T), role: 'cut' });
    }
  }
  return out;
}
const ZONE = new Set(['겹친 부분', '위 공간(덮기)']);
function facesOf(r, { ox = 0, oy = 0, labels = true, dy = -0.6, size } = {}) {
  const out = [];
  const kidOf = (sp) => r.kids?.find((k) => k.id === sp);
  // 바깥 face 를 먼저(넓은 것부터) 그려 구멍 안 face 가 위에 오게 한다
  for (const f of [...r.local.faces].sort((a, b) => b.area - a.area)) {
    const k = kidOf(f.space), s = r.model.spaces.find((x) => x.id === f.space);
    out.push({ kind: 'polygon', points: f.outer.map((p) => [r2(p[0] + ox), r2(p[1] + oy)]), role: k && ZONE.has(k.kind) ? 'zone' : 'space' });
    if (s) {
      out.push({ kind: 'dot', at: [r2(s.at[0] + ox), r2(s.at[1] + oy)] });
      if (labels) out.push({ kind: 'text', at: [r2(s.at[0] + ox), r2(s.at[1] + oy + dy)], text: `${f.space}${size ? ` ${fmt(f.area)}㎡` : ''}`, size: 's' });
    }
  }
  return out;
}
const ghostP = (P, ox, oy) => ({ kind: 'polygon', points: P.map((p) => [r2(p[0] + ox), r2(p[1] + oy)]), role: 'ghost' });
const xdots = (r, ox, oy) => r.cross.map((x) => ({ kind: 'dot', at: [r2(x.p[0] + ox), r2(x.p[1] + oy)], text: x.name }));
const panel = (title, w, h, shapes) => ({ title, width: w, height: h, shapes });

// ---------- 그림 1: R1 단계 ----------
const r1 = R.R1, OX = 0.8, OY = 0.8, PW = 14.6, PH = 10.6;
const r1c = run('R1', '교차'), r1d = run('R1', '덮기');
const midLabels = [[3.5, 1.4, 'S1·밖'], [8.4, 4.4, 'S1·안'], [11.6, 7.8, '외부·안']].map(([x, y, t]) => ({ kind: 'text', at: [x + OX, y + OY], text: t, size: 's' }));
const F1 = {
  id: 'F1', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 1. 사각 실 S1(10 × 6m) 모서리에 6 × 5.5m 공간 S2 를 올린다(장면 R1, overlay.mjs). (a) 처음: 흐린 사각이 올릴 S2 의 윤곽. (b) 겹치기 단계: S2 윤곽이 벽 W2·W3 과 만나는 교점 X1·X2 에서 벽을 나누고(변 나누기 2번), 윤곽을 X1 에서 출발해 넣는다(안테나 4, 잇기 2). face 가 셋으로 갈리고, 각 face 에 (아래 공간, 위 안/밖) 라벨이 붙는다. 여기까지 교차·덮기가 같다. (c) 교차: 세 face 가 그대로 세 자식이 된다. 겹친 부분 S4(파란 영역)는 부모 둘, 남은 아래 S3 과 남은 위 S5 는 부모 하나. (d) 덮기: 위 안에 든 벽 조각(W2 위쪽, W3 오른쪽)을 지워 (S1, 안)과 (외부, 안)을 합친다. 자식 둘: 남은 아래 S3, 위 공간 S4(파란 영역, S2 윤곽 그대로). 네 상태 모두 국소 편집 결과가 원본에서 전체를 다시 계산한 결과와 같다(표 2). 점은 기준점. 근거 C1, C9, C15.`,
  panels: [
    panel('처음 + 올릴 윤곽', PW, PH, [...facesOf({ local: { faces: r1.start.faces }, model: r1.start.model }, { ox: OX, oy: OY }), ...walls(r1.start.model, { ox: OX, oy: OY }), ghostP(r1.up.poly, OX, OY)]),
    panel('교점·윤곽 넣기·라벨', PW, PH, [...r1c.local.faces.map((f) => ({ kind: 'polygon', points: f.outer.map((p) => [r2(p[0] + OX), r2(p[1] + OY)]), role: 'space' })), ...walls(r1c.model, { ox: OX, oy: OY, up: 'B2' }), ...xdots(r1c, OX, OY), ...midLabels]),
    panel('교차: 2 → 3', PW, PH, [...facesOf(r1c, { ox: OX, oy: OY }), ...walls(r1c.model, { ox: OX, oy: OY, up: 'B2' })]),
    panel('덮기: 2 → 2', PW, PH, [...facesOf(r1d, { ox: OX, oy: OY }), ...walls(r1d.model, { ox: OX, oy: OY, up: 'B2' }), ...[[10, 3.5, 10, 6], [10, 6, 7, 6]].map(([a, b, c, d]) => ({ kind: 'polygon', points: rect([a + OX, b + OY], [c + OX, d + OY], 0.1).map((p) => p.map(r2)), role: 'ghost' }))]),
  ],
};

// ---------- 그림 2: R2 두 실 ----------
const r2s = R.R2, r2c = run('R2', '교차'), r2d = run('R2', '덮기');
const P2W = 11.6, P2H = 10.6;
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 2. 가상 경계 VB1 로 나뉜 두 실(거실 S1, 주방 S2)에 4 × 6m 식당 S3 을 걸쳐 올린다(장면 R2). (a) 처음과 올릴 윤곽. (b) 교차: 겹친 부분이 아래 실마다 하나씩 생겨(S6, S7) 자식이 다섯이다. 아래 경계 VB1 은 위 공간 안에서도 남아 S6·S7 을 가른다. (c) 덮기: 위 안의 VB1 조각과 벽 W3 가운데 조각을 지워 세 face 를 S6 하나로 합친다. W3 은 가운데가 빠져 두 구간이 되고, 뒤 구간은 요소 W3~2 로 이름이 갈린다. S6 의 부모는 셋(S3 주, S1·S2 영역). 근거 C2, C15, C16.`,
  panels: [
    panel('처음 + 올릴 윤곽', P2W, P2H, [...facesOf({ local: { faces: r2s.start.faces }, model: r2s.start.model }, { ox: OX, oy: OY }), ...walls(r2s.start.model, { ox: OX, oy: OY }), ghostP(r2s.up.poly, OX, OY)]),
    panel('교차: 3 → 5', P2W, P2H, [...facesOf(r2c, { ox: OX, oy: OY }), ...walls(r2c.model, { ox: OX, oy: OY, up: 'B3' })]),
    panel('덮기: 3 → 3', P2W, P2H, [...facesOf(r2d, { ox: OX, oy: OY }), ...walls(r2d.model, { ox: OX, oy: OY, up: 'B3' })]),
  ],
};

// ---------- 그림 3: T2 ----------
const t2 = R.T2, t2c = run('T2', '교차'), t2d = run('T2', '덮기');
const TX = 16, TY = -11.5, TW = 32, TH = 14;
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 3. 곡선 T2 실(r 19~23m 원호 띠 80°, #40)을 4 × 7m 공간 S2 가 가로지른다(장면 T2). 원호는 2° 마다 꺾은 폴리라인으로 근사했다. (a) 처음: 실 S1 의 기준점은 무게중심이 안쪽 벽에 붙어(여유 0.39m) ADR-0031 규칙의 medial axis 점 (${t2.start.model.spaces[0].at.join(', ')})이다. (b) 교차: 교점 넷에서 두 원호 벽을 나누고 윤곽을 넣으면 face 다섯 = 자식 다섯. 남은 아래 둘(S3 왼쪽, S4 오른쪽)은 서로 떨어진 두 조각이고, 남은 위도 띠 안쪽(S7)과 바깥(S6) 두 조각이다. (c) 덮기: 위 안의 원호 벽 조각을 지워 S5 하나가 되고 자식은 셋. 부모 S1 의 기준점은 위 공간 S5 안에 떨어져 어느 남은 아래 조각에도 물려줄 수 없다. 근거 C8, C15, C17.`,
  panels: [
    panel('처음 + 올릴 윤곽', TW, TH, [...facesOf({ local: { faces: t2.start.faces }, model: t2.start.model }, { ox: TX, oy: TY, dy: -1.6 }), ...walls(t2.start.model, { ox: TX, oy: TY }), ghostP(t2.up.poly, TX, TY)]),
    panel('교차: 2 → 5', TW, TH, [...facesOf(t2c, { ox: TX, oy: TY, labels: false }), ...walls(t2c.model, { ox: TX, oy: TY, up: 'B2' }), ...t2c.kids.map((k) => ({ kind: 'text', at: [r2(k.ref.at[0] + TX + (k.kind === '남은 아래' ? 0 : 3.2)), r2(k.ref.at[1] + TY + (k.kind === '남은 아래' ? -1.6 : 0))], text: k.id, size: 's' }))]),
    panel('덮기: 2 → 3', TW, TH, [...facesOf(t2d, { ox: TX, oy: TY, labels: false }), ...walls(t2d.model, { ox: TX, oy: TY, up: 'B2' }), ...t2d.kids.map((k) => ({ kind: 'text', at: [r2(k.ref.at[0] + TX + (k.kind === '남은 아래' ? 0 : 3.2)), r2(k.ref.at[1] + TY + (k.kind === '남은 아래' ? -1.6 : 0))], text: k.id, size: 's' })), { kind: 'dot', at: [r2(t2.start.model.spaces[0].at[0] + TX), r2(t2.start.model.spaces[0].at[1] + TY)] }, { kind: 'text', at: [r2(TX - 4.2), r2(t2.start.model.spaces[0].at[1] + TY + 2.6)], text: '옛 S1 점', size: 's' }]),
  ],
};

// ---------- 그림 4: 계보 (한 장의 다이어그램, 2열) ----------
const SHORT = { '남은 아래': '아래 남음', '겹친 부분': '겹침', '위 공간(덮기)': '위(덮기)', '남은 위': '위 남음' };
function lineageBlock(key, mode, title, x0, yTop) {
  const r = run(key, mode), base = R[key].start.model.spaces, up = R[key].up;
  const parents = [...base.map((s) => s.id), up.id], kids = r.kids, n = Math.max(parents.length, kids.length);
  const sh = [{ kind: 'text', at: [x0 + 0.2, yTop - 0.4], text: title, size: 's', anchor: 'start' }];
  const py = (i) => yTop - 1.6 - i * 1.4 - (n - parents.length) * 0.7;
  const ky = (i) => yTop - 1.6 - i * 1.4 - (n - kids.length) * 0.7;
  const box = (x, y, w, role) => ({ kind: 'polygon', points: [[x, y - 0.5], [x + w, y - 0.5], [x + w, y + 0.5], [x, y + 0.5]].map((p) => p.map(r2)), role });
  parents.forEach((p, i) => { sh.push(box(x0 + 0.2, py(i), 3.0, p === up.id ? 'ghost' : 'mass')); sh.push({ kind: 'text', at: [r2(x0 + 1.7), r2(py(i) - 0.12)], text: p === up.id ? `${p} 위` : `${p} 아래`, size: 's' }); });
  kids.forEach((k, i) => {
    const kept = k.id === k.parents[0].id && k.kind === '남은 아래';
    sh.push(box(x0 + 7.4, ky(i), 4.6, ZONE.has(k.kind) ? 'zone' : 'space'));
    sh.push({ kind: 'text', at: [r2(x0 + 9.7), r2(ky(i) - 0.12)], text: `${k.id}${kept ? ' 유지' : ''} ${SHORT[k.kind]}`, size: 's' });
    for (const p of k.parents) {
      const j = parents.indexOf(p.id);
      sh.push({ kind: 'arrow', points: [[r2(x0 + 3.3), r2(py(j))], [r2(x0 + 7.3), r2(ky(i))]], role: p.role === '주' ? 'accent' : 'note' });
    }
  });
  return { sh, h: n * 1.4 + 1.6 };
}
const L4 = [['R1', 'R1 교차: 2 → 3', 'R1 덮기: 2 → 2'], ['R2', 'R2 교차: 3 → 5', 'R2 덮기: 3 → 3'], ['T2', 'T2 교차: 2 → 5', 'T2 덮기: 2 → 3'], ['R3', 'R3 교차: 구멍', 'R3 덮기: 구멍'], ['R4', 'R4 교차: 통째로', 'R4 덮기: 통째로']];
const lin4 = []; let yCur = 0;
const blocks = L4.map(([k, tc, td]) => { const a = lineageBlock(k, '교차', tc, 0, 0), b = lineageBlock(k, '덮기', td, 13.5, 0); return { k, tc, td, h: Math.max(a.h, b.h) }; });
const TOT = blocks.reduce((a, b) => a + b.h + 0.6, 0);
yCur = TOT;
for (const b of blocks) { lin4.push(...lineageBlock(b.k, '교차', b.tc, 0, yCur).sh, ...lineageBlock(b.k, '덮기', b.td, 13.5, yCur).sh); yCur -= b.h + 0.6; }
const F4 = {
  id: 'F4', view: 'diagram', wide: true,
  caption: '그림 4. 올리기의 계보(부모 둘 이상). 왼쪽 상자가 부모(회색 = 아래 공간, 흐린 테 = 올린 위 공간), 오른쪽이 자식, 왼쪽 열은 교차·오른쪽 열은 덮기다. 파란 상자는 겹친 부분·덮기의 위 공간이다. 굵은 파란 화살표는 주 부모(이름·용도·기술자를 물려줌), 가는 화살표는 영역 부모(자식 면적 일부가 그 부모의 자리였음)다. 교차는 겹친 부분마다 부모 둘(둘 다 영역 부모)을 가진 자식이 생겨 자식 수가 많고, 덮기는 위 공간 하나에 화살표가 모인다. R3 는 위 공간이 아래 실 안에 들어 아래 실이 구멍만 얻는 경우로, 제안 규칙에서는 S1 이 ID 를 유지한다(D-055). R4 덮기는 아래 실이 사라져 자식이 하나뿐이다. 결과는 results.json 의 kids. 근거 C2, C9, C16, C18.',
  width: 26.2, height: r2(TOT + 0.2), shapes: lin4,
};

// ---------- 그림 5: 구멍·통째로 ----------
const r3s = R.R3, r3c = run('R3', '교차'), r4c = run('R4', '교차'), r4d = run('R4', '덮기');
const QX = 2.8, QY = 2.8, QW = 16.6, QH = 12.6;
const F5 = {
  id: 'F5', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 5. 위 공간이 기존 변과 만나지 않는 두 경우. 교점이 없으므로 #47 의 변 넣기로는 넣을 수 없고, 새 국소 편집 "순환 넣기"(닫힌 윤곽 하나를 face 안에 구멍 + 새 face 로 넣기, half-edge 8개)가 필요하다. (a) R3: S1 안에 2.5 × 2.5m 방을 올린다. 교차와 덮기의 기하가 같고(겹친 부분 = 위 공간 전체), 계보만 다르다. S1 은 바깥 경계가 그대로이고 구멍만 생겼다. ADR-0024 결정 5 로 읽으면 S1 유지, ADR-0012 결정 3 의 "올리기 2→여럿"으로 읽으면 새 ID 다(표 4). (b) R4 교차: S1 을 통째로 덮는 14 × 10m 공간. S1 의 face 는 half-edge 하나 바뀌지 않았지만 라벨이 (S1, 밖)에서 (S1, 안)으로 바뀌어 겹친 부분 S3 이 된다. 남은 위 S4 는 고리 모양이라 무게중심 (5, 3)이 구멍 안에 떨어져 medial axis 점 (${r4c.kids.find((k) => k.kind === '남은 위').ref.at.join(', ')})을 쓴다. (c) R4 덮기: 위 안에 든 벽 넷을 모두 지워 S1 이 사라지고 S3 하나가 남는다. 문 D1 도 숙주 벽과 함께 사라진다. 근거 C3, C15, C18.`,
  panels: [
    panel('R3: 구멍만 생김', QW, QH, [...facesOf(r3c, { ox: QX, oy: QY }), ...walls(r3c.model, { ox: QX, oy: QY, up: 'B2' })]),
    panel('R4 교차: 면은 그대로, 라벨만', QW, QH, [...facesOf(r4c, { ox: QX, oy: QY }), ...walls(r4c.model, { ox: QX, oy: QY, up: 'B2' })]),
    panel('R4 덮기: 벽 넷 지움', QW, QH, [...facesOf(r4d, { ox: QX, oy: QY }), ...walls(r4d.model, { ox: QX, oy: QY, up: 'B2' }), ...walls(R.R4.start.model, { ox: QX, oy: QY }).filter((s) => s.role === 'cut').map((s) => ({ ...s, role: 'ghost' }))]),
  ],
};

// ---------- 그림 6: 기준점 두 규칙 ----------
const refPanel = (r, title, w, h, ox, oy, extra = []) => panel(title, w, h, [
  ...facesOf(r, { ox, oy, labels: false }), ...walls(r.model, { ox, oy, up: r.up.elem }),
  ...r.kids.filter((k) => k.inheritAt).flatMap((k) => [{ kind: 'dot', at: [r2(k.inheritAt[0] + ox), r2(k.inheritAt[1] + oy)], text: `물림 ${k.id}` }, { kind: 'arrow', points: [[r2(k.inheritAt[0] + ox), r2(k.inheritAt[1] + oy)], [r2(k.ref.at[0] + ox + 0.1), r2(k.ref.at[1] + oy + 0.1)]], role: 'accent' }]),
  ...r.kids.map((k) => ({ kind: 'text', at: [r2(k.ref.at[0] + ox), r2(k.ref.at[1] + oy - 0.7)], text: `${k.id} 새`, size: 's' })),
  ...extra,
]);
const F6 = {
  id: 'F6', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 6. 자식의 기준점, 두 규칙. 규칙 A(추천): 모든 새 자식은 ADR-0031 결정 2 규칙으로 새 기준점을 받는다("새" 글자 아래 점). 규칙 B: 주 부모의 옛 기준점이 그 자식 안에 m(0.5) 이상 여유로 남아 있으면 옛 좌표를 물려받는다("물림" 점, 화살표는 A 와의 차이). (a) R1 교차: 남은 아래 S3 은 B 로 옛 S1 점 (5, 3)을 물려받고, A 로는 무게중심 (4.5, 2.75). (b) R2 덮기: S4 는 B 로 (3, 3), A 로 (2.43, 2.71). S5 는 옛 S2 점 (8, 3)이 위 공간 안에 들어가 물려받을 수 없다. (c) T2 덮기: 옛 S1 점은 위 공간 S5 안이라 B 로도 남은 아래 두 조각 모두 새로 놓는다. B 는 결과가 원본의 옛 점에 기대어 같은 기하에 두 기준점이 나올 수 있다. 근거 C5, C15, C19.`,
  panels: [
    refPanel(r1c, 'R1 교차', PW, PH, OX, OY),
    refPanel(r2d, 'R2 덮기', P2W, P2H, OX, OY, [{ kind: 'dot', at: [8 + OX, 3 + OY], text: '옛 S2' }]),
    refPanel(t2d, 'T2 덮기', TW, TH, TX, TY, [{ kind: 'dot', at: [r2(t2.start.model.spaces[0].at[0] + TX), r2(t2.start.model.spaces[0].at[1] + TY)], text: '옛 S1' }]),
  ],
};

// ---------- 표 ----------
const yes = (b) => (b ? '같음' : '다름');
const steps = (r) => r.steps.filter((s) => s.he || s.fc).map((s) => `${s.name.replace(/\(.*\)/, '')} ${s.he}${s.fc ? `+${s.fc}` : ''}`).join(' → ');
const nF = (st) => st.local?.faces.length;
const cmpRows = [];
for (const s of Object.values(R)) {
  cmpRows.push([s.key, '처음', '-', `0 / ${s.start.totalHe}`, `${yes(s.start.cmp.faces)} · ${yes(s.start.cmp.areas)} · ${yes(s.start.cmp.adjacency)} · ${yes(s.start.cmp.ids)}`, s.start.faces.map((f) => `${f.space} ${fmt(f.area)}`).join(', ')]);
  for (const r of s.runs) cmpRows.push([s.key, r.mode, `교점 ${r.cross.length}: ${steps(r)}`, `${r.steps.reduce((a, x) => a + x.he + x.fc, 0)} / ${r.totalHe}`, `${yes(r.cmp.faces)} · ${yes(r.cmp.areas)} · ${yes(r.cmp.adjacency)} · ${yes(r.cmp.ids)}`, r.local.faces.map((f) => `${f.space} ${fmt(f.area)}`).join(', ')]);
}
const tableCmp = {
  caption: '표 2. 올리기 열 번(장면 다섯 × 교차·덮기)과 처음 상태 다섯의 국소 = 전체 재계산 대조(overlay.mjs → results.json). 단계별 수는 연결(next·prev·twin)을 고치거나 만들거나 지운 half-edge + face 칸·요소 칸만 바꾼 half-edge. 합계는 단계별 수의 합(같은 half-edge 를 두 단계에서 고치면 두 번 셈) / 편집 뒤 전체 half-edge. 대조는 face(바깥 경계와 구멍, 1mm 안) · 축 면적 · 인접(실 쌍, 경유 요소, 통행) · 실 ID 순',
  head: ['장면', '모드', '단계별 고친 half-edge', '합계 / 전체', '국소 = 전체 (face · 면적 · 인접 · ID)', '실과 축 면적(㎡)'],
  rows: cmpRows,
};
const kidRows = [];
for (const s of Object.values(R)) for (const r of s.runs) for (const k of r.kids) kidRows.push([`${s.key} ${r.mode}`, k.id, k.kind, k.parents.map((p) => `${p.id}(${p.role} ${fmt(p.area)})`).join(', '), `${k.ref.rule} (${k.ref.at.join(', ')})`, k.inheritAt ? `(${k.inheritAt.join(', ')})` : '새로 놓음']);
const tableKids = {
  caption: '표 3. 자식마다 종류, 부모(역할과 겹친 축 면적 ㎡), 기준점 두 규칙(results.json 의 kids). 규칙 A = ADR-0031 결정 2(무게중심, 여유 0.5m 미만이면 medial axis 점), 규칙 B = 주 부모의 옛 점이 자식 안에 여유 0.5m 이상으로 남으면 물려받기',
  head: ['올리기', '자식', '종류', '부모(역할 면적)', '기준점 A(추천)', '기준점 B'],
  rows: kidRows,
};
const readRows = [];
for (const s of Object.values(R)) for (const r of s.runs) for (const k of r.kids) {
  const v = k.readings;
  if (new Set([v.proposal, v.adr0012, v.topology, v.geometric]).size > 1) readRows.push([`${s.key} ${r.mode}`, k.kind, v.proposal, v.adr0012, v.topology, v.geometric]);
}
const tableRead = {
  caption: '표 4. ID 읽기가 갈리는 자식만(나머지 자식은 네 읽기 모두 새 ID). 제안 = 위상 + 라벨(face 가 생기거나 사라지거나 겹치기 라벨이 바뀌면 새 ID, 구멍만 생기면 유지). ADR-0012 글자 그대로 = 올리기에 걸린 아래 공간은 모두 새 ID. 위상만 = ADR-0031 결정 1(face 의 생성·소멸). 기하 = D-026 B(바깥 경계 좌표가 바뀌면 새 ID)',
  head: ['올리기', '자식 종류', '제안(위상 + 라벨)', 'ADR-0012 글자 그대로', '위상만(ADR-0031)', '기하(D-026 B)'],
  rows: readRows,
};
const ex = t2.exact;
const exactRows = [
  ['남은 아래 왼쪽', 'S3', fmt(t2c.kids.find((k) => k.id === 'S3').area), ex.left],
  ['남은 아래 오른쪽', 'S4', fmt(t2c.kids.find((k) => k.id === 'S4').area), ex.right],
  ['겹친 부분', 'S5', fmt(t2c.kids.find((k) => k.id === 'S5').area), ex.overlap],
  ['남은 위 바깥', 'S6', fmt(t2c.kids.find((k) => k.id === 'S6').area), ex.above],
  ['남은 위 안쪽', 'S7', fmt(t2c.kids.find((k) => k.id === 'S7').area), ex.below],
].map((r) => [...r, r2(Number(r[2]) - r[3]).toFixed(3)]);
const tableExact = {
  caption: `표 5. T2 교차 자식의 축 면적: 폴리라인(2°) DCEL 대 원호 그대로의 적분(심프슨, x 방향 4만 칸). 띠 전체 정확 면적 ${ex.band}㎡, 다섯 조각 정확 면적의 합과 띠·사각의 차 ${ex.check}. 국소 = 전체 대조는 두 쪽 모두 같은 폴리라인이라 같고, 원호 근사 오차는 대조와 따로다`,
  head: ['조각', '자식', '폴리라인 DCEL(㎡)', '원호 정확(㎡)', '차(㎡)'],
  rows: exactRows,
};

// ---------- data.json ----------
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const tables = { cmp: tableCmp, kids: tableKids, read: tableRead, exact: tableExact };
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : b));
const all = Object.values(R).flatMap((s) => [s.start, ...s.runs]);
const same = all.filter((x) => x.cmp.faces && x.cmp.areas && x.cmp.adjacency && x.cmp.ids).length;
const fill = (x) => typeof x !== 'string' ? x : x.replaceAll('{{nAll}}', String(all.length)).replaceAll('{{nSame}}', String(same));
art.summary = art.summary.map(fill); art.abstract = fill(art.abstract);
for (const s of art.sections) s.body = s.body.map(fill);
const data = { ...art, figures: [F1, F2, F3, F4, F5, F6] };
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('상태', all.length, '같음', same);
