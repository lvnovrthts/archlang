#!/usr/bin/env node
// #202 도판과 본문을 만들어 data.json 을 쓴다. node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shapes, graphShapes, check, approach, roomAt, inPoly, FURN, DOOR, PASS, area } from './plan.mjs';
import { VARIANTS, WISHES, evaluate } from './variants.mjs';
import { CASEPLANS } from './caseplans.mjs';
import { ATTITUDES, CASES, PLACES } from './cases.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;

// ---- 칸 맞추기: 여러 칸의 도형을 같은 원점으로 옮긴다 ----
function bbox(list) {
  const xs = [], ys = [];
  for (const s of list) {
    if (s.kind === 'circle') { xs.push(s.at[0] - s.r, s.at[0] + s.r); ys.push(s.at[1] - s.r, s.at[1] + s.r); continue; }
    for (const p of s.points || [s.at]) { xs.push(p[0]); ys.push(p[1]); }
  }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
const shift = (s, dx, dy) => ({
  ...s,
  ...(s.points ? { points: s.points.map(([x, y]) => [r2(x + dx), r2(y + dy)]) } : {}),
  ...(s.at ? { at: [r2(s.at[0] + dx), r2(s.at[1] + dy)] } : {}),
  ...(s.labelAt ? { labelAt: [r2(s.labelAt[0] + dx), r2(s.labelAt[1] + dy)] } : {}),
  ...(s.textAt ? { textAt: [r2(s.textAt[0] + dx), r2(s.textAt[1] + dy)] } : {}),
});
function fit(panels, pad = 0.6) {
  const [x0, y0, x1, y1] = bbox(panels.flatMap((p) => p.shapes));
  return panels.map((p) => ({ ...p, width: r2(x1 - x0 + 2 * pad), height: r2(y1 - y0 + 2 * pad), shapes: p.shapes.map((s) => shift(s, pad - x0, pad - y0)) }));
}

// ---- 사례 아홉 장 ----
const CASE_NOTE = {
  P1: { cap: '칸의 에셔릭 주택 1층. (a) 시작: 섬김받는 두 방(거실, 식당)을 먼저 잡고, 회색 두 띠는 섬기는 자리로 비워 둔다. (b) 가운데 띠에 홀과 계단, 동쪽 띠에 부엌·욕실이 들어간다. (c) 문·창·가구: 거실 서쪽 벽은 책장, 북쪽은 벽난로. (d) 관계 그래프: 거실–홀–식당–부엌이 한 줄로 옆에, 거실과 부엌은 떨어져, 거실은 뒤뜰을 본다. 상자를 둘로 나누고 가운데 복도·계단을 둔 것은 해설 글에서 확인했고[C1], 치수와 방 배치는 기억으로 다시 그렸다(추정)', c: 'C1' },
  P2: { cap: '팔라디오의 빌라 로톤다 주층. (a) 시작: 두 축과 가운데 홀. (b) 모서리마다 큰 방 하나와 작은 방 둘, 네 축 홀. (c) 문을 바깥벽 쪽 한 줄에 맞춰 큰 방–작은 방–축 홀이 엔필레이드로 이어진다. 그림의 "큰"은 큰 방, "작"은 작은 방, "축"은 축 홀이다. 가운데 둥근 홀은 네모 벽과 원으로 어림했다. (d) 관계 그래프: 홀과 축 홀은 옆에, 큰 방은 작은 방을 거쳐서 닿고, 바깥에서 홀까지 축으로 보인다. 방 꼴 비례는 원문[C5], 치수와 배치는 기억(추정)[C8]', c: 'C5, C8' },
  P3: { cap: '미스의 판즈워스 주택. (a) 시작: 띄운 바닥 판과 기둥 여덟, 가운데에서 비낀 심. (b) 심을 욕실 둘로 가르고, 붙박이 옷장이 침실 자리를 가른다. 바깥 벽은 거의 모두 유리다. (c) 문은 바깥문과 욕실 문 둘뿐. (d) 관계 그래프: 거실·식당·부엌은 한 칸 안에서 옆에, 거실은 바깥을 본다. 치수는 기억(추정)[C10]', c: 'C10' },
  P4: { cap: '르 코르뷔지에의 호숫가 작은 집(16 × 4 m). (a) 시작: 11 m 긴 창과 길에서 들어와 창을 따라가는 길. (b) 길 위에 현관·부엌·작은 홀을 차례로 두고, 창 앞은 거실·침실이 한 방이다. (c) 가구는 모두 창을 본다. 그림의 욕·홀·부·현은 욕실·작은 홀·부엌·현관이다. (d) 관계 그래프: 현관에서 거실로는 작은 홀을 거쳐서, 거실과 침실은 한 방, 거실은 호수를 본다. 64 m², 16 × 4 m, 11 m 창은 재단 쪽과 해설에서 확인했고[C11, C12], 방의 차례는 기억(추정)', c: 'C11, C12' },
  P5: { cap: '에일린 그레이의 E-1027 주층. (a) 시작: 벽보다 먼저 가구(소파, 잠자리, 식탁, 침대, 옷장 가림벽)를 놓는다. (b) 가구 둘레로 벽을 치고, 큰 방 안은 가구로만 가른다. (c) 현관 옷장이 들어서는 눈길을 가린다. (d) 관계 그래프: 현관과 거실은 떨어져(가림벽), 거실과 잠자리는 옆에, 거실은 테라스를 본다. 붙박이 약 300 가지는 해설에서[C15], 평면 배치는 기억(추정)[C16]', c: 'C15, C16' },
  P6: { cap: '반 에이크의 암스테르담 고아원에서 한 무리. (a) 시작: 격자(3.36 m, 추정)와 큰 칸·작은 칸의 지붕. (b) 큰 칸은 놀이방, 작은 칸은 침실·욕실, 놀이방 북쪽에 문턱 자리. (c) 문턱에 긴 의자, 마당 쪽 문. (d) 관계 그래프: 놀이방과 문턱·침실은 옆에, 침실에서 욕실로는 문턱을 거쳐서. 두 크기 칸과 사이 자리는 해설에서[C17], 한 무리의 배치와 치수는 기억(추정)[C18]', c: 'C17, C18' },
  P7: { cap: '니시자와의 모리야마 주택. (a) 시작: 쓰임마다 따로 상자를 땅에 흩는다. (b) 상자마다 벽, 서로 닿지 않는다. (c) 상자마다 제 문이 바깥으로 난다. 복도가 없다. (d) 관계 그래프: 거실과 부엌, 주인 방과 거실은 모두 떨어져 있고 뜰을 건너 오간다. 상자가 닿지 않고 직각으로 놓인 것, 쓰임이 상자마다 나뉜 것은 해설에서[C19, C20], 상자 크기와 자리는 기억(추정)', c: 'C19, C20' },
  P8: { cap: '알토의 무라트살로 실험 주택. (a) 시작: 담으로 안마당을 먼저 두르고 가운데 불 자리. (b) 안마당 북쪽과 서쪽에 ㄱ자로 방을 붙인다. (c) 방은 모두 안마당으로 창과 문을 낸다. (d) 관계 그래프: 거실과 침실이 안마당을 보고, 손님 방은 거실에서 떨어져 있다. ㄱ자 집, 담, 남·서로 열린 안마당, 가운데 불은 재단 쪽에서 확인[C22], 치수는 추정', c: 'C22' },
  P9: { cap: '승효상의 수졸당을 "비움"의 말로 다시 그린 도식. 원문 도면을 보지 못해 실제 평면과 다를 수 있다(추정). (a) 시작: 가운데 마당을 비운다. (b) 마당 서쪽에 거실·부엌 동, 동쪽에 침실 동, 남쪽에 회랑. (c) 두 동은 마당으로 문을 낸다. (d) 관계 그래프: 거실과 침실은 마당을 사이에 두고 떨어져, 둘 다 마당을 본다. 부엌에서 침실로는 회랑을 거쳐서 [C24, C25]', c: 'C24, C25' },
};
const caseFig = (m, i) => {
  const panels = fit([
    { title: '시작', shapes: shapes(m, 1) },
    { title: '조작', shapes: shapes(m, 2) },
    { title: '문·창·가구', shapes: shapes(m, 3, { labels: false }) },
    { title: '관계 그래프', shapes: graphShapes(m) },
  ]);
  return { id: `F${3 + i}`, view: 'plan', units: 'm', wide: true, flow: false, panels, caption: `${CASE_NOTE[m.id].cap}. 문·가구는 스크립트 검사를 통과했다(7절) [${CASE_NOTE[m.id].c}].` };
};
const CASEFIGS = CASEPLANS.map(caseFig);

// ---- F1: 일곱 갈래와 아홉 곳 ----
const F1 = (() => {
  const sh = [], cw = 3.6, top = 4.6;
  ATTITUDES.forEach((a, i) => {
    const x = i * cw;
    sh.push({ kind: 'polygon', points: [[x + 0.15, top - 1.6], [x + cw - 0.15, top - 1.6], [x + cw - 0.15, top], [x + 0.15, top]], role: i % 2 ? "mass" : "zone", label: a.name.length > 3 ? `${a.k} 몸·가구` : `${a.k} ${a.name}` });
    a.who.split(', ').forEach((w, j) => sh.push({ kind: 'text', at: [x + cw / 2, top - 2.5 - j * 0.9], text: w, size: 's' }));
  });
  sh.push({ kind: 'polyline', points: [[0, top - 1.9], [ATTITUDES.length * cw, top - 1.9]], role: 'grid' });
  return { id: 'F1', view: 'diagram', width: ATTITUDES.length * cw, height: top + 0.1, shapes: sh,
    caption: '평면을 대하는 일곱 갈래(위 칸)와 이 보고서가 읽은 곳(아래 글자). 갈래는 건축가가 평면에서 가장 먼저 붙드는 것으로 나눴다: 방, 칸, 벽, 길, 몸과 가구, 빈 곳, 사이. 르 코르뷔지에의 카바농(마)처럼 한 곳이 두 갈래에 걸치기도 한다. 나눔은 우리 해석이다 [C1~C25].' };
})();

// ---- F2: 같은 집의 바람 ----
const F2 = (() => {
  const P = { 현관: [1.5, 6.0], 거실: [5.0, 3.6], 부엌: [1.5, 2.4], 침실1: [9.6, 2.4], 침실2: [9.6, 5.6], 욕실: [12.4, 1.2], 마당: [5.0, 0.6], 바깥: [4.2, 7.6] };
  const sh = [];
  for (const [k, a, b, via] of WISHES) {
    const A = P[a === 'out' ? '바깥' : a], B = P[b];
    if (k === '옆에') sh.push({ kind: 'polyline', points: [A, B], role: 'accent' });
    if (k === '보이게') sh.push({ kind: 'polyline', points: [A, B], role: 'axis' });
    if (k === '떨어져') sh.push({ kind: 'polyline', points: [A, B], role: 'note' }, { kind: 'text', at: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 0.3], text: '떨어져', size: 's', role: 'note' });
    if (k === '거쳐서') sh.push({ kind: 'arrow', points: [A, P[via], [8.6, 4.6], B], role: 'accent', text: '현관을 거쳐서', textAt: [7.4, 6.8] });
  }
  for (const [n, at] of Object.entries(P)) sh.push({ kind: 'dot', at, text: n });
  return { id: 'F2', view: 'diagram', width: 14, height: 8.4, shapes: sh,
    caption: '같은 작은 집의 바람(요구 그래프). 현관, 거실·식당, 부엌, 침실 둘, 욕실, 남쪽 마당. 파란 실선은 "옆에"(문이나 트임으로 바로 이음), 가는 선은 "떨어져"(잠자리는 거실 소리에서), 일점쇄선은 "보이게"(거실에서 마당), 파란 화살표는 "거쳐서"(바깥에서 침실로는 현관을 거쳐서). 바람은 ADR-0036·0057 의 선 종류로 적었고, 값은 이 보고서가 정한 예다 [C32].' };
})();

// ---- 같은 집 일곱 갈래 ----
const VTITLE = (m) => `${ATTITUDES.find((a) => a.name === m.title).k} ${m.title}`;
const vPanels = (ms) => fit(ms.map((m) => ({ title: VTITLE(m), shapes: shapes(m, 3) })));
const EVAL = VARIANTS.map((m) => ({ m, e: evaluate(m), c: check(m) }));
const goodN = (e) => e.filter((x) => x.good).length;
const areaOf = (m) => {
  const box = m.rooms.filter((r) => r.hide && !r.out);
  const cen = (r) => [r.poly.reduce((a, p) => a + p[0], 0) / r.poly.length, r.poly.reduce((a, p) => a + p[1], 0) / r.poly.length];
  const inner = m.rooms.filter((r) => !r.out && !r.zone && !r.hide && !box.some((b) => inPoly(cen(r), b.poly)));
  return Math.round([...box, ...inner].reduce((a, r) => a + area(r.poly), 0));
};
const F12 = { id: 'F12', view: 'plan', units: 'm', wide: true, panels: vPanels(VARIANTS.slice(0, 3)),
  caption: '같은 작은 집을 갈래마다 다르게 풀기 ①. 방·가구·바람은 모두 같다(F2). (a) 방: 섬김받는 거실과 침실 둘을 정사각에 가깝게 두고, 그 사이 2.4 m 띠에 현관·복도·욕실. (b) 칸: 3.6 m 칸 3 × 3, 가운데 홀, 축에 문을 맞춘다. 침실은 거실 옆방이 된다. (c) 벽: 유리 한 칸에 심(욕실) 하나와 벽 둘을 놓아 자리를 가른다. 문은 바깥문과 욕실 문 둘뿐. 치수는 예시(추정), 문·가구는 검사를 통과했다 [C26~C28].' };
const F13 = { id: 'F13', view: 'plan', units: 'm', wide: true, panels: vPanels(VARIANTS.slice(3, 4).concat(VARIANTS.slice(4, 5))),
  caption: '같은 집 ②. (a) 길: 남쪽 긴 창을 따라 폭 1.8 m 길이 현관에서 침실까지 이어지고, 방은 길 위 정거장이다. 거실은 길이 지나가는 방이 된다. (b) 몸과 가구: 벽은 둘레와 가운데 하나뿐, 침실 둘은 옷장 두 줄로 가르고 현관은 옷장 가림벽으로 가린다. 같은 표기 [C26~C28].' };
const F14 = { id: 'F14', view: 'plan', units: 'm', wide: true, panels: vPanels(VARIANTS.slice(5)),
  caption: '같은 집 ③. (a) 빈 곳: 마당을 먼저 비우고 ㄱ자로 방을 둘렀다. 툇마루가 마당을 따라 방을 잇고, 거실과 침실은 마당을 사이에 둔다. (b) 사이: 쓰임마다 따로 상자. 복도와 현관이 없고, 상자 사이 뜰이 길이다. 같은 표기 [C26~C28].' };

// ---- F15: 검사 한 칸 ----
const F15 = (() => {
  const m = VARIANTS[0];
  const [x0, y0, x1, y1] = [7.0, -0.3, 12.9, 4.5];
  const clamp = (p) => [Math.max(x0, Math.min(x1, p[0])), Math.max(y0, Math.min(y1, p[1]))];
  const sh = shapes(m, 3).filter((s) => (s.points || [s.at]).some(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1))
    .map((s) => (s.kind === 'polygon' ? { ...s, points: s.points.map(clamp), label: undefined } : s)).filter((s) => !(s.kind === 'polyline' && s.points.some(([x, y]) => x < x0 || x > x1 || y < y0 || y > y1)));
  const acc = (f) => { const cx = f.x + f.w / 2, cy = f.y + f.d / 2; return { N: [cx, f.y + f.d + 0.5], S: [cx, f.y - 0.5], E: [f.x + f.w + 0.5, cy], W: [f.x - 0.5, cy] }[f.face]; };
  const fs = m.furn.filter((f) => f.face && roomAt(m, [f.x + f.w / 2, f.y + f.d / 2])?.name === '침실1');
  for (const f of fs) sh.push({ kind: 'circle', at: acc(f), r: PASS / 2, role: 'zone' });
  const d = m.ops.find((o) => o.k === 'door' && o.at[0] === 8.4 && o.at[1] === 3.35);
  const ap = approach(m, d).find((p) => roomAt(m, p)?.name === '침실1');
  sh.push({ kind: 'circle', at: ap, r: PASS / 2, role: 'zone' });
  sh.push({ kind: 'dim', points: [[8.4, d.at[1] - d.w / 2], [8.4, d.at[1] + d.w / 2]], offset: 0.35, text: `${d.w}` });
  const bed = fs.find((f) => f.t === 'bed');
  sh.push({ kind: 'dim', points: [[bed.x, bed.y + bed.d], [bed.x + bed.w, bed.y + bed.d]], offset: 0.35, text: `${bed.w}` });
  sh.push({ kind: 'dim', points: [[bed.x + bed.w, bed.y], [bed.x + bed.w, bed.y + bed.d]], offset: -0.35, text: `${bed.d}` });
  const moved = sh.map((s) => shift(s, -x0, -y0));
  return { id: 'F15', view: 'plan', units: 'm', width: r2(x1 - x0), height: r2(y1 - y0), shapes: moved,
    caption: `검사 한 칸(그림 F12 (a) 의 침실1 을 크게). 문 폭 ${d.w} m(${DOOR[0]}~${DOOR[1]}), 문 열림 호(반지름 = 문 폭)가 가구와 벽에 닿지 않는다. 파란 원은 지름 ${PASS} m 로, 문 앞 한 걸음과 가구마다 쓰는 쪽 한 걸음(가구 끝에서 0.5 m)에 놓인다. 검사는 바닥을 5 cm 칸으로 나누고, 이 원이 벽·가구에 닿지 않고 문 앞에서 가구 앞까지 굴러가는지 본다. 침대 ${bed.w} × ${bed.d} m 는 치수 범위(${FURN.bed.short.join('~')} × ${FURN.bed.long.join('~')}) 안이다. 기준값은 흔히 쓰는 값이고 추정이다 [C26, C27].` };
})();

// ---- F16: 평면이 받고 내놓는 자리 ----
const F16 = (() => {
  const sh = [];
  const box = (x, y, w, h, label, role = 'mass') => sh.push({ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, label });
  box(6.0, 3.4, 4.0, 2.2, '평면', 'zone');
  const around = [
    ['대지', 0.2, 6.6], ['매스', 0.2, 3.6], ['단면', 0.2, 0.6], ['구조', 12.0, 6.6], ['입면', 12.0, 3.6], ['가구', 12.0, 0.6],
  ];
  for (const [n, x, y] of around) box(x, y, 3.8, 1.6, n);
  const A = (pts, text, textAt, role = 'accent') => sh.push({ kind: 'arrow', points: pts, role, text, textAt });
  A([[4.0, 7.2], [7.0, 5.6]], '남은 땅·길 변', [4.4, 8.6]);
  A([[4.0, 4.4], [6.0, 4.4]], '몸·옆면', [5.0, 5.0]);
  A([[4.0, 1.4], [7.0, 3.4]], '바닥판', [5.2, 1.8]);
  A([[12.0, 7.4], [9.2, 5.6]], '격자·기둥 점', [11.6, 8.6]);
  A([[10.0, 4.0], [12.0, 4.0]], '창 자리*', [11.0, 3.4], 'note');
  A([[9.2, 3.4], [12.0, 1.4]], '실·벽면', [11.6, 2.5], 'note');
  A([[10.0, 5.0], [12.0, 7.0]], '벽 선(서로)', [10.5, 6.5], 'note');
  return { id: 'F16', view: 'diagram', width: 16, height: 9.2, shapes: sh,
    caption: '평면이 받는 자리(파란 화살표)와 내놓는 자리(가는 화살표). 평면은 대지의 남은 땅과 길 변, 매스의 몸과 옆면, 단면의 바닥판, 구조의 격자 선과 기둥 점을 받는다. 내놓는 것은 실과 벽면(가구가 받음), 방이 바라는 창 자리(입면이 받음), 벽 선이다. 벽 선은 칸·팔라디오에서는 구조와 한 몸이라 주고받는 쪽을 가를 수 없어 "서로"로 적었다. 자리 이름은 #196 의 것을 썼고 *는 새 이름이다 [C30].' };
})();

const FIGS = [F1, F2, ...CASEFIGS, F12, F13, F14, F15, F16];

// ---- 표 ----
const attTable = { caption: '일곱 갈래. "먼저 붙드는 것"이 다르면 같은 바람이 다른 자리가 된다(4절). 말은 출처에서 옮긴 것이고 갈래 나눔은 우리 해석이다.',
  head: ['갈래', '먼저 붙드는 것', '곳', '말', '옆에 →', '떨어져 →', '보이게 →', '거쳐서 →'],
  rows: [
    ['가 방', ATTITUDES[0].hold, '칸', ATTITUDES[0].word, '맞댄 벽의 문 자리', '섬기는 띠를 사이에', '방마다 창', '복도·계단 띠'],
    ['나 칸', ATTITUDES[1].hold, '팔라디오', ATTITUDES[1].word, '옆 칸(문줄*)', '축 반대쪽 칸', '축 끝의 문', '축 위 차례(엔필레이드)'],
    ['다 벽', ATTITUDES[2].hold, '미스', ATTITUDES[2].word, '한 칸 안', '벽 뒤', '유리 벽', '벽 끝 트임*을 돌아'],
    ['라 길', ATTITUDES[3].hold, '르 코르뷔지에', ATTITUDES[3].word, '길 위 앞뒤', '길의 끝', '긴 창*', '길 위 차례*'],
    ['마 몸과 가구', ATTITUDES[4].hold, '그레이', ATTITUDES[4].word, '가구 사이 한 걸음', '가구 가림벽*', '앉는 자리의 눈길', '가림벽을 돌아'],
    ['바 빈 곳', ATTITUDES[5].hold, '알토, 승효상', ATTITUDES[5].word, '툇마루·회랑*', '마당 건너편', '마당 건너', '회랑*'],
    ['사 사이', ATTITUDES[6].hold, '반 에이크, SANAA', ATTITUDES[6].word, '문턱*을 사이에', '덩어리 사이 틈', '틈 너머', '뜰(바깥)'],
  ] };
const caseTable = { caption: '아홉 곳 × 대표작 셋 = 27채(집·작은 건물 ★ 22채). "조작의 차례"는 우리가 읽은 차례이고, 자리는 받는 자리 → 내놓는 자리(*는 새 이름). 근거가 추정인 칸은 기억이며 확인하지 않았다.',
  head: ['곳', '건물', '해', '쓰임·규모', '갈래', '시작', '조작의 차례', '까닭', '자리', '근거'],
  rows: CASES.map((c) => [c[0], (c[10] ? '★ ' : '') + c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9]]) };
const placeTable = { caption: '평면 조작의 자리 표. 받는 자리는 어디서 왔는지 괄호에 적었다. 실 둘이 서로 자리를 내주는 곳은 "서로". 말이 없는 칸은 "모름". 순서는 고정된 연쇄가 아니다(ADR-0066).',
  head: ['조작', '받는 자리', '하는 일', '내놓는 자리', '말'], rows: PLACES };
const W = (e) => e.map((x) => `${x.good ? '○' : '×'} ${x.v}`);
const evalTable = { caption: '일곱 갈래가 같은 바람 일곱을 얼마나 들어주나. 스크립트(variants.mjs evaluate)가 문·트임으로 이어진 실의 그래프에서 셈했다. ○ 들어줌, × 못 들어줌. "한 방"은 같은 실 안의 자리다.',
  head: ['갈래', '면적 m²', ...WISHES.map(([k, a, b, v]) => (k === '거쳐서' ? `바깥→${b} (${v} 거쳐)` : `${a}–${b} ${k}`)), '○ 수'],
  rows: EVAL.map(({ m, e }) => [VTITLE(m), String(areaOf(m)), ...W(e), String(goodN(e))]) };
const nameTable = { caption: '평면 조작 이름 후보와 이미 있는 이름의 대조. "같음"은 그 이름을 그대로 쓰면 되는 것, *는 새 이름 후보다.',
  head: ['후보', '하는 일', '이미 있는 이름', '판정'],
  rows: [
    ['방 놓기', '바라는 자리에 실 하나', '#196 실 놓기(L1), 용어집 실', '같음'],
    ['쪼개기·합치기', '실을 나누고 합침', '용어집 공간 연산(쪼개기·합치기·올리기)', '같음'],
    ['섬기는 띠 놓기*', '실 둘 사이에 부엌·욕실·계단 띠', '#171 코어 내놓기(매스), #196 코어 놓기(T4)와 닮음', '새 이름(평면 층위의 띠)'],
    ['칸 나누기', '격자 칸으로 실을 정함', '#196 격자 놓기(T1) + 쪼개기, #183 칸 가르기의 칸*(사전 밖)', '#183 의 빈칸을 채움'],
    ['문줄 세우기*', '문을 한 줄에 맞춤', '없음(정렬 관계 ADR-0014 는 있음)', '새 이름'],
    ['벽 흩어 놓기*', '한 칸 안에 벽을 엇갈려 세움', '#171 OTHERS 벽 세우기(매스)', '새 이름(평면)'],
    ['심 놓기', '욕실·설비 덩어리를 비껴 둠', '#196 코어 놓기(T4)', '같음'],
    ['길 꿰기*', '길을 따라 방을 꿴다', '#196 복도 잇기(L4)는 방 뒤 복도, 이것은 길이 먼저', '새 이름'],
    ['가구로 가르기*', '붙박이 가구를 칸막이로', '#196 가구 묶음 놓기(F5)', '새 이름(가구가 벽 선을 내놓음)'],
    ['마당 비우기', '마당을 먼저 비우고 방이 두름', '#171 중정 파기, 둘러 놓기(매스)', '같음(층위만 평면)'],
    ['상자 흩기', '쓰임마다 상자를 닿지 않게', '#171 흩어 놓기', '같음'],
    ['사이 두기*', '실 사이에 문턱 자리', '#196 덩어리 사이 틈*(매스), 없음(평면)', '새 이름'],
  ] };
const checkRows = [...VARIANTS, ...CASEPLANS].map((m) => { const r = check(m); return [m.id, m.id.startsWith('V') ? VTITLE(m) : m.title, String(r.doors), String(r.furn), r.ok ? '통과' : r.bad.length + '건']; });
const checkTable = { caption: `문·가구 검사표(plan.mjs check, plan.test.mjs). 문 폭 ${DOOR[0]}~${DOOR[1]} m, 문 열림 호와 가구·벽, 통로 ${PASS} m(문 앞에서 가구 앞까지), 가구 치수. 트임(문짝 없는 개구부)은 ${PASS} m 이상이면 된다.`,
  head: ['그림', '평면', '문', '가구', '결과'], rows: checkRows };

// ---- 근거 ----
const S = [
  ['S1', 'Aaron Betsky, "Louis Kahn Built the Sexiest Suburban Box in America", ARCHITECT Magazine, 2025', 'https://www.architectmagazine.com/design/louis-kahn-built-the-sexiest-suburban-box-in-america', '해설'],
  ['S2', 'ArchEyes, "Fisher House by Louis Kahn"', 'https://archeyes.com/fisher-house-louis-kahn/', '해설'],
  ['S3', 'Wikipedia, "Trenton Bath House"', 'https://en.wikipedia.org/wiki/Trenton_Bath_House', '해설'],
  ['S4', 'Andrea Palladio, The Four Books of Architecture (Isaac Ware 영역, 1738) 스캔본', 'https://is.muni.cz/el/phil/jaro2024/DU1716/um/Palladio_English_edition.pdf', '원전'],
  ['S5', 'Wikipedia, "Barcelona Pavilion"', 'https://en.wikipedia.org/wiki/German_Pavilion', '해설'],
  ['S6', 'Wikipedia, "Toward an Architecture"', 'https://en.wikipedia.org/wiki/Toward_an_Architecture', '해설'],
  ['S7', 'Fondation Le Corbusier, "Little villa on the shores of Lake Geneva, Corseaux, 1923-1924"', 'https://www.fondationlecorbusier.fr/en/work-architecture/achievements-little-villa-on-the-shores-of-lake-geneva-corseaux-switzerland-1923-1924/', '원전'],
  ['S8', 'Wikipedia, "Villa Le Lac"', 'https://en.wikipedia.org/wiki/Villa_Le_Lac', '해설'],
  ['S9', 'MoMA post, "The Life In Between: Ryue Nishizawa\'s Moriyama House"', 'https://post.moma.org/?p=199', '해설'],
  ['S10', 'Domus, "A gathering of fragile rooms" (2006)', 'https://www.domusweb.it/en/architecture/2006/01/10/puzzle-housing.html', '해설'],
  ['S11', 'Getty News, "Eileen Gray\'s Human-Centered Design" (Andrew Kersey, 2021)', 'https://getty.edu/news/eileen-grays-human-centered-design', '해설'],
  ['S12', 'ArchDaily, "Architecture Classics: Amsterdam Orphanage / Aldo van Eyck"', 'https://www.archdaily.com/151566/amsterdam-orphanage-aldo-van-eyck', '해설'],
  ['S13', 'Alvar Aalto Foundation, "Muuratsalo Experimental House"', 'https://www.alvaraalto.fi/en/architecture/muuratsalo-experimental-house/', '원전'],
  ['S14', '주간경향, "\'빈자의 미학\' 추구 20년, 승효상 이로재 대표" (2009)', 'https://weekly.khan.co.kr/article/200912301517521', '해설'],
  ['S15', '기억(작성자의 건축 지식). 원문 확인 안 함', '', '해설'],
  ['S16', '이 보고서의 스크립트(plan.mjs, variants.mjs, caseplans.mjs, plan.test.mjs)', '', '해설'],
  ['S17', 'ops/owner-notes.md 의 01-01 줄과 카드 #202 본문', '', '원전'],
  ['S18', '#196 액션 카드 v0 (claude/research-196-action-relation-graph 브랜치, research/reports/2027-01-02-action-relation-graph/actions.json)', '', '원전'],
  ['S19', '#171 매스 조작 사전(ops.mjs), #183 겉의 조작 사전(dict.mjs), research/glossary/glossary.md', '', '원전'],
  ['S20', 'docs/adr/ADR-0036, ADR-0057 (요구 그래프)', '', '원전'],
].map(([id, title, url, kind]) => ({ id, title, url, kind }));

const nums = (() => { const V = VARIANTS.map(check), P = CASEPLANS.map(check); const all = [...V, ...P]; return { plans: all.length, pass: all.filter((r) => r.ok).length, doors: all.reduce((a, r) => a + r.doors, 0), furn: all.reduce((a, r) => a + r.furn, 0) }; })();
const bestV = [...EVAL].sort((a, b) => goodN(b.e) - goodN(a.e));
const C = (id, claim, source, locator, quote, grade, verifier = '') => ({ id, claim, source, locator, quote, grade, verifier });
const WF = 'research (WebFetch 로 열람, 요약 모델을 거친 본문)';
const claims = [
  C('C1', '에셔릭 주택(1961, 약 2,000 sq ft)은 상자를 둘로 나누고 사이에 복도와 계단을 두었으며, 부엌·욕실 같은 섬기는 부분이 부피의 약 3분의 1을 차지한다.', 'S1', '본문(평면 설명 문단)', 'The house is a box Kahn divided not quite equally into two more boxes', '2차자료', WF),
  C('C2', '피셔 주택(1960~67)은 약 7.8 × 7.8 m 와 8.7 × 7.2 m 의 두 상자를 45°로 맞대고, 합쳐 176 m²이며, 깊은 창가가 걸상과 선반이 된다.', 'S2', 'Plan and layout, Technical Information', 'The structure of the room must be evident in the room itself.', '2차자료', WF),
  C('C3', '트렌턴 목욕 시설(1955)은 정사각 방 넷을 열십자로 놓고 가운데 마당을 두었으며, 칸이 여기서 처음 섬기는 공간과 섬김받는 공간을 말했다.', 'S3', '본문 1~2문단', 'first articulated his notion of spaces serving and spaces served', '2차자료', WF),
  C('C4', '칸은 "방이 건축의 시작"이라고 했고 건물을 방들의 모임으로 보았다.', 'S15', '—', '', '추정'),
  C('C5', '팔라디오는 방의 꼴로 원, 정사각, 정사각의 대각선 길이, 정사각과 3분의 1, 2분의 1, 3분의 2, 두 정사각의 일곱을 든다.', 'S4', '제1권 21장, 27쪽', 'their length will be the diagonal line of the square', '원문확인', WF + ', 옛 철자 s 를 고쳐 적음'),
  C('C6', '팔라디오는 방을 현관과 홀 양쪽에 나눠 벽이 지붕 무게를 고루 받게 하라고 썼다(스캔이 흐려 문구는 확인 못함).', 'S4', '제1권 21장, 28쪽', '', '추정'),
  C('C7', '팔라디오는 부엌·창고·하인 방을 맨 아래층에 둔다고 적었다.', 'S4', '제2권 2장, 38~39쪽', '', '원문확인', WF),
  C('C8', '빌라 로톤다는 정사각 안에 가운데 둥근 홀과 네 현관을, 빌라 에모는 가운데 집과 양 날개 회랑을, 빌라 포스카리는 열십자 홀을 가진다.', 'S15', '—', '', '추정'),
  C('C9', '바르셀로나 파빌리온(1929)은 십자 기둥 격자 위 얇은 지붕과 엇갈린 벽으로 길을 좁히고 넓히며, 곧장 가로지르지 못하고 꺾어 돌게 했다.', 'S5', 'Description 절', 'an ideal zone of tranquillity', '2차자료', WF),
  C('C10', '판즈워스 주택(1951)은 띄운 두 판과 기둥, 비낀 심, 옷장 칸막이로, 벽돌 전원주택 안(1924)은 땅으로 뻗는 벽으로 평면을 만든다.', 'S15', '—', '', '추정'),
  C('C11', '호숫가의 작은 집은 한 칸 폭의 좁은 집이고 11 m 창이 호수를 향하며, 재단은 안이 좁은 면에 기능적으로 짜였다고 쓴다.', 'S7', 'Project 절', 'everything is organized on a limited surface in a highly functional way', '원문확인', WF),
  C('C12', '호숫가의 작은 집은 64 m², 16 × 4 m 이고 긴 변이 호숫가를 따르며, 하인 없는 노부부를 위해 1923~24년에 설계됐다.', 'S8', '본문(크기 문단)', 'designed for two elderly people without servants', '2차자료', WF),
  C('C13', '『건축을 향하여』의 "건축가에게 주는 세 가지 일깨움"은 부피, 면, 평면이고, 평면이 부피와 면을 낳는다고 본다.', 'S6', 'Three Reminders to Architects 절', '', '2차자료', WF),
  C('C14', '빌라 사보아는 경사로를 걷는 길로, 카바농(약 3.66 × 3.66 m)은 모뒬로르 몸 치수로 평면을 짰다.', 'S15', '—', '', '추정'),
  C('C15', 'E-1027 에는 쓰는 사람에게 맞춘 붙박이·가구 약 300 가지가 있고, 그레이는 감각이 시든 것을 근대 건축의 가난이라 했다.', 'S11', '본문 2~4문단', 'The poverty of modern architecture stems from the atrophy of sensuality.', '2차자료', WF),
  C('C16', 'E-1027 은 들어서는 눈길을 가리는 가림벽과 가구로 가른 큰 방을 가지며, 탕프 아 파이야·루 페루도 작은 방과 움직이는 가구로 짜였다.', 'S15', '—', '', '추정'),
  C('C17', '고아원(1960)은 두 크기 칸을 격자에 놓고 대각선 길 둘에 매달아 칸마다 바깥 자리를 주었고, 위계를 허무는 사이 자리가 많다.', 'S12', '본문', "a house must be like a small city if it's to be a real house", '2차자료', WF),
  C('C18', '고아원의 작은 칸은 약 3.36 m 이고, 손스베이크 파빌리온은 나란한 벽과 반원 벽감, 후베르투스 하우스는 작은 방 무리와 공용 자리로 짜였다.', 'S15', '—', '', '추정'),
  C('C19', '모리야마 주택(2002~05)의 상자들은 서로와 땅에 직각으로 놓이고 닿지 않으며, 상자마다 대개 쓰임 하나이고 사이에 뜰과 흙길이 있다.', 'S9', '첫 절', 'It is in the in-between that the type of life enabled by a house is truly molded.', '2차자료', WF),
  C('C20', 'Domus 는 상자를 A~J(H 없음) 아홉으로 적고, 방 이름은 허가를 위해 붙였다는 니시자와의 말을 전한다.', 'S10', '본문', '', '2차자료', WF),
  C('C21', '21세기 미술관은 둥근 판 안에 전시실 상자를 흩었고, 매화 숲의 집은 얇은 벽으로 가른 작은 방들이 구멍으로 서로 보인다.', 'S15', '—', '', '추정'),
  C('C22', '무라트살로 실험 주택은 ㄱ자 집과 손님 동·장작 헛간·바위가 안마당을 두르고, 안마당은 남·서로 열리며 가운데 불 자리가 있다.', 'S13', '본문(건물 설명)', "a combination of a protected architect's studio and an experimental centre", '원문확인', WF),
  C('C23', '빌라 마이레아는 ㄱ자 집과 마당(수영장·사우나)을, 세이나찰로 읍사무소는 돋운 안마당을 가진다.', 'S15', '—', '', '추정'),
  C('C24', '승효상의 "빈자의 미학"(1996)은 그의 건축 철학이 되었고, 그는 채우지 말고 비워 물려주는 것을 도시 설계의 핵심으로 말한다.', 'S14', '본문 마지막 문단', '채우려고 하지 말고 가능하면 많은 부분을 비워 놓아 물려주려고', '2차자료', WF),
  C('C25', '수졸당·수백당·웰콤 시티는 마당이나 빈 곳을 사이에 두고 방과 덩어리를 나눈다.', 'S15', '—', '', '추정'),
  C('C26', `그림의 평면 ${nums.plans}장(같은 집 7, 사례 9)은 문 ${nums.doors}개, 가구 ${nums.furn}개를 가지며 ${nums.pass}장이 문 폭·문 열림·통로·가구 치수 검사를 통과했다.`, 'S16', 'plan.mjs check(), plan.test.mjs', '', '원문확인', 'research (npm test)'),
  C('C27', `검사 기준값(문 폭 ${DOOR[0]}~${DOOR[1]} m, 통로 ${PASS} m, 침대 ${FURN.bed.short.join('~')} × ${FURN.bed.long.join('~')} m 등 가구 16종)은 카드가 준 값과 흔히 쓰는 치수이며 법령·표준을 열지 않았다.`, 'S15', 'plan.mjs FURN', '', '추정'),
  C('C28', `같은 집 일곱 갈래는 바람 일곱 가운데 ${bestV.map(({ m, e }) => `${m.title} ${goodN(e)}`).join(', ')} 개를 들어준다.`, 'S16', 'variants.mjs evaluate()', '', '원문확인', 'research (gen.mjs)'),
  C('C29', '책임자는 사람의 행위에서 시작하는 것이 결국 기능을 배치하는 일이고, 기능 유형과 관계 그래프가 그것 때문에 있다고 했다.', 'S17', 'ops/owner-notes.md 80줄', '결국은 기능을 배치하는 거 아니냐', '원문확인', 'research'),
  C('C30', '#196 은 평면 층위 액션을 실 놓기, 벽 세우기, 문 내기, 복도 잇기 넷으로 적고, 자리로 바라는 자리·실·벽 선·벽면*·문 자리·복도를 둔다.', 'S18', 'actions.json places, actions L1~L4', '', '원문확인', 'research'),
  C('C31', '#171 매스 조작 사전은 45 + 10 이름(흩어 놓기, 중정 파기, 둘러 놓기, 코어 내놓기, 벽 세우기 등)을, #183 은 겉의 조작 12 를, 용어집은 공간 연산 쪼개기·합치기·올리기를 적는다.', 'S19', 'ops.mjs OPS·OTHERS, dict.mjs ENTRIES, glossary.md 131~134줄', '', '원문확인', 'research'),
  C('C32', '요구 그래프 v0 의 변은 통행|인접 × 필수|선호|금지이고, ADR-0057 이 통과 금지(via)와 시선 금지를 더했다.', 'S20', 'ADR-0036 결정 9, ADR-0057 결정 1', '', '원문확인', 'research'),
];
const grades = ['원문확인', '2차자료', '추정'].map((g) => claims.filter((c) => c.grade === g).length);

const vsum = EVAL.map(({ m, e }) => `${m.title} ${goodN(e)}`).join(' · ');
const data = {
  id: 'R-2027-01-02-architect-plan-1',
  title: '건축가의 평면 만드는 법 ①: 기능이 바라는 자리를 평면이 어떻게 만드나, 아홉 곳',
  date: '2027-01-02',
  dept: 'research',
  issue: 202,
  summary: [
    '평면을 대하는 태도를 "먼저 붙드는 것"으로 일곱 갈래로 나눴다: 방, 칸, 벽, 길, 몸과 가구, 빈 곳, 사이. 아홉 곳 27채(집·작은 건물 22)를 같은 칸과 자리 표로 적었다.',
    '아홉 채를 시작 → 조작 → 문·창·가구 세 단계로 다시 그리고 관계 그래프를 옆에 두었다. 같은 작은 집을 일곱 갈래로 풀었고, 바람 일곱을 들어주는 수가 갈래마다 다르다(' + vsum + ').',
    `평면 ${nums.plans}장의 문 ${nums.doors}개·가구 ${nums.furn}개를 문 폭 0.8~0.9, 문 열림 호, 0.9 m 통로, 가구 치수로 스크립트 검사했다(모두 통과, 틀린 배치를 잡는 시험 다섯).`,
    '평면 조작 이름 후보 12 가운데 6 은 이미 있는 이름(#171, #196, 용어집)과 같고 6 은 새 이름(섬기는 띠 놓기, 문줄 세우기, 벽 흩어 놓기, 길 꿰기, 가구로 가르기, 사이 두기).',
    `등급: 원문확인 ${grades[0]} / 2차자료 ${grades[1]} / 추정 ${grades[2]}`,
  ],
  abstract: `책임자는 사람의 행위에서 시작한다는 말이 결국 기능을 배치하는 일이고, 기능 유형과 관계 그래프를 짜는 것도 그것 때문이라고 했다[C29]. 이 카드는 매스·입면·단면에 이어 평면을 같은 방식으로 뜯어본다. 평면을 종류로 나누지 않고, 건축가가 평면에서 가장 먼저 붙드는 것으로 나눠 일곱 갈래를 얻었다: 방(칸), 칸(팔라디오), 벽(미스), 길(르 코르뷔지에), 몸과 가구(그레이), 빈 곳(알토, 승효상), 사이(반 에이크, SANAA). 아홉 곳의 대표작 27채를 시작·조작의 차례·까닭·자리로 적고, 곳마다 한 채를 시작 → 조작 → 문·창·가구의 세 단계로 다시 그려 관계 그래프와 나란히 놓았다. 같은 작은 집 하나를 일곱 갈래로 풀어 보니, 같은 바람(옆에, 떨어져, 보이게, 거쳐서)이 갈래마다 다른 자리가 되었다. 칸에서 "옆에"는 문줄이 되고, 빈 곳에서 "떨어져"는 마당 건너편이 되며, 사이에서는 바깥 뜰이 복도를 대신한다. 그림의 문과 가구는 모두 스크립트로 검사했다. 결론은 셋이다. 갈래는 바람을 자리로 옮기는 규칙의 묶음이다. 평면 조작의 반은 이미 있는 이름으로 적히고, 새 이름 여섯은 주로 실 사이(띠, 문줄, 사이)와 가구에 있다. 평면은 매스·단면·구조에서 자리를 받고 실·벽면·창 자리를 내놓지만, 방과 구조가 한 몸인 갈래에서는 주고받는 쪽이 "서로"다.`,
  questions: [
    '건축가는 평면을 무엇으로 보고 무엇에서 시작하나?',
    '관계 그래프의 바람(옆에, 떨어져, 보이게, 거쳐서)이 평면에서 어떤 자리가 되나?',
    '평면은 매스·구조·입면에서 무엇을 받고 무엇을 내놓나?',
  ],
  method: '아홉 곳은 평면이 설계를 이끈다고 알려진 곳 가운데, 평면을 대하는 태도가 서로 다르도록 골랐다(국내 한 곳 포함). 곳마다 대표작 하나 이상을 사무소·재단 누리집이나 잡지·백과 글로 WebFetch 해 읽었다(14쪽). 재단·원전 쪽(팔라디오 영역본, 르 코르뷔지에 재단, 알토 재단)만 원문확인으로, 잡지·백과·해설은 2차자료로, 읽지 못한 채는 기억으로 적어 추정으로 두었다. 평면은 원본 도면을 옮기지 않고, 글로 확인한 치수와 기억에서 우리 폴리곤(plan.mjs 의 벽 축선·두께, 문·창·트임, 실, 가구)으로 다시 그렸다. 같은 집 일곱 갈래(variants.mjs)는 같은 방 목록과 바람으로 그렸고, 바람을 들어주는지는 문·트임으로 이어진 실의 그래프에서 셈했다. 문·가구 검사(check)는 문 폭, 문 열림 호(부채꼴)와 가구의 겹침, 문 열림 호와 벽, 가구 치수, 그리고 바닥을 5 cm 칸으로 나눠 지름 0.9 m 원이 문 앞에서 가구 앞까지 가는지를 본다. 자리 이름은 #196 의 것을 맞춰 썼다.',
  sources: S,
  claims,
  sections: [
    { title: '1. 왜 평면을 태도로 읽나', body: [
      '입면은 요소나 지역이 아니라 건축가가 대하는 태도로 나눴고, 책임자가 그 방식을 골랐다. 평면도 종류(복도형, 홀형 같은)로 나누면 건물을 분류할 수는 있어도 "이 바람을 어디에 놓나"에는 답하지 못한다. 그래서 건축가가 평면에서 **먼저 붙드는 것**, 곧 다른 모든 것이 맞춰 가는 첫 요소로 나눴다.',
      '책임자의 말로 바꾸면 평면은 기능을 배치하는 일이다[C29]. 우리 말로는 기능이 자리를 바라고 형태가 자리를 내놓으며, 배치는 그 짝짓기다. 갈래는 이 짝짓기를 하는 규칙의 묶음으로 읽는다.',
      { figure: 'F1' },
    ] },
    { title: '2. 일곱 갈래: 건축가는 평면을 무엇으로 보나', body: [
      '일곱 갈래는 실제 말과 작품에서 나왔다. 칸은 방의 구조가 방에 드러나야 한다고 했고 섬기는 공간과 섬김받는 공간을 갈랐다[C2, C3]. 팔라디오는 방의 꼴을 비례 일곱으로 정했다[C5]. 미스는 벽을 엇갈려 놓아 길을 꺾었다[C9]. 르 코르뷔지에는 긴 창을 따라 좁은 면을 짰다[C11]. 그레이는 가구 약 300 가지를 쓰는 사람에 맞췄다[C15]. 알토는 담으로 안마당을 먼저 둘렀고[C22], 승효상은 비움을 말한다[C24]. 반 에이크는 집이 작은 도시 같아야 한다고 했고, 니시자와는 사이에서 삶이 빚어진다고 했다[C17, C19].',
      '갈래를 가른 기준은 하나다. 두 갈래가 같은 것을 먼저 붙들면 합쳤다. 빈 곳과 사이는 둘 다 방 밖의 자리를 다루지만, 빈 곳은 마당 하나를 가운데 두고 방이 두르고(구심), 사이는 방을 흩고 그 틈을 길로 쓴다(원심). 그래서 나눴다. 벽과 길도 비슷해 보이지만, 벽은 한 칸 안에서 벽 하나하나의 자리를 먼저 정하고 길은 걷는 차례를 먼저 정한다.',
      { table: attTable },
      '표의 오른쪽 넷은 같은 바람이 갈래마다 어떤 자리가 되는지 적은 것이다(우리 해석). 이것이 질문 2의 답이고 4절의 그림이 그 예다.',
    ] },
    { title: '3. 아홉 곳 27채', body: [
      '27채 가운데 22채가 집이나 작은 건물이다. 시작은 대개 한 가지이고, 조작은 둘에서 넷이다. 까닭은 갈래마다 다르지만 늘 사람의 행위(잠, 먹기, 보기, 걷기)와 닿아 있다[C1~C25].',
      { table: caseTable },
      '**자리 표**, 곧 조작마다 받는 자리·하는 일·내놓는 자리·말을 적은 표로 모으면, 평면 조작이 받는 자리는 바깥 층위(대지, 단면의 바닥판, 구조의 격자)에서 오는 것과 실 둘이 서로 내주는 것으로 갈린다. 뒤의 것은 주고받는 쪽을 가릴 수 없어 "서로"로 적었다.',
      { table: placeTable },
      { h3: '아홉 채를 세 단계로' },
      '곳마다 한 채를 시작 → 조작 → 문·창·가구로 다시 그리고, 넷째 칸에 관계 그래프를 두었다. 첫 칸만 봐도 갈래가 보이도록, 시작 칸에는 그 갈래가 먼저 붙드는 것만 그렸다.',
      ...CASEFIGS.flatMap((f) => [{ figure: f.id }]),
    ] },
    { title: '4. 같은 바람, 다른 자리: 같은 집을 일곱 갈래로', body: [
      '같은 작은 집(현관, 거실·식당, 부엌, 침실 둘, 욕실, 남쪽 마당)에 바람 일곱을 주었다[F2]. 옆에 셋, 떨어져 둘, 보이게 하나, 거쳐서 하나다.',
      { figure: 'F2' },
      '일곱 갈래로 풀면 같은 바람이 다른 자리가 된다. 방 갈래는 섬기는 띠를 사이에 둬 침실을 거실에서 떼고, 칸 갈래는 같은 칸을 문줄로 이어 침실이 거실 옆방이 된다. 벽 갈래는 한 칸 안에서 벽 뒤를 "떨어져"로 삼는다[F12].',
      { figure: 'F12' },
      '길 갈래는 긴 창을 따라가는 길 위에 방을 정거장처럼 두고, 몸과 가구 갈래는 옷장 두 줄로 침실을 가르고 가림벽으로 현관을 가린다[F13].',
      { figure: 'F13' },
      '빈 곳 갈래는 마당 건너편을 "떨어져"로, 마당을 "보이게"로 쓰고, 사이 갈래는 현관과 복도를 없애고 바깥 뜰을 길로 쓴다[F14].',
      { figure: 'F14' },
      { table: evalTable },
      `바람 일곱 가운데 ${[...new Set(EVAL.map(({ e }) => goodN(e)))].sort((x, y) => y - x).map((n) => `${n}개를 들어준 것은 ${EVAL.filter(({ e }) => goodN(e) === n).map(({ m }) => m.title).join('·')}`).join(', ')}이다[C28]. 못 들어준 바람이 곧 그 갈래의 성격이다. 칸은 엔필레이드 때문에 "떨어져"를, 사이는 현관이 없어 "거쳐서"를, 빈 곳은 마당 쪽 문 때문에 "거쳐서"를 잃는다. 우리 말로 바꾸면, 갈래는 바람마다 무게를 달리 매기는 규칙이고, 같은 요구 그래프에서 다른 평면이 나오는 까닭이다.`,
    ] },
    { title: '5. 평면이 받고 내놓는 것', body: [
      '평면은 대지의 남은 땅과 길 변, 매스의 몸과 옆면, 단면의 바닥판, 구조의 격자 선과 기둥 점을 받는다. 내놓는 것은 실과 벽면(가구가 받음), 방이 바라는 창 자리(입면이 받음), 벽 선이다[F16, C30].',
      { figure: 'F16' },
      '갈래에 따라 받는 쪽이 바뀐다. 미스와 르 코르뷔지에는 기둥 점을 받아 벽을 구조에서 풀어 주고[C9, C13], 칸과 팔라디오는 방과 구조가 한 몸이라 벽 선을 구조와 "서로" 주고받는다[C3, C5]. 빈 곳 갈래는 매스 조작(중정 파기)이 내놓은 뜰을 그대로 받고, 사이 갈래는 매스 조작(흩어 놓기)의 덩어리 사이 틈을 길로 받는다. #196 에서 아무도 받지 않던 바깥 자리(뜰, 덩어리 사이 틈)를 평면의 두 갈래가 받는다는 뜻이다[C30].',
      { note: '아무도 받지 않은 자리: 문줄*(칸)과 긴 창*(길)은 입면이 받아야 하는데 입면 사전(#183)에 받는 칸이 없다. 받을 자리를 못 찾은 조작: 가구로 가르기*는 벽 선을 내놓지만 #196 에서 벽 선은 실 놓기만 내놓는다.' },
    ] },
    { title: '6. 평면 조작의 이름', body: [
      '평면 조작 이름 후보 12 가운데 6 은 이미 있는 이름으로 적힌다[C30, C31]. 새 이름 여섯은 실 사이(섬기는 띠, 문줄, 사이)와 가구(가구로 가르기), 벽(벽 흩어 놓기), 길(길 꿰기)에 있다.',
      { table: nameTable },
      '우리 말로 바꾸면, 매스 사전의 동사(흩어 놓기, 중정 파기, 둘러 놓기)는 평면 층위에서도 그대로 쓰이고, 평면에 고유한 것은 실과 실의 관계를 만드는 조작이다. 이것은 요구 그래프의 변 종류(통행, 인접, 시선, 통과 금지)와 거의 일대일로 닿는다[C32].',
    ] },
    { title: '7. 문과 가구가 실제로 쓸 수 있게 놓였나', body: [
      `그림의 평면 ${nums.plans}장을 모두 검사했다[C26]. 기준은 문 폭 ${DOOR[0]}~${DOOR[1]} m, 문 열림 호가 가구·벽에 닿지 않음, 문 앞과 가구 앞 사이 ${PASS} m 통로, 가구 16종의 실제 치수다[C27]. 처음 그린 안에서는 문 열림이 식탁·샤워·침대와 부딪치거나, 욕실에서 변기 앞이 좁거나, 옷장 끝이 통로를 막는 곳이 마흔 곳 넘게 나왔고 모두 고쳤다.`,
      { figure: 'F15' },
      { table: checkTable },
      'plan.test.mjs 는 그림의 평면이 모두 통과하는지와 함께, 문 폭 1.0 m, 문 열림에 놓인 옷장, 침대 앞 0.78 m, 0.8 m 너비 침대, 책장이 막은 방을 검사가 잡는지 본다. 통로 검사는 5 cm 칸과 원 근사라 대각선 방향에서 몇 cm 어긋날 수 있다.',
    ] },
  ],
  conclusion: [
    '1) 평면을 대하는 태도는 "먼저 붙드는 것"으로 일곱 갈래(방, 칸, 벽, 길, 몸과 가구, 빈 곳, 사이)로 나뉘고, 갈래는 같은 바람을 다른 자리로 옮기는 규칙의 묶음이다. 같은 집에서도 들어주는 바람의 수와 종류가 갈래마다 달랐다. 그래서 우리에게: 태도를 요구 그래프 위의 "바람 → 자리" 번역표로 적으면, 사람이 말한 태도에서 평면 후보를 고르는 일(#199)과 같은 꼴이 된다(decisions.md 가).',
    '2) 평면 조작 12 가운데 6 은 이미 있는 이름이고, 새 이름 여섯은 실 사이와 가구에 몰린다. 그래서 우리에게: 평면 조작은 매스 사전과 한 사전에 두되(D-279 와 같은 방식), 실과 실의 관계를 만드는 조작(띠, 문줄, 사이)은 요구 그래프의 변 종류와 짝지어 적으면 된다(decisions.md 나).',
    '3) 평면은 매스·단면·구조에서 자리를 받고 실·벽면·창 자리를 내놓지만, 방과 구조가 한 몸인 갈래에서는 주고받는 쪽이 "서로"다. 그리고 #196 에서 아무도 받지 않던 뜰과 덩어리 사이 틈을 평면의 빈 곳·사이 갈래가 받는다. 그래서 우리에게: 자리 표의 "서로"는 빈칸이 아니라 값으로 두는 것이 맞다(decisions.md 다). 남은 일은 사례 평면을 원문 도면으로 다시 그리는 것과, 여러 층 평면(계단·코어)을 같은 검사로 보는 것이다.',
  ],
  limitations: [
    '27채 가운데 원전·재단 쪽을 직접 읽은 것은 팔라디오 원문, 르 코르뷔지에 재단, 알토 재단의 셋뿐이다. 나머지는 잡지·백과·해설(2차자료)이나 기억(추정)이다. 표에서 근거가 추정인 칸은 확인하지 않았다.',
    '접속 불가 또는 허락을 받지 못해 열지 못한 곳: ArchDaily "Louis Kahn\'s Society of Rooms", Wikipedia E-1027 쪽, Wikipedia Villa Mairea 쪽. 그래서 칸의 "방" 말과 E-1027 평면, 빌라 마이레아는 기억(추정)으로 적었다.',
    '아홉 채의 평면은 원본 도면을 보지 않고 글의 치수와 기억으로 다시 그린 도식이다. 특히 수졸당은 "비움"의 말로 그린 것이라 실제 평면과 다를 수 있다. 모리야마 주택의 상자 수는 출처마다 다르다(열 / 아홉).',
    '팔라디오 영역본의 제1권 21장 28쪽은 스캔이 흐려 대칭 문구를 확인하지 못했다(C6 추정).',
    '검사 기준값은 카드가 준 값과 흔히 쓰는 치수이며 건축법·KS 원문을 열지 않았다. 통로 검사는 5 cm 칸 근사이고, 문짝 두 개가 서로 부딪치는 것과 휠체어 회전 반경은 보지 않았다.',
    '같은 집 일곱 갈래의 바람 평가는 문·트임으로 이어진 그래프만 본다. 소리, 볕, 시선의 실제 거리는 재지 않았다.',
  ],
  next: [
    '#202 ② 원문 도면으로 다시 그리기: 이번 아홉 채 가운데 추정이 많은 넷(에셔릭, 판즈워스, E-1027, 수졸당)을 원문 도면이나 도록 쪽을 보고 다시 그리고, 갈래의 시작 칸이 맞는지 확인한다. 같은 갈래의 다른 곳(예: 방 갈래에 로스, 빈 곳 갈래에 한옥 ㅁ자집)도 한 채씩 더한다.',
    '#202 ③ 여러 층 평면과 계단·코어: 근생(#172 B3) 한 채의 층마다 평면을 일곱 갈래 중 근생에 맞는 셋(방, 칸, 벽)으로 풀고, 계단·코어·화장실을 같은 문·가구·통로 검사로 본다.',
  ],
  figures: FIGS,
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1));
console.log('data.json', FIGS.length, '도판', claims.length, '주장', grades.join('/'));
