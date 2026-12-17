#!/usr/bin/env node
// #79 정의서 v0.6 일괄: 바뀐 칸 표·어긋난 칸 목록·도판을 데이터에서 만들고 data.json 을 쓴다.
// 엔진이 아니다. 보고서 도판 파이프라인(0단계)이다. 외부 의존성 없음.
// 검사 K1~K6 을 모두 통과해야 data.json 이 써진다.
// 사용법: node research/reports/2026-12-17-definitions-v06/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-17-definitions-v06
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARTICLE, SOURCES, CLAIMS } from './text.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, '..', '..', '..');
const r3 = (v) => Math.round(v * 1000) / 1000;
const R3 = (pts) => pts.map((p) => [r3(p[0]), r3(p[1])]);
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points: R3(points), role, ...extra });
const pl = (points, role, extra = {}) => ({ kind: 'polyline', points: R3(points), role, ...extra });
const tx = (at, text, extra = {}) => ({ kind: 'text', at: R3([at])[0], text, size: 's', role: 'note', ...extra });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const box = (x0, y0, x1, y1, role = 'mass', extra = {}) => poly(rect(x0, y0, x1, y1), role, extra);
const arrow = (points, role = 'accent', extra = {}) => ({ kind: 'arrow', points: R3(points), role, ...extra });
const dot = (at, role = 'accent') => ({ kind: 'dot', at: R3([at])[0], role });
const dim = (a, b, extra = {}) => ({ kind: 'dim', points: R3([a, b]), role: 'note', ...extra });

const checks = [];
function check(id, name, expected, got, pass) {
  checks.push({ id, name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${id} ${name} (기대 ${expected}, 얻음 ${got})`);
}

// =====================================================================
// 데이터 1: 바뀐 칸 표 (정의서 · 칸 · 결정 · 근거)
// =====================================================================
export const CHANGES = [
  ['실', 'storey → level(원본) + container {storey | site}(파생 판정)', 'D-043 A', 'C6, C7, C8, C43'],
  ['실', '§2 정의·범위 밖: \'외부 공간(대지)\' 삭제, 바깥 실은 정의 안', 'D-043 A', 'C7, C46'],
  ['실', 'bottom / top: container = 대지면 지형 높이, top 열림 (H-79-2)', 'D-043 A 의 귀결', 'C44'],
  ['실', '§5 구성원(구역 → 실) 행', 'D-044 A, D-053 A', 'C33, C36'],
  ['실', 'ref_point 문장(이름 닻, 점 질서에 넣지 않음), §5 위치만 행', 'D-045 A', 'C31'],
  ['레벨', 'site_datum: 입력 → 읽기 전용 파생(대지 datum)', 'D-051 A', 'C9, C10'],
  ['레벨', 'entrance·step 은 레벨에 그대로, 9절 첫 질문 둘 닫음', 'D-051 A', 'C9, C10'],
  ['레벨', '§4-2 기본 평면 뷰, §5 참조(뷰 → 레벨)', 'D-047 A', 'C19'],
  ['레벨', '§5 레벨 범위(구역 → 레벨)', 'D-053 A', 'C36'],
  ['레벨', '§9 \'난간 높이 레벨\' 질문 닫음', 'D-050 A', 'C34, C35'],
  ['슬래브', 'strip_cleanup(가는 띠 정리) 자리, 문턱값은 #70', 'D-041 B', 'C11, C12'],
  ['슬래브·기둥', 'joins·쌍 표: 수직 composite 는 행 없이 동작, 행은 #72', 'D-049 C', 'C39'],
  ['난간', 'host·span·open·inset 원본 확정', 'D-042 A', 'C40'],
  ['난간·대지', 'path → line, path.free → line.free', 'D-069 B', 'C3'],
  ['난간', 'height = 입력 + required_height 기본값 + 미달 경고 확정', 'D-050 A', 'C35'],
  ['대지', 'parcels(원본) → boundary(파생) 확정', 'D-052 A', 'C38'],
  ['대지', 'datum 확정(레벨 site_datum 이 읽음)', 'D-051 A', 'C9'],
  ['대지', '바깥 실 소속 확정, 9절 결정 요청 셋 닫음', 'D-043 A', 'C6, C28'],
  ['구역', 'by·members·outline 원본 확정', 'D-044 A', 'C36'],
  ['구역', 'levels 범위·vertical 확정', 'D-053 A', 'C36'],
  ['점 질서', '원본 칸·at 세 꼴·다시 놓지 않음 확정', 'D-045 A', 'C31'],
  ['점 질서·격자', 'IFC 내보내기 확정, 격자 §5 기댐 행', 'D-046 A', 'C37'],
  ['뷰', 'view 블록 자리 확정', 'D-047 A', 'C19'],
  ['뷰', '규칙표 원본 확정, T51 → T54·T55 덧붙임', 'D-048 A', 'C13, C27'],
  ['벽·창·개구부·문', '§3 머리 위 행 \'숨은선 + (위)\' → 그리지 않음(T03 T28 T29 T34)', 'D-048 A, D-002', 'C15, C16'],
  ['창', '§3 단면 너머 = T53', 'D-048 A', 'C17'],
  ['보', '§3 \'뷰 원자\' → 뷰 정의서(표현 층)', 'D-048 A, D-047 A', 'C18, C19'],
  ['보', 'material_group 5 값 → 8 값(벽 정본)', 'D-037 B 옮김', 'C20, C21'],
  ['요소 15개', '§3 표 → 규칙표 참조 한 줄 + 요소 메모', 'D-048 A', 'C13, C45'],
  ['실·기둥·대지·점 질서', '\'기준점\' → 실 / 단면 / 대지 기준점, 점 질서의 점', 'D-059 A', 'C4'],
];

// 데이터 2: 어긋난 칸 목록. 처리 = 고침 | 결정 요청 | 남김
export const MISMATCHES = [
  ['M1', '실', 'storey(원본·필수)', 'D-043 은 container 를 \'파생 판정\'이라 하지만 판정에 쓸 레벨이 실에 없다(storey 가 사라지면)', '결정 요청', 'level 칸을 원본으로 두고 container 파생(H-79-1), 결정 요청 #79-가'],
  ['M2', '실', 'bottom / top', '층 레벨에서만 파생된다. 대지 소속 실은 위 레벨이 없다', '결정 요청', '지형 높이 + top 열림(H-79-2), 결정 요청 #79-나'],
  ['M3', '실', '§2·범위 밖', '\'외부 공간(대지)\'을 정의 밖에 둔다. D-043 은 바깥 실을 실로 본다', '고침', '삭제, 바깥 실을 정의에 넣음'],
  ['M4', '레벨', 'site_datum', '입력 칸이다. D-051 은 읽기 전용 파생', '고침', '파생으로'],
  ['M5', '레벨·대지', 'entrance 대비책', '주출입이 없으면 \'대지 원점 높이\'. 경사 대지에서 FL 이 지반 아래(대지 K8)', '결정 요청', '결정 요청 #79-다(건물 둘레 최저 지반 추천)'],
  ['M6', '벽·창·개구부·문', '§3 머리 위', '숨은선 + "(위)", role hidden. D-002·T03·T28·T29·T34 는 그리지 않음', '고침', '규칙표 참조'],
  ['M7', '벽', '§3 숨김 행', '바닥 아래·다른 요소 뒤를 가는 파선으로. D-002 와 어긋남', '고침', '행 뺌'],
  ['M8', '창', '§3 단면 너머', '행이 없다. 규칙표에는 T53', '고침', 'T53 참조'],
  ['M9', '창·문', '§3 입면 여닫이 표시', 'role hidden(파선). 규칙표 T36·T40 은 기호선 빈칸 V6', '고침', '표를 따름'],
  ['M10', '보', '§3 평면 머리 위', '\'뷰 원자\'라 적음. 뷰는 원자가 아니라 표현 층(ADR-0030 결정 5, D-047)', '고침', '문구 고침'],
  ['M11', '보', 'material_group', '5 값. 정본(벽)은 8 값', '고침', '8 값'],
  ['M12', '기둥', '§3 단면 절단', '\'위 슬래브 아랫면까지\'만. 규칙표 T10 은 관통이면 top_level 까지', '고침', '표를 따름'],
  ['M13', '슬래브', '§3 단면 절단', '\'개구부 자리\'에서만 끊김. T20 은 cuts·joins 자리', '고침', '표를 따름'],
  ['M14', '구역', '§3 경계 role', 'accent. 규칙표 T43 은 zone', '고침', '표를 따름'],
  ['M15', '점 질서', '§3', '정의서에 행이 있는데 규칙표 T51 은 \'#62 대기\'', '고침', 'T54·T55 덧붙임'],
  ['M16', '대지', '§9', '결정 요청 가·나·다가 열린 채로 남음', '고침', 'D-043·D-051·D-052 로 닫음'],
  ['M17', '대지·난간', 'path.free', 'D-069 B 는 line', '고침', 'line.free'],
  ['M18', '기둥·실', 'at, ref_point', '점 질서의 점을 참조로 받을 꼴이 없다(기둥) / 막는 규칙이 없다(실)', '결정 요청', '결정 요청 #79-라'],
  ['M19', '실·구역', 'members', '실이 쪼개지거나 합쳐져 ID 가 바뀔 때 구역 members 를 고칠 규칙이 없다', '남김', '실 9절, 다음 카드 후보'],
  ['M20', '대지·뷰', '§3 배치도', '대지는 배치도를 적지만 뷰 종류에 없다(V8)', '남김', '빈칸 V8 유지'],
  ['M21', '문·뷰', 'open_angle', '문 칸과 뷰 fill_state 가 같은 것을 둘 다 든다', '남김', '뷰 9절 열린 질문'],
  ['M22', '여러 정의서', '문장', 'D-059 A 의 추천 표기 17 가운데 \'기준점\'(K1)만 반영', '남김', '나머지 16 은 다음 카드'],
];

// 결정과 닿는 정의서(그림 1)
const DECS = [
  ['D-041 B', '가는 띠'], ['D-042 A', '난간 숙주'], ['D-043 A', '바깥 실 소속'], ['D-044 A', '구역 원본'],
  ['D-045 A', '점 질서'], ['D-046 A', '점 IFC'], ['D-047 A', 'view 블록'], ['D-048 A', '규칙표 원본'],
  ['D-049 C', 'composite 미룸'], ['D-050 A', '난간 높이'], ['D-051 A', 'datum = 대지'], ['D-052 A', '필지 목록'],
  ['D-053 A', '층 넘는 구역'], ['D-059 A', '기준점 넷'], ['D-069 B', 'path → line'],
];
const DEFS = ['실', '레벨', '슬래브', '기둥', '보', '벽', '창', '개구부', '문', '축', '격자', '난간', '대지', '구역', '점 질서', '뷰'];
const groupOf = (g) => (g === '요소 15개' ? DEFS.filter((d) => d !== '뷰') : g.split('·'));

// =====================================================================
// 검사
// =====================================================================
const changeDecs = new Set(CHANGES.flatMap((r) => r[2].match(/D-\d{3}/g) || []));
const need13 = Array.from({ length: 13 }, (_, i) => `D-0${41 + i}`);
const missing = need13.filter((d) => !changeDecs.has(d));
check('K1', '바뀐 칸 표에 D-041~D-053 이 모두 한 번 이상', '빠짐 0', `빠짐 ${missing.length}${missing.length ? ' ' + missing.join(',') : ''}`, missing.length === 0);

// K2: 실 정의서 §4 에 container 칸
const space = readFileSync(join(ROOT, 'research/elements/EL-IfcSpace-space.md'), 'utf8');
const sec4 = space.slice(space.indexOf('## 4. 3D 표현'), space.indexOf('## 4-1.'));
const hasContainer = /\| container \(소속\) \| 파생 \|/.test(sec4) && !/\| storey \(층\) \|/.test(sec4);
check('K2', '실 정의서 4절에 container 칸, storey 칸 없음', '참', hasContainer, hasContainer);
const noOutside = !/외부 공간\(대지\), 면적/.test(space);
check('K3', "실 정의서 범위 밖에서 '외부 공간(대지)' 삭제", '참', noOutside, noOutside);

// K4: 레벨 site_datum 파생
const level = readFileSync(join(ROOT, 'research/elements/EL-X-level.md'), 'utf8');
const sd = /\| site_datum \(해발\) \| m, 파생\(읽기 전용\) \|/.test(level);
check('K4', '레벨 site_datum 이 읽기 전용 파생', '참', sd, sd);

// K5: 요소 정의서 §3 에 규칙표 참조, role hidden 없음
const ELS = {
  '실': 'EL-IfcSpace-space', '레벨': 'EL-X-level', '슬래브': 'EL-IfcSlab-slab', '기둥': 'EL-IfcColumn-column', '보': 'EL-IfcBeam-beam',
  '벽': 'EL-IfcWall-wall', '창': 'EL-IfcWindow-window', '개구부': 'EL-IfcOpeningElement-opening', '문': 'EL-IfcDoor-door', '축': 'EL-X-axis',
  '격자': 'EL-X-grid', '난간': 'EL-IfcRailing-railing', '대지': 'EL-IfcSite-site', '구역': 'EL-IfcSpatialZone-zone', '점 질서': 'EL-X-point-order',
};
const view = readFileSync(join(ROOT, 'research/elements/EL-X-view.md'), 'utf8');
const tRows = new Set([...view.matchAll(/^\| (T\d\d) \|/gm)].map((m) => m[1]));
const refRows = {};
let bad = [];
for (const [name, id] of Object.entries(ELS)) {
  const s = readFileSync(join(ROOT, `research/elements/${id}.md`), 'utf8');
  const s3 = s.slice(s.indexOf('## 3. 도면 표현 규칙'), s.indexOf('\n## 4.', s.indexOf('## 3. 도면 표현 규칙')));
  const head = s3.split('\n').slice(0, 2).join(' ');
  const refs = [];
  for (const m of head.matchAll(/T(\d\d)(?:~T(\d\d))?/g)) {
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    for (let k = a; k <= b; k++) refs.push(`T${String(k).padStart(2, '0')}`);
  }
  refRows[name] = [...new Set(refs)];
  const ok = /D-048 A/.test(s3) && refs.length > 0 && refs.every((r) => tRows.has(r)) && !/role `hidden`/.test(s3) && !/^\| 뷰 \| 절단 여부/m.test(s3);
  if (!ok) bad.push(name);
}
check('K5', '요소 정의서 15개 §3 = 규칙표 참조(행 실재) + 표·hidden 없음', '어긋남 0 / 15', `어긋남 ${bad.length} / ${Object.keys(ELS).length} ${bad.join(',')}`, bad.length === 0 && Object.keys(ELS).length === 15);
const tCount = tRows.size;
check('K6', '규칙표 행 = T01~T55, 지운 행 없음', '55', tCount, tCount === 55 && tRows.has('T01') && tRows.has('T53') && tRows.has('T55'));

// =====================================================================
// F1 결정 → 정의서
// =====================================================================
const F1s = [];
{
  const RH = 0.62, GAP = 0.16, TOP = 12.6;
  const yL = (i) => TOP - i * (RH + GAP);
  const RH2 = 0.56, GAP2 = 0.17;
  const yR = (i) => TOP - i * (RH2 + GAP2);
  DECS.forEach(([d, t], i) => {
    const y1 = yL(i), y0 = y1 - RH;
    const isNew = i >= 13;
    F1s.push(box(0.2, y0, 5.6, y1, isNew ? 'ghost' : 'zone'), tx([0.4, y0 + RH / 2], `${d}  ${t}`, { anchor: 'start', role: isNew ? 'note' : 'accent' }));
  });
  DEFS.forEach((t, i) => {
    const y1 = yR(i), y0 = y1 - RH2;
    F1s.push(box(10.4, y0, 13.4, y1, 'mass'), tx([11.9, y0 + RH2 / 2], t));
  });
  const links = new Set();
  for (const [g, , decs] of CHANGES) {
    for (const d of decs.match(/D-\d{3}/g) || []) {
      const di = DECS.findIndex((x) => x[0].startsWith(d));
      if (di < 0) continue;
      for (const def of groupOf(g)) {
        const fi = DEFS.indexOf(def);
        if (fi >= 0) links.add(`${di}|${fi}`);
      }
    }
  }
  for (const k of links) {
    const [di, fi] = k.split('|').map(Number);
    F1s.push(arrow([[5.7, yL(di) - RH / 2], [10.3, yR(fi) - RH2 / 2]], di === 7 ? 'note' : di >= 13 ? 'ghost' : 'accent'));
  }
  F1s.push(tx([2.9, 13.05], '결정 (ADR-0035 + 12-15 문장 결정)'), tx([11.9, 13.05], '정의서 v0.6 일괄'));
  F1.links = links.size;
}
function F1() {}
const fig1 = {
  id: 'F1', view: 'diagram', wide: true, width: 13.6, height: 13.4,
  caption: `그림 1. 결정 열다섯이 닿는 정의서 열여섯. 왼쪽 위 열셋은 12-14 회의 결정(ADR-0035 초안), 아래 흐린 둘은 12-15 회의의 문장 결정(D-059 A, D-069 B)이다 [C1~C4]. 오른쪽은 이번에 고친 정의서다. 화살표 ${F1.links}개는 표 1 의 행에서 만들었다. D-048(흐린 회색 화살표)은 혼자 열다섯 정의서에 닿는다: 모든 요소 정의서의 §3 을 뷰 정의서의 규칙표 참조로 바꾸기 때문이다 [C13]. 개념도.`,
  shapes: F1s,
};

// =====================================================================
// F2 바깥 실의 소속: 판 위 → 층, 지반 위 → 대지, 경계 밖 → 오류 (단면)
// =====================================================================
function sitePanel(kind) {
  const S = [];
  const g = (x) => 0.0 + 0.04 * x; // 완만한 지반
  const ground = [[-1, g(-1)], [17, g(17)], [17, -1.4], [-1, -1.4]];
  S.push(poly(ground, 'mass'));
  // 건물: x 4~12, L1 0.00, L2 3.60, 지붕 7.20
  S.push(box(4, -0.25, 12, 0.0, 'cut'), box(4, 3.4, 12, 3.6, 'cut'), box(4, 7.0, 12, 7.2, 'cut'));
  S.push(box(4, 0, 4.2, 7.0, 'cut'), box(11.8, 0, 12, 7.0, 'cut'));
  S.push(pl([[-1, 3.6], [17, 3.6]], 'axis'), pl([[-1, 0], [17, 0]], 'axis'));
  S.push(tx([16.2, 3.85], 'L2'), tx([16.2, 0.28], 'L1'));
  // 대지 경계 x = 0, 15.5
  S.push(pl([[0, -1.4], [0, 7.9]], 'ghost'), pl([[15.5, -1.4], [15.5, 7.9]], 'ghost'));
  S.push(tx([0.1, 8.25], '대지 경계', { anchor: 'start' }), tx([15.4, 8.25], '대지 경계', { anchor: 'end' }));
  if (kind === 'a') {
    // 노대: L2 판 adds 12 → 14.2, 그 위 실
    S.push(box(12, 3.4, 14.2, 3.6, 'cut', { label: '' }));
    S.push(box(12.2, 3.6, 14.2, 5.6, 'zone'));
    S.push(dot([13.2, 4.2]));
    S.push(tx([13.2, 6.1], '노대 B1'), tx([13.2, 2.9], '판(adds) 위'));
  } else if (kind === 'b') {
    S.push(poly([[12.2, g(12.2)], [15.3, g(15.3)], [15.3, 2.2], [12.2, 2.2]], 'zone'));
    S.push(dot([13.7, g(13.7) + 0.6]));
    S.push(tx([13.7, 2.7], '마당 Y1'), tx([13.7, -0.75], '지반 위'));
  } else {
    S.push(poly([[15.7, g(15.7)], [16.9, g(16.9)], [16.9, 2.2], [15.7, 2.2]], 'zone'));
    S.push(dot([16.3, g(16.3) + 0.6]));
    S.push(tx([16.3, 2.7], 'Y3'), tx([13.6, -0.75], '경계 밖 지반'));
  }
  return S;
}
const fig2 = {
  id: 'F2', view: 'section', wide: true,
  caption: '그림 2. 바깥 실의 소속은 바닥이 정한다(D-043 A) [C6]. 같은 건물 단면에 바깥 실 하나씩을 놓았다. (a) 실 기준점(파란 점) 아래가 L2 판의 덧붙이는 영역이면 그 레벨을 참조하는 층에 든다. (b) 판이 없고 대지 경계 안 지반 위면 대지에 든다. (c) 대지 경계 밖이면 오류다. 판정에는 \'어느 레벨의 판인가\'가 필요해서, 실 정의서 v0.6 은 storey 를 지우는 대신 level 칸을 원본으로 두고 container 를 파생으로 적었다. 이 level 칸은 결정 문장에 없는 우리 해석이라 결정 요청 #79-가로 올린다 [C43]. #60 시험 장면(노대 B1, 마당 Y1)의 꼴을 단순화해 다시 그렸다.',
  panels: [
    { title: '판 위 → 층', width: 18, height: 10, shapes: shiftY(sitePanel('a'), 1.4) },
    { title: '지반 위 → 대지', width: 18, height: 10, shapes: shiftY(sitePanel('b'), 1.4) },
    { title: '경계 밖 → 오류', width: 18, height: 10, shapes: shiftY(sitePanel('c'), 1.4) },
  ],
};
function shiftY(shapes, dy) {
  return shapes.map((s) => {
    const o = { ...s };
    if (o.points) o.points = R3(o.points.map(([x, y]) => [x + 1, y + dy]));
    if (o.at) o.at = R3([[o.at[0] + 1, o.at[1] + dy]])[0];
    return o;
  });
}

// =====================================================================
// F3 높이 사슬: datum 의 자리 (v0.4 레벨 입력 → v0.6 대지 원본, 레벨 파생)
// =====================================================================
function chain(after) {
  const S = [];
  const B = (x0, y0, x1, y1, t, role, sub) => { S.push(box(x0, y0, x1, y1, role)); S.push(tx([(x0 + x1) / 2, (y0 + y1) / 2 + (sub ? 0.22 : 0)], t)); if (sub) S.push(tx([(x0 + x1) / 2, (y0 + y1) / 2 - 0.28], sub)); };
  B(0.3, 5.2, 4.3, 6.6, '대지', after ? 'zone' : 'mass', after ? 'datum (원본)' : 'datum 칸 없음');
  B(5.7, 5.2, 9.7, 6.6, '레벨 L1 (FL)', 'mass', after ? 'site_datum (파생)' : 'site_datum (입력)');
  B(5.7, 2.6, 9.7, 4.0, '레벨 GL', 'mass', 'entrance · step');
  B(0.3, 2.6, 4.3, 4.0, '문 D1 (주출입)', 'mass', '바깥 지반 점');
  B(5.7, 0.1, 9.7, 1.5, 'FL · GL 해발', 'mass', '파생');
  if (after) {
    S.push(arrow([[4.4, 5.9], [5.6, 5.9]], 'accent'));
    S.push(arrow([[2.3, 4.1], [2.3, 5.1]], 'accent'));
    S.push(arrow([[5.6, 3.3], [4.4, 3.3]], 'note'));
    S.push(arrow([[5.65, 3.0], [3.0, 5.15]], 'accent'));
    S.push(tx([5.0, 6.95], '읽기', { role: 'accent' }));
    S.push(tx([1.5, 4.55], '지반 높이', { role: 'accent' }));
  } else {
    S.push(poly([[5.85, 6.55], [6.25, 6.55], [6.25, 6.85], [5.85, 6.85]], 'accent'));
    S.push(tx([7.7, 7.1], '사용자가 레벨에 입력', { role: 'accent' }));
    S.push(arrow([[5.6, 3.3], [4.4, 3.3]], 'note'));
    S.push(pl([[0.3, 5.2], [4.3, 6.6]], 'ghost'));
  }
  S.push(arrow([[7.7, 5.1], [7.7, 4.1]], 'note'), arrow([[7.7, 2.5], [7.7, 1.6]], 'note'));
  return S;
}
const fig3 = {
  id: 'F3', view: 'diagram', wide: true,
  caption: '그림 3. 해발 datum 의 자리(D-051 A) [C9, C10]. (a) 레벨 v0.4: 건물 ±0 의 해발을 레벨의 site_datum 칸에 사용자가 넣었고 대지에는 칸이 없었다. (b) 레벨 v0.6: datum 은 대지의 원본 칸이다. 비우면 GL 레벨의 entrance 가 가리키는 문의 바깥 지반 높이 + step 이 기본값이 되고(#60 장면 33.40), 레벨의 site_datum 은 그 값을 읽기만 한다. GL 의 entrance·step 은 레벨에 그대로 남는다. 주출입이 없을 때의 대비책은 경사 대지에서 건물을 묻으므로 결정 요청 #79-다로 남겼다 [C29, C30]. 개념도.',
  panels: [
    { title: '레벨 v0.4', width: 10, height: 7.4, shapes: chain(false) },
    { title: '레벨 v0.6 · 대지 v0.2', width: 10, height: 7.4, shapes: chain(true) },
  ],
};

// =====================================================================
// F4 가는 띠 정리 (D-041 B), 평면 확대. 열 최대 반폭 0.20(H-400), 작은 관통 기둥 반폭 0.15(H-300)
// =====================================================================
const MINW = 0.10; // #70 제안(D-085, 결정 전)
function strip(gap, cleaned) {
  const S = [];
  const edge = 0.20 + 0.0; // 판 끝 = 축에서 열 최대 반폭(0.20)만큼 바깥 (x = 0.20)
  // 판: x ≤ edge, y −0.6 ~ 0.6, 기둥 중심 (−b, 0) 반폭 h
  const h = 0.20 - gap; // 작은 기둥 반폭
  const cx = 0, cy = 0;
  const slab = [[-0.9, -0.6], [edge, -0.6], [edge, 0.6], [-0.9, 0.6]];
  S.push(poly(slab, 'space'));
  S.push(pl([[edge, -0.6], [edge, 0.6]], 'beyond'), pl([[-0.9, -0.6], [edge, -0.6]], 'beyond'), pl([[-0.9, 0.6], [edge, 0.6]], 'beyond'));
  S.push(pl([[0, -0.75], [0, 0.75]], 'axis'));
  const jx1 = cleaned ? edge : cx + h;
  S.push(poly(rect(cx - h, cy - h, jx1, cy + h), cleaned ? 'zone' : 'ghost'));
  S.push(poly(rect(cx - h, cy - h, cx + h, cy + h), 'cut'));
  if (!cleaned && gap > 0) S.push(poly(rect(cx + h, cy - h, edge, cy + h), 'accent'));
  S.push(dim([cx + h, -0.45], [edge, -0.45], { text: gap.toFixed(2) }));
  S.push(tx([-0.45, 0.45], '판'), tx([0.02, 0.68], '받침 열 축', { anchor: 'start', size: 's' }));
  return S;
}
const g1 = 0.05, g2 = 0.15;
check('K7', '그림 4 띠 판정: 0.05 < 최소 폭(제안 0.10) → 홈, 0.15 ≥ 최소 폭 → 구멍 그대로', '홈 / 구멍', `${g1 < MINW ? '홈' : '구멍'} / ${g2 < MINW ? '홈' : '구멍'}`, g1 < MINW && !(g2 < MINW));
const fig4 = {
  id: 'F4', view: 'plan', wide: true,
  caption: '그림 4. 가는 띠 정리(D-041 B)를 판 끝 한 자리에서 확대했다. 받침 열에 H-400(반폭 0.20)과 H-300 이 섞이면 0점 선은 열 최대 반폭(0.20)에 놓이고, 관통하는 H-300 의 joins(흐린 사각)와 판 끝 사이에 띠가 남는다 [C11]. (a) 띠 0.05(파란 띠, #58 장면). (b) 띠가 최소 폭보다 좁으면 그 joins 를 판 끝까지 늘려 홈으로 합친다(파란 칸). 원본인 기둥 위치와 열 최대 반폭은 그대로다. (c) 띠가 최소 폭 이상(예 0.15)이면 joins 는 구멍으로 남는다. 최소 폭은 #70 이 정한다: 제안값 0.10 은 결정 전이라 슬래브 정의서 v0.6 은 칸 자리만 두었다 [C12]. 기둥은 단면 외곽 사각으로 그렸다(H형강의 오목한 부분 생략).',
  panels: [
    { title: '띠 0.05 (정리 전)', width: 1.4, height: 1.6, shapes: shiftXY(strip(g1, false), 1.0, 0.8) },
    { title: '띠 0.05 → 홈', width: 1.4, height: 1.6, shapes: shiftXY(strip(g1, true), 1.0, 0.8) },
    { title: '띠 0.15 → 구멍 그대로', width: 1.4, height: 1.6, shapes: shiftXY(strip(g2, false).map((s) => (s.role === 'accent' ? { ...s, role: 'space' } : s)), 1.0, 0.8) },
  ],
};
function shiftXY(shapes, dx, dy) {
  return shapes.map((s) => {
    const o = { ...s };
    if (o.points) o.points = R3(o.points.map(([x, y]) => [x + dx, y + dy]));
    if (o.at) o.at = R3([[o.at[0] + dx, o.at[1] + dy]])[0];
    return o;
  });
}

// =====================================================================
// F5 요소 정의서 §3 → 규칙표 행 (행렬). 어긋났던 행은 zone, 새 행은 accent
// =====================================================================
const MISMATCH_ROWS = new Set(['T03', 'T28', 'T29', 'T34', 'T36', 'T40', 'T53', 'T10', 'T20', 'T43']);
const NEW_ROWS = new Set(['T54', 'T55']);
const F5s = [];
{
  const names = Object.keys(ELS);
  const cw = 0.42, rh = 0.95, x0 = 3.2, top = names.length * rh + 1.0;
  for (let k = 1; k <= 55; k += 1) {
    if (k === 1 || k % 5 === 0) F5s.push(tx([x0 + (k - 0.5) * cw, top - 0.25], `T${String(k).padStart(2, '0')}`, { size: 's' }));
  }
  names.forEach((n, i) => {
    const y1 = top - 0.6 - i * rh, y0 = y1 - rh * 0.78;
    F5s.push(tx([3.0, (y0 + y1) / 2], n, { anchor: 'end' }));
    F5s.push(pl([[x0, (y0 + y1) / 2], [x0 + 55 * cw, (y0 + y1) / 2]], 'grid'));
    for (const r of refRows[n]) {
      const k = Number(r.slice(1));
      const role = NEW_ROWS.has(r) ? 'accent' : MISMATCH_ROWS.has(r) ? 'zone' : 'mass';
      F5s.push(box(x0 + (k - 1) * cw + 0.03, y0, x0 + k * cw - 0.03, y1, role));
    }
  });
}
const nRefs = Object.values(refRows).reduce((a, r) => a + r.length, 0);
const fig5 = {
  id: 'F5', view: 'diagram', wide: true, width: 26.6, height: Object.keys(ELS).length * 0.95 + 1.1,
  caption: `그림 5. 요소 정의서 열다섯의 §3 이 가리키는 표현 규칙표 행(D-048 A) [C13, C45]. 가로는 뷰 정의서 3-1절의 행 T01~T55, 세로는 정의서다. 칸 ${nRefs}개는 각 정의서 §3 첫 줄을 스크립트가 읽어 그렸다(검사 K5). 파란 칸은 v0.5 까지 정의서 §3 과 표가 어긋났던 행(머리 위 T03·T28·T29·T34, 입면 기호 T36·T40, 창 단면 너머 T53, 기둥 관통 T10, 판 joins T20, 구역 경계 T43), 진한 파란 테두리 칸은 이번에 덧붙인 점 질서 행 T54·T55 다 [C15, C17, C22~C27]. 뷰 자신의 행(T52)과 비어 있던 자리 T51 은 가리키는 정의서가 없다. 개념도.`,
  shapes: F5s,
};

// =====================================================================
// F6 어긋난 칸: 정의서별 처리 (막대)
// =====================================================================
const KINDS = ['고침', '결정 요청', '남김'];
const ROLE = { '고침': 'mass', '결정 요청': 'zone', '남김': 'ghost' };
const perDef = {};
for (const m of MISMATCHES) for (const d of m[1].split('·')) {
  const key = d === '여러 정의서' ? '여러' : d;
  perDef[key] ??= { '고침': 0, '결정 요청': 0, '남김': 0 };
  perDef[key][m[4]] += 1;
}
const F6s = [];
{
  const order = Object.keys(perDef).sort((a, b) => Object.values(perDef[b]).reduce((x, y) => x + y) - Object.values(perDef[a]).reduce((x, y) => x + y));
  const bw = 0.9, gap = 0.35, unit = 0.9;
  order.forEach((d, i) => {
    const x0 = 0.6 + i * (bw + gap);
    let y = 0.9;
    for (const k of KINDS) {
      const n = perDef[d][k];
      if (!n) continue;
      F6s.push(box(x0, y, x0 + bw, y + n * unit, ROLE[k]));
      y += n * unit;
    }
    F6s.push(tx([x0 + bw / 2, 0.45], d, { size: 's' }));
  });
  const W = 0.6 + order.length * (bw + gap);
  F6s.push(pl([[0.3, 0.9], [W, 0.9]], 'note'));
  const lx = W - 4.4;
  KINDS.forEach((k, i) => {
    const yy = 5.6 - i * 0.6;
    F6s.push(box(lx, yy, lx + 0.4, yy + 0.4, ROLE[k]), tx([lx + 0.6, yy + 0.2], `${k} ${MISMATCHES.filter((m) => m[4] === k).length}`, { anchor: 'start' }));
  });
  fig6W = W + 0.3;
}
var fig6W;
const fig6 = {
  id: 'F6', view: 'diagram', wide: true, width: fig6W, height: 6.4,
  caption: `그림 6. 어긋난 칸 ${MISMATCHES.length}개(표 2)를 정의서별로 쌓았다. 한 칸이 두 정의서에 걸치면 양쪽에 센다. 칸 높이 하나가 어긋남 하나다. 고친 것(회색)은 대부분 §3 과 규칙표, 그리고 이미 정해진 결정의 문구다. 결정 요청(파란 칸) 넷은 모두 실·레벨·기둥에서 나왔다: 결정이 정한 원칙을 칸으로 옮기려면 결정 문장에 없는 입력이나 꼴이 하나 더 필요한 자리다 [C43, C44, C29, C32]. 남긴 것(테두리)은 다음 카드나 빈칸으로 넘겼다. 막대는 표 2 에서 스크립트가 셌다.`,
  shapes: F6s,
};

// =====================================================================
// 표와 data.json
// =====================================================================
const table1 = {
  caption: `표 1. 바뀐 칸 표. ${CHANGES.length}행, 결정 D-041~D-053 열셋이 모두 한 번 이상 나온다(검사 K1). 'D-037 B 옮김'은 12-13 결정을 보 정의서에 늦게 옮긴 것이다. 정의서마다 같은 표가 'v0.6 변경(#79 일괄)' 절에 있다.`,
  head: ['정의서', '칸', '결정', '근거'],
  rows: CHANGES.map((r) => [r[0], r[1], r[2], r[3]]),
};
const table2 = {
  caption: `표 2. 어긋난 칸 목록 ${MISMATCHES.length}개. 처리: 고침 ${MISMATCHES.filter((m) => m[4] === '고침').length} · 결정 요청 ${MISMATCHES.filter((m) => m[4] === '결정 요청').length} · 남김 ${MISMATCHES.filter((m) => m[4] === '남김').length}. 결정 요청 본문은 보고서 폴더의 decisions.md 에 있다.`,
  head: ['ID', '정의서', '칸', '어긋남', '처리'],
  rows: MISMATCHES.map((m) => [m[0], m[1], m[2], m[3], `${m[4]}: ${m[5]}`]),
};
const table3 = {
  caption: '표 3. 검사. figures.mjs 가 정의서 파일을 직접 읽어 확인한다. 하나라도 실패하면 data.json 을 쓰지 않는다.',
  head: ['검사', '내용', '기대', '얻음', '결과'],
  rows: [], // 아래에서 채움
};

const FIGS = { F1: fig1, F2: fig2, F3: fig3, F4: fig4, F5: fig5, F6: fig6 };
table3.rows = checks.map((c) => [c.id, c.name, c.expected, c.got, c.pass ? '통과' : '실패']);
const TABLES = { T1: table1, T2: table2, T3: table3 };
const fill = (body) => body.map((b) => (b && typeof b === 'object' && b.tableRef ? { table: TABLES[b.tableRef] } : b));
const data = {
  ...ARTICLE,
  sections: ARTICLE.sections.map((s) => ({ ...s, body: fill(s.body) })),
  sources: SOURCES,
  claims: CLAIMS,
  figures: [fig1, fig2, fig3, fig4, fig5, fig6],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ checks, refRows, changes: CHANGES.length, mismatches: MISMATCHES.length, perDef }, null, 1) + '\n');
const g = CLAIMS.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});
console.log(`검사 ${checks.length}개 통과. 바뀐 칸 ${CHANGES.length}, 어긋난 칸 ${MISMATCHES.length}, 등급`, g);
