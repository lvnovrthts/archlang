---
id: EL-IfcWall-wall
version: 0.2.0
status: draft
owner: research
updated: 2026-12-10
category: physical
---

<!-- 12-06 회의(ADR-0005 초안): 물리·공간 요소는 액션이 만든 결과물(인스턴스)이고, 질서 요소는 액션이 반응하는 조건(인스턴스)이다.
     통제의 방향은 항상 질서 → 실체다. 이 정의서는 엔진의 계약이므로 칸을 비우지 않는다. 모르면 `추정` 으로 쓴다. -->

# 요소 정의: 벽

파일 경로: `research/elements/EL-IfcWall-wall.md`
근거 보고서: `research/reports/2026-12-07-wall-opening-spec/` (R-2026-12-07-wall-opening-spec, 이슈 #13)

## v0.2 변경 (#31, 2026-12-10)
근거 보고서: `research/reports/2026-12-10-definitions-v02/` (R-2026-12-10-definitions-v02). "작업 가설 H-31-n" 은 회의가 아직 정하지 않아 결정 요청(그 보고서 `decisions.md`)의 추천안을 넣은 값이다. 다르게 정해지면 그 칸만 고친다.

| 칸 | v0.1 | v0.2 | 근거 |
|---|---|---|---|
| material_group | 없음 | concrete 등, 기본 concrete | G4, ADR-0017 결정 1 (12-09 회의), R-2026-12-10-definitions-v02 C2·C3 |
| priority | 없음 | 50 (칸막이도 50), 맞댐 관계가 덮어씀 | G4, ADR-0017 결정 2 + 작업 가설 H-31-1, C24 |
| height → top_ref·top_offset | 아래 레벨에서 위 레벨까지(가설) | 위끝 = 바로 위 수평 부재 아랫면 + 0 | G12, ADR-0018 결정 1 (12-09 회의), C5·C14 |
| path 끝·접합 정리 | 윤곽 단계에서 정리 | 교점 끝, 같은 재료군 합침, 다르면 우선순위 | G3, ADR-0017 결정 3, C4 |
| path 방향 | 규칙 없음 | 자유 + 생성 기본값 + 뒤집기 규칙 | G5, 작업 가설 H-31-2, C16·C39 |
| 관계 | 맞댐: 벽 | 맞댐: 벽·기둥, 지지: 슬래브·보 | ADR-0017 결정 4, ADR-0018 |

## 1. IFC 대응
- 엔터티: `IfcWall` (IFC 4.3.2, IFC4X3_ADD2). 공간을 경계 짓거나 나누는 수직 구조물이며 하중 지지는 필수가 아니다. 근거: R-2026-12-07-wall-opening-spec C1, R-2026-12-07-ifc-elements-relations C64
- PredefinedType: `IfcWallTypeEnum` — STANDARD, PARTITIONING(칸막이), SHEAR, SOLIDWALL, PARAPET, RETAININGWALL, MOVABLE, ELEMENTEDWALL, PLUMBINGWALL, POLYGONAL, WAVEWALL, USERDEFINED, NOTDEFINED. 근거: C8(2차자료, #4 C67)
- 직접 속성은 PredefinedType 하나뿐이다. 높이·두께는 속성이 아니라 몸체 형상과 `Qto_WallBaseQuantities`(Length, Width=두께, Height)에만 있다. 근거: C4, C5
- 함께 쓰는 속성 집합: `Pset_WallCommon`(IsExternal, LoadBearing, ExtendToStructure 등). 근거: C7
- 출처: https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcWall.htm (원문확인, 6.1.3.41)

## 2. 정의
층 사이에 세운 일정 두께의 수직 판으로, 공간을 나누거나 경계 짓는 물리 요소다. 경로(축 곡선) 하나와 두께·높이로 정해진다.
기둥(점 모양 수직 부재), 난간(얇은 틀 조립체), 커튼월(조립체), 경사 벽·두께가 변하는 벽은 이 정의에 들지 않는다(범위 밖 또는 다른 요소).

## 3. 도면 표현 규칙
근거: R-2026-12-07-wall-opening-spec C32~C36, #5 보고서 R-2026-12-07-line-hierarchy `[표 · 벽]`·`[교차부]`. 굵기 등급은 ISO 128-23의 가는(0.25)/굵은(0.5)/아주 굵은(1.0) mm.

| 뷰 | 절단 여부 | 표현 | 선 두께 등급 |
|---|---|---|---|
| 평면 | 절단 | 두 평행 외곽선 + 포셰(채움). 채움이 없으면 아주 굵은 실선. 같은 재료의 L·T·X 교차는 하나의 윤곽으로 합치고 교차선을 긋지 않는다 | 굵은(0.5) · role `cut` |
| 평면 | 비절단(너머: 절단면 아래 낮은 벽) | 외곽 실선, 단차가 클수록 굵게 | 가는~중간 · role `beyond` |
| 평면 | 머리 위(절단면 위 하향 벽·상인방) | D-002 결정 전까지 숨은선 + 라벨 "(위)" | 가는(0.25) · role `hidden` |
| 평면 | 숨김(바닥 아래, 다른 요소 뒤) | 가는 파선 | 가는(0.25) · role `hidden` |
| 단면 | 절단 | 굵은 외곽 + 포셰. 같은 재료의 슬래브와 만나면 윤곽을 합친다 | 굵은(0.5) · role `cut` |
| 단면 | 너머 | 실선, 멀수록 가늘게 | 가는~중간 · role `beyond` |
| 입면 | - | 외곽 실선(윤곽 강조), 개구부 윤곽은 가는 실선, 지반선은 가장 굵게 | 중간 · role `beyond`, 지반선 `cut` |

## 4. 3D 표현
- 기하: 경로(축 곡선)를 정렬 오프셋만큼 옮긴 평면 윤곽(두께 일정)을 바닥 높이에서 위끝(top_ref 아랫면 + top_offset)까지 수직 돌출한 솔리드. 벽 접합(L·T·X)은 윤곽 단계에서 정리하고(v0.2 정리 규칙은 아래), 개구부는 뚫기 관계로 이 솔리드에서 뺀다(불리언 차집합). IFC 의 Axis(2D 열린 곡선) + Body(SweptSolid) 구성과 같다. 근거: C2, C3, C15
- 파라미터:

| 이름 | 단위 | 범위 | 기본값 |
|---|---|---|---|
| path (경로) | m, 점 목록 | 열린 폴리라인(직선 구간 1개 이상). 곡선 벽은 원호 구간(IFC 는 IfcCircle 기반). 끝점은 축 교점(맞댐이 있으면 정리 전 값, ADR-0017 결정 3). 방향은 자유(IFC 와 같음, R-2026-12-10-definitions-v02 C39) | 없음(필수). 생성 기본 방향: 외벽은 반시계(실을 왼쪽에), 내벽은 좌표가 커지는 쪽(남 → 북, 서 → 동) (작업 가설 H-31-2) |
| thickness (두께) | m | 0.1~0.4 (추정, C39) | 0.2 (추정) |
| height (높이) | m, 파생 | 2.4~6.0 (추정) | 직접 쓰지 않는다. 위끝 − 바닥. 위끝 = top_ref 의 아랫면 + top_offset (v0.2, G12, ADR-0018 결정 1, R-2026-12-10-definitions-v02 C5) |
| top_ref (위끝 기준) | 요소 ID, 파생 | 바로 위에 얹히는 수평 부재: 경로를 덮는 보가 있으면 보, 없으면 위 레벨의 슬래브, 둘 다 없으면 위 레벨(높이 그대로) | 파생 (v0.2, ADR-0018 결정 1·2) |
| top_offset (위끝 오프셋) | m | -1.0~1.0 (추정) | 0 (v0.2. 0이 아니면 허리벽·띠창 위 벽 등) |
| material_group (재료군) | 열거 | concrete / masonry / steel / wood / gypsum / glass / other. IFC 로 낼 때 IfcMaterial.Category 꼴 이름(추정, R-2026-12-10-definitions-v02 C35) | concrete (v0.2, G4, ADR-0017 결정 1. 기본값 자체는 작업 가설 H-31-1) |
| priority (접합 우선순위 기본값) | 정수 | 0~100. IFC IfcMaterialLayer.Priority 의 요소 하나짜리 꼴. 맞댐 관계의 priorities 가 접합마다 덮어쓴다(IfcRelConnectsPathElements Relating/RelatedPriorities, R-2026-12-10-definitions-v02 C24) | 50, 칸막이도 50 (작업 가설 H-31-1) |
| base_offset (바닥 오프셋) | m | -0.5~0.5 (추정) | 0 (바닥 레벨에 맞춤) |
| justification (정렬) | 열거 | 중심 / 왼쪽 면 / 오른쪽 면 (경로 진행 방향 기준) | 중심 (추정) |
| offset (축-면 거리) | m | -thickness~thickness | justification 에서 계산. IFC 로 낼 때는 IfcMaterialLayerSetUsage.OffsetFromReferenceLine 에 해당(C6) |
| kind (종류) | 열거 | IfcWallTypeEnum 의 부분집합: STANDARD / PARTITIONING / SHEAR / PARAPET | STANDARD |
| is_external, load_bearing | 불리언 | Pset_WallCommon 과 같음(C7) | false / false (추정) |

- 접합 정리 규칙(v0.2, G3·G4, ADR-0017 결정 3, R-2026-12-10-definitions-v02 C4, 그림 5): 경로 끝은 축 교점. 맞댄 두 요소의 material_group 이 같으면 끝나는 쪽을 상대 기준선 너머 반두께까지 늘려 합친다(포셰 하나). 다르면 priority 가 낮은 쪽을 높은 쪽 면에서 자른다. 값이 같으면 이어지는 쪽(IFC T 접합의 Relating, ATPATH)이 이긴다(작업 가설 H-31-1, C26). 연귀는 v0 에서 뺀다.
- 경로 뒤집기(v0.2, 작업 가설 H-31-2): 경로를 뒤집는 액션은 justification(왼쪽 ↔ 오른쪽), 붙은 개구부 s(→ 길이 − s − width), 채움의 facing·hand 를 함께 바꾼다. 그래서 같은 벽을 어느 방향으로 적어도 도면은 같다.

## 4-1. 통제 (어떤 질서 요소에 맞춰지나)
- 축·격자: 경로가 축선(격자 축) 위에 놓이거나 축에서 일정 거리 떨어져 놓인다. justification 이 "축이 벽의 어디를 지나는가"를 정한다. 근거: C2, #4 해석 `[대응표] 축/격자`
- 레벨과 수평 부재: 벽의 바닥은 아래 레벨에, 위끝은 바로 위에 얹히는 수평 부재(보 → 슬래브 → 위 레벨)의 아랫면에 맞춰진다(v0.2, ADR-0018 결정 1, 12-09 회의). 높이는 레벨 → 수평 부재 → 벽으로 흐른다. IFC 는 벽 높이를 속성으로 두지 않고 레벨에 맞추라는 규칙도 없으므로(C4, #4 C22~C28) 우리 규칙이다. Pset_WallCommon.ExtendToStructure(C7)는 이 규칙으로 늘 참이 되는 값으로 내보낸다(추정).
- 벽은 개구부를 통제한다: 개구부의 위치(경로 위 거리)와 깊이(=두께)가 벽에 묶인다. 이는 질서 → 실체가 아니라 숙주 → 손님 의존이다(보고서 해석 `[통제 방향 주의]`).

## 4-2. 생성 액션
| 액션 | 부류 | 출발점 | 함께 생기는 것 |
|---|---|---|---|
| 벽을 세운다 | 실체 | 물리 | 공간이 나뉜다(벽 양쪽에 경계가 생겨 실이 닫히거나 갈린다) |
| 방을 만든다 | 실체 | 공간 | 실의 경계를 따라 벽이 생긴다(ADR-0005 결정 5) |
| 벽을 옮긴다 / 두께를 바꾼다 | 실체(변경) | 물리 | 붙은 개구부·채움이 따라가고, 양쪽 실의 경계가 다시 계산된다 |
| 축에서 벽을 읽어낸다 | 질서(읽어내기)의 역방향 | - | 평행한 벽 무리에서 축을 찾는다(역설계 첫 단계) |

## 5. 관계
| 관계 | 상대 요소 | 도면에서 | 실제로 |
|---|---|---|---|
| 맞댐 | 벽·기둥 | L·T·X 교차: material_group 이 같으면 윤곽을 합쳐 교차선 없음, 다르면 경계선을 남기고 priority 높은 쪽이 낮은 쪽을 자른다(v0.2, ADR-0017. 벽–기둥 추가) | `IfcRelConnectsPathElements`(경로의 시작·중간·끝 연결, C30). IfcConnectionTypeEnum 표 6.1.2.7.D: L (ATSTART,ATSTART)·(ATEND,ATSTART), T (ATPATH,ATSTART). 이어지는 벽이 Relating, 끝나는 벽이 Related(#30 원문확인) |
| 뚫기 | 개구부 | 벽 띠가 끊긴다 | `IfcRelVoidsElement` 1:1, 벽 솔리드에서 개구부 솔리드를 뺀다(C15) |
| 지지(얹힘) | 슬래브·보 | 단면에서 슬래브·보 띠가 벽 띠 위에 얹힌다. 위끝 = 그 아랫면이라 겹치지 않는다(v0.2) | 관계 목록 지지(ADR-0014 결정 6). 하중 흐름은 IFC 건축 모델에 없다(R-2026-12-10-definitions-v02 C34) |
| 경계 | 실 | 벽의 안쪽 면이 실의 윤곽선이 된다 | `IfcRelSpaceBoundary`(물리 경계, C31) |
| 정렬 | 축·격자 | 일점쇄선 축과 벽 중심(또는 면)이 겹친다 | `IfcGridPlacement`·`IfcRelPositions`(#4 C44~C47) |
| 포함 | 층 | 층 평면도에 그려진다 | `IfcRelContainedInSpatialStructure`(#4 C24) |

## 5-1. 역설계 단서
- 평면: 일정 간격(0.1~0.4m)의 평행한 절단선 두 줄이 길게 이어지고 그 사이가 포셰·해치로 채워진 띠 → 벽. 띠의 중심선이 경로 후보다(F1).
- 띠가 다른 띠와 이어져 하나의 윤곽이 되면(L·T·X) 같은 재료의 맞댄 벽, 경계선이 남으면 재료가 다른 벽.
- 띠가 끊기고 양 끝이 마구리 선(잼)으로 닫혀 있으면 그 자리는 벽의 끝이 아니라 개구부일 가능성이 크다. 끊긴 자리 안에 표시가 있으면 개구부(→ 개구부 정의서의 단서로 넘긴다).
- 여러 벽의 중심선이 한 직선 위에 있거나 같은 간격으로 반복되면 축·격자를 읽어낸다(질서 읽어내기).
- 단면: 아래 슬래브 윗면에서 위 슬래브 아랫면까지 이어지는 수직 절단 띠 → 벽, 그 높이 → 레벨 간격 후보.
- 근거: 보고서 해석 `[역설계 단서]`, C32·C33. 단서 자체는 실제 도면으로 검증하지 않았다(추정).

## 6. 기술자(형용사) 후보
- 두꺼운/얇은(thickness), 높은/낮은(height, 허리벽), 내력/비내력(load_bearing), 외부/내부(is_external), 곧은/굽은(경로), 막힌/뚫린(개구부 수와 면적 비)

## 7. 참조 도판
| 출처 | 도판 | 등급 | 메모 |
|---|---|---|---|
| R-2026-12-07-wall-opening-spec | F1 평면(L·T 교차와 네 요소) | - | 우리 폴리곤 |
| R-2026-12-07-wall-opening-spec | F2 액소노메트릭(세운다 → 뚫는다 → 채운다) | - | 우리 폴리곤 |
| IFC 4.3.2 IfcRelConnectsPathElements | 도해 6.1.3.28.B(T형)·C(L형) | 원문확인(캡션만) | C30, 도판을 옮기지 않음 |
| R-2026-12-07-line-hierarchy | F2 교차부 정리 | - | #5 카드, 머지 전 |

## 8. 기준 예제
- (초안, 승인 전) 길이 10m, 두께 0.2m, 높이 = 레벨 0.0 ~ 레벨 +3.0 의 직선 벽 하나와 그 중앙에서 T로 맞댄 칸막이벽. 평면 절단 결과가 F1 의 T 교차처럼 하나의 윤곽이 되어야 한다. 기준 예제는 `spec/golden/`(A등급)에 사람이 승인해 넣는다.

## 9. 열린 질문
- 벽 높이의 원본은 레벨인가 값인가(D-001 대기). 위끝이 위 슬래브 아랫면에 닿는가(ExtendToStructure, C7)를 매개변수로 둘 것인가.
- justification 을 IFC 재료층 오프셋(C6)과 어떻게 대응시키나. 층 구성이 범위 밖인 지금은 "축-면 거리" 하나로 충분한가.
- 곡선 벽과 두께가 변하는 벽은 이번 계약에 넣지 않았다. 넣을 때 경로 매개변수 s(거리)의 정의가 바뀌는가.
- 맞댐 관계의 재료군·우선순위(#5 결정 요청 초안 2)를 벽의 속성으로 둘지 관계의 속성으로 둘지. → 12-09 회의: 재료군은 요소 속성, 우선순위는 맞댐 관계(ADR-0017 초안). **v0.2 에 반영(#31)**: 요소 기본값 + 관계 덮어쓰기. 기본값 숫자는 작업 가설 H-31-1.
- (v0.2) 벽을 층(구체·단열·마감)으로 나누면 priority 를 층 단위(IfcMaterialLayer.Priority)로 내려야 한다. 지금은 범위 밖.
- (v0.2) IfcRelInterferesElements 의 ImpliedOrder(Relating 에서 Related 를 뺀다, R-2026-12-10-definitions-v02 C27)를 맞댐 정리의 IFC 짝으로 쓸지, 접합을 실현하는 부재(IfcRelConnectsWithRealizingElements)를 들일지.
- 벽 → 개구부 의존을 "통제"라 부를지(보고서 해석 `[통제 방향 주의]`).
- (#17 G3, v0.2 에서 닫힘: ADR-0017 결정 3) 경로의 끝이 축 교점인가 상대 벽의 면인가, L·T 접합에서 몸체를 얼마나 늘리거나 자르는가(연장 합침 / 맞댐 / 연귀). "윤곽 단계에서 정리"만으로는 모서리 모양이 정해지지 않는다. 근거: R-2026-12-09-plan-from-spec C15, 그림 5, 결정 요청 1.
- (#17 G4, v0.2 에서 닫힘: material_group·priority 칸) 파라미터 표에 재료군 칸이 없어 "같은 재료면 합친다"를 판단할 값이 없다. 재료군을 벽 속성으로 둘지 맞댐 관계의 매개변수로 둘지. 근거: R-2026-12-09-plan-from-spec C18, 결정 요청 1.
- (#17 G5, v0.2 작업 가설 H-31-2: 방향 자유 + 생성 기본값 + 뒤집기 규칙. #32 가 실 반대편을 들이면 facing 을 실 ID 로 적는 안을 다시 본다) 경로 방향 규칙이 없는데 justification(왼쪽·오른쪽 면), 개구부 s, 문·창 facing 이 경로 방향에 기댄다. 근거: R-2026-12-09-plan-from-spec C21, 그림 7 (d), 결정 요청 3.

## 범위 밖
- 벽체 구성(층), 조명, 배관·전기, 경사 슬래브·램프·스킵 플로어 (12-06 회의)
- 커튼월, 경사·두께가 변하는 벽, 벽 마감
