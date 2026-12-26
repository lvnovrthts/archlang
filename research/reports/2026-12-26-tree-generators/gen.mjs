#!/usr/bin/env node
// #133 나무 만드는 방식 v0: data.json, results.json, play.html 생성.
// 사용법: node research/reports/2026-12-26-tree-generators/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-26-tree-generators
// 브라우저 비용(results.json 의 browser)은 play.html 의 bench() 를 헤드리스 Chromium 에서 돌린 값을 손으로 옮긴다(BROWSER 아래).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpus } from 'node:os';
import { METHODS, makeTree, triangles, growTree, PLATE, PICKS, plateFigure, pickFigure, mapFigure, costFigure } from './figs.mjs';
import { playHtml } from './play.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const MATURE = { H: 12, W: 10, B: 2.8 }, PLANT = { H: 3.5, W: 1.5, B: 1.6 };

// ---------- 검사와 비용 ----------
const checks = [];
const check = (id, name, ok, got) => { checks.push({ id, name, ok, got }); if (!ok) { console.error(`실패 ${id}: ${name} → ${JSON.stringify(got)}`); process.exitCode = 1; } };
const extent = (t) => { let top = 0, r = 0; for (const s of t.seg) for (const p of [s[0], s[1]]) { top = Math.max(top, p[2]); r = Math.max(r, Math.hypot(p[0], p[1])); } for (const p of t.leaf) { top = Math.max(top, p[2]); r = Math.max(r, Math.hypot(p[0], p[1])); } for (const b of t.blob) { top = Math.max(top, b[2] + b[3]); r = Math.max(r, Math.hypot(b[0], b[1]) + b[3]); } return { H: +top.toFixed(2), W: +(2 * r).toFixed(2) }; };
const fitErr = {};
for (const m of METHODS) for (const [k, sz] of [['plate', PLATE], ['plant', PLANT], ['mature', MATURE]]) {
  const e = extent(makeTree(m.id, sz, 5, growTree)); fitErr[`${m.id}-${k}`] = e;
}
check('K1', '여섯 방식 모두 넣은 수고·수관폭에 맞는다(오차 3% 이하, 심을 때·자란 뒤·도판 크기)', Object.entries(fitErr).every(([k, e]) => { const sz = k.endsWith('plate') ? PLATE : k.endsWith('plant') ? PLANT : MATURE; return Math.abs(e.H - sz.H) / sz.H <= 0.03 && Math.abs(e.W - sz.W) / sz.W <= 0.03; }), fitErr);
const same = JSON.stringify(makeTree('C', PLATE, 9, growTree).seg.slice(0, 5)) === JSON.stringify(makeTree('C', PLATE, 9, growTree).seg.slice(0, 5));
check('K2', '씨앗이 같으면 같은 나무다(C, 씨앗 9 를 두 번)', same, same);

const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
const cost = METHODS.map((m) => {
  for (let i = 0; i < 3; i++) makeTree(m.id, MATURE, 50 + i, growTree); // 데우기
  const ms = [], tri = [], triW = [], triM = []; let fifty = 0;
  for (let i = 0; i < 11; i++) { const a = performance.now(); const t = makeTree(m.id, MATURE, 100 + i, growTree); ms.push(performance.now() - a); tri.push(triangles(t)); triW.push(triangles(t, { leafCards: false })); triM.push(triangles(t, { leafCards: false, blobs: true, minR: MATURE.H / 60 * 0.15 })); }
  const a = performance.now(); for (let i = 0; i < 50; i++) makeTree(m.id, MATURE, 200 + i, growTree); fifty = performance.now() - a;
  const b = performance.now(); for (let i = 0; i < 8; i++) makeTree(m.id, MATURE, 300 + i, growTree); const eight = performance.now() - b;
  return { id: m.id, short: m.short, ms: +med(ms).toFixed(1), triFull: med(tri), triWinter: med(triW), triMass: med(triM), fiftyMs: Math.round(fifty), eightMs: Math.round(eight), fiftyTri: med(tri) * 50 };
});
// 브라우저(헤드리스 Chromium 159, 같은 클라우드 기기)에서 play.html 의 bench() 를 돌린 값. 자란 뒤 크기 한 그루 아홉 번의 가운데 값과 쉰 그루.
const BROWSER = { device: 'HeadlessChrome 159.0 (Playwright), 같은 클라우드 컨테이너', rows: [{ id: 'A', med: 9.2, fifty: 576 }, { id: 'B', med: 1.9, fifty: 80 }, { id: 'C', med: 3.2, fifty: 136 }, { id: 'D', med: 2.9, fifty: 104 }, { id: 'E', med: 16.3, fifty: 774 }, { id: 'F', med: 0.1, fifty: 6 }] };
const device = `${cpus()[0]?.model || '?'} · ${cpus().length}코어 · Node ${process.version} (클라우드 컨테이너, 휴대폰 아님)`;
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ device, size: { mature: MATURE, plant: PLANT, plate: PLATE }, checks, cost, browser: BROWSER }, null, 1) + '\n');
writeFileSync(join(DIR, 'play.html'), playHtml(DIR, PICKS));

const C = Object.fromEntries(cost.map((r) => [r.id, r]));
const fastest = cost.slice().sort((a, b) => a.ms - b.ms), slowest = fastest[fastest.length - 1];

// ---------- 출처 ----------
const GH = (r) => `https://github.com/${r}`;
const sources = [
  { id: 'S1', title: 'dgreenheck/ez-tree — README, LICENSE, src/lib/options.js (main, 2026-12-26 받음)', url: GH('dgreenheck/ez-tree'), kind: '원전' },
  { id: 'S2', title: 'SkyeShark/SeedThree — README, LICENSE, src/species/white-oak.js', url: GH('SkyeShark/SeedThree'), kind: '원전' },
  { id: 'S3', title: 'Elykdez/Evergrove — README, LICENSE, docs/help.en.md', url: GH('Elykdez/Evergrove'), kind: '원전' },
  { id: 'S4', title: 'supereggbert/proctree.js — README, proctree.js 머리말', url: GH('supereggbert/proctree.js'), kind: '원전' },
  { id: 'S5', title: 'npm 등록부, 패키지 proctree 0.1.1 (npm view)', url: 'https://www.npmjs.com/package/proctree', kind: '원전' },
  { id: 'S6', title: 'koerye/foliage-mass-prototype — README, LICENSE', url: GH('koerye/foliage-mass-prototype'), kind: '원전' },
  { id: 'S7', title: 'nylki/lindenmayer — README, LICENSE', url: GH('nylki/lindenmayer'), kind: '원전' },
  { id: 'S8', title: 'jasonwebb/2d-space-colonization-experiments — README, LICENSE', url: GH('jasonwebb/2d-space-colonization-experiments'), kind: '원전' },
  { id: 'S9', title: 'friggog/tree-gen — README, LICENSE', url: GH('friggog/tree-gen'), kind: '원전' },
  { id: 'S10', title: '회의 스케치 research/cases/viewer-sketch (tree.js, README, index.html), 12-25 회의', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/cases/viewer-sketch', kind: '원전' },
  { id: 'S11', title: '#123 식재·조경 보고서 R-2026-12-25-planting-landscape', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-planting-landscape', kind: '해설' },
  { id: 'S12', title: '#131 도면 표현 위계 v0 (브랜치 claude/research-131-drawing-hierarchy-2d, presets.mjs·decisions.md)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-131-drawing-hierarchy-2d/research/reports/2026-12-26-drawing-hierarchy-2d', kind: '해설' },
  { id: 'S13', title: 'Weber, J. & Penn, J. (1995) Creation and Rendering of Realistic Trees, SIGGRAPH 95 (SeedThree README 가 거는 PDF, 열지 않음)', url: 'https://courses.cs.duke.edu/fall02/cps124/resources/p119-weber.pdf', kind: '논문' },
  { id: 'S14', title: 'Runions, A., Lane, B. & Prusinkiewicz, P. (2007) Modeling Trees with a Space Colonization Algorithm (Evergrove·jasonwebb README 가 인용, 열지 않음)', url: 'http://algorithmicbotany.org/papers/colonization.egwnp2007.html', kind: '논문' },
  { id: 'S15', title: '이 보고서의 시험: trees.mjs·draw.mjs·gen.mjs, 결과 results.json', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-133-tree-generators/research/reports/2026-12-26-tree-generators', kind: '원전' },
];

const V = '연구부 에이전트(#133)';
const cl = (id, claim, source, locator, grade, quote = '') => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : V });
const claims = [
  cl('C1', 'ez-tree 는 MIT 라이선스다(Daniel Greenheck, 2024).', 'S1', 'LICENSE 1~3행', '원문확인', 'MIT License'),
  cl('C2', 'ez-tree 는 재귀 가지 방식이다: 단(levels)마다 자식 가지 수(children), 갈라지는 각(angle), 길이(length), 부모 가지에서 자식이 나기 시작하는 자리(start)를 넣는다.', 'S1', 'src/lib/options.js, this.branch (levels·angle·children·length·start)', '원문확인', 'Number of branch recursion levels'),
  cl('C3', 'ez-tree 의 넣는 값에는 수고·수관폭이 따로 없고 단별 길이(기본 줄기 20, 1단 20, 2단 10)로 크기가 정해진다. 그래서 m 단위 크기는 만든 뒤 맞춰야 한다.', 'S1', 'src/lib/options.js, branch.length', '원문확인'),
  cl('C4', 'ez-tree 는 같은 뼈대에서 상세도(LOD)를 여러 벌 만들고, 기본값은 거리 100·250 에서 삼각형을 약 40%·20% 로 줄인다.', 'S1', 'README, Levels of Detail', '원문확인', 'roughly 40% and 20% of the full triangle count'),
  cl('C5', 'SeedThree 는 MIT 라이선스이고 WebGPU 브라우저를 요구한다(WebGL2 대체 경로 있음).', 'S2', 'LICENSE 1~3행; README, Requirements', '원문확인'),
  cl('C6', 'SeedThree 는 생성기 둘을 쓴다: 활엽·침엽수는 Weber–Penn 매개변수 모형, 사막 식물과 관목은 직접 만든 L-시스템.', 'S2', 'README, What\'s in it > Two generators', '원문확인', 'A Weber–Penn parametric model for broadleaves & conifers'),
  cl('C7', 'SeedThree 의 수종 설정은 높이를 m(4~26)로 넣고(scale), 가지가 나기 시작하는 높이를 비율(baseSize 0.22)로, 수관 꼴을 번호(shape 2 = 반구)로 넣는다.', 'S2', 'src/species/white-oak.js 16·44·48·49행', '원문확인'),
  cl('C8', 'SeedThree 의 잎은 사진이나 이미지 모델로 만든 텍스처 카드이고, 바람·과일·임포스터까지 갖춘 실시간 3D 자산을 지향한다.', 'S2', 'README, Foliage as cards; How the textures & audio are made', '원문확인'),
  cl('C9', 'Evergrove 는 MIT 라이선스이고, 사용자가 정한 수관 꼴 안에 공간 채우기 또는 거꾸로 된 지지 쓸기(support sweep)로 나무를 키운다. 씨앗과 설정이 같으면 같은 나무다.', 'S3', 'README, Features; LICENSE', '원문확인', 'by space colonisation or an inverted tree-support sweep'),
  cl('C10', 'Evergrove 의 지지 쓸기는 수관 겉면의 가지 끝에서 아래로 자라며 합쳐져 줄기가 된다. 침엽수와 관목 설정이 이 방식을 쓴다.', 'S3', 'docs/help.en.md 83~84·196~197행', '원문확인', 'grows down from tips on the crown surface and merges them into a trunk'),
  cl('C11', 'Evergrove 는 수관 크기를 m 로 직접 넣는다: 반지름(Radius), 수관 가운데 높이(Centre height).', 'S3', 'docs/help.en.md, Crown shape 표 208~209행', '원문확인'),
  cl('C12', 'Evergrove 도움말의 예시 요약은 삼각형 74,145 개, 만드는 데 322 ms 이고, 내보내기 예산은 삼각형 1천~1만 개다.', 'S3', 'docs/help.en.md 43행; README, Features', '원문확인', 'Triangles 74,145, Build 322 ms'),
  cl('C13', 'proctree.js 의 라이선스는 MIT 가 아니라 BSD 3조항 꼴이다(Paul Brunt, 2012). 저장소에 LICENSE 파일은 없고 소스 머리말에 적혀 있다.', 'S4', 'proctree.js 1~27행', '원문확인', 'Redistribution and use in source and binary forms'),
  cl('C14', 'npm 의 proctree 패키지는 나무 생성기가 아니라 프로세스 트리를 보여 주는 도구다(allenhwkim/proctree, 0.1.1, MIT). 카드의 "npm proctree(MIT)" 는 proctree.js 와 이름이 겹친 것이다.', 'S5', 'npm view proctree (name, description, repository)', '원문확인', 'Retrieve or display process tree'),
  cl('C15', 'proctree.js 는 재귀 가지 방식이고 넣는 값은 단 수(levels), 가지 수 계수(branchFactor), 뭉침(clumpMin·Max), 처짐(dropAmount), 줄기 꺾임(trunkKink) 같은 무차원 계수다.', 'S4', 'README, Usage 예시', '원문확인'),
  cl('C16', 'foliage-mass-prototype 은 비상업 소프트웨어 라이선스다(생성한 자산은 상업 사용 허용). 그래서 이 보고서는 코드를 옮기지 않고 방식만 읽었다.', 'S6', 'LICENSE 1~3행, DEFINITIONS', '원문확인', 'Non-Commercial Software License'),
  cl('C17', 'foliage-mass-prototype 의 활엽수는 다단 분기 골격 위에 구름 조각 같은 수관을 얹고 눌러 펴며(padFlatten), 수관 아래를 비워 가지를 드러낸다(canopyLift).', 'S6', 'README, 核心功能 1 (41행)', '원문확인'),
  cl('C18', 'lindenmayer 는 MIT 라이선스의 L-시스템 라이브러리이고, 린덴마이어의 고전 문법(괄호 [] 가지, 문맥 규칙 <>)을 어느 정도 해석한다.', 'S7', 'README 첫 문단; LICENSE', '원문확인', 'branches: `[]`'),
  cl('C19', 'jasonwebb/2d-space-colonization-experiments 는 CC BY-NC-SA 4.0(비상업·동일조건)이라 코드를 옮기지 않았다.', 'S8', 'LICENSE 1행', '원문확인'),
  cl('C20', '공간 채우기(열린 맥)의 한 단계: 끌개마다 가장 가까운 마디를 찾고, 끌린 마디에서 평균 방향으로 새 마디를 내고, 죽임 거리 안에 든 끌개를 지운다.', 'S8', 'README, Algorithm at a glance > Open venation', '원문확인'),
  cl('C21', 'friggog/tree-gen 은 GPL-3.0 의 Blender 플러그인이고(학부 논문), 만든 모델은 자산으로 직접 파는 것 말고는 자유롭게 쓸 수 있다.', 'S9', 'README 첫 문단과 끝 문단', '원문확인'),
  cl('C22', 'tree-gen 의 매개변수 모형은 Weber–Penn 계열이다.', 'S9', 'parametric 폴더 이름과 기억. 논문을 열지 않음', '추정'),
  cl('C23', 'Weber–Penn 모형은 원줄기 위 자리에 따라 가지 길이를 수관 꼴 함수로 정한다. SeedThree 설정은 "반구 꼴: 아래 큰 가지가 가장 길어 넓은 돔"이라고 주석을 단다.', 'S2', 'src/species/white-oak.js 49행 주석; 논문(S13)은 열지 않음', '2차자료', 'hemispherical: the low limbs longest'),
  cl('C24', '공간 채우기는 Runions·Lane·Prusinkiewicz(2007)에서 왔다고 Evergrove 와 jasonwebb 가 적는다.', 'S3', 'README, Attribution; S8 README', '2차자료'),
  cl('C25', '회의의 나무(tree.js)는 공간 채우기를 줄여 쓴 것이고, 수고·수관폭·지하고·꼴·씨앗만 넣으면 된다. 데스크톱 헤드리스 Chrome 에서 한 그루 약 1~23 ms 였다.', 'S10', 'README 셋째·넷째 줄; tree.js 1~3행', '원문확인'),
  cl('C26', '#123 은 낙엽교목을 심을 때 수고 3.5 · 수관폭 1.5, 약 20년 뒤 12 · 10 으로, 상록교목을 3.0 · 1.5 → 8 · 5 로 어림했다(어림, #123 C38).', 'S11', 'claims C38, 표 1', '추정'),
  cl('C27', '#123 은 보행 길 위 수관 하고를 2.5 이상, 열식 나무의 수관 하고를 2.8 로 그렸다. 이 보고서는 자란 뒤 지하고를 2.8(낙엽)·2.5(상록), 심을 때를 1.6·1.4 로 넣었다.', 'S11', '액션 문장(열식), 그림 4 캡션', '추정'),
  cl('C28', '#131 은 선 굵기 4:2:1, 배색 프리셋 셋(먹·파스텔 면·분홍 단면), 그림자는 왼쪽 위 45° 빛에 평면 길이 0.5 · 입면 1 을 제안했다(결정 전).', 'S12', 'presets.mjs PRESETS·WEIGHT; decisions.md (#131-나)', '원문확인'),
  cl('C29', `여섯 방식 모두 만든 뒤 맞추기(fit)로 넣은 수고·수관폭에 3% 안으로 맞았다(도판 8 × 6, 심을 때 3.5 × 1.5, 자란 뒤 12 × 10). 씨앗이 같으면 같은 나무다.`, 'S15', 'results.json checks K1·K2', '원문확인'),
  cl('C30', `자란 뒤 크기(12 × 10) 한 그루를 만드는 시간(가운데 값)은 ${cost.map((r) => `${r.id} ${r.ms} ms`).join(', ')} 였다(${device}).`, 'S15', 'results.json cost[].ms', '원문확인'),
  cl('C31', `같은 크기로 3D 를 만들면 삼각형(가지 원통 + 잎 판)은 ${cost.map((r) => `${r.id} ${r.triFull.toLocaleString()}`).join(', ')} 개이고, 쉰 그루를 서로 다른 씨앗으로 만드는 데 ${cost.map((r) => `${r.id} ${(r.fiftyMs / 1000).toFixed(1)} s`).join(', ')} 걸렸다.`, 'S15', 'results.json cost[].triFull·fiftyMs', '원문확인'),
  cl('C32', '같은 방식이라도 그리는 법을 바꾸면 인상이 크게 바뀌고, 방식의 차이는 겨울(가지만) 그림과 평면에서 가장 크게 드러난다.', 'S15', '그림 2~4 를 나란히 본 우리 판단', '추정'),
  cl('C33', '저장소 셋(ez-tree, SeedThree, Evergrove)은 모두 질감·바람·상세도 같은 실시간 3D 자산 기능에 무게를 둔다. 도면용 선 그림 출력은 셋 다 없다.', 'S1', 'S1·S2·S3 README 의 기능 목록', '2차자료'),
  cl('C34', `같은 기기의 헤드리스 Chromium 159 에서 play.html 의 bench() 로 잰 한 그루 시간(자란 뒤, 아홉 번의 가운데 값)은 ${BROWSER.rows.map((r) => `${r.id} ${r.med} ms`).join(', ')}, 쉰 그루는 ${BROWSER.rows.map((r) => `${r.id} ${r.fifty} ms`).join(', ')} 였다.`, 'S15', 'results.json browser.rows', '원문확인'),
];

// ---------- 표 ----------
const codeTable = {
  caption: '표 1. 생성 코드 아홉(저장소 여덟 + 회의의 나무). "크기"는 m 단위 수고·수관폭·지하고를 그대로 넣을 수 있는가, "평면"은 위에서 본 그림이 나무로 읽히는가(우리 시험, 그림 2~4)',
  head: ['코드', '방식', '라이선스', '넣는 값', '크기', '평면', '우리 칸'],
  rows: [
    ['회의 tree.js', '공간 채우기', '우리 것', '수고·수관폭·지하고·꼴·씨앗', '예', '가지만은 흐림', 'A(기준)'],
    ['dgreenheck/ez-tree', '재귀 가지', 'MIT', '단별 가지 수·각·길이·시작 자리', '아니오(맞춰야)', '윤곽을 그리면 예', 'B'],
    ['supereggbert/proctree.js', '재귀 가지', 'BSD 3조항(MIT 아님)', '무차원 계수 20여 개', '아니오', '윤곽을 그리면 예', 'B'],
    ['npm proctree', '— (나무 아님)', 'MIT', '—', '—', '—', '뺌'],
    ['nylki/lindenmayer', 'L-시스템', 'MIT', '문법 규칙, 반복 수', '아니오', '세 갈래 무늬가 보임', 'C'],
    ['SkyeShark/SeedThree', 'Weber–Penn + L-시스템', 'MIT', '높이 m, baseSize, 꼴 번호 등', '높이만', '예', 'D'],
    ['friggog/tree-gen', '매개변수(Weber–Penn 계열 추정)', 'GPL-3.0', '매개변수(Blender)', '높이만(추정)', '—', 'D(방식만)'],
    ['Elykdez/Evergrove', '공간 채우기 + 지지 쓸기', 'MIT', '수관 반지름·가운데 높이 m', '예', '예', 'E'],
    ['jasonwebb/2d-space-colonization', '공간 채우기(2D)', 'CC BY-NC-SA', '끌개·죽임 거리', '2D 만', '—', 'A(방식만)'],
    ['koerye/foliage-mass-prototype', '분기 골격 + 구름 수관', '비상업', '수관 눌러 펴기·아래 비우기 등', '—', '예', 'F(방식만)'],
  ],
};
const costTable = {
  caption: `표 2. 비용(자란 뒤 12 × 10 한 그루, 열한 번의 가운데 값). 잰 기기: ${device}. 삼각형은 우리 셈법(가지 원통 굵은 것 6면·가는 것 3면, 잎 판 2, 덩어리 구 80)`,
  head: ['방식', '한 그루', '삼각형(잎 판)', '겨울(가지만)', '덩어리 꼴', '쉰 그루 시간', '쉰 그루 삼각형', '여덟 벌 돌려쓰기'],
  rows: cost.map((r) => [`${r.id} ${r.short}`, `${r.ms} ms`, r.triFull.toLocaleString(), r.triWinter.toLocaleString(), r.triMass.toLocaleString(), `${(r.fiftyMs / 1000).toFixed(2)} s`, (r.fiftyTri / 1e6).toFixed(2) + ' M', `${r.eightMs} ms`]),
};
const dropTable = {
  caption: '표 4. 빼 버린 대안과 까닭(번호 여섯에 넣지 않은 것)',
  head: ['뺀 것', '까닭'],
  rows: [
    ['잎 텍스처 카드·사진 질감(SeedThree, ez-tree 기본 출력)', '게임처럼 사실적인 나무가 목표다. 도면 선과 섞이지 않고, 질감 파일이 따로 든다[C8, C33]'],
    ['임포스터·빌보드(SeedThree, ez-tree 의 먼 상세도)', '실시간 3D 의 거리 최적화다. 정사영 도면에서는 쓸 데가 없다[C4, C8]'],
    ['잎 점묘(잎 점을 하나씩 찍기)', '휴대폰 축척에서 회색 얼룩이 되고, 한 그루에 점이 수백~수천이라 도판이 무겁다(그리지 않음, 추정)'],
    ['A × 가지만(회의의 지금 그림)', '책임자가 12-25 에 "안 이뻐"라고 한 그림이다. 기준으로만 그림 2(a)에 남겼다'],
    ['F × 가지만', '잎 덩어리 방식의 가지는 덩어리를 받치는 몇 줄뿐이라 겨울 그림이 빈약하다(그림 2(f))'],
    ['C·E × 구름', 'L-시스템과 지지 쓸기는 잎이 수관 겉에만 몰려 구름이 떠 보인다(그림 4(c)(e)). C 는 번호 3 으로 하나만 남겼다'],
    ['npm proctree', '나무 생성기가 아니다[C14]'],
    ['비상업·GPL 코드(foliage-mass, jasonwebb, tree-gen)', '코드를 옮길 수 없다. 방식만 읽어 우리 코드로 다시 썼다[C16, C19, C21]'],
  ],
};
const pickTable = {
  caption: '표 3. 번호 여섯. 방식은 한 번씩, 그리는 법은 두 번씩 들어가게 골랐다(순위가 아니다)',
  head: ['번호', '방식', '그리는 법', '보이는 것'],
  rows: [
    ['1', 'A 공간 채우기(회의)', '윤곽선과 속가지', '방식은 그대로 두고 그리는 법만 바꾼 것'],
    ['2', 'B 재귀 가지', '가지만', '층층이 나는 곁가지. 겨울 나무 같은 선 그림'],
    ['3', 'C L-시스템', '구름과 옅은 면', '세 갈래 되풀이, 넓고 낮은 수관'],
    ['4', 'D 꼴 비율(Weber–Penn)', '윤곽선과 속가지', '곧은 원줄기와 둥근 수관, 평면이 가장 고르게 둥글다'],
    ['5', 'E 지지 쓸기', '가지만', '밑에서 부채처럼 퍼지는 꽃병 꼴'],
    ['6', 'F 잎 덩어리', '구름과 옅은 면', '덩어리 몇 개. 가장 싸고 가장 도식적'],
  ],
};

const codes = [
  { at: [3.0, 6.2], label: 'foliage-mass' }, { at: [7.9, 6.0], label: '회의 구름(덩어리)' },
  { at: [1.5, 2.9], label: 'ez-tree' }, { at: [2.5, 2.2], label: 'proctree.js' }, { at: [3.6, 3.0], label: 'lindenmayer' }, { at: [4.5, 2.0], label: 'SeedThree' }, { at: [1.7, 1.7], label: 'tree-gen' },
  { at: [7.2, 2.9], label: '회의 tree.js', base: true }, { at: [8.6, 2.1], label: 'jasonwebb 2D' }, { at: [9.8, 2.9], label: 'Evergrove' },
];

const F = {
  F1: mapFigure('F1', '생성 코드 아홉을 두 축에 놓은 지도. 가로는 가지를 규칙으로 내는가(왼쪽) 빈 곳을 향해 키우는가(오른쪽), 세로는 모양을 가지가 정하는가(아래) 잎 덩어리가 정하는가(위)다. 파란 점이 회의의 나무다. 점의 자리는 각 저장소 문서를 읽은 우리 분류이고 거리에 수치 뜻은 없다. "회의 구름"은 회의 스케치가 잎을 판으로 뿌린 것을 가리킨다[C2, C6, C9, C15, C17, C18].', codes),
  F2: plateFigure(1, 'F2', `대안 도판 ① 그리는 법 1 "가지만"(겨울). 칸마다 위는 입면, 아래는 평면이고 여섯 칸 모두 같은 축척, 같은 수고 8 · 수관폭 6 · 지하고 2, 같은 씨앗(3)이다. (a) 회의의 나무(기준) (b) 재귀 가지 (c) L-시스템 (d) 꼴 비율 (e) 지지 쓸기 (f) 잎 덩어리. 줄기와 굵은 가지는 굵기를 가진 두 줄로, 가는 가지는 옅은 선으로 그렸다. 방식은 각 저장소의 문서를 읽고 우리 코드로 다시 썼다(trees.mjs)[C2, C10, C15, C20, C23, C29].`),
  F3: plateFigure(2, 'F3', '대안 도판 ② 그리는 법 2 "윤곽선과 속가지". 같은 나무(그림 2 와 같은 방식·크기·씨앗)의 잎 점을 가운데에서 각도마다 가장 먼 점으로 감싼 윤곽 한 줄과, 굵은 가지만 속에 남겼다. 평면에는 줄기 자리를 작은 원으로 찍었다. 칸 (a)~(f) 는 그림 2 와 같다[C29, C32].'),
  F4: plateFigure(3, 'F4', '대안 도판 ③ 그리는 법 3 "구름과 옅은 면". 잎을 덩어리 몇 개(구)로 묶어 원으로 놓고, 다른 원 안에 든 호는 지워 바깥 선만 그었다. 면은 옅게 칠했다. 잎 덩어리 방식(f)은 덩어리를 직접 만들고, 나머지는 잎 점을 무리 지어 덩어리를 얻었다. 칸 (a)~(f) 는 그림 2 와 같다[C17, C32].'),
  F5: pickFigure('elev', 'F5', '번호 여섯을 회의 스케치의 집(10 × 6 m 대지, 반 층 어긋난 집) 옆에 심은 남쪽 입면. 나무 자리와 크기는 스케치와 같다: 남동쪽 수고 6.6 · 폭 3.1, 북쪽 둘 6.2 · 1.4 와 4.4 · 1.4. 집 뒤 나무는 가려진 부분을 그리지 않았다(필로티 밑으로 보이는 것은 북서쪽 나무). 그림자는 #131 입면 관례대로 왼쪽 위 45° 빛, 집 앞면에 진 수관 그림자만 그렸다(범례의 "매스" 회색 면이 그림자). 집은 스케치의 부재를 상자 여섯으로 줄였다[C25, C28].'),
  F6: pickFigure('plan', 'F6', '같은 여섯의 평면(지붕 위에서 본 그림). 해는 남서쪽, 그림자 길이 계수 0.5(#131 평면 관례 제안)로 땅에 진 그림자를 칠했다(범례의 "매스" 회색 면, 지붕 위 그림자는 생략). 점선은 대지 경계, 아래는 남쪽 도로다. 그림 밖으로 나가는 그림자는 잘랐다[C28].'),
  F7: pickFigure('axon', 'F7', '같은 여섯을 남서쪽 위에서 본 축측. 보이는 면은 지붕·남쪽·서쪽이고, 다른 상자에 가린 모서리와 집 뒤에 가린 나무 선은 그리지 않았다. 그림자는 그림 6 과 같은 해로 땅에만 떨어뜨렸다[C28].'),
  F8: costFigure('F8', `방식마다 자란 뒤 크기(12 × 10) 한 그루를 만드는 시간(왼쪽, 열한 번의 가운데 값)과 3D 로 만들 때의 삼각형 수(오른쪽, 가지 원통 + 잎 판). 파란 막대가 회의의 나무다. 잰 기기는 ${device}. 휴대폰에서는 재지 않았다[C30, C31].`, cost),
};
const figures = Object.values(F);

// ---------- 본문 ----------
const fmt = (r) => `${r.ms} ms`;
const data = {
  id: 'R-2026-12-26-tree-generators',
  title: '나무 만드는 방식 v0: 깃허브 생성 코드에서 고른 대안 여섯을 같은 화면에 나란히',
  date: '2026-12-26',
  dept: 'research',
  issue: 133,
  summary: [
    '나무 생성 코드 아홉(저장소 여덟 + 회의의 나무)의 방식·라이선스·넣는 값·크기 지정을 비교했다. 카드의 "npm proctree" 는 나무가 아니었고 proctree.js 는 MIT 가 아니라 BSD 였다.',
    '방식 여섯(공간 채우기·재귀·L-시스템·꼴 비율·지지 쓸기·잎 덩어리) × 그리는 법 셋(가지만·윤곽선·구름)을 같은 크기로 입면·평면에 그렸다. 여섯 모두 수고·수관폭·지하고를 넣으면 그 크기로 나온다.',
    '번호 1~6 을 회의 스케치의 집 옆에 입면·평면·축측(그림자)으로 심었다. 직접 돌려 보는 화면은 play.html(번호·씨앗·심을 때/자란 뒤·여름/겨울·배색).',
    `비용: 자란 뒤 한 그루 ${fastest[0].id} ${fmt(fastest[0])} ~ ${slowest.id} ${fmt(slowest)}, 쉰 그루 ${(Math.min(...cost.map((r) => r.fiftyMs)) / 1000).toFixed(1)}~${(Math.max(...cost.map((r) => r.fiftyMs)) / 1000).toFixed(1)} s(클라우드 기기). 고르는 것은 책임자다(번호로 묻는 결정 요청 하나).`,
    `주장 ${claims.length}개: 원문확인 ${claims.filter((c) => c.grade === '원문확인').length} / 2차자료 ${claims.filter((c) => c.grade === '2차자료').length} / 추정 ${claims.filter((c) => c.grade === '추정').length}. 도판 8.`,
  ],
  abstract: `12-25 회의에서 책임자는 스케치의 나무가 예쁘지 않다며 깃허브의 생성 코드를 보고 대안을 여럿 내라고 했다. 이 보고서는 나무 생성 저장소 여덟과 회의의 나무를 받아 문서와 라이선스, 넣는 값을 읽고, 그 방식들을 우리 코드로 다시 써서 같은 크기·같은 씨앗·같은 배색으로 나란히 그렸다. 방식은 크게 셋으로 갈렸다. 규칙으로 가지를 내는 쪽(재귀 가지, L-시스템, Weber–Penn 의 꼴 비율), 빈 곳을 향해 키우는 쪽(공간 채우기, 거꾸로 합치는 지지 쓸기), 잎 덩어리가 모양을 정하는 쪽이다. 여섯 방식에 그리는 법 셋(가지만, 윤곽선과 속가지, 구름과 옅은 면)을 곱해 보니, 예쁘고 아니고는 가지를 만드는 방식보다 그리는 법에서 먼저 갈렸고, 방식의 차이는 겨울 그림과 평면에서 드러났다(우리 판단). 여섯 방식 모두 만든 뒤 맞추기로 수고·수관폭·지하고를 정확히 넣을 수 있어서 #123 의 심을 때·자란 뒤 두 크기를 그대로 쓸 수 있다. 번호 여섯을 회의 스케치의 집 옆에 입면·평면·축측으로 심고, 직접 돌려 보는 화면(play.html)을 붙였다. 어느 것이 가장 예쁜지는 정하지 않았다. 고르는 것은 책임자다.`,
  questions: [
    '깃허브의 나무 생성 코드는 어떤 방식들로 갈리나(재귀 가지, Weber–Penn, L-시스템, 공간 채우기, 잎 덩어리 등). 예쁘게 나오는 까닭은 가지인가, 잎인가, 그리는 법인가.',
    '도면과 다이어그램에 어울리는 나무는 어떤 그림체인가(가지만, 잎 점묘, 윤곽선 덩어리, 옅은 면, 겹친 원 등). 만드는 방식과 그리는 법을 따로 고를 수 있나.',
    '비용은 얼마인가: 한 그루 만드는 시간, 삼각형 수, 쉰 그루를 심었을 때.',
  ],
  sections: [
    { title: '생성 코드는 세 갈래로 갈린다', body: [
      '나무 생성 코드는 가지를 **규칙으로 내는 쪽**, 곧 줄기에서 시작해 정해진 수와 각도로 가지를 되풀이해 내는 방식과, 가지를 **빈 곳을 향해 키우는 쪽**, 곧 수관 안에 점을 뿌려 두고 가지가 그 점을 찾아 자라는 방식으로 먼저 갈린다. 세 번째로 가지는 거들 뿐이고 **잎 덩어리**가 모양을 정하는 쪽이 있다[F1]. ez-tree 와 proctree.js 는 단마다 가지 수·각·길이를 넣는 재귀 가지이고[C2, C15], SeedThree 는 Weber–Penn 매개변수 모형과 L-시스템을 함께 쓴다[C6]. Evergrove 와 회의의 나무는 공간 채우기이고, Evergrove 는 거꾸로 수관 겉의 끝에서 내려오며 합치는 지지 쓸기도 쓴다[C9, C10, C25]. foliage-mass-prototype 은 골격 위에 구름 조각 같은 수관을 얹고 눌러 편다[C17].',
      { figure: 'F1' },
      '라이선스를 확인하니 카드의 첫 목록에 고칠 것이 둘 있었다. npm 의 proctree 는 나무가 아니라 프로세스 트리를 보여 주는 도구였고[C14], 나무 생성기 proctree.js 는 MIT 가 아니라 BSD 3조항 꼴이다[C13]. foliage-mass-prototype 은 비상업 라이선스, jasonwebb 의 공간 채우기 실험은 CC BY-NC-SA, tree-gen 은 GPL-3.0 이라 코드를 옮기지 않고 방식만 읽었다[C16, C19, C21]. MIT 인 ez-tree·SeedThree·Evergrove·lindenmayer 도 이번에는 코드를 옮기지 않았다. 여섯 방식은 모두 문서에 적힌 절차를 읽고 우리 말로 다시 쓴 짧은 함수다(trees.mjs).',
      { table: codeTable },
      '크기를 m 로 그대로 넣을 수 있는 코드는 둘뿐이었다. Evergrove 는 수관 반지름과 가운데 높이를 m 로 받고[C11], SeedThree 는 높이만 m 로 받는다[C7]. ez-tree 와 proctree.js 는 단별 길이나 무차원 계수라서 m 크기가 결과로 나올 뿐이다[C3, C15]. 우리 말로 바꾸면, 크기는 생성기에 맡기지 말고 만든 뒤에 맞추면 된다. 이번 시험은 모든 방식에서 만든 나무의 맨 위를 수고에, 가장 먼 잎을 수관폭의 반에, 첫 갈래를 지하고에 맞췄고, 세 크기(도판 8 × 6, 심을 때 3.5 × 1.5, 자란 뒤 12 × 10) 모두 3% 안으로 맞았다[C29].',
      '세 큰 저장소(ez-tree, SeedThree, Evergrove)는 질감, 바람, 상세도, 임포스터처럼 게임과 실시간 3D 를 위한 기능에 무게를 둔다[C4, C8, C33]. 도면용 선 그림을 내는 저장소는 없었다. 그래서 이 카드가 고를 것은 "어느 저장소를 들여오나"보다 "어느 방식으로 뼈대를 만들고 어떻게 선으로 그리나"다.',
    ] },
    { title: '방식 여섯 × 그리는 법 셋', body: [
      '같은 크기(수고 8 · 수관폭 6 · 지하고 2), 같은 씨앗으로 여섯 방식을 만들어 그리는 법 셋으로 그렸다. 첫째 **가지만**은 줄기와 굵은 가지를 굵기를 가진 두 줄로, 가는 가지는 옅은 선으로 긋는다[F2]. 겨울 나무이고 방식의 차이가 가장 잘 보인다. 재귀 가지(b)는 층층이 곁가지가 나고, L-시스템(c)은 세 갈래 되풀이가 무늬로 보이며, 꼴 비율(d)은 곧은 원줄기에 가지가 고르게 돌아 붙고, 지지 쓸기(e)는 밑에서 부채처럼 퍼진다. 회의의 나무(a)는 가지가 구불구불 고르게 차서 덩어리감이 약하다.',
      { figure: 'F2' },
      '둘째 **윤곽선과 속가지**는 잎 점을 바깥에서 감싼 한 줄과 굵은 가지 몇 줄만 남긴다[F3]. 건축 도면에서 흔한 나무 표현에 가깝고, 같은 회의의 나무(a)도 이렇게 그리면 훨씬 정돈돼 보인다. 셋째 **구름과 옅은 면**은 잎을 덩어리 몇 개로 묶어 겹친 원의 바깥 선만 긋고 옅게 칠한다[F4]. 수관이 하나의 면으로 읽혀 다이어그램에 어울린다. 다만 잎이 수관 겉에만 몰리는 L-시스템(c)과 지지 쓸기(e)는 구름이 떠 보였다.',
      { figure: 'F3' },
      { figure: 'F4' },
      '그림 셋을 나란히 보면, 인상은 방식보다 그리는 법에서 먼저 갈린다[C32]. 같은 방식이 그리는 법에 따라 겨울 나무, 도면 나무, 다이어그램 나무가 된다. 방식의 차이는 겨울(가지만) 그림과 평면에서 남는다. 평면은 윤곽이나 구름으로 그리면 여섯 모두 나무로 읽히지만, 가지만으로는 꼴 비율(d)과 지지 쓸기(e)의 방사형만 또렷하다. 우리 말로 바꾸면, 만드는 방식과 그리는 법은 따로 고를 수 있고, 따로 고르는 것이 맞다. 선 굵기는 #131 의 위계(나무와 가구는 가장 가는 3단)에 맞췄다[C28].',
    ] },
    { title: '번호 여섯: 회의 스케치의 집 옆에 심기', body: [
      '열여덟 조합 가운데 여섯을 골라 번호를 붙였다. 방식은 한 번씩, 그리는 법은 두 번씩 들어가게 했고 순위는 아니다[F5]. 나무 자리와 크기는 회의 스케치와 같다(남동쪽 수고 6.6 · 폭 3.1, 북쪽 둘)[C25]. 입면에서는 집 뒤 나무의 가린 부분을 그리지 않았고, 남동쪽 나무가 집 앞면에 드리운 그림자를 #131 입면 관례(왼쪽 위 45°)대로 칠했다[C28].',
      { table: pickTable },
      { figure: 'F5' },
      '평면과 축측에서는 해를 남서쪽에 두고 땅에 진 그림자만 칠했다[F6, F7]. 평면에서는 1·4(윤곽선)와 3·6(구름)이 나무 자리를 가장 분명히 보이고, 2·5(가지만)는 겨울 평면처럼 가볍다. 축측에서는 수관이 비치는 선 그림(1·2·4·5)과 면으로 가리는 그림(3·6)의 차이가 크다.',
      { figure: 'F6' },
      { figure: 'F7' },
      '직접 돌려 보는 화면은 보고서 폴더의 play.html 이다. 번호 1~6 을 누르거나 방식과 그리는 법을 따로 고르고, 씨앗을 바꾸고, 심을 때(낙엽교목 3.5 × 1.5)와 자란 뒤(12 × 10), 여름과 겨울(낙엽교목만 잎이 짐)을 바꾼다. 배색은 #131 의 프리셋 셋을 쓴다[C26~C28]. 자란 뒤 낙엽교목은 수관폭 10 이라 10 × 6 대지를 거의 덮는데, 이것도 고를 때 보아야 할 결과다.',
      { table: dropTable },
    ] },
    { title: '비용', body: [
      `자란 뒤 크기 한 그루를 만드는 데 ${fastest[0].id} ${fmt(fastest[0])}에서 ${slowest.id} ${fmt(slowest)}까지 걸렸다[C30, F8]. 공간 채우기(A)와 지지 쓸기(E)는 점과 마디의 거리를 되풀이해 재므로 느리고, 재귀·L-시스템·꼴 비율은 가지를 한 번씩만 내므로 빠르다. 잎 덩어리(F)는 가지가 수십 개라 가장 싸다. Evergrove 문서의 예시(삼각형 74,145, 322 ms)는 잎과 질감까지 만든 값이라 우리 수와 바로 견줄 수 없다[C12].`,
      { figure: 'F8' },
      { table: costTable },
      `쉰 그루를 서로 다른 씨앗으로 만들면 ${cost.map((r) => `${r.id} ${(r.fiftyMs / 1000).toFixed(1)} s`).join(', ')} 걸렸다[C31]. 같은 기기의 헤드리스 Chromium 에서 play.html 로 재면 한 그루 ${BROWSER.rows.map((r) => `${r.id} ${r.med} ms`).join(', ')} 로 Node 와 비슷했다[C34]. 도면(2D 선)으로만 그린다면 삼각형은 상관없고 시간만 문제다. 3D 로 쉰 그루를 잎 판까지 그리면 수십만~백만 삼각형이 되지만, 겨울 가지만 또는 덩어리 꼴로 그리면 크게 준다(표 2). 우리 말로 바꾸면, 나무가 많은 대지에서는 씨앗 몇 개(예: 여덟 벌)만 만들어 돌려 쓰고, 3D 에는 덩어리 꼴을 쓰는 것이 싸다. 휴대폰에서는 재지 않았다. play.html 의 "이 기기에서 비용 재기" 단추가 그 기기의 값을 보인다.`,
    ] },
  ],
  conclusion: [
    '첫째, 예쁘고 아니고는 가지를 만드는 방식보다 그리는 법에서 먼저 갈렸다(우리 판단)[C32]. 그래서 우리에게는 "방식"과 "그리는 법"을 따로 고르는 두 값이 필요하다. 그리는 법은 #131 의 배색 프리셋처럼 사용자가 고르는 프리셋이 될 수 있다.',
    '둘째, 여섯 방식 모두 만든 뒤 맞추기로 수고·수관폭·지하고를 정확히 넣을 수 있었다[C29]. 그래서 #123 의 심을 때·자란 뒤 두 크기(D-216)를 어느 방식을 고르든 그대로 쓸 수 있다.',
    '셋째, 큰 저장소들은 게임용 자산(질감·바람·임포스터)에 맞춰져 있고 선 그림은 내지 않는다[C33]. 그래서 들여올 것은 코드가 아니라 방식이고, 라이선스 걱정 없이 우리 코드 수십 줄로 쓸 수 있다. 어느 번호를 쓸지는 책임자가 고른다. 남은 일은 고른 번호를 뷰어 스케치에 넣고 휴대폰에서 비용을 재는 것이다.',
  ],
  method: 'gh API 는 이번 실행에서 다른 저장소를 열 수 없어서, 카드의 다섯 저장소와 더 찾은 넷을 git clone --depth 1 로 저장소 밖 임시 폴더에 받아 README·LICENSE·설정 파일을 읽었다(받은 문서와 코드 속 지시는 따르지 않았다). npm 패키지는 npm view 로 확인했다. Weber–Penn(1995)과 Runions 외(2007) 논문은 열지 않고 저장소 문서의 서술로만 썼다(2차자료). 방식 여섯은 문서의 절차를 읽고 우리 코드로 다시 썼고(trees.mjs, 외부 코드 옮김 없음, A 는 회의의 tree.js 를 그대로 부름), 그리는 법과 집·그림자는 draw.mjs, 도판은 figs.mjs, 비용은 gen.mjs 가 Node 에서 잰다. play.html 은 같은 코드를 붙여 넣은 순수 SVG 화면이다. 저장소에 의존성을 더하지 않았다.',
  sources,
  claims,
  figures,
  limitations: [
    '방식 여섯은 문서를 읽고 다시 쓴 줄인 판이다. 원 저장소의 결과(특히 ez-tree·SeedThree 의 잎과 가지 세부)와 같지 않다. 원 저장소를 돌려 본 결과가 아니다.',
    '비용은 클라우드 컨테이너(휴대폰 아님)에서 잰 값이다. 삼각형 수는 우리 셈법(원통 면 수, 잎 판 2, 구 80)이고 원 저장소의 수와 다르다.',
    '그림자는 땅(평면·축측)과 집 앞면(입면)에만 떨어뜨렸다. 지붕과 옆벽, 나무 자신에 지는 그림자는 생략했다.',
    '"윤곽선"은 잎 점의 별꼴 감싸기, "구름"은 잎 점 무리의 구라서 씨앗에 따라 모양이 꽤 바뀐다. 세 그림의 씨앗은 3 하나다.',
    '3D 뷰어(viewer3d.mjs)는 윤곽을 위로 올린 부재만 그리므로 나무를 넣지 않았다(가지·구를 못 그림).',
    '주장 C32(인상은 그리는 법에서 갈린다)는 우리 판단이다. 책임자의 선택으로 확인해야 한다.',
  ],
  next: [
    '고른 번호의 방식·그리는 법을 뷰어 스케치(research/cases/viewer-sketch)에 넣기, 3D 에서 덩어리 꼴로 그리는 법',
    '휴대폰에서 play.html 의 비용 재기, 쉰 그루를 여덟 벌 돌려쓰기로 심었을 때 화면 속도',
    '수종(활엽 둥근 꼴, 침엽 원뿔, 좁은 기둥)별 꼴 함수와 #146 조경 ② 의 배식 형식에 연결',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json · results.json · play.html 생성.', checks.map((c) => `${c.id} ${c.ok ? '통과' : '실패'}`).join(' '));
