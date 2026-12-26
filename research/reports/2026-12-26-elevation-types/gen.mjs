// #134 입면 유형 v0: data.json 을 만든다. node gen.mjs && node scripts/report/build.mjs <이 폴더>
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { W, H, TOP, BODY, render, CELLS, SECTIONS, mv, poly, line, text, rect } from './draw.mjs';
import { QUESTIONS, TYPES, CASES, OUTSIDE, AXIS_EDIT, AXIS_NEW, STRUCTS, PAIR } from './types.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (x) => Math.round(x * 100) / 100;
const T = Object.fromEntries(TYPES.map((t) => [t.id, t]));
const circle = (x, y, r, role) => ({ kind: 'circle', at: [r2(x), r2(y)], r, role });
const arrow = (points, role = 'note') => ({ kind: 'arrow', points: points.map(([x, y]) => [r2(x), r2(y)]), role });

// ---- 그림 2: 유형 도판 (같은 몸통, 같은 축척, 두 열) ----
const plate = (() => {
  const cols = 2, gx = 4, gy = 5, ids = TYPES.map((t) => t.id), rows = Math.ceil(ids.length / cols), sh = [];
  ids.forEach((id, i) => {
    const x = 1.5 + (i % cols) * (W + gx), y = 1 + (rows - 1 - Math.floor(i / cols)) * (H + gy);
    sh.push(...mv(render(CELLS[id]()), x, y), text([x, y + H + 2.2], `${id} ${T[id].name}`, 'l', { anchor: 'start' }));
  });
  return { W: r2(cols * W + (cols - 1) * gx + 3), H: r2(rows * (H + gy) + 0.5), sh };
})();

// ---- 그림 3: 벽 단면 띠 (두 층, 바깥은 왼쪽) ----
const sections = (() => {
  const cols = 4, cw = 6.4, chh = 6.4, gx = 1.2, gy = 3, ids = TYPES.map((t) => t.id), rows = Math.ceil(ids.length / cols), sh = [];
  ids.forEach((id, i) => {
    const x = 3.6 + (i % cols) * (cw + gx), y = 1 + (rows - 1 - Math.floor(i / cols)) * (chh + gy);
    sh.push(...mv([...SECTIONS[id](), line([[-3.4, 0], [-0.4, 0]], 'beyond')], x, y), text([x - 3.3, y + chh + 1.3], `${id} ${T[id].name}`, null, { anchor: 'start' }));
  });
  return { W: r2(cols * (cw + gx) + 0.4), H: r2(rows * (chh + gy) + 0.2), sh };
})();

// ---- 그림 1: 네 물음 × 유형 (가르는 값) ----
const matrix = (() => {
  const sh = [], cx0 = 23, cw = 3.9, rh = 2.3, ids = TYPES.map((t) => t.id);
  let y = 0; const rowsOut = [];
  for (const [q, , vals] of QUESTIONS) { rowsOut.push(['h', q]); for (const v of vals) rowsOut.push(['v', v, q]); }
  const Ht = (rowsOut.length + 1.6) * rh;
  ids.forEach((id, j) => sh.push(text([cx0 + j * cw + cw / 2, Ht - rh * 0.6], id, 's')));
  rowsOut.forEach((r, i) => {
    y = Ht - (i + 1.6) * rh - rh / 2;
    if (r[0] === 'h') { sh.push(text([0.4, y], r[1], null, { anchor: 'start' }), line([[0.4, y - rh / 2 + 0.1], [cx0 + ids.length * cw, y - rh / 2 + 0.1]], 'grid')); return; }
    sh.push(text([2.0, y], r[1], 's', { anchor: 'start' }));
    ids.forEach((id, j) => { const on = T[id].q[r[2]].includes(r[1]), first = T[id].q[r[2]][0] === r[1]; if (on) sh.push(circle(cx0 + j * cw + cw / 2, y, first ? 0.75 : 0.5, first ? 'zone' : 'ghost')); });
  });
  ids.forEach((_, j) => sh.push(line([[cx0 + j * cw, 0.2], [cx0 + j * cw, Ht - rh * 1.2]], 'grid')));
  return { W: r2(cx0 + ids.length * cw + 0.6), H: r2(Ht + 0.4), sh };
})();

// ---- 그림 4: 사례 서른셋의 연도와 유형 ----
const timeline = (() => {
  const sh = [], X0 = 13, ys = [[1400, 0], [1800, 10], [1900, 18], [1950, 32], [2000, 50], [2020, 56]], xOf = (yr) => { for (let i = 1; i < ys.length; i++) if (yr <= ys[i][0]) { const [a, p] = ys[i - 1], [b, q] = ys[i]; return X0 + p + ((yr - a) / (b - a)) * (q - p); } return X0 + 56; };
  const ids = TYPES.map((t) => t.id), rh = 2.6, Ht = ids.length * rh + 4;
  ids.forEach((id, i) => { const y = Ht - (i + 1) * rh; sh.push(text([0.3, y], `${id} ${T[id].name}`, 's', { anchor: 'start' }), line([[X0, y], [X0 + 56, y]], 'grid')); });
  for (const [yr, lab] of [[1400, '1400'], [1800, '1800'], [1900, '1900'], [1950, '1950'], [2000, '2000']]) sh.push(line([[xOf(yr), 2.4], [xOf(yr), Ht - 0.6]], 'grid'), text([xOf(yr), 1.2], lab, 's'));
  const used = [];
  CASES.forEach((c, n) => {
    const i = ids.indexOf(c[4]), y = Ht - (i + 1) * rh; let x = xOf(c[2]);
    while (used.some(([ux, uy]) => uy === y && Math.abs(ux - x) < 2.1)) x += 2.1;
    used.push([x, y]);
    sh.push(circle(x, y, 0.55, c[3] === '한국' ? 'zone' : 'mass'), text([x, y + 1.15], String(n + 1), 's'));
  });
  return { W: 70, H: r2(Ht + 0.2), sh };
})();

// ---- 그림 5: 축 고침 ----
const axes = (() => {
  const sh = [], rh = 2.4, AX = ['① 위아래 나눔', '② 땅과 만남', '③ 위끝', '④ 모서리', '⑤ 구멍의 꼴', '⑥ 열린 비율', '⑦ 줄맞춤', '⑧ 창 크기의 차례', '⑨ 베이 리듬', '⑩ 대칭', '⑪ 강조하는 방향', '⑫ 층의 드러남', '⑬ 비례', '⑭ 창의 깊이', '⑮ 켜', '⑯ 뼈대의 자리', '⑰ 면끼리'];
  const Ht = AX.length * rh + 3, yOf = (i) => Ht - 2.6 - i * rh, divide = new Set([4, 14, 15]), drop = new Set([12, 16]), rule = new Set([6, 7, 8]);
  sh.push(text([0.2, Ht - 0.8], '#97 의 축 17', 's', { anchor: 'start' }), text([30, Ht - 0.8], '고친 목록에서', 's', { anchor: 'start' }));
  AX.forEach((a, i) => { const y = yOf(i); sh.push(poly(rect(0.2, y - 0.9, 16, y + 0.9), divide.has(i) ? 'zone' : drop.has(i) ? 'ghost' : 'mass'), text([0.8, y], a, 's', { anchor: 'start' })); });
  const R = [['⑱ 나눔 단위', yOf(1.5), 'zone'], ['⑲ 줄눈', yOf(3.5), 'zone'], ['⑳ 면의 굽음', yOf(5.5), 'zone'], ['㉑ 외피 두께', yOf(13), 'zone'], ['규칙(⑦⑧⑨ 에서 셈)', yOf(7.5), 'zone'], ['⑮ 켜 + 값 넷', yOf(10.5), 'zone'], ['⑯ 구조와 면 + 값 하나', yOf(15), 'zone'], ['면 축에서 뺌', yOf(16), 'ghost']];
  for (const [n, y, role] of R) sh.push(poly(rect(30, y - 0.9, 47, y + 0.9), role), text([30.6, y], n, 's', { anchor: 'start' }));
  const to = (i, y) => arrow([[16.2, yOf(i)], [29.8, y]]);
  sh.push(to(4, yOf(1.5)), ...[...rule].map((i) => to(i, yOf(7.5))), to(14, yOf(10.5)), to(13, yOf(13)), to(15, yOf(15)), to(12, yOf(16)), to(16, yOf(16)));
  return { W: 47.4, H: r2(Ht), sh };
})();

// ---- 그림 6: 유형 × 구조 방식 ----
const pairs = (() => {
  const sh = [], cx0 = 15, cw = 5.2, rh = 2.3, ids = TYPES.map((t) => t.id), Ht = (ids.length + 1.5) * rh, SH = ['벽식', '라멘', '평판', '가새', '매달기', '셸'];
  SH.forEach((s, j) => sh.push(text([cx0 + j * cw + cw / 2, Ht - rh * 0.6], s, 's')));
  ids.forEach((id, i) => {
    const y = Ht - (i + 1.5) * rh - rh / 2; sh.push(text([0.3, y], `${id} ${T[id].name}`, 's', { anchor: 'start' }), line([[0.3, y - rh / 2], [cx0 + SH.length * cw, y - rh / 2]], 'grid'));
    PAIR[id].forEach((v, j) => { const x = cx0 + j * cw + cw / 2; if (v === '●') sh.push(circle(x, y, 0.7, 'zone')); else if (v === '○') sh.push(circle(x, y, 0.55, 'ghost')); else sh.push(text([x, y], '×', 's', { role: 'ghost' })); });
  });
  return { W: r2(cx0 + SH.length * cw + 0.4), H: r2(Ht), sh };
})();

const figures = [
  { id: 'F1', view: 'diagram', width: matrix.W, height: matrix.H, units: '', shapes: matrix.sh, caption: '유형 열하나(가로)를 가르는 네 물음의 값(세로). 큰 파란 점은 그 유형의 전형 값, 작은 빈 점은 변주에서 나타나는 값이다. 값 하나가 유형 하나를 정하는 것은 판 줄눈(E5), 멀리언 격자(E4), 걷는 켜(E10)의 셋뿐이고, 나머지 여덟 유형은 값 넷의 묶음으로만 갈린다 [C41].' },
  { id: 'F2', view: 'elevation', width: plate.W, height: plate.H, shapes: plate.sh, wide: true, caption: `유형 도판. 모든 칸이 같은 몸통(폭 ${W} m, 3 m 베이 일곱, 층높이 3.2 m 다섯 층)이고 같은 축척이다. 볕은 왼쪽 위 45도에서 들어, 물러난 창은 위와 왼쪽에, 내민 것은 오른쪽 아래에 빗금 그늘을 진다. 그늘 폭이 곧 깊이다. 파란 칸은 하중을 나르는 뼈대가 면에 보이는 곳이고, 가는 선은 줄눈과 멀리언이다. 문은 폭 1.5 m, 높이 2.4 m 로 모든 칸에서 같다. 특정 건물을 옮긴 것이 아니라 유형 정의에서 다시 그렸다 [C41, C43, C44].` },
  { id: 'F3', view: 'section', width: sections.W, height: sections.H, shapes: sections.sh, caption: '같은 유형들의 벽 단면 띠(두 층). 바깥이 왼쪽이고, 진한 칸은 자른 벽과 바닥판, 가는 선은 유리, 파란 칸은 뼈대다. 창 깊이(유리가 벽 바깥 면에서 물러난 거리)와 앞 켜의 내밂이 유형마다 0 m 에서 3 m 까지 갈린다. E6 의 굽은 셸과 바닥판 사이에 남는 틈, E8 의 1.5 m 판, E10 의 3 m 회랑이 그 끝이다. 치수는 시험값이다 [C43].' },
  { id: 'F4', view: 'diagram', width: timeline.W, height: timeline.H, units: '', shapes: timeline.sh, caption: '지어진 입면 서른셋의 연도(가로, 1900~2000 을 넓혀 그림)와 유형(세로). 점 위 숫자는 표 1 의 번호이고, 파란 점이 국내 건물이다. 1945~2010 에 몰리지만 모든 유형이 둘 이상 사례를 가진다. 열주(E10)만 1900 년 이전에 있고, 이음매 없는 면(E6)은 2000 년 이후에만 있다 [C46].' },
  { id: 'F5', view: 'diagram', width: axes.W, height: axes.H, units: '', shapes: axes.sh, caption: '#97 의 축 17 을 고치는 제안. 왼쪽 파란 칸 셋(⑤ ⑮ ⑯)은 유형을 가르는 축, ⑭ 창의 깊이는 새 축 ㉑ 외피 두께가 상한을 준다. 회색은 유형 안에서 변하는 축, 흐린 칸 둘(⑬ ⑰)은 면 축 목록에서 뺄 축이다. 오른쪽 파란 칸은 새 축 넷과 값을 늘린 축이다. 모두 우리 제안이다 [C42].' },
  { id: 'F6', view: 'diagram', width: pairs.W, height: pairs.H, units: '', shapes: pairs.sh, caption: '유형(세로)과 구조 방식(가로)의 짝. 열은 차례로 내력벽·벽식, 라멘(기둥·보), 평판과 코어, 가새 튜브·다이어그리드, 매달기·거대 틀, 셸·구조 외피다. 큰 파란 점은 전형, 빈 점은 함께 설 수 있음, ×는 어려움이다. 모두 우리 판단(추정)이고 #135 구조 형식 카드에서 고칠 표다 [C42].' },
];

// ---- 출처와 주장 ----
const sources = [
  { id: 'S1', title: 'SAH Archipedia, Seagram Building (뉴욕)', url: 'https://sah-archipedia.org/node/16862', kind: '해설' },
  { id: 'S2', title: 'SAH Archipedia, John Hancock Center (시카고)', url: 'https://sah-archipedia.org/node/12859', kind: '해설' },
  { id: 'S3', title: 'Arup, HSBC Headquarters, 1 Queen\'s Road Central (설계사 작품 설명)', url: 'https://www.arup.com/en/projects/hsbc-headquarters-1-queens-road-central', kind: '원전' },
  { id: 'S4', title: 'Domus, New Century Modern (2005-02-16), 토즈 오모테산도', url: 'https://www.domusweb.it/en/architecture/2005/02/16/new-century-modern.html', kind: '해설' },
  { id: 'S5', title: 'Domus, Zollverein School (2006-09-25)', url: 'https://domusweb.it/en/architecture/2006/09/25/zollverein-school.html', kind: '해설' },
  { id: 'S6', title: 'baukunst-nrw, Zollverein School', url: 'https://www.baukunst-nrw.de/en/projects/Zollverein-School--123.htm', kind: '해설' },
  { id: 'S7', title: 'Archello, Gustavo Capanema Palace', url: 'https://archello.com/project/gustavo-capanema-palace', kind: '해설' },
  { id: 'S8', title: 'Cité de l\'architecture et du patrimoine, La Cité radieuse 자료집(PDF)', url: 'https://www.citedelarchitecture.fr/sites/default/files/documents/2017-09/fo_citeradieuse_def_0.pdf', kind: '해설' },
  { id: 'S9', title: 'Wikipedia, 31 Building', url: 'https://en.wikipedia.org/wiki/31_Building', kind: '해설' },
  { id: 'S10', title: '서울특별시 주택분야 누리집, 동대문디자인플라자(DDP) 외장패널 본격 설치 (2012)', url: 'https://news.seoul.go.kr/citybuild/archives/200861', kind: '해설' },
  { id: 'S11', title: 'Universalmuseum Joanneum, BIX media facade (쿤스트하우스 그라츠)', url: 'https://www.museum-joanneum.at/en/kunsthaus-graz/discover/bix-medienfassade', kind: '원전' },
  { id: 'S12', title: 'Architizer, Herzog & de Meuron\'s Humble Masterpiece (리콜라 창고)', url: 'https://architizer.com/blog/inspiration/stories/architectural-details-herzog-de-meuron-ricola/', kind: '해설' },
  { id: 'S13', title: '한국민족문화대백과사전, 종묘 정전', url: 'https://encykorea.aks.ac.kr/Article/E0052932', kind: '해설' },
  { id: 'S14', title: '찾기쉬운 생활법령정보, 벽면 이용 간판 표시방법(서울특별시 옥외광고물 조례 제4조)', url: 'https://www.easylaw.go.kr/CSA/template/hwp/ordin/1152/1-2-1-2/parsed/content.view.html', kind: '법령' },
  { id: 'S15', title: '이정우, 1975년 서울시 중학교 표준설계도에 관한 연구, 한국산학기술학회논문지 14(5), 2013', url: 'https://koreascience.kr/article/JAKO201318552673285.pub?lang=ko', kind: '논문' },
  { id: 'S16', title: '이선규 외, 공동주택의 평면변화에 따른 외관 입면의 다양성에 관한 연구, 한국주거학회 학술발표대회 논문집, 2005', url: 'https://koreascience.kr/article/CFKO200520417571074.page', kind: '논문' },
  { id: 'S17', title: '저장소 보고서 R-2026-12-21-elevation-forms (#97 입면 형식), 주장표', url: '', kind: '해설' },
  { id: 'S18', title: '이 보고서의 판단과 계산(types.mjs, draw.mjs, gen.mjs)', url: '', kind: '해설' },
];
const V = 'research (WebFetch 로 열람)', VR = 'research (저장소 문서)';
const C = (id, claim, source, locator, quote, grade, verifier = '') => ({ id, claim, source, locator, quote, grade, verifier });
const claims = [
  C('C1', '시그램 빌딩은 1958년에 완공되었고 미스 반 데어 로에가 필립 존슨과 함께 설계했다.', 'S1', '본문 첫 문단', '', '원문확인', V),
  C('C2', '시그램의 청동 I형 부재는 입면에 끊김 없이 같은 간격으로 서고, 유리 커튼월을 붙드는 몫도 있지만 주된 일은 한결같은 모습을 만드는 것이라고 설명된다.', 'S1', '본문 입면 서술', 'primary function is to produce a consistent aesthetic image', '원문확인', V),
  C('C3', '존 핸콕 센터는 1966~1969년에 SOM 이 지은 100층 건물이다.', 'S2', '본문 첫 문단', '', '원문확인', V),
  C('C4', '핸콕 센터의 대각 가새는 바깥에 드러나 있고, 가새 한 쌍이 18개 층에 걸친다.', 'S2', '본문 구조 서술', 'Each pair of diagonal braced tubes rise across 18 floors', '원문확인', V),
  C('C5', '다이어그리드의 마름모 한 칸은 보통 여러 층에 걸치고 그 크기가 외피에 드러난다.', 'S17', '#97 주장 C41', '', '2차자료', VR),
  C('C6', 'HSBC 본점(1986)은 기둥 넷으로 된 강철 마스트 여덟이 두 층 높이의 매달기 구조 다섯을 받치고, 그 강철 구조를 밖에 드러낸다.', 'S3', '작품 설명 본문', 'an expressed open suspended steel structure', '원문확인', V),
  C('C7', '토즈 오모테산도는 두께 30 cm 의 불규칙한 콘크리트 망이 바깥 면을 감싸고, 그 구조 부재가 곧 면의 요소다.', 'S4', '토즈 단락', 'the structural members also exist as surface elements', '원문확인', V),
  C('C8', '토즈 오모테산도에는 틀 없는 유리를 끼운 구멍이 약 270개 있다.', 'S4', '토즈 단락', 'some 270 openings', '원문확인', V),
  C('C9', '커튼월은 건물의 받치는 구조에서 떨어져 층 사이에 걸린다.', 'S17', '#97 주장 C25', '', '2차자료', VR),
  C('C10', '삼일빌딩은 김중업이 설계해 1970년에 완공했고, 지붕 높이 110 m, 31층이며 2020년에 고쳐졌다. 입면이 유리 격자라는 것은 이 문서에 없고 우리 기억이다.', 'S9', '머리말, Design and construction, General information', '', '원문확인', V),
  C('C11', '시먼스 홀은 방 하나에 여는 창 아홉이 있고, 벽의 깊이가 여름 볕을 가리고 겨울 볕을 들인다고 설명된다.', 'S17', '#97 주장 C36', '', '2차자료', VR),
  C('C12', 'DDP 외관은 저마다 모양이 다른 3차원 비정형 알루미늄 패널 45,133장으로 덮이고 면적은 33,228 m² 다.', 'S10', '보도 본문', '각기 다른 모양의 3차원 비정형 알루미늄패널 총 45,133장', '원문확인', V),
  C('C13', 'DDP 패널은 평판, 1차 곡면판, 2차 곡면판 등 네 형태와 14가지 무늬이고, 2차 곡면판이 21,738장(48.1%)으로 가장 많다.', 'S10', '보도 본문', '', '원문확인', V),
  C('C14', '쿤스트하우스 그라츠의 바깥 면은 아크릴 유리판이고, 그 뒤에 지름 40 cm 형광등 926개가 약 900 m²(폭 45 m, 높이 20 m)에 걸쳐 매체 면을 이룬다.', 'S11', 'BIX 설명 본문', 'behind the acrylic glass panels', '원문확인', V),
  C('C15', '쿤스트하우스 그라츠는 피터 쿡과 콜린 푸르니에가 설계해 2003년에 열었다.', 'S11', 'BIX 설명 본문', '', '원문확인', V),
  C('C16', '리콜라 창고(1987)의 외장은 무처리 섬유 시멘트(에터니트) 가로판이고, 다섯 켜씩 세 구간으로 판 높이가 위로 갈수록 커진다.', 'S12', '본문 재료 단락', 'larger at the top of the building than the bottom', '2차자료', V),
  C('C17', '리콜라 창고는 강철 틀에서 내민 늑재에 나무 기둥을 붙이고 그 위에 판을 건다.', 'S12', '본문 구조 단락', 'Bonded timber posts were fixed to the ribs', '2차자료', V),
  C('C18', '카파네마 궁(옛 교육보건부, 1936년 설계 시작)의 북면은 브리즈 솔레이유가 정한다.', 'S7', '작품 설명 본문', 'defined by brise-soleil', '원문확인', V),
  C('C19', '같은 건물의 남면은 온통 유리다. 설계는 코스타가 이끈 니마이어 등의 팀이고 르코르뷔지에가 조언했다.', 'S7', '작품 설명 본문', 'fully glazed', '원문확인', V),
  C('C20', '마르세유 위니테는 1945~1952년에 지어졌고 321세대(호텔 방 포함 337)이며, 집마다 바깥으로 열린 로지아가 붙고 브리즈 솔레이유가 입면에 박자를 준다.', 'S8', '1쪽, 4쪽, 7쪽', 'rythment les façades', '원문확인', V),
  C('C21', '1975년 서울시 중학교 표준설계는 편복도형 교사가 일반적이었고, 입면은 디자인 요소를 살리지 않은 채광 위주의 기능적 외관이었다.', 'S15', '초록', 'daylight-oriented, functional exterior', '원문확인', V),
  C('C22', '같은 표준설계의 교실 단위는 9.9 × 6.6 m 다.', 'S15', '초록', '', '원문확인', V),
  C('C23', '공동주택에서 발코니 같은 중간 공간은 입면의 다양성에 크게 작용한다고 분석되었다.', 'S16', '초록', '', '원문확인', V),
  C('C24', '종묘 정전은 정면 19칸, 측면 3칸이고, 신실마다 판문 밖에 퇴칸 1칸이 있다. 1395년에 세우고 1608년에 다시 지었으며 맞배지붕이다.', 'S13', '본문 건축 서술, 그림 설명', '문 밖으로 다시 퇴칸 1칸이 있다', '원문확인', V),
  C('C25', '서울시는 2008년 심의기준에서 발코니 길이를 세대마다 외벽 길이의 70% 이내로 했다.', 'S17', '#97 주장 C47', '', '2차자료', VR),
  C('C26', '발코니 확장이 보편화되면서 발코니 구성에 따른 입면의 차이가 생기지 않는다는 지적이 있다.', 'S17', '#97 주장 C49', '', '2차자료', VR),
  C('C27', '촐페라인 학교는 두께 30 cm 의 한 겹 노출 콘크리트 벽에 크기가 다른 창을 자유롭고 불규칙하게 놓고, 벽 속 관으로 광산 물을 돌려 데운다.', 'S6', '본문', 'free and irregular arrangement of window openings of various sizes', '원문확인', V),
  C('C28', '촐페라인 학교의 콘크리트 껍질은 주된 하중 부재이고, 구조로는 25 cm 로도 된다고 설계자가 보았다.', 'S5', '본문 외벽 단락', '', '원문확인', V),
  C('C29', '서울시 조례는 건물 5층 이하의 벽면에 한 업소에 간판 하나를 허용한다.', 'S14', '조례 제4조 벽면 이용 간판', '하나의 업소에 하나의 간판', '원문확인', V),
  C('C30', '가로형 간판의 세로는 위·아래층 창문 사이 벽면 폭 안이어야 하고(판류형 80 cm, 입체형 45 cm 이내), 가로는 업소 폭의 80% 이내·최대 10 m, 창문을 막지 않고 30 cm 안으로 붙인다.', 'S14', '조례 제4조 벽면 이용 간판', '', '원문확인', V),
  C('C31', '르코르뷔지에와 잔느레는 창이 기둥에서 기둥까지 이어져 가로창이 된다고 적었다.', 'S17', '#97 주장 C16', '', '2차자료', VR),
  C('C32', '독일어권 해설은 구멍 입면(창이 하나씩 제 개구부에 듦)과 띠 입면(창과 허리벽이 번갈아 옴)을 가른다.', 'S17', '#97 주장 C29, C30', '', '2차자료', VR),
  C('C33', '팔라디오는 빈 곳 위에 빈 곳이, 찬 곳 위에 찬 곳이 오게 하라고 적었다.', 'S17', '#97 주장 C6', '', '2차자료', VR),
  C('C34', '같은 다섯 원칙의 다섯째 항은 입면을 자유롭게 설계할 수 있다고 맺는다.', 'S17', '#97 주장 C17', '', '2차자료', VR),
  C('C35', '데사우 바우하우스의 모서리 창살은 사라지는 듯 보인다고 설명된다.', 'S17', '#97 주장 C56', '', '2차자료', VR),
  C('C36', '구조의 요구가 그대로 드러난 입면을 구조 입면으로 따로 두는 분류가 있다.', 'S17', '#97 주장 C27', '', '2차자료', VR),
  C('C37', '장식된 헛간은 공간과 구조가 프로그램에 봉사하고 장식은 따로 붙는 건물이며, 서부 상점의 가짜 앞면은 뒤의 실내보다 크고 높았다.', 'S17', '#97 주장 C22, C24', '', '2차자료', VR),
  C('C38', '길드 하우스(1963) 앞면을 간판 앞면(E11)의 전형으로 놓은 것은 기억에 기댄 것이다(큰 글자 간판과 가운데 큰 창).', 'S18', '표 1 의 16번', '', '추정'),
  C('C39', '표 1 에서 출처 칸이 이 번호인 사례(팔라초 파르네세, 조지 왕조 주택, 알테스 무제움, 북촌 도시한옥, 쇼켄 백화점, 찬디가르 사무국, 롱샹, 아랍 세계 연구소, 이스트게이트, 다세대 주택, 오피스텔)의 연도와 축 값은 기억과 일반 지식에 기댄 것이다.', 'S18', '표 1', '', '추정'),
  C('C40', '웨인라이트 빌딩(1891)이 기둥만 내밀어 세로를 강조하고 기단·몸통·머리로 나뉜다는 것은 기억이다.', 'S18', '표 1 의 5번', '', '추정'),
  C('C41', '유형 열하나는 사례 서른셋을 네 물음(나눔 단위, 구조와 면, 규칙, 겹)의 값으로 묶어 우리가 세운 것이다.', 'S18', 'types.mjs TYPES, 그림 1', '', '추정'),
  C('C42', '축 고침, 필요한 것·정하는 것, 구조 방식과의 짝은 우리 판단이다.', 'S18', 'types.mjs AXIS_EDIT, PAIR', '', '추정'),
  C('C43', '도판의 치수(문 1.5 × 2.4 m, 창 깊이 0~0.4 m, 발코니 1.5 m, 회랑 2~3 m)는 유형을 보이려고 정한 시험값이다.', 'S18', 'draw.mjs CELLS, SECTIONS', '', '추정'),
  C('C44', '45도 볕에서 깊이 d 로 물러난 창의 그늘은 위와 왼쪽에 폭 d 의 띠다. 도판은 이 셈으로 그늘을 그렸다.', 'S18', 'draw.mjs render()', '', '원문확인', 'research (우리 계산, 저장소 코드)'),
  C('C45', '사례 서른셋 가운데 국내는 9곳이고, 그중 흔한 건물(아파트, 다세대 주택, 상가, 학교, 오피스텔)이 5곳이다.', 'S18', '표 1', '', '원문확인', 'research (우리 셈, 표 1)'),
  C('C46', '사례 서른셋의 연대는 1800년 이전 3, 1800~1918 2, 1919~1944 4, 1945~1979 10, 1980~1999 5, 2000년 이후 9 다.', 'S18', '표 1, 그림 4', '', '원문확인', 'research (우리 셈, 표 1)'),
];

// 셈을 데이터에서 확인한다
const era = [[0, 1799], [1800, 1918], [1919, 1944], [1945, 1979], [1980, 1999], [2000, 3000]].map(([a, b]) => CASES.filter((c) => c[2] >= a && c[2] <= b).length);
const kr = CASES.filter((c) => c[3] === '한국').length, krCommon = CASES.filter((c) => c[12]).length;
if (era.join(',') !== '3,2,4,10,5,9' || kr !== 9 || krCommon !== 5 || CASES.length !== 33) throw new Error(`셈이 본문과 다르다: ${era} ${kr} ${krCommon} ${CASES.length}`);
const nCountries = new Set(CASES.map((c) => c[3])).size;
for (const t of TYPES) if (CASES.filter((c) => c[4] === t.id).length < 2) throw new Error(`${t.id} 사례가 둘 미만`);
for (const c of CASES) for (const r of c[11].split(', ')) if (!claims.find((x) => x.id === r)) throw new Error(`없는 근거 ${r}`);

// ---- 표 ----
const caseTable = { caption: `표 1. 지어진 입면 ${CASES.length}개(${nCountries}개 나라, 국내 ${kr}). 축 값은 #97 의 번호(①~⑰), 모자란 축은 이 보고서가 제안하는 새 축(⑱~㉑)이나 값이 없는 칸이다. ★ 은 국내 흔한 건물이다. 면은 한 면 또는 층 띠이고, 한 건물이 면마다 다른 유형이면 두 줄로 적었다(ADR-0043).`, head: ['#', '건물', '면', '연도', '나라', '유형', '#97 축 값', '모자란 축', '근거'], rows: CASES.map((c, i) => [String(i + 1), `${c[0]}${c[12] ? ' ★' : ''}`, c[1], String(c[2]), c[3], `${c[4]} ${T[c[4]].name}`, c[9], c[10] || '—', `[${c[11]}]`]) };
const typeTable = { caption: '표 2. 입면 유형 목록 v0. 가르는 값은 네 물음(나눔 단위 / 구조와 면 / 규칙 / 겹)의 전형 값이다. 이름은 시험 표기다.', head: ['유형', '정의', '가르는 값', '전형 둘', '변주 폭', '헷갈리는 이웃과 가르는 법'], rows: TYPES.map((t) => [`**${t.id} ${t.name}**`, t.def, QUESTIONS.map(([q]) => t.q[q][0]).join(' / '), t.typical.join(', '), t.range, `${t.neighbor} [${t.refs}]`]) };
const needTable = { caption: '표 4. 유형마다 필요한 것과 정하는 것. 조합 판정 카드의 입력으로 쓴다. 모두 우리 판단이다 [C42].', head: ['유형', '필요한 것(구조·평면에 요구)', '정하는 것(평면에 넘김)'], rows: TYPES.map((t) => [`${t.id} ${t.name}`, t.needs, t.decides]) };
const axisTable = { caption: '표 3. #97 축 17 의 고침 제안(위)과 새 축 넷(아래). 표에 없는 축 ①②③④⑩⑪⑫⑭ 는 그대로 두고 유형 안에서 변하는 축으로 쓴다 [C42].', head: ['축', '처리', '까닭 또는 값'], rows: [...AXIS_EDIT.map(([a, b, c]) => [a, b, c]), ...AXIS_NEW.map(([a, v, w]) => [`**${a}**`, '새 축', `${v}. ${w}`])] };
const pairTable = { caption: '표 5. 유형과 구조 방식의 짝(그림 6 의 표). ● 전형, ○ 함께 설 수 있음, × 어려움. 추정이다 [C42].', head: ['유형', ...STRUCTS], rows: TYPES.map((t) => [`${t.id} ${t.name}`, ...PAIR[t.id]]) };

const g = (k) => claims.filter((c) => c.grade === k).length;
const data = {
  id: 'R-2026-12-26-elevation-types', title: '입면 유형 v0: 입면 형식만으로 유형을 나누기', date: '2026-12-26', dept: 'research', issue: 134,
  summary: [
    `입면을 네 물음(면을 무엇이 나누나, 받치는 것이 어디 보이나, 되풀이가 있나, 몇 겹인가)으로 가르고 유형 ${TYPES.length}개를 세웠다: 구멍 벽, 띠창, 뼈대 격자, 유리 격자, 패널 판, 이음매 없는 면, 드러난 뼈대, 켜 입면, 흩은 창, 열주, 간판 앞면.`,
    `지어진 입면 ${CASES.length}개(${nCountries}개 나라, 1589~2014, 국내 ${kr} 가운데 흔한 건물 ${krCommon})를 유형에 놓았다. 유형마다 사례가 둘 이상이다. 같은 몸통·같은 축척 도판(그림 2)에 창 깊이·줄눈·그늘을 그렸다.`,
    '#97 의 축 17 가운데 ⑤ 구멍의 꼴, ⑮ 켜, ⑯ 뼈대의 자리가 유형을 가른다. 새 축 넷(⑱ 나눔 단위, ⑲ 줄눈, ⑳ 면의 굽음, ㉑ 외피 두께)을 더하고 ⑬ 비례와 ⑰ 면끼리는 면 축에서 빼자고 제안한다.',
    '유형마다 필요한 것과 정하는 것, 구조 방식과의 짝을 표로 적었다(추정). 어느 유형에도 안 드는 입면 여섯을 모았다.',
    `주장 ${claims.length}개: 원문확인 ${g('원문확인')} / 2차자료 ${g('2차자료')} / 추정 ${g('추정')}. 유형과 짝은 우리 판단이다.`,
  ],
  abstract: `#97 은 입면을 가르는 축 17개의 이름을 모았지만 자주 함께 나타나는 값의 묶음, 곧 유형은 세우지 않았다. 이 보고서는 지어진 입면 ${CASES.length}개를 네 물음으로 읽어 유형 ${TYPES.length}개를 세운다. 네 물음은 면을 무엇이 나누는가(나누지 않음, 구멍, 층 띠, 뼈대 칸, 판 줄눈, 멀리언 격자), 받치는 것이 어디 보이는가, 되풀이가 있는가, 면이 몇 겹인가다. 유형은 칸막이가 아니어서 한 건물도 면마다 다른 유형이 된다. 카파네마 궁은 북면이 켜 입면이고 남면이 유리 격자다. 같은 몸통·같은 축척의 도판에서 유형은 창 깊이와 그늘, 줄눈, 앞에 선 뼈대로 서로 달라 보인다. #97 의 축 가운데 유형을 가르는 것은 셋뿐이고, 패널의 줄눈과 면의 굽음과 외피 두께는 축이 없어 새로 제안한다. 유형마다 구조와 평면에 요구하는 것을 적었으나 이것과 구조 방식의 짝은 우리 판단이라 #135 에서 고쳐야 한다.`,
  questions: [
    '입면 유형을 가르는 큰 물음은 무엇인가.',
    '그 물음들로 지어진 입면을 놓으면 어떤 묶음이 나오고, 묶음마다 이름·정의·전형·벗어난 예를 적을 수 있나.',
    '#97 의 축 17개 가운데 유형을 가르는 축과 유형 안에서 변하는 축은 무엇이고, 모자란 축은 무엇인가.',
    '유형마다 구조와 평면에 무엇을 요구하나.',
  ],
  method: `#97 보고서의 축 17·값 65 와 주장표를 출발점으로 삼았다. 사례는 시대(1800년 이전부터 2000년 이후까지 여섯 구간)와 나라(${nCountries}개)가 쏠리지 않게 서른셋을 골랐고, 국내 흔한 건물 다섯(아파트, 다세대 주택, 상가, 학교, 오피스텔)을 넣었다. 사실 확인은 WebSearch 로 찾은 쪽을 WebFetch 로 열어 했다(SAH Archipedia, Arup, Domus, Archello, Cité de l'architecture, 서울시, Joanneum, 한국민족문화대백과, 생활법령, KoreaScience 초록). #97 이 이미 원문을 확인한 사실은 다시 열지 않고 #97 주장 번호를 달아 2차자료로 매겼다. 유형은 사례를 네 물음의 값으로 적은 뒤 값이 겹치는 것끼리 묶어 세웠다. 도판은 draw.mjs 가 유형 정의에서 다시 그린 폴리곤이고 사진이나 도면을 옮기지 않았다. 도판 치수는 문(1.5 × 2.4 m)을 자로 삼은 시험값이다.`,
  sources, claims,
  sections: [
    { title: '입면은 네 물음으로 갈린다', body: [
      '입면 유형은 네 물음의 값 묶음으로 가르자고 제안한다(그림 1). 첫째 물음은 **나눔 단위**, 곧 면을 처음 쪼개는 것이 무엇인가다. 벽에 뚫린 구멍, 층마다 번갈아 오는 띠, 기둥과 보의 칸, 판의 줄눈, 유리를 나누는 멀리언, 그리고 아무것도 나누지 않는 면이 있다. 둘째는 **구조와 면**, 곧 받치는 것이 면의 앞·면·뒤 중 어디에 보이는가다. 셋째는 **규칙**, 곧 되풀이가 고른가·변주하는가·흩어지는가다. 넷째는 **겹**, 곧 벽 앞에 한 겹이 더 서는가다 [C41].',
      '네 물음은 #97 의 다섯 묶음과 다르다. #97 은 한 입면을 재는 자 열일곱을 모았고, 그 자들은 서로 따로 움직인다. 유형은 그 가운데 함께 움직이는 값을 찾는 일이다. 예를 들어 띠창은 기둥이 면에서 물러나야만 선다 [C31]. 그래서 "층 띠"와 "뼈대가 뒤로"는 한 묶음으로 나타난다. 구멍 입면과 띠 입면을 가르는 독일어권 해설도 나눔 단위의 두 값을 가른 것이다 [C32].',
      '값 하나가 혼자 유형을 정하는 일은 드물다. 판 줄눈, 멀리언 격자, 걷는 켜의 셋만 그렇다. 그림 1 에서 "층 띠"는 띠창(E2), 켜 입면(E8), 간판 앞면(E11)에 함께 걸리고, 셋을 가르는 것은 겹(E8 의 앞 켜)과 규칙(E11 의 변주)이다. 우리 말로 바꾸면 유형은 네 칸짜리 열쇠이고, 열쇠의 칸 하나만 보면 이웃 유형과 헷갈린다.',
      { figure: 'F1' },
    ] },
    { title: `지어진 입면 ${CASES.length}개`, body: [
      `사례는 서른셋이고 ${nCountries}개 나라에 걸친다(표 1). 연대는 1800년 이전 셋, 1800~1918 둘, 1919~1944 넷, 1945~1979 열, 1980~1999 다섯, 2000년 이후 아홉이다 [C46]. 1945년 뒤에 몰린 것은 유형의 수가 그 뒤에 늘었기 때문이기도 하다(우리 해석). 국내 사례는 아홉이고 그중 다섯이 아파트, 다세대 주택, 상가, 학교, 오피스텔처럼 흔한 건물이다 [C45].`,
      '사례 몇은 원문을 열어 축 값을 확인했다. 핸콕 센터의 가새 한 쌍은 18개 층에 걸친다 [C4]. #97 의 ⑫ 층의 드러남에서 "묶음"이지만, 묶는 것이 기둥이 아니라 기운 가새라는 점은 지금 축에 칸이 없다. HSBC 본점은 마스트 여덟이 두 층 높이의 매달기 구조 다섯을 받친다 [C6]. 토즈 오모테산도는 30 cm 콘크리트 망이 곧 구조이자 면이고 [C7], 그 사이에 구멍 약 270개가 있다 [C8].',
      '국내 흔한 건물은 대개 두 유형이 겹친다. 판상형 아파트의 남면은 발코니 켜(E8)이고 1층은 필로티다. 발코니 같은 중간 공간이 입면을 가장 크게 바꾼다는 분석이 있고 [C23], 서울시는 발코니 길이를 외벽의 70% 안으로 묶었다 [C25]. 그러나 확장이 보통이 되면서 이 켜는 구멍 벽(E1)으로 바뀌는 중이다 [C26]. 상가 건물은 조례가 형식을 만든다. 5층 이하에는 업소마다 간판 하나를, 세로는 위아래 창 사이 벽면 폭 안으로만 달 수 있다 [C29, C30]. 그래서 간판은 허리벽에 가로로 눕고, 면은 층 띠로 읽힌다.',
      '1975년 서울시 중학교 표준설계 교사는 채광 위주의 기능적 입면이었다 [C21]. 교실 단위 9.9 m 는 [C22] 3.3 m 기둥 칸 셋으로 읽히고, 그래서 우리는 이 교사를 뼈대 격자(E3)로 놓았다. 다만 초록에는 기둥이 입면에 드러난다는 말이 없어 이 자리는 우리 추정이다.',
      { figure: 'F4' },
      { table: caseTable },
    ] },
    { title: `유형 ${TYPES.length}개`, body: [
      `유형은 열하나다(표 2). 유형마다 이름, 정의 한 문장, 네 물음의 전형 값, 전형 둘, 변주 폭, 헷갈리는 이웃과 가르는 법을 적었다 [C41]. 그림 2 는 이 열하나를 같은 몸통과 같은 축척에 그린 도판이다. 이름을 가려도 서로 달라 보이게 하려고, 유형을 가르는 차이를 깊이와 그늘로 그렸다.`,
      '그늘이 깊이를 말한다. 볕을 왼쪽 위 45도에 두면 d 만큼 물러난 창은 위와 왼쪽에 폭 d 의 그늘 띠를 진다 [C44]. 구멍 벽(E1)의 창 그늘은 0.25 m 라 가늘고, 켜 입면(E8)의 발코니는 1.5 m 를 내밀어 아래 창의 위쪽을 덮는다. 열주(E10)의 기둥은 2 m 앞에 서서 벽 전체가 그늘에 든다. 반대로 패널 판(E5)의 창은 면에 맞춰 그늘이 없고, 줄눈만 면을 나눈다 [C43].',
      { figure: 'F2' },
      '헷갈리는 짝은 셋이다. 첫째는 뼈대 격자(E3)와 유리 격자(E4)다. 둘 다 격자지만 E3 의 격자는 기둥이고 E4 의 격자는 멀리언이다. 시그램의 청동 I형 부재는 구조처럼 보이지만 주된 일은 모습을 고르게 하는 것이라고 설명된다 [C2]. 커튼월은 받치는 구조에서 떨어져 걸리므로 [C9], 격자 간격이 기둥 간격과 다르고 굵기가 0.3 m 보다 가늘면 E4 로 가르자고 제안한다.',
      '둘째는 패널 판(E5)과 이음매 없는 면(E6)이다. DDP 는 알루미늄 패널 45,133장으로 덮였으니 줄눈이 많다 [C12]. 그런데 패널이 저마다 모양이 달라 [C13] 줄눈이 고른 격자를 이루지 않는다. 우리 분류에서는 판의 수가 아니라 줄눈이 격자로 서는지가 둘을 가른다. 리콜라 창고는 판이 가로 띠로 쌓이고 위로 커지므로 [C16] 줄눈이 격자로 서는 E5 다.',
      '셋째는 드러난 뼈대(E7)와 흩은 창(E9)이다. 촐페라인 학교의 30 cm 콘크리트 벽은 하중을 나르는 껍질이고 [C27, C28], 토즈의 콘크리트 망도 그렇다 [C7]. 둘 다 "면이 곧 뼈대"지만, 촐페라인은 구멍이 벽에 흩어진 것이고 토즈는 뼈대가 무늬로 흩어진 것이다. 남는 벽이 구멍보다 넓으면 E9, 좁아서 망으로 읽히면 E7 로 가르자고 제안한다(우리 판단).',
      '그림 3 은 같은 열하나의 벽 단면 띠다. 입면에서 그늘로 보인 깊이가 단면에서는 벽 바깥 면에서 유리까지의 거리와 앞 켜의 내밂으로 보인다. 띠창(E2)의 기둥은 면에서 1.3 m 안에 서고, 유리 격자(E4)의 바닥판은 유리에서 0.3 m 떨어진다. 이음매 없는 면(E6)은 굽은 셸과 바닥판 사이에 틈이 남는다.',
      { figure: 'F3' },
      { table: typeTable },
      '유형은 면과 층 띠에 걸린다(ADR-0043). 카파네마 궁은 한 건물에서 북면이 브리즈 솔레이유의 켜이고 [C18] 남면이 온 유리다 [C19]. 그래서 표 1 에 두 줄로 적었다. 상가 건물은 1층이 유리, 2~4층이 간판 띠, 맨 위층이 주택의 낱창이라 한 면에서도 띠마다 유형이 다르다. 그림 2 의 E11 칸은 이 섞임을 한 칸에 그렸다.',
    ] },
    { title: '#97 의 축을 고친다', body: [
      '#97 의 축 17 가운데 유형을 가르는 축은 ⑤ 구멍의 꼴, ⑮ 켜, ⑯ 뼈대의 자리의 셋이다(그림 5). 나머지는 유형 안에서 변한다. 예를 들어 ① 위아래 나눔의 삼분은 구멍 벽(파르네세)에도, 뼈대 격자(웨인라이트)에도 나타난다 [C40]. 그러므로 삼분은 유형이 아니라 유형 위에 얹히는 형식이다.',
      '더할 축은 넷이다. ⑱ **나눔 단위**는 ⑤ 를 넓힌 것이다. ⑤ 의 값 가운데 띠창·격자 틀·온 유리는 구멍의 꼴이 아니라 면을 나누는 단위이기 때문이다. ⑲ **줄눈**, 곧 판과 판 사이 선이 보이는가와 그것이 층과 맞는가는 E4·E5·E6 을 가른다. ⑳ **면의 굽음**은 DDP 와 그라츠처럼 면이 겹곡으로 휘는 것을 적는다 [C12, C14]. ㉑ **외피 두께**는 창 깊이 ⑭ 의 상한을 정한다. #97 은 벽 두께를 넘는 깊은 창을 적지 못했다.',
      '뺄 축은 둘이다. ⑬ 비례(규준선)는 어느 유형도 가르지 않으므로 면 축에서 빼고 형식 "규준선"의 기술자로 내린다. ⑰ 면끼리는 한 면의 값이 아니라 면 사이의 관계라 건물 쪽 기록으로 옮긴다. ⑦ 줄맞춤, ⑧ 창 크기의 차례, ⑨ 베이 리듬은 남기되 셋을 묶어 파생 축 "규칙"을 셈한다. ⑮ 켜에는 가림막·간판·걷는 켜(열주)·매체 면의 네 값을, ⑯ 에는 "면이 곧 뼈대"를 더한다 [C42].',
      { figure: 'F5' },
      { table: axisTable },
    ] },
    { title: '유형이 구조와 평면에 요구하는 것', body: [
      '유형마다 "필요한 것"과 "정하는 것"을 적었다(표 4). 필요한 것은 그 유형이 서려면 구조와 평면이 들어줘야 하는 조건이고, 정하는 것은 유형을 고르면 평면에 넘어가는 결정이다. 조합 판정 카드는 이 두 칸을 입력으로 받는다 [C42].',
      '띠창이 가장 또렷하다. 창이 기둥에서 기둥까지 이어지려면 [C31] 기둥이 면에서 물러나고 바닥판이 내밀어야 한다. 그 대가로 평면의 칸막이는 창 어디에든 닿을 수 있다. 입면을 자유롭게 설계할 수 있다는 다섯째 원칙은 [C34] 이 짝을 말한 것으로 읽힌다(우리 해석). 반대로 내력벽 위의 구멍 벽은 빈 곳 위에 빈 곳을 두라는 규칙을 [C33] 구조가 요구한다.',
      '드러난 뼈대(E7)는 바깥 뼈대가 실제로 하중을 나를 때만 선다. 핸콕의 가새와 HSBC 의 매달기 구조가 그렇다 [C4, C6]. 이 유형을 고르면 안은 기둥 없이 넓어지지만, 창은 가새를 피해 놓여야 한다. 그림 6 은 유형과 구조 방식의 짝을 전형·가능·어려움으로 적은 것이다. 열주(E10)는 라멘에만, 이음매 없는 면(E6)은 셸·구조 외피에만 전형 짝이 있다.',
      { table: needTable },
      { figure: 'F6' },
      { table: pairTable },
    ] },
    { title: '유형 밖에 남은 입면', body: [
      '여섯 입면은 어느 유형에도 자리가 없다(표 6). 까닭은 셋으로 모인다. 면이 아니라 덩어리의 문제인 것(나카긴 캡슐 타워), 겉 격자와 받침이 어긋나는 것(루첼라이 궁의 붙인 기둥), 면이 살아 있거나 화면이 된 것(수직 숲, 전광판)이다. 토즈 오모테산도는 E7 과 E9 사이에 걸려 새 유형 "구조 무늬 면"의 후보다 [C7, C8].',
      { table: { caption: '표 6. 어느 유형에도 안 들어가는 입면과 까닭. 등급은 그 건물 사실의 등급이다.', head: ['건물', '까닭', '등급'], rows: OUTSIDE.map(([a, b, c]) => [a, b, c]) } },
      '루첼라이 궁은 "구조와 면"의 값이 둘로 갈려야 한다는 것을 보여 준다. 보이는 격자(붙인 기둥)와 받치는 것(벽)이 다르다. 우리 말로 바꾸면 ⑯ 은 "보이는 뼈대"와 "나르는 뼈대" 두 칸이 필요할 수 있다. 시그램의 I형 부재도 같은 물음을 던진다 [C2]. 이는 결정 요청 (다)에 올렸다.',
    ] },
  ],
  conclusion: [
    `입면 유형은 네 물음의 값 묶음으로 열하나가 선다. 그래서 우리에게는 사례 카드(ADR-0069 D-218)의 "입면 유형" 칸을 이 열하나와 네 물음 값으로 채울 수 있다. 서른셋 사례가 모두 자리를 얻었고, 남은 여섯은 새 값 후보다.`,
    '#97 의 축 가운데 유형을 가르는 것은 셋뿐이고, 줄눈·굽음·두께는 축이 없었다. 그래서 우리에게는 축 넷을 더하고 둘을 면 축에서 빼는 고침이 다음 정의서 개정의 안건이 된다(결정 요청 (나)).',
    '유형은 구조에 요구를 건다. 띠창은 물러난 기둥을, 드러난 뼈대는 하중을 나르는 바깥 틀을 요구한다. 그래서 우리에게는 표 4 와 그림 6 이 #135 구조 형식 카드와 조합 판정 카드의 입력이다. 짝 표는 추정이라 #135 에서 맞춰 봐야 한다.',
    '남은 일은 사례 조사(#140, #141)에서 유형을 넓히는 것, 재료·구법(#138)으로 줄눈과 두께의 값을 채우는 것, "보이는 뼈대"와 "나르는 뼈대"를 가를지 정하는 것이다.',
  ],
  limitations: [
    'en.wikipedia.org 의 일부 문서(Seagram, Capanema, Hancock)는 무인 실행 중 접속 허가를 받지 못해 열지 못했다(접속 불가). 다른 공개 자료(SAH Archipedia, Archello)로 대신했다.',
    '사례 서른셋 가운데 열하나(C39)와 웨인라이트(C40), 길드 하우스(C38)는 기억에 기댄 추정이다. 삼일빌딩도 연도·설계자만 원문으로 확인했고 입면이 유리 격자라는 것은 기억이다(C10).',
    '도면에서 문을 자로 치수를 재는 일(ADR-0069 D-219)은 하지 않았다. 사진과 도면을 내려받지 않았고, 도판 치수는 유형을 보이려는 시험값이다(C43).',
    '유형의 경계 문턱(멀리언 굵기 0.3 m, 남는 벽 비율 등)은 제안일 뿐 시험하지 않았다. #97 처럼 판정기로 돌려 보지 않았다.',
    '구조 방식과의 짝(그림 6, 표 5)은 #135 의 구조 형식 목록이 나오기 전의 우리 판단이다.',
    'WebFetch 는 요약 모델이 읽어 돌려준다. 인용문은 도구가 원문 문장이라고 표시한 것만 옮겼다.',
  ],
  next: [
    '네 물음의 값을 #97 의 판정기(judge.mjs)에 넣어 그림 2 의 열한 칸이 제 유형으로 판정되는지 본다.',
    '사례 카드 #140(쿤스트할), #141(계단실형 아파트)에서 이 유형 목록으로 자리가 정해지는지 본다.',
    '"보이는 뼈대"와 "나르는 뼈대"를 가를지(루첼라이, 시그램).',
    '국내 다세대 주택과 상가의 입면을 도면에서 문 크기로 재어 표 1 의 추정을 원문으로 바꾼다.',
  ],
  figures,
};
const figs = data.figures; data.figures = '@@FIG';
const txt = JSON.stringify(data, null, 1).replace('"@@FIG"', () => '[\n' + figs.map((f) => JSON.stringify(f)).join(',\n') + '\n]');
writeFileSync(join(DIR, 'data.json'), txt + '\n');
console.log('figures', figures.map((f) => `${f.id}:${f.shapes.length}`).join(' '), 'claims', claims.length, '원문확인', g('원문확인'), '2차', g('2차자료'), '추정', g('추정'));
