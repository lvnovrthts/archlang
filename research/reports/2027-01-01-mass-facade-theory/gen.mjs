#!/usr/bin/env node
// #184 생성: 글(이 파일) + 그림(figs.mjs) + 번역표(table.mjs) → data.json
// 사용: node research/reports/2027-01-01-mass-facade-theory/gen.mjs && node scripts/report/build.mjs research/reports/2027-01-01-mass-facade-theory
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { figRepeat, figDepth, figSplit, figBite, figTable, figSlots } from './figs.mjs';
import { ROWS } from './table.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const W = 'research (WebFetch로 원문 열람, 2027-01-01)';
const WA = 'research (WebFetch로 초록·소개문 열람, 2027-01-01)';
const RR = 'research (저장소 파일 직접 읽음, 2027-01-01)';
const c = (id, claim, source, locator, quote, grade, verifier = grade === '추정' ? '' : W) => ({ id, claim, source, locator, quote, grade, verifier });

// ── 출처
const sources = [
  { id: 'S1', title: 'P. Müller, P. Wonka, S. Haegler, A. Ulmer, L. Van Gool (2006) "Procedural Modeling of Buildings", ACM Transactions on Graphics 25(3) (SIGGRAPH 2006). 노스이스턴대 강의 읽기 자료로 공개된 사본', url: 'https://course.ccs.neu.edu/cs5150f13/readings/muller_buildings.pdf', kind: '논문' },
  { id: 'S2', title: 'P. Wonka, M. Wimmer, F. Sillion, W. Ribarsky (2003) "Instant Architecture", ACM Transactions on Graphics 22(3) (SIGGRAPH 2003)', url: 'https://www.cg.tuwien.ac.at/research/vr/instantarchitecture/instant_architecture.pdf', kind: '논문' },
  { id: 'S3', title: 'U. Flemming (1987) "More than the sum of parts: the grammar of Queen Anne houses", Environment and Planning B 14: 323–350 (CMU 48-747 강의 읽기 자료 사본)', url: 'https://www.andrew.cmu.edu/user/ramesh/teaching/course/48-747/subFrames/readings/Flemming-1987-EPB14_323-350.MoreThanTheSumOfParts-theGrammarOfQueenAnneHouses.pdf', kind: '논문' },
  { id: 'S4', title: 'CMU 48-747 강의 슬라이드 "Prairie Houses" (H. Koning, J. Eizenberg (1981) "The language of the prairie", Environment and Planning B 8: 295–323 의 해설)', url: 'https://www.andrew.cmu.edu/course/48-747/subFrames/lecture/PrairieHouses.pdf', kind: '해설' },
  { id: 'S5', title: 'R-2026-12-07-stiny-shape-grammar (스티니 형태 문법 보고서, 저장소)', url: '', kind: '해설' },
  { id: 'S6', title: 'M. J. Ostwald, C. Tucker, "Measuring Architecture: Questioning the Application of Non-Linear Mathematics in the Analysis of Historic Buildings" (UTS 저장소 사본, 연도 표기 없음)', url: 'https://opus.cloud1.lib.uts.edu.au/bitstream/10453/19708/1/Ostwald%20and%20Tucker_Measuring%20architecture.pdf', kind: '논문' },
  { id: 'S7', title: 'Đ. Alfirević, S. Simonović Alfirević (2022) "The Concept of \'Surface Depth\' in Architecture", Facta Universitatis: Architecture and Civil Engineering', url: 'https://casopisi.junis.ni.ac.rs/index.php/FUArchCivEng/article/download/10863/4766', kind: '논문' },
  { id: 'S8', title: '육옥수 (2006) 「건축 입면의 깊이에 관한 연구 — Paul Cézanne의 회화를 중심으로」, 건축역사연구 15(4): 57–73 (초록)', url: 'https://db.koreascholar.com/Article/Detail/425127', kind: '논문' },
  { id: 'S9', title: '윤갑근·강승완·정사희 (2006) 「현대건축의 표피와 공간에 나타난 투명성의 표현기법에 관한 연구」, 한국실내디자인학회논문집 15(3): 75–82 (초록)', url: 'https://koreascience.or.kr/article/JAKO200629734294190.page?lang=ko', kind: '논문' },
  { id: 'S10', title: 'C. Rowe, R. Slutzky (1997) Transparency, Birkhäuser (원 글 "Transparency: Literal and Phenomenal", Perspecta 8, 1963). Monoskop 공개 사본', url: 'https://monoskop.org/images/4/42/Rowe_Colin_Slutzky_Robert_Transparency.pdf', kind: '원전' },
  { id: 'S11', title: 'Le Corbusier, P. Jeanneret (1926) "Five Points Towards a New Architecture" (영역, 트리에스테대 강의 자료 사본)', url: 'https://moodle2.units.it/pluginfile.php/320579/mod_resource/content/1/4%20-%20Le%20Corbusier%20-towards%20a%20new%20architecture.pdf', kind: '원전' },
  { id: 'S12', title: 'L. H. Sullivan (1896) "The Tall Office Building Artistically Considered", Lippincott\'s Magazine 57: 403–409 (archive.org 판독문)', url: 'https://archive.org/stream/tallofficebuildi00sull/tallofficebuildi00sull_djvu.txt', kind: '원전' },
  { id: 'S13', title: 'Wikipedia "The Four Elements of Architecture" (G. Semper, Die vier Elemente der Baukunst, 1851 의 해설)', url: 'https://en.wikipedia.org/wiki/The_Four_Elements_of_Architecture', kind: '해설' },
  { id: 'S14', title: 'A. Loos (1898) "Das Prinzip der Bekleidung", Sämtliche Schriften Bd. 1 (1962) pp.105–112 재수록본(Wikisource)', url: 'https://de.wikisource.org/wiki/Das_Prinzip_der_Bekleidung', kind: '원전' },
  { id: 'S15', title: 'R. Venturi, D. Scott Brown, S. Izenour (1972) Learning from Las Vegas 발췌본(CUNY 강의 자료)', url: 'https://openlab.citytech.cuny.edu/langecomd3504fa2019/files/2018/11/Venturi_LasVegas.pdf', kind: '원전' },
  { id: 'S16', title: '99% Invisible, "Lessons from Sin City: Architecture of Ducks versus Decorated Sheds"', url: 'https://99percentinvisible.org/article/lessons-sin-city-architecture-ducks-versus-decorated-sheds/', kind: '해설' },
  { id: 'S17', title: 'EPFL 설계 과제 문서(Monteil 2019, Koolhaas 편). 콜하스 "Bigness"(1994, S,M,L,XL 1995)의 프랑스어 번역(Junkspace, 2011)을 인용', url: 'https://infoscience.epfl.ch/record/272242/files/2019_076_monteil_enonce_190114_KOOLHAAS.pdf?version=1', kind: '해설' },
  { id: 'S18', title: 'Harvard GSD 출판 소개 "Surface Architecture" (D. Leatherbarrow, M. Mostafavi, MIT Press 2002)', url: 'https://www.gsd.harvard.edu/publication/surface-architecture', kind: '해설' },
  { id: 'S19', title: 'Harvard GSD 출판 소개 "The Function of Ornament" (F. Moussavi, M. Kubo, Actar 2006)', url: 'https://www.gsd.harvard.edu/publication/the-function-of-ornament-1/', kind: '해설' },
  { id: 'S20', title: 'Hachette 책 소개 "Operative Design: A Catalog of Spatial Verbs" (A. Di Mari, N. Yoo, BIS)', url: 'https://www.hachette.com.au/anthony-di-mari-nora-yoo/operative-design-a-catalog-of-spatial-verbs', kind: '해설' },
  { id: 'S21', title: 'A. Zaera-Polo (2008) "The Politics of the Envelope", Volume 17: 76–105 (서지는 K. Laegring, Joelho 의 참고문헌으로 확인)', url: 'https://impactum-journals.uc.pt/joelho/article/download/_8_9/4148/19459', kind: '해설' },
  { id: 'S22', title: 'Dezeen 인터뷰 "Generosity is absolutely essential in any act of architecture" says Jean-Philippe Vassal', url: 'https://www.dezeen.com/?p=1626225', kind: '해설' },
  { id: 'S23', title: 'TU Delft Circular Design Atlas "Grand Parc Bordeaux"', url: 'https://tudelft.nl/bk/circular-design-atlas/grand-parc-bordeaux', kind: '해설' },
  { id: 'S24', title: 'Architectural Record "Aqua, Chicago" (Studio Gang)', url: 'https://www.architecturalrecord.com/articles/8224-aqua', kind: '해설' },
  { id: 'S25', title: '회의록 meetings/2026-12-31-evening.md (저장소)', url: '', kind: '원전' },
  { id: 'S26', title: 'R-2026-12-31-mass-operation-dictionary (#171 매스 조작 사전, ops.mjs) (저장소)', url: '', kind: '해설' },
  { id: 'S27', title: 'Le Corbusier (1923) Vers une architecture, "Trois rappels à MM. les architectes" (열지 못함, 기억)', url: '', kind: '원전' },
  { id: 'S28', title: 'docs/adr/ADR-0080-mass-start-line-operations-site-fields.md (저장소)', url: '', kind: '원전' },
];

// ── 주장
const claims = [
  c('C1', '뮐러 외(2006)의 CGA 는 먼저 거친 덩어리 모델(매스 모델)을 만들고 그다음 입면을 짜 나간다.', 'S1', '1절', 'first create a crude volumetric model of a building, called the mass model, then continue to structure the façade', '원문확인'),
  c('C2', 'CGA 는 덩어리를 면으로 나누는 성분 나누기(Comp)와, 면을 층으로·층을 칸으로 공간이 허락하는 만큼 되풀이해 나누는 규칙을 같은 문법 안에 둔다.', 'S1', '2절, 3.1절', '', '원문확인'),
  c('C3', 'CGA 는 가림 검사(occlusion query)로 입면 요소가 다른 덩어리와 부딪히는지 보고, 규칙을 고쳐 주된 면이나 선에 맞추게(snap) 한다.', 'S1', '3.2절, 3.3절', '', '원문확인'),
  c('C4', '원카 외(2003)의 분할 문법은 문법이 건물의 입면을 만들고, 입면을 다시 구조 요소(창대, 처마 돌림 등)로 나눈다.', 'S2', '3절', 'the grammar generates the façades of the building, which are then in turn split into their structural elements', '원문확인'),
  c('C5', '분할 문법은 따로 매스 단계 없이 건물 땅 윤곽과 속성에서 시작하고, 제어 문법의 속성으로 한 층 안의 요소가 서로 같게 한다.', 'S2', '3절, 5.1절, 6절', '', '원문확인'),
  c('C6', '플레밍(1987)의 퀸 앤 문법은 평면(방)을 먼저 놓고 위로 올린 뒤, 바깥벽과 지붕, 그다음 지붕창·탑·돌출창·현관을 붙이며, 겉의 꾸밈 규칙은 앞 단계가 만든 모서리와 벽면 위에서 돈다.', 'S3', 'pp.330–349', 'explain how individual parts and features are related to each other', '원문확인'),
  c('C7', '쿠닝·아이젠버그(1981)의 프레리 주택 문법은 벽난로를 놓고 거실·부엌 영역을 붙인 기본 구성 뒤에, 현관·테라스·바깥 꾸밈, 처마선과 지붕 꼴을 같은 번호 줄로 이어 붙인다.', 'S4', '슬라이드, 규칙 1–18, 19–55, 61–97', 'ornamenting the basic composition', '2차자료'),
  c('C8', '스티니의 형태 문법에서 규칙이 쓰는 변환에는 축척이 들어 있어, 같은 규칙이 크기가 다른 자리에도 걸린다.', 'S5', 'R-2026-12-07 C6 (원문 pp.344–345)', '', '2차자료', RR),
  c('C9', '보빌은 건축 구성이 먼 데서 본 꼴부터 가까이 본 세부까지 흥미로운 꼴이 이어지는 일이라고 보고, 이를 프랙털 차원으로 재려 했다.', 'S6', '2절, Bovill(1996) p.3 인용', '', '2차자료'),
  c('C10', '오스트월드·터커는 프랙털 차원이 좋은 건축이나 문화적 뜻을 정하지 않으며, 이 방법으로 역사 건축의 질을 판단할 수 없다고 했다.', 'S6', '2절, 결론', 'fractal dimension is not a determinant of good architecture, social responsibility or cultural meaning', '원문확인'),
  c('C11', '디 마리·유의 책은 공간을 만드는 일을 가장 기본적인 동사의 목록으로 줄여 놓았다.', 'S20', '책 소개', 'These operative verbs abstract the idea of spatial formation to its most basic terms.', '2차자료', WA),
  c('C12', '설리번(1896)은 사무 층이 한 층과 다른 층이 똑같으니 겉도 똑같아 보이게 하라고 했고, 그 결과 저층·사무 층·꼭대기의 세 켜가 저절로 나온다고 했다.', 'S12', 'pp.404–405, 408', 'make them look all alike because they are all alike', '원문확인'),
  c('C13', '알피레비치는 물린 자리가 드물면 입면이 면의 성격을 지키고, 물린 자리가 많아지면 면의 성격을 잃고 공간 구조로 보이며, 그 사이가 "면의 깊이"라고 했다.', 'S7', 'p.255', 'it loses its surface character and acquires the appearance of a spatial structure', '원문확인'),
  c('C14', '알피레비치는 면의 깊이를 가지려면 입면이 (1) 일부 뚫리거나 투명하고 (2) 물러난 면이나 가까운 뒷면이 하나 이상 있고 (3) 면과 공간의 두 성격을 함께 가져 너무 흩어지지 않아야 한다고 했다.', 'S7', 'p.258', '', '원문확인'),
  c('C15', '알피레비치는 면의 깊이가 나타나는 꼴을 셋으로 들었다: 면의 작은 소성(plasticity), 사이를 쓰지 않는 이중 외피, 사이를 쓰는 이중 외피.', 'S7', 'p.252', '', '원문확인'),
  c('C16', '김승회(2020, 「표면의 깊이, 공간의 잠재력」, SPACE)는 표면이 깊어지면 먼저 부조처럼 되고, 더 깊어지면 안과 밖 사이에 셋째 공간이 생긴다고 했다(알피레비치의 인용).', 'S7', 'p.251, 참고문헌', '', '2차자료'),
  c('C17', '육옥수(2006)는 깊이를 가진 입면의 구실이 안과 밖의 매개라고 했다.', 'S8', '영문 초록', 'the role of the facade in depth is the intermediation', '원문확인', WA),
  c('C18', '로·슬러츠키는 가르슈 주택의 입면을 나란한 면 여러 장으로 읽고, 그 겹이 안쪽 공간이 수직으로 켜켜이 나뉘어 있음을 암시한다고 했다.', 'S10', 'pp.38–39 (판독문 쪽 표시가 고르지 않아 대략)', 'a vertical, layerlike stratification of the interior space of the building', '원문확인'),
  c('C19', '로·슬러츠키는 가르슈의 평면에서 건물 부피를 나누는 다섯 켜를 입면의 켜에 대응시켰다.', 'S10', 'p.41 (대략)', '', '원문확인'),
  c('C20', '르 코르뷔지에(1923)는 「건축가에게 주는 세 가지 환기」에서 덩어리·표면·평면을 차례로 들고, 표면은 덩어리를 감싸며 덩어리를 만든 선을 따라 나뉘어야 한다고 했다.', 'S27', '「세 가지 환기」 2절(기억)', '', '추정'),
  c('C21', '르 코르뷔지에·잔느레의 「다섯 원칙」(1926)은 입면이 받치는 구조보다 앞으로 나와 받치는 구실을 잃고, 창은 안의 칸막이와 상관없이 마음대로 길게 낼 수 있다고 했다.', 'S11', '5항 자유 입면', 'the windows may be extended to any length at will, without any direct relationship to the interior division', '원문확인'),
  c('C22', '젬퍼(1851)는 건축을 화덕·지붕·둘러막이·둔덕의 네 요소로 나누고, 둘러막이(벽)의 기원을 짜기(직조)에서 찾았다.', 'S13', '본문 1–2절', 'Enclosures (walls) were said to have their origins in weaving.', '2차자료'),
  c('C23', '로스(1898)는 건축가가 먼저 만들 효과를 느끼고 깔개를 펴고 거는 일을 정한 뒤, 그것을 받칠 뼈대를 짓는 것은 둘째 일이라고 했다.', 'S14', 'Sämtliche Schriften Bd.1 pp.105–112', 'Dieses gerüst zu erfinden, ist die zweite aufgabe des architekten.', '원문확인'),
  c('C24', '로스의 "옷 입히기의 법칙"은 입힌 재료와 입혀진 재료를 헷갈리지 않게 만들라는 것이다.', 'S14', '같은 글 뒷부분', '', '원문확인'),
  c('C25', '벤투리 외(1972)는 서부 상점의 가짜 앞면이 그것이 가리는 안보다 크고 높았고, 나중에는 앞면이 떨어져 길에 직각인 큰 간판이 되었다고 했다.', 'S15', 'p.76 (발췌본)', 'They were bigger and taller than the interiors they fronted.', '원문확인'),
  c('C26', '벤투리 외는 공간·구조·쓰임이 전체 상징 꼴에 묻히는 "오리"와, 공간·구조는 쓰임을 섬기고 장식은 따로 붙는 "장식된 헛간"을 갈랐다.', 'S16', '본문 인용', 'ornament is applied independently', '2차자료'),
  c('C27', '콜하스의 「큰 것」 셋째 정리는 큰 건물에서 입면이 더는 안에서 일어나는 일을 드러낼 수 없다고 한다.', 'S17', 'p.17 (Junkspace 프랑스어판 pp.32–33 인용)', 'la façade ne peut plus révéler ce qui se passe à l\'intérieur', '2차자료'),
  c('C28', '콜하스는 같은 정리에서 코어와 외피의 거리가 커지는 것을 까닭으로 들고, 안과 겉의 분리를 "전두엽 절제(lobotomy)"에 견주었다.', 'S17', '정리 3 (기억, 원문 영어판 열지 못함)', '', '추정'),
  c('C29', '레더배로·모스타파비의 Surface Architecture 는 표면의 자율이 건물의 구조 요소와 비구조 요소의 구분을 전제한다고 본다.', 'S18', '책 소개', 'presumes a distinction between the structural and nonstructural elements of the building', '2차자료', WA),
  c('C30', '무사비·쿠보의 The Function of Ornament 는 장식을 건물에 따로 붙는 것이 아니라 재료를 짜는 과정의 부산물로 본다.', 'S19', '책 소개', 'the idea that ornament is applied to buildings as a discrete or non-essential entity', '2차자료', WA),
  c('C31', '자에라폴로(2008)는 외피를 건물 치수 비(납작·수평, 둥근, 납작·수직, 높은)로 나누고, 외피의 꼴이 건물 덩어리의 비례에서 나온다고 했다.', 'S21', 'Volume 17 pp.76–105 (내용은 기억)', '', '추정'),
  c('C32', '바살은 입면에 단열재만 덧대는 대신 층마다 겨울 정원을 만들어 새 공간을 더해야 한다고 했다.', 'S22', '인터뷰 본문', 'We have to create winter gardens, gardens at every level.', '원문확인'),
  c('C33', '그랑 파르크 개조(라카통·바살, 드뤼오, 위탱)는 기존 동에 투명한 겨울 정원·발코니의 "켜"를 더하고, 구조·계단·바닥은 크게 건드리지 않았다.', 'S23', '사업 설명', 'added a transparent \'layer\' of extended winter gardens and balconies to the buildings', '2차자료'),
  c('C34', '아쿠아 타워(스튜디오 갱)는 곧은 콘크리트 골조에 2~12피트 내민 발코니로 물결치는 겉을 둘렀고, 바닥판마다 따로 셈했다.', 'S24', '본문', 'wrap a rippling carapace around a rectilinear poured-in-place concrete frame', '2차자료'),
  c('C35', '책임자는 12-31 회의에서 입면도 순수한 매스에 구멍을 뚫거나 붙이거나 요철을 주는 일이라 매스 조작과 떼어 볼 수 없다고 했다.', 'S25', '논의 2절', '결국은 입면도 순수한 매스에 구멍을 뚫거나 뭔가 붙이거나 아니면 요철을 주거나', '원문확인', RR),
  c('C36', '#171 매스 조작 사전 v1 은 이름 45개(#98 의 33, 새 이름 11, 보류 1)를 다섯 갈래(축·만남·비움·면·겉)로 묶는다.', 'S26', 'ops.mjs, 요약', '', '원문확인', RR),
  c('C37', 'ADR-0080 은 입면의 조작을 매스 조작과 같은 이름으로 적을지를 #183 #184 와 입면 여덟 장(#187~#194) 뒤에 정한다고 미뤘다.', 'S28', '정하지 않은 것', '', '원문확인', RR),
  c('C38', `사전의 이름 ${ROWS.length}개를 층·창 크기로 옮기면 그대로 되는 것 ${ROWS.filter((r) => r.v === '그대로').length}, 뜻이 달라지는 것 ${ROWS.filter((r) => r.v === '뜻 바뀜').length}, 안 되는 것 ${ROWS.filter((r) => r.v === '안 됨').length}이다(우리 판정).`, 'S26', '이 보고서 table.mjs', '', '추정'),
  c('C39', '윤갑근 외(2006)는 표피를 건축 형태의 겉모습을 정하는 쪽으로, 공간을 투명성 기법이 적용되는 안쪽으로 나눠 다뤘다.', 'S9', '영문 초록', 'which could be said to decide on the appearance of the architecture shape', '원문확인', WA),
  c('C40', 'CGA 의 예제는 우선순위 1 에서 덩어리(땅 윤곽을 올린 몸통과 지붕)를 만들고, 우선순위 2·3 에서 입면과 지붕 규칙을 같은 규칙 집합으로 돌린다.', 'S1', '4절, 5절', '', '원문확인'),
  c('C41', '설리번은 기능이 바뀌지 않는 곳에서는 꼴도 바뀌지 않는다는 것을 "꼴은 언제나 기능을 따른다"는 법칙으로 적었다.', 'S12', 'p.408', '', '원문확인'),
  c('C42', '「다섯 원칙」의 자유 평면은 안의 벽을 어디든 둘 수 있고 층마다 서로 독립이며, 받치는 벽 없이 막만 남는다고 한다.', 'S11', '3항 자유 평면', '', '원문확인'),
  c('C43', '알피레비치 논문은 로·슬러츠키, 르 코르뷔지에, 젬퍼, 레더배로를 인용하지 않고, 칭·젱크스·김승회 등을 인용한다.', 'S7', '참고문헌', '', '원문확인'),
];

// ── 생각 지도의 사람들: [이름, 갈래, 줄(0 생성·계산 연구, 1 이론·비평, 2 국내 글), 잇나/나누나, 무엇으로, 원문 한 줄, 근거]
const PEOPLE = [
  ['뮐러 외, CGA (2006)', 1, 0, '잇는다', '덩어리 → 면 → 층 → 칸으로 나누는 한 문법, 맞춤(snap)', 'C1'],
  ['원카 외, 분할 문법 (2003)', 1, 0, '잇는다', '입면을 구조 요소까지 나눔, 층 안의 같음', 'C4'],
  ['플레밍, 퀸 앤 (1987)', 1, 0, '잇는다', '평면 → 몸통·지붕 → 덧붙임 → 겉 꾸밈의 차례', 'C6'],
  ['쿠닝·아이젠버그, 프레리 (1981)', 1, 0, '잇는다', '기본 구성 뒤에 꾸밈 규칙을 같은 번호 줄로', 'C7'],
  ['스티니, 형태 문법 (1980)', 1, 0, '잇는다', '축척이 든 변환: 규칙이 크기를 가리지 않음', 'C8'],
  ['설리번 (1896)', 1, 1, '잇는다', '같은 층이 되풀이되니 겉도 같다(되풀이)', 'C12'],
  ['보빌 (1996)', 1, 1, '잇는다', '먼 꼴에서 세부까지 이어지는 복잡도', 'C9'],
  ['디 마리·유 (2012)', 1, 1, '잇는다', '덩어리에 거는 동사 목록', 'C11'],
  ['알피레비치 (2022)', 2, 0, '잇는다', '물림의 잦기: 면 ↔ 공간 구조', 'C13'],
  ['로·슬러츠키 (1963)', 2, 1, '잇는다', '입면의 겹 = 안 공간의 켜', 'C18'],
  ['르 코르뷔지에 (1923)', 2, 1, '잇는다', '표면은 덩어리를 감싸고 그 선을 따른다', 'C20'],
  ['무사비·쿠보 (2006)', 2, 1, '잇는다', '장식은 재료를 짜는 일의 부산물', 'C30'],
  ['자에라폴로 (2008)', 2, 1, '잇는다', '외피는 덩어리 비례에서 나온다', 'C31'],
  ['라카통·바살', 2, 1, '잇는다', '겉에 더한 켜가 방이 된다(겨울 정원)', 'C32'],
  ['스튜디오 갱, 아쿠아', 2, 1, '반반', '곧은 골조 + 층마다 다른 발코니', 'C34'],
  ['김승회 (2020)', 2, 2, '잇는다', '표면이 깊어지면 셋째 공간', 'C16'],
  ['육옥수 (2006)', 2, 2, '잇는다', '깊은 입면은 안팎의 매개', 'C17'],
  ['오스트월드·터커', 3, 0, '나눈다', '크기를 잇는 셈은 질을 말하지 않는다', 'C10'],
  ['젬퍼 (1851)', 3, 1, '나눈다', '벽은 짜기에서 왔다(옷)', 'C22'],
  ['로스 (1898)', 3, 1, '나눈다', '옷이 먼저, 뼈대는 둘째', 'C23'],
  ['르 코르뷔지에 (1926)', 3, 1, '나눈다', '구조와 칸막이에서 풀린 입면', 'C21'],
  ['벤투리 외 (1972)', 3, 1, '나눈다', '장식된 헛간, 가짜 앞면', 'C25'],
  ['콜하스, 큰 것 (1994)', 3, 1, '나눈다', '큰 건물의 겉은 속을 못 드러낸다', 'C27'],
  ['레더배로 외 (2002)', 3, 1, '나눈다', '표면의 자율 = 구조/비구조의 구분', 'C29'],
  ['윤갑근 외 (2006)', 3, 2, '나눈다', '표피는 겉모습, 공간은 안', 'C39'],
];
const quoteOf = (cid) => { const q = claims.find((x) => x.id === cid); return q.quote || '(인용 없음)'; };
const gradeOf = (cid) => claims.find((x) => x.id === cid).grade;

function figMap() {
  const L = 4.6, CW = 12, X0 = [L, L + 12.5, L + 25], ROWY = [[13.4, 20.4], [4.6, 13.0], [0, 4.2]], sh = [];
  const STR = ['① 되풀이', '② 깊이', '③ 나눔'];
  X0.forEach((x, j) => {
    sh.push({ kind: 'polygon', points: [[x, 0], [x + CW, 0], [x + CW, 20.4], [x, 20.4]], role: j === 2 ? 'ghost' : 'space' });
    sh.push({ kind: 'text', at: [x + CW / 2, 21.3], text: STR[j], anchor: 'middle' });
  });
  for (const y of [4.4, 13.2]) sh.push({ kind: 'polyline', points: [[0, y], [L + 37, y]], role: 'grid' });
  [['생성·계산', '연구'], ['이론·비평', ''], ['국내 글', '']].forEach(([t1, t2], i) => {
    sh.push({ kind: 'text', at: [0, ROWY[i][1] - 1.0], text: t1, anchor: 'start', size: 's', role: 'ghost' });
    if (t2) sh.push({ kind: 'text', at: [0, ROWY[i][1] - 2.0], text: t2, anchor: 'start', size: 's', role: 'ghost' });
  });
  for (let j = 1; j <= 3; j++) for (let r = 0; r < 3; r++) {
    const list = PEOPLE.filter((p) => p[1] === j && p[2] === r);
    list.forEach((p, i) => {
      const at = [X0[j - 1] + 0.6, ROWY[r][1] - 1.0 - i * 1.3], role = p[3] === '나눈다' ? 'ghost' : p[3] === '반반' ? 'note' : 'accent';
      sh.push({ kind: 'dot', at, role }, { kind: 'text', at: [at[0] + 0.6, at[1]], text: p[0], anchor: 'start', size: 's', role });
    });
  }
  return { id: 'F1', view: 'diagram', units: 'm', wide: true, width: L + 37, height: 22, shapes: sh,
    caption: `생각 지도. 사람·글 ${PEOPLE.length}을 세 갈래(세로 칸: ① 같은 규칙이 크기를 바꿔 되풀이된다 ② 겉의 두께가 쌓이면 공간이 된다 ③ 겉과 몸은 따로 움직인다)와 글의 종류(가로 줄: 생성·계산 연구, 이론·비평, 국내 글)에 놓았다. 파란 점은 매스와 입면을 잇는다고 본 쪽, 옅은 점은 나눈다고 본 쪽, 회색 점은 둘 다(골조는 곧고 겉만 층마다 다르다). 각 점의 원문 한 줄과 등급은 표 1. 갈래 이름은 우리 묶음이다.` };
}

// ── 본문
const nV = (v) => ROWS.filter((r) => r.v === v).length;
const names = (v) => ROWS.filter((r) => r.v === v).map((r) => r.name).join(', ');
const fam = { A: '축', B: '만남', C: '비움', D: '면', E: '겉' };
const tableRows = ROWS.map((r) => [r.name, fam[r.b], r.v, r.s || '—', r.note]);

const data = {
  id: 'R-2027-01-01-mass-facade-theory',
  title: '매스와 입면을 같은 조작으로 본 사람들: 되풀이·깊이·나눔의 세 갈래',
  date: '2027-01-01',
  dept: 'research',
  issue: 184,
  summary: [
    `사람·글 ${PEOPLE.length}(생성·계산 연구 7, 이론·비평 15, 국내 3)을 읽고 세 갈래로 묶었다: ① 같은 규칙이 크기를 바꿔 되풀이된다(CGA·분할 문법·퀸 앤·설리번) ② 겉의 두께가 쌓이면 공간이 된다(알피레비치·로·슬러츠키·김승회·라카통·바살) ③ 겉과 몸은 따로 움직인다(젬퍼·로스·르 코르뷔지에 다섯 원칙·벤투리·콜하스).`,
    '가장 센 반론은 "골조가 생긴 뒤 입면은 구조와 안의 칸막이에서 풀렸다"(다섯 원칙, 레더배로·모스타파비)이다. 우리 언어에서는 창 크기 조작이 기둥 칸·바닥·뒤의 방에 맞춰야 하는 자리에서 걸린다(그림 5).',
    `#171 사전 ${ROWS.length}개를 층·창 크기로 옮기면 그대로 ${nV('그대로')}, 뜻이 바뀜 ${nV('뜻 바뀜')}, 안 됨 ${nV('안 됨')}이다. 비움·만남의 작은 덩어리 조작과 겉 갈래는 거의 그대로 되고, 축과 배치 조작은 뜻이 바뀌거나 안 된다.`,
    '제안(결정 아님): 같은 이름을 쓰고 크기는 칸(어디에·깊이·되풀이)으로 적되, 세 칸으로는 모자라 "맞춤"(무엇에 맞추나)과 "켜"(몸을 덜어 내나, 겉켜만인가, 덧켜를 더하나)를 더하자(결정 요청 #184-가, A등급).',
    '{{counts}}',
  ],
  abstract: '',
  questions: [
    '매스와 입면을 하나의 연속으로 본 사람은 누구이고, 무엇이 둘을 잇는다고 했나(크기, 깊이, 되풀이, 겹).',
    '반대로 둘은 다른 것이라고 한 사람은 누구이고 까닭은 무엇인가.',
    '우리 언어에서 매스 조작과 입면 조작을 한 이름으로 써도 되나. 어디에·깊이·되풀이 세 칸으로 충분한가.',
  ],
  method: '카드가 든 출발점(뮐러 외 CGA, 알피레비치, 오스트월드·터커, 프레리·퀸 앤 문법, 아쿠아 기사)을 먼저 열고, 이론(설리번, 로스, 젬퍼, 르 코르뷔지에, 로·슬러츠키, 벤투리, 콜하스, 레더배로·모스타파비, 무사비, 자에라폴로, 디 마리·유)과 국내 글(김승회, 육옥수, 윤갑근 외)로 넓혔다. 모든 자료는 WebSearch 로 찾은 주소를 WebFetch 로 열어 쪽·절과 25단어 이하 인용을 받았다. 책 전체를 열 수 없는 것(레더배로·모스타파비, 무사비, 디 마리·유)은 출판사 소개문만 읽었으므로 2차자료, 열지 못하고 기억으로 쓴 것(르 코르뷔지에 「세 가지 환기」, 자에라폴로의 분류, 콜하스의 "lobotomy")은 추정이다. 사람마다 형식 분석 보고서의 세 질문(기본 단위, 결합, 통제)을 표 2 로 뽑았다. 그림은 #171 의 같은 덩어리(18 × 12 × 12 m, 4층 × 3 m)와 그리는 도구(mass.mjs, draw.mjs)를 그대로 불러 figs.mjs 에서 만들었고, 번역표는 #171 ops.mjs 의 이름 45개를 table.mjs 에서 하나씩 판정했다. #183(건물 사례)은 다루지 않는다.',
  sources,
  claims,
  sections: [],
  conclusion: [],
  figures: [],
  limitations: [
    '카드가 든 주소를 처음 열 때 도구의 권한 확인이 시간 초과로 막혔다. 같은 주소를 검색 결과로 다시 찾아 열었다(우회 사본이나 보관본은 쓰지 않았다).',
    'PDF 는 WebFetch 가 요약 모델로 읽어 돌려준 것이다. 로·슬러츠키 사본은 판독문의 쪽 표시가 고르지 않아 쪽이 대략이고, 오스트월드·터커 사본은 쪽 번호가 없어 절로 적었다. 인용은 도구가 원문 문장이라고 표시한 것만 옮겼다.',
    '르 코르뷔지에 「세 가지 환기」의 원문(영역·불어)을 열지 못했다(버펄로대 디지털 자료는 다른 주소로 넘어갔고, 강의 PDF 에는 그 장이 없었다). C20 은 추정이다. 콜하스 「큰 것」 영어 원문(Artforum)은 접속 불가였고 프랑스어 인용만 2차로 확인했다.',
    '국내 글은 셋뿐이고 둘은 초록만, 김승회 글은 알피레비치의 인용으로만 봤다. 승효상·조성룡 등의 글에서 매스와 입면의 관계를 다룬 문장은 찾지 못했다.',
    '번역표(표 3)의 판정은 우리 판단이다. "그대로"는 작은 크기에서 같은 동사·같은 액션 문장으로 적힌다는 뜻이고, 실제 건물에서 얼마나 쓰이는지는 #183 과 입면 여덟 장(#187~#194)이 센다.',
    '그림의 치수(창 1.6 × 1.8 m, 깊이 0.15·0.6·1.5·3 m, 기둥 칸 6 m)는 예시다. 원본 도판을 옮기지 않았고 원문 서술에서 재구성했다.',
  ],
  next: [
    '#183 과 입면 여덟 장이 센 조작을 이 보고서의 다섯 칸(어디에·깊이·되풀이·맞춤·켜)으로 다시 적으면 빠지는 것이 있나.',
    '맞춤의 값(기둥 칸, 바닥, 방, 다른 창, 없음)을 생성기 규칙으로 어떻게 검사하나. CGA 의 가림 검사와 맞춤을 우리 셈으로 옮기기.',
  ],
};

data.abstract = `책임자는 12-31 회의에서 입면도 순수한 매스에 구멍을 뚫고 붙이고 요철을 주는 일이라고 했다 [C35]. 이 보고서는 그렇게 본 사람과 반대한 사람을 찾았다. 형태 문법·절차적 모델링 연구(뮐러 외, 원카 외, 플레밍, 쿠닝·아이젠버그, 스티니), 건축 이론(설리번, 젬퍼, 로스, 르 코르뷔지에, 로·슬러츠키, 벤투리, 콜하스, 레더배로·모스타파비, 무사비, 자에라폴로), 실무자의 말(라카통·바살, 스튜디오 갱), 국내 글(김승회, 육옥수, 윤갑근 외)까지 ${PEOPLE.length}을 읽었다. 생각은 세 갈래로 모인다. 첫째, 같은 규칙이 덩어리에서 면·층·칸으로 크기를 바꿔 되풀이된다. 둘째, 겉에는 두께가 있고 물린 자리가 잦아지면 면이 공간이 된다. 셋째, 골조가 생긴 뒤 겉은 구조와 안의 칸막이에서 풀려 따로 움직인다. 셋째 갈래가 가장 센 반론이며, 우리 언어에서는 창 크기의 조작이 기둥 칸·바닥·뒤의 방에 맞춰야 하는 자리에서 걸린다. #171 의 이름 ${ROWS.length}개를 층·창 크기로 옮겨 보니 ${nV('그대로')}개는 그대로, ${nV('뜻 바뀜')}개는 뜻이 바뀌고, ${nV('안 됨')}개는 안 됐다. 그래서 이름은 하나로 쓰고 크기는 칸으로 적자고 제안하되, 어디에·깊이·되풀이의 세 칸에 "맞춤"과 "켜"를 더해야 한다고 본다. 이 제안은 A등급이라 결정 요청으로 남긴다.`;

const tbl1 = { table: { caption: `표 1. 생각 지도(그림 1)의 사람·글 ${PEOPLE.length}. 원문 한 줄은 25단어 이하, 출처마다 하나다. 등급은 그 근거 주장의 등급.`, head: ['사람·글', '갈래', '잇나/나누나', '무엇으로', '원문 한 줄', '등급', '근거'],
  rows: PEOPLE.map((p) => [p[0], ['', '① 되풀이', '② 깊이', '③ 나눔'][p[1]], p[3], p[4], quoteOf(p[5]), gradeOf(p[5]), `[${p[5]}]`]) } };

const tbl2 = { table: { caption: '표 2. 형식 분석의 세 질문으로 본 주요 인물(우리 정리). 통제 방향이 "덩어리 → 겉"이면 ①②, "겉 ⟂ 몸"이면 ③이다.', head: ['사람', '기본 단위', '결합', '통제'],
  rows: [
    ['뮐러 외 CGA', '범위(scope)가 붙은 덩어리, 면, 칸', '나누기·되풀이 나누기·성분 나누기로 큰 것을 작은 것으로', '규칙 우선순위(덩어리 먼저), 가림 검사와 맞춤 [C2, C3, C40]'],
    ['원카 외 분할 문법', '속성이 붙은 상자', '분할 규칙이 같은 부피를 부분으로 채움', '제어 문법의 속성: 한 층 안은 같게 [C4, C5]'],
    ['플레밍 퀸 앤', '방(R)과 그 모서리·벽면', '방 → 몸통 → 지붕 → 덧붙임 → 겉 꾸밈', '앞 단계가 만든 모서리, 벽돌 치수 [C6]'],
    ['설리번', '한 층(사무 층)', '같은 층의 되풀이와 위아래 두 켜', '쓰임: 기능이 같으면 꼴도 같다 [C12, C41]'],
    ['알피레비치', '물린 자리(움푹·돋움)', '잦기와 깊이의 쌓임', '면과 공간의 두 성격을 함께 지키는가 [C13, C14]'],
    ['로·슬러츠키', '나란한 면(켜)', '앞뒤로 겹친 면', '안 공간의 켜와 입면 켜의 대응 [C18, C19]'],
    ['르 코르뷔지에(다섯 원칙)', '판과 기둥(돔이노), 막', '구조 앞에 막을 둘러 독립', '구조에서 풀림, 칸막이와 무관 [C21, C42]'],
    ['로스', '깔개·옷(겉)과 뼈대', '옷을 먼저 정하고 뼈대를 짓는다', '옷 입히기의 법칙: 재료를 헷갈리지 않게 [C23, C24]'],
    ['벤투리 외', '헛간(쓰임을 섬기는 몸)과 앞면(기호)', '앞면을 몸 앞에 세움', '전달할 뜻(길에서 읽히는 기호) [C25, C26]'],
    ['콜하스', '코어와 외피', '거리가 벌어져 서로 모름', '크기: 큰 건물이면 겉과 속이 갈린다 [C27, C28]'],
  ] } };

const tbl3 = { table: { caption: `표 3. #171 사전 v1 의 이름 ${ROWS.length}개를 층·창 크기로 옮긴 것(우리 판정, 추정) [C36, C38]. "어디서"는 그 판정이 서는 크기.`, head: ['이름', '갈래', '판정', '어디서', '작은 크기에서 무엇이 되나'], rows: tableRows } };

data.sections = [
  {
    title: '1. 책임자의 물음과 #171 의 자리',
    body: [
      `책임자의 물음은 입면의 조작이 매스 조작과 같은 동사인가이다. 그는 12-31 회의에서 "결국은 입면도 순수한 매스에 구멍을 뚫거나 뭔가 붙이거나 아니면 요철을 주거나" 하는 일이라고 했다 [C35]. 회의 진행은 이를 "입면도 매스 조작이고, 크기만 작아져 여러 번 되풀이된다"로 정리했다.`,
      `우리 언어에는 이미 매스 쪽 동사 목록이 있다. #171 은 이름 45개를 다섯 갈래(축이 꼴을 정한다, 덩어리끼리 만난다, 비워 낸다, 면을 다룬다, 겉에 두른다)로 묶었다 [C36]. ADR-0080 은 입면 조작을 같은 이름으로 적을지를 이 카드와 #183, 입면 여덟 장 뒤로 미뤘다 [C37]. 그래서 이 보고서의 일은 남들이 이 질문에 어떻게 답했는지 모으고, 우리 사전이 작은 크기에서 얼마나 버티는지 시험하는 것이다.`,
      `읽은 사람·글은 ${PEOPLE.length}이다. 그림 1 은 이들을 세 갈래와 글의 종류로 놓은 생각 지도이고, 표 1 은 각자의 원문 한 줄과 등급이다 [F1].`,
      { figure: 'F1' },
      tbl1,
    ],
  },
  {
    title: '2. 갈래 ① 되풀이: 같은 규칙이 크기를 바꿔 내려간다',
    body: [
      `가장 분명하게 매스와 입면을 한 문법에 넣은 것은 절차적 모델링 연구다. 뮐러 외(2006)의 CGA 는 먼저 거친 **매스 모델**, 곧 건물의 덩어리만 있는 모형을 만들고 나서 입면을 짠다 [C1]. 덩어리를 면으로 나누고, 면을 층으로, 층을 칸으로 공간이 허락하는 만큼 되풀이해 나누는 규칙이 모두 같은 문법 안에 있다 [C2, C40]. 원카 외(2003)의 **분할 문법**, 곧 한 부피를 같은 부피의 부분들로 바꾸는 규칙의 문법도 입면을 창대·처마 돌림 같은 구조 요소까지 내려 나눈다 [C4].`,
      `건축 형태 문법도 같은 차례를 쓴다. 플레밍의 퀸 앤 문법은 방을 놓고, 위로 올리고, 바깥벽과 지붕을 정하고, 지붕창·탑·돌출창·현관을 붙인 뒤 겉을 꾸민다 [C6]. 쿠닝·아이젠버그의 프레리 문법도 벽난로에서 시작한 기본 구성 뒤에 현관·바깥 꾸밈·처마선을 같은 번호 줄로 잇는다 [C7]. 스티니의 형태 문법에서 규칙은 축척이 든 변환으로 걸리므로, 같은 규칙이 크기가 다른 자리에 걸릴 수 있다 [C8].`,
      `이론 쪽에서 이 갈래에 가장 가까운 것은 설리번이다. 그는 사무 층이 서로 같으니 겉도 같아 보이게 하라고 했고, 그 결과 저층·사무 층·꼭대기의 세 켜가 나온다고 했다 [C12]. 우리 말로 바꾸면 **되풀이**는 겉이 지어낸 리듬이 아니라 속의 같은 층을 밖으로 옮긴 것이다. 디 마리·유의 동사 목록도 공간을 만드는 일을 기본 동사로 줄였다는 점에서 같은 편이다 [C11]. 다만 그 동사들이 창 크기에도 쓰이는지는 책을 열지 못해 확인하지 못했다.`,
      `그림 2 는 이 갈래의 눈으로 같은 덩어리에 같은 "파내기"를 세 크기로 준 것이다 [F2]. 덩어리 크기에서는 모서리 하나를, 층 크기에서는 3층 띠 하나를, 창 크기에서는 칸마다 0.6 m 를 덜어 낸다. 문장은 셋 다 "덩어리 M 에서 덩어리 B 를 뺀다"이고, 다른 것은 B 의 크기와 몇 번 되풀이하는가뿐이다.`,
      { figure: 'F2' },
      `이 갈래에도 경고가 있다. 보빌은 먼 데서 본 꼴부터 세부까지 흥미로운 꼴이 이어지는 것을 프랙털 차원으로 재려 했다 [C9]. 오스트월드·터커는 그 차원이 좋은 건축을 정하지 않는다고 반박했다 [C10]. 크기를 가로지르는 되풀이는 기술(적는 법)로는 좋지만, 그것만으로 좋은 입면의 기준이 되지는 않는다.`,
      `CGA 와 분할 문법은 또 한 가지를 따로 둔다. 작은 요소가 큰 덩어리와 부딪히지 않게 가림 검사를 하고, 주된 면이나 선에 맞추며(snap) [C3], 한 층 안의 요소를 서로 같게 만든다 [C5]. 우리 말로 바꾸면, 같은 동사를 작은 크기에서 쓰려면 "무엇에 맞추나"가 덧붙어야 한다. 이것이 5절 제안의 **맞춤** 칸이 된다.`,
    ],
  },
  {
    title: '3. 갈래 ② 깊이: 겉의 두께가 쌓이면 공간이 된다',
    body: [
      `둘째 갈래는 입면을 두께 없는 면이 아니라 깊이를 가진 겹으로 본다. 알피레비치는 물린 자리가 드물면 입면이 면으로 남고, 많아지면 면의 성격을 잃고 공간 구조가 되며, 그 사이를 **면의 깊이**라고 불렀다 [C13]. 면의 깊이를 가지려면 일부가 뚫리거나 투명하고, 물러난 면이 있고, 면과 공간의 두 성격을 함께 가져야 한다 [C14]. 그는 이것이 작은 소성, 사이를 쓰지 않는 이중 외피, 사이를 쓰는 이중 외피로 나타난다고 했다 [C15].`,
      `국내 글이 이 갈래에 모인다. 김승회는 표면이 깊어지면 먼저 부조가 되고, 더 깊어지면 안과 밖 사이에 셋째 공간이 생긴다고 썼다(알피레비치가 인용) [C16]. 육옥수는 깊이를 가진 입면의 구실을 안과 밖의 매개로 보았다 [C17]. 로·슬러츠키는 가르슈의 입면을 나란한 면 여러 장으로 읽고, 그 겹이 안 공간의 켜를 암시한다고 했다 [C18, C19]. 르 코르뷔지에의 「세 가지 환기」가 표면을 덩어리의 겉으로 본 것도 이 편이지만, 원문을 열지 못해 추정으로 둔다 [C20].`,
      `실무자의 말과 사례가 이 갈래를 가장 구체적으로 보여 준다. 바살은 입면에 단열재를 덧대는 대신 층마다 겨울 정원을 만들라고 했다 [C32]. 그랑 파르크 개조는 구조·계단·바닥은 두고 투명한 겨울 정원과 발코니의 켜를 더했다 [C33]. 아쿠아 타워는 곧은 골조에 2~12피트 내민 발코니로 물결치는 겉을 둘렀다 [C34]. 무사비·쿠보가 장식을 붙이는 것이 아니라 재료를 짜는 일의 부산물로 본 것도 겉을 몸과 같은 재료로 보는 쪽이다 [C30]. 자에라폴로가 외피 꼴을 덩어리 비례에서 끌어냈다는 것은 기억에 기댄 추정이다 [C31].`,
      `그림 3 은 같은 덩어리의 겉을 이 갈래의 눈으로 본 것이다 [F3]. 0.15 m 물린 창은 면이다. 1.5 m 를 드물게 물려도 아직 면이다. 거의 모든 칸을 1.5 m 물리면 면이 아니라 뼈대와 방의 켜로 읽힌다. 덩어리는 그대로 두고 앞에 3 m 켜를 더하면 겉이 곧 방이다.`,
      { figure: 'F3' },
      `우리 말로 바꾸면 이 갈래가 잇는 것은 **깊이**와 **켜**다. 깊이가 어느 선을 넘으면 겉의 조작이 바닥 면적을 바꾸는 매스 조작이 된다. 그리고 그림 3 의 (c)와 (d)는 깊이가 같아도 다르다. (c)는 몸을 덜어 냈고 (d)는 몸 밖에 켜를 더했다. 세 칸(어디에·깊이·되풀이)으로는 이 둘이 같은 값으로 적힌다.`,
    ],
  },
  {
    title: '4. 갈래 ③ 나눔: 겉과 몸은 따로 움직인다 — 가장 센 반론',
    body: [
      `셋째 갈래는 매스와 입면이 다른 것이라고 본다. 까닭은 크게 넷이다. 첫째는 기원과 재료다. 젬퍼는 벽의 기원을 짜기에서 찾았고 [C22], 로스는 건축가가 먼저 깔개와 걸개, 곧 겉을 정하고 그것을 받칠 뼈대는 둘째 일이라고 했다 [C23]. 그의 **옷 입히기의 법칙**은 입힌 재료와 입혀진 재료를 헷갈리지 않게 하라는 것이다 [C24].`,
      `둘째는 구조다. 르 코르뷔지에·잔느레의 「다섯 원칙」은 입면이 받치는 구조 앞으로 나와 받치는 구실을 잃고, 창은 안의 칸막이와 상관없이 길게 낼 수 있다고 했다 [C21]. 안의 벽도 층마다 어디든 둘 수 있다 [C42]. 레더배로·모스타파비는 표면의 자율이 구조와 비구조의 구분을 전제한다고 본다 [C29].`,
      `셋째는 뜻이다. 벤투리 외는 서부 상점의 가짜 앞면이 그것이 가리는 안보다 크고 높았다고 했고 [C25], 쓰임을 섬기는 헛간에 장식을 따로 붙이는 **장식된 헛간**을 덩어리 전체가 상징이 되는 **오리**와 갈랐다 [C26]. 넷째는 크기다. 콜하스는 큰 건물에서 입면이 더는 안에서 일어나는 일을 드러낼 수 없다고 했다 [C27, C28]. 국내 글에서도 윤갑근 외는 표피를 겉모습, 공간을 안쪽으로 나눠 다뤘다 [C39].`,
      `그림 4 는 같은 덩어리를 이 갈래의 눈으로 본 것이다 [F4]. 덩어리는 판과 기둥이 되고, 겉은 그 앞의 막이 되며, 띠창은 기둥 칸과 상관없이 흐른다. 앞면은 덩어리보다 크게 따로 서고, 껍질은 속과 거리를 둔다.`,
      { figure: 'F4' },
      `이 가운데 가장 센 논거는 둘째, 곧 "골조가 생긴 뒤 겉은 구조와 칸막이에서 풀렸다"이다. 매스 조작은 덩어리를 덜거나 더해 바닥 면적과 방을 바꾸지만, 자유 입면의 창은 면적을 거의 바꾸지 않고 빛과 시선과 재료의 이음을 바꾼다. 같은 동사 "파내기"라도 덩어리에서는 방을 지우고, 막에서는 기둥과 바닥 끝을 피해야 한다. 우리 말로 바꾸면, 이 반론은 "이름이 같아도 걸리는 대상이 다르다"는 말이다.`,
      `그림 5 는 이 반론이 우리 언어에서 걸리는 자리를 입면으로 보인 것이다 [F5]. (a)와 (b)는 크기·깊이·되풀이가 같다. 그런데 어디에 맞출지를 적지 않으면 창이 기둥과 바닥에 걸린다. (c)는 창이 기둥 칸에 맞아도 뒤의 칸막이와 짝이 맞지 않아 창 없는 방이 생긴다. 설리번은 겉이 속을 따르라고 했고 르 코르뷔지에는 일부러 끊었다 [C12, C21]. 어느 쪽이든 우리 언어는 그 관계를 적을 칸이 있어야 한다.`,
      { figure: 'F5' },
      { note: '반론이 걸리는 자리 네 곳(우리 정리): ① 구조: 작은 조작은 기둥 칸과 바닥 끝에 맞춰야 한다(그림 5b). ② 방: 창은 뒤의 방과 짝을 이루거나 일부러 끊는다(그림 5c). ③ 재료: 겉의 재료와 이음은 기하 조작으로 적히지 않는다(로스, 젬퍼). ④ 셈: 매스 조작은 연면적을 바꾸고 창 크기 조작은 거의 바꾸지 않아, 생성기의 셈이 다르다.' },
      `그렇다고 이 갈래가 갈래 ①②를 무너뜨리지는 않는다. 다섯 원칙의 띠창도 결국 막을 "길게 뚫은" 것이고, 장식된 헛간의 앞면도 덩어리에 "덧붙인" 판이다. 반론이 보여 주는 것은 동사가 다르다는 것이 아니라, 동사가 걸리는 대상(몸인가 막인가)과 맞출 대상(구조, 방)이 달라진다는 것이다.`,
      tbl2,
    ],
  },
  {
    title: '5. #171 사전을 층·창 크기로 옮기기',
    body: [
      `#171 의 이름 ${ROWS.length}개를 하나씩 층·창 크기로 옮겨 보았다(표 3, 그림 6) [C38]. **그대로**는 같은 동사와 같은 액션 문장이 작은 크기에서도 성립하는 것, **뜻 바뀜**은 동사는 남지만 무엇을 하는지가 달라지는 것, **안 됨**은 작은 크기에서 대응이 없는 것이다.`,
      { figure: 'F6' },
      `그대로 되는 것은 ${nV('그대로')}개다: ${names('그대로')}. 공통점은 덩어리 하나에 작은 덩어리를 빼거나 더하고, 면을 기울이거나 물리는 조작이라는 것이다. 책임자의 "구멍을 뚫거나 붙이거나 요철을 주거나"가 여기에 다 들어 있다 [C35].`,
      `뜻이 바뀌는 것은 ${nV('뜻 바뀜')}개다. 축 갈래(늘이기, 꺾기, 휘기, 빗살)는 덩어리의 몸통이 아니라 창의 비례나 면의 결이 된다. 면 갈래의 굵기 바꾸기는 몸통이 아니라 층마다 발코니 깊이를 바꾸는 일(아쿠아)이 되고 [C34], 좁히기는 바닥판이 아니라 위로 갈수록 작아지는 창이 된다. 깎기는 까닭이 일조 사선에서 볕과 시선으로 바뀐다.`,
      `안 되는 것은 ${nV('안 됨')}개다: ${names('안 됨')}. 여러 덩어리의 배치나 땅·바닥판의 일이라 면 위에 대응이 없다.`,
      tbl3,
    ],
  },
  {
    title: '6. 우리 형식 언어에 주는 것',
    body: [
      `우리 분류에 대응시키면 세 갈래는 통제 방향이 다르다. 갈래 ①은 질서 → 실체의 방향이 그대로 크기를 따라 내려간다(덩어리가 면을, 면이 칸을 정한다) [C2, C6]. 갈래 ②는 같은 방향이지만 깊이가 쌓이면 겉의 조작이 다시 공간 요소(방, 사이 공간)를 만든다 [C13, C33]. 갈래 ③에서는 구조라는 질서 요소가 몸과 겉을 따로 통제한다 [C21, C29]. 그래서 입면 조작은 실체 액션이되, 몸에 거는지 막에 거는지와 어떤 질서 요소(기둥 칸, 층, 방)에 맞추는지를 함께 적어야 한다.`,
      `제안은 다음과 같다(결정 아님, 결정 요청 #184-가). 이름은 하나로 쓴다. 그대로 되는 ${nV('그대로')}개는 같은 이름·같은 액션 문장을 쓰고, 크기는 이름이 아니라 칸으로 적는다. 칸은 셋으로는 모자라고 다섯이 필요하다.`,
      { list: [
        '**어디에**: 덩어리 / 면 / 층 띠 / 칸. 조작이 걸리는 범위.',
        '**깊이**: m, 안쪽이 −, 바깥이 +. 깊이가 정해진 선(예: 1.5 m)을 넘으면 연면적 셈에 들어간다.',
        '**되풀이**: 한 번 / 층마다 / 칸마다, 그리고 간격.',
        '**맞춤**: 무엇에 맞추나. 기둥 칸 / 바닥 / 방 / 다른 창 / 없음(일부러 끊음). CGA 의 맞춤과 분할 문법의 "층 안에서 같게"를 옮긴 칸이다 [C3, C5].',
        '**켜**: 몸을 덜어 내나 / 겉켜만 바꾸나 / 몸 밖에 덧켜를 더하나. 그림 3 (c)와 (d)를 가르는 칸이다 [C33].',
      ] },
      `그림 7 은 이름 하나("내밀기")에 칸을 단 모습이다 [F7]. (a)~(c)는 어디에·깊이·되풀이만 바꿔 덩어리 내밀기, 발코니, 돌출창을 같은 이름으로 적는다. (d)는 (c)와 세 칸이 같지만 맞춤이 없어 상자가 칸과 층을 벗어난다. 세 칸으로는 (c)와 (d)를 가르지 못한다는 것이 이 그림의 요지다.`,
      { figure: 'F7' },
      `뜻이 바뀌는 ${nV('뜻 바뀜')}개는 이름을 새로 만들지 않고, 같은 이름 아래 "층·창에서의 뜻" 한 줄을 더하자고 제안한다(결정 요청 #184-나). 재료와 이음(로스, 젬퍼)은 조작 칸이 아니라 재료 쪽에서 적는다. 이것은 #189-가(재료의 켜와 결을 조작으로 둘까, 벽의 속성으로 둘까)와 함께 정해야 한다.`,
    ],
  },
];

data.conclusion = [
  `1) 매스와 입면을 한 동사로 본 사람은 많다. 절차적 모델링(CGA, 분할 문법)과 건축 형태 문법(퀸 앤, 프레리)은 덩어리에서 면·층·칸으로 같은 규칙을 크기만 바꿔 내려간다 [C1, C4, C6]. 그래서 우리에게: 책임자의 직관은 이론과 연구에 이미 근거가 있고, #171 사전의 ${nV('그대로')}개는 층·창 크기에서 그대로 쓸 수 있다.`,
  `2) 둘을 나눈 쪽의 가장 센 논거는 "골조 뒤에 겉은 구조와 칸막이에서 풀렸다"이다 [C21, C29]. 그래서 우리에게: 반론은 동사를 나누라는 말이 아니라, 작은 크기의 조작이 무엇(기둥 칸, 바닥, 방)에 맞추는지와 어느 켜(몸, 겉켜, 덧켜)에 걸리는지를 적으라는 말로 받는다(그림 5).`,
  `3) 어디에·깊이·되풀이 세 칸으로는 모자란다. 맞춤과 켜를 더한 다섯 칸이면 그림 2·3·7 의 차이를 모두 적을 수 있다. 그래서 우리에게: 이름 하나 + 다섯 칸을 제안하고, A등급이라 #183 과 입면 여덟 장의 결과와 함께 회의에서 정한다(결정 요청 #184-가).`,
  '남은 일: #183 과 #187~#194 가 센 실제 입면 조작을 다섯 칸으로 다시 적어 빠지는 것이 있는지 보고, 맞춤을 생성기에서 검사하는 셈을 만든다.',
];

data.figures = [figMap(), figRepeat(), figDepth(), figSplit(), figBite(), figTable(ROWS), figSlots()];
const n = (g) => claims.filter((x) => x.grade === g).length;
data.summary = data.summary.map((l) => l.replace('{{counts}}', `주장 ${claims.length}개: 원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}`));
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`data.json: 도판 ${data.figures.length}, 사람 ${PEOPLE.length}, 주장 ${claims.length} (원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}); 번역 그대로 ${nV('그대로')} / 뜻 바뀜 ${nV('뜻 바뀜')} / 안 됨 ${nV('안 됨')}`);
