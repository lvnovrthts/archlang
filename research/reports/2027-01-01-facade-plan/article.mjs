// #193 보고서 본문. gen.mjs 가 도판(models, details + 여기의 F12~F16)과 등급 수를 넣어 data.json 을 쓴다.
import { CASES } from './cases.mjs';
import { whoTable, overview } from './table.mjs';
import { OVER } from './overall.mjs';
const V = 'research (WebFetch 로 열람, 요약 모델을 거친 본문)', R = 'research (저장소 파일 직접 읽음)';
const c = (id, claim, source, locator, quote, grade, verifier = grade === '추정' ? '' : V) => ({ id, claim, source, locator, quote, grade, verifier });
const s = (id, title, url, kind) => ({ id, title, url, kind });
const who = (name, sentence, paras, fig) => [{ h3: `${name}: ${sentence}` }, ...paras, { figure: fig }, whoTable(CASES, name, `${name}의 세 채. 빈칸(—)은 자료에 없어 비운 것, (추정)과 (어림)은 기억이나 짐작이다.`)];
// ---- 셈
const OPS = CASES.flatMap((k) => k.ops), NAMES = [...new Set(OPS.map((o) => o.name))], NEW = NAMES.filter((n) => n.endsWith('*')), OLD = NAMES.filter((n) => !n.endsWith('*'));
const n = (...a) => CASES.filter((k) => k.ops.some((o) => a.includes(o.name))).length, idx = (k, g) => k.ops.findIndex((o) => g.includes(o.name));
const ROOM = ['겹방 두르기*', '바닥 내밀기*', '창가 자리 넣기*', '문턱 자리 두기*', '벽 속에 넣기*', '칸마다 파내기*', '파내기'];
const PLAN = ['휘기', '방 폭 벌리기*', '꺾기', '반 층 어긋내기*', '흩어 놓기', '맞물리기', '어긋나 잇기', '늘이기', '갈래 뻗기', '작은 상자 모으기', '둘레로 모으기*', '중정 파기'];
const SIFT = ['나무 심기*', '칸 가르기*', '창 물리기*', '감싸기', '처마 두르기*'];
const both = (a, b) => CASES.filter((k) => idx(k, a) >= 0 && idx(k, b) >= 0), first = (a, b) => both(a, b).filter((k) => idx(k, a) < idx(k, b)).length;
const WS = OPS.filter((o) => !/추정/.test(o.why)).length, WG = OPS.length - WS;
const MINE = ['바닥 내밀기*', '겹방 두르기*', '나무 심기*', '창가 자리 넣기*', '문턱 자리 두기*', '방 폭 벌리기*', '반 층 어긋내기*'], FROM = NEW.filter((x) => !MINE.includes(x));
const row = (name, dict, mean, sen) => [name, dict, mean, sen, String(n(name))];

export const ARTICLE = {
  id: 'R-2027-01-01-facade-plan',
  title: '건축가의 입면 대하는 법 ⑦: 평면과 이어진 공간으로 읽는 입면, 아홉 곳 27채',
  date: '2027-01-01', dept: 'research', issue: 193,
  summary: [
    '입면을 방으로 대하는 아홉 곳의 27채를 여덟 장이 함께 쓰는 표로 적고, 곳마다 한 채를 네 칸 그림(F1~F9)으로, 피셔 주택과 칸첸중가의 창가를 입면·단면·평면(F10, F11)으로 그렸다. 아홉 곳의 평면 조각은 입면과 짝지어 같은 축척으로 모았다(F12~F14).',
    '이 태도에서 입면은 선이 아니라 띠다. 안과 밖 사이에 깊이가 있는 방(걸상, 베란다, 뜰, 문 앞)을 두고, 그 방의 자리가 바뀌면 입면이 바뀐다.',
    `가장 많은 조작은 둘레에 방 한 겹을 두르는 "겹방 두르기"로 ${n('겹방 두르기*')}채다. 평면을 먼저 흔들고 그다음 창가 방을 만드는 차례가 ${both(PLAN, ROOM).length}채 가운데 ${first(PLAN, ROOM)}채다.`,
    '창가 깊이가 숫자로 나온 자료는 드물다(보스코 3 m, 라르브르 블랑 7 m 넘게). 도판의 나머지 깊이는 어림이다.',
    '{{counts}}',
  ],
  abstract: `책임자는 12-31 회의에서 "누구는 입면이 평면 상에서의 변형과 연계돼서 공간으로 읽는 사람도 있을 거고"라고 했다. 이 보고서는 스테파노 보에리에서 시작해 아홉 곳의 27채가 무엇에서 시작해 어떤 조작을 어떤 차례로 거치는지를, 특히 창가 자리·발코니·겹방처럼 입면이 방이 되는 자리와 그 깊이를 좇아 읽었다. 결론은 셋이다. 첫째, 이 태도에서 입면을 정하는 값은 창의 꼴이 아니라 창가 공간의 깊이와 쓰임이다. 둘째, 차례는 대체로 평면을 먼저 흔들고, 거기 생긴 자리에 방을 두고, 마지막에 볕과 눈을 거른다. 셋째, 매스 조작 사전은 평면을 흔드는 일은 적지만 안팎 사이에 방을 두는 일은 못 적는다.`,
  questions: ['이 건축가에게 입면은 무엇인가. 직접 한 말이 있으면 원문 한 줄로.', '무엇에서 시작해 어떤 조작을 어떤 차례로 하나. 조작마다 까닭은 무엇인가.', '입면이 방이 되는 곳은 어디이고 얼마나 깊은가. 그 층의 평면과 입면은 어떻게 같이 움직이나.'],
  method: '곳마다 대표작 셋을 골라 사무소와 재단의 누리집(보에리, 헤르츠베르허, 코레아 재단, 알토 재단), 건축가의 글이 실린 잡지(Dezeen, Metalocus)를 먼저 열고, 없으면 ArchEyes, designboom, MoMA post, De Gruyter 의 해설로 채웠다. 건축가의 글이거나 그 말을 옮긴 기사를 열어 본 것만 원문확인, 해설은 2차자료, 기억은 추정으로 적었다. WebFetch 는 작은 모델이 간추린 본문을 돌려준다. 그림은 글의 치수와 기억으로 다시 만들었고 사진과는 견주지 못했다. 조작의 수는 이 보고서의 표(cases.mjs)를 세어 얻었다.',
  sources: [
    s('S1', 'Stefano Boeri Architetti, "Vertical Forest" (사무소 누리집)', 'https://www.stefanoboeriarchitetti.net/en/project/vertical-forest/', '원전'),
    s('S2', 'Stefano Boeri Architetti, "Trudo Vertical Forest" (사무소 누리집)', 'https://stefanoboeriarchitetti.net/en/project/trudo-vertical-forest', '원전'),
    s('S3', 'Stefano Boeri Architetti, "Wonderwoods" (사무소 누리집)', 'https://www.stefanoboeriarchitetti.net/en/project/wonderwoods/', '원전'),
    s('S4', 'Dezeen, "House N by Sou Fujimoto Architects" (2012, 건축가 글)', 'https://www.dezeen.com/2012/01/19/house-n-by-sou-fujimoto-architects/amp/', '원전'),
    s('S5', 'Dezeen, L\'Arbre Blanc 기사 (2019, 건축가의 말 포함)', 'https://www.dezeen.com/2019/06/20/larbre-blanc-tower-sou-fujimoto-montpellier-france/amp/', '해설'),
    s('S6', 'designboom, "Final Wooden House by Sou Fujimoto Architects" (2008)', 'https://www.designboom.com/architecture/final-wooden-house-by-sou-fujimoto-architects/', '해설'),
    s('S7', 'ArchEyes, "Fisher House by Louis Kahn"', 'https://archeyes.com/fisher-house-louis-kahn/', '해설'),
    s('S8', 'ArchEyes, "Phillips Exeter Academy Library"', 'https://archeyes.com/phillips-exeter-academy-library-louis-kahn/', '해설'),
    s('S9', 'ArchEyes, "Esherick House by Louis Kahn"', 'https://archeyes.com/?p=37671', '해설'),
    s('S10', 'Finnish Architecture Navigator, "Baker House"', 'https://www.finnisharchitecture.fi/projects/baker-house-m-i-t-senior-dormitory', '해설'),
    s('S11', 'Alvar Aalto Foundation, "Neue Vahr high-rise"', 'https://alvaraalto.fi/en/architecture/neue-vahr-highrise-residential-building', '해설'),
    s('S12', 'Alvar Aalto Foundation, "Paimio Sanatorium"', 'https://www.alvaraalto.fi/en/architecture/paimio-sanatorium/', '해설'),
    s('S13', 'Charles Correa Foundation, 주거 작품 글 모음', 'https://charlescorreafoundation.org/category/cca-projects/housing/', '원전'),
    s('S14', 'Studio Matrx, "Kanchanjunga Apartments"(코레아의 말 포함)', 'https://www.studiomatrx.org/guides/kanchanjunga-apartments', '해설'),
    s('S15', 'Studio Matrx, "Charles Correa facade design"', 'https://www.studiomatrx.org/guides/charles-correa-facade-design', '해설'),
    s('S16', 'Studio Matrx, "Geoffrey Bawa facade design"', 'https://www.studiomatrx.org/guides/geoffrey-bawa-facade-design', '해설'),
    s('S17', 'Metalocus, "House 1413 by HARQUITECTES" (사무소 글)', 'https://www.metalocus.es/en/news/house-open-landscape-house-1413-harquitectes', '원전'),
    s('S18', 'Metalocus, "ICTA-ICP by HARQUITECTES and dataAE" (사무소 글)', 'https://www.metalocus.es/en/news/icta-icp-investigation-center-harquitectes-and-dataae', '원전'),
    s('S19', 'designboom, "HARQUITECTES house 905" (2021)', 'https://designboom.com/architecture/harquitectes-metal-house-905-veranda-spain-04-13-2021', '해설'),
    s('S20', 'Dezeen, "Garden and House by Ryue Nishizawa" (2013, 건축가의 말 포함)', 'https://www.dezeen.com/2013/01/23/garden-and-house-by-ryue-nishizawa/', '해설'),
    s('S21', 'MoMA post, "The Life In Between: Ryue Nishizawa\'s Moriyama House"', 'https://post.moma.org/?p=199', '해설'),
    s('S22', 'designboom, "Towada Art Center" (2016, 건축가의 말 포함)', 'https://www.designboom.com/architecture/towada-art-center-ryue-nishizawa-12-27-2016/', '해설'),
    s('S23', 'AHH, "Centraal Beheer offices, Apeldoorn" (사무소 누리집)', 'https://ahh.nl/index.php/en/projects2/12-utiliteitsbouw/85-centraal-beheer-offices-apeldoor', '원전'),
    s('S24', 'AHH, "Montessori school, Delft" (사무소 누리집)', 'https://ahh.nl/index.php/en/projects2/9-onderwijs/114-montessori-school-delft', '원전'),
    s('S25', 'De Gruyter Building Types, "Haarlemmer Houttuinen Housing" (U. Wietzorrek)', 'https://bdt.degruyter.com/?p=19600', '해설'),
    s('S34', '이 저장소, 매스 조작 사전(#171) ops.mjs', 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-31-mass-operation-dictionary/ops.mjs', '원전'),
    s('S35', '이 저장소, 카드 #193 본문(책임자의 12-31 말)', 'https://github.com/lvnovrthts/archlang/issues/193', '원전'),
    s('S36', '이 보고서의 표(cases.mjs)', 'https://github.com/lvnovrthts/archlang/blob/claude/research-193-facade-plan/research/reports/2027-01-01-facade-plan/cases.mjs', '원전'),
    s('S37', '조사자의 기억(출처 없음)', '', '해설'),
  ],
  claims: [
    c('C1', '보스코 베르티칼레는 110 m 와 76 m 의 두 탑이고, 어긋나게 놓인 발코니가 저마다 3 m 내민다. 나무 800그루를 심었다.', 'S1', '본문 3, 6번째 문단', 'staggered and overhanging balconies, each jutting out by three meters', '원문확인'),
    c('C2', '보에리 사무소는 보스코의 입면을 표면이 아니라 입체 공간으로 볼 수 있다고 쓰고, 나무 그늘이 표면 온도를 낮춘다고 쓴다.', 'S1', '본문 9번째 문단', 'More than just surfaces, the facades can be viewed as threedimensional spaces', '원문확인'),
    c('C3', '보스코의 발코니 배치와 크기는 나무가 세 층 높이까지 자랄 것을 보고 정했다. 코어는 가운데가 아니라 평면 가장자리에 있다. 벽은 나무껍질 같은 어두운 색, 발코니 띠는 흰색 석기질 타일이다. 집은 60~400 m² 다.', 'S1', '본문 6~8, 11번째 문단', '', '원문확인'),
    c('C4', '트뤼도는 사회주택 125호, 19층, 75 m 이고 집마다 4 m² 남짓한 테라스가 있다. 네 면에 나무를 심고, 뼈대는 공장 콘크리트 조각으로 짜 값을 낮췄다.', 'S2', '본문 2, 4~6번째 문단', 'terraces of more than 4 square metres', '원문확인'),
    c('C5', '원더우즈는 104 m, 약 200호, 2025년 초에 문을 열었다. 조립식 블록 발코니가 걷는 면 아래에 화분을 품고, 테라스와 발코니는 볕을 보고 놓았으며, 7층의 식당이 두 건물을 잇는다.', 'S3', '본문 2~3, 6, 9~10번째 문단', '', '원문확인'),
    c('C6', '하우스 N 은 크기가 커지는 껍질 셋을 겹친 집이고, 바깥 껍질은 지붕 덮인 반쯤 실내인 뜰이다. 철근콘크리트, 건축면적 150.57 m², 연면적 85.51 m².', 'S4', '건축가 글 2, 6번째 문단', 'three shells of progressive size nested inside one another', '원문확인'),
    c('C7', '후지모토는 하우스 N 에서 공간도 형태도 아니라 집과 길 "사이"의 풍부함을 드러내려 했고, 길에서의 거리가 여러 단으로 이어진다고 쓴다.', 'S4', '건축가 글 3~4번째 문단', 'My intention was to make an architecture that is not about space nor about form.', '원문확인'),
    c('C8', '라르브르 블랑은 굽은 17층 탑이고 113호가 저마다 다른 쪽을 보며 발코니를 갖는다. 일부 발코니는 7 m 넘게 내민다.', 'S5', '기사 2, 8~9번째 문단', '', '2차자료'),
    c('C9', '라르브르 블랑의 건축가들은 두 층을 잇는 발코니를 온전한 거실이라고 부른다.', 'S5', '기사 10번째 문단, 건축가들의 말', 'These exceptional outside spaces are fully-fledged living rooms', '원문확인'),
    c('C10', '파이널 우든 하우스는 350 mm 각 삼나무를 쌓아 벽, 천장, 바닥, 붙박이 구석을 함께 만든다.', 'S6', '본문 둘째 단락', 'creating the walls, ceiling, floors and built in nooks', '2차자료'),
    c('C11', '피셔 주택은 7.8 × 7.8 m 와 8.7 × 7.2 m 의 두 상자가 45도로 만나는 176 m² 의 집이다(1960~1967). 하나는 자는 곳, 하나는 지내는 곳이고, 돌 기단 위에 사이프러스를 댔다.', 'S7', '머리글, 기술 정보, Form and Use 절', '', '2차자료'),
    c('C12', '피셔 주택의 큰 유리는 벽 앞면에 붙박고, 좁은 여닫는 문은 깊이 물려 비가 와도 연다. 물린 창은 여름 해를 막고, 그 깊이가 걸상과 수납이 된다. 모서리의 창가 걸상은 바닥을 늘리지 않고 자리를 보탠다.', 'S7', 'Form and Use 절, What to take 02~03', '', '2차자료'),
    c('C13', '엑서터 도서관은 한 변 33.8 m, 높이 24 m 다. 바깥 벽돌 고리에 열람 칸, 안쪽 콘크리트에 서가가 있고, 창의 티크 판이 열람 칸 한 쌍의 자리를 알린다. 벽돌 기둥은 무게를 더 받는 아래가 굵다.', 'S8', '기술 정보, Legacy 절 4~7번째와 마지막 문단', 'teak wood panels at most windows marking the location of a pair of wooden carrels', '2차자료'),
    c('C14', '매카터는 칸이 엑서터의 세 가지 공간을 세 채의 건물처럼 생각했다고 쓴다.', 'S8', 'Legacy 절의 인용(R. McCarter)', 'Kahn conceived of the three types of spaces as if they were three buildings', '2차자료'),
    c('C15', '에셔릭 주택은 13.4 × 9.5 m, 두 층, 230 m² 이고 네 띠로 나뉜 평면이다. 깊은 창벽에 큰 유리, 여닫는 덧문, 책장이 함께 있고, 앞면은 T 꼴 두 층 창, 뒷면은 붙박이 유리와 두 층 덧문 줄이다.', 'S9', '머리글, 기술 정보, Light and Windows 절, What to take 02', 'tall, deep window walls that combine large glass panes, operable shutters and built-in bookshelves', '2차자료'),
    c('C16', '칸은 자연광이 없으면 방이 아니라고 말했다. 이 집을 두고 한 말은 아니라고 글이 밝힌다.', 'S9', '기술 정보의 인용과 주 2', 'A room is not a room without natural light.', '2차자료'),
    c('C17', '베이커 하우스는 1946년에 맡아 1949년에 끝났다. 뱀 같은 꼴로 면을 늘려 강과 남쪽을 보는 방을 늘리고 찻길을 덜 보게 했다. 북쪽 면은 계단이 얼굴이 되고, 식당은 강 쪽의 낮은 채다. 방의 꼴이 특이해 가구를 따로 짰다.', 'S10', '본문', 'give the house a meandering serpentine form, increasing the length of the façade', '2차자료'),
    c('C18', '노이에 파르의 집은 바깥벽 쪽으로 넓어지는 쐐기 꼴이고, 그것이 모여 완만한 부챗살 면이 된다. 집마다 서쪽 발코니가 있고, 볕을 가장 많이 받게 하려는 것이다. 1958~62년 설계.', 'S11', '본문', 'The wedge-shaped apartments widen in the direction of the outer wall', '2차자료'),
    c('C19', '파이미오 요양원(1933 완공)의 병실 채에는 볕 쬐는 테라스가 있었고 나중에 실내로 바뀌었다. 꼭대기 층에도 볕 테라스가 있고 발코니 난간은 주황색이다.', 'S12', '본문과 사진 설명 4, 6, 9', '', '2차자료'),
    c('C20', '손마르그 아파트(1961~66)는 베란다·서재·옷방 같은 보조 공간의 띠가 비와 해를 막는 켜가 되고, 집마다 세 면이 열리며, 거실과 안방 바닥이 75 cm 다르다.', 'S13', 'Sonmarg 항목', 'a belt of auxiliary spaces (verandahs, studies, dressing rooms, etc) are arranged to form a zone of protection', '원문확인'),
    c('C21', '칸첸중가 아파트(1970~83)는 한 변 21 m, 높이 84 m 이고, 거실 둘레의 베란다가 두 겹의 방어선이 되며, 모서리에 두 층 높이 테라스 정원이 있고, 끝의 전단벽이 내민 바닥을 받친다.', 'S13', 'Kanchanjunga 항목', 'two lines of defence against the elements', '원문확인'),
    c('C22', '칸첸중가는 약 28층에 32호이고, 내민 바닥이 6 m 쯤까지라고 전하며, 집 네 꼴이 반 층씩 어긋나 맞물린다.', 'S14', 'Making it stand up 절', 'cantilevers reported to span up to about six metres', '2차자료'),
    c('C23', '코레아는 옛 방갈로가 거실 둘레에 베란다라는 보호 켜를 둘러 문제를 풀었다고 말한다.', 'S14', '글머리의 코레아 인용', 'The old bungalows solved these problems by wrapping a protective layer of verandahs around the main living areas.', '원문확인'),
    c('C24', '칸첸중가는 베란다가 모서리에 파여 있어 어느 집도 서쪽 해와 몬순 비를 곧바로 맞지 않는다.', 'S15', 'Kanchanjunga 절', '', '2차자료'),
    c('C25', '프레비 주거의 집은 폭 3 m 이고 가운데에서 6 m 로 넓어진다. 옆집과 함께 쓰는 지그재그 벽은 지진에 버티고 계단과 화장실을 담는다.', 'S13', 'PREVI 항목', '', '원문확인'),
    c('C26', '칸달라마 호텔(1991~95)은 저수지 위 벼랑을 따라 길고 얇게 편 건물이고 풀이 뼈대를 타고 오른다.', 'S16', 'Kandalama 항목', 'stretched a long, thin hotel along a cliff above the Kandalama reservoir', '2차자료'),
    c('C27', '벤토타 비치 호텔(1967~69)은 열린 로지아와 베란다와 마당으로 되어 있고, 로비가 그늘진 바깥 방이며, 바닷바람이 지나간다.', 'S16', 'Bentota 항목', 'a shaded open-air room rather than a sealed lounge', '2차자료'),
    c('C28', '스리랑카 국회의사당(1979~82)은 호수의 섬에 넓은 지붕의 채 여럿을 놓고, 깊은 처마와 열린 기둥 회랑이 물에 비친다.', 'S16', 'Parliament 항목', '', '2차자료'),
    c('C29', '카사 1413 은 옛 담의 돌을 다시 써 받치는 벽으로만 지었다. 길을 넓히는 규정 때문에 옛 담을 헐어야 했고, 집은 끊긴 마을의 선을 잇는 담이다. 2016~17년에 지었다.', 'S17', '사무소 글 1~4번째 문단', 'It is built entirely with load-bearing walls, reusing the stones from the old wall.', '원문확인'),
    c('C30', '카사 1413 의 벽 두께는 자리마다 다르고, 두꺼운 데가 집의 머무는 공간을 품는다.', 'S17', '사무소 글 5번째 문단', 'its depth will allow accommodating the house\'s more static spaces', '원문확인'),
    c('C31', '카사 1413 은 머무는 방 앞에 복도 방이 길게 이어지고, 통째로 열려 마당의 처마 밑이 된다. 330 m².', 'S17', '사무소 글 6번째 문단, 작품 자료', 'can be opened entirely as porches connected to the garden', '원문확인'),
    c('C32', 'ICTA-ICP 연구소는 40 × 40 m, 다섯 층에 지하 둘이고 9,404.65 m² 다. 콘크리트 바닥판이 열을 품는다. 2012~14년에 지었다.', 'S18', '사무소 글 2번째 문단, Structure 절, 작품 자료', '', '원문확인'),
    c('C33', 'ICTA-ICP 는 농사용 온실 겉이 저절로 여닫히며 볕과 바람을 고르고, 단열한 나무 상자가 방이 되며, 둘레 복도의 식물이 습도를 고른다. 연구실이 내는 열을 겨울에 쓰고 여름에 버린다.', 'S18', '사무소 글 3번째 문단, Skin·Patios·Wooden boxes 절', 'wrapped and protected by a low-cost exterior bioclimatic skin', '원문확인'),
    c('C34', '카사 905 는 두 층 콘크리트 블록 상자를 넓은 베란다로 두르고 나무 뼈대에 골 진 아연판을 입혔다. 창은 붙박고 움직이는 문은 속이 안 보인다. 바닥은 120 m² 까지다.', 'S19', '기사 1~4번째 문단', '', '2차자료'),
    c('C35', 'H 아키텍츠는 카사 905 에서 거의 모든 일이 베란다 방에서 일어난다고 말한다.', 'S19', '기사 3번째 문단, 사무소의 말', 'almost everything happens in the gallery', '원문확인'),
    c('C36', '니시자와는 폭 4 m 땅의 가든 앤 하우스를 벽 없이 바닥판만 쌓은 건물로 만들었다. 벽이 방을 더 좁히지 않게 하려는 것이다.', 'S20', '기사 2~3번째 문단, 니시자와의 말', 'a vertical layer of horizontal slabs to create a building without walls', '원문확인'),
    c('C37', '가든 앤 하우스는 방마다 제 뜰이 있고, 풀이 앞을 가리며, 계단은 두꺼운 바닥판의 둥근 구멍을 돌아 오른다.', 'S20', '기사 4~6번째 문단, 니시자와의 말', 'Every room... has a garden of its own', '원문확인'),
    c('C38', '모리야마 하우스(2002~05)는 얇은 강판으로 만든 상자 열 개이고, 네모 구멍이 정확히 잘려 있으며, 한 상자의 창이 다른 상자의 창과 마주 보지 않는다.', 'S21', '3번째 문단과 "Could it be that" 문단', 'with the windows of one unit never directly facing those of another', '2차자료'),
    c('C39', '니시자와는 모리야마 하우스를 두고 집이 아니라 숲속의 마을이 필요하다고 말했다.', 'S21', '4번째 문단(2017년 영화에서 옮긴 말)', 'You don\'t need a house you need a village in a forest.', '원문확인'),
    c('C40', '도와다 현대미술관(2008)은 전시실을 따로 떼어 흩고 유리 복도로 이었다. 건물과 빈터가 번갈아 서는 큰길에서 온 배치다. 전시실의 큰 유리가 작품을 길에 보인다.', 'S22', '기사 1, 3~5번째 문단', 'divided into separate entities and randomly distributed throughout the facility', '2차자료'),
    c('C41', '니시자와는 도와다에서 안의 일이 바깥 길로 끊김 없이 이어져야 한다고 말한다.', 'S22', '기사 2번째 문단, 니시자와의 말', 'must continue seamlessly onto the street outside', '원문확인'),
    c('C42', '센트럴 비헤이어(1968~72)는 1,000명을 위한 하나의 마디 있는 몸이고 탑 같은 상자 60개로 되어 있다. 층마다 다리로 이어지고 모서리마다 커피를 마시고 모이는 자리가 있다. 30,536 m².', 'S23', '작품 설명', 'In each corner there is a place to have coffee, to relax or to hold meetings.', '원문확인'),
    c('C43', '델프트 몬테소리 학교(1960~66)는 ㄴ자 교실로 집중하는 자리를 나누고, 바깥과 학교 사이의 턱을 부드럽게 하려고 문 앞과 바깥 가장자리를 다듬었다. 675 m², 여러 번 늘렸다.', 'S24', '작품 설명', 'Every effort has been made to soften the threshold between the outside world and the school.', '원문확인'),
    c('C44', '하를레머 하우트투이넨(1982)은 38호이고 폭 7 m 의 생활 골목을 끼고 있다.', 'S25', '1~2번째 절, 작품 자료', '', '2차자료'),
    c('C45', '하를레머 하우트투이넨의 위층 집 문은 반쯤 물러난 로지아에 있고, 이 로지아가 발코니·테라스·내민 창·계단·차양·걸상을 겸하며 공공과 집 사이를 잇는다.', 'S25', '3~4번째 절', '', '2차자료'),
    c('C50', '도판의 폭, 층수, 칸 수, 창 자리, 깊이 가운데 캡션과 표에 "어림"이라고 적은 값은 사진을 보지 못하고 기억으로 잡은 것이다.', 'S37', '기억', '', '추정'),
    c('C51', '보스코 2014, 트뤼도 2021, 라르브르 블랑 2019, 엑서터 1972, 카사 905 2020, 가든 앤 하우스 2011 이라는 완공 해와 도시 이름 몇 개는 글 주소와 기억에 기댔다.', 'S37', '기억', '', '추정'),
    c('C60', '매스 조작 사전에는 휘기, 꺾기, 흩어 놓기, 맞물리기, 파내기, 감싸기, 다리로 잇기, 작은 상자 모으기 등이 있고, 안팎 사이에 방을 두는 조작은 없다.', 'S34', 'OPS 목록의 name, mean', '', '원문확인', R),
    c('C61', '책임자는 입면이 평면의 변형과 이어져 공간으로 읽히는 사람이 있을 것이라고 했고, 입면도 순수한 매스에 구멍을 뚫거나 붙이거나 요철을 주는 것 아니냐고 물었다.', 'S35', '배경 2~3번째 항목', '', '원문확인', R),
    c('C62', `이 표의 조작은 ${OPS.length}개, 이름은 ${NAMES.length}가지다(사전 이름 ${OLD.length}, 별표 붙은 이름 ${NEW.length}). 창가에 방을 만드는 조작은 ${CASES.filter((k) => idx(k, ROOM) >= 0).length}채, 평면을 흔드는 조작은 ${CASES.filter((k) => idx(k, PLAN) >= 0).length}채, 거르는 조작은 ${CASES.filter((k) => idx(k, SIFT) >= 0).length}채에 나온다. 까닭 ${OPS.length}개 가운데 ${WS}개가 자료에, ${WG}개가 짐작에 기댔다.`, 'S36', 'cases.mjs 의 ops 를 셈', '', '원문확인', R),
  ],
  sections: [
    { title: '1. 왜 보고, 어떻게 읽나', body: [
      '이 장의 사람들은 입면을 그리기 전에 창가에서 무엇을 할지를 정한다. 책임자는 입면이 평면의 변형과 이어져 공간으로 읽히는 사람이 있을 것이라고 했다 [C61]. 여기서는 그 말을 "입면에 깊이가 있고, 그 깊이 안에 사람이 있다"로 좁혀 읽었다.',
      '그래서 볼 것이 셋이다. **창가 공간**, 곧 안의 벽(유리)과 바깥의 끝 선 사이에 있는 자리가 무엇인가. 그 자리의 **깊이**가 몇 m 인가. 그리고 평면이 움직일 때 입면이 어떻게 따라 움직이는가. 셋째를 보려고 아홉 곳 모두 평면 조각을 입면 바로 위에 놓아 그렸다 [F12, F13, F14].',
      '표는 여덟 장이 같은 칸을 쓴다. 이름 뒤에 별표(*)가 붙은 조작은 매스 조작 사전에 없는 것이다 [C60]. 깊이가 숫자로 나온 글은 드물었다. 보스코의 3 m 와 라르브르 블랑의 7 m 넘는 발코니, 칸첸중가의 6 m 쯤 되는 내민 바닥이 거의 전부다 [C1, C8, C22]. 나머지는 비우거나 어림이라고 적었다.',
    ] },
    { title: '2. 아홉 곳', body: [
      ...who('스테파노 보에리', '입면은 나무와 사람이 함께 쓰는 3 m 깊이의 바깥 방이다', [
        '보에리는 입면이 표면이 아니라고 직접 쓴다. "More than just surfaces, the facades can be viewed as threedimensional spaces"가 그의 말이다 [C2]. 보스코에서 그 입체의 깊이는 3 m 다 [C1].',
        '발코니의 자리를 정하는 것은 방이 아니라 나무의 키다. 나무가 세 층까지 자랄 것을 보고 위아래 발코니를 엇갈려 놓았다 [C3]. 그래서 평면에서 발코니가 옆으로 옮겨 가면 입면의 흰 띠도 옮겨 간다 [F12]. 사회주택인 트뤼도에서는 같은 생각이 집마다 4 m² 남짓한 테라스로 줄어든다 [C4].',
      ], 'F1'),
      ...who('소우 후지모토', '입면은 길에서 방까지 가는 동안 지나는 여러 겹이다', [
        '후지모토는 벽 하나로 안팎을 가르지 않는다. 하우스 N 은 껍질 셋을 겹치고 맨 바깥 겹을 지붕 덮인 뜰로 쓴다 [C6]. 그는 "공간도 형태도 아닌" 집과 길의 사이를 드러내려 했다고 쓴다 [C7].',
        '바깥에서 보이는 면은 구멍 뚫린 상자이지만, 구멍 속에 또 구멍이 보인다. 어디까지가 입면인지 한 선으로 말할 수 없다는 것이 이 집의 핵심이라고 우리는 읽는다. 라르브르 블랑에서는 겹 대신 바닥을 7 m 넘게 내밀어, 건축가들 말로 "fully-fledged living rooms"를 얻는다 [C8, C9].',
      ], 'F2'),
      ...who('루이스 칸', '입면은 사람이 창가에 앉을 만큼 두꺼운 벽이다', [
        '칸의 창은 하는 일마다 자리가 다르다. 피셔 주택에서 보는 유리는 벽 앞면에 붙박혀 있고, 바람 드는 문은 벽 속 깊이 물러나 비가 와도 열린다. 그 두 자리 사이의 깊이가 걸상과 수납이 된다 [C12].',
        '엑서터에서는 이 창가 자리가 건물의 바깥 한 바퀴를 다 채운다. 창 하나의 나무판이 열람 칸 한 쌍의 자리를 알리니, 입면의 창을 세면 앉을 자리가 세어진다 [C13]. 에셔릭 주택은 창벽의 깊이에 책장과 덧문을 짜 넣는다 [C15]. 칸이 창가를 두고 직접 한 말은 이번에 연 글에서 찾지 못했고, 자연광이 없으면 방이 아니라는 말만 옮겨져 있었다 [C16].',
      ], 'F3'),
      ...who('알바 알토', '입면은 방이 볕과 전망 쪽으로 몸을 튼 자국이다', [
        '알토의 굽은 면은 조각이 아니라 방의 셈에서 나온다. 베이커 하우스는 강과 해를 보는 방을 늘리고 찻길을 덜 보게 하려고 판을 굽혔고, 그만큼 면이 길어졌다 [C17]. 창은 같아도 방마다 보는 쪽이 다르다 [F4].',
        '노이에 파르에서는 방의 꼴이 입면을 만든다. 집이 바깥벽 쪽으로 넓어지는 쐐기라서, 여러 집을 나란히 놓으면 면이 저절로 부챗살로 휜다 [C18]. 평면의 벽 각도와 입면의 굽이가 한 값이라는 뜻이다. 알토가 입면을 두고 직접 한 말은 찾지 못했다.',
      ], 'F4'),
      ...who('찰스 코레아', '입면은 해와 비를 받아 내는 베란다 한 겹이다', [
        '코레아의 시작은 옛 방갈로다. 그는 옛집이 "a protective layer of verandahs"를 거실 둘레에 둘러 더위와 비를 풀었다고 말한다 [C23]. 손마르그에서는 베란다와 서재와 옷방을 띠로 모아 그 켜를 만든다 [C20].',
        '칸첸중가는 그 켜를 모서리에 몰아 두 층 높이로 비운다. 한 바퀴 두르는 대신 바람과 전망이 드는 자리를 크게 판 것이다 [C21]. 그래서 입면에 남는 것은 창이 아니라 커다란 빈 모서리이고, 평면에서는 그 자리가 두 방이 함께 쓰는 바깥 방이다 [F11, F13].',
      ], 'F5'),
      ...who('제프리 바와', '입면은 벽이 끝나는 곳이 아니라 그늘이 끝나는 곳이다', [
        '바와의 건물은 바깥벽을 찾기 어렵다. 벤토타 비치 호텔의 로비는 막힌 방이 아니라 바닷바람이 지나는 그늘진 바깥 방이고 [C27], 국회의사당의 끝은 깊은 처마와 열린 기둥 회랑이다 [C28]. 제목의 문장은 이 셋을 묶은 우리 해석이다.',
        '칸달라마는 벼랑을 따라 길고 얇게 펴서 풀이 뼈대를 타고 오르게 했다 [C26]. 그림의 발코니 겹과 기둥 칸은 기억으로 잡았다 [C50]. 이번에 연 글은 해설뿐이라, 바와에 관한 까닭은 거의 짐작이다.',
      ], 'F6'),
      ...who('H 아키텍츠', '입면은 방을 품을 만큼 두껍거나, 통째로 열리는 복도 방이다', [
        '카사 1413 은 벽과 방을 나누지 않는다. 헐어야 했던 옛 담의 돌로 담을 다시 쌓고, 두께를 자리마다 바꿔 두꺼운 데에 머무는 방을 넣었다 [C29, C30]. 길에서 보면 담이고 평면에서 보면 침실이다 [F7, F14].',
        '마당 쪽은 반대다. 복도 방이 길게 이어지고 통째로 열려 처마 밑이 된다 [C31]. 카사 905 에서는 이 겹방이 한 바퀴를 돌고, 사무소는 "almost everything happens in the gallery"라고 말한다 [C35]. 겹방이 덤이 아니라 집의 가운데가 된 셈이다.',
      ], 'F7'),
      ...who('니시자와 류에', '입면은 방과 뜰을 어디에 놓았는지가 그대로 보이는 것이다', [
        '니시자와는 입면을 따로 그리지 않아도 되게 만든다. 가든 앤 하우스에서 그가 쌓은 것은 "a building without walls"다 [C36]. 층마다 방과 뜰의 자리가 바뀌고, 앞에서 보이는 것은 그 자리의 차이와 풀이다 [C37].',
        '방을 떼어 흩으면 입면이 여러 면으로 갈라진다. 모리야마 하우스는 상자 열 개이고 창끼리 마주 보지 않게 자리를 고른다 [C38]. 평면에서 상자를 옮기면 창도 옮겨야 한다. 투명 쪽 태도와 가깝지만 그가 먼저 정하는 것은 유리가 아니라 방의 자리라고 읽었다.',
      ], 'F8'),
      ...who('헤르만 헤르츠베르허', '입면은 이웃과 마주치는 문 앞의 자리다', [
        '헤르츠베르허의 창가 공간은 볕보다 사람을 본다. 하를레머 하우트투이넨의 로지아는 반은 집 안으로 파고 반은 골목으로 내밀어, 발코니이자 문 앞이자 걸상이자 아래층의 차양이 된다 [C45]. 한 자리에 쓰임이 여섯 가지쯤 겹친다.',
        '학교와 사무소에서도 같은 자리를 찾는다. 델프트 학교에서는 "Every effort has been made to soften the threshold"라고 쓰고 [C43], 센트럴 비헤이어에서는 상자의 모서리마다 커피 마시는 자리를 둔다 [C42]. 그의 입면은 문턱을 넓힌 것이라고 우리는 읽는다.',
      ], 'F9'),
    ] },
    { title: '3. 한 칸을 크게, 그리고 평면 조각', body: [
      '벽 속의 자리로는 피셔 주택이 본보기다. 유리와 문이 앞뒤로 어긋나 있어 그 사이가 저절로 걸상 자리가 된다 [C12]. 창을 어디에 낼지보다 유리를 벽의 어느 깊이에 둘지가 먼저다 [F10].', { figure: 'F10' },
      '바깥의 자리로는 칸첸중가가 본보기다. 두 층 높이로 비웠기 때문에 깊어도 어둡지 않고, 위층 바닥이 해와 비를 막는다 [C21, C24]. 어둡지 않다는 말은 단면에서 미룬 해석이다 [F11].', { figure: 'F11' },
      '아홉 곳의 평면 조각을 입면 위에 놓으면 한 가지가 되풀이된다. 파란 자리(창가 방)를 평면에서 옮기면 입면이 바뀌고, 옮기지 않으면 바뀌지 않는다. 보스코의 띠, 칸첸중가의 빈 모서리, 하를레머의 로지아가 다 그렇다 [C1, C21, C45].', { figure: 'F12' }, { figure: 'F13' }, { figure: 'F14' },
      '깊이로 줄을 세우면 세 무리가 나온다. 1 m 가 안 되면 앉는 자리, 2~3 m 면 걷고 머무는 겹방, 7 m 안팎이면 거실이나 정원이다 [F15, F16]. 다만 이 줄에서 자료의 숫자는 3 m 와 7 m 넘게뿐이고 나머지는 어림이라, 무리가 나뉜다는 것까지만 말할 수 있다 [C1, C8, C50].', { figure: 'F15' }, { figure: 'F16' },
    ] },
    { title: '4. 27채를 한눈에', body: [
      overview(CASES, '27채의 조작 차례. 별표(*)는 매스 조작 사전에 없는 이름.'),
      `가장 많은 조작은 겹방 두르기로 ${n('겹방 두르기*')}채다. 바닥 내밀기와 나무 심기가 ${n('바닥 내밀기*')}채씩, 칸 가르기가 ${n('칸 가르기*')}채로 뒤를 잇는다. 창가에 방을 만드는 조작(겹방 두르기, 바닥 내밀기, 창가 자리 넣기, 문턱 자리 두기, 벽 속에 넣기, 파내기, 칸마다 파내기)을 하나라도 가진 것은 ${CASES.filter((k) => idx(k, ROOM) >= 0).length}채다 [C62].`,
      `되풀이되는 첫 짝은 "평면을 흔들고, 창가에 방을 둔다"이다. 둘 다 가진 ${both(PLAN, ROOM).length}채 가운데 ${first(PLAN, ROOM)}채가 평면을 먼저 흔든다. 여기서 평면을 흔든다는 것은 굽히고, 벌리고, 돌리고, 흩고, 반 층 어긋내는 일이다. 차례는 우리가 설명을 읽고 세운 것이라 경향으로만 읽는다 [C62].`,
      `둘째 짝은 "창가에 방을 두고, 거른다"이다. 둘 다 가진 ${both(ROOM, SIFT).length}채 가운데 ${first(ROOM, SIFT)}채가 방을 먼저 둔다. 거르는 것은 나무, 덧문, 물린 문이다. 거꾸로 거르기를 먼저 하는 것은 피셔와 에셔릭, 하우스 N, ICTA-ICP 인데, 이들은 벽이나 껍질이 먼저 있고 그 두께나 속을 나중에 방으로 쓴다 [C12, C15, C62].`,
      `창가 방을 만들지 않는 다섯 채도 이유가 있다. 베이커와 프레비는 방의 꼴 자체가 면을 만들고, 모리야마와 도와다는 방을 흩어 그 사이를 뜰로 쓰며, 국회의사당은 처마가 그 일을 한다 [C17, C25, C28, C38, C40].`,
    ] },
    { title: '5. 매스 조작 사전으로 적히는 것과 안 적히는 것', body: [
      `평면을 흔드는 일은 사전으로 거의 적힌다. 이 표의 이름 ${NAMES.length}가지 가운데 ${OLD.length}가지가 사전에 있고, 휘기·흩어 놓기·파내기·다리로 잇기가 많다 [C60, C62]. 별표 붙은 ${NEW.length}가지 가운데 ${FROM.length}가지는 앞의 네 장에서 이미 붙인 이름이고, 이 장에서 새로 지은 것은 일곱 가지다.`,
      { table: { caption: '두 채 이상에서 나온 조작. 새 이름은 후보이고 정하는 일은 #183 에서 여덟 장을 모아 한다.', head: ['조작', '사전에 있나', '뜻', '액션 문장', '몇 채'], rows: [
        row('휘기', '있음', '축을 굽힌다', '방 목록 R 이 전망 V 를 볼 때, 판 M 을 굽혀 면을 늘린다.'),
        row('파내기', '있음', '원래 꼴이 읽히게 일부를 뺀다', '층 묶음 K 의 모서리에서 두 층 높이의 덩어리 B 를 뺀다.'),
        row('흩어 놓기', '있음', '여러 채를 틈을 두고 놓는다', '방마다 덩어리를 하나씩 만들고 사이를 D m 띄운다.'),
        row('다리로 잇기', '있음', '떨어진 덩어리를 잇는다', '덩어리 S, T 사이에 덩어리 B 를 놓는다.'),
        row('꺾기', '있음', '축을 꺾는다', '방 R 의 윤곽을 점 P 에서 꺾는다.'),
        row('감싸기', '있음', '껍질 한 겹으로 감싼다', '덩어리 M 에서 D m 떨어진 껍질 S 를 두른다.'),
        row('작은 상자 모으기', '있음', '방만 한 상자를 모은다', '상자 목록을 받치는 격자 위에 놓는다.'),
        row('창 뚫기*', '앞 장(①)', '벽에 창을 낸다', '벽 W 에 창을 뚫되 옆 덩어리의 창과 마주 보지 않게 한다.'),
        row('칸 가르기*', '앞 장(①)', '한 칸을 쓰임이 다른 둘로 가른다', '구멍 O 를 붙박이 유리와 여닫는 문으로 나눈다.'),
        row('켜 쌓기*', '앞 장(③)', '조각을 켜로 쌓아 벽을 만든다', '벽 W 를 높이 H 의 켜로 나누고 켜마다 조각을 놓는다.'),
        row('벽 걷기*', '앞 장(②④)', '바깥벽을 없애고 바닥판과 기둥만 남긴다', '덩어리 M 의 바깥벽을 모두 뺀다.'),
        row('겹방 두르기*', '새 이름', '몸통과 바깥 사이에 사람이 드는 한 겹을 두른다. 감싸기·둘째 겹 대기는 껍질이고 이것은 방이다', '방 R 이 바깥에 닿을 때, R 과 바깥 사이에 깊이 D 의 공간 V 를 놓는다.'),
        row('바닥 내밀기*', '새 이름', '바닥판만 벽 밖으로 내밀어 바깥 방을 만든다. 내밀기는 덩어리째다', '층 K 의 바닥을 변 E 밖으로 D m 늘인다. 위층과 자리를 어긋나게 한다.'),
        row('나무 심기*', '새 이름', '창가 공간의 바깥쪽에 식물을 두어 볕과 눈을 거른다', '공간 V 의 바깥 변에 나무를 간격 S 로 놓는다. 위로 H m 비어 있어야 한다.'),
        row('창가 자리 넣기*', '새 이름', '벽 두께나 물린 깊이에 앉고 일하는 자리를 넣는다', '벽 W 의 깊이가 D 이상일 때, 창 O 밑에 걸상을 놓는다.'),
        row('문턱 자리 두기*', '새 이름', '문 앞이나 모서리를 이웃과 만나는 자리로 넓힌다', '문 P 의 앞에 안팎으로 D m 씩 걸친 공간 V 를 놓는다.'),
        row('방 폭 벌리기*', '새 이름', '방의 벽 각도를 틀어 한쪽을 넓힌다', '방 R 의 옆벽을 바깥으로 갈수록 벌린다.'),
        row('반 층 어긋내기*', '새 이름', '이어진 방의 바닥 높이를 어긋나게 한다', '방 R 의 바닥을 옆방보다 D cm 올린다.'),
      ] } },
      `한 채에서만 나온 것은 표에 넣지 않았다. "나무 심기"는 매스도 벽도 아닌 것을 놓는 일이고, "반 층 어긋내기"는 바닥 높이를 다루는 일이라 조작 사전에 맞는지 따로 봐야 한다. 특히 스킵 플로어는 지금 연구 범위 밖이다. 겹방을 조작으로 둘지 공간 요소로 둘지는 결정이 필요해 따로 적었다(decisions.md, #193-가) [C60, C62].`,
      '책임자의 물음("구멍을 뚫거나 붙이거나 요철을 주거나")에 이 장의 답을 붙이면, 요철이 사람 몸보다 깊어지는 순간 조작의 이름이 바뀐다 [C61]. 0.2 m 파면 그늘이고, 0.7 m 파면 걸상이고, 3 m 내밀면 방이다. 앞의 두 숫자는 우리가 든 예다 [C1, C50].',
    ] },
    { title: '6. 이 태도를 말하면', body: [
      { note: '평면과 이어진 입면은 선이 아니라 깊이가 있는 띠이고, 그 띠 안에 걸상·베란다·뜰·문 앞 같은 방이 있다. 평면을 굽히거나 벌리거나 흩어 창가에 자리를 만들고, 그 자리의 깊이와 쓰임을 정한 뒤, 볕과 눈을 거른다. 입면은 이 자리들이 바깥에서 보인 모습이다.' },
      '하지 않는 것도 있다. 창의 꼴이나 비율을 먼저 정하지 않고, 벽을 한 장의 면으로 다듬지 않으며, 무늬를 입히지 않는다. 유리는 대개 바깥 끝 선에 있지 않다. 예외는 피셔의 붙박이 유리와 도와다의 전시실이다 [C12, C40]. 이 문단은 27채를 두루 본 우리 해석이다.',
      '가장 어색한 자리는 니시자와다. 도와다와 가든 앤 하우스는 ④ 투명으로 읽어도 되지만, 그가 말하는 것이 유리가 아니라 뜰과 방의 자리여서 남겼다 [C36, C37]. 카사 1413 은 돌벽만 보면 ③ 무거움이고, 엑서터는 벽돌 기둥만 보면 ⑧ 구조의 표현이다. 카드에 적힌 아홉 사람은 아무도 바꾸지 않았다.',
    ] },
  ],
  conclusion: [
    '1) 이 태도에서 입면의 첫 값은 창가 공간의 깊이다. 앉는 깊이, 머무는 깊이, 거실이 되는 깊이가 다르고 이름도 다르다. 그래서 우리에게: 입면 요소에 "유리 선에서 바깥 끝 선까지의 거리"와 "그 자리의 쓰임"을 값으로 두어야 한다 [C1, C8, C12].',
    `2) 차례는 평면 흔들기 → 창가 방 → 거르기다. 평면과 창가 방을 둘 다 가진 ${both(PLAN, ROOM).length}채 가운데 ${first(PLAN, ROOM)}채가 그렇다. 그래서 우리에게: 입면을 매스의 겉면에 칠하는 단계로 두면 이 태도는 만들 수 없고, 층 평면에서 공간을 먼저 놓아야 한다 [C62].`,
    '3) 매스 사전에는 안팎 사이의 방이 없다. 그래서 우리에게: 겹방 두르기와 바닥 내밀기를 새 이름 후보로 #183 에 넘기고, 겹방을 조작으로 둘지 공간 요소로 둘지 먼저 정한다 [C60, C62].',
  ],
  limitations: [
    '사진을 볼 수 없어 그림을 사진과 견주지 못했다. 칸달라마의 기둥 칸과 발코니(F6), 하를레머의 기둥·계단 자리(F9), 카사 1413 의 ㄱ자 꼴과 방 자리(F7), 피셔 주택의 창 자리(F3, F10)가 가장 자신 없다. 출처의 작품 쪽을 열어 견주어 주면 고칠 수 있다.',
    '창가 깊이가 숫자로 나온 자료는 보스코(3 m), 라르브르 블랑(7 m 넘게), 칸첸중가의 내민 바닥(6 m 쯤)뿐이다. F12~F16 의 다른 깊이는 모두 어림이라 견줌의 방향만 본다.',
    '칸, 알토, 바와는 이번에 연 글이 해설뿐이라 그들이 입면을 두고 직접 한 말을 찾지 못했다. 바와의 세 채는 한 글(Studio Matrx)에 기댔고 까닭의 대부분이 짐작이다.',
    '조작의 차례는 건축가가 말한 순서가 아니라 설명을 읽고 우리가 세운 순서인 경우가 많다.',
    '자료끼리 어긋나는 것이 있다. 가든 앤 하우스는 한 기사 안에서 네 층과 다섯 층이 섞여 있고, 칸첸중가는 글마다 28층과 30층으로 다르다. 그림은 네 층과 옥상, 28층으로 했다.',
  ],
  next: [
    '근생 한 면에 창가 깊이 입혀 보기: 같은 4층 근생 평면에서 유리 선을 0.7 / 1.5 / 3.0 m 물리거나 바닥을 그만큼 내밀어, 층 면적이 얼마나 줄고 입면이 어떻게 바뀌는지 평면과 입면을 나란히 그리기(발코니 면적 산정 규정 확인 포함).',
    '창가 깊이 실측 자료 모으기: 엑서터 열람 칸, 피셔 걸상, 칸첸중가 테라스, 칸달라마 발코니의 단면 상세를 찾아 깊이만 숫자로 채우기(#189 의 벽 두께 후보와 한 카드로 묶을 수 있다).',
  ],
  figures: OVER,
};
