// #30 보고서 data.json 생성기. 도판 좌표를 손으로 반복하지 않으려고 쓴다.
// 실행: node research/reports/2026-12-09-claims-source-check/gen-data.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const T = 0.2; // 벽 두께 (예시)
const h = T / 2;

// 경로(시작→끝) 하나에서 벽 몸체 사각형을 만든다. 축에 나란한 벽만.
function wallBody([x1, y1], [x2, y2], ext0 = 0, ext1 = 0) {
  if (y1 === y2) {
    const a = Math.min(x1, x2) - (x1 < x2 ? ext0 : ext1);
    const b = Math.max(x1, x2) + (x1 < x2 ? ext1 : ext0);
    return [[a, y1 - h], [b, y1 - h], [b, y1 + h], [a, y1 + h]];
  }
  const a = Math.min(y1, y2) - (y1 < y2 ? ext0 : ext1);
  const b = Math.max(y1, y2) + (y1 < y2 ? ext1 : ext0);
  return [[x1 - h, a], [x1 + h, a], [x1 + h, b], [x1 - h, b]];
}
const r2 = (v) => Math.round(v * 100) / 100;
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ring = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

// ---------- F1 L·T 접합 ----------
function junctionPanel(title, A, B, labels) {
  const shapes = [
    { kind: 'polygon', role: 'cut', points: wallBody(A[0], A[1], labels.aExt0 ?? 0, labels.aExt1 ?? 0) },
    { kind: 'polygon', role: 'cut', points: wallBody(B[0], B[1], labels.bExt0 ?? 0, 0) },
    { kind: 'polyline', role: 'axis', points: A },
    { kind: 'polyline', role: 'axis', points: B },
    { kind: 'arrow', role: 'accent', points: labels.aArrow },
    { kind: 'arrow', role: 'accent', points: labels.bArrow },
    { kind: 'dot', at: labels.junction, text: '' },
    { kind: 'text', at: labels.aText, text: labels.a, size: 's' },
    { kind: 'text', at: labels.bText, text: labels.b, size: 's' },
  ];
  return { title, width: 7, height: 6, shapes };
}
const F1 = {
  id: 'F1',
  view: 'plan',
  wide: true,
  caption:
    'IFC 가 L·T 접합을 적는 세 조합. 굵은 띠는 벽 몸체, 일점쇄선은 벽 경로, 파란 화살표는 경로의 방향(시작→끝)이다. A 는 RelatingElement, B 는 RelatedElement. (a) L: 두 벽 모두 접합점이 시작점(ATSTART·ATSTART). (b) L: A 는 끝점, B 는 시작점(ATEND·ATSTART). (c) T: A 는 경로 중간(ATPATH), B 는 시작점(ATSTART). 표에 있는 조합은 이 셋뿐이고 B 는 언제나 ATSTART 다. X 접합과 "T 에서 B 가 ATEND" 는 표에 없다 [C2, C3]. IfcConnectionTypeEnum 표 6.1.2.7.D 의 서술에서 우리 폴리곤으로 다시 그렸다.',
  panels: [
    junctionPanel('L · ATSTART / ATSTART', [[1, 1], [6, 1]], [[1, 1], [1, 5.2]], {
      aExt0: h, bExt0: -h,
      aArrow: [[1.6, 0.45], [3.8, 0.45]], bArrow: [[0.45, 1.6], [0.45, 3.8]],
      junction: [1, 1], a: 'A · ATSTART', aText: [3.8, 1.55], b: 'B · ATSTART', bText: [2.6, 4.4],
    }),
    junctionPanel('L · ATEND / ATSTART', [[6, 1], [1, 1]], [[1, 1], [1, 5.2]], {
      aExt1: h, bExt0: -h,
      aArrow: [[3.8, 0.45], [1.6, 0.45]], bArrow: [[0.45, 1.6], [0.45, 3.8]],
      junction: [1, 1], a: 'A · ATEND', aText: [3.8, 1.55], b: 'B · ATSTART', bText: [2.6, 4.4],
    }),
    junctionPanel('T · ATPATH / ATSTART', [[0.5, 1], [6.5, 1]], [[3.5, 1], [3.5, 5.2]], {
      bExt0: -h,
      aArrow: [[1, 0.45], [3, 0.45]], bArrow: [[4.05, 1.8], [4.05, 3.8]],
      junction: [3.5, 1], a: 'A · ATPATH', aText: [5.4, 1.55], b: 'B · ATSTART', bText: [5.1, 4.4],
    }),
  ],
};

// ---------- F2 2차 경계 쌍 ----------
function outerWalls(x0, y0, x1, y1) {
  return [
    { kind: 'polygon', role: 'cut', points: rect(x0 - h, y0 - h, x1 + h, y0 + h) },
    { kind: 'polygon', role: 'cut', points: rect(x0 - h, y1 - h, x1 + h, y1 + h) },
    { kind: 'polygon', role: 'cut', points: rect(x0 - h, y0 + h, x0 + h, y1 - h) },
    { kind: 'polygon', role: 'cut', points: rect(x1 - h, y0 + h, x1 + h, y1 - h) },
  ];
}
const F2 = {
  id: 'F2',
  view: 'plan',
  caption:
    '2차 공간 경계와 짝. (a) 칸막이벽 W 를 사이에 둔 두 실. W 의 양면에 경계가 하나씩 생기고(B1 은 S1 쪽, B2 는 S2 쪽), 반대편이 공간이므로 유형 2a 다. 두 경계는 CorrespondingBoundary 로 서로를 가리킨다(선택 속성, 역관계 Corresponds) [C6, C7]. (b) 외벽의 경계 B3 은 반대편이 바깥이라 EXTERNAL 이고 짝이 없다 [C8]. 공간과 공간을 바로 잇는 관계는 그림 어디에도 없다. 두 실의 인접은 B1–B2 짝에서 우리가 읽어 내는 것이다 [C9, C10]. 원문 개념도를 옮기지 않고 서술에서 다시 그렸다.',
  panels: [
    {
      title: '칸막이벽 양면의 짝 (2a)',
      width: 9, height: 6,
      shapes: [
        { kind: 'polygon', role: 'space', points: rect(0.6, 0.6, 4.4, 5.4), label: 'S1', labelAt: [1.6, 4.6] },
        { kind: 'polygon', role: 'space', points: rect(4.6, 0.6, 8.4, 5.4), label: 'S2', labelAt: [7.4, 4.6] },
        ...outerWalls(0.5, 0.5, 8.5, 5.5),
        { kind: 'polygon', role: 'cut', points: rect(4.4, 0.6, 4.6, 5.4) },
        { kind: 'polyline', role: 'accent', points: [[4.4, 0.6], [4.4, 5.4]] },
        { kind: 'polyline', role: 'accent', points: [[4.6, 0.6], [4.6, 5.4]] },
        { kind: 'text', at: [3.75, 3.6], text: 'B1', size: 's', role: 'accent' },
        { kind: 'text', at: [5.25, 3.6], text: 'B2', size: 's', role: 'accent' },
        { kind: 'arrow', role: 'note', points: [[3.4, 2.4], [5.6, 2.4]], text: '짝', textAt: [2.3, 2.4] },
        { kind: 'text', at: [4.5, 6.0], text: 'W', size: 's' },
      ],
    },
    {
      title: '외벽의 경계: 짝 없음',
      width: 9, height: 6,
      shapes: [
        { kind: 'polygon', role: 'space', points: rect(0.6, 0.6, 4.4, 5.4), label: 'S1', labelAt: [2.6, 4.6] },
        ...outerWalls(0.5, 0.5, 4.5, 5.5),
        { kind: 'polyline', role: 'accent', points: [[0.6, 0.6], [0.6, 5.4]] },
        { kind: 'text', at: [1.2, 3.0], text: 'B3', size: 's', role: 'accent' },
        { kind: 'text', at: [6.6, 3.4], text: '바깥', size: 's' },
        { kind: 'text', at: [6.6, 2.5], text: 'EXTERNAL', size: 's' },
      ],
    },
  ],
};

// ---------- F3 면적: 중심선 / 외벽 내부선 / 실별 안목 ----------
const ox = 0.5, oy = 0.5; // 여백
const L = 10, W = 6, P = 6; // 세대 축 치수와 칸막이 위치
function unitWalls() {
  return [
    ...outerWalls(ox, oy, ox + L, oy + W),
    { kind: 'polygon', role: 'cut', points: rect(ox + P - h, oy + h, ox + P + h, oy + W - h) },
  ];
}
const aCenter = L * W;
const aInner = (L - T) * (W - T);
const aRoom1 = (P - T) * (W - T);
const aRoom2 = (L - P - T) * (W - T);
const F3 = {
  id: 'F3',
  view: 'plan',
  wide: true,
  caption: `같은 세대(벽 기준선 ${L}×${W}m, 벽 두께 ${T}m, 칸막이 하나)를 세 가지로 잰다. (a) 건축법 시행령의 바닥면적: 벽·기둥 구획의 중심선으로 둘러싼 수평투영면적 ${r2(aCenter)}㎡ [C20]. (b) 공동주택 주거전용면적: 외벽의 내부선 기준 ${r2(aInner)}㎡. 조문은 외벽만 말하므로 세대 안 칸막이벽 몸체는 빠지지 않는다 [C22, C24]. (c) 실마다 안목으로 잰 합 ${r2(aRoom1)} + ${r2(aRoom2)} = ${r2(aRoom1 + aRoom2)}㎡. (b)와 (c)의 차이 ${r2(aInner - aRoom1 - aRoom2)}㎡ 가 칸막이 몸체다. 원 주장 "#15-C26: 벽의 안쪽 면 기준" 은 (b)가 아니라 (c)로 읽힐 수 있어 고쳐야 한다.`,
  panels: [
    {
      title: '바닥면적 · 중심선',
      width: 11, height: 7,
      shapes: [
        { kind: 'polygon', role: 'zone', points: rect(ox, oy, ox + L, oy + W), label: `${r2(aCenter)}㎡`, labelAt: [ox + 3, oy + 3] },
        ...unitWalls(),
        { kind: 'polyline', role: 'accent', points: ring(ox, oy, ox + L, oy + W) },
      ],
    },
    {
      title: '주거전용면적 · 외벽 내부선',
      width: 11, height: 7,
      shapes: [
        { kind: 'polygon', role: 'zone', points: rect(ox + h, oy + h, ox + L - h, oy + W - h), label: `${r2(aInner)}㎡`, labelAt: [ox + 3, oy + 3] },
        ...unitWalls(),
        { kind: 'polyline', role: 'accent', points: ring(ox + h, oy + h, ox + L - h, oy + W - h) },
        { kind: 'text', at: [ox + P + 2, oy + 3], text: '칸막이 포함', size: 's' },
      ],
    },
    {
      title: '실별 안목의 합',
      width: 11, height: 7,
      shapes: [
        { kind: 'polygon', role: 'zone', points: rect(ox + h, oy + h, ox + P - h, oy + W - h), label: `${r2(aRoom1)}㎡`, labelAt: [ox + 3, oy + 3] },
        { kind: 'polygon', role: 'zone', points: rect(ox + P + h, oy + h, ox + L - h, oy + W - h), label: `${r2(aRoom2)}㎡`, labelAt: [ox + 8, oy + 3] },
        ...unitWalls(),
      ],
    },
  ],
};

// ---------- F4 분해(Aggregates) 와 파생(derived_from) ----------
const box = (x, y, w, hgt) => rect(x, y, x + w, y + hgt);
const F4 = {
  id: 'F4',
  view: 'diagram',
  caption:
    '전체–부분과 쪼개기 이력은 다른 정보다. (a) IFC 의 IfcRelAggregates 는 S0 이 S1·S2 로 이루어진다는 것만 적고, 부분 사이 순서나 어떻게 생겼는지는 적지 않는다. 고유 속성은 RelatingObject 와 RelatedObjects 둘뿐이다 [C18, C19]. (b) 우리 관계 목록 v0 의 derived_from 은 S1·S2 가 S0 을 칸막이 W5 로 쪼갠 액션에서 나왔다는 이력을 적는다. 이전 상태 S0 은 흔적(ghost)으로 남는다(ADR-0012 초안).',
  panels: [
    {
      title: 'IFC · 분해',
      width: 8, height: 6,
      shapes: [
        { kind: 'polygon', role: 'mass', points: box(3, 4.2, 2, 1), label: 'S0' },
        { kind: 'polygon', role: 'mass', points: box(0.8, 0.8, 2, 1), label: 'S1' },
        { kind: 'polygon', role: 'mass', points: box(5.2, 0.8, 2, 1), label: 'S2' },
        { kind: 'arrow', role: 'note', points: [[3.6, 4.2], [2.2, 1.8]] },
        { kind: 'arrow', role: 'note', points: [[4.4, 4.2], [5.8, 1.8]] },
        { kind: 'text', at: [4, 3.2], text: 'Aggregates', size: 's' },
        { kind: 'text', at: [4, 0.25], text: '순서·이력 없음', size: 's' },
      ],
    },
    {
      title: '우리 · 파생',
      width: 8, height: 6,
      shapes: [
        { kind: 'polygon', role: 'ghost', points: box(3, 4.2, 2, 1), label: 'S0' },
        { kind: 'polygon', role: 'zone', points: box(0.8, 0.8, 2, 1), label: 'S1' },
        { kind: 'polygon', role: 'zone', points: box(5.2, 0.8, 2, 1), label: 'S2' },
        { kind: 'arrow', role: 'accent', points: [[2.2, 1.8], [3.6, 4.2]] },
        { kind: 'arrow', role: 'accent', points: [[5.8, 1.8], [4.4, 4.2]] },
        { kind: 'text', at: [4, 3.2], text: 'derived_from', size: 's', role: 'accent' },
        { kind: 'text', at: [4, 0.25], text: '쪼개기 · W5', size: 's' },
      ],
    },
  ],
};

// ---------- F5 간섭과 ImpliedOrder ----------
const F5 = {
  id: 'F5',
  view: 'plan',
  caption:
    '간섭 관계의 방향. (a) ImpliedOrder 가 TRUE 면 RelatingElement A 가 원천, RelatedElement B 가 대상이고, 빼기가 있다면 A 에서 뺀다. 파란 칸이 겹침이다 [C14]. (b) 두 공간 요소의 간섭. 양쪽 모두 IfcSpatialElement 일 수 있고, 겹친 부분은 InterferenceSpace(IfcSpatialZone, INTERFERENCE)로 적는다. 충돌 검사처럼 우선이 없으면 ImpliedOrder 는 FALSE 다 [C13~C15]. 서술에서 다시 그린 개념도다.',
  panels: [
    {
      title: '요소 A·B · ImpliedOrder TRUE',
      width: 8, height: 6,
      shapes: [
        { kind: 'polygon', role: 'cut', points: rect(0.5, 2.6, 7.5, 3.2), label: 'A', labelAt: [1.2, 3.7] },
        { kind: 'polygon', role: 'beyond', points: rect(3.5, 0.8, 4.5, 5.0), label: 'B', labelAt: [5.0, 4.6] },
        { kind: 'polygon', role: 'zone', points: rect(3.5, 2.6, 4.5, 3.2) },
        { kind: 'arrow', role: 'accent', points: [[6.2, 1.2], [4.6, 2.5]], text: 'A 에서 뺀다', textAt: [6.2, 0.8] },
      ],
    },
    {
      title: '공간 요소 둘 · ImpliedOrder FALSE',
      width: 8, height: 6,
      shapes: [
        { kind: 'polygon', role: 'space', points: rect(0.5, 0.5, 5, 4.5) },
        { kind: 'polygon', role: 'space', points: rect(3, 1.5, 7.5, 5.5) },
        { kind: 'polyline', role: 'note', points: ring(0.5, 0.5, 5, 4.5) },
        { kind: 'polyline', role: 'note', points: ring(3, 1.5, 7.5, 5.5) },
        { kind: 'polygon', role: 'zone', points: rect(3, 1.5, 5, 4.5) },
        { kind: 'text', at: [1.5, 1.0], text: 'P', size: 's' },
        { kind: 'text', at: [6.8, 5.0], text: 'Q', size: 's' },
        { kind: 'text', at: [4, 3.0], text: '간섭 공간', size: 's', role: 'accent' },
      ],
    },
  ],
};

// ---------- 출처 ----------
const IFC = 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/';
const sources = [
  { id: 'S1', title: 'buildingSMART, IFC 4.3 (IFC4X3_ADD2) 문서, IfcConnectionTypeEnum §6.1.2.7 (페이지 표기 4.3.2.20251201, under development)', url: IFC + 'lexical/IfcConnectionTypeEnum.htm', kind: '표준' },
  { id: 'S2', title: 'buildingSMART, IFC 4.3 문서, IfcRelConnectsPathElements §6.1.3.28 (페이지 표기 4.3.2.20241204)', url: IFC + 'lexical/IfcRelConnectsPathElements.htm', kind: '표준' },
  { id: 'S3', title: 'buildingSMART, IFC 4.3 문서, 개념 Path Connectivity §4.1.5.3.1', url: IFC + 'concepts/Object_Connectivity/Element_Connectivity/Path_Connectivity/content.html', kind: '표준' },
  { id: 'S4', title: 'buildingSMART, IFC 4.3 문서, IfcRelSpaceBoundary2ndLevel §5.4.3.61', url: IFC + 'lexical/IfcRelSpaceBoundary2ndLevel.htm', kind: '표준' },
  { id: 'S5', title: 'buildingSMART, IFC 4.3 문서, IfcRelSpaceBoundary §5.4.3.59', url: IFC + 'lexical/IfcRelSpaceBoundary.htm', kind: '표준' },
  { id: 'S6', title: 'buildingSMART, IFC 4.3 문서, 개념 Space Boundaries 2nd Level §4.1.5.11.2 (페이지 표기 4.3.2.20260412)', url: IFC + 'concepts/Object_Connectivity/Space_Boundaries/Space_Boundaries_2nd_Level/content.html', kind: '표준' },
  { id: 'S7', title: 'buildingSMART, IFC 4.3 문서, IfcRelConnectsElements §5.4.3.48', url: IFC + 'lexical/IfcRelConnectsElements.htm', kind: '표준' },
  { id: 'S8', title: 'buildingSMART, IFC 4.3 문서, IfcRelInterferesElements §5.4.3.54', url: IFC + 'lexical/IfcRelInterferesElements.htm', kind: '표준' },
  { id: 'S9', title: 'buildingSMART, IFC 4.3 문서, 개념 Spatial Interference', url: IFC + 'concepts/Object_Connectivity/Spatial_Structure/Spatial_Interference/content.html', kind: '표준' },
  { id: 'S10', title: 'buildingSMART, IFC 4.3 문서, IfcRelAggregates §5.1.3.20', url: IFC + 'lexical/IfcRelAggregates.htm', kind: '표준' },
  { id: 'S11', title: '법제처 법령해석 법제처-20-0536 (2020.12.2 회신) "바닥면적 산정 시 산입되지 않는 공동주택 필로티의 범위", 관계 법령란의 건축법 시행령 제119조 제1항 제3호', url: 'https://opinion.lawmaking.go.kr/nl4li/lsItptEmp/424201?mode=all', kind: '원전' },
  { id: 'S12', title: '신우법무사 법률위키, 건축법 시행령 제119조 (조문 재게시, 개정 표시 2025.8.26)', url: 'https://korea.legal/wiki/%ea%b1%b4%ec%b6%95%eb%b2%95-%ec%8b%9c%ed%96%89%eb%a0%b9-%ec%a0%9c119%ec%a1%b0/', kind: '해설' },
  { id: 'S13', title: '국가법령정보센터 법령해석례 법제처-19-0240 (2019.9.17), 관계 법령란의 주택법 시행규칙 제2조 제2호', url: 'https://www.law.go.kr/LSW/expcInfoP.do?expcSeq=329069', kind: '원전' },
  { id: 'S14', title: '네플라 법률위키, 주택법 시행규칙 전문 (재게시, 시행 2026.8.4 표기)', url: 'https://www.nepla.ai/law/%EC%A3%BC%ED%83%9D%EB%B2%95%EC%8B%9C%ED%96%89%EA%B7%9C%EC%B9%99', kind: '해설' },
  { id: 'S15', title: 'J. Guadet, Éléments et théorie de l\'architecture, 신판(nouvelle édition revue et augmentée) 2권, 6책 1장 (archive.org 스캔 PDF)', url: 'https://www.archive.org/download/lmentsetth02guaduoft/lmentsetth02guaduoft_bw.pdf', kind: '원전' },
  { id: 'S16', title: 'Internet Archive 서지 기록, Guadet, Éléments et théorie de l\'architecture 1권 (Paris, Librairie de la construction moderne, 1909 표기)', url: 'https://archive.org/details/lmentsetthoriede01guad', kind: '원전' },
  { id: 'S17', title: 'ACSA 2018 가을 학술대회 논문 (보자르 구성 관련 2차 자료 후보, 접속 불가)', url: 'https://acsa-arch.org/proceedings/Fall%20Conference%20Proceedings/ACSA.FALL.18/ACSA.FALL.18.32.pdf', kind: '논문' },
];

const V = 'research (WebFetch 로 원문 페이지 열람, 12-09)';
const claims = [
  { id: 'C1', claim: 'IfcConnectionTypeEnum 의 값은 ATEND, ATPATH, ATSTART, NOTDEFINED 넷이고, ATPATH 는 연결된 요소의 경로 중간에서의 연결이다.', source: 'S1', locator: '§6.1.2.7.2 열거값 표', quote: 'Connection along the path of the connected element.', grade: '원문확인', verifier: V },
  { id: 'C2', claim: 'IFC 는 L 접합을 (Relating, Related) = (ATSTART, ATSTART) 또는 (ATEND, ATSTART)로, T 접합을 (ATPATH, ATSTART)로 적으라고 표로 정한다.', source: 'S1', locator: '§6.1.2.7.1, 표 6.1.2.7.D Connection types, 그림 6.1.2.7.A~C', quote: 'The enumerated items shall be used in the following combinations', grade: '원문확인', verifier: V },
  { id: 'C3', claim: '같은 표에는 X(교차) 접합 행이 없고, T 접합에서 Related 쪽이 ATEND 인 조합도 없다. 표의 세 행 모두 Related 는 ATSTART 다.', source: 'S1', locator: '표 6.1.2.7.D 의 세 행 전부', quote: '', grade: '원문확인', verifier: V },
  { id: 'C4', claim: 'IfcRelConnectsPathElements 는 IfcRelConnectsElements 의 하위형이며, 고유 속성은 RelatingPriorities·RelatedPriorities(층 우선순위 덮어쓰기, 0~100)와 RelatingConnectionType·RelatedConnectionType 넷이다.', source: 'S2', locator: '§6.1.3.28.3 속성 표, 형식 명제 NormalizedRelatingPriorities', quote: 'Overriding priorities at this connection.', grade: '원문확인', verifier: V },
  { id: 'C5', claim: 'IfcRelConnectsPathElements 페이지의 그림 B·C 는 층이 있는 두 IfcWall 의 T 형·L 형 연결을 보이지만, 캡션에는 열거값 조합이 없다. 조합은 IfcConnectionTypeEnum 의 표에만 있다.', source: 'S2', locator: '그림 6.1.3.28.B "Path connection T-Type", 6.1.3.28.C "Path connection L-Type"', quote: '', grade: '원문확인', verifier: V },
  { id: 'C6', claim: 'IfcRelSpaceBoundary2ndLevel 에는 선택 속성 CorrespondingBoundary 가 있어 요소 반대편의 경계와 짝을 이루며, 역관계는 Corresponds(SET [0:1])다.', source: 'S4', locator: '§5.4.3.61.1 의미, §5.4.3.61.3 속성, §5.4.3.61.5 형식 표현', quote: 'provided to link the pair of space boundaries on the opposite sides of the building element', grade: '원문확인', verifier: V },
  { id: 'C7', claim: '2차 경계 가운데 반대편에 공간이 있으면 유형 2a, 반대편에 다른 건물 요소가 있으면 유형 2b 이고, 반대편의 공간·구역이 바뀌면 경계를 나눈다.', source: 'S6', locator: '§4.1.5.11.2 (IfcRelSpaceBoundary 페이지는 같은 것을 "type A/B", Description = "2a"/"2b" 로 적는다)', quote: 'Type 2a that occurs when there is a space on the opposite side of the building element', grade: '원문확인', verifier: V },
  { id: 'C8', claim: 'IfcRelSpaceBoundary 는 RelatingSpace, RelatedBuildingElement, ConnectionGeometry, PhysicalOrVirtualBoundary, InternalOrExternalBoundary 를 가지며, 가상 경계는 RelatedBuildingElement 로 IfcVirtualElement(또는 IfcOpeningElement)를 가리킨다.', source: 'S5', locator: '§5.4.3.59.3 속성, §5.4.3.59.4 형식 명제 CorrectPhysOrVirt', quote: 'The attribute RelatedBuildingElement shall point to an instance of IfcVirtualElement.', grade: '원문확인', verifier: V },
  { id: 'C9', claim: '읽은 공간 경계 페이지 세 곳(S4~S6) 어디에도 공간과 공간을 바로 잇는 관계는 없고, 개념도에서 IfcSpace 는 BoundedBy 로 경계 관계에만 이어진다.', source: 'S6', locator: '§4.1.5.11.2 그림 A·표 B, §5.4.3.59, §5.4.3.61 (읽은 범위 한정)', quote: '', grade: '원문확인', verifier: V },
  { id: 'C10', claim: '같은 페이지들은 인접을 경계 짝에서 파생한다고 쓰지 않는다. 가장 가까운 문장은 2차 경계 생성이 반대편의 요소와 공간을 고려해야 한다는 것이다.', source: 'S6', locator: '§4.1.5.11.2 본문', quote: 'The generation of 2nd level space boundaries has to take building elements and spaces on the other side into account.', grade: '원문확인', verifier: V },
  { id: 'C11', claim: 'IfcRelConnectsElements 는 요소 사이 연결의 일반형인 1:1 관계로, 연결 기하(ConnectionGeometry)와 RelatingElement·RelatedElement 를 적을 뿐, 지지·하중이나 두 역할의 방향 의미는 말하지 않는다.', source: 'S7', locator: '§5.4.3.48.1 의미, §5.4.3.48.3 속성, 형식 명제 NoSelfReference', quote: 'provides the generalization of the connectivity between elements', grade: '원문확인', verifier: V },
  { id: 'C12', claim: 'IfcRelConnectsElements 페이지는 IfcRelConnectsStructuralMember 를 상속 목록에 올릴 뿐, 구조 연결이나 지지를 그쪽에서 다룬다고 쓰지 않는다.', source: 'S7', locator: '§5.4.3.48 Entity inheritance', quote: '', grade: '원문확인', verifier: V },
  { id: 'C13', claim: 'IfcRelInterferesElements 의 RelatingElement·RelatedElement 는 IfcInterferenceSelect 형이고, IfcElement 또는 IfcSpatialElement 의 하위형을 가리킨다.', source: 'S8', locator: '§5.4.3.54.3 속성', quote: 'Reference to a subtype of IfcElement or IfcSpatialElement', grade: '원문확인', verifier: V },
  { id: 'C14', claim: 'IfcRelInterferesElements 의 ImpliedOrder 가 TRUE 면 RelatingElement 가 원천·RelatedElement 가 대상이고 빼기는 RelatingElement 에서 하며, FALSE 면 충돌 검사 결과처럼 서로 우선이 없다.', source: 'S8', locator: '§5.4.3.54.1 의미, 속성 ImpliedOrder', quote: 'giving a formal orientation to the relation', grade: '원문확인', verifier: V },
  { id: 'C15', claim: '두 공간 객체 사이의 간섭이면 InterferenceSpace 속성(IfcSpatialZone, 유형 INTERFERENCE)으로 간섭 공간을 적는다.', source: 'S8', locator: '§5.4.3.54.1 의미, 속성 InterferenceSpace', quote: 'the InterferenceSpace attribute is used to define the interference space', grade: '원문확인', verifier: V },
  { id: 'C16', claim: 'IfcRelInterferesElements 페이지에서는 공간 요소를 어느 버전에 넣었는지 알려 주는 변경 기록을 찾지 못했다.', source: 'S8', locator: '페이지 전체 (읽은 사본 기준)', quote: '', grade: '원문확인', verifier: V },
  { id: 'C17', claim: '개념 Spatial Interference 는 서로 다른 분야의 공간 위계에 속한 시설·시설 부분이 겹치는 경우를 다루고, 도로·철도 구간이 교량 구간 위를 지나는 예를 든다.', source: 'S9', locator: '개념 페이지 본문', quote: 'interfere or interface with other spatial elements across discipline spatial hierarchy branches', grade: '원문확인', verifier: V },
  { id: 'C18', claim: 'IfcRelAggregates 는 일반 구성·분해(전체–부분) 관계 IfcRelDecomposes 의 특수형이며, 부분 사이에는 순서가 없다고 적는다.', source: 'S10', locator: '§5.1.3.20.1 의미', quote: 'No order is implied between the parts.', grade: '원문확인', verifier: V },
  { id: 'C19', claim: 'IfcRelAggregates 의 고유 속성은 RelatingObject 와 RelatedObjects 둘뿐이고, 부분이 어떻게 생겼는지(파생·이력)를 적는 속성은 없다. 변경 정보는 상속한 IfcRoot.OwnerHistory 에만 있다.', source: 'S10', locator: '§5.1.3.20.3 속성', quote: '', grade: '원문확인', verifier: V },
  { id: 'C20', claim: '건축법 시행령 제119조 제1항 제3호는 바닥면적을 각 층 또는 그 일부로서 벽·기둥 등 구획의 중심선으로 둘러싸인 부분의 수평투영면적으로 정한다.', source: 'S11', locator: '건축법 시행령 제119조 제1항 제3호 본문 (법제처-20-0536 관계 법령란, 2020.12.2 기준)', quote: '벽, 기둥, 그 밖에 이와 비슷한 구획의 중심선으로 둘러싸인 부분의 수평투영면적으로 한다', grade: '원문확인', verifier: V },
  { id: 'C21', claim: '같은 호 가목은 벽·기둥 구획이 없는 건축물의 바닥면적을 지붕 끝부분에서 수평거리 1미터 후퇴한 선으로 둘러싸인 수평투영면적으로 한다.', source: 'S12', locator: '제119조 제1항 제3호 가목 (재게시본, 개정 2025.8.26 표시)', quote: '그 지붕 끝부분으로부터 수평거리 1미터를 후퇴한 선으로 둘러싸인 수평투영면적', grade: '2차자료', verifier: V },
  { id: 'C22', claim: '주택법 시행규칙 제2조 제2호는 공동주택의 주거전용면적을 외벽의 내부선을 기준으로 산정하고, 공용면적은 빼며, 바닥면적에서 전용면적을 빼고 남는 외벽면적은 공용면적에 더한다.', source: 'S13', locator: '주택법 시행규칙 제2조 제2호 본문·가목·나목 (법제처-19-0240 관계 법령란, 2019 기준)', quote: '외벽의 내부선을 기준으로 산정한 면적', grade: '원문확인', verifier: V },
  { id: 'C23', claim: '같은 조 제1호는 단독주택의 주거전용면적을 건축법 시행령 제119조 제1항 제3호의 바닥면적에서 지하실·분리된 창고·차고·화장실 등을 뺀 면적으로 한다.', source: 'S14', locator: '주택법 시행규칙 제2조 제1호 (재게시본, 시행 2026.8.4 표기)', quote: '', grade: '2차자료', verifier: V },
  { id: 'C24', claim: '주택법 시행규칙 제2조에는 세대 사이 벽이나 세대 안 칸막이벽을 따로 다루는 문장이 없고, 면적 기준선은 "외벽의 내부선" 하나만 나온다.', source: 'S13', locator: '제2조 제2호 전문 (S13 관계 법령란), 제2조 전문 (S14)', quote: '', grade: '원문확인', verifier: V },
  { id: 'C25', claim: '가데는 2권 6책 1장 첫머리에서 앞서 다룬 건축의 요소(벽, 개구부, 볼트, 지붕)와 실·현관·복도·계단으로 짜는 구성을 나누고, 둘 사이에 전이가 필요하다고 쓴다.', source: 'S15', locator: '2권 6책 1장 "Exposé général des éléments de la composition", pp.3–4', quote: 'Entre la connaissance de ces éléments de l\'architecture et la composition, il y a une transition nécessaire', grade: '원문확인', verifier: V },
  { id: 'C26', claim: '가데 2권 6책의 제목은 "주거에서 구성의 요소(Les éléments de la composition dans l\'habitation)"다.', source: 'S15', locator: '2권 6책 표제지', quote: 'LES ÉLÉMENTS DE LA COMPOSITION DANS L\'HABITATION', grade: '원문확인', verifier: V },
  { id: 'C27', claim: '같은 장(pp.3–18)에서 가데는 "axe(축)"라는 말을 쓰지 않고, 구성은 가르칠 수 없다고 쓰며, "parti" 는 p.16 에 한 번 나온다.', source: 'S15', locator: '2권 6책 1장 p.16 (pp.3–18 원문 텍스트 기준)', quote: 'la composition ne s\'enseigne pas', grade: '원문확인', verifier: V },
  { id: 'C28', claim: '보자르 구성에서 축과 파르티가 요소 배치를 통제하는 장치였다는 주장은 이번에도 원문이나 2차 자료로 확인하지 못했다.', source: 'S17', locator: 'S17 접속 불가(robots 확인 실패). 가데 1권 본문은 열지 못함', quote: '', grade: '추정', verifier: '' },
  { id: 'C29', claim: '이번에 연 가데 판본은 "신판(nouvelle édition revue et augmentée)"이고, 같은 서지의 1권 기록은 1909년 파리 판이다. 초판(1901–1904) 본문과 같은지는 확인하지 못했다.', source: 'S16', locator: 'archive.org 1권 서지 기록, 2권 표제지', quote: '', grade: '원문확인', verifier: V },
];

// ---------- 대조표 ----------
const checkRows = [
  ['#16-C8 L·T 접합의 ATSTART·ATEND·ATPATH 조합', 'S1 표 6.1.2.7.D', '원문확인', '좁힘', 'L 은 (Relating, Related) = (ATSTART, ATSTART) 또는 (ATEND, ATSTART), T 는 (ATPATH, ATSTART)다. 이어지는 벽이 Relating, 끝나는 벽이 Related 이고 Related 는 늘 ATSTART 다. X 는 표에 없다.'],
  ['#16-C13 2차 경계의 CorrespondingBoundary', 'S4 §5.4.3.61', '원문확인', '같음', '"선택 속성이며 역관계는 Corresponds" 를 보탠다.'],
  ['#16-C14 공간–공간 인접 관계 객체가 없다', 'S4~S6', '원문확인(범위 한정)', '좁힘', '앞 절반은 읽은 범위에서 맞다. "인접은 2a 경계에서 파생해야 한다" 는 원문 문장이 아니라 우리 해석으로 따로 적는다.'],
  ['#16-C24 RelConnectsElements 는 지지 방향을 구분하지 않고 지지는 구조 쪽이 다룬다', 'S7 §5.4.3.48', '원문확인', '다름', '"IfcRelConnectsElements 는 두 요소의 연결과 연결 기하를 1:1 로 적을 뿐, 원문은 지지·하중이나 두 역할의 방향 의미를 말하지 않는다." 구조 쪽이 다룬다는 뒷부분은 지운다.'],
  ['#16-C25 InterferesElements 의 범위(4.3 공간 요소 포함)', 'S8 §5.4.3.54', '원문확인', '좁힘', '"4.3 문서에서 양쪽은 IfcElement 또는 IfcSpatialElement 다." "4.3 에서 추가" 는 변경 기록이 없어 빼고, ImpliedOrder 가 방향을 준다는 것을 보탠다.'],
  ['#16-C26 Aggregates 는 쪼개기 이력을 적지 않는다', 'S10 §5.1.3.20', '원문확인', '같음', '근거 문장 "부분 사이에 순서가 없다" 를 단다.'],
  ['#15-C25 바닥면적 = 구획 중심선의 수평투영면적', 'S11 (제119조 ①3)', '원문확인', '같음', '"각 층 또는 그 일부로서" 와 가목(구획 없으면 지붕 끝 1m 후퇴선)을 보탠다.'],
  ['#15-C26 공동주택 전용면적 = 안목 기준', 'S13 (주택법 시행규칙 제2조 2호)', '원문확인', '다름', '"공동주택 주거전용면적은 외벽의 내부선 기준이다. 조문은 세대 안 칸막이벽을 따로 말하지 않으므로, 실마다 잰 안목 면적의 합과는 칸막이 몸체만큼 다르다."'],
  ['#3-C29 가데의 "건축의 요소 / 구성의 요소" 구분', 'S15 2권 pp.3–4', '원문확인', '같음', '출처를 "밴험의 서술(기억)" 에서 가데 2권 6책 1장으로 바꾼다.'],
  ['#3-C30 보자르 구성의 축과 파르티', 'S15 p.16 · S17 접속 불가', '추정(유지)', '미확인', '그대로 둔다. 가데 2권 1장에는 축이 없고 parti 만 나온다는 사실을 한계로 적는다.'],
];

// ---------- 고칠 곳 ----------
const fixRows = [
  ['research/elements/EL-IfcWall-wall.md §관계 "맞댐" 행', '"L·T 와 ATSTART·ATPATH·ATEND 대응은 원문에 없다(#4 C55 추정)" → "대응은 IfcConnectionTypeEnum 표 6.1.2.7.D 에 있다: L (S,S)·(E,S), T (P,S)"', '#16-C8, #4-C55'],
  ['#4 보고서 C55 와 한계 문장, #16 보고서 C8', '등급 추정 → 원문확인, 문장은 대조표 1행으로', '#16-C8'],
  ['#16 보고서 C14·C24·C25', '대조표 3~5행 문장으로', '#16-C14, C24, C25'],
  ['ADR-0014 초안 "감수할 점"', '"IFC 관계 페이지 3개는 원문 확인이 남았다" → "#30 에서 확인. C24 는 좁혀 고쳤고 결정은 바뀌지 않는다"', '#16-C13, C24, C25'],
  ['ADR-0016 초안 "감수할 점"', '"면적 기준 법령(C25·C26)은 원문 확인이 남았다" → "#30 에서 확인. 전용면적은 실별 안목이 아니라 세대의 외벽 내부선 기준"', '#15-C25, C26'],
  ['research/elements/EL-IfcSpace-space.md area·역설계 단서', '"축 면적, 안목 면적 둘 다" 옆에 "세대 전용면적(외벽 내부선)은 실 단위 파생값이 아니다" 를 열린 질문으로', '#15-C26'],
  ['#15 보고서 C25·C26, #3 보고서 C29·C30', '대조표 7~10행대로 등급·문장·출처 수정', '#15-C25, C26, #3-C29, C30'],
];

const data = {
  id: 'R-2026-12-09-claims-source-check',
  title: '남은 추정 주장 원문 대조: IFC 관계 페이지와 면적 법령',
  date: '2026-12-09',
  dept: 'research',
  issue: 30,
  summary: [
    '#16·#15·#3 이 추정으로 남긴 주장 10개를 IFC 4.3 원문, 법령 조문, 가데 원전과 대조했다.',
    '같음 4, 좁힘 3, 다름 2, 미확인 1. 다른 둘은 #16-C24(지지 구분)와 #15-C26(전용면적 = 안목)이다.',
    'L·T 접합의 IFC 값 조합은 원문 표에 있다: L (ATSTART·ATSTART)·(ATEND·ATSTART), T (ATPATH·ATSTART). 벽 정의서의 "원문에 없다" 는 틀렸다.',
    '공동주택 전용면적은 실별 안목이 아니라 외벽 내부선 기준이다. ADR-0014·0016 초안의 결정은 바뀌지 않고, 감수할 점 문장만 고친다.',
    '원문확인 26 / 2차자료 2 / 추정 1.',
  ],
  abstract:
    '지난 카드들이 기억에 기대 추정으로 남긴 주장 가운데 정의서와 관계 목록 v0 의 계약에 직접 쓰이는 열 개를 원문과 대조했다. IFC 4.3 공식 문서의 관계 페이지 일곱 곳과 개념 페이지 셋, 법제처 해석례에 실린 건축법 시행령 제119조와 주택법 시행규칙 제2조, 가데의 『건축의 요소와 이론』 2권 스캔을 열었다. 넷은 원 주장과 같았고, 셋은 좁혀야 했고, 둘은 달랐으며, 하나(보자르의 축과 파르티)는 이번에도 확인하지 못했다. 다른 둘은 "IfcRelConnectsElements 는 지지 방향을 구분하지 않는다" 와 "공동주택 전용면적은 안목 기준이다" 이다. 원문은 앞의 것에 대해 아무 말도 하지 않고, 뒤의 것은 실별 안목이 아니라 세대의 외벽 내부선을 기준으로 삼는다. 어느 것도 ADR-0014·0016 초안의 결정을 뒤집지 않는다. 오히려 L·T 를 관계 이름이 아닌 매개변수로 담는다는 ADR-0014 결정 4 와, 실 윤곽의 원본을 축 윤곽으로 둔다는 ADR-0016 결정 1 이 원문으로 뒷받침된다.',
  questions: [
    '지난 카드들이 추정으로 남긴 주장 가운데 정의서와 관계 목록 v0 의 계약에 직접 쓰이는 것은 원문과 같은가.',
    '원문이 다르면 어느 문장을 어떻게 고쳐야 하고, 그것이 ADR-0014·0016 초안의 결정을 바꾸는가.',
  ],
  method:
    '대상 주장 열 개는 카드 #30 에 적힌 것을 그대로 썼다. IFC 는 buildingSMART 의 IFC 4.3 공식 문서(ifc43-docs.standards.buildingsmart.org) 페이지를 WebFetch 로 열어 절 번호, 속성 표, 그림 캡션을 확인했다. 페이지마다 "under development" 빌드 표기가 다르다(4.3.2.20241204 ~ 20260617). 법령은 국가법령정보센터와 법제처 국민참여입법센터의 해석례 페이지에 실린 "관계 법령" 조문을 원문으로 보고, 현행 개정 표시는 민간 재게시본(법률위키 두 곳)으로 보탰다. 재게시본만으로 확인한 문장은 2차자료다. 가데는 Internet Archive 의 2권 스캔 PDF 앞부분(약 4만 자)을 원문 텍스트로 읽었고, 그 뒤는 도구의 요약만 받아 근거로 쓰지 않았다. 판정은 넷으로 나눴다: 같음(원 주장 그대로), 좁힘(맞지만 범위나 조건을 더해야 함), 다름(원문과 어긋남), 미확인(원문을 열지 못함).',
  sources,
  claims,
  sections: [
    {
      title: '1. 무엇을 대조했고 무엇이 나왔나',
      body: [
        '대조한 주장은 열 개다. #16 관계 목록 v0 의 IFC 관계 여섯, #15 슬래브·실 명세의 면적 법령 둘, #3 원자 요소 목록의 가데와 보자르 둘이다. 셋 모두 회의에서 "원문 대조가 남았다" 고 넘긴 것이고, ADR-0014·0016 초안이 근거로 쓰고 있다.',
        '결과는 **같음** 4, **좁힘** 3, **다름** 2, **미확인** 1이다. 좁힘은 원 주장이 맞지만 범위나 조건을 더해야 하는 경우, 다름은 원문과 어긋나는 경우다. 아래 표가 한 행에 한 주장씩 원문 위치, 새 등급, 고칠 문장을 적는다 [C2, C6, C11, C13, C18, C20, C22, C25, C28].',
        {
          table: {
            caption: '표 1. 대조표. 주장 번호는 원 카드 보고서의 번호(#카드-C번호)다. 이 보고서의 근거 번호는 부록 A.',
            head: ['원 주장', '원문 위치', '새 등급', '판정', '고칠 문장'],
            rows: checkRows,
          },
        },
        { note: '판정 기준. 같음: 원 주장 그대로 둔다. 좁힘: 맞지만 범위·조건을 더한다. 다름: 원문과 어긋나 문장을 바꾼다. 미확인: 원문을 열지 못해 등급을 그대로 둔다.' },
      ],
    },
    {
      title: '2. L·T 접합: 값 조합은 원문 표에 있다',
      body: [
        'IFC 는 벽과 벽의 맞댐을 IfcRelConnectsPathElements 로 적고, 접합 모양은 양쪽 벽의 **연결 유형**, 곧 경로의 어디에서 만나는지(시작, 중간, 끝)로 적는다 [C1, C4]. 지난 보고서들은 L·T 와 이 값의 대응이 원문에 없다고 보고 추정으로 두었다. 실제로는 관계 페이지가 아니라 열거형 IfcConnectionTypeEnum 페이지의 표에 있다 [C2, C5].',
        { figure: 'F1' },
        '표가 정한 조합은 셋뿐이다. L 은 (ATSTART, ATSTART) 또는 (ATEND, ATSTART), T 는 (ATPATH, ATSTART)이고, 앞이 RelatingElement, 뒤가 RelatedElement 다 [C2]. 그림 1 처럼 세 행 모두 Related 쪽은 접합점이 자기 경로의 시작점이다. X 접합과 "T 에서 끝나는 벽이 ATEND" 인 경우는 표에 없다 [C3].',
        '원 주장(#16-C8)은 "L 은 두 벽 모두 ATSTART 또는 ATEND, T 는 끝나는 벽이 ATSTART 또는 ATEND" 였다. 방향은 맞지만 원문이 허락하는 조합보다 넓다. 그래서 판정은 좁힘이다.',
        '우리 말로 바꾸면 이렇다. T 접합에서 이어지는 벽이 Relating, 끝나는 벽이 Related 다. ADR-0014 결정 3 의 방향 규약("목적어가 먼저 있어야 주어가 관계를 맺는다")에서 `wall B abuts wall A` 는 A 를 Relating, B 를 Related 로 내보내면 표와 맞는다. 다만 Related 가 늘 ATSTART 라는 것은 끝나는 벽의 경로 방향을 접합점에서 시작하도록 맞춰야 한다는 뜻이다. #17 이 남긴 "벽 경로 방향" 빈칸과 같은 문제다. L 에서는 어느 벽이 주어인지가 표만으로 정해지지 않는다. 이 둘은 결정 요청 1 로 남긴다.',
        'L·T 를 관계 이름으로 나누지 않고 매개변수로 담는다는 ADR-0014 결정 4 는 원문과 같은 방식이다. IFC 도 관계는 하나이고 모양은 연결 유형이라는 속성으로 구분한다 [C4].',
      ],
    },
    {
      title: '3. 공간 경계와 인접: 짝은 있고, 인접 관계는 없다',
      body: [
        '2차 공간 경계에는 벽 반대편의 경계를 가리키는 CorrespondingBoundary 가 있다. 이것은 선택 속성이고 역관계는 Corresponds 다 [C6]. 반대편에 공간이 있으면 **2a**, 반대편에 다른 요소가 있으면 **2b** 다 [C7]. 원 주장 #16-C13 은 원문과 같다.',
        { figure: 'F2' },
        '공간과 공간을 바로 잇는 관계는 읽은 범위 어디에도 없다. 개념도에서 IfcSpace 는 경계 관계(BoundedBy)에만 이어진다 [C9]. 그러나 원문은 "인접은 경계 짝에서 파생한다" 고 쓰지 않는다. 가장 가까운 문장은 경계를 만들 때 반대편의 요소와 공간을 고려해야 한다는 것이다 [C10]. 그래서 원 주장 #16-C14 는 둘로 나눈다. "인접 관계 객체가 없다" 는 원문확인(읽은 범위 한정)이고, "인접은 2a 짝에서 파생해야 한다" 는 우리 해석이다.',
        '우리 분류에서는 이 해석이 ADR-0014 의 인접(adjoins)을 IFC 로 내보내는 길이다. 인접 한 행은 IFC 에서 2a 경계 두 개와 그 짝 표시로 풀린다. 그림 2(b)의 외벽 경계처럼 반대편이 바깥이면 짝이 없으므로 외부와의 인접은 이 길로 적을 수 없다 [C8]. #29 가 남긴 "통행 가능 규칙과 외부 노드" 빈칸과 맞물린다.',
      ],
    },
    {
      title: '4. 연결, 간섭, 분해: 방향과 이력은 어디에 적히나',
      body: [
        'IfcRelConnectsElements 는 두 요소의 연결을 1:1 로, 연결 기하와 함께 적는 일반 관계다 [C11]. 원 주장 #16-C24 는 "지지 방향을 구분하지 않으며 지지는 구조 해석 쪽 IfcRelConnectsStructuralMember 가 다룬다" 였다. 원문은 지지에 대해 아예 말하지 않고, 구조 쪽 관계는 상속 목록에 이름만 있다 [C12]. "구분하지 않는다" 는 말하지 않은 것을 단정한 것이므로 판정은 다름이다.',
        '판정이 다름이어도 ADR-0014 결정 6("지지는 사실만 기록하고, 높이는 레벨이 정한다")은 그대로다. 그 결정의 전제는 "IFC 일반 연결 관계에 지지의 뜻이 없다" 이고, 이것은 원문으로 확인된다 [C11]. 지지(rests_on)를 우리 목록의 IFC 대응 없는 관계로 두는 판단도 바뀌지 않는다.',
        '간섭 관계는 원 주장 #16-C25 보다 많은 것을 담는다. 양쪽은 IfcElement 또는 IfcSpatialElement 일 수 있고 [C13], ImpliedOrder 가 방향을 준다 [C14]. 두 공간 요소가 겹치면 겹친 부분을 InterferenceSpace 로 적는다 [C15]. 다만 "4.3 에서 공간 요소를 넣었다" 는 버전 이력은 변경 기록을 찾지 못했다 [C16]. 개념 페이지의 예는 도로 구간이 교량 구간 위를 지나는 것처럼 큰 시설 단위다 [C17].',
        { figure: 'F5' },
        '우리 말로 바꾸면, IFC 에서 방향을 정식으로 가진 연결 관계는 간섭의 ImpliedOrder 다. 그림 5(a)에서 A 가 원천이면 빼기는 A 에서 한다. 이것은 개구부가 벽을 뚫는 voids 의 방향과 같은 구조다. 공간끼리의 겹침(5b)은 우리 목록에 아직 이름이 없다. 실과 실이 겹치는 것은 지금 단계에서 오류로 볼 수도 있어, 결정 요청 3 으로 남긴다.',
        'IfcRelAggregates 는 전체–부분 관계이고 부분 사이에 순서가 없다고 적는다 [C18]. 파생이나 이력을 적는 속성은 없고, 변경 정보는 모든 객체가 상속하는 OwnerHistory 에만 있다 [C19]. 원 주장 #16-C26 과 같다.',
        { figure: 'F4' },
        '그래서 ADR-0012·0014 초안의 derived_from(파생·부모)은 IFC 에 대응이 없는 우리 정보로 남는다. 그림 4 처럼 IFC 로 내보낼 때는 S0 을 전체, S1·S2 를 부분으로 적을 수 있지만 "W5 로 쪼갰다" 는 이력은 빠진다.',
      ],
    },
    {
      title: '5. 면적: 바닥면적은 중심선, 전용면적은 외벽 내부선',
      body: [
        '건축법 시행령 제119조 제1항 제3호는 바닥면적을 "벽, 기둥, 그 밖에 이와 비슷한 구획의 중심선으로 둘러싸인 부분의 수평투영면적" 으로 정한다 [C20]. 구획이 없으면 지붕 끝에서 1m 후퇴한 선을 쓴다 [C21]. 원 주장 #15-C25 와 같다.',
        '공동주택의 **주거전용면적**, 곧 주거 용도로만 쓰는 면적은 주택법 시행규칙 제2조 제2호가 정하고, 기준선은 "외벽의 내부선" 이다 [C22]. 단독주택은 제119조의 바닥면적에서 몇 부분을 뺀다 [C23]. 조문에는 세대 사이 벽이나 세대 안 칸막이벽을 따로 다루는 문장이 없다 [C24].',
        { figure: 'F3' },
        '원 주장 #15-C26 은 "벽의 안쪽 면(안목 치수)을 기준으로 산정한다" 였다. 이 문장은 실마다 안목으로 재는 것(그림 3c)으로 읽힌다. 조문은 세대 전체를 외벽 내부선으로 잰다(그림 3b). 두 값은 세대 안 칸막이 몸체만큼 다르다. 예시 세대에서는 1.16㎡ 다. 그래서 판정은 다름이다.',
        '이 차이는 ADR-0016 초안을 뒤집지 않고 오히려 받친다. 실 윤곽의 원본이 축 윤곽(결정 1)이면 중심선 면적은 그대로 나오고, 외벽 내부선 면적과 실별 안목 면적은 벽 두께로 계산된다. 고칠 것은 결정 2 의 "안목 면적" 이 실 단위 값 하나라는 암시다. 세대 전용면적은 실 단위가 아니라 실들의 묶음(세대)에서 나오는 파생값이다. 세대는 원자 요소 목록 v1 밖이므로 결정 요청 2 로 남긴다.',
      ],
    },
    {
      title: '6. 가데: 구분은 원전에 있고, 축은 이번에도 확인하지 못했다',
      body: [
        '가데는 2권 6책 1장 첫머리에서 앞 책들이 다룬 건축의 요소(벽, 개구부, 볼트, 지붕)와 실·현관·복도·계단으로 짜는 구성을 나누고, 둘 사이에 전이가 필요하다고 쓴다 [C25]. 6책 제목이 "주거에서 구성의 요소" 다 [C26]. 원 주장 #3-C29 는 같다. 출처는 밴험의 서술(기억)에서 가데 원전으로 바뀐다.',
        '보자르 구성에서 축과 파르티가 배치를 통제했다는 원 주장 #3-C30 은 이번에도 확인하지 못했다. 가데의 같은 장에는 axe 라는 말이 없고, 그는 구성은 가르칠 수 없다고 쓴다 [C27]. 2차 자료로 고른 학술 논문은 접속이 막혔다 [C28]. 등급은 추정 그대로 둔다.',
        '읽은 판본은 1909년 무렵의 신판이다 [C29]. 원 주장들은 초판 연도(1901–1904)를 썼는데, 쪽 번호가 판본마다 다를 수 있으므로 위치는 "신판 2권" 으로 적는다.',
        '우리 분류에서는 가데의 구분이 ADR-0005 의 물리 요소(벽, 개구부)와 공간 요소(실)의 구분과 거의 같은 자리에 있다. 다만 가데에게 현관·복도·계단은 실과 같은 층위의 "구성의 요소" 이고, 우리 원자 목록에서 계단은 범위 밖이다.',
      ],
    },
    {
      title: '7. 고칠 곳과 ADR 판정',
      body: [
        '아래 표는 원 주장을 쓰는 정의서 칸과 ADR 초안 문장이다. 이 카드는 공용 파일과 다른 카드 폴더를 고치지 않는다. 회의가 반영한다 [C2, C11, C22, C25].',
        {
          table: {
            caption: '표 2. 고칠 곳. 회의 PR 에서 반영할 목록이다.',
            head: ['어디', '무엇을', '근거'],
            rows: fixRows,
          },
        },
        { note: 'ADR 판정. ADR-0014: 결정 1~7 모두 유지. 결정 4(L·T 는 매개변수)는 원문과 같은 방식이다 [C4]. 감수할 점 문장만 고친다. ADR-0016: 결정 1·3 유지. 결정 2 의 "안목 면적" 을 실별 안목과 세대 전용(외벽 내부선)으로 나눠 적을지 결정 요청 2. 감수할 점 문장을 고친다 [C20, C22].' },
      ],
    },
  ],
  conclusion: [
    'L·T 접합의 IFC 값 조합은 원문 표에 있다 [C2]. 그래서 우리에게는 맞댐(abuts) 한 행을 IFC 로 내보내는 규칙이 이제 정해진 표가 된다. 남는 일은 끝나는 벽의 경로 방향을 접합점에서 시작하도록 맞추는 것과 L 에서 주어를 정하는 것 하나다.',
    '공동주택 전용면적은 세대의 외벽 내부선 기준이고 실별 안목과 다르다 [C22, C24]. 그래서 축 윤곽을 원본으로 두는 ADR-0016 은 더 단단해지지만, "안목 면적" 이라는 파생값은 실 단위와 세대 단위 둘로 나눠야 한다.',
    'IFC 일반 연결 관계에는 지지의 뜻이 없고 [C11], 분해 관계에는 이력이 없다 [C19]. 그래서 지지와 파생은 우리 목록의 고유 정보로 남는다. ADR-0014 의 결정은 바뀌지 않는다.',
    '남은 일은 보자르의 축·파르티를 2차 자료로 확인하는 것, 가데 1권 목차를 여는 것, 현행 법령을 국가법령정보센터 조문 화면에서 직접 확인하는 것이다.',
  ],
  figures: [F1, F2, F3, F4, F5],
  limitations: [
    'IFC 4.3 문서 페이지는 도구가 보관한 사본으로 읽었고, 페이지마다 "under development" 빌드 표기가 달랐다(4.3.2.20241204 ~ 20260617). 정식 판(IFC 4.3 ADD2 공식 배포본)과 문구가 다를 수 있다.',
    '법령은 국가법령정보센터 조문 화면을 직접 열지 않았다. 원문확인은 법제처 해석례의 "관계 법령" 란(2019·2020 기준)에 실린 조문이고, 현행 개정 표시는 민간 재게시본(2차자료)으로만 봤다. 국토교통부 정책 페이지는 접속 불가였다.',
    '가데 2권 PDF 는 앞부분 약 4만 자만 원문 텍스트로 받았고, 뒤는 도구의 요약이라 근거로 쓰지 않았다. 1권 본문 텍스트는 열지 못했다. 보자르 관련 2차 자료 후보(ACSA 2018 논문)와 국토교통부 페이지는 접속 불가(robots 확인 실패)였고, 우회하지 않았다.',
    'C9 의 "공간–공간 관계가 없다" 는 읽은 세 페이지 범위의 부재 확인이다. IFC 스키마 전체를 훑은 것은 아니다.',
  ],
  next: [
    '맞댐 L 에서 주어(Related)를 무엇으로 정하나: 액션 순서, 접합 우선순위, 경로 방향 (결정 요청 1).',
    '세대(실들의 묶음)를 언제, 어떤 요소로 들이나. 세대 전용면적 파생값의 자리 (결정 요청 2).',
    '공간끼리의 겹침을 오류로 볼 것인가, 간섭 관계로 기록할 것인가 (결정 요청 3).',
    '보자르 구성의 축·파르티: 2차 자료(드렉슬러 편 MoMA 도록 등)를 브라우저로 확인하는 카드.',
  ],
};

writeFileSync(join(here, 'data.json'), JSON.stringify(data, null, 2) + '\n');
console.log('data.json written', claims.length, 'claims', data.figures.length, 'figures');
