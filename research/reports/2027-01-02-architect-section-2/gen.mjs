#!/usr/bin/env node
// #201 도판과 본문을 만들어 data.json 을 쓴다. node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shapes, check, r2, SLAB } from '../2027-01-01-architect-section-1/sec.mjs';
import { HOUSES, tierOf, MULLER_LEVELS, mz } from './cases2.mjs';
import { mullerRooms, storeyView, LEVELS } from './raum.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const PW = 27, PH = 19; // 단면 칸 하나의 크기(m). 모든 칸이 같아서 세 그림의 축척이 같다

// ---- 단면 아홉 장 ----
const B = HOUSES.map((h) => ({ ...h, ...h.build() }));
function bbox(sh) {
  const pts = sh.flatMap((s) => s.points || (s.at ? [s.at] : []));
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}
const panel = (h) => {
  const raw = shapes(h.els, 0, 0), [x0, z0, x1, z1] = bbox(raw);
  const ox = r2((PW - (x1 - x0)) / 2 - x0), oz = r2(0.9 - z0);
  if (x1 - x0 > PW - 0.4 || z1 - z0 > PH - 1.2) throw new Error(`${h.name} 칸 밖: ${r2(x1 - x0)} × ${r2(z1 - z0)}`);
  return { title: `${h.name}(${h.who}, ${h.year})`, width: PW, height: PH, shapes: shapes(h.els, ox, oz) };
};
const secCap = '같은 축척, 사람은 1.7 m. 파란 칸과 라벨이 매스에서 받은 자리다. 굵은 선은 잘린 판·벽·계단, 가는 선은 유리, 옅은 선은 너머의 것이다. 모두 원문 서술과 수치에서 우리 폴리곤으로 다시 그린 것이며 원본 도면을 옮기지 않았다. 원문에 수치가 없는 높이와 너비는 어림(추정)이다.';
const F1 = { id: 'F1', view: 'section', units: 'm', wide: true, panels: B.slice(0, 3).map(panel),
  caption: `단면 ① 근대의 셋. ${secCap} (a) 뮐러 주택: 바닥 높이는 원문 표고(차고 = 0)이고 거실 4.16, 식당 2.97 은 침실 바닥에서 판 두께를 뺀 어림이다. (b) 빌라 사보아: 들린 몸 아래, 2층을 파낸 마당, 옥상 정원. 경사로 둘째 줄은 옆 줄이라 옅게 그렸다. (c) 보르도 주택: 언덕을 파낸 아래층, 유리 틈, 떠 있는 몸. 가운데 옅은 칸이 3 × 3.5 m 움직이는 판이 오가는 길이다 [C1~C3, C5~C10].` };
const F2 = { id: 'F2', view: 'section', units: 'm', wide: true, panels: B.slice(3, 6).map(panel),
  caption: `단면 ② 판과 껍질의 셋. ${secCap} (a) 하우스 NA: 판 21장 가운데 이 줄에 걸리는 11장을 반 층 이하 차이로 그렸다(강판 바닥은 실제로 훨씬 얇다). (b) 가든 앤드 하우스: 판마다 유리 밖으로 남은 정원 턱, 나선 계단이 지나는 둥근 구멍. (c) 알렝케르 주택: 옛 바깥벽 안에 닿지 않게 놓은 새 상자 [C11~C14].` };
const F3 = { id: 'F3', view: 'section', units: 'm', wide: true, panels: B.slice(6).map(panel),
  caption: `단면 ③ 도쿄와 서울의 셋. ${secCap} (a) 하우스 앤드 아틀리에 바우와우: 앞은 층, 뒤는 반 층 자리의 계단참 방. 뒤 → 앞 계단은 평면에서 옆 줄이라 그리지 않았다. (b) 가에 하우스: 낮춘 반지하, 돋운 1층, 처마 밑 유리. (c) 공간 사옥 구관: 남쪽 길(0)과 북쪽 땅(2.7)의 높이 차를 반 층씩 어긋난 앞뒤 묶음이 받는다 [C15~C22].` };

// ---- 자리 세기 ----
const TIERS = ['맨 아래', '중간', '맨 위'];
const counted = B.map((h) => ({ h, ps: h.places.map((p) => ({ ...p, tier: tierOf(p.z, h.lo, h.hi) })) }));
const total = Object.fromEntries(TIERS.map((t) => [t, counted.reduce((n, c) => n + c.ps.filter((p) => p.tier === t).length, 0)]));
const withMid = counted.filter((c) => c.ps.some((p) => p.tier === '중간')).length;
const F4 = (() => {
  const sh = [], x0 = 9.5, cw = 5.2, rh = 1.25, top = B.length * rh + 2.2;
  TIERS.forEach((t, j) => sh.push({ kind: 'text', at: [x0 + j * cw + cw / 2, top - 0.7], text: `${t} (${total[t]})`, size: 's' }));
  counted.forEach(({ h, ps }, i) => {
    const y = top - 1.75 - i * rh;
    sh.push({ kind: 'text', at: [0.2, y - 0.15], text: h.name, size: 's', anchor: 'start' });
    sh.push({ kind: 'polyline', points: [[0, y - rh / 2], [x0 + 3 * cw, y - rh / 2]], role: 'grid' });
    TIERS.forEach((t, j) => ps.filter((p) => p.tier === t).forEach((p, k) => sh.push({ kind: 'circle', at: [x0 + j * cw + 0.8 + k * 1.05, y], r: 0.38, role: 'zone' })));
  });
  [1, 2].forEach((j) => sh.push({ kind: 'polyline', points: [[x0 + j * cw, 0.3], [x0 + j * cw, top - 0.3]], role: 'grid' }));
  return { id: 'F4', view: 'diagram', width: x0 + 3 * cw + 0.2, height: top, shapes: sh,
    caption: `두 자리 가설의 검사. 아홉 채(행)에서 매스에서 받은 자리를 하나씩 파란 점으로 세어 높이로 나눴다. 가장 낮은 바닥에서 반 층(1.5 m) 안이면 맨 아래, 지붕에서 반 층 안이면 맨 위, 그 사이는 중간이다. 맨 아래 ${total['맨 아래']}, 중간 ${total['중간']}, 맨 위 ${total['맨 위']}이고 중간 자리가 있는 집은 ${withMid}채다. 자리를 고르고 높이를 매긴 것은 우리 해석이다 [C26].` };
})();

// ---- 뮐러 주택 크게 ----
const mul = B[0];
const F5 = (() => {
  const extra = LEVELS.filter((l) => l.show).map((l) => ({ t: 'text', at: l.at, text: `+${l.z.toFixed(2)}` }));
  const raw = shapes([...mul.els.filter((e) => e.t !== 'text' && e.t !== 'dim'), ...extra], 0, 0), [x0, z0] = bbox(raw);
  return { id: 'F5', view: 'section', units: 'm', wide: true, width: 25, height: 13.6, shapes: shapes([...mul.els.filter((e) => e.t !== 'text' && e.t !== 'dim'), ...extra], r2(0.6 - x0), r2(0.6 - z0)),
    caption: '뮐러 주택 단면을 크게. 숫자는 차고 바닥(표고 306.26 m)에서 잰 바닥 높이다. 현관 +1.70 에서 일곱 단 올라 거실 +2.89, 다시 일곱 단 올라 식당 +4.08, 열아홉 단 올라 침실 +7.31 에 닿는다. 단은 모두 0.17 m 다. 거실과 식당은 바닥이 1.19 m 다르지만 천장은 둘 다 침실 바닥 밑이다. 부인실(왼쪽 위 +4.76 / +5.27)의 자리와 두 높이, 지붕 +10.31 은 어림이다 [C1~C4, C29].' };
})();

// ---- 라움플란 두 기준 ----
const rooms = mullerRooms();
const sv = storeyView(rooms);
const F6 = (() => {
  const mk = (mode) => {
    const sh = [], bw = 1.5, gap = 0.35, x0 = 1.0;
    LEVELS.filter((l) => l.storey).forEach((l) => {
      sh.push({ kind: 'polyline', points: [[0.3, l.z + 0.6], [x0 + rooms.length * (bw + gap) + 0.2, l.z + 0.6]], role: mode === 'storey' ? 'axis' : 'grid' });
      if (mode === 'storey') sh.push({ kind: 'text', at: [x0 + rooms.length * (bw + gap) + 0.4, l.z + 0.6], text: l.storey, size: 's', anchor: 'start' });
    });
    rooms.forEach((r, i) => {
      const x = x0 + i * (bw + gap), z = r.floor + 0.6, c = r.ceil + 0.6;
      sh.push({ kind: 'polygon', points: [[x, z], [x + bw, z], [x + bw, c], [x, c]], role: 'space' });
      sh.push({ kind: 'polyline', points: [[x, z], [x + bw, z]], role: 'cut' });
      if (mode === 'storey') {
        const s = sv.find((q) => q.name === r.name), base = s.storeyZ + 0.6;
        if (Math.abs(s.offset) > 0.01) sh.push({ kind: 'arrow', points: [[x + bw / 2, base], [x + bw / 2, z]], role: 'note' });
      }
      sh.push({ kind: 'text', at: [x + bw / 2, 0.15], text: String(i + 1), size: 's' });
    });
    return { title: mode === 'storey' ? '층 기준: 층 + 오프셋' : '방 기준: 방마다 바닥·천장', width: x0 + rooms.length * (bw + gap) + 3.4, height: 12.2, shapes: sh };
  };
  return { id: 'F6', view: 'diagram', wide: true, panels: [mk('storey'), mk('room')],
    caption: `뮐러 주택의 방 ${rooms.length}개(번호는 아래 표의 차례)를 두 기준으로 적었다. 막대 아래 굵은 선이 바닥, 막대 위 끝이 천장이다. (a) 층 기준: 일점쇄선이 층(차고층 0, 주층 +2.89, 침실층 +7.31)이고 화살표가 그 층에서 잰 오프셋이다. 오프셋이 0 인 방은 ${sv.filter((s) => Math.abs(s.offset) < 0.01).length}개뿐이고 가장 큰 것은 ${Math.max(...sv.map((s) => Math.abs(s.offset))).toFixed(2)} m 다. (b) 방 기준: 방마다 제 바닥과 천장을 가진다. 천장은 대부분 위 방의 바닥에서 판 두께 0.26 m 를 뺀 것이라, 적지 않아도 읽어낼 수 있다. 바닥 높이는 원문 [C1], 천장은 어림 [C29].` };
})();

// ---- 표 ----
const T = (x) => x;
const placeRows = [
  ['뮐러 주택', '길 쪽 땅(맨 아래), 비탈 위 뜰(중간), 옥상(맨 위)', '바닥 높이를 방마다 달리해 일곱 단씩 올리기. 거실·식당은 침실 바닥 밑 천장을 함께 쓴다', '평면: 방마다 다른 바닥의 이음(계단 끝, 부인실 창) / 입면: 방 높이 따라 엇갈린 창(추정) / 기물: 거실을 내려다보는 부인실 자리(추정)', '"방마다 서로 다른 높이에"(라움플란 정의, 2차) [C4]'],
  ['빌라 사보아', '들린 몸 아래(맨 아래), 파낸 2층 마당(중간), 옥상(맨 위)', '몸을 필로티로 들고, 2층 가운데를 파서 마당으로, 경사로로 셋을 잇기', '평면: 경사로 도착점, 마당에 열린 거실 / 입면: 띠창(마당 쪽은 벽에 뚫린 창) / 기물: 옥상 벽의 창틀(모름)', '모름(자료에 말 없음)'],
  ['보르도 주택', '언덕을 판 안마당·땅 속 바닥(맨 아래), 언덕과 몸 사이 틈(중간), 지붕(맨 위)', '아래는 파내고, 가운데는 비우고(유리), 위는 닫힌 몸을 띄우기. 판 하나를 세 층 사이로 움직이기', '평면: 움직이는 판이 닿는 세 바닥 / 입면: 가운데 유리 띠, 위 몸의 둥근 창 / 기물: 판을 따라 선 책장', '"세 집"(OMA 설명, #186 C8)'],
  ['하우스 NA', '길에 닿는 판(맨 아래), 남쪽 판 턱(중간), 맨 위 판(맨 위)', '판 21장을 반 층 이하씩 어긋나게 걸기', '평면: 판 끝마다 앉을 턱 / 입면: 판 높이가 그대로 보이는 유리 / 기물: 판이 곧 책상·의자', '"유목민처럼 살기"(#186 C14)'],
  ['가든 앤드 하우스', '길에 닿는 바닥(맨 아래), 층마다 정원 턱 넷(중간), 옥상 정원(맨 위)', '벽 없이 판을 쌓고 유리를 판보다 안으로 들이기', '평면: 방마다 정원 / 입면: 판과 화분이 곧 입면 / 기물: 나선 계단 구멍', '"수평 판의 세로 켜"(Dezeen, 2차) [C13]'],
  ['알렝케르 주택', '옛 벽 안 마당(맨 아래), 옛 벽과 새 상자 사이 틈(중간), 새 상자 지붕(맨 위)', '옛 벽을 남기고 그 안에 닿지 않는 상자를 두 층 놓기', '평면: 틈에 면한 방 / 입면: 두 겹 벽(옛 벽과 새 벽) / 기물: 모름', '모름(이번에 원문 접속 불가)'],
  ['하우스 앤드 아틀리에 바우와우', '파 내린 아틀리에 바닥(맨 아래), 사선에 기운 뒷면(중간), 기운 지붕(맨 위)', '앞은 층, 뒤는 반 층 자리의 계단참 방으로 어긋나게', '평면: 계단참 방(3~10 m²) / 입면: 반 층씩 엇갈린 창(추정) / 기물: 참에 놓인 책상(모름)', '"계단참이 그 자체로 반 층 집"(Archiweb, 2차) [C15]'],
  ['가에 하우스', '낮춘 반지하 바닥(맨 아래), 처마 밑·큰 지붕(맨 위)', '바닥을 땅 아래로 내리고 지붕을 크게 들어 처마 밑을 유리로', '평면: 위로 트인 작업실 / 입면: 처마 밑 유리 띠 / 기물: 모름', '모름(자료에 말 없음)'],
  ['공간 사옥 구관', '남쪽 길 땅(맨 아래), 북쪽 땅 = 2층 입구(중간), 5층 물러난 옥상 정원(중간), 지붕(맨 위)', '남북 비탈을 앞뒤 묶음의 반 층 어긋남으로 받기, 회의실은 1.5층 높이', '평면: 반 층마다 다른 입구(커피 바, 행정실, 2층 입구) / 입면: 어긋난 창(추정) / 기물: 5층 온돌방 병풍·접이문', '"남북 경사에 기인한 스킵플로어"(VMSPACE, 2차) [C20]'],
];
const placeTable = { caption: '아홉 채의 자리 표. 받는 자리는 모두 매스(몸·땅)에서 온 것이고 괄호가 높이의 층이다. "모름"은 자료에 없는 칸이다. 내놓는 자리의 (추정)은 우리가 읽은 것이다. 순서를 고정된 연쇄로 적지 않았다(매스와 단면이 서로 좁힌다).',
  head: ['집', '받는 자리(매스에서)', '하는 일(변형)', '내놓는 자리(평면·입면·기물)', '말'], rows: placeRows };
const tierTable = { caption: `매스와 만나는 자리를 모두 센 것. 자리 이름 뒤 * 는 #196 에서 새로 쓴 이름이거나 이 보고서가 더한 것이다(땅 높이 차*, 옆면(사선)*).`, head: ['집', '맨 아래', '중간', '맨 위'],
  rows: [...counted.map(({ h, ps }) => [h.name, ...TIERS.map((t) => ps.filter((p) => p.tier === t).map((p) => p.name).join(', ') || '—')]), ['합', ...TIERS.map((t) => String(total[t]))]] };
const roomTable = { caption: '뮐러 주택 방 열 개를 두 기준으로. 원문 표고는 구조 도면 값(괄호는 Kasandr 2000)이다. 층 기준은 가장 가까운 층에 매단 오프셋, 방 기준은 차고 = 0 에서 잰 바닥과 천장이다. 천장과 맑은 높이는 어림이다.',
  head: ['#', '방', '원문 표고(m)', '방 기준 바닥', '방 기준 천장(어림)', '맑은 높이(어림)', '층 기준', '가까운 층이 바뀌나'],
  rows: rooms.map((r, i) => { const s = sv.find((q) => q.name === r.name); return [String(i + 1), r.name, `${r.abs.toFixed(2)}${r.kas ? ` (${r.kas.toFixed(2)})` : ''}`, `+${r.floor.toFixed(2)}`, `+${r.ceil.toFixed(2)}`, r.clear.toFixed(2), `${s.storey} ${s.offset >= 0 ? '+' : '−'}${Math.abs(s.offset).toFixed(2)}`, s.flip ? '예(두 층 사이 가운데 근처)' : '아니오']; }) };

const allStairs = B.flatMap((h) => check(h.els).map((r) => ({ where: h.name, ...r })));
if (!allStairs.every((s) => s.ok)) throw new Error('계단 검사 실패: ' + JSON.stringify(allStairs.filter((s) => !s.ok)));
const stairTable = { caption: `그림에 넣은 곧은 계단 ${allStairs.length}줄의 검사 결과. #186 의 check()(sec.mjs)를 고치지 않고 그대로 썼다. 나선 계단(사보아, 보르도, 가든 앤드 하우스, 공간 사옥 4·5층)과 경사로는 이 검사의 대상이 아니라 그리지 않거나 구멍만 그렸다.`,
  head: ['집', '단 수', 'R', 'T', '2R+T', '계단판', '머리 높이', '결과'],
  rows: allStairs.map((s) => [s.where, String(s.n), String(s.r), String(s.tread), String(s.blondel), String(s.waist), s.head == null ? '위에 없음' : String(s.head), s.ok ? '통과' : s.bad.join('; ')]) };

// ---- 근거 ----
const W = 'research (WebFetch 로 열람, 요약 모델을 거친 본문)';
const c = (id, claim, source, locator, quote, grade) => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : W });
const salon = rooms.find((r) => r.name === '거실(살롱)'), dining = rooms.find((r) => r.name === '식당·부엌');
const nZero = sv.filter((s) => Math.abs(s.offset) < 0.01).length, nFlip = sv.filter((s) => s.flip).length;
const claims = [
  c('C1', '「La construcción del Raumplan」 주 27 은 뮐러 주택 구조 도면의 바닥 표고를 현관 307.96, 거실 309.15, 식당·부엌 310.34, 서재 310.85, 뒷계단 참 311.53, 침실 313.57, 손님 구역 313.91, 차고 306.26 등으로 적고, 괄호에 Kasandr(2000)의 다른 값을 단다.', 'S1', '65쪽 주 27', 'hay pequeñas diferencias de cotas entre los distintos niveles de la vivienda', '원문확인'),
  c('C2', '같은 글은 뮐러 주택 계단의 단 높이를 집 전체에서 17 cm 로, 디딤판을 현관–거실·거실–식당 30 cm, 식당–위층 28 cm, 서재·부인실 25 cm 로 적는다.', 'S1', '64~65쪽', '', '원문확인'),
  c('C3', '같은 글은 거실에서 여덟 단 올라 식당에 닿는다고 쓰지만, 주 27 의 두 바닥 차이 1.19 m 는 17 cm 단 일곱 개다. 우리는 표고를 따라 일곱 단으로 그렸다.', 'S1', '64쪽 본문, 65쪽 주 27', 'si subimos ocho escalones llegaremos al comedor', '원문확인'),
  c('C4', '해설 글은 뮐러 주택 거실을 두 층 높이로, 서재를 거실에서 네 단 아래, 여름 찻방을 네 단 위로, 침실을 맨 위 층으로 적는다.', 'S2', '"Loos\' Architectural Philosophy" 절', '', '2차자료'),
  c('C5', '위키백과는 사보아의 1층에 현관 홀·차고·직원 방을, 2층에 거실·침실·부엌과 바깥 테라스를 두고, 경사로가 현관 홀에서 2층을 지나 옥상 일광욕 자리까지 오른다고 적는다.', 'S3', '본문(평면·경사로 문단)', '', '2차자료'),
  c('C6', '사보아의 평면은 기둥 25개의 정사각 격자이고, 1928년 말 격자 간격을 5 m 에서 4.75 m 로 줄였으며, 연면적은 약 480 m² 다.', 'S4', '"The architecture of Villa Savoye" 첫 문단', '', '2차자료'),
  c('C7', '사보아의 층 높이 3.5 m·3.1 m, 경사로 기울기, 옥상 벽 높이는 원문을 찾지 못해 어림했다.', 'S12', '—', '', '추정'),
  c('C8', 'Floor Plan Manual Housing 은 보르도 주택의 아래층을 둘로 나눠 앞 반은 안마당으로 열린 유리, 뒤 반은 언덕을 판 동굴 같은 입구로 적고, 가운데 층은 유리로 반은 안 반은 테라스, 위층은 둥근 창이 난 콘크리트 상자라고 쓴다.', 'S5', '프로젝트 쪽 본문', '', '2차자료'),
  c('C9', '같은 자료는 보르도 주택을 약 600 m², 3층 이하로 적고, 3 × 3.5 m 유압 승강 판과 그 옆의 책장이 아래층에서 다락까지 이어진다고 쓴다.', 'S5', '프로젝트 쪽 개요', '', '2차자료'),
  c('C10', '보르도 주택의 층 높이 3.0·2.9·3.1 m 와 길이 24 m, 언덕 높이 3 m 는 어림이다.', 'S12', '—', '', '추정'),
  c('C11', 'Architectural Record 는 하우스 NA 를 592 ft²(약 55 m²) 땅, 914 ft²(약 85 m²) 연면적, 21~81 ft² 판 21장으로 적고, 길 높이에 차 두는 곳과 입구가 있으며 입구에서 손님 방으로 내려가고 부엌으로 올라간다고 쓴다.', 'S6', '본문 2~4문단, 개요', 'a 592-square-foot plot that opens onto a narrow street', '2차자료'),
  c('C12', '하우스 NA 판의 높이와 이 단면에 걸리는 11장의 배치, 남쪽 판 턱은 사진·해설에서 어림한 것이다.', 'S12', '—', '', '추정'),
  c('C13', 'Dezeen 은 가든 앤드 하우스를 너비 4 m 땅에 벽 없이 수평 판을 쌓은 집으로, 층마다 방과 정원이 섞이고, 두꺼운 콘크리트 판의 둥근 구멍으로 나선 계단이 오르며 지붕에도 둥근 구멍이 있다고 적는다. 머리말은 5층, 본문은 네 층이라고 해 서로 다르다.', 'S7', '본문', 'The site was just four metres wide', '2차자료'),
  c('C14', '#186 은 Arquitectura Viva 를 근거로 알렝케르 주택(115 m²)이 옛 집의 바깥벽만 남기고 그 안에 벽에 닿지 않는 새 상자를 겹쳐 쌓았다고 적었다. 이번에는 그 쪽이 열리지 않아 #186 의 기록을 따랐다.', 'S11', '#186 data.json C20', '', '2차자료'),
  c('C15', 'Archiweb 은 하우스 앤드 아틀리에 바우와우를 땅 109 m², 건축 60 m², 연면적 211 m², 아래 두 층 아틀리에·위 두 층 집으로 적고, 계단참(3~10 m²)이 그 자체로 반 층 집이 될 수 있다고 쓴다.', 'S8', '개요, 본문', 'can be a split-level house itself', '2차자료'),
  c('C16', '같은 쪽은 1층과 3층의 안 기둥이 기운 바깥벽을 따라 함께 기운다고 적고, 그림 목록에 "Basement layout"이 있다.', 'S8', '본문, 그림 9', '', '2차자료'),
  c('C17', '바우와우 집의 반지하 깊이 1.3 m, 층 높이 2.6 m, 기운 벽의 기울기와 그것이 사선 규제에서 왔다는 읽기는 어림이다.', 'S12', '—', '', '추정'),
  c('C18', 'BME habitatio 는 가에 하우스(2003)의 반지하에 작은 고측창의 침실과 위층으로 트인 작업실이 있고, 돋운 1층, 2층 거실, 처마 밑면이 유리인 크게 내민 박공 지붕이 있다고 적는다. 높이는 어림이다.', 'S9', '프로젝트 쪽 본문', '', '2차자료'),
  c('C19', 'VMSPACE 의 "Re-Visit SPACE 1975년 6월호"는 공간 사옥 구관을 땅 40평, 건축 27평, 연면적 128평, 지하 1층 지상 5층으로 적는다.', 'S10', '둘째 쪽 개요 문단', '지하 1층 지상 5층의 건물이 대지 40평에', '2차자료'),
  c('C20', '같은 글은 남북 경사 때문에 스킵 플로어가 3층까지 이어지고, 1층 입구에서 반 층 아래 커피 바·반 층 위 행정실로 가며, 2층 입구가 땅 높이라고 쓴다.', 'S10', '1층 평면 문단', '남북 경사에 기인한 스킵플로어 방식은 3층까지 이어진다', '2차자료'),
  c('C21', '같은 글은 2.5층 회의실의 천장이 1.5층 높이이고, 4층 설계실과 옥상 정원이 있는 5층 온돌방은 나선 계단으로만 드나든다고 쓴다.', 'S10', '회의실·위층 문단', '', '2차자료'),
  c('C22', '공간 사옥의 반 층 높이 1.35 m(층 2.7 m), 앞뒤 묶음의 너비, 회의실 맑은 높이 3.8 m 는 어림이다.', 'S12', '—', '', '추정'),
  c('C23', '1/1 저녁 회의에서 진행이 매스가 내놓은 자리 넷을 단면이 받는 그림을 보이자 책임자는 매스가 평입단의 경계를 만드는 일이니 당연하다고 답했다.', 'S13', '회의록 4절', '애초에 매스라는 것 자체가 평입단의 경계를 만드는 일인데', '원문확인'),
  c('C24', 'ADR-0081 D-282 는 레벨은 그대로 두고 실마다 바닥 오프셋과 천장 높이를 적을 수 있게 하며, 단면 조작 이름에 라움플란을 더한다.', 'S14', '결정 4', '', '원문확인'),
  c('C25', '#186 의 결론 1) 은 단면이 매스와 맨 아래(땅·필로티·선큰)와 맨 위(지붕 들기·천창) 두 자리에서만 만난다고 보면 된다고 적었다.', 'S11', 'data.json conclusion 1', '', '원문확인'),
  c('C26', `아홉 채에서 매스에서 받은 자리는 맨 아래 ${total['맨 아래']}, 중간 ${total['중간']}, 맨 위 ${total['맨 위']}이고, 중간 자리가 있는 집은 ${withMid}채다(자리 고르기와 높이 매기기는 우리 읽기).`, 'S12', 'cases2.mjs, gen.mjs tierOf', '', '추정'),
  c('C27', `그림에 넣은 곧은 계단 ${allStairs.length}줄은 #186 의 검사(단 높이, 디딤판, 2R+T, 계단판, 위아래 물림, 머리 높이 2.1 m)를 모두 통과했다. 뮐러 주택의 계단은 원문 단 높이 0.17 m 그대로다.`, 'S12', 'section2.test.mjs, 부록 표', '', '추정'),
  c('C28', `뮐러 주택 방 ${rooms.length}개를 가장 가까운 층(차고층·주층·침실층)에 매달면 오프셋이 0 인 방은 ${nZero}개이고, 층 사이 가운데 근처라 매달 층이 바뀔 수 있는 방이 ${nFlip}개다.`, 'S12', 'raum.mjs storeyView', '', '추정'),
  c('C29', `뮐러 주택의 천장 높이는 원문에 없다. 판 두께 0.26 m 를 빼 위 방 바닥에서 읽으면 거실 ${salon.clear.toFixed(2)} m, 식당 ${dining.clear.toFixed(2)} m 이고, 두 방은 바닥이 다르지만 천장이 같다.`, 'S12', 'raum.mjs mullerRooms', '', '추정'),
  c('C30', '같은 글은 뮐러 주택의 바닥판을 위아래 6 cm 판과 12 × 26 cm 갈비로 된 전체 26 cm 로, 내력벽을 60 cm 로 적는다.', 'S1', '67쪽', '', '원문확인'),
  c('C31', 'MVRDV 의 더블 하우스는 위키백과에 300 m², 두 집을 가르는 지그재그 벽이 판을 누비며 지난다고만 있고 층 높이가 없으며, MVRDV 프로젝트 쪽은 본문이 비어 있었다.', 'S15', '위키백과 본문, mvrdv.com 프로젝트 164', '', '2차자료'),
];
const sources = [
  { id: 'S1', title: 'A. Díaz Segura, R. Merí de la Maza, B. Serra Soriano, "La construcción del Raumplan", rita_01(머리말 표기), CORE 저장본', url: 'https://core.ac.uk/download/382465339.pdf', kind: '논문' },
  { id: 'S2', title: 'hi-storylessons.eu, "Adolf Loos and the Villa Müller in Prague"', url: 'https://hi-storylessons.eu/article/adolf-loos-and-the-villa-muller-in-prague/', kind: '해설' },
  { id: 'S3', title: 'Wikipedia, "Villa Savoye"', url: 'https://en.wikipedia.org/wiki/Villa_Savoye', kind: '해설' },
  { id: 'S4', title: 'Inexhibit, "Le Corbusier – Villa Savoye, part 2, architecture"', url: 'https://www.inexhibit.com/?p=31655', kind: '해설' },
  { id: 'S5', title: 'Floor Plan Manual Housing(Birkhäuser 2011) 수록 "Villa Floirac" 프로젝트 쪽', url: 'https://bdt.degruyter.com/?p=19554', kind: '해설' },
  { id: 'S6', title: 'Architectural Record, Naomi Pollock, "House NA"', url: 'https://www.architecturalrecord.com/articles/8801-house-na', kind: '해설' },
  { id: 'S7', title: 'Dezeen, "Garden and House by Ryue Nishizawa" (2013-01-23)', url: 'https://www.dezeen.com/2013/01/23/garden-and-house-by-ryue-nishizawa/', kind: '해설' },
  { id: 'S8', title: 'Archiweb, "House & Atelier Bow-Wow"', url: 'https://www.archiweb.cz/en/b/dum-atelier-bow-wow', kind: '해설' },
  { id: 'S9', title: 'BME habitatio(부다페스트 공대 주거설계과), "Atelier Bow-Wow – Gae House"', url: 'https://habitatio.epitesz.bme.hu/en/?p=4007', kind: '해설' },
  { id: 'S10', title: 'VMSPACE, 김현섭 "[Re-Visit SPACE] 1975년 6월호: 공간사옥 구관 다시 보기"', url: 'https://vmspace.com/report/report_view.html?base_seq=MTMxOQ==', kind: '해설' },
  { id: 'S11', title: '우리 보고서 R-2027-01-01-architect-section-1(#186), research/reports/2027-01-01-architect-section-1/', url: '', kind: '원전' },
  { id: 'S12', title: '이 보고서의 어림과 스크립트 계산(cases2.mjs, raum.mjs, gen.mjs). 원문 수치가 없는 치수', url: '', kind: '해설' },
  { id: 'S13', title: '1/1 저녁 회의록 meetings/2027-01-01-evening.md', url: '', kind: '원전' },
  { id: 'S14', title: 'docs/adr/ADR-0081-actions-take-and-give-places.md', url: '', kind: '원전' },
  { id: 'S15', title: 'Wikipedia "Double House, Utrecht"와 MVRDV 프로젝트 쪽(본문 비어 있음)', url: 'https://en.wikipedia.org/wiki/Double_House,_Utrecht', kind: '해설' },
];
const counts = claims.reduce((o, x) => ({ ...o, [x.grade]: (o[x.grade] || 0) + 1 }), {});
const countLine = `등급: 원문확인 ${counts['원문확인'] || 0} / 2차자료 ${counts['2차자료'] || 0} / 추정 ${counts['추정'] || 0}`;

const data = {
  id: 'R-2027-01-02-architect-section-2',
  title: '건축가의 단면 만드는 법 ②: 아홉 채의 단면과 매스에서 받은 자리',
  date: '2027-01-02',
  dept: 'research',
  issue: 201,
  summary: [
    `#186 의 27채에서 아홉 채(뮐러, 사보아, 보르도, NA, 가든 앤드 하우스, 알렝케르, 바우와우 둘, 공간 사옥)의 단면을 같은 축척으로 그리고 매스에서 받은 자리를 파랗게 칠했다. 수치는 대부분 어림(추정)이다.`,
    `매스와 만나는 자리는 맨 아래 ${total['맨 아래']}, 중간 ${total['중간']}, 맨 위 ${total['맨 위']}. 중간 자리(턱, 파낸 마당, 틈, 비탈 위 땅, 사선 옆면)가 ${withMid}채에 있어 #186 의 두 자리 가설은 맞지 않는다.`,
    `뮐러 주택은 원문 표고로 방 ${rooms.length}개를 적었다. 층에 매달면 오프셋 0 은 ${nZero}개뿐이고, 거실과 식당은 바닥이 1.19 m 다르지만 천장을 함께 쓴다. 천장은 위 방 바닥에서 읽어낼 수 있다.`,
    `곧은 계단 ${allStairs.length}줄은 #186 의 검사를 그대로 통과했다(테스트). MVRDV 는 열 수 있는 단면 자료가 없어 뺐다.`,
    countLine,
  ],
  abstract: `#186 은 단면이 이끄는 건축가 아홉 곳의 27채를 글로 정리하고, 단면이 매스와 맨 아래와 맨 위 두 자리에서만 만난다고 맺었다. 1/1 저녁 회의는 이 결론을 받지 않았다. 매스는 평면·입면·단면의 경계를 만드는 일이니 중간에서도 만난다는 것이다. 이 카드는 27채 가운데 자료를 열 수 있는 아홉 채의 단면을 같은 축척의 우리 폴리곤으로 그리고, 매스에서 받은 자리를 파랗게 칠해 세었다. 또 뮐러 주택의 방 열 개를 논문의 표고로 적어, 층 기준과 방 기준 두 가지로 견주었다. 결론은 셋이다. 첫째, 매스에서 받은 자리 ${total['맨 아래'] + total['중간'] + total['맨 위']}개 가운데 ${total['중간']}개가 중간이고, 아홉 채 가운데 ${withMid}채가 중간 자리를 가진다. 둘째, 라움플란은 바닥을 방마다 달리하지만 천장은 위 방 바닥이 정한다. 그래서 천장 높이는 적는 값보다 읽어내는 값에 가깝다. 셋째, 단면이 내놓는 자리는 평면에서는 높이가 다른 바닥의 이음(계단 끝, 계단참 방, 입구)이고 입면에서는 방 높이를 따르는 창이다. 치수는 뮐러 주택의 바닥 표고와 계단을 빼면 대부분 어림이다.`,
  questions: [
    '단면은 매스가 내놓은 자리를 어디서 받나. 거꾸로 단면이 입면과 평면에 내놓는 자리는 무엇인가?',
    '방마다 높이가 다른 단면은 실제로 어떻게 맞물리고, 무엇을 기준으로 적어야 하나?',
  ],
  method: `#186 의 27채에서 곳마다 한 채씩, 층 높이나 층의 짜임을 글로 적은 자료가 열리는 집을 골랐다. 아틀리에 바우와우는 두 채, MVRDV 는 0채다(더블 하우스는 층 높이가 없고 빌라 VPRO 는 너무 커서 같은 축척에 못 넣는다). 자료는 WebFetch 로 열었고 요약 모델을 거치므로, 원문의 쪽·주 번호까지 확인한 논문(뮐러 주택 표고)만 원문확인으로, 해설·잡지·교육용 쪽은 2차자료로, 어림한 치수는 추정으로 두었다. 단면은 #186 의 sec.mjs 의 판·벽·계단 함수로 그렸고, 계단 검사(check)는 고치지 않고 그대로 썼다. 자리의 층은 가장 낮은 바닥에서 반 층(1.5 m) 안이면 맨 아래, 지붕에서 반 층 안이면 맨 위로 기계적으로 나눴다. 자리 이름은 형제 카드 #196 의 이름(1층 바닥*, 턱 면*, 뜰, 덩어리 사이 틈*, 몸 아래*, 처마 선*, 지붕 면)을 따랐다.`,
  sources,
  claims,
  sections: [
    { title: '왜 다시 그렸나', body: [
      '#186 은 단면이 매스와 맨 아래와 맨 위, 두 자리에서만 만난다고 맺었다 [C25]. 1/1 회의에서 진행이 물러난 턱과 파낸 마당을 단면이 받는 그림을 보이자, 책임자는 매스가 평입단의 경계를 만드는 일이니 당연하다고 했다 [C23]. 이 카드는 그 말을 실제 집의 단면으로 확인한다.',
      '**매스에서 받은 자리**는 우리 말로, 단면이 시작할 때 이미 매스가 정해 둔 면이나 빈 곳이다. 예를 들어 사보아의 2층 마당은 몸을 파낸 빈 곳이고, 단면은 그 빈 곳을 받아 거실을 마당 쪽으로 연다 [C5] [F1]. 그림에서는 이런 자리를 모두 파란 칸으로 칠했다.',
      '그림은 아홉 장이고 축척이 모두 같다. 사람 1.7 m 를 함께 그려 방 높이를 눈으로 잴 수 있게 했다. 원문 도면을 옮기지 않고, 원문의 서술과 수치에서 우리 폴리곤으로 다시 그렸다.',
    ] },
    { title: '아홉 채의 단면', body: [
      '근대의 세 채는 매스의 자리를 셋씩 받는다 [F1]. 뮐러 주택은 비탈의 두 땅(길 쪽과 뜰 쪽)과 옥상을 받고, 그 사이를 방마다 다른 바닥으로 채운다 [C1, C4]. 사보아는 들린 몸의 밑, 파낸 2층 마당, 옥상을 받는다 [C5, C6]. 보르도 주택은 언덕을 판 아래층, 언덕과 떠 있는 몸 사이의 유리 틈, 지붕을 받는다 [C8, C9].',
      { figure: 'F1' },
      '판과 껍질의 세 채는 중간 자리가 많다 [F2]. 하우스 NA 는 판 21장이 반 층 이하씩 어긋나 남쪽에 판 턱이 나오고 [C11, C12], 가든 앤드 하우스는 판마다 유리 밖으로 남은 정원 턱이 층마다 되풀이된다 [C13]. 알렝케르 주택은 옛 벽과 새 상자 사이의 틈이 바닥에서 지붕까지 이어진다 [C14].',
      { figure: 'F2' },
      '도쿄와 서울의 세 채는 땅과 규제에서 자리를 받는다 [F3]. 바우와우 집은 파 내린 아틀리에 바닥과 기운 뒷면을 받고, 앞은 층, 뒤는 반 층 자리의 계단참 방으로 어긋난다 [C15~C17]. 가에 하우스는 낮춘 반지하와 큰 지붕의 처마 밑을 받는다 [C18]. 공간 사옥은 남쪽 길과 북쪽 땅의 높이 차를 앞뒤 묶음의 반 층 어긋남으로 받는다. 북쪽 땅이 2층 입구와 같은 높이라서, 땅에 닿는 바닥이 맨 아래가 아니라 중간에 있다 [C19~C21].',
      { figure: 'F3' },
      '아홉 장의 자리를 한 표로 모으면 아래와 같다. 받는 자리는 모두 매스(몸과 땅)에서 왔다. 내놓는 자리 가운데 평면의 것은 거의 늘 높이가 다른 바닥의 이음(계단 끝, 계단참 방, 반 층 입구)이고, 입면의 것은 방 높이를 따르는 창이다. 기물의 자리는 자료에 거의 없어 "모름"이 많다.',
      { table: placeTable },
    ] },
    { title: '두 자리 가설의 검사', body: [
      `매스와 만나는 자리는 맨 아래·맨 위만큼 중간에도 많다 [C26] [F4]. 아홉 채에서 센 자리 ${total['맨 아래'] + total['중간'] + total['맨 위']}개 가운데 맨 아래 ${total['맨 아래']}, 중간 ${total['중간']}, 맨 위 ${total['맨 위']}이다. 중간 자리가 없는 집은 가에 하우스 하나이고, 그 집도 처마 밑이라는 둘째 윗자리를 가진다.`,
      { figure: 'F4' },
      '중간 자리는 다섯 가지였다. **턱 면**(물러나거나 판이 남아 생긴 바깥 바닥: NA, 가든 앤드 하우스, 공간 사옥 5층), **뜰**(몸을 파낸 마당: 사보아), **덩어리 사이 틈**(보르도, 알렝케르), **비탈 위 땅**(뮐러 뜰, 공간 사옥 북쪽 입구), **사선에 기운 옆면**(바우와우). 우리 말로 바꾸면, #186 의 두 자리는 땅이 평평하고 몸이 곧은 상자일 때의 특수한 경우다.',
      { table: tierTable },
    ] },
    { title: '라움플란 한 채: 뮐러 주택을 두 기준으로', body: [
      '뮐러 주택은 원문에 바닥 표고가 있는 유일한 집이다. 구조 도면에서 옮긴 표고로 현관 +1.70, 거실 +2.89, 식당 +4.08, 서재 +4.59, 뒷계단 참 +5.27, 침실 +7.31, 손님 구역 +7.65 다(차고 = 0) [C1]. 계단은 집 전체가 17 cm 단이다 [C2]. 그래서 현관 → 거실, 거실 → 식당은 둘 다 일곱 단(1.19 m)이다. 원문 본문은 거실 → 식당을 여덟 단이라고 해 표고와 맞지 않는다 [C3].',
      { figure: 'F5' },
      `**층 기준**은 층(레벨)을 몇 개 두고 방마다 그 층에서 잰 오프셋을 적는 방식이다. 차고층 0, 주층 +2.89, 침실층 +7.31 세 층에 방 ${rooms.length}개를 매달면 오프셋이 0 인 방은 ${nZero}개뿐이고, ${nFlip}개는 두 층 사이 가운데 근처라 어느 층에 매달지가 규칙에 따라 바뀐다 [C28] [F6]. **방 기준**은 방마다 제 바닥과 천장을 적는 방식이다. 이쪽은 흔들림이 없지만 방 수만큼 높이가 늘어난다.`,
      { figure: 'F6' },
      `두 기준을 견주면 천장이 열쇠다. 거실(맑은 높이 약 ${salon.clear.toFixed(2)} m)과 식당(약 ${dining.clear.toFixed(2)} m)은 바닥이 1.19 m 다르지만 천장은 둘 다 침실 바닥 밑이다 [C29]. 라움플란의 높이 차는 바닥에서 만들고 천장은 위 방이 정한다. 그래서 우리에게: ADR-0081 의 "실마다 천장 높이"는 값으로 따로 적기보다 위 방의 바닥에서 읽어내고, 다를 때만 적는 편이 맞물림을 지킨다 [C24]. 이것을 결정 요청 (가)로 올린다.`,
      { table: roomTable },
    ] },
  ],
  conclusion: [
    `1) 매스와 단면은 두 자리에서만 만나지 않는다. 아홉 채에서 자리 ${total['맨 아래'] + total['중간'] + total['맨 위']}개 가운데 ${total['중간']}개가 중간(턱, 뜰, 틈, 비탈 위 땅, 사선 옆면)이고 ${withMid}채가 중간 자리를 가진다. 그래서 우리에게: 단면 조작의 받는 자리 칸에 맨 아래·맨 위만 두지 말고 #196 의 자리 이름 전체를 열어 두어야 한다. 새 이름 둘(땅 높이 차*, 옆면(사선)*)을 올린다.`,
    `2) 라움플란은 바닥을 방마다 달리하고 천장은 위 방에 맡긴다. 뮐러 주택 방 ${rooms.length}개 가운데 층에 딱 놓이는 것은 ${nZero}개다. 그래서 우리에게: 실마다 바닥 오프셋은 적되 천장은 위 실 바닥에서 읽어내는 값으로 두고, 오프셋을 잴 층은 사람이 고르게 하는 것이 흔들림이 적다(decisions.md 가·나).`,
    '3) 단면이 평면에 내놓는 자리는 높이가 다른 바닥의 이음(계단 끝, 계단참 방, 반 층 입구)이고, 입면에 내놓는 자리는 방 높이를 따르는 창이다. 그래서 우리에게: #202(평면)는 이 이음을 받는 자리로 시작할 수 있다. 남은 일은 근생 매스가 내놓는 중간 자리(정북 사선의 턱, 비탈의 땅)를 단면 조작이 받는 규칙을 생성기에서 시험하는 것과, 기물의 자리를 실제 자료에서 채우는 것이다.',
  ],
  limitations: [
    '원문확인은 뮐러 주택의 표고·계단(논문 한 편)과 우리 회의록·ADR·#186 뿐이다. 나머지 여덟 채의 높이는 모두 어림이고 그림의 치수도 어림이다. 사진이나 원문 도면과 견주지 않았다.',
    'ArchEyes(하우스 NA)와 Arquitectura Viva(알렝케르)는 이번 세션에서 접속 불가(허가 요청 시간 초과)였다. 알렝케르는 #186 의 기록을 따랐다. MVRDV 프로젝트 쪽은 본문이 비어 있었다.',
    '빌라 뮐러·빌라 사보아 위키백과와 TU Delft 논문 둘(Haus Strasser, Reduced Raumplan)은 열었지만 뮐러 주택의 천장 높이는 없었다. 천장은 위 방 바닥 − 판 두께 0.26 m 로 어림했다.',
    '나선 계단, 경사로, 사다리는 #186 의 곧은 계단 검사 대상이 아니라 검사하지 않았다. 강판 바닥(하우스 NA)도 sec.mjs 의 판 두께 0.25 m 로 그렸다.',
    '자리의 높이 층(맨 아래·중간·맨 위)은 반 층 1.5 m 문턱으로 기계적으로 나눴다. 문턱을 바꾸면 수가 조금 바뀐다(공간 사옥 남쪽 땅 1.35 m 는 맨 아래로 들어간다).',
  ],
  next: [
    '근생 매스의 중간 자리를 단면이 받기: #175 생성기의 안에서 정북 사선의 턱과 비탈 땅을 단면 조작(반 층 어긋남, 턱 정원)이 받는 규칙을 넣고 #172 13채로 셈한다(#186-나 와 합침).',
    '라움플란 기록 시험: 몰러 주택이나 바우와우 집을 "바닥 오프셋 + 천장은 위 실에서 읽기" 규칙으로 기록 한 줄씩 적어 뷰어로 되살리고, 읽어낸 천장이 실제와 어긋나는 방을 센다.',
  ],
  figures: [F1, F2, F3, F4, F5, F6],
};
data.sections.push({ title: '부록: 계단 검사표', body: ['그림에 넣은 곧은 계단을 #186 의 같은 함수로 검사한 결과다. 머리 높이는 디딤 모서리에서 바로 위 고체 밑면까지 잰 가장 작은 값이다 [C27].', { table: stairTable }] });
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json', countLine, 'stairs', allStairs.length, total, 'withMid', withMid, 'zero', nZero, 'flip', nFlip);
