---
id: EL-IfcDoor-door
version: 0.2.0
status: draft
owner: research
updated: 2026-12-10
category: physical
---

<!-- 12-06 회의(ADR-0005 초안): 물리·공간 요소는 액션이 만든 결과물(인스턴스)이고, 질서 요소는 액션이 반응하는 조건(인스턴스)이다.
     통제의 방향은 항상 질서 → 실체다. 이 정의서는 엔진의 계약이므로 칸을 비우지 않는다. 모르면 `추정` 으로 쓴다. -->

# 요소 정의: 문

파일 경로: `research/elements/EL-IfcDoor-door.md`
근거 보고서: `research/reports/2026-12-07-wall-opening-spec/` (R-2026-12-07-wall-opening-spec, 이슈 #13)

## v0.2 변경 (#31, 2026-12-10)
근거 보고서: `research/reports/2026-12-10-definitions-v02/` (R-2026-12-10-definitions-v02). "작업 가설 H-31-n" 은 회의가 아직 정하지 않아 결정 요청(그 보고서 `decisions.md`)의 추천안을 넣은 값이다. 다르게 정해지면 그 칸만 고친다.

| 칸 | v0.1 | v0.2 | 근거 |
|---|---|---|---|
| facing | 들어가는 실 쪽(추정) | 외부 ↔ 실: 실 쪽, 실 ↔ 실: 통행 깊이가 깊은 실 쪽 | G7, 작업 가설 H-31-3, R-2026-12-10-definitions-v02 C21·C33 |
| hand | 왼쪽(추정) | 왼쪽(IFC SINGLE_SWING_LEFT 꼴) | G7, 작업 가설 H-31-3 |
| pivot | 없음 | 여는 쪽 벽 면 | G7, 작업 가설 H-31-3 |
| open_angle | 평면 90, 3D 0 | 평면 90, 단면 90, 3D 0 | G14, 작업 가설 H-31-6, C17 |
| threshold | 없음(§3 표현만) | 두께 0(그리지 않음) | G8, 작업 가설 H-31-4, C36 |

## 1. IFC 대응
- 엔터티: `IfcDoor` (IFC 4.3.2). 사람·물건·동물·차량의 통제된 출입을 위한 요소. 근거: R-2026-12-07-ifc-elements-relations C15
- PredefinedType: `IfcDoorTypeEnum` — DOOR, GATE, TRAPDOOR(슬래브 개구부의 수평 문), BOOM_BARRIER, TURNSTILE, USERDEFINED, NOTDEFINED. 이번 계약은 DOOR 만. 근거: #4 C18
- 속성: OverallHeight·OverallWidth(선택, 생략하면 개구부 형상에서 취함), OperationType(`IfcDoorTypeOperationEnum`). 근거: R-2026-12-07-wall-opening-spec C24
- OperationType 값(USERDEFINED·NOTDEFINED 외 23개): SINGLE_SWING_LEFT·RIGHT, DOUBLE_DOOR_SINGLE_SWING, DOUBLE_DOOR_SINGLE_SWING_OPPOSITE_LEFT·RIGHT, DOUBLE_SWING_LEFT·RIGHT, DOUBLE_DOOR_DOUBLE_SWING, SLIDING_TO_LEFT·RIGHT, DOUBLE_DOOR_SLIDING, FOLDING_TO_LEFT·RIGHT, DOUBLE_DOOR_FOLDING, SWING_FIXED_LEFT·RIGHT, REVOLVING, REVOLVING_VERTICAL, ROLLINGUP, LIFTING_HORIZONTAL, LIFTING_VERTICAL_LEFT·RIGHT, DOUBLE_DOOR_LIFTING_VERTICAL. NOTDEFINED 는 "문틀만 있고 문짝 없는, 늘 열린 문"으로 설명된다. 근거: C27, C28
- 여는 방향과 손: 여닫이 문짝은 항상 국소 배치 +Y 쪽으로 열린다. 경첩 쪽(좌·우)은 OperationType 이 정한다(+Y를 바라볼 때). 미국·DIN 관례 대응표가 원문에 있다. 근거: C25, C27
- 관계·배치: 개구부와 `IfcRelFillsElement`, 배치는 개구부에 상대. 커튼월 같은 조립체 속 문은 조립체에 상대, 개구부 없는 문은 공간 구조에 상대. 근거: C16, C17, C26
- 수량: `Qto_DoorBaseQuantities`(Width, Height, Perimeter, Area). 근거: C29
- 출처: https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcDoor.htm (원문확인, 6.1.3.16), https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcDoorTypeOperationEnum.htm (원문확인, 6.1.2.11)

## 2. 정의
벽의 개구부를 "채워" 두 공간 사이의 통행을 열고 닫을 수 있게 하는 채움 요소다. 이번 계약에서 문은 항상 숙주 개구부 하나를 가지며, 개구부의 하단은 바닥(sill = 0)이다.
문 없는 통로(빈 개구부), 바닥 문(TRAPDOOR), 차단기·회전 출입구, 커튼월 속 문은 이번 정의에 들지 않는다.

## 3. 도면 표현 규칙
근거: C35(추정), C36, #5 `[표 · 문]`. 평면은 문짝을 "열린 상태"로 그리는 관례를 따른다(추정).

| 뷰 | 절단 여부 | 표현 | 선 두께 등급 |
|---|---|---|---|
| 평면 | 절단 | 여닫이: 경첩 잼에서 +Y 쪽으로 90° 열린 문짝(얇은 사각형) + 문 끝이 그리는 1/4 원호. 미닫이: 벽과 나란히 어긋난 문짝 선 + 이동 방향. 문턱은 가는 실선 | 문짝 중간 · `opening` / 궤적 가는 · `opening` |
| 평면 | 머리 위 | 문 머리(상인방)는 보통 그리지 않는다(추정). 그릴 때는 D-002 전까지 숨은선 "(위)" | 가는 · `hidden` |
| 단면 | 절단 | 틀·문짝 가는~중간 실선, 포셰 없음. 문 위 벽 조각은 벽의 `cut` | 가는~중간 · `opening` |
| 입면 | - | 바깥 선 = 개구부 윤곽(하단 = 바닥), 안쪽 = 틀·문짝, 여닫이 방향 파선 삼각형(꼭짓점이 경첩 쪽) | 틀 중간 · `opening` / 방향 가는 파선 · `hidden` |

## 4. 3D 표현
- 기하: 숙주 개구부 윤곽 안의 틀과 문짝 판. 문짝은 경첩 축(잼의 수직선)을 중심으로 회전하거나(여닫이) 벽과 나란히 이동한다(미닫이). 매개변수 생성은 IFC 의 Profile(XZ 평면 사각형)에서 만든다. 평면 기호(문짝 + 궤적)는 IFC 의 FootPrint 표현에 해당한다. 근거: C21, C25
- 파라미터:

| 이름 | 단위 | 범위 | 기본값 |
|---|---|---|---|
| host_opening (숙주 개구부) | 요소 ID | 하단(sill) = 0 인 개구부 하나 | 없음(필수) |
| width, height | m | 숙주 개구부에서 상속. 범위 폭 0.7~1.8, 높이 2.0~2.4 (추정, C37) | 상속 (개구부 기본 0.9 × 2.1, 추정) |
| operation (작동) | 열거 | 여닫이 외짝 / 여닫이 양짝 / 양방향(자재) / 미닫이 외짝 / 미닫이 양짝 / 접이 / 고정+여닫이 — IfcDoorTypeOperationEnum 의 부분집합 | 여닫이 외짝 (SINGLE_SWING_*) |
| hand (손, 경첩 쪽) | 열거 | 왼쪽 / 오른쪽 (+Y 쪽을 바라볼 때, IFC SINGLE_SWING_LEFT·RIGHT 와 같음, R-2026-12-10-definitions-v02 C33) | 왼쪽 (v0.2, G7, 작업 가설 H-31-3) |
| facing (여는 쪽 = 국소 +Y) | 열거 | 벽의 왼쪽 면 / 오른쪽 면 (= 어느 실로 열리나). 경로를 뒤집으면 함께 뒤집힌다 | 외부 ↔ 실 문: 실 쪽(안여닫이). 실 ↔ 실 문: 외부에서 통행 깊이가 깊은 실 쪽. 깊이 계산은 통행 가능 규칙(#32 G19)에 기댄다 (v0.2, G7, 작업 가설 H-31-3) |
| pivot (경첩 축 위치) | 열거 | 여는 쪽 벽 면 / 벽 가운데 / 반대쪽 면 | 여는 쪽 벽 면 (v0.2, G7, 작업 가설 H-31-3) |
| open_angle (그림용 열림 각) | ° | 0~180, 뷰 종류별 값 | 평면 90, 단면 90, 3D 0(닫힘) (v0.2, G14, 작업 가설 H-31-6) |
| threshold (문턱) | m | 두께 0~0.05 (추정). IFC 문 틀 속성 ThresholdThickness 꼴(추정, R-2026-12-10-definitions-v02 C36) | 두께 0 = 문턱 없음, 그리지 않음 (v0.2, G8, 작업 가설 H-31-4) |
| frame_depth, frame_position | m / 열거 | 창과 같음 | 벽 두께, 가운데 (추정) |

## 4-1. 통제 (어떤 질서 요소에 맞춰지나)
- 숙주 개구부가 문을 통제한다: 위치와 크기를 상속한다(C24, C26). 개구부 → 벽 → 축·레벨로 간접 통제된다.
- 레벨: 문 하단은 바닥 레벨과 같다(sill = 0, 개구부를 거쳐. D-001 가설).
- 여는 쪽(facing)은 공간 쪽 조건(어느 실이 안쪽인가, 동선 방향)에 맞춰질 수 있다. 이것을 질서 요소의 통제로 볼지는 열린 질문이다(추정).

## 4-2. 생성 액션
| 액션 | 부류 | 출발점 | 함께 생기는 것 |
|---|---|---|---|
| 문을 채운다 (개구부에 문을 단다) | 실체 | 물리 | 개구부로 연결된 두 공간 사이의 통행이 "열고 닫을 수 있음"으로 바뀐다. 문짝의 궤적만큼 바닥 영역이 점유된다 |
| 문을 뒤집는다 (손·여는 쪽 변경) | 실체(변경) | 물리 | 궤적이 다른 실로 옮겨 간다. 개구부는 그대로 |
| 문을 뺀다 | 실체(변경) | 물리 | 개구부가 빈 개구부(통로)로 돌아간다 |
| 개구부를 뚫고 문을 채운다 | 복합 액션 | 물리 | 벽에 문을 넣는 일이 관계 두 개(뚫기 + 채우기)로 기록된다(C16) |

## 5. 관계
| 관계 | 상대 요소 | 도면에서 | 실제로 |
|---|---|---|---|
| 채우기 | 개구부 | 끊긴 벽 자리에 문짝 + 궤적 | `IfcRelFillsElement`(C16, C17). 배치는 개구부에 상대(C26) |
| 연결(공간-공간) | 양쪽 실 | 문이 두 실을 잇는다 | 개구부의 가상 경계(C31)로 간접 기록(추정) |
| 점유 | 실 | 궤적(원호) 안은 가구를 두지 않는 영역 | 직접 대응 없음(추정) |
| 포함 | 층 | 층 평면에 그려진다 | 개구부를 채워도 `IfcRelContainedInSpatialStructure` 는 따로 필요(C26) |

## 5-1. 역설계 단서
- 평면: 벽 포셰가 끊긴 자리의 한쪽 잼에서 벽에 직교한 짧은 선(문짝)이 나오고, 그 끝에서 반대쪽 잼까지 1/4 원호가 있다 → 여닫이 문. 원호가 있는 쪽 = 여는 쪽(+Y), 문짝이 붙은 잼 = 경첩 쪽(F1, F3 (c)).
- 원호 두 개가 마주 보면 양짝 여닫이, 원호가 벽 양쪽에 있으면 양방향(자재) 문, 벽과 나란히 어긋난 평행선(겹침)이면 미닫이(추정).
- 끊긴 자리에 문짝·원호가 없고 숨은선 "(위)"만 있으면 문이 아니라 빈 개구부다. 틀(잼의 작은 사각형)만 있고 문짝이 없으면 "문짝 없는 문틀"(IfcDoor NOTDEFINED, C28)과 빈 개구부를 구분하기 어렵다(결정 요청 3).
- 입면: 바닥에서 시작하는(하단 = 0) 닫힌 사각형 + 파선 삼각형 → 문(F4 (c)). 하단 = 0 인데 틀·삼각형이 없으면 통로.
- 근거: C35(추정), C36. 실제 도면으로 검증하지 않았다.

## 6. 기술자(형용사) 후보
- 넓은/좁은, 높은/낮은, 외짝/양짝, 여닫는/미는/접는(operation), 안으로 열리는/밖으로 열리는(facing), 왼손/오른손(hand)

## 7. 참조 도판
| 출처 | 도판 | 등급 | 메모 |
|---|---|---|---|
| R-2026-12-07-wall-opening-spec | F1 평면 문(채움), F2 3단계, F3 (c), F4 (c) | - | 우리 폴리곤 |
| IFC 4.3.2 IfcDoorTypeOperationEnum | 도해 6.1.2.11.A~b | 원문확인(목록만) | C27, 도판을 옮기지 않음 |
| IFC 4.3.2 IfcDoor | 미국·DIN 손 대응표 | 원문확인(존재만) | C25, 표 내용은 옮기지 않음 |

## 8. 기준 예제
- (초안, 승인 전) 벽(두께 0.2) 개구부 s=2.0, width=0.9, height=2.1, sill=0 에 SINGLE_SWING_LEFT, 여는 쪽 = 벽의 위쪽 실. 평면은 F1 의 문(채움), 입면은 F4 (c)와 같아야 한다.

## 9. 열린 질문
- 크기의 원본(개구부 vs 문, 결정 요청 1). 문 폭을 법정 최소 유효폭에 맞추는 규칙은 유형 명세 쪽인가.
- 개구부 없는 문(커튼월 속 문, 독립 문)을 허용하나(결정 요청 2, C26).
- 문짝 없는 문틀과 빈 개구부의 구분(결정 요청 3, C28).
- 손(hand)의 나라별 관례 차이(C25 의 대응표)를 계약에서 IFC 방식 하나로 고정해도 되는가.
- 문 궤적(점유 영역)을 실의 가용 면적 계산에 넣을지(유형·평면 단계).
- (#17 G7, v0.2 작업 가설 H-31-3: 통행 깊이 규칙과 pivot 칸. #32 가 실 반대편을 들이면 facing 을 실 ID 로 적는 안을 다시 본다) facing 기본값 "들어가는 실 쪽"은 두 실 사이 문에서 정해지지 않는다. facing 을 벽의 면 대신 실 ID 로 적을지. 경첩 축이 벽 두께의 어디(안쪽 면, 가운데)에 있는지 칸이 없다. 근거: R-2026-12-09-plan-from-spec C22, C24, 그림 7, 결정 요청 3.
- (#17 G8, v0.2 작업 가설 H-31-4: threshold 두께 0) §3 의 문턱(가는 실선)에 치수 칸이 없다. 추상 층위에서 그리지 않을지. 근거: R-2026-12-09-plan-from-spec C24.

## 범위 밖
- 벽체 구성(층), 조명, 배관·전기, 경사 슬래브·램프·스킵 플로어 (12-06 회의)
- 바닥 문(TRAPDOOR), 차단기·회전 출입구, 커튼월 속 문, 문 하드웨어·방화 성능(Pset_DoorCommon 의 FireRating 등)
