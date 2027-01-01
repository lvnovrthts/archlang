#!/usr/bin/env node
// #186 도판과 본문을 만들어 data.json 을 쓴다. node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shapes, check, stair, SUN, RULE, r2, slab } from './sec.mjs';
import { OPS, MAP } from './ops.mjs';
import { VARIANTS, measure, BW } from './remake.mjs';
import { CASES } from './cases.mjs';
import { FORMS } from '../2026-12-21-section-forms/forms.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const letters = 'abcdefgh';

// ---- F2, F3: 조작 사전 (같은 상자) ----
const opPanel = (o, i) => ({ title: o.name, width: 16, height: 19, shapes: shapes(o.build(), 2, 3.2) });
const F2 = { id: 'F2', view: 'section', units: 'm', wide: true, panels: OPS.slice(0, 4).map(opPanel),
  caption: '조작 사전 ①: 층과 바닥의 높이를 바꾸는 넷. 모두 같은 상자(깊이 12 m, 층 높이 3.6 m, 3층)의 남북 단면이고 왼쪽이 남쪽이다. 파란 칸이 조작으로 바뀐 곳, 사람은 1.7 m, 치수는 층 높이 또는 맑은 높이다. (a) 기준: 그대로 쌓기. (b) 이중 층고: 앞쪽 바닥 한 장을 뺀다. (c) 스킵 플로어: 앞뒤 묶음을 반 층(1.8 m) 어긋나게 놓고 짧은 계단으로 잇는다(뒤 → 앞 계단은 평면에서 옆 줄이라 그리지 않았다). (d) 라움플란: 낮은 현관(맑은 높이 3.05), 큰 방(4.55), 큰 방을 내려다보는 가운데 방(2.15)이 맞물린다. 계단은 모두 단 높이·디딤판·계단판 두께·머리 높이를 스크립트로 검사했다(부록). 치수는 예시이고 추정이다 [C1, C27, C30].' };
const F3 = { id: 'F3', view: 'section', units: 'm', wide: true, panels: OPS.slice(4).map(opPanel),
  caption: '조작 사전 ②: 땅·길·빛을 바꾸는 넷. 같은 상자, 같은 표기. (a) 필로티: 1층 몸통을 비우고 계단실만 남긴다. (b) 반지하·선큰 마당: 몸통을 1.5 m 내리고 앞을 파 마당을 만든다(옅은 선이 기준 상자). (c) 계단식 바닥: 바닥이 단 높이 0.45 m, 깊이 0.9 m 의 객석이 되어 위층에 닿는다(걷는 계단은 평면에서 옆 줄). (d) 지붕 들기·고측창: 뒤쪽 지붕을 1.2 m 들어 남향 띠창을 낸다. 화살표는 겨울 해가 드는 방향이다 [C3, C6, C24, C30].' };

// ---- F1: 아홉 곳 × 조작 짝 (diagram) ----
const F1 = (() => {
  const sh = [], cols = OPS.map((o) => o.key), cw = 2.6, rh = 1.1, x0 = 7, top = MAP.length * rh + 2.6;
  OPS.forEach((o, j) => sh.push({ kind: 'text', at: [x0 + j * cw + cw / 2, top - 0.6], text: ['쌓기', '이중층고', '스킵', '라움플란', '필로티', '반지하', '계단식', '지붕들기'][j], size: 's' }));
  MAP.forEach(([who, ks], i) => {
    const y = top - 1.6 - i * rh;
    sh.push({ kind: 'text', at: [0.2, y], text: who, size: 's', anchor: 'start' });
    sh.push({ kind: 'polyline', points: [[0, y - rh / 2], [x0 + cols.length * cw, y - rh / 2]], role: 'grid' });
    ks.forEach((k, n) => { const j = cols.indexOf(k); sh.push({ kind: 'circle', at: [x0 + j * cw + cw / 2, y], r: n === 0 ? 0.36 : 0.22, role: n === 0 ? 'zone' : 'mass' }); });
  });
  return { id: 'F1', view: 'diagram', width: x0 + cols.length * cw + 0.2, height: top, shapes: sh,
    caption: '건축가 아홉 곳(행)이 주로 쓰는 단면 조작(열). 큰 파란 원은 그 곳의 대표 조작, 작은 회색 원은 함께 쓰는 조작이다. 표 3절의 27채에서 우리가 읽어 낸 짝이며 해석이다 [C1~C26].' };
})();

// ---- F4: 계단 검사 ----
const F4 = (() => {
  const els = OPS[0].build(), s = els.find((e) => e.t === 'stair'), res = check(els)[0];
  const k = Math.floor((3.6 - 0.25 - RULE.head) / s.r), nx = s.x0 + (k - 1) * s.tread + 0.02, nz = s.z0 + k * s.r;
  const near = els.filter((e) => ['slab', 'stair', 'wall', 'ground', 'roof'].includes(e.t) || (e.t === 'person' && e.x > 5));
  const extra = [
    { t: 'dim', p: [[s.x0 + 2 * s.tread, s.z0 + 3 * s.r], [s.x0 + 3 * s.tread, s.z0 + 3 * s.r]], off: 0.35, text: `T ${s.tread}` },
    { t: 'dim', p: [[s.x0 + 3 * s.tread, s.z0 + 3 * s.r], [s.x0 + 3 * s.tread, s.z0 + 4 * s.r]], off: -0.35, text: `R ${r2(s.r)}` },
    { t: 'dim', p: [[nx, nz], [nx, 3.6 - 0.25]], off: -0.4, text: `머리 ${r2(3.6 - 0.25 - nz)}` },
    { t: 'text', at: [8.9, 1.0], text: `계단판 ${s.w}` },
    { t: 'text', at: [9.6, 4.6], text: '위층 판에 물림' },
  ];
  const sh = shapes([...near, ...extra].filter((e) => !(e.t === 'person')), -4.6, 0.8).filter((q) => (q.points || [q.at]).every(([x, y]) => x > -0.5 && x < 8.6 && y > -0.5 && y < 6.6) || q.kind === 'polygon');
  const clip = sh.map((q) => q.kind === 'polygon' ? { ...q, points: q.points.map(([x, y]) => [Math.max(0, Math.min(8.2, x)), Math.max(0, Math.min(6.4, y))]) } : q);
  return { id: 'F4', view: 'section', units: 'm', width: 8.2, height: 6.4, shapes: clip, res,
    caption: `계단 검사 한 줄(그림 F2 (a) 의 1층 → 2층 계단을 크게). 단 ${res.n}개, 단 높이 R ${res.r} m, 디딤판 T ${res.tread} m, 2R+T ${res.blondel} m, 계단판 두께 ${res.waist} m(디딤 모서리 선에 수직), 가장 낮은 머리 높이 ${res.head} m. 위층 판에는 머리 높이 2.1 m 를 지키는 가장 짧은 구멍을 뚫었고, 계단판 밑면은 위층 판 밑면보다 낮은 데서 판 끝에 물린다. 기준값은 기억에 기댄 것이다(R ≤ 0.20, T ≥ 0.24, 머리 높이 ≥ 2.1, 2R+T 0.60~0.66) [C28, C29].` };
})();

// ---- F5, F6: B3 의 안 다섯 ----
const M = VARIANTS.map(measure);
const sun = SUN.동지, tan = Math.tan((sun * Math.PI) / 180);
const F5 = { id: 'F5', view: 'section', units: 'm', wide: true, panels: M.map((m, i) => ({ title: m.name, width: 21, height: 20.5,
  shapes: [...shapes(m.els, 2.5, 3.2, { litSegs: m.winSegs }), { kind: 'arrow', points: [[2.5 - 1.5 + 0, 3.2 + 14.5], [2.5 - 1.5 + 6, 3.2 + 14.5 - 6 * tan]], role: 'accent' }] })),
  caption: `#172 의 B3(압구정 근린생활시설, 땅 284.3 m²)을 남북으로 자른 단면. 왼쪽이 도로(남쪽)이고, 몸통 북쪽 끝은 정북 일조 사선(높이 10 m 까지 1.5 m, 그 위는 높이의 절반)에 맞춰 층마다 물러난다. 파란 굵은 선은 동지 남중(해 높이 ${sun}°) 때 직달 볕이 닿는 실내 바닥, 왼쪽 위 화살표가 해의 방향이다. 남쪽은 트였고 유리, 북쪽 벽은 막혔다고 가정했다. (a) 보통 매스. (b) 1층을 5.4 m 로 높여 앞을 두 층 높이, 뒤에 메자닌. (c) 앞뒤 반 층 어긋남. (d) 뒤쪽에 1.4 m 보이드와 천창. (e) 1.5 m 내린 반지하와 선큰 앞마당. 계단은 모두 검사를 통과했다 [C31~C35].` };

const F6 = (() => {
  const sh = [], bw = 1.1, gap = 4.4, sx = 0.012, sy = 0.06;
  M.forEach((m, i) => {
    const x = 1 + i * gap;
    const g = m.gfa * sx, w = m.winterM2 * sx;
    sh.push({ kind: 'polygon', points: [[x, 1], [x + bw, 1], [x + bw, 1 + g], [x, 1 + g]], role: 'mass' });
    sh.push({ kind: 'polygon', points: [[x + bw + 0.2, 1], [x + 2 * bw + 0.2, 1], [x + 2 * bw + 0.2, 1 + w], [x + bw + 0.2, 1 + w]], role: 'zone' });
    sh.push({ kind: 'text', at: [x + bw / 2, 1.4 + g], text: `${m.gfa}`, size: 's' });
    sh.push({ kind: 'text', at: [x + 1.5 * bw + 0.2, 1.4 + w], text: `${m.winterM2}`, size: 's' });
    sh.push({ kind: 'text', at: [x + bw + 0.1, 0.4], text: `(${letters[i]}) ${m.levels}개 층 · ${m.height} m`, size: 's' });
  });
  sh.push({ kind: 'polyline', points: [[0.6, 1], [M.length * gap + 0.6, 1]], role: 'cut' });
  return { id: 'F6', view: 'diagram', width: M.length * gap + 1, height: 9.6, shapes: sh,
    caption: '안 다섯의 연면적(회색, m²)과 동지 남중에 볕이 닿는 바닥 넓이(파랑, m²). 아래 글은 바닥 높이의 가짓수와 지붕 높이다. 연면적은 층마다 바닥 끝에서 끝까지 × 몸통 너비 14.1 m 이고 계단 구멍은 빼지 않았다. 다만 보이드는 뺐고, 스킵 플로어는 앞뒤 사이 계단 틈(2.1 m)을 바닥에 넣지 않았다. 해 계산과 연면적은 모두 단면 하나로 어림한 것이다 [C31~C35].' };
})();

// ---- 표 ----
const caseTable = { caption: '아홉 곳 × 대표작 셋. "시작"은 단면이 무엇에서 출발하나, "조작의 차례"는 우리가 읽은 차례다. 집·작은 건물은 ★. 근거가 추정인 칸은 기억이며 확인하지 않았다.',
  head: ['곳', '건물', '해', '쓰임·규모', '시작', '조작의 차례', '까닭', '층 높이와 바닥의 관계', '매스에 드러나나', '근거·등급'],
  rows: CASES.map((c) => [c[0], (c[10] ? '★ ' : '') + c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9]]) };
const opTable = { caption: '조작 여덟과 #101 의 단면 형식 이름(15개)의 대조. "모자람"은 #101 목록에 없는 이름이다(넣자는 제안, 결정 아님).',
  head: ['조작(이 보고서)', '#101 이름', '까닭(주로)', '쓰는 곳(F1)', '근생 300 m² 에서'],
  rows: OPS.map((o) => [o.name, o.in101 ? `${o.in101}${FORMS.includes(o.in101) ? '' : ' (없음)'}` : '모자람', o.why, MAP.filter(([, ks]) => ks.includes(o.key)).map(([w]) => w).join(', '),
    { stack: '기본', double: '된다: 1층 상점·카페(층 수 하나를 쓴다)', skip: '된다: 경사 땅, 앞뒤 높이 차', raum: '작은 집에 맞음, 근생은 임대 면적 손해', pilotis: '주차로 이미 흔함', sunken: '된다: 층 수와 사선 여유를 얻음', terrace: '어렵다: 면적을 먹음(카페 계단석 정도)', clerestory: '된다: 맨 위층만, 사선 쪽 지붕과 맞음' }[o.key]]) };
const missing = [
  ['라움플란(높이가 다른 방 맞물림)', '로스, 후지모토, 김수근', '#101 의 "스킵 플로어"는 두 묶음의 반 층 어긋남이고, 방마다 다른 높이를 맞물리는 것은 적지 못한다'],
  ['흩어진 판(작은 판 여럿을 반 층 이하로)', '후지모토(하우스 NA), 니시자와(가든 앤드 하우스)', '바닥이 가구·계단이 되는 높이 차(0.4~1.8 m)'],
  ['움직이는 바닥', 'OMA(보르도 주택)', '층 사이를 오가는 바닥. 단면이 시간에 따라 바뀐다'],
  ['계단참 방', '아틀리에 바우와우', '계단참이 3~10 m² 방이 된다'],
  ['맞물린 복층', '르 코르뷔지에(유니테)', '두 세대가 복도 둘레로 L 자로 맞물린다'],
  ['껍질 속 껍질', '후지모토(하우스 N), 아이레스 마테우스(알렝케르)', '#101 "방 안의 방"과 비슷하나 바깥 껍질이 지붕 없는 담이거나 여러 겹이다'],
];
const missTable = { caption: '#101 목록에 모자란 단면 이름 후보(우리 제안).', head: ['후보 이름', '나온 곳', '왜 따로 두나'], rows: missing };
const remTable = { caption: `B3 안 다섯의 수치. 볕은 서울 북위 37.57° 남중 때의 단면 계산(동지 ${SUN.동지}°, 춘추분 ${SUN.춘추분}°)으로, 실내 바닥 길이 가운데 직달 볕이 닿는 몫이다.`,
  head: ['안', '조작', '바닥 높이 가짓수', '연면적(m², 어림)', '기준 대비', '지붕 높이(m)', '동지 볕 몫', '춘추분 볕 몫', '동지 볕 바닥(m²)'],
  rows: M.map((m) => [m.name, m.op, String(m.levels), String(m.gfa), `${m.gfa >= M[0].gfa ? '+' : ''}${Math.round((100 * (m.gfa - M[0].gfa)) / M[0].gfa)}%`, String(m.height), `${m.winter}%`, `${m.equinox}%`, String(m.winterM2)]) };
const allStairs = [...OPS.flatMap((o) => check(o.build()).map((r) => ({ where: o.name, ...r }))), ...M.flatMap((m) => m.stairs.map((r) => ({ where: `B3 ${m.name}`, ...r })))];
const stairTable = { caption: `계단 ${allStairs.length}줄의 검사 결과. 모두 통과해야 그림에 넣었다.`, head: ['그림', '단 수', 'R', 'T', '2R+T', '계단판', '머리 높이', '결과'],
  rows: allStairs.map((s) => [s.where, String(s.n), String(s.r), String(s.tread), String(s.blondel), String(s.waist), s.head == null ? '위에 없음' : String(s.head), s.ok ? '통과' : s.bad.join('; ')]) };
if (!allStairs.every((s) => s.ok)) throw new Error('계단 검사 실패: ' + JSON.stringify(allStairs.filter((s) => !s.ok)));

const pct = (k) => M.find((m) => m.key === k);
const V = M.reduce((o, m) => ({ ...o, [m.key]: m }), {});

// ---- 본문 ----
const W = 'research (WebFetch 로 열람, 요약 모델을 거친 본문)';
const c = (id, claim, source, locator, quote, grade) => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : W });
const claims = [
  c('C1', 'ArchDaily 는 라움플란을 서로 다른 높이와 천장 높이의 방들이 관계를 맺는, 3차원에서 설계하는 방식으로 설명하고 뮐러 주택(프라하, 1928~1930)을 예로 든다.', 'S1', '본문 1~2문단', 'Raumplan is a way of designing from a three-dimensional perspective', '2차자료'),
  c('C2', '몰러 주택과 루퍼 주택도 방마다 바닥·천장 높이를 달리해 맞물린 로스의 라움플란 주택이며, 겉은 닫힌 상자에 가깝다.', 'S14', '—', '', '추정'),
  c('C3', '빌라 사보아는 필로티 위 상자를 가운데 경사로가 잇고 옥상 정원으로 끝나며, 빌라 라 로슈는 여러 층 높이 홀과 화랑 경사로를 가진다.', 'S14', '—', '', '추정'),
  c('C4', '마르세유 유니테는 18층, 337세대이며 대부분이 한쪽 끝에 두 층 높이 거실을 둔 복층 세대다. 1947~1952년에 지었다.', 'S2', '개요, Design 절', 'Most of the 337 apartments are arranged as 2-storey duplexes', '2차자료'),
  c('C5', '유니테의 두 세대는 가운데 복도 둘레로 맞물리고, 복도("안 거리")는 세 층마다 긴 축을 따라 난다. 몸통은 필로티 위에 있고 옥상은 공용 마당이다.', 'S2', 'Design 절', '', '2차자료'),
  c('C6', '쿤스트할 대지는 둑길과 뮤지엄파크 사이에 약 6 m 높이 차가 있고, OMA 는 이를 써서 경사로·객석·전시실이 이어 도는 고리를 만들었다(1992).', 'S3', '본문 앞부분', '', '2차자료'),
  c('C7', '쿤스트할은 공공 경사로와 차 길이 건물을 곧게 가로지른다.', 'S3', '도입 문단', 'a public ramp and a service road cut straight through it', '2차자료'),
  c('C8', 'OMA 는 보르도 주택을 세 집으로 설명한다: 언덕에 판 동굴 같은 아래층, 반은 안 반은 밖인 유리 방, 아이들과 부부로 나뉜 위층.', 'S4', '프로젝트 설명', '', '원문확인'),
  c('C9', '보르도 주택의 가운데는 세 층 사이를 자유롭게 오가는 3 × 3.5 m 승강 바닥이다.', 'S4', '프로젝트 설명', 'a 3x3.5m elevator platform that moves freely between the three floors', '원문확인'),
  c('C10', '에듀카토리움은 바닥 판이 접혀 객석과 지붕이 되고, 더블 하우스는 두 집의 층 경계가 엇갈리며, 하노버 네덜란드관은 서로 다른 풍경의 층을 쌓았다.', 'S14', '—', '', '추정'),
  c('C11', '빌라 VPRO 의 바닥 판은 접히고 뒤집혀 계단처럼 흐르며, 건축가는 이를 르 코르뷔지에의 자유 평면에 짝지은 "자유 단면"으로 내세웠다.', 'S5', '본문', 'All the floor plates are flipped and folded into cascading stairways', '2차자료'),
  c('C12', '빌라 VPRO 는 50 × 50 m 의 깊은 평면을 위에서 뚫어 마당과 여러 층 아트리움으로 볕을 들였고, 약 10,000 m² 다.', 'S5', '본문', '', '2차자료'),
  c('C13', '하우스 NA 는 땅 53.77 m², 연면적 84.91 m² 에 2~7.5 m² 판 21장을 서로 반 층 이하 차이로 걸었다(2011).', 'S6', '개요, 본문', 'only half a storey or less from the next', '2차자료'),
  c('C14', '하우스 NA 의 건축주는 집 안에서 유목민처럼 살기를 바랐고, 후지모토는 가지마다 다른 자리인 나무의 상을 빌렸다.', 'S6', '본문', '', '2차자료'),
  c('C15', '후지모토의 하우스 N 은 껍질 셋을 겹친 집이고, 파이널 우든 하우스는 35 cm 각재를 쌓아 바닥·벽·의자를 가르지 않는다.', 'S14', '—', '', '추정'),
  c('C16', '니시자와의 가든 앤드 하우스는 너비 4 m 땅에 벽 없이 판만 쌓고 유리로 둘렀으며, 방마다 정원이 있고 판의 둥근 구멍에 나선 계단을 두었다.', 'S7', '본문', 'The site was just four metres wide', '2차자료'),
  c('C17', '가든 앤드 하우스의 까닭은 빽빽하고 어두운 상업 지역 땅에서 볕을 최대로 받고 좁은 집을 더 좁게 만들지 않는 것이다.', 'S7', '본문', '', '2차자료'),
  c('C18', '뉴 뮤지엄은 높이가 다른 전시실 상자를 옆으로 밀며 쌓고, 밀린 틈에 천창을 냈다(2007).', 'S14', '—', '', '추정'),
  c('C19', '#101 은 롤렉스 러닝 센터를 바닥과 지붕이 함께 물결치는 "물결 바닥"의 사례로 적었다.', 'S11', 'forms.mjs CASES', '', '원문확인'),
  c('C20', '아이레스 마테우스의 알렝케르 주택(1999~2002, 115 m²)은 옛 집의 바깥벽만 남기고, 그 안에 벽에 닿지 않는 새 상자를 겹쳐 쌓았다.', 'S8', '본문', 'se conservan únicamente aquellas partes útiles para la intervención', '2차자료'),
  c('C21', '아이레스 마테우스의 레이리아 주택과 알카세르 두 살 요양원은 덩어리를 파내 빛과 바깥 자리를 만드는 단면이다.', 'S14', '—', '', '추정'),
  c('C22', '하우스 앤드 아틀리에 바우와우(2005)는 땅 109 m², 연면적 211 m², 깃발꼴 땅에 네 층이며 아래 둘이 아틀리에, 위 둘이 집이다.', 'S9', '개요', 'A flag shape site is surrounded by buildings', '2차자료'),
  c('C23', '이 집의 계단참(3~10 m²)은 그 자체로 반 층 집을 이룰 수 있고, 층마다 계단 모양을 달리해 사생활의 정도를 바꾼다.', 'S9', '본문', '', '2차자료'),
  c('C24', '가에 하우스는 바닥을 땅 아래로 낮추고 지붕을 들어 처마 아래에 띠창을 냈고, 미니 하우스는 상자를 밖으로 내밀었다.', 'S14', '—', '', '추정'),
  c('C25', '박정현은 공간 사옥(1971년부터)을 엇갈린 층, 미로 같은 동선, 수시로 변하는 바닥 높이와 좁은 계단의 건물로 적고, 그래서 시선이 바닥과 벽으로 향한다고 본다.', 'S10', '본문 중간', '엇갈린 층과 미로 같은 내부 동선, 수시로 변하는 바닥 높이와 좁은 계단', '2차자료'),
  c('C26', '김수근의 경동교회는 바깥 계단으로 올라 들어가고, 샘터 사옥은 1층 한 귀를 비워 길을 낸다.', 'S14', '—', '', '추정'),
  c('C27', '#101 의 단면 형식 목록은 15개(쌓기, 이중 층고, 메자닌, 보이드, 물러남, 내밈, 필로티, 선큰, 스킵 플로어, 경사 바닥, 이어진 경사, 물결 바닥, 기울어진 벽, 지붕 채광, 방 안의 방)다.', 'S11', 'forms.mjs FORMS', '', '원문확인'),
  c('C28', '우리 법규(건축물의 피난·방화구조 등의 기준에 관한 규칙)는 계단의 단 높이·단 너비 한도와 유효 높이 2.1 m 이상을 둔다. 여기서 쓴 R ≤ 0.20 m, T ≥ 0.24 m 는 기억이다.', 'S14', '—', '', '추정'),
  c('C29', `이 보고서의 계단 ${allStairs.length}줄은 단 높이·디딤판·2R+T·계단판 두께·아래위 물림·머리 높이 검사를 모두 통과했고, 첫 판의 라움플란 그림에서 머리 높이 1.85 m 와 2.02 m 두 곳을 검사가 잡아 고쳤다.`, 'S15', 'sec.mjs check(), 부록 표', '', '추정'),
  c('C30', '12-29·12-31 회의에서 책임자는 매스 다음에 단면·평면·입면을 같은 식으로 뜯어보자고 했고, 근생을 근생답게 매싱할 수 있으면 된다고 했다.', 'S13', '12-31 회의록 1절, 카드 #186 배경', '일단 지금 근생을 근생답게 매싱할 수 있다는 거잖아?', '원문확인'),
  c('C31', '#172 는 B3 를 땅 15.1 × 18.9 m(284.3 m², 꼴은 가정), 몸통 14.1 × 12.1 m, 층 높이 3.6 m × 4층, 앞마당 깊이 5.3 m, 정북 일조 사선 적용으로 다시 적었다.', 'S12', 'records.json B3', '', '원문확인'),
  c('C32', `B3 의 보통 매스에서 1층을 5.4 m 로 높이고 메자닌을 두면 바닥 높이는 다섯 가짓수가 되고 연면적은 ${V.v1.gfa} m²(기준 ${V.v0.gfa})로 늘지만, 지붕이 ${V.v1.height} m 로 올라 맨 위층이 사선에 크게 깎인다.`, 'S15', 'remake.mjs measure()', '', '추정'),
  c('C33', `B3 를 1.5 m 내린 반지하로 두면 지붕이 ${V.v4.height} m 로 낮아져 사선에 덜 깎이고 연면적이 ${V.v4.gfa} m² 로 가장 크며, 동지 볕 바닥도 ${V.v4.winterM2} m² 로 가장 넓다. 반지하 층은 앞마당 옹벽에 일부 가린다.`, 'S15', 'remake.mjs measure()', '', '추정'),
  c('C34', `볕 몫(동지)은 기준 ${V.v0.winter}%, 보이드·천창 ${V.v3.winter}%, 스킵 플로어 ${V.v2.winter}% 로 크게 다르지 않다. 춘추분에는 스킵 플로어(${V.v2.equinox}%)와 보이드(${V.v3.equinox}%)가 기준(${V.v0.equinox}%)보다 조금 높다.`, 'S15', 'remake.mjs measure()', '', '추정'),
  c('C35', '해 계산은 남중 때 단면 하나만 보고, 남쪽이 트였고 남쪽 면이 모두 유리, 계단은 볕을 막지 않는다(평면에서 너비 일부)고 가정했다.', 'S15', 'sec.mjs lit(), litLength()', '', '추정'),
  c('C36', '건축법은 지하층을 바닥에서 지표면까지 평균 높이가 그 층 높이의 절반 이상인 층으로 정의하므로, 1.5 m 내린 3.6 m 층(0.42)은 지상층으로 셈한다.', 'S14', '—', '', '추정'),
];
const sources = [
  { id: 'S1', title: 'ArchDaily, "What is Raumplan?" (Susanna Moreira, 2020)', url: 'https://www.archdaily.com/1124303/what-is-raumplan', kind: '해설' },
  { id: 'S2', title: 'Designing Buildings Wiki, "Cite Radieuse"', url: 'https://www.designingbuildings.co.uk/wiki/Cite_Radieuse', kind: '해설' },
  { id: 'S3', title: 'ArchEyes, "Kunsthal Rotterdam by OMA: A Study in Spatial Complexity"', url: 'https://archeyes.com/kunsthal-rotterdam-by-oma-a-study-in-spatial-complexity/', kind: '해설' },
  { id: 'S4', title: 'OMA, Maison à Bordeaux 프로젝트 페이지', url: 'https://www.oma.com/projects/maison-a-bordeaux', kind: '원전' },
  { id: 'S5', title: 'Detail, "An Office Landscape in Three Dimensions: Villa VPRO by MVRDV in Hilversum (1997)" (Jakob Schoof, 2021)', url: 'https://detail.de/de_en/an-office-landscape-in-three-dimensions-villa-vpro-by-mvrdv-in-hilversum-1997', kind: '해설' },
  { id: 'S6', title: 'ArchEyes, "House NA, Sou Fujimoto"', url: 'https://archeyes.com/sou-fujimoto-house-na/', kind: '해설' },
  { id: 'S7', title: 'Dezeen, "Garden and House by Ryue Nishizawa" (2013-01-23)', url: 'https://www.dezeen.com/2013/01/23/garden-and-house-by-ryue-nishizawa/', kind: '해설' },
  { id: 'S8', title: 'Arquitectura Viva, "Casa con recinto, Alenquer" (Aires Mateus)', url: 'https://arquitecturaviva.com/obras/casa-en-alenquer', kind: '해설' },
  { id: 'S9', title: 'Archiweb, "House & Atelier Bow-Wow"', url: 'https://www.archiweb.cz/en/b/dum-atelier-bow-wow', kind: '해설' },
  { id: 'S10', title: '경향신문, 박정현 "[콘크리트와 글로 빚은 20세기 한국 건축](2) 한국의 메디치가 지향한 \'궁극의 공간\'" (2021-10-04)', url: 'https://www.khan.co.kr/article/202110042119005', kind: '해설' },
  { id: 'S11', title: '우리 보고서 R-2026-12-21 단면 형식(#101), research/reports/2026-12-21-section-forms/forms.mjs', url: '', kind: '원전' },
  { id: 'S12', title: '우리 보고서 #172 보통 근생 13채, research/reports/2026-12-31-ordinary-remake/records.json, remake.mjs', url: '', kind: '원전' },
  { id: 'S13', title: '12-31 저녁 회의록(meetings/2026-12-31-evening.md)과 카드 #186 본문', url: '', kind: '원전' },
  { id: 'S14', title: '기억(작성자의 건축 지식). 원문 확인 안 함', url: '', kind: '해설' },
  { id: 'S15', title: '이 보고서의 스크립트 계산(sec.mjs, ops.mjs, remake.mjs). 가정에 기댄 어림', url: '', kind: '해설' },
];

const counts = claims.reduce((o, x) => ({ ...o, [x.grade]: (o[x.grade] || 0) + 1 }), {});
const countLine = `등급: 원문확인 ${counts['원문확인'] || 0} / 2차자료 ${counts['2차자료'] || 0} / 추정 ${counts['추정'] || 0}.`;
const houses = CASES.filter((x) => x[10]).length;

const data = {
  id: 'R-2027-01-01-architect-section-1',
  title: '건축가의 단면 만드는 법 ①: 단면이 이끄는 아홉 곳과 근생에서 되는 조작',
  date: '2027-01-01',
  dept: 'research',
  issue: 186,
  summary: [
    `단면이 이끄는 아홉 곳(로스, 르 코르뷔지에, OMA, MVRDV, 후지모토, SANAA·니시자와, 아이레스 마테우스, 아틀리에 바우와우, 김수근)의 27채(집·작은 건물 ${houses}채)를 #165 와 같은 칸으로 적었다.`,
    '단면은 넷에서 시작한다: 방마다 다른 높이, 땅의 높이 차, 한 장의 바닥(접기·물결), 볕을 들일 빈 곳. 조작은 대개 둘이고 매스에는 잘 드러나지 않는다(27채 중 약 3분의 1은 겉이 단순한 상자).',
    `같은 상자에 조작 여덟을 하나씩 준 단면을 그리고, 계단 ${allStairs.length}줄을 단 높이·디딤판·계단판·머리 높이 2.1 m 로 스크립트 검사했다(모두 통과).`,
    `#172 의 B3(284.3 m²)에 단면 조작 넷: 반지하+선큰이 연면적 ${V.v4.gfa} m²(기준 ${V.v0.gfa})와 동지 볕 바닥 모두 가장 컸고, 1층 이중 층고는 맨 위층을 사선에 잃는다. #101 에 모자란 이름 여섯을 올린다.`,
    countLine,
  ],
  abstract: `책임자는 매스가 얼추 되면 단면·평면·입면도 같은 식으로 뜯어보자고 했다. 이 카드는 매스에서 한 방식(건축가 사례 → 조작 사전 → 고르기)을 단면에 처음 써 본다. 단면이 설계를 이끄는 건축가 아홉 곳의 대표작 27채를 같은 칸으로 적고, 거기서 나온 단면 조작 여덟을 같은 상자 하나에 하나씩 주어 그렸다. 그림의 계단은 모두 스크립트로 단 높이, 디딤판, 계단판 두께, 위아래 물림, 머리 높이 2.1 m 를 검사했다. 마지막으로 #172 의 평범한 근생 B3 의 안을 단면 조작 넷으로 바꿔 층수, 연면적, 동지·춘추분 남중 볕을 셈했다. 결론은 셋이다. 첫째, 건축가의 단면은 매스보다 안에서 일어나고, 그 까닭은 거의 늘 볕과 동선과 방의 높이 차다. 둘째, #101 의 15개 이름으로 여덟 중 일곱이 적히지만, 라움플란처럼 방마다 높이를 달리하는 조작은 이름이 없다. 셋째, 300 m² 근생에서는 반지하·선큰, 스킵 플로어, 1층 이중 층고, 맨 위층 지붕 들기가 해볼 만하고, 그중 반지하·선큰이 사선 아래에서 면적과 볕을 함께 얻는다.`,
  questions: [
    '건축가는 단면을 무엇으로 시작하고 어떤 조작으로 만드나?',
    '그 조작의 까닭은 무엇이고(볕, 동선, 층 높이의 차이, 땅의 높낮이, 시선), 매스와 어디에서 만나나?',
    '300 m² 안팎의 근생에서도 되는 것은 무엇인가?',
  ],
  method: '아홉 곳을 고른 기준은 단면이 평면이나 매스보다 먼저 설계를 이끈다고 알려진 곳이고, 책임자가 좋아한다고 한 곳(SANAA, 아이레스 마테우스)과 국내 한 곳(김수근)을 넣었다. 곳마다 대표작 셋 가운데 한 채 이상을 사무소 누리집이나 잡지 글로 WebFetch 해 읽었다(10쪽). WebFetch 는 요약 모델을 거치므로 사무소 자체 페이지(OMA)만 원문확인으로, 잡지·백과·해설 글은 2차자료로, 읽지 못한 채는 기억으로 적고 추정으로 두었다. 단면 그림은 모두 sec.mjs 의 판·벽·계단 요소에서 만들었고, 계단 검사(check)와 해 계산(lit)은 같은 파일의 함수다. B3 는 #172 의 remake.mjs 에서 DEF 와 정북 일조 함수(sunLimit)를 그대로 가져왔다. 해의 남중 고도는 90° − 위도 + 적위로 셈했다.',
  sources,
  claims,
  sections: [
    { title: '왜 단면을 이렇게 읽었나', body: [
      '매스 다음 차례는 단면이다. 책임자는 매스가 얼추 되면 단면·평면·입면도 같은 식으로 뜯어보자고 했고, 지금은 근생을 근생답게 매싱할 수 있으면 된다고 했다 [C30]. 그래서 이 카드는 #165 의 매스 조사와 똑같이 건축가 사례에서 조작을 뽑고, 그 조작을 같은 상자에 하나씩 주어 사전으로 만들고, 마지막에 평범한 근생 하나에 골라 입혀 본다.',
      '**단면 조작**은 우리 말로, 층과 바닥의 높이 관계를 바꾸는 한 번의 손질이다. 예를 들어 이중 층고는 바닥 한 장을 빼서 두 층 높이 칸을 만드는 조작이다 [F2]. 매스 조작이 겉 덩어리를 바꾼다면, 단면 조작은 덩어리 안에서 바닥이 어디에 얼마 높이로 놓이는지를 바꾼다.',
      { figure: 'F1' },
    ] },
    { title: '아홉 곳은 단면을 무엇에서 시작하나', body: [
      '시작은 넷으로 갈린다. 첫째는 **방마다 다른 높이**다. 로스의 라움플란은 방의 쓰임과 위계에 따라 바닥과 천장 높이를 달리하고 방끼리 맞물려 시선을 주고받게 한다 [C1, C2]. 김수근의 공간 사옥도 엇갈린 층과 자주 바뀌는 바닥 높이로 읽힌다 [C25]. 후지모토의 하우스 NA 는 이것을 끝까지 밀어 판 21장을 반 층 이하씩 어긋나게 걸었다 [C13, C14].',
      '둘째는 **땅의 높이 차**다. 쿤스트할은 둑길과 공원 사이 약 6 m 차이를 경사로 고리로 바꾸었다 [C6, C7]. 보르도 주택의 아래층은 언덕에 판 동굴이다 [C8]. 가에 하우스는 바닥을 땅 아래로 낮춰 사선 아래에서 높이를 얻는다 [C24].',
      '셋째는 **한 장의 바닥**이다. 빌라 VPRO 의 판은 접히고 뒤집혀 계단처럼 흐르고, 건축가는 이를 "자유 단면"이라 불렀다 [C11]. 롤렉스 러닝 센터는 바닥과 지붕이 함께 물결친다 [C19]. 넷째는 **볕을 들일 빈 곳**이다. VPRO 는 50 m 깊이의 평면을 위에서 뚫었고 [C12], 니시자와는 너비 4 m 의 어두운 땅에 벽 없이 판만 쌓았다 [C16, C17].',
      '조작은 대개 두 번이고, 매스에는 잘 드러나지 않는다. 표의 27채 가운데 로스의 집들, 공간 사옥, 유니테의 맞물린 복층처럼 겉이 단순한 상자이거나 창 무늬로만 단면이 비치는 것이 약 3분의 1이다(우리 셈) [C2, C5, C25]. 매스와 만나는 자리는 정해져 있다. 필로티와 옥상(사보아, 유니테), 밀린 상자와 천창(뉴 뮤지엄), 들린 지붕의 띠창(가에 하우스)처럼 땅과 하늘에 닿는 맨 아래·맨 위 층이다 [C3, C5, C18, C24].',
      { table: caseTable },
    ] },
    { title: '같은 상자에 조작 여덟', body: [
      '아래 두 그림은 아홉 곳에서 자주 나온 조작 여덟을 같은 상자에 하나씩 준 것이다. 상자는 깊이 12 m, 층 높이 3.6 m 의 3층이고, 바뀐 곳은 파랑, 사람은 1.7 m 로 그렸다 [F2, F3]. 그림만 넘겨 보아도 무엇을 했는지 읽히도록, 조작마다 바꾼 높이를 치수로 적었다.',
      { figure: 'F2' },
      '라움플란 칸(d)이 이 보고서에서 새로 그린 조작이다. 낮은 현관(맑은 높이 3.05 m)에서 다섯 단을 올라 큰 방(4.55 m)에 들어가고, 큰 방 뒤 계단으로 큰 방을 내려다보는 가운데 방(2.15 m)에 오른다 [F2]. 층이 아니라 방이 높이를 정한다.',
      { figure: 'F3' },
      '계단은 모두 맞는지 검사했다. 계단 한 줄마다 단 높이 R ≤ 0.20 m, 디딤판 T ≥ 0.24 m, 2R+T 0.60~0.66 m, 계단판 두께 ≥ 0.15 m, 아래 끝이 바닥에 닿는지, 위 끝이 위층 판 끝에 다 물리는지, 디딤 모서리마다 위 고체 밑면까지 2.1 m 이상인지를 잰다 [C28, C29] [F4]. 첫 판의 라움플란 그림에서는 현관 계단 위에 가운데 방 바닥이 1.85 m 높이로 걸려 검사에 걸렸고, 방 높이를 0.3 m 올려 고쳤다 [C29]. 눈으로는 놓친 오류였다.',
      { figure: 'F4' },
      '#101 의 이름과 대어 보면 여덟 중 일곱이 적힌다. 라움플란만 이름이 없다 [C27]. 사례 27채까지 넓히면 모자란 이름이 여섯 나온다(아래 둘째 표). 우리 분류에서는 이 여섯 모두 "층"이라는 단위를 깨는 조작이다. 층 대신 방, 작은 판, 움직이는 판, 계단참이 높이의 단위가 된다.',
      { table: opTable },
      { table: missTable },
    ] },
    { title: '근생 하나에 단면 조작 넷', body: [
      `#172 의 B3 는 284.3 m² 땅에 14.1 × 12.1 m 몸통을 3.6 m 로 네 층 쌓고, 북쪽 끝을 정북 일조 사선에 맞춰 층마다 물린 평범한 근생이다 [C31]. 이 몸통의 겉은 그대로 두고 안을 단면 조작 넷으로 바꿨다 [F5].`,
      { figure: 'F5' },
      `1층을 5.4 m 로 높여 상점 앞을 두 층 높이로 두고 뒤에 메자닌을 걸면 바닥은 늘지만, 위 세 층이 1.8 m 올라가 맨 위층이 사선에 크게 깎인다 [C32] [F5 (b)]. 반대로 몸통을 1.5 m 내려 반지하로 두면 지붕이 ${V.v4.height} m 로 낮아져 사선에 덜 깎이고, 연면적(${V.v4.gfa} m²)과 동지 볕 바닥(${V.v4.winterM2} m²)이 다섯 안 가운데 가장 크다 [C33] [F5 (e)]. 반지하 층은 지하층 기준(층 높이의 절반)에 못 미쳐 지상층으로 셈한다는 것은 기억이다 [C36].`,
      `볕의 몫은 단면 조작으로 크게 바뀌지 않았다. 동지 남중 해는 ${SUN.동지}° 로 낮아 남쪽 유리로 몸통 깊이의 절반쯤까지 든다. 보이드·천창과 스킵 플로어는 춘추분에 뒤쪽 바닥을 조금 더 밝힐 뿐이다 [C34, C35] [F6]. 우리 말로 바꾸면, 12 m 깊이의 근생에서 단면 조작이 얻는 것은 볕의 몫보다 사선 아래의 높이와 면적이다.`,
      { figure: 'F6' },
      { table: remTable },
    ] },
  ],
  conclusion: [
    '1) 건축가의 단면은 매스 안에서 일어나고, 까닭은 볕·동선·방의 높이 차·땅의 높이 차다. 27채 가운데 겉이 단순한 상자인 것이 약 3분의 1이다. 그래서 우리에게: 단면 조작은 매스 조작과 따로 고르는 층위로 두고, 매스와는 맨 아래(땅·필로티·선큰)와 맨 위(지붕 들기·천창) 두 자리에서만 만난다고 보면 된다.',
    '2) #101 의 이름으로 조작 여덟 중 일곱이 적히지만, 층을 단위로 삼지 않는 조작 여섯(라움플란, 흩어진 판, 움직이는 바닥, 계단참 방, 맞물린 복층, 껍질 속 껍질)은 이름이 없다. 그래서 우리에게: 바닥 높이를 층이 아니라 방이나 판에 매기는 칸이 필요한지가 다음 결정이다(decisions.md 가).',
    `3) 300 m² 근생에서 해볼 만한 것은 반지하·선큰, 스킵 플로어, 1층 이중 층고, 맨 위층 지붕 들기다. 그중 반지하·선큰은 정북 사선 아래에서 연면적(기준 대비 ${Math.round((100 * (V.v4.gfa - V.v0.gfa)) / V.v0.gfa)}%)과 볕을 함께 얻었다. 그래서 우리에게: 근생 생성기의 첫 단면 조작으로 "몸통을 d 만큼 내리고 앞을 판다"를 넣어 볼 만하다. 남은 일은 계단·코어를 평면과 함께 놓는 것과, 남쪽 이웃이 있을 때의 볕이다.`,
  ],
  limitations: [
    '27채 중 사무소 원문을 직접 읽은 것은 보르도 주택 하나다. 나머지는 잡지·해설 글(2차자료) 아홉 쪽과 기억(추정)이다. 기억으로 적은 칸은 표에 "추정"으로 두었다.',
    '빌라 뮐러의 위키백과, 유니테의 위키백과 쪽은 넘겨주기와 주소 오류로 열지 못했다. 공간 사옥의 층 높이 수치는 찾지 못했다.',
    '사례 단면 그림은 그리지 않았다(조작 사전과 B3 만 그림). 사례별 단면은 원문 도면을 봐야 해서 다음 카드로 넘긴다.',
    '해 계산은 남중 한 순간, 단면 하나, 남쪽이 트였다는 가정이다. 남쪽 이웃 건물, 동서 방향 해, 하루 일조 시간은 보지 않았다. 연면적도 단면 길이 × 몸통 너비의 어림이다.',
    '계단 기준값(R, T, 2R+T, 계단판 두께)과 지하층 정의는 기억이다. 법령 원문을 열지 않았다.',
  ],
  next: [
    '#186 ② 사례 단면 아홉 장: 27채 중 곳마다 한 채의 실제 단면을 도면에서 다시 그리고, 이번 조작 사전의 이름으로 적어 본다(라움플란·흩어진 판·움직이는 바닥이 정말 따로 이름이 필요한지 확인).',
    '근생 단면 고르기: B3 말고 #172 의 13채 전부에 반지하·선큰, 스킵 플로어, 1층 이중 층고, 지붕 들기를 걸어 연면적·볕·층수 표를 만들고, 남쪽 이웃(도로 너비 8 m, 4층)이 있을 때의 볕을 함께 본다.',
  ],
  figures: [F1, F2, F3, F4, F5, F6].map(({ res, ...f }) => f),
};
// 부록: 계단 검사표를 본문 끝 절로
data.sections.push({ title: '부록: 계단 검사표', body: ['그림에 들어간 계단을 모두 같은 함수로 검사한 결과다. 머리 높이는 디딤 모서리에서 바로 위 고체 밑면까지 잰 가장 작은 값이다 [C29].', { table: stairTable }] });
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json', countLine, 'stairs', allStairs.length, M.map((m) => [m.key, m.gfa, m.winter, m.equinox, m.winterM2, m.height, m.levels].join(' ')).join(' | '));
