#!/usr/bin/env node
// #128 평·단·입 전환이 쉬운 3D 뷰어 조사 v0: 계산 검사, data.json, viewer.html, results.json 생성.
// 사용법: node research/reports/2026-12-25-viewer-switch-clipping/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-25-viewer-switch-clipping
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cutPart, kindOf } from './cut.mjs';
import { scene } from './scene.mjs';
import { F1, F2, F3, F4, F5, F6, VIEWS, CASE, render } from './figs.mjs';
import { viewerHtml } from './viewer-gen.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const S = scene();
const checks = [];
const check = (id, name, want, got) => { const ok = JSON.stringify(want) === JSON.stringify(got); checks.push({ id, name, want, got, ok }); if (!ok) { console.error(`실패 ${id}: ${name}\n  기대 ${JSON.stringify(want)}\n  실제 ${JSON.stringify(got)}`); process.exitCode = 1; } };

// ---------- 계산 검사 ----------
const count = (axis, c, fur = true) => S.parts.filter((p) => fur || p.group !== 'fur').reduce((n, p) => n + cutPart(p, axis, c).length, 0);
check('K1', '단면 y 2.60 의 자른 다각형 수(도판과 뷰어가 같은 cutPart 를 쓴다. 뷰어 헤드리스 실행에서도 50)', 50, count('y', 2.6));
check('K2', '거실 바닥 + 1.20 = 3.90 은 동쪽 옷방 바닥판(실 S4 의 판, 3.85~4.05)을 지난다', ['S4'], S.parts.filter((p) => /^(H2\.|S[246]$)/.test(p.id) && cutPart(p, 'z', 3.9).length).map((p) => p.id));
check('K3', '동쪽 칸을 2.55(주방 1.35 + 1.20)에서 자르면 바닥판을 지나지 않는다', [], S.parts.filter((p) => /^(H2\.|S[246]$)/.test(p.id) && cutPart(p, 'z', 2.55).length).map((p) => p.id));
const sp = VIEWS.sectionPersp(CASE.c, CASE.eye), so = VIEWS.section(CASE.c);
check('K4', '단면 투시에서 자르는 면 위의 점은 단면과 같은 자리에 그려진다(그림판 = 자르는 면)', so.proj([7.3, CASE.c, 5.1]), sp.proj([7.3, CASE.c, 5.1]).map((v) => Math.round(v * 1e6) / 1e6));
check('K5', '단면 y 2.60 의 자른 면은 모두 직사각형(상자 부재)', true, S.parts.every((p) => cutPart(p, 'y', 2.6).every((q) => q.length === 4)));
const FAR = 1500;
check('K6', '평행 근사: 거리 1500 m 에서 깊이 10 m 의 축척 차이(%)', 0.67, Math.round((10 / FAR) * 10000) / 100);
const fov = (hh, D) => Math.round((2 * Math.atan(hh / D) * 180) / Math.PI * 100) / 100;
check('K7', '세로 화각: 단면 틀 반높이 5.8 m, 평행 근사 1500 m / 단면 투시 6 m', [0.44, 88.06], [fov(5.8, FAR), fov(5.8, 6)]);
const figCuts = render(VIEWS.section(2.6)).filter((s) => ['cut', 'opening', 'beyond'].includes(s.role) && s.points.length === 4).length;
check('K8', '그림 1 (b) 의 자른 면 도형 수 ≥ 자른 다각형 수(너머 가구 포함)', true, figCuts >= 50);

writeFileSync(join(DIR, 'results.json'), JSON.stringify({ case: CASE, parts: S.parts.length, levels: S.levels, checks }, null, 1) + '\n');
writeFileSync(join(DIR, 'viewer.html'), viewerHtml());

// ---------- 출처 ----------
const sources = [
  { id: 'S1', title: 'McNeel, Rhino 8 도움말 "ClippingPlane" 명령', url: 'https://docs.mcneel.com/rhino/8/help/en-us/commands/clippingplane.htm', kind: '원전' },
  { id: 'S2', title: 'McNeel, Rhino 문서 "Clip & Section: Intro to Section Styles"', url: 'https://www.rhino3d.com/docs/guides/drafting/clipping-sectioning/intro-to-section-styles/', kind: '원전' },
  { id: 'S3', title: 'McNeel, Rhino 문서 "Clip & Section: Intro to a Visual Workflow"', url: 'https://www.rhino3d.com/docs/guides/drafting/clipping-sectioning/intro-to-a-visual-workflow/', kind: '원전' },
  { id: 'S4', title: 'Trimble, SketchUp 도움말 "Creating and Using Section Planes"', url: 'https://help.sketchup.com/en/sketchup/slicing-model-peer-inside', kind: '원전' },
  { id: 'S5', title: 'Trimble, SketchUp 도움말 "Viewing a Model"', url: 'https://help.sketchup.com/en/sketchup/viewing-model', kind: '원전' },
  { id: 'S6', title: 'Autodesk, Revit 2023 도움말 "Change the Extents of a 3D View"(단면 상자)', url: 'https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-BC219BE7-2917-47A8-9596-71C6C01659CF.htm', kind: '원전' },
  { id: 'S7', title: 'Autodesk, Revit 2018 도움말 "Orient a 3D View"', url: 'https://help.autodesk.com/cloudhelp/2018/ENU/Revit-DocumentPresent/files/GUID-03F6C3B2-E930-4168-8BAC-E6B8A62D9CA8.htm', kind: '원전' },
  { id: 'S8', title: 'Autodesk, Revit 2023 도움말 "Create a Perspective 3D View"', url: 'https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-BE8BAB99-53E3-4B8E-856A-20286FF8F8BB.htm', kind: '원전' },
  { id: 'S9', title: 'Graphisoft, Archicad 사용자 안내 "Create a 3D Cutaway in the 3D Window"', url: 'https://helpcenter.graphisoft.com/user-guide/134999', kind: '원전' },
  { id: 'S10', title: 'PTC, Onshape 도움말 "Section View"', url: 'https://cad.onshape.com/help/Content/View/section_view.htm', kind: '원전' },
  { id: 'S11', title: 'Onshape 기술 팁 "Behind the Scenes of 3D Section View"', url: 'https://www.onshape.com/en/resource-center/tech-tips/behind-the-scenes-of-3d-section-view', kind: '원전' },
  { id: 'S12', title: 'OSArch 위키 "Bonsai exporting 2D documentation"', url: 'https://wiki.osarch.org/bonsai-exporting-2d-documentation/', kind: '해설' },
  { id: 'S13', title: 'Bonsai 문서(개발판) "Drawings and documents"', url: 'https://docs-unstable.bonsaibim.org/guides/drawings/index.html', kind: '원전' },
  { id: 'S14', title: 'Speckle 개발 문서 "Section Tool API"', url: 'https://docs.speckle.systems/developers/viewer/extensions/section-tool-api', kind: '원전' },
  { id: 'S15', title: 'Speckle 개발 문서 "Section Tool Outlines API"', url: 'https://docs.speckle.systems/developers/viewer/extensions/section-tool-outlines-api', kind: '원전' },
  { id: 'S16', title: 'xeokit SDK 문서 "SectionPlanesPlugin"', url: 'https://xeokit.github.io/xeokit-sdk/docs/class/src/plugins/SectionPlanesPlugin/SectionPlanesPlugin.js~SectionPlanesPlugin.html', kind: '원전' },
  { id: 'S17', title: 'That Open 문서 "ClipStyler" 튜토리얼', url: 'https://docs.thatopen.com/Tutorials/Components/Front/ClipStyler', kind: '원전' },
  { id: 'S18', title: 'three.js 포럼 "Clipping plane stencil capping"', url: 'https://discourse.threejs.org/t/clipping-plane-stencil-capping/74018', kind: '해설' },
  { id: 'S19', title: 'three.js 0.158.0 배포본 build/three.module.js (npm 패키지에서 열람)', url: 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.js', kind: '원전' },
  { id: 'S20', title: 'three.js 문서 "LineMaterial"', url: 'https://threejs.org/docs/pages/LineMaterial.html', kind: '원전' },
  { id: 'S21', title: 'Aalto University Digital Design, "Drawing 3D: Perspective Section"', url: 'https://digitaldesign.aalto.fi/digital-design-workflows/vector/2d-cad-drafting/drawing-3d-perspective-section/', kind: '해설' },
  { id: 'S22', title: 'archlang 요소 정의 "뷰" v0.2 (research/elements/EL-X-view.md)', kind: '원전' },
  { id: 'S23', title: 'archlang 보고서 3D 뷰어 scripts/report/viewer3d.mjs (#117 그림 8, 12-24 회의)', kind: '원전' },
  { id: 'S24', title: 'archlang 이슈 #128 코멘트와 10 × 6 m 집 기록(브랜치 claude/house-10x6, research/studies/house-10x6/house.mjs)', url: 'https://github.com/lvnovrthts/archlang/issues/128', kind: '원전' },
  { id: 'S25', title: '이 보고서의 계산과 시험(gen.mjs, results.json, viewer.html)', kind: '계산' },
  { id: 'S26', title: '작성자의 기억과 추론(확인하지 않음)', kind: '추정' },
];

// ---------- 주장 ----------
const V = 'research (WebFetch 로 열람)';
const C = (claim, source, locator, grade, quote = '', verifier = grade === '원문확인' ? V : '') => ({ claim, source, locator, quote, grade, verifier });
const claimList = [
  C('라이노의 클리핑 면은 사각형의 두 모서리를 찍어 놓고, 3점·수직·곡선 둘레 같은 선택지로 방향을 정한다. 놓은 뒤에는 이동점과 크기점을 끌어 옮긴다.', 'S1', 'Steps, 명령행 선택지, 위젯 설명', '원문확인'),
  C('라이노의 클리핑 면은 뷰포트마다 켜고 끈다(Views Clipped). 한 면이 원근 뷰는 자르고 평면 뷰는 자르지 않게 할 수 있다.', 'S1', 'Views Clipped', '원문확인', 'represents a plane for visibly clipping away geometry in specified viewports'),
  C('라이노는 클리핑 면에 깊이(Depth)를 주어 얇은 조각만 남길 수 있고, 깊이를 정한 조각은 끌면 함께 움직인다.', 'S3', 'Slicing 절', '원문확인'),
  C('라이노 8 은 클리핑 면이 자를 부재를 고른다: 모두 / 고른 것만 / 고른 것 빼고(Objects Clipped).', 'S1', 'Objects Clipped', '원문확인'),
  C('라이노 8 의 단면 스타일은 부재·레이어·클리핑 면에 붙고, 해치 종류·회전·축척·색과 테두리 굵기를 정하며 면을 옮기면 바로 바뀐다.', 'S2', 'What section styles are, Hatch settings', '원문확인', 'The styles include settings such as hatch type, rotation, scale, and color.'),
  C('라이노 문서는 깊이 무한의 수직 클리핑 면을 끌어 모델 전체를 실시간으로 자르는 것을 모델 이해에 매우 효과적인 방법이라고 쓴다.', 'S3', 'Clipping plane basics', '원문확인'),
  C('스케치업의 단면 면은 모델의 면을 눌러 놓는다. Shift 로 방향을 잠그고 화살표 키로 기본 축에 맞춘다.', 'S4', 'Creating a Section Plane', '원문확인'),
  C('스케치업은 단면 면을 이동·회전 도구로 옮기고, Align View 로 카메라를 면에 맞춘다. 활성 단면은 그룹·컴포넌트 문맥마다 하나다.', 'S4', 'Moving, Rotating, and Editing', '원문확인'),
  C('스케치업의 단면 채움은 자른 조각이 닫힌 고리를 이룰 때만 된다.', 'S4', 'Filling Empty Space', '원문확인', 'the geometry in the section slice must form a closed loop within its group or component hierarchy'),
  C('스케치업은 채움이 안 되는 자리를 빨간 원으로 보여 주는 진단(Troubleshoot Section Fill)과 자른 조각을 그룹으로 만드는 기능(Create Group from Slice)이 있다.', 'S4', 'Filling Empty Space, New Geometry', '원문확인'),
  C('스케치업은 위·앞·옆 등 표준 뷰와 평행 투영·투시·2점 투시를 메뉴로 바꾸고, 화각을 도나 mm 로 정한다.', 'S5', 'Standard Views, Projection Modes, Field of View', '원문확인', 'lines will appear parallel in both 3D and 2D space'),
  C('레빗의 단면 상자는 3D 뷰의 속성에서 켜고 끌기 조종으로 크기를 바꾸며, 연결된 평면·입면 뷰에서도 조절한다.', 'S6', 'Enabling, Resizing the Section Box', '원문확인'),
  C('레빗은 뷰큐브의 Orient to View 로 3D 뷰를 이미 있는 평면·입면·단면 뷰에 맞춘다.', 'S7', '본문', '원문확인', 'orient a 3D view to any plan, elevation, section or 3D view'),
  C('레빗의 투시 3D 뷰는 평면·단면·입면 위에서 카메라와 목표점을 찍어 만들고, 선택지의 Perspective 를 끄면 평행 3D 뷰가 된다.', 'S8', '본문 절차와 주석', '원문확인'),
  C('아키캐드의 3D 절단(3D Cutaway)은 3D 창 네 변에 탭을 띄우고, 탭을 끌어 직교 면으로 자른다. 사용자 면은 부재 면·모서리·세 점으로 정한다.', 'S9', 'Creating a 3D Cutaway, Custom Cutting Planes', '원문확인', 'Drag the tab to cut the 3D model orthogonally.'),
  C('온셰이프의 단면 뷰는 평면·면·결합 커넥터를 골라 자르고, 조종기를 끌어 깊이와 각도를 바꾸거나 숫자로 넣으며, 결과를 이름 붙은 뷰로 저장한다.', 'S10', 'Plane selection, Offset and rotation, Named views', '원문확인'),
  C('온셰이프는 자른 면을 남기는 표준 방식과 교차선·면만 보이는 방식 둘을 두고, 면을 셋까지 쓰며, 겹친(간섭) 자리를 빨갛게 칠한다.', 'S11', '본문', '원문확인'),
  C('Bonsai(블렌더 BIM)의 도면 뷰는 평행 카메라 하나이고, 카메라 원점의 면으로 IFC 형상을 잘라 벡터 절단을 만들며 투영은 래스터로 그린다. 결과는 재료 이름별 CSS 가 붙은 SVG 다.', 'S12', 'Camera and view setup, Cut and projection, Styling via CSS', '2차자료'),
  C('Bonsai 공식 문서는 도면 작업이 SVG 파일에 크게 기대고 있다고 쓰지만, 평면·단면 절은 아직 비어 있다.', 'S13', '본문, Work in Progress 표시', '원문확인', 'Install InkScape as the drafting is heavily based on SVG files.'),
  C('스펙클 뷰어의 SectionTool 은 Box3 로 정한 단면 상자이고, 끌기가 끝나면 상자의 자르는 면들(Plane[])을 이벤트로 넘긴다.', 'S14', 'setBox, Events', '원문확인'),
  C('스펙클의 SectionOutlines 확장은 잘린 부재의 가장자리에 테두리 선을 더한다. 채움은 문서에 없다.', 'S15', '본문', '원문확인'),
  C('xeokit 의 SectionPlanesPlugin 은 위치와 방향(pos, dir)으로 면을 만들고, 3D 조종기로 옮기며, 별도 개요 캔버스에 면들을 보인다.', 'S16', 'createSectionPlane, showControl, overview', '원문확인'),
  C('That Open 의 ClipStyler 는 three.js 면으로 정한 단면에 선과 채움을 만들고, 벽·판·기둥 같은 분류 묶음마다 선 굵기와 채움 재질을 따로 준다. Clipper 는 더블클릭으로 면을 만든다.', 'S17', '본문, Styles and grouping, Creating clipping planes', '원문확인'),
  C('three.js 의 스텐실 채움은 잘린 메시의 뒷면에서 +1, 앞면에서 -1 을 세고, 자르는 면 위 판을 스텐실이 0 이 아닌 곳에만 그린다. r163 부터 렌더러의 스텐실이 기본으로 꺼져 있어 만들 때 켜야 한다.', 'S18', '질문 글의 코드와 답', '2차자료', 'stencil context attribute of WebGLRenderer is now false by default for performance reasons'),
  C('three.js 0.158.0 의 WebGLRenderer 는 스텐실 버퍼가 기본으로 켜져 있고, 재질별 클리핑(localClippingEnabled)은 기본으로 꺼져 있다.', 'S19', 'build/three.module.js 28230행(stencil = true), 15762행(localClippingEnabled = false)', '원문확인', '', 'research (npm pack three@0.158.0 로 내려받아 열람)'),
  C('three.js 의 LineMaterial 은 LineBasicMaterial 과 달리 선 굵기를 마음대로(기본은 CSS 픽셀) 정한다.', 'S20', 'linewidth, 머리말', '원문확인', 'supports arbitrary line widths'),
  C('단면 투시는 보통 정확한 단면선 위에 그린 1점 투시이고, 수평선(눈높이)은 소실점을 지나며, 시점이 높을수록 윗면이 더 보인다.', 'S21', 'Definition, Construction, Vanishing point and horizon', '2차자료', 'usually a one-point perspective with accurate section line drawing'),
  C('우리 뷰 정의서의 평면은 레벨 + 절단 높이(기본 1.20 m) + 위·아래·깊이, 단면·입면은 선 두 점 + 보는 쪽(left/right) + 깊이로 적고, 3D 투시·축측은 범위 밖이다.', 'S22', '§2 정의, §4 파라미터 표', '원문확인', '', 'research (저장소 파일)'),
  C('뷰 정의서 열린 질문에 꺾인 단면, 여러 층 평면, 실 단위 절단 높이 덮어쓰기가 남아 있다.', 'S22', '§9 열린 질문', '원문확인', '', 'research (저장소 파일)'),
  C('10 × 6 m 집은 서쪽 칸 바닥 0 · 2.7 · 5.4(지붕 8.1), 동쪽 칸 바닥 -1.35 · 1.35 · 4.05(지붕 6.75)로 반 층 어긋나 있다.', 'S24', 'house.mjs LOG 5~6줄(레벨 범위 놓기 H1, H2)', '원문확인', '', 'research (브랜치 파일)'),
  C('그 집을 지은 뒤의 코멘트: 층 자르기가 층 번호 하나라 칸마다 다른 높이로 자를 수 없고, 남쪽 벽을 끄고 정면을 누르면 단면 투시와 비슷해지며, 잘린 면이 채워지지 않고, 도로가 반지하를 가린다.', 'S24', '이슈 #128 첫 코멘트', '원문확인', '', 'research (gh api)'),
  C('지금 보고서 뷰어(viewer3d.mjs)는 화각 35° 투시 카메라 하나와 입체·위·정면 세 버튼, 층 번호 막대만 있고, 클리핑 면과 자른 면 채움은 없다.', 'S23', 'viewer3d.mjs 87행(PerspectiveCamera 35), 101행(V 세 뷰), 132행(층 막대)', '원문확인', '', 'research (저장소 파일)'),
  C('이 보고서의 도판과 시험 뷰어는 같은 cutPart 함수로 자른다. 단면 y 2.60 에서 자른 다각형은 계산과 헤드리스 뷰어 모두 50 개였다.', 'S25', 'results.json K1, 헤드리스 실행의 window.__v.caps', '원문확인', '', 'research (계산)'),
  C('거실 바닥 + 1.20 = 3.90 m 의 수평면은 동쪽 옷방 바닥판(3.85~4.05)을 지나고, 동쪽을 2.55 m 로 따로 자르면 바닥판을 지나지 않는다.', 'S25', 'results.json K2, K3', '원문확인', '', 'research (계산)'),
  C('시험 뷰어는 카메라 하나에 그림판까지 거리 D 만 바꿔 평행과 투시를 잇는다. D 1500 m 에서 세로 화각은 0.44°, 깊이 10 m 의 축척 차이는 0.67 % 라 평행 투영과 구별되지 않고, 단면 투시(D 6 m)는 88° 다.', 'S25', 'results.json K6, K7, viewer-client.mjs place()', '원문확인', '', 'research (계산)'),
  C('시험 뷰어를 헤드리스 크로미엄(소프트웨어 WebGL)에서 데스크톱 1280 × 800 과 휴대폰 에뮬레이션 390 × 844 로 열어 다섯 뷰, 끌기, 채움 끄기를 확인했다. 실제 휴대폰에서는 열지 않았다.', 'S25', '시험 스크립트 결과(부록 B)', '원문확인', '', 'research (Playwright)'),
  C('데스크톱 도구(라이노·레빗·아키캐드)의 클리핑 면 조작은 휴대폰 앱에서 거의 못 하고, 휴대폰은 보기 전용 앱이나 웹 뷰어로 본다.', 'S26', '확인하지 않음', '추정'),
  C('스텐실 채움에서 열린 메시는 채움이 새거나 비고, 맞닿은 두 부재의 같은 자리 면은 깜빡일 수 있다(z-fighting).', 'S26', '확인하지 않음', '추정'),
  C('부재별 교차 계산은 부재 수에 비례해 늘어, 수천 개 부재의 IFC 에서는 공간 색인이나 워커가 필요하다.', 'S26', '확인하지 않음', '추정'),
  C('후처리 윤곽선(깊이·법선 경계 검출)은 화면 전체 패스가 더해져 휴대폰 채움률에 부담이고, 절단선과 너머 선의 굵기를 나누기 어렵다.', 'S26', '확인하지 않음', '추정'),
  C('경사 투상(단면 오블리크)은 자른 면을 실제 꼴로 남기고, 축측 투상은 자른 면을 비튼다.', 'S26', '제도 교과서 지식, 확인하지 않음', '추정'),
];
const claims = claimList.map((c, i) => ({ id: `C${i + 1}`, ...c }));
const n = (g) => claims.filter((c) => c.grade === g).length;
const tally = `원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}`;

// ---------- 표 ----------
const T1 = {
  caption: '표 1. 도구 비교: 뷰를 바꾸는 방식, 자르기 조작, 자른 면의 표현, 투영, 휴대폰 조작. "확인 못 함"은 이번에 연 문서에 없던 칸이다. 아래 두 줄은 우리 것이다.',
  head: ['도구', '전환 방식', '자르기 조작', '자른 면의 표현', '투영', '휴대폰', '근거'],
  rows: [
    ['라이노 8', '뷰포트(위·앞·원근)를 나란히 두고, 면은 뷰포트마다 켬', '두 점으로 놓고 이동점·크기점 끌기, 뒤집기, 깊이, 자를 부재 고르기', '단면 스타일: 해치 종류·회전·축척·색, 테두리 굵기. 부재·레이어·면에 붙임', '뷰포트마다 평행·투시(추정)', '확인 못 함', '[C1~C6] 원문확인'],
    ['스케치업', '한 창. 표준 뷰 메뉴, 면에 카메라 맞추기(Align View)', '면을 눌러 놓고 이동·회전 도구. 활성 면은 문맥마다 하나', '단면 채움. 닫힌 고리만, 열린 점 진단', '평행·투시·2점 투시, 화각', '확인 못 함', '[C7~C11] 원문확인'],
    ['레빗', '평면·단면·입면이 따로 저장된 뷰(창). 3D 는 Orient to View 로 그 뷰에 맞춤', '3D 뷰의 단면 상자 끌기, 평면에서도 조절', '이번 문서에서 확인 못 함', '투시 카메라를 평면에서 놓음, 끄면 평행', '확인 못 함', '[C12~C14] 원문확인'],
    ['아키캐드', '3D 창 안에서 자름', '창 네 변의 탭을 끌어 직교 면. 사용자 면은 면·모서리·세 점', '확인 못 함(3D Cutting Planes 도움말 접속 불가)', '확인 못 함', '확인 못 함', '[C15] 원문확인'],
    ['온셰이프', '단면 상태를 이름 붙은 뷰로 저장', '평면·면 고르기, 조종기로 깊이·각도 끌기, 숫자 입력, 면 셋까지', '표준(자른 면) / 교차선만, 간섭은 빨강', '확인 못 함', '도움말에 iOS·Android 표시, 차이 설명 없음', '[C16, C17] 원문확인'],
    ['Bonsai(블렌더)', '도면마다 평행 카메라 하나', '카메라 원점의 면으로 IFC 를 자름', '벡터 절단 + 래스터 투영, SVG 에 재료별 CSS 해치', '평행', '해당 없음(데스크톱)', '[C18] 2차자료, [C19] 원문확인'],
    ['스펙클 뷰어', '카메라 조작 + 단면 상자', '상자 끌기, setBox', '테두리 선 확장. 채움은 문서에 없음', '확인 못 함', '웹이라 열림(추정)', '[C20, C21] 원문확인'],
    ['xeokit', '개요 캔버스에 면을 따로 보임', '위치·방향으로 면, 3D 조종기', '문서에 없음', '확인 못 함', '웹(추정)', '[C22] 원문확인'],
    ['That Open(IFC.js)', '뷰에서 단면 만들기', '더블클릭으로 면, Delete 로 지움', '분류(벽·판·기둥…)마다 선 굵기와 채움', 'three.js 카메라', '웹(추정)', '[C23] 원문확인'],
    ['우리 보고서 뷰어(#117)', '입체·위·정면 세 버튼', '층 번호 막대(위층부터 끔)', '없음. 속 빈 상자로 보임', '투시 35° 고정', '한 손가락 돌리기, 두 손가락 확대(에뮬레이션)', '[C31, C32] 원문확인'],
    ['시험 뷰어 v0(이 보고서)', '다섯 버튼. 카메라가 0.55 초 이어서 움직임', '막대, 위아래 끌기, "바닥 + 1.20" 칩', '부재별 교차 다각형 채움 + 굵은 띠', '평행(D 1500 m) ⇄ 투시 이어짐', '세로 화면 배치, 44 px 버튼(에뮬레이션만)', '[C33~C36] 원문확인'],
  ],
};
const T2 = {
  caption: '표 2. 뷰 전환의 네 유형. 누르는 횟수는 3D 에서 단면 투시까지 가는 데 드는 조작 수(우리 셈, 추정).',
  head: ['유형', '예', '누르는 횟수', '카메라가 이어지나', '길을 잃지 않게', '휴대폰'],
  rows: [
    ['(가) 뷰마다 창', '레빗 [C13, C14]', '여럿(창 열기, 카메라 놓기)', '아니오. 창이 바뀜', '평면 위 절단 기호, 창 이름', '좁음'],
    ['(나) 한 창, 카메라 버튼', '스케치업 표준 뷰 [C11], 우리 보고서 뷰어 [C32]', '1~2', '도구마다 다름', '버튼 이름뿐. 자르는 면은 따로', '좋음'],
    ['(다) 한 창, 자르는 면 + 카메라 묶음', '아키캐드 탭 [C15], 온셰이프 이름 뷰 [C16], 시험 뷰어', '1', '예(시험 뷰어)', '위치도에 지금 자르는 선과 눈', '좋음'],
    ['(라) 여러 창 동시', '라이노 뷰포트 [C2]', '0(이미 보임)', '해당 없음', '창끼리 맞대 봄', '너무 좁음'],
  ],
};
const T3 = {
  caption: '표 3. 뷰마다 카메라와 자르는 면의 값(그림 1~3 과 시험 뷰어의 값), 뷰 정의서(EL-X-view v0.2) 칸과의 대응, 모자라는 칸. 좌표는 m, 집의 x 동쪽·y 북쪽·z 위.',
  head: ['뷰', '자르는 면 · 남기는 쪽', '투영', '눈 · 보는 방향', '화각 · 틀', 'EL-X-view 칸', '모자라는 칸'],
  rows: [
    ['평면', 'z = 3.60 · 아래', '평행', '위에서 아래, 화면 위쪽 = 북', '틀 높이 8.2', 'kind plan, level, cut_offset, top, bottom, depth [C28]', '칸마다 다른 절단 높이(그림 6), projection'],
    ['단면', 'y = 2.60 · 북쪽', '평행', '남 → 북', '틀 높이 11.6', 'kind section, line, look, depth [C28]', 'projection(지금은 평행이라 가정)'],
    ['입면', '없음', '평행', '남 → 북', '틀 높이 11.6', 'kind elevation, cut false', '-'],
    ['단면 투시', 'y = 2.60 · 북쪽', '투시(1점)', '눈 (5.0, -3.4, 4.2), 시선 = 면의 법선', '그림판까지 6.0, 세로 화각 88°', 'line, look, depth 만', 'projection, eye(좌우·높이·앞 거리), fov 또는 d'],
    ['평면 투시', 'z = 3.60 · 아래', '투시(1점)', '눈 (5.0, 3.0, 13.6), 아래를 봄', '그림판까지 10.0', 'level, cut_offset', 'projection, eye, d'],
    ['단면 축측', 'y = 2.60 · 북쪽', '평행', '방위 30°(남에서 동으로), 고도 30°', '틀 높이 13.2', '없음(3D 는 범위 밖) [C28]', 'kind axon, azimuth, altitude'],
    ['단면 상자', '면 여섯 · 상자 안', '아무거나', '아무거나', '-', '없음', 'box(면 여섯), 여러 면의 합·교'],
  ],
};
const T4 = {
  caption: '표 4. 구현 방법 비교: 자르기, 자른 면 채우기, 선 그리기, 투영 전환. 비용은 상대적이다(휴대폰 측정은 하지 않음).',
  head: ['할 일', '방법', '되는 것', '깨지는 것', '비용', '근거'],
  rows: [
    ['자르기', 'GPU 클리핑 면(재질의 clippingPlanes)', '모든 메시를 실시간으로 자름, 면 여럿', '속이 비어 보임(채움 없음). 선도 같이 잘림', '셰이더 분기만. 가장 쌈', '[C25, C32]'],
    ['채우기 A', '스텐실(뒷면 +1, 앞면 -1)', '닫힌 메시면 아무 꼴이나', '열린 메시는 빔, 겹친 부재는 한 색, 면마다 패스가 늚, r163 부터 스텐실을 켜야 함', '면마다 메시를 두 번 더 그림 + 판 한 장', '[C9, C24, C38]'],
    ['채우기 B', '부재별 교차 다각형(CPU). 시험 뷰어, ClipStyler, Bonsai 벡터 절단', '재료별 색·해치, 굵은 테두리, 도면(SVG)과 같은 함수, 다각형 수를 셀 수 있음', '면을 옮길 때마다 다시 계산. 일반 메시는 교차 계산이 무거움(우리 부재는 윤곽 + 높이라 쉬움)', '부재 203 개 → 다각형 50 개, 끌기 중에도 매번 계산', '[C18, C23, C33, C39]'],
    ['선 A', 'EdgesGeometry + LineBasicMaterial', '꺾인 모서리만 1 px, 깊이 버퍼가 숨은선을 지움', '굵기를 못 바꿈. 절단선과 너머 선이 같은 굵기', '쌈', '[C26, C32]'],
    ['선 B', 'LineMaterial(Line2), 굵기 px', '선마다 굵기', '모듈 판이 필요(three.min.js 에 없음), 선마다 사각형 둘', '중간', '[C26]'],
    ['선 C', '굵은 띠를 기하로(시험 뷰어의 절단선)', '절단선만 굵게, 채움과 같은 다각형에서 나옴', '투시에서 먼 띠는 얇아짐, 틀 크기에 비례', '쌈', '[C33]'],
    ['선 D', '후처리 윤곽(깊이·법선 경계)', '어떤 모델이든 외곽선', '선 종류 구분이 어려움, 휴대폰 채움률 부담', '화면 전체 패스', '[C40]'],
    ['투영 전환', '카메라 하나, 그림판 거리 D 로 평행 ⇄ 투시(돌리 줌)', '자르는 면의 크기를 지키며 이어짐, 눈 어긋남으로 1점 투시', '아주 먼 D 에서 깊이 정밀도(근·원 평면을 좁혀 해결)', '없음', '[C35]'],
  ],
};
const T5 = {
  caption: '표 5. 우리 뷰어의 요구 목록 v0. "반드시"는 책임자가 말한 넷(평단입 전환, 클리핑, 단면 투시, 다이어그램 같은 화면)과 환원 원칙에서 나왔다. 시험 뷰어 칸은 v0 에서 된 것.',
  head: ['번호', '등급', '요구', '책임자의 말 / 원칙', '시험 뷰어 v0'],
  rows: [
    ['R1', '반드시', '평면·단면·입면·단면 투시·축측을 버튼 하나로 바꾸고, 카메라가 이어서 움직인다', '평단입 전환', '됨'],
    ['R2', '반드시', '자르는 면 하나를 막대와 끌기로 옮기고, 위치도에 지금 자르는 선(과 눈)을 보인다', '클리핑', '됨(축 방향 면만)'],
    ['R3', '반드시', '자른 면은 포셰로 채우고 굵은 절단선, 너머는 가는 선, 가려진 것은 그리지 않는다(D-002)', '다이어그램 같은 화면', '됨(같은 재료 합치기 없음)'],
    ['R4', '반드시', '단면 투시: 눈의 좌우·높이를 끌어 옮기고, 평행 ⇄ 투시가 이어진다', '단면 투시', '됨'],
    ['R5', '반드시', '뷰 값을 정의서 칸 이름으로 보이고 DSL view 블록으로 저장할 수 있다', '환원 원칙(기하 ↔ DSL)', '값 표시만, 저장 없음'],
    ['R6', '반드시', '휴대폰 세로에서 44 px 버튼, 한 손 조작', '회의는 휴대폰으로 봄', '배치만(실기기 시험 없음)'],
    ['R7', '있으면 좋음', '칸마다 다른 절단 높이(계단식 평면)', '#128 코멘트', '없음(그림 6 은 도판만)'],
    ['R8', '있으면 좋음', '단면 상자, 축이 아닌 방향의 면, 면 돌리기', '도구 비교', '없음'],
    ['R9', '있으면 좋음', '재료별 해치, 같은 재료 포셰 합치기(ADR-0017), 깊이에 따른 너머 선(V2), 실 이름', '표현 규칙표', '없음'],
    ['R10', '나중', '꺾인 단면, 여러 면 교집합, SVG·PDF 내보내기(같은 함수로), 큰 IFC', '-', '없음'],
  ],
};

// ---------- 본문 ----------
const data = {
  id: 'R-2026-12-25-viewer-switch-clipping',
  title: '평·단·입 전환이 쉬운 3D 뷰어 조사 v0: 뷰 전환, 클리핑 플레인, 단면 투시',
  date: '2026-12-25',
  dept: 'research',
  issue: 128,
  summary: [
    '도구 아홉(라이노·스케치업·레빗·아키캐드·온셰이프·Bonsai·스펙클·xeokit·That Open)의 전환·자르기·채움·투영을 비교했다. 평·단·입은 "따로 있는 뷰"가 아니라 자르는 면 하나 + 카메라 하나의 값으로 모두 적힌다.',
    '추천: 한 창에서 버튼으로 자르는 면과 카메라를 함께 바꾸고(카메라는 이어서 움직임), 위치도에 지금 자르는 선을 보인다. 기본 화면은 단면 축측(결정 요청 D-128-1).',
    '자른 면 채우기는 부재별 교차 다각형(CPU)을 추천한다. 도판 SVG 와 같은 함수라 기하 ↔ 도면이 같고, 스텐실처럼 열린·겹친 부재에서 깨지지 않는다.',
    '뷰 정의서에는 투영·눈·화각(또는 그림판 거리)·방위·고도 칸과 칸마다 다른 절단 높이가 모자란다. 반 층 어긋난 집은 수평면 하나로 평면이 안 된다(그림 6).',
    `시험 뷰어 viewer.html(같은 집, 평·단·입·단면 투시·축측, 끄는 면, 채운 자른 면)을 만들었다. 실기기 휴대폰 시험은 못 했다. 주장 ${claims.length}개: ${tally}.`,
  ],
  abstract: '이 보고서는 "평면·단면·입면으로 쉽게 바뀌고, 클리핑 플레인으로 단면 투시까지 보이는, 처음부터 도면 같은 3D 뷰어"를 만들기 전에 다른 도구의 조작과 구현 방법을 조사했다. 아홉 도구의 공식 문서를 열어 보니 평·단·입을 오가는 방식은 뷰마다 창을 두는 것(레빗), 한 창의 카메라 버튼(스케치업), 자르는 면과 카메라를 함께 저장하는 것(온셰이프·아키캐드)으로 나뉘었다. 우리 말로 바꾸면 모든 장면은 "자르는 면 하나(자리·남기는 쪽) + 카메라 하나(투영·눈·방향·화각)"의 값이고, 평면은 수평면 + 위에서 본 평행 카메라, 단면 투시는 같은 수직면 + 면 앞의 눈 하나다. 10 × 6 m 반 층 어긋난 집을 시험 장면으로 같은 함수가 도판(SVG)과 시험 뷰어를 함께 그리게 했다. 결론은 셋이다. 한 창에서 버튼으로 면과 카메라를 함께 바꾸고 위치도를 보이는 방식을 추천한다. 자른 면은 부재마다 교차 다각형을 구해 채운다. 뷰 정의서에는 카메라 칸과 칸마다 다른 절단 높이가 모자란다.',
  questions: [
    '평면 ↔ 단면 ↔ 입면 ↔ 3D 를 오가는 방식은 다른 도구에서 무엇이 있나. 누르는 횟수, 카메라가 이어서 움직이는지, 자른 자리를 어떻게 정하는지, 길을 잃지 않게 무엇을 보여 주는지.',
    '클리핑 플레인: 자르는 면을 놓고·끌고·돌리는 조작, 여러 면과 상자로 자르기, 자른 면을 채우는 방법, 겹친 부재에서 깨지는 경우.',
    '단면 투시, 평면 투시, 단면 액소노메트릭은 무엇이 다르고 카메라 값으로 어떻게 적나. 평행 투영과 투시를 부드럽게 바꾸는 방법.',
    '이 장면들을 우리 뷰 정의서의 칸(절단·방향·깊이)으로 모두 적을 수 있나. 모자라는 칸은 무엇인가.',
    '웹(three.js)에서 도면 같은 선을 그리는 방법: 숨은선 지우기, 외곽선과 절단선의 굵기, 잘린 면 채우기. 휴대폰에서 도는지와 대가.',
  ],
  method: `도구마다 공식 도움말·개발 문서를 WebSearch 로 찾고 WebFetch 로 열어 절 이름을 위치로 적었다(라이노 S1~S3, 스케치업 S4·S5, 레빗 S6~S8, 아키캐드 S9, 온셰이프 S10·S11, Bonsai S12·S13, 스펙클 S14·S15, xeokit S16, That Open S17). three.js 는 0.158.0 배포본을 npm pack 으로 받아 소스 행을 직접 확인했다(S19). 다른 도구의 화면은 옮기지 않고, 모든 그림은 10 × 6 m 집(이슈 #128 코멘트의 브랜치 claude/house-10x6, 기록 49줄)의 마지막 상태에서 계산해 다시 그렸다. house.mjs 는 그대로 옮겨 왔고, 흙 채움을 보이려고 깊이 1.8 m 의 땅 덩어리만 그리기용으로 더했다(scene.mjs). 자르기는 cut.mjs 의 cutPart(부재 윤곽 × 높이를 축 방향 면으로 자름) 하나를 도판(figs.mjs)과 시험 뷰어(viewer.html, gen 이 소스를 그대로 넣음)가 함께 쓴다. 너머 면은 먼 것부터 칠하는 화가 알고리즘으로 가리고(보고서 빌더의 "너머" 선은 채움이 없어 가림을 못 해 role mass 로 칠했다), 자른 면은 늘 맨 앞이라 마지막에 그렸다. 검사 K1~K8 은 results.json. 시험 뷰어는 Playwright 헤드리스 크로미엄(SwiftShader WebGL)에서 three.min.js 를 npm 판으로 바꿔 넣어(CORS 머리 포함, SRI 일치 확인) 데스크톱 1280 × 800 과 휴대폰 에뮬레이션 390 × 844 로 다섯 뷰, 끌기, 채움 끄기를 찍어 보았다. 짝 카드 #130(시각 표현의 역사·사례)과 겹치지 않게 조작·투영·구현만 다뤘다.`,
  sources,
  claims,
  figures: [F1(), F2(), F3(), F4(), F5(), F6()],
  sections: [
    {
      title: '다른 도구는 평·단·입을 어떻게 오가나',
      body: [
        '도구들은 평·단·입을 오가는 방식이 네 가지로 갈렸다(표 2). 레빗은 평면·단면·입면이 따로 저장된 뷰라 창을 바꿔 가며 보고, 3D 는 뷰큐브의 **Orient to View**, 곧 3D 카메라를 이미 있는 평면·단면 뷰에 맞추는 명령으로 따라간다 [C13]. 스케치업은 한 창에서 표준 뷰 메뉴로 카메라를 바꾸고, 단면 면에 카메라를 맞추는 Align View 를 따로 둔다 [C8, C11]. 아키캐드와 온셰이프는 3D 창 안에서 자르는 면을 끌고, 온셰이프는 그 상태를 이름 붙은 뷰로 저장한다 [C15, C16]. 라이노는 뷰포트 여럿을 나란히 띄우고 클리핑 면을 뷰포트마다 켠다 [C2].',
        { table: T2 },
        '자른 자리를 정하는 조작은 "면을 눌러 놓고 끌기"로 모인다. 스케치업은 모델의 면을 눌러 그 면과 같은 방향의 단면 면을 놓고 [C7], 아키캐드는 창 네 변의 탭을 끌어 직교 면을 만들며 [C15], 온셰이프는 조종기의 화살표로 깊이를, 각도 표시로 회전을 끌고 숫자로도 넣는다 [C16]. 길을 잃지 않게 하는 장치는 드물었다. xeokit 이 별도 개요 캔버스에 면들을 보이고 [C22], 레빗이 단면 상자를 평면·입면에서도 조절하게 한 것이 [C12] 이번에 확인한 전부다.',
        { table: T1 },
        '우리 말로 바꾸면 네 장면은 따로 있는 뷰가 아니라 **자르는 면**(자리와 남기는 쪽)과 **카메라**(투영·눈·방향·화각)의 값만 다른 한 모델이다. 그림 1 은 같은 집을 평면 → 단면 → 단면 투시 → 입면으로 넘긴 것이다(그림 1). 평면과 단면 사이에서는 자르는 면이 눕고 서며, 단면과 단면 투시 사이에서는 면은 그대로이고 카메라만 바뀐다. 그래서 우리 분류에서는 유형 (다) "한 창, 자르는 면 + 카메라 묶음"이 책임자의 말("모델 하나를 자르는 면과 보는 방향만 바꿔 오가는 뷰어")에 가장 가깝다.',
        { figure: 'F1' },
        '휴대폰 조작은 이번에 연 문서 대부분에 없었다. 온셰이프 도움말이 iOS·Android 표시를 달았을 뿐 차이를 설명하지 않았고 [C16], 데스크톱 도구의 클리핑 조작은 휴대폰에서 거의 못 한다고 짐작한다 [C37]. 우리 보고서 뷰어는 한 손가락 돌리기와 두 손가락 확대가 있지만 자르기는 층 번호 막대뿐이다 [C32].',
      ],
    },
    {
      title: '자르는 면: 놓고, 끌고, 채우기',
      body: [
        '자르는 면의 조작은 놓기, 끌기, 고르기, 깊이의 넷이다. 라이노는 두 점으로 면을 놓고 이동점·크기점을 끌며 [C1], 자를 부재를 "모두 / 고른 것만 / 고른 것 빼고"로 고르고 [C4], 깊이를 주면 얇은 조각만 남아 끄는 대로 따라온다 [C3]. 라이노 문서는 깊이 무한의 수직 면을 끌어 모델 전체를 실시간으로 자르는 것을 모델 이해에 매우 효과적인 방법이라고 쓴다 [C6]. 여러 면은 온셰이프가 셋까지 [C17], 상자는 레빗과 스펙클이 단면 상자로 쓴다 [C12, C20].',
        '**자른 면 채우기**, 곧 잘린 부재의 속을 포셰로 칠하는 일은 두 방법으로 갈린다(그림 4). 하나는 GPU 의 **스텐실**: 잘린 메시의 뒷면에서 +1, 앞면에서 -1 을 세고 자르는 면 위 판을 0 이 아닌 화소에만 칠한다 [C24]. 다른 하나는 부재마다 면과의 교차 다각형을 계산해 칠하는 방법이다. That Open 의 ClipStyler 는 분류 묶음마다 선과 채움을 따로 만들고 [C23], Bonsai 는 IFC 형상을 잘라 벡터 절단을 만든다 [C18]. 라이노 단면 스타일은 해치 종류·회전·축척·색을 부재·레이어·면에 붙인다 [C5].',
        { figure: 'F4' },
        '채움이 깨지는 자리는 닫히지 않은 부재다. 스케치업은 자른 조각이 닫힌 고리를 이룰 때만 채우고, 열린 꼭짓점을 빨간 원으로 보여 준다 [C9, C10]. 스텐실도 같은 이유로 열린 메시에서 비거나 새고, 맞닿은 두 부재의 같은 면은 깜빡일 수 있다 [C38]. 온셰이프는 겹친 자리를 간섭으로 보고 빨갛게 칠한다 [C17]. 우리 부재는 윤곽 × 높이로 늘 닫혀 있어 이 문제가 적지만, 같은 재료의 맞닿은 부재가 경계선을 남기는 문제는 남는다(표현 규칙표 V3).',
        '이 집에서 #128 코멘트가 지적한 넷 가운데 셋은 자르는 면 하나로 풀린다 [C31]. 남쪽 벽 묶음을 끄는 대신 면을 끌면 되고, 자른 면이 채워지며, 면이 도로 앞쪽을 잘라 내 반지하가 보인다(그림 1 (b)(c)). 남은 하나, 칸마다 다른 높이로 자르기는 4 절에서 다룬다.',
      ],
    },
    {
      title: '단면 투시, 평면 투시, 단면 액소노메트릭과 카메라 값',
      body: [
        '세 장면은 자르는 면은 같고 카메라만 다르다(그림 2). **단면 투시**는 자르는 수직면을 그림판으로 두고 눈을 그 앞에 놓은 1점 투시다. 수평선은 눈높이에서 소실점을 지나고, 시점이 높을수록 윗면이 더 보인다 [C27]. 그림판이 자르는 면이라 자른 면은 단면 도면과 똑같은 크기로 남고 그 뒤만 소실점으로 모인다(검사 K4). **평면 투시**는 같은 일을 수평면 위에서 한 것이고, **단면 액소노메트릭**은 소실점 없이 평행으로 내려본 것이다. 축측은 길이를 잴 수 있지만 자른 면을 비틀고, 경사 투상은 자른 면을 실제 꼴로 남긴다 [C41].',
        { figure: 'F2' },
        '카메라 값으로 적으면 평행 뷰는 "보는 방향 + 틀", 투시 뷰는 "눈 + 보는 방향 + 화각(또는 그림판까지 거리)"이다(그림 3, 표 3). 스케치업과 레빗도 같은 칸을 쓴다: 스케치업은 평행·투시·2점 투시와 화각을 [C11], 레빗은 평면 위에서 눈과 목표점을 찍고 Perspective 를 끄면 평행이 된다 [C14]. 단면 투시에서 시선을 면의 법선으로 두고 눈의 좌우·높이를 그림판의 틀과 따로 옮기면(렌즈 시프트), 소실점이 하나로 남은 채 틀을 맞출 수 있다. 시험 뷰어의 단면 투시는 이렇게 만들었다.',
        { figure: 'F3' },
        '평행과 투시를 부드럽게 바꾸는 방법으로는 카메라 둘을 바꿔 끼우는 대신 카메라 하나의 그림판 거리를 바꾸는 **돌리 줌**을 골랐다. 우리 말로 바꾸면, 자르는 면의 틀 크기를 지킨 채 눈만 뒤로 물리면 투시가 평행에 다가간다. 시험 뷰어는 거리 1500 m 를 평행으로 썼고, 이때 세로 화각은 0.44°, 깊이 10 m 의 축척 차이는 0.67 % 다 [C35]. 버튼을 누르면 이 값들이 0.55 초 동안 이어서 바뀐다.',
        { table: T3 },
      ],
    },
    {
      title: '뷰 정의서의 칸으로 적기',
      body: [
        '평면·단면·입면은 지금 뷰 정의서의 칸으로 모두 적힌다. 평면은 레벨 + 절단 높이(1.20 m) + 위·아래·깊이, 단면·입면은 선 두 점 + 보는 쪽 + 깊이다 [C28]. 표 3 의 위 세 줄이 그 대응이다. 클리핑 플레인은 이 "절단"과 같은 것이다. 우리 분류에서는 평면 뷰의 cut_offset 이 수평 클리핑 면의 자리, 단면 뷰의 line·look 이 수직 클리핑 면의 자리와 남기는 쪽이다.',
        '단면 투시, 평면 투시, 단면 축측은 적히지 않는다. 정의서가 3D 투시·축측을 범위 밖에 두었기 때문이다 [C28]. 모자라는 칸은 넷이다. (1) **projection**: 평행 / 투시. (2) **eye**: 투시의 눈(그림판에서 앞으로 d, 좌우, 높이). (3) **fov 또는 d**: 화각이나 그림판까지 거리. 둘 중 하나만 있으면 된다. (4) **azimuth, altitude**: 축측의 방위와 고도. 단면 상자를 받으려면 (5) **box**(면 여섯)가 더 필요하다. 모두 뷰 블록의 칸이고 모델은 바꾸지 않는다.',
        '반 층 어긋난 집은 평면부터 정의서 칸이 모자란다. 거실 바닥 + 1.20 = 3.90 m 의 수평면은 동쪽 옷방 바닥판(3.85~4.05)을 지나 동쪽 칸 전체를 포셰로 만든다 [C34]. 동쪽을 주방 바닥 + 1.20 = 2.55 m 로 따로 잘라야 평면으로 읽힌다(그림 6). 이 집 기록은 서쪽 0 · 2.7 · 5.4, 동쪽 -1.35 · 1.35 · 4.05 로 반 층 어긋나 있고 [C30], 정의서의 열린 질문에도 실 단위 절단 높이 덮어쓰기가 남아 있다 [C29]. 우리 말로 바꾸면 평면 뷰에 "레벨 범위마다 절단 높이"를 적는 칸, 곧 **계단식 절단**이 필요하다.',
        { figure: 'F6' },
      ],
    },
    {
      title: '웹에서 도면 같은 선과 채움',
      body: [
        '웹 뷰어는 자르기·채우기·선을 각각 고른다(표 4). 자르기는 three.js 재질의 클리핑 면이 가장 싸고, 0.158.0 에서는 재질별 클리핑을 켜야 쓴다 [C25]. 지금 보고서 뷰어는 클리핑 면이 없어 층 번호로 위층을 끄기만 한다 [C32].',
        { table: T4 },
        '채우기는 부재별 교차 다각형(표 4 의 채우기 B)을 추천한다. 첫째, 도판 SVG 와 뷰어가 같은 함수를 쓰니 기하 ↔ 도면이 같다. 단면 y 2.60 에서 자른 다각형은 계산과 뷰어 모두 50 개였다 [C33]. 둘째, 재료마다 다른 칠과 굵은 절단선을 같은 다각형에서 바로 만든다. 셋째, 스텐실처럼 열린·겹친 부재에서 깨지지 않는다 [C24, C38]. 대가는 면을 옮길 때마다 다시 계산하는 것인데, 이 집(부재 203 개)에서는 끄는 동안에도 문제없었고 큰 IFC 에서는 공간 색인이 필요하다고 짐작한다 [C39].',
        '선은 너머 선과 절단선을 나눠 그린다. 너머 선은 꺾인 모서리만 1 px 로 그리고 깊이 버퍼가 숨은선을 지운다. 그래서 가려진 것은 그려지지 않는다(D-002). WebGL 선은 굵기를 바꾸기 어려워 굵은 선에는 LineMaterial 같은 별도 재질이 필요하다 [C26]. 시험 뷰어는 절단선만 채움과 같은 다각형에서 띠로 만들어 굵게 했다. 후처리 윤곽선은 휴대폰에서 비싸다고 짐작해 뺐다 [C40].',
      ],
    },
    {
      title: '요구 목록 v0 와 시험 뷰어',
      body: [
        '요구 목록 v0 의 "반드시" 여섯은 책임자가 말한 넷(평단입 전환, 클리핑, 단면 투시, 다이어그램 같은 화면)과 환원 원칙, 휴대폰 회의에서 나왔다(표 5). 화면 배치는 휴대폰 세로와 데스크톱 두 가지로 그렸다(그림 5). 휴대폰은 버튼과 막대를 엄지가 닿는 아래에 모으고, 데스크톱은 오른쪽 띠에 카메라 값을 그대로 보인다.',
        { table: T5 },
        { figure: 'F5' },
        { note: '시험 뷰어: 이 보고서 폴더의 viewer.html (한 파일, three.js 0.158.0 만 CDN 에서 받음). 보고서와 함께 아티팩트로 연다. 보고서 빌더에 상대 링크 표기가 없어 이 페이지에서 바로 누를 수는 없다(부록 B 한계). 열면 단면 축측으로 시작하고, 평면 · 단면 · 입면 · 단면 투시 · 축측 버튼, 자르는 자리 막대, 바닥 + 1.20 칩(평면), 자른 면 채움 · 가구 · 투시 ⇄ 평행 단추가 있다. 평면·단면에서는 그림을 위아래로 끌면 면이 움직이고, 단면 투시는 끌면 눈이, 축측은 끌면 방향이 바뀐다.' },
        '시험 뷰어는 같은 집에서 다섯 뷰를 오가고, 자르는 면을 끌고, 자른 면을 채운다 [C36]. 열면 기본 화면은 단면 축측이다. 자르는 면이 어디 있는지 3D 로 보이고, 버튼 하나로 단면이나 단면 투시로 카메라가 이어서 간다. 이것이 결정 요청 D-128-1 의 추천안이다(decisions.md). 안 되는 것은 넷이다. 칸마다 다른 절단 높이(그림 6), 축이 아닌 방향의 면과 회전, 단면 상자, 같은 재료 포셰 합치기. 휴대폰은 에뮬레이션으로만 열었다 [C36].',
      ],
    },
  ],
  conclusion: [
    '1. 평·단·입·단면 투시는 자르는 면 하나와 카메라 하나의 값이다. 그래서 우리에게는 뷰마다 창을 두지 않고, 한 창에서 버튼이 면과 카메라를 함께 바꾸며 카메라가 이어서 움직이는 뷰어가 맞다. 길을 잃지 않게 위치도에 지금 자르는 선과 눈을 보인다. 기본 화면은 단면 축측을 추천한다(결정 요청 D-128-1).',
    '2. 자른 면은 부재마다 교차 다각형을 구해 채운다. 그래서 우리에게는 보고서 도판(SVG)과 뷰어가 같은 cutPart 함수를 쓰게 되어, 원본(DSL) → 부재 → 도면과 뷰어가 한 줄로 이어진다. 스텐실은 열린·겹친 부재에서 깨지고 재료별 칠이 어렵다.',
    '3. 뷰 정의서에는 카메라 칸(투영, 눈, 화각 또는 그림판 거리, 방위·고도)과 칸마다 다른 절단 높이가 모자란다. 그래서 우리에게는 EL-X-view v0.3 에서 뷰 블록에 이 칸들을 더할지 정해야 한다(결정 요청 D-128-2·3). 반 층 어긋난 집은 지금 칸으로 평면이 안 된다.',
    '남은 일: 뷰어 v1(보고서 뷰어 viewer3d.mjs 에 자르는 면·채움·평행 투영을 넣기)과 계단식 평면·카메라 칸을 정의서에 적는 일을 다음 카드 후보로 둔다(decisions.md).',
  ],
  limitations: [
    '접속 불가: 아키캐드 도움말 "3D Cutting Planes"(help.graphisoft.com, robots 차단)와 블렌더 매뉴얼 "Cameras"(docs.blender.org, robots 차단)는 열지 못했다. three.js 예제 webgl_clipping_stencil 의 GitHub 소스는 접속 허가 요청이 응답되지 않아 열지 못했고, 스텐실 방법은 포럼 글(2차자료)과 0.158.0 소스로만 확인했다. 우회하지 않았다.',
    '레빗 단면 상자의 절단 패턴, 라이노·아키캐드·온셰이프의 휴대폰 조작은 연 문서에 없어 "확인 못 함" 또는 추정으로 두었다.',
    '문서는 WebFetch 도구가 요약 모델로 읽어 돌려준 것이다. 인용문은 도구가 원문 문장이라 표시한 것만 옮겼다. 회의에서 C2, C5, C9, C15 를 한 번 대조하길 권한다.',
    '시험 뷰어는 헤드리스 크로미엄의 소프트웨어 WebGL 과 휴대폰 에뮬레이션(390 × 844)에서만 열었다. 실제 휴대폰의 터치·성능·발열은 시험하지 못했다.',
    '보고서 빌더는 문단에 상대 링크를 넣을 수 없고 사이트 빌드(npm run build)는 index.html 만 복사한다. 그래서 이 페이지에서 viewer.html 로 바로 가는 링크를 달지 못했다. scripts/ 는 이 카드의 범위 밖이라 고치지 않았다.',
    '도판의 너머 면은 화가 알고리즘으로 가렸다. 상자끼리 순서가 꼬이면 드물게 틀릴 수 있다. 같은 재료 포셰 합치기(ADR-0017)는 도판과 뷰어 모두 하지 않아 부재 경계가 선으로 남는다.',
    '땅 덩어리(깊이 1.8 m)는 기록 밖에서 그리기용으로 더한 것이다. 시험 장면의 치수는 house.mjs 의 시험값이다.',
  ],
  next: [
    '뷰 블록의 카메라 칸(projection, eye, fov 또는 d, azimuth, altitude, box)을 DSL 에 어떤 이름과 기본값으로 적을까.',
    '계단식 평면: 레벨 범위마다 절단 높이를 적으면 칸 경계에 걸친 벽(축 2·3)은 어느 높이로 자르나.',
    '휴대폰 실기기에서 부재 수천 개일 때 부재별 교차 계산과 다시 그리기가 끄는 속도를 따라가나.',
  ],
};

writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`data.json: 주장 ${claims.length} (${tally}), 도판 ${data.figures.length}, 검사 ${checks.filter((c) => c.ok).length}/${checks.length}`);
