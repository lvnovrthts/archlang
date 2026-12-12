---
id: EL-IfcWindow-window
version: 0.4.0
status: draft
owner: research
updated: 2026-12-12
category: physical
---

<!-- 12-06 회의(ADR-0005 초안): 물리·공간 요소는 액션이 만든 결과물(인스턴스)이고, 질서 요소는 액션이 반응하는 조건(인스턴스)이다.
     통제의 방향은 항상 질서 → 실체다. 이 정의서는 엔진의 계약이므로 칸을 비우지 않는다. 모르면 `추정` 으로 쓴다. -->

# 요소 정의: 창

파일 경로: `research/elements/EL-IfcWindow-window.md`
근거 보고서: `research/reports/2026-12-07-wall-opening-spec/` (R-2026-12-07-wall-opening-spec, 이슈 #13)

## v0.4 변경 (#46, 2026-12-12)
근거 보고서: `research/reports/2026-12-12-definitions-v04/` (R-2026-12-12-definitions-v04). 12-11 회의 결정(ADR-0024~0029 초안, 머지 전)을 반영했다. "작업 가설 H-46-n" 은 그 보고서 `decisions.md` 결정 요청의 추천안이다. 다르게 정해지면 그 칸만 고친다. 근거의 Cn 은 그 보고서의 주장 번호다.

| 칸 | v0.2 | v0.4 | 근거 |
|---|---|---|---|
| pane (새 칸) | 없음 | **flat / curved**, 기본 flat. 곡선 벽 위에서 flat = 현 위 평평한 판(평행 잼, 숙주 개구부 폭 = 현), curved = 숙주를 따라 굽은 판(방사 잼, 폭 = 축 호 길이). flat 판이 벽 두께를 넘으면 경고. 직선 벽에서는 둘이 같다 | #40 G30 닫힘, ADR-0025 결정 2, R-2026-12-12-definitions-v04 C5 |
| frame_position | 가운데(추정) | 같음. 곡선 벽 위 flat 판이면 현 가운데를 벽 축에(작업 가설 H-46-5) | #40 G30, C5·C31 |
| width·height (상속) | 숙주 개구부에서 상속 | 같음. 숙주 개구부 width 의 뜻(현 / 축 호 길이)을 pane 이 정한다 | ADR-0025 결정 2, C5 |

## v0.2 변경 (#31, 2026-12-10)
근거 보고서: `research/reports/2026-12-10-definitions-v02/` (R-2026-12-10-definitions-v02). "작업 가설 H-31-n" 은 회의가 아직 정하지 않아 결정 요청(그 보고서 `decisions.md`)의 추천안을 넣은 값이다. 다르게 정해지면 그 칸만 고친다.

| 칸 | v0.1 | v0.2 | 근거 |
|---|---|---|---|
| glass_lines | 없음(§3 "1~2줄") | 1 | G8, 작업 가설 H-31-4, R-2026-12-10-definitions-v02 C22 |
| sill_board | 없음(§3 표현만) | 바깥 0.08, 안 0.05, 양옆 0.05, 두께 0.03 | G8, 작업 가설 H-31-4, C22·C36 |

## 1. IFC 대응
- 엔터티: `IfcWindow` (IFC 4.3.2). 자연광과 신선한 공기를 들이는 요소. 근거: R-2026-12-07-ifc-elements-relations C19
- PredefinedType: `IfcWindowTypeEnum` — WINDOW(벽 개구부), SKYLIGHT, LIGHTDOME(지붕 슬래브), USERDEFINED, NOTDEFINED. 이번 계약은 WINDOW 만. 근거: #4 C21
- 속성: OverallHeight·OverallWidth(선택, 생략하면 끼워진 개구부의 형상에서 취함), PartitioningType(`IfcWindowTypePartitioningEnum`: SINGLE_PANEL, DOUBLE_PANEL_HORIZONTAL·VERTICAL, TRIPLE_PANEL_* 7종). 근거: R-2026-12-07-wall-opening-spec C18, C22
- 여는 방향: 국소 배치 +Y 쪽. 옆으로 여는 패널의 경첩 쪽은 OperationType(패널 속성)이 정한다. 근거: C20
- 틀: 틀 깊이(LiningDepth)와 벽 두께 방향 위치(LiningOffset, 국소 y축)는 `IfcWindowLiningProperties`(폐지 예정) / `Pset_WindowLiningProperties` 에 있다. 근거: C23
- 관계: 개구부와 `IfcRelFillsElement`. 개구부를 채우면 배치는 개구부에 상대적이다. 근거: C16, C17, C19
- 수량: `Qto_WindowBaseQuantities`(Width, Height, Perimeter, Area). 근거: C29
- 출처: https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcWindow.htm (원문확인, 6.1.3.44)

## 2. 정의
벽의 개구부를 "채워" 빛과 시선(선택적으로 환기)을 통하게 하고 사람의 통행은 막는 채움 요소다. 이번 계약에서 창은 항상 숙주 개구부 하나를 가진다.
개구부 자체(보이드), 커튼월의 유리 패널, 천창(슬래브 개구부의 채움)은 이번 정의에 들지 않는다.

## 3. 도면 표현 규칙
근거: C34, C36, #5 `[표 · 창]`.

| 뷰 | 절단 여부 | 표현 | 선 두께 등급 |
|---|---|---|---|
| 평면 | 절단(하단 < 절단 높이 < 머리) | 잼에 붙은 틀(얇은 사각형, 포셰 없음) + 유리 가는 실선 1~2줄. 바깥·안쪽 창대는 절단면 아래라 가는 실선(너머) | 틀 굵은~중간 · `opening` / 유리 가는 · `opening` / 창대 가는 · `beyond` |
| 평면 | 비절단(높은 창: 하단 > 절단 높이) | 벽 포셰가 이어지고 창은 그리지 않거나 숨은선 "(위)" | 가는 · `hidden` |
| 단면 | 절단 | 틀·유리 가는~중간 실선, 포셰 없음. 위아래 벽 조각은 벽의 `cut` | 가는~중간 · `opening` |
| 입면 | - | 바깥 선 = 개구부 윤곽, 안쪽 선 = 틀, 멀리온·트랜섬 선, 여닫이 방향은 파선 삼각형(꼭짓점이 경첩 쪽) | 틀 중간 · `opening` / 방향 표시 가는 파선 · `hidden` |

## 4. 3D 표현
- 기하: 숙주 개구부의 윤곽(폭 × 높이) 안에, 벽 두께 방향 위치(frame_position)에 놓인 틀(깊이 frame_depth)과 유리 판. 매개변수 생성은 IFC 의 Profile 표현(XZ 평면의 닫힌 사각형)에서 틀과 패널을 만드는 방식과 같다. 근거: C21, C23
- 파라미터:

| 이름 | 단위 | 범위 | 기본값 |
|---|---|---|---|
| host_opening (숙주 개구부) | 요소 ID | 개구부 하나 (채움 없는 개구부여야 함) | 없음(필수) |
| width, height | m | 숙주 개구부의 width·height 에서 상속. 직접 쓰지 않는다 | 상속 (추천안, 결정 요청 1) |
| clearance (틈) | m | 0~0.03 | 0 (추정. 추상 층위에서는 개구부 = 창 크기) |
| partitioning (분할) | 열거 | IfcWindowTypePartitioningEnum: SINGLE_PANEL / DOUBLE_PANEL_VERTICAL / DOUBLE_PANEL_HORIZONTAL / TRIPLE_PANEL_* | SINGLE_PANEL |
| operation (작동, 패널마다) | 열거 | 고정 / 옆여닫이 / 위·아래여닫이 / 미서기 / 오르내리기 (IFC 패널 OperationType 에 대응, 값 목록은 이번에 열지 않음 → 추정) | 고정 (추정) |
| hinge_side (경첩 쪽, 옆여닫이일 때) | 열거 | 왼쪽 / 오른쪽 (+Y 쪽을 바라볼 때) | 왼쪽 (추정) |
| facing (여는 쪽 = 국소 +Y) | 열거 | 벽의 왼쪽 면 / 오른쪽 면 (= 어느 실 쪽으로 여나) | 안쪽 실 (추정) |
| frame_depth (틀 깊이) | m | 0.05~0.2 (추정) | 0.07 (추정) |
| frame_position (벽 두께 방향 위치) | 열거 또는 m | 바깥 면 / 가운데 / 안쪽 면, 또는 벽 축에서 거리 | 가운데 (추정) |
| pane (판 모양) | 열거 | flat(현 위 평평한 판, 평행 잼) / curved(숙주 곡선을 따름, 방사 잼). 곡선 벽 위에서만 뜻이 다르다. flat 판(틀 깊이 포함)이 벽 두께를 넘으면 경고. 곡선 벽 위 flat 판의 위치는 현 가운데를 벽 축에(작업 가설 H-46-5) | flat (v0.4, ADR-0025 결정 2) |
| sill, s | m | 숙주 개구부에서 상속 | 상속 |
| glass_lines (평면 유리선 수) | 정수 | 1~2 | 1 (v0.2, G8, 작업 가설 H-31-4) |
| sill_board (창대, 도면용) | m | {outside 바깥 내밂, inside 안 내밂, overhang 양옆, thickness 두께}. IFC 창 틀 속성에 짝이 없는 도면용 칸(추정, R-2026-12-10-definitions-v02 C36) | {0.08, 0.05, 0.05, 0.03} (v0.2, G8, 작업 가설 H-31-4. #17·#29 값) |

## 4-1. 통제 (어떤 질서 요소에 맞춰지나)
- 숙주 개구부가 창을 통제한다: 위치(s, sill)와 크기(width, height)를 개구부에서 상속한다. IFC 에서도 폭·높이를 생략하면 개구부 형상에서 취하고 배치는 개구부에 상대적이다(C18, C19). 질서 요소와는 직접 묶이지 않고 벽 → 개구부를 거쳐 축·레벨에 간접으로 묶인다.
- 창대 높이(sill)는 레벨 기준이다(개구부를 거쳐, D-001 가설).
- 여러 창의 멀리온 간격을 격자에 맞추는 규칙은 이번 계약에 없다(열린 질문).

## 4-2. 생성 액션
| 액션 | 부류 | 출발점 | 함께 생기는 것 |
|---|---|---|---|
| 창을 채운다 (개구부에 창을 끼운다) | 실체 | 물리 | 개구부로 연결된 두 공간의 관계가 "보이되 지나갈 수 없음"으로 바뀐다. 외벽이면 실에 빛이 든다 |
| 창을 바꾼다 (분할·작동 변경) | 실체(변경) | 물리 | 개구부는 그대로. 채움 하나만 바뀐다 |
| 창을 뺀다 | 실체(변경) | 물리 | 개구부가 빈 개구부로 돌아간다 |
| 개구부를 뚫고 창을 채운다 | 복합 액션 | 물리 | 위 두 액션의 순서 묶음(F2 2 → 3) |

## 5. 관계
| 관계 | 상대 요소 | 도면에서 | 실제로 |
|---|---|---|---|
| 채우기 | 개구부 | 끊긴 벽 자리 안의 틀 + 유리선 | `IfcRelFillsElement`(C16, C17). 배치는 개구부에 상대(C19) |
| 경계(간접) | 실 | 유리선이 실 윤곽의 일부처럼 보인다 | 실의 경계는 벽·개구부가 주고, 창은 IfcRelSpaceBoundary 에 따로 올 수 있다(추정) |
| 포함 | 층 | 층 평면에 그려진다 | 개구부를 채워도 `IfcRelContainedInSpatialStructure` 는 따로 필요(C26과 같은 규칙, 창 페이지도 같음) |

## 5-1. 역설계 단서
- 평면: 벽 포셰가 끊긴 자리 안에 벽과 나란한 얇은 평행선 2~3줄(유리·틀)이 있고 잼에 작은 틀 사각형이 붙는다 → 창. 바깥쪽에 끊긴 폭보다 조금 긴 가는 선이 있으면 창대(F1, F3 (b)).
- 평면: 문짝 선·원호가 없다(문과 구분). 평행선이 두 겹으로 어긋나 겹치면 미서기창(추정).
- 입면: 벽면 안의 닫힌 사각형이 바닥에서 떨어져 있고(하단 > 0) 안쪽에 틀 선과 파선 삼각형(여닫이 방향)이 있다 → 창(F4 (b)). 삼각형 꼭짓점 쪽이 경첩 쪽.
- 단면: 벽 절단 띠가 하단~머리 사이에서 끊기고 그 사이에 얇은 틀·유리선 → 창, 하단 높이 = sill.
- 근거: C34, C36. 실제 도면으로 검증하지 않았다(추정).

## 6. 기술자(형용사) 후보
- 큰/작은, 가로로 긴/세로로 긴(비례), 높은/낮은(sill), 여닫는/고정된(operation), 나뉜/통짜(partitioning), 깊이 들어간/면에 붙은(frame_position)

## 7. 참조 도판
| 출처 | 도판 | 등급 | 메모 |
|---|---|---|---|
| R-2026-12-07-wall-opening-spec | F1 평면 창(채움), F2 3단계, F3 (b), F4 (b) | - | 우리 폴리곤 |
| IFC 4.3.2 IfcWindowTypePartitioningEnum | 도해 6.1.2.24.A~I | 원문확인(목록만) | C22, 도판을 옮기지 않음 |

## 8. 기준 예제
- (초안, 승인 전) 벽(두께 0.2) 개구부 s=1.0, width=1.2, height=1.2, sill=0.9 에 SINGLE_PANEL 고정창, 틀 가운데. 평면은 F3 (b), 입면은 F4 (b)와 같아야 한다.

## 9. 열린 질문
- (v0.4) 창 모양에 따라 벽면이나 인방을 처리하는 방식이 바뀔 수 있다(책임자 메모, ADR-0025 결정 3). 입면·창 리서치에서 다시 본다.
- (v0.4) IFC 로 낼 때 curved 판을 어떻게 적나. IfcWindow 에 판 곡률을 적는 직접 속성은 없다고 기억한다(추정, R-2026-12-12-definitions-v04 C30).
- 크기의 원본은 개구부인가 창인가(결정 요청 1). 창 크기를 바꾸면 개구부가 따라가야 하나.
- 개구부 없는 창(독립 창, 커튼월 패널)을 허용하나(결정 요청 2, C19).
- 패널 작동(OperationType) 값 목록: IfcWindowPanelOperationEnum 을 이번에 열지 않았다(추정).
- 틀 위치(frame_position)를 IFC 의 LiningOffset(국소 y, C23)과 어떻게 대응시키나. IfcWindowLiningProperties 가 폐지 예정이라 Pset 쪽으로 낼지.
- 여닫이 방향 표기(입면 파선 삼각형)의 꼭짓점 관례가 나라마다 같은가(IfcDoor 페이지의 미국·DIN 대응표 참고, C25).

## 범위 밖
- 벽체 구성(층), 조명, 배관·전기, 경사 슬래브·램프·스킵 플로어 (12-06 회의)
- 천창(SKYLIGHT, LIGHTDOME), 커튼월, 유리·틀 재료와 성능값(Pset_WindowCommon 의 단열·기밀)
