---
id: GL-glossary
version: 0.1.0
status: draft
owner: research
updated: 2027-01-01
---

# 용어집 v0

이슈 #64 의 산출물이다. 근거 보고서: `research/reports/2026-12-15-glossary-v0/` (R-2026-12-15-glossary-v0).
카드 #38~#63 의 `결과:` 코멘트에 쌓인 '용어 후보'와 회의록(12-07~12-14)의 후보 목록을 모아, 저장소 원문(정의서·ADR·보고서)에서 뜻을 찾아 한 줄로 적었다.

## 읽는 법

- 한 줄 정의는 저장소 원문의 뜻을 옮긴 것이다. 원문이 없는 외부 일반 지식은 끝에 `(추정)` 을 단다.
- **영문·IFC** 칸: DSL 칸 이름(`ref_point`), 영문 용어, IFC 대응. 대응이 없으면 `-`. 원문에 없는 영문 풀이는 `(추정)`.
- **출처** 칸: 정의서는 파일 이름(EL-…), 결정은 ADR 번호와 결정 번호(ADR-0020 결정 4), 보고서는 보고서 ID 와 주장 번호(R-2026-12-11-dcel-topology C19), 이슈 결과 코멘트는 `#번호`.
- 결정 번호 D-### 는 회의에서 매긴 결정 요청 번호다. ADR 은 모두 proposed(초안) 상태이므로, 이 용어집의 뜻도 초안을 따른다.
- 같은 말이 여러 뜻으로 쓰이면 뒤의 '충돌 목록'에 모으고 추천 표기를 적었다. 표 안에서는 추천 표기로 쓰고 `→ 충돌 Kn` 을 단다.
- 이 파일은 정의서 본문을 고치지 않는다(범위 밖). 추천 표기를 정의서에 넣는 일은 결정 뒤 정의서 개정 카드가 한다.

## 1. 물리·공간·질서 요소

| 용어 | 한 줄 정의 | 영문·IFC | 출처 |
|---|---|---|---|
| 원자 (원자 요소) | 기본설계 층위에서 더 미분할 수 없는 객체. 독립·불가분·생성·판독 네 시험을 통과한다 | atomic element | ADR-0013 결정 1, ADR-0030 결정 1·3 |
| 물리 요소 | 몸체가 있는 원자: 벽·기둥·보·슬래브·난간, 종속인 개구부·창·문 | physical element | ADR-0005 결정 1, ADR-0030 결정 4 |
| 공간 요소 | 경계로 둘러싸인 비어 있는 자리의 원자: 실·구역·대지 | spatial element / IfcSpatialElement | ADR-0030 결정 4 |
| 질서 요소 | 액션이 반응하는 조건이 되는 원자: 축·격자·레벨·점 질서. 실체를 통제한다 | ordering element | ADR-0005 결정 4·6, ADR-0030 결정 4 |
| 실체 | 물리 요소와 공간 요소를 함께 부르는 말. 질서의 반대편이다 | - | ADR-0005 결정 5·6 |
| 종속 원자 | 숙주 없이는 존재하지 못하는 원자(개구부, 창, 문). 숙주를 지우면 함께 지워진다 | dependent atom | ADR-0013 결정 1·4 |
| 숙주 | 종속 원자나 난간이 기대는 요소. 개구부의 벽·슬래브, 난간의 판 가장자리 | host | ADR-0013 결정 4·6, ADR-0035 결정 3 |
| 부분 (복합) | 원자 여럿과 관계로 펼쳐지는 단위. 놓는 순간 원자들로 펼쳐지는 복합 액션 + 구성 기록. 계단·지붕·커튼월·층 | part (composite) | ADR-0030 결정 2·5 |
| 건축적 부분 | 원자 여럿과 관계로 적히면서 설계 도서에서 하나의 이름으로 불리는 단위(현관, 계단실, 코어). '부분'과 같은 뜻 | architectural part | R-2026-12-10-architectural-parts-v0 1절 |
| 미분·적분·캡슐화 | 원자·부분·전체를 '더 미분 가능한가'로 나누는 원칙. 미분하면 질서·관계가 떨어지고, 적분은 그것을 함께 다시 쌓는다 | - | ADR-0030 결정 1, MTG-2026-12-12 7절 |
| 벽 | 두 꼭짓점(축 교점) 사이의 방향 없는 변으로 적는 수직 판 부재 | wall / IfcWall | EL-IfcWall-wall, ADR-0020 결정 3 |
| 기둥 | 교점(+오프셋)에 단면 기준점을 맞춰 놓는 수직 선 부재 | column / IfcColumn | EL-IfcColumn-column |
| 단면 기준점 (cardinal) | 기둥 단면의 어느 점(중심, 모서리 4, 변 중점 4)을 놓는 자리에 맞출지 정하는 칸 → 충돌 K1 | cardinal point / IfcCardinalPointEnum | EL-IfcColumn-column §4 cardinal |
| 보 | 두 교점 사이 직선 경로를 따라 폭 × 춤 단면을 돌출한 수평 선 부재 | beam / IfcBeam | EL-IfcBeam-beam, ADR-0030 결정 4 |
| 춤 | 보 단면의 높이. 칸 이름은 depth → 충돌 K3 | depth (beam) | EL-IfcBeam-beam §4 |
| 슬래브 (판) | 수평 판 부재. 윤곽은 판 식으로 계산한다. 이 저장소에서 '판'은 대부분 슬래브를 뜻한다 → 충돌 K7 | slab / IfcSlab | EL-IfcSlab-slab, ADR-0026 결정 4 |
| 난간 | 숙주(판 가장자리, 계단 변) 둘레에 세우는 얇은 수직 부재. 경로는 숙주에서 파생한다 | railing / IfcRailing | EL-IfcRailing-railing, ADR-0035 결정 3 |
| 개구부 | 벽·슬래브를 뚫는 종속 원자. 위치·크기의 원본이다 | opening / IfcOpeningElement | ADR-0005 결정 2, ADR-0011 결정 1·2 |
| 보이드 | 슬래브를 숙주로 한 개구부(아트리움, 천창, 계단 구멍). 곧 뚫기 연산 | void (slab opening) | ADR-0026 결정 3 |
| 창 · 문 | 개구부를 채우는 종속 원자. 개구부의 위치·크기를 물려받는다 | window, door / IfcWindow, IfcDoor | ADR-0011 결정 2, ADR-0013 결정 4 |
| 창 판 | 곡선 벽 위 창의 유리판 모양. flat(평행 잼, 폭 = 현) 또는 curved(방사 잼, 폭 = 축 호 길이) → 충돌 K7 | pane: flat · curved | ADR-0025 결정 2 |
| 실 | 층 안에서 경계로 둘러싸인 한 덩어리 공간. 윤곽은 축 윤곽이고 ID 는 기준점이 정한다 | space / IfcSpace | EL-IfcSpace-space §2, ADR-0016, ADR-0024 |
| 걸친 레벨 범위 | 실이 여러 층에 걸칠 때 적는 from_level·to_level. 내부는 실 하나, IFC 로는 층마다 나눈다 | from_level · to_level | ADR-0030 결정 4 |
| 바깥 실 | 건물 밖이지만 이름 붙은 실(마당 등). 실 기준점 아래가 판이면 층, 지반이면 대지에 속한다 → 충돌 K11 | external space (IfcSpace, IfcExternalSpatialElement 는 다른 것) | ADR-0035 결정 5, EL-IfcSite-site §1 |
| 구역 | 실과 겹쳐도 되는 공간 원자. 원본은 실 목록이거나 자기 윤곽 + 레벨 범위 | zone / IfcSpatialZone | EL-IfcSpatialZone-zone, ADR-0035 결정 8 |
| 실 목록 구역 | 구역에 드는 실 ID 목록을 원본으로 한 구역(by: members). 윤곽은 실 합집합으로 파생 | members | ADR-0035 결정 8, #61 |
| 자기 윤곽 구역 | 수평 다각형 + 레벨 범위를 원본으로 한 구역(by: outline). 덮은 실은 겹침 계산으로 파생 | outline | ADR-0035 결정 8, #61 |
| 가로지름 | 구역 경계가 실 안을 지나는 실 목록(파생). 실 목록 구역이면 언제나 비어 있다 | crossings | EL-IfcSpatialZone-zone §4 |
| 수직 구획 | FIRESAFETY 구역이 계단실·승강로처럼 층을 넘어도 되는지 표시하는 칸 | vertical | EL-IfcSpatialZone-zone §4, ADR-0035 결정 9 |
| 간섭 구역 | 두 공간 객체의 발자국이 겹치는 자리를 IFC 가 적는 구역 종류. 우리는 입력받지 않고 파생만 한다 | INTERFERENCE / IfcRelInterferesElements | R-2026-12-14-zone C13, EL-IfcSpatialZone-zone §4 |
| 대지 | 한 계획이 놓이는 법적·물리적 땅 한 덩어리. 필지를 고르고 합한 것 | site / IfcSite | EL-IfcSite-site §2, ADR-0035 결정 7 |
| 필지 | 지적 단위의 땅. 대지 경계의 원본이 되는 목록(윤곽 + 지번 + source) | parcel (cadastral lot) | ADR-0035 결정 7, #43 |
| 대지면적 | 건축선 후퇴 뒤 법령이 세는 대지 넓이(파생) | legal_area | EL-IfcSite-site §8, #60 |
| 대지 face | 대지 경계 − 건물 윤곽이 만드는 유한 face. 바깥 실은 이 face 를 기준점으로 나누고 남은 것은 대지 자신 | site face | R-2026-12-14-site 3절, #60 |
| 축 | 원자 질서 요소. 격자에 속하지 않는 단독 축도 허용한다 | axis / IfcGridAxis | ADR-0015 결정 1·2 |
| 경로 (질서) | 축의 일반형. 곡선일 수 있고 위의 자리를 경로 좌표 (s, d) 로 잰다 → 충돌 K9 | path (curved axis) | ADR-0030 결정 4, R-2026-12-11-definitions-v03 |
| 격자 | 축을 소유하는 묶음(U·V 목록 + 원점·회전). 직교·방사·면 위 | grid / IfcGrid | ADR-0015 결정 1, ADR-0030 결정 4 |
| 면 위 격자 | 평면 위 축 대신 면 위 매개변수 (u, v) 로 자리를 재는 격자 | grid on surface / IfcPointOnSurface | R-2026-12-09-orders-beyond-axis 2절 |
| 질서선 | 받침이 놓인 격자 축이나 경로 @ d. 판 기본 윤곽과 받침 열이 가리키는 선 | order line (추정) | ADR-0026 결정 1, EL-IfcColumn-column §4 받침 열 |
| 형식 패턴 | 트러스·다발처럼 되풀이되는 꼴. 질서 원자가 아니라 배열 액션의 매개변수 | formal pattern | ADR-0030 결정 4 |
| 받침 열 | 같은 질서선 위에 놓인 기둥 무리. 외벽 없는 판의 가장자리를 재는 기준 | support row (추정) | ADR-0021 결정 3, EL-IfcColumn-column |
| 레벨 | 높이 기준인 질서 요소(FL·GL). 층이 레벨을 참조한다 → 충돌 K12 | level (IfcBuildingStorey 높이 속성) | ADR-0010 결정 1·2, EL-X-level |
| 층 | 요소가 어느 층에 속하는가를 묶는 공간 묶음(부분). IFC 로는 레벨과 합쳐 IfcBuildingStorey → 충돌 K12 | storey / IfcBuildingStorey | ADR-0010 결정 1·2, ADR-0030 결정 5 |
| 점 질서 | 이름 붙은 점 목록으로 된 질서 원자. 점마다 자리(at)와 방향(dir)을 가진다 → 충돌 K1 | point order / IfcAnnotation(점) | EL-X-point-order, ADR-0035 결정 10·11 |
| at 세 꼴 | 점 질서의 점 자리를 적는 세 방법: 좌표 / 격자 교점 + 오프셋 / 경로 (s, d) | {point} · {grid,u,v,offset} · {path,s,d} | ADR-0035 결정 10, EL-X-point-order §4 |
| 한정 이름 | 장면 전체에서 점을 가리키는 `질서.점` 꼴 이름(PK.K1) | qualified name | EL-X-point-order §4 |
| 매스 | 처음 벽·질서를 놓을 때 쓰는 밑그림 조건. 원자가 아니고 판 끝의 원본도 아니다 | mass | ADR-0013 결정 7, ADR-0021 결정 5 |
| 실 용도 표지 | 실의 분류 칸. 다섯 값: 거실 · 비거실 · 복도 · 계단실 · 부속실 | use / IfcSpace ObjectType | ADR-0033 결정 1, ADR-0030 결정 5 |
| 거실 · 비거실 | 거실은 건축법이 실 단위로 이름 붙인 거주·집무 등의 방. 비거실은 그 밖을 부르는 우리 말 | HABITABLE 등(코드) | ADR-0033 결정 1, #52 |
| 부속실 | 특별피난계단에 딸린 실. 법령이 실 단위로 이름 붙인 실 용도 표지 값 하나 | vestibule (추정) | ADR-0033 결정 1, R-2026-12-13-space-use-tags |
| 계단실 등급 | 계단실이 더 드는 칸: 직통 · 피난 · 특별피난 → 충돌 K16 | stair_grade | ADR-0033 결정 1 |
| 특별피난계단 | 부속실(또는 노대)을 거쳐 들어가는 피난계단(추정). 계단실 등급의 한 값이고, 그 출입구는 법정 대상 문이다 | - | ADR-0033 결정 1, R-2026-12-11-door-egress |

## 2. 관계

| 용어 | 한 줄 정의 | 영문·IFC | 출처 |
|---|---|---|---|
| 관계 목록 v0 | 아홉 관계: 뚫음, 채움, 맞댐, 지지·얹힘, 둘러쌈·경계, 정렬, 포함, 인접, 파생·부모 | - | ADR-0014 결정 1 |
| 뚫음 | 개구부가 숙주를 뚫는 관계 | voids / IfcRelVoidsElement | ADR-0014 결정 1 |
| 채움 | 창·문이 개구부를 채우는 관계 | fills / IfcRelFillsElement | ADR-0014 결정 1 |
| 맞댐 | 벽·기둥·보가 옆으로 만나는 관계. 우선순위와 L·T 꼴을 매개변수로 든다 | abuts / IfcRelConnectsPathElements | ADR-0014 결정 1·4, ADR-0017 결정 2·4 |
| L · T · X 접합 | 맞댐의 꼴. 관계 이름이 아니라 매개변수다. X 접합은 아직 범위 밖 | L/T/X junction | ADR-0014 결정 4, R-2026-12-12-dcel-local-edits 한계 |
| 지지 (얹힘) | 위 요소가 아래 요소에 얹히는 사실. 높이는 레벨이 정한다 | rests_on | ADR-0014 결정 1·6 |
| 둘러쌈 · 경계 | 요소가 실을 둘러싸는 관계. 실 경계는 half-edge 로 계산한다 → 충돌 K14 | bounded_by / IfcRelSpaceBoundary(2차) | ADR-0014 결정 1, ADR-0020 결정 4 |
| 정렬 | 실체가 질서 요소에 맞춰지는 관계 | aligns | ADR-0014 결정 1 |
| 포함 | 요소가 층·실 안에 드는 관계 | in / IfcRelContainedInSpatialStructure | ADR-0014 결정 1 |
| 인접 | 두 실이 변 하나를 함께 가지는 관계. twin 의 face 로 계산한다 | adjoins | ADR-0014 결정 1, ADR-0020 결정 4 |
| 파생 · 부모 | 공간 연산으로 생긴 실이 옛 실을 부모로 기록하는 관계. IFC 에 없는 우리 확장 | derived_from | ADR-0012 결정 3·4, EL-IfcSpace-space §1 |
| 주 부모 | 이름·용도·기술자를 물려주는 부모 | primary parent | #49 (R-2026-12-15-dcel-overlay, 브랜치) |
| 영역 부모 | 자식 면적의 일부가 그 부모 자리였다는 기록. 겹친 면적을 함께 적는다 | area parent | #49 (R-2026-12-15-dcel-overlay, 브랜치) |
| 계보 | 실 ID 와 부모가 이어지는 기록 전체 | lineage (ID) | #47, ADR-0031 결정 1 |
| 통제 | 질서가 실체의 자리·높이를 정하는 방향. 언제나 질서 → 실체 | control | ADR-0005 결정 6 |
| 숙주 → 손님 종속 | 벽·슬래브 → 개구부 → 창·문의 의존. 통제가 아니라 별개의 의존이고 갱신 순서는 질서 → 숙주 → 손님 | host → guest | ADR-0013 결정 6 |
| 기댐 (질서 → 질서) | 한 질서의 점이 다른 질서(격자 교점, 경로)에 기대어 자리를 얻는 관계 | IfcGridPlacement | EL-X-point-order §5 |
| 이름 닻 | 통제하지 않고 이름만 붙이는 점. 실 기준점이 그렇다 | name anchor | R-2026-12-13-lineage-translation-1, EL-X-point-order §2·§5 |
| 재료군 | 같은 포셰로 합칠 수 있는 재료의 묶음. 요소 속성이다 | material_group | ADR-0017 결정 1, R-2026-12-09-plan-from-spec |
| 우선순위 | 맞댐 관계의 매개변수. 평면 접합 전용이다 | priority | ADR-0017 결정 2, ADR-0032 결정 1 |
| 재료군 쌍 표 | 수직 부재 × 위 수평 부재의 재료군 쌍으로 위끝 관통을 판정하는 표 | material pair table | ADR-0032 결정 1, EL-IfcColumn-column §4 |
| 관통 덮어쓰기 | 기둥이 쌍 표와 상관없이 관통(참)하거나 멈추게(거짓) 하는 칸 | pass_through | ADR-0032 결정 1, EL-IfcColumn-column §4 |
| 관통 (수직) | 수직 부재가 위 수평 부재를 지나 위 레벨까지 가는 일 → 충돌 K8 | pass-through | ADR-0027 결정 2, ADR-0032 결정 1 |
| 위끝 | 수직 부재 위 끝 높이 = 바로 위 수평 부재 아랫면 + top_offset. 모델 분할 규약이며 시공 이음이 아니다 | top / top_ref · top_offset | ADR-0018 결정 1, ADR-0027 결정 1·3 |
| 모델 분할 | 하나로 이어진 콘크리트를 데이터에서 어느 선으로 나눠 두 요소로 적는가의 약속 | model split | R-2026-12-11-construction-joints, ADR-0027 결정 3 |
| 시공 단위 · 이음 | 한 번에 붓거나 세우는 덩어리(타설 구획)와 그 사이 이음(타설 이음, 기둥 이음). 지금 형식 언어에 넣지 않는다 | pour unit, construction joint, splice | ADR-0027 결정 5, #41 |
| 순서 경계 | 먼저 찬 벽 위로 슬래브가 이어 들어오는 자리. 계획된 이음이 아니다 | - | R-2026-12-11-construction-joints C15 |
| 지판 · 주두 · 테두리보 | 지판·주두는 슬래브의 부분, 테두리보는 보의 kind | drop panel, capital, edge beam | ADR-0027 결정 4 |
| 포셰 | 절단된 같은 재료군 형상을 합쳐 한 덩어리로 칠한 것 | poché | ADR-0017 결정 3 |
| 통행 가능 | 인접 + 경유 요소(문이 채운 개구부 등)에서 계산하는 기술자. 라벨이 아니다 | passable | ADR-0014 결정 5, ADR-0020 결정 4 |
| 피난 방향 | 외부 face 쪽으로 나가는 방향. 문 여는 쪽의 기본값이다 | egress direction | ADR-0023 결정 1·3 |
| 피난 깊이 (통행 깊이) | 목표 face(피난층은 외부)를 0 으로 두고 문을 하나 건널 때마다 1 을 더한 실의 깊이 → 충돌 K3 | egress depth | EL-IfcDoor-door §4, ADR-0028 결정 3, R-2026-12-11-door-egress 규칙 E |
| 목표 face | 피난 깊이를 0 으로 두는 face. 피난층은 바깥 face, 그 위아래 층은 피난계단실 face | target face | R-2026-12-11-door-egress 규칙 E1 |
| 법정 대상 문 | 법령이 피난 방향 열림을 요구하는 문 표시 | egress_required | ADR-0028 결정 1, EL-IfcDoor-door §4 |
| 안여닫이 · 밖여닫이 | 문이 실 안쪽으로 / 바깥쪽으로 열림(추정). 법령은 집회 용도 등의 바깥 출구에서 안여닫이를 금지한다 | inswing · outswing (추정) | R-2026-12-11-door-egress 1절 |
| 여는 쪽 덮어쓰기 | 문마다 사용자가 여는 쪽 실을 바꾸는 칸 | swing_override | ADR-0023 결정 2, EL-IfcDoor-door §4 |
| 규칙 T1 · T2 | T1: 건너편이 피난·특별피난 계단실이나 부속실이면 법정 대상 자동 참. T2: 건너편이 복도면 실 쪽으로 연다 | - | EL-IfcDoor-door §4, ADR-0028 결정 2 |

## 3. 액션·연산

| 용어 | 한 줄 정의 | 영문·IFC | 출처 |
|---|---|---|---|
| 액션 | DSL 의 동사. 적용 조건과 국소 탐색을 가진 작은 생성기 | action | ADR-0003 결정 2~4 |
| 복합 액션 | 액션 여럿을 이름 붙여 묶은 액션. 부분과 유형의 생성 쪽이다 | composite action | ADR-0003 결정 3, ADR-0034 결정 1 |
| 실체 액션 | 물리·공간 요소를 쌍으로 만드는 액션(벽을 세운다 → 공간이 나뉜다) | substance action (추정) | ADR-0005 결정 5 |
| 질서 액션 | 조건만 만드는 액션: 놓기, 변형하기, 읽어내기 | ordering action (추정) | ADR-0005 결정 5 |
| 읽어내기 | 실체에서 질서를 찾는 질서 액션. 역설계의 첫 단계 | read-out | ADR-0005 결정 6 |
| 공간 연산 | 쪼개기 · 합치기 · 올리기. 새 공간에 그 자리에서 ID 를 준다 | space operations | ADR-0012 결정 1·2 |
| 쪼개기 | 공간 하나를 여럿으로. DCEL 에서는 face 가 나뉘는 일 | split | ADR-0012 결정 2, ADR-0020 결정 5 |
| 합치기 | 인접한 공간 여럿을 하나로. 사이 벽을 지운다 | merge | ADR-0012 결정 2 |
| 올리기 (덮기 · 교차) | 새 공간을 기존 공간 위에 올림. 덮기는 위가 이기고, 교차는 겹친 부분이 따로 새 공간 | 덮기 · 교차 매개변수 | ADR-0012 결정 2 |
| 겹치기 | 올리기를 DCEL 에서 계산하는 방법: 교점에서 변 나누기 → 윤곽 넣기 → 라벨 → 덮기면 안쪽 변 지우기 → 충돌 K6 | overlay (DCEL) | #49 (R-2026-12-15-dcel-overlay, 브랜치) |
| 겹치기 라벨 | 겹치기에서 face 마다 붙이는 (아래 공간, 위 윤곽 안인가) 두 값 | overlay label | #49 (R-2026-12-15-dcel-overlay, 브랜치) |
| 순환 넣기 | 기존 변과 만나지 않는 닫힌 윤곽을 face 안에 구멍 하나와 새 face 하나로 넣는 편집 | insert loop | #49 (R-2026-12-15-dcel-overlay, 브랜치) |
| 바깥 face 쪼개기 | 외부(바깥 face)에 변을 넣어 새 유한 face 를 만드는 편집. #47 국소 편집이 다루지 않았다(카드 #69) | split unbounded face | R-2026-12-13-lineage-translation-1, R-2026-12-14-site |
| 국소 편집 | 연산이 닿는 half-edge·face 몇 개만 고치는 DCEL 갱신 | local edit | R-2026-12-12-dcel-local-edits 1절, ADR-0031 |
| 벽 옮기기 | 벽 꼭짓점을 옮기는 편집. face 가 생기거나 사라지지 않으면 ID 를 유지한다 | move wall | ADR-0031 결정 1 |
| 판 식 | 판 = base ∪ adds − cuts − joins. 바깥 윤곽·holes 는 빼기 뒤 결과에서 계산한다 | slab formula | ADR-0033 결정 4, EL-IfcSlab-slab |
| 기본 윤곽 | 질서선(받침 열) 또는 외벽 구조체 면에서 오프셋한 판의 바탕 윤곽 | base | ADR-0026 결정 1·4, ADR-0021 결정 2 |
| 덧붙이는 영역 | 기본 윤곽 밖으로 나오는 판(캔틸레버·발코니)을 0점 선에서 잰 내밂으로 더하는 영역 | adds {ref, d, span, interp} | ADR-0026 결정 2, ADR-0032 결정 2 |
| 내밂 | 0점 선에서 판 밖으로 잰 거리 d. 상수이거나 등분점 목록 | d (offset) | ADR-0032 결정 2 |
| 0점 선 | 덧붙이는 영역의 d 0 이 되는 선 = 받침 바깥 면. 단면이 섞인 열에서는 열 최대 반폭만큼 받침 기준선을 민 선 → 충돌 K15 | zero line | ADR-0032 결정 2, ADR-0033 결정 3 |
| 열 최대 반폭 | 받침 열 기둥들의 단면을 기준선 법선 방향으로 잰 반폭 가운데 가장 큰 값 | max half-width of row | ADR-0033 결정 3, EL-IfcColumn-column §v0.5 |
| 등분 내밂 목록 · 보간 | 받침 기준선 등분점마다 d 를 주고 line · arc · nurbs 로 잇는 꼴 | d list + interp | ADR-0032 결정 2, #51 |
| 덧붙인 영역 보류 | 받침이 사라지면 덧붙인 영역을 지우지 않고 보류 + 경고 | hold | ADR-0033 결정 3 |
| 뚫기 | 슬래브를 숙주로 한 개구부를 빼는 원본 연산 → 충돌 K5 | cuts | ADR-0026 결정 3, ADR-0033 결정 4 |
| 관통 빼기 | 관통 판정이 참인 수직 부재의 단면 외곽을 판에서 빼는 파생 칸 → 충돌 K5 | joins | ADR-0033 결정 4 |
| 홈 | 빼기가 판 바깥 윤곽에 닿은 자리 | notch | #53, ADR-0035 결정 1 |
| 가는 띠 정리 | joins 와 판 끝 사이 최소 폭보다 좁은 띠를 홈으로 합치는 파생 단계 규칙 | - | ADR-0035 결정 1 |
| 난간 경로 | 숙주 윤곽에서 빠지는 변을 빼고 inset 만큼 판 쪽으로 민 파생 선 → 충돌 K9 | railing path | ADR-0035 결정 3 |
| 빠지는 변 | 난간이 서지 않는 숙주 변: 0점 선, 벽 맞닿음, 계단 도착 변, open | - | ADR-0035 결정 3, EL-IfcRailing-railing §4 |
| inset (난간) | 난간 중심선을 판 끝에서 판 쪽으로 미는 거리(기본 0.05, 작업 가설) | inset | EL-IfcRailing-railing §4 |
| 법정 최소 높이 | 맥락에서 정해지는 난간 높이의 법정 최소(파생). 높이가 모자라면 경고 | required_height | ADR-0035 결정 4 |
| 단코 선 | 계단 단 끝(단코)을 이은 선(추정). 계단 숙주 난간의 높이를 여기서 잰다 | nosing line | EL-IfcRailing-railing §4 |
| 재투영 규칙 | 세 점 호의 끝 꼭짓점이 움직인 뒤 새 호를 정하는 규칙: 모양 규칙 + 놓는 규칙 | mid_rule: auto · fixed · similar · radius · sagitta | ADR-0033 결정 2, EL-IfcWall-wall §4 |
| 실체 면 참조 | 판 밖 배치를 '실체의 면에서 d' 로 적는 꼴 | {ref, d} | R-2026-12-13-lineage-translation-1, ADR-0034 결정 3 |
| 등분 참조 | '가운데 1/3' 처럼 변을 등분한 자리를 가리키는 참조 | - | R-2026-12-13-lineage-translation-1 |
| 번역 판정 | 옛 문법 규칙을 우리 DSL 로 옮겨 본 결과: 그대로 / 우회 / 못 옮김 | - | #54, #55 |
| 겹쳐 읽기 | 사례 평면을 겹쳐 유형 불변식을 뽑는 읽어내기 액션 → 충돌 K6 | overlay reading (추정) | R-2026-12-13-lineage-map-typology 2절 |
| 그래프 실현 | 요구 그래프를 만족하는 평면 분할을 만드는 일 | graph realization | R-2026-12-13-lineage-map-typology |

## 4. 기하·위상 (DCEL 등)

| 용어 | 한 줄 정의 | 영문·IFC | 출처 |
|---|---|---|---|
| DCEL | 평면 분할을 꼭짓점·half-edge·face 기록으로 적는 자료 구조. 엔진이 층마다 평면 위상에 쓴다 | doubly connected edge list | ADR-0020 결정 1, R-2026-12-11-dcel-topology C22 |
| half-edge | 변 하나를 방향이 반대인 둘로 나눈 것. 자기 왼쪽 face 를 가리킨다. 실 경계 = half-edge | half-edge / IFC 2차 공간 경계 | ADR-0020 결정 4, R-2026-12-11-dcel-topology C18 |
| 짝 (twin) | 같은 변의 반대 방향 half-edge. 인접 = twin 의 face | twin / CorrespondingBoundary | ADR-0020 결정 4 |
| next · prev | 한 face 둘레를 도는 다음·앞 half-edge(추정) | next, prev | #38 |
| face | DCEL 이 평면을 나눈 한 영역. 실 ID 는 기준점이 든 face 에 붙는다 → 충돌 K13 | face | ADR-0024 결정 1, R-2026-12-11-dcel-topology |
| 바깥 face (외부) | 바깥 경계가 없는 무한한 face. 피난 방향과 깊이의 뿌리 → 충돌 K11 | unbounded face | ADR-0020 결정 4, R-2026-12-11-dcel-topology C19 |
| 바깥 경계 | 유계 face 의 바깥 둘레(반시계). 이것이 바뀔 때만 실 ID 가 새로 생긴다(ADR-0024 판) | outer CCB | R-2026-12-11-dcel-topology C19, ADR-0024 |
| 안쪽 순환 (구멍) | face 안의 다른 경계 성분(시계). 기둥 섬, 순환 넣기의 구멍 → 충돌 K5 | inner CCB (hole) | R-2026-12-11-dcel-topology C19 |
| 매달린 변 (안테나) | face 를 쪼개지 않는 변. 혼자 선 벽 | dangling edge / antenna | ADR-0020 결정 6, R-2026-12-11-dcel-topology C20 |
| 가상 경계 | 벽 없는 경계(트인 거실·주방)를 적는 변 | virtual boundary / IFC VIRTUAL | ADR-0020 결정 6 |
| 평면화 | 교차하는 변을 교점에서 나눠 평면 그래프로 만드는 단계. 교점 꼭짓점을 새로 만든다 | planarize | R-2026-12-11-dcel-topology 표 1(dcel.mjs planarize) |
| 접선 정렬 | 원호 변이 꼭짓점에서 나가는 방향을 접선으로 재어 둘레 순서를 정하는 일(추정). 원호 DCEL 의 기하 다섯 자리 하나 | tangent ordering (추정) | R-2026-12-11-curved-wall-room 결론 |
| 허용 오차 | 같은 점·변으로 볼 거리. NURBS 변은 이 규칙을 정한 뒤 붙인다 | tolerance | ADR-0020 결정 2 |
| 축 윤곽 | 실 윤곽의 원본. 변이 경계 요소의 기준선(축) 위에 놓인다 | outline (axis) | ADR-0016 결정 1, EL-IfcSpace-space §4 |
| 안목 윤곽 | 축 윤곽 − 경계 벽 몸체 − 내부 기둥 단면. 파생값 | net_outline | ADR-0016 결정 2, EL-IfcSpace-space §4 |
| 변 목록 | 판 윤곽을 변마다 {edge, by, ref, d} 로 적는 꼴 | outline.edges | EL-IfcOpeningElement-opening §4, #39 |
| 내부 루프 | 판 윤곽 안의 구멍(파생) → 충돌 K5 | holes | ADR-0021 결정 6, ADR-0026 결정 3 |
| 세 점 호 | 원호 변의 원본 표기: 두 끝 꼭짓점 + 호 위 한 점 | arc{mid} / IfcArcIndex | ADR-0025 결정 1, R-2026-12-11-curved-wall-room C14 |
| bulge (옛 표기) | #38 이 쓴 원호 표기. 세 점 호로 바뀌었다 → 충돌 K4 | arc{bulge} | #40, ADR-0025 |
| 처짐 | 현의 가운데에서 호까지의 높이 → 충돌 K4 | sagitta | ADR-0033 결정 2, R-2026-12-13-arc-mid-reprojection |
| 원호 띠 | 같은 중심의 두 원호 사이 띠 꼴 실(T2) | annular sector | #40, EL-IfcSpace-space §9 |
| 평행 잼 · 방사 잼 | 곡선 벽 개구부의 옆면 방향. flat 창이면 평행(상자), curved 면 방사(법선) | jamb: parallel · radial | ADR-0025 결정 2, EL-IfcOpeningElement-opening §4 |
| 경로 좌표 | 경로를 따라 잰 거리 s 와 경로에서 옆으로 잰 거리 d(진행 방향 왼쪽 +) | (s, d) / IfcPointByDistanceExpression | R-2026-12-11-definitions-v03 |
| 실 기준점 | face 에 실 ID 를 붙이는 저장 좌표. 이름 닻이며 통제하지 않는다 → 충돌 K1 | ref_point | ADR-0024 결정 1, ADR-0031 결정 2·3 |
| 기준점 이탈 | 벽을 옮긴 뒤 기준점이 자기 face 밖으로 넘어간 상태. 다시 놓고 알린다 | ref_point escape | #47, ADR-0031 결정 3 |
| medial axis | 실 윤곽 안에서 가장 가까운 경계가 둘 이상인 점들이 이루는 뼈대 선(추정). 기준점 규칙이 쓴다 | medial axis | ADR-0031 결정 2 |
| 가장 깊은 자리 | face 안에서 경계에서 가장 먼 점 → 충돌 K3 | pole of inaccessibility | R-2026-12-12-dcel-local-edits C17, ADR-0031 결정 2 |
| 여유 m | 기준점이 축 경계에서 떨어져야 하는 거리(0.5) | margin m | ADR-0031 결정 2, MTG-2026-12-12 4절 |
| 실 ID (공간 ID) | 실을 추적하는 안정 ID. face 가 생기거나 사라질 때만 새로 준다 → 충돌 K10 | space id | ADR-0024, ADR-0031 결정 1 |
| 통행 그래프 | 실을 노드로, 문·트임으로 이어진 인접을 변으로 한 그래프. 외부가 뿌리 | access graph | R-2026-12-09-two-room-plan-section, #55 |
| 그래프 깊이 | 뿌리(외부)에서 한 실까지 거치는 단계 수 → 충돌 K3 | depth (space syntax) | #55 (R-2026-12-15-lineage-translation-2, 브랜치) |
| RRA | 평균 깊이를 노드 수 효과를 지워 정규화한 값. 작을수록 잘 통한다(추정) | real relative asymmetry | #55 (R-2026-12-15-lineage-translation-2, 브랜치) |

## 5. 높이·대지

| 용어 | 한 줄 정의 | 영문·IFC | 출처 |
|---|---|---|---|
| 해발 데이텀 | 건물 ±0 의 해발 높이. 대지의 입력 칸이고, 레벨의 site_datum 은 이를 읽는 파생 → 충돌 K2 | datum / RefElevation | ADR-0029 결정 1, ADR-0035 결정 6 |
| GL | 설계자가 정하는 지반 기준 높이. 기본값은 주출입 기준 | GL (ground level) | ADR-0029 결정 2, R-2026-12-11-site-datum |
| 주출입 기준 (주출입 바깥 지반 점) | GL 기본값의 자리: 주출입구 바깥 지반. 대지 datum 의 기본값도 이 점 + step | entrance | ADR-0029 결정 2, ADR-0032 결정 3 |
| 단차 | FL − GL. 1층 FL = GL + step | step | ADR-0032 결정 3 |
| FL · 설계 ±0 | 1층 바닥 높이. 설계 도면의 0 | FL | ADR-0029 결정 2, R-2026-12-11-site-datum |
| 법령 지표면 | 건물 둘레 지표 높이의 가중평균 수평면. 목적별 계산값이고 입력 칸이 없다 | - | ADR-0029 결정 3, R-2026-12-11-site-datum C21 |
| 주출입 평탄화 높이 | GL 해발 − 주출입 바깥 지반. 음수면 절토, 양수면 성토 | grading_at_entrance | EL-IfcSite-site §4 |
| 건축선 | 도로와 접한 부분에 건축물을 지을 수 있는 선 | building line | R-2026-12-11-site-datum C20 |
| 소요 너비 | 법령이 도로에 요구하는 너비. 도로가 이에 못 미치면 건축선은 중심선에서 그 1/2 물러난다 | required road width (추정) | R-2026-12-11-site-datum C20 |
| 연속지적도 | 지적도·임야도 경계점을 이어 전국을 한 장처럼 만든 도면(참고용) | continuous cadastral map | R-2026-12-11-site-datum C1 |
| 대지 기준점 | 대지의 지도 위 위치를 적는 위경도 → 충돌 K1 | RefLatitude · RefLongitude | EL-IfcSite-site §1 |

## 6. 표현·뷰

| 용어 | 한 줄 정의 | 영문·IFC | 출처 |
|---|---|---|---|
| 뷰 | 모델을 한 방향에서 잘라 보거나 바라보는 설정. 원자가 아니라 표현 층이며 DSL 안의 읽기 전용 view 블록 | view / TargetView 대응(내보내지 않음) | EL-X-view §2, ADR-0030 결정 5, ADR-0035 결정 12 |
| 표현 규칙표 | (원자 × 뷰 × 상태) → 선 종류·굵기·채움의 표. 원본은 뷰 정의서 3-1절 | representation rule table | ADR-0035 결정 13, EL-X-view §3-1 |
| 절단 높이 | 평면 뷰가 레벨 위에서 자르는 높이(기본 1.20) | cut_offset | EL-X-view §4 |
| 뷰 범위 | 평면 뷰의 위 경계(top)·절단면(cut_offset)·아래 깊이(depth)로 정한 높이 구간 | view range | EL-X-view §3-0·§4 |
| 보는 방향 | 단면·입면이 절단선의 어느 쪽을 보는가 | look: left · right | EL-X-view §4 |
| 절단선 | 단면·입면 뷰를 정하는 평면 위 선(p0 → p1). 보는 방향은 이 선의 왼쪽·오른쪽 | line | EL-X-view §4 |
| 보는 깊이 | 뷰가 어디까지 너머를 그리는가 → 충돌 K3 | depth (view) | EL-X-view §3-0·§4 |
| 절단 · 너머 · 머리 위 | 뷰가 원자마다 정하는 상태: 절단면이 지남 / 절단면 너머 보임 / 절단면 위에 있음 | cut · beyond · overhead | EL-X-view §3-0 |
| 그림 상태 | 뷰마다 원자를 어떤 상태로 그릴지(문 열림 각도 등) | fill_state | EL-X-view §4 |
| 절단 위치선 | 다른 뷰 위에 단면·입면 뷰를 나타내는 기호선 | section mark | EL-X-view §3 |
| 숨은선 쓰지 않음 | 가려진 것은 그리지 않고 보이는 부분만 그린다 | D-002 | MTG-2026-12-07, docs/templates/research-report.md |

## 7. 운영·문서

| 용어 | 한 줄 정의 | 영문·IFC | 출처 |
|---|---|---|---|
| DSL (형식 언어) | 설계안을 액션(동사)·이름 붙은 요소(명사)·기술자(형용사)로 적는 우리 언어. 언제나 원본이다 | domain-specific language | ADR-0003 결정 1·2 |
| 원본 · 파생 | 원본은 저장하는 칸, 파생은 원본에서 계산하는 칸 | source · derived | ADR-0016, ADR-0020 결정 4 |
| 기술자 | DSL 의 형용사. 결과에 남는 성질(면적, 통행 가능) | descriptor | ADR-0003 결정 2, ADR-0012 결정 5 |
| 라벨 | 요소에 붙는 상태 프로퍼티. 액션만 붙이고 지운다 → 충돌 K17 | label | ADR-0012 결정 5 |
| 기술자 술어 | 기술자로 적은 액션 적용 조건 | descriptor predicate | #55 |
| 동선 기술자 | 통행 그래프에서 계산하는 동선 값(보행거리 등) | circulation descriptor | R-2026-12-13-lineage-map-typology 3절 |
| 유형 불변식 | 관계 그래프의 부분 + 기술자 범위. 검사 가능하다. 유형 = 불변식 + 생성 복합 액션 | type invariant | ADR-0034 결정 1 |
| 요구 그래프 | 노드 = 실(용도 표지, 면적 범위), 변 = 통행·인접·분리 요구인 프로그램 표기 | requirement graph | ADR-0034 결정 2 |
| 정의서 | 요소마다 IFC 대응·매개변수·통제·생성 액션·관계·표현·역설계 단서를 적은 엔진의 계약 | element definition | ADR-0005 결정 7 |
| 빈칸 | 명세가 값이나 규칙을 주지 않아 임시로 골라야 했던 자리(G1, G2 …) | gap | R-2026-12-09-plan-from-spec |
| 작업 가설 | 회의가 아직 정하지 않아 결정 요청의 추천안을 임시로 넣고 표시한 것(H-nn-n) | working hypothesis | R-2026-12-10-definitions-v02 |
| 결정 요청 | 사람이 정할 쟁점을 선택지·추천·되돌림과 함께 적은 문서(D-###) | decision request | CLAUDE.md, docs/templates/decision-request.md |
| ADR | 사람이 승인해 확정하는 결정 기록. 고치지 않고 대체한다 | architecture decision record | docs/adr/INDEX.md |
| 주장 등급 | 리서치 주장의 근거 수준: 원문확인 / 2차자료 / 추정 → 충돌 K16 | - | CLAUDE.md 규칙 7, .claude/skills/report |
| PR 등급 | 변경의 머지 방식: A(사람 승인) / B(사람 QA) / C(자동) → 충돌 K16 | grade:A/B/C | CLAUDE.md 등급 |
| 기준 예제 | 사람이 승인해 `spec/golden/` 에 넣는 예제. 에이전트가 고치지 않는다 | golden | CLAUDE.md |
| 카드 | 한 번의 실행으로 끝나는 일의 단위(이슈) | card | ADR-0006 |

## 8. 충돌 목록과 추천 표기

종류: **다른 뜻** = 같은 말이 여러 뜻으로 쓰임, **다른 말** = 같은 뜻을 여러 말로 씀. 추천 표기는 우리 해석이고 결정이 아니다. 결정 요청은 보고서 폴더의 `decisions.md`.
정의서·ADR 의 칸 이름(DSL 필드)은 바꾸지 않는다. 추천은 문장(회의록, 보고서 본문, 정의서 설명)에서 쓰는 말이다.

| # | 말 | 종류 | 쓰이는 뜻 (출처) | 추천 표기 |
|---|---|---|---|---|
| K1 | 기준점 | 다른 뜻 | ① 실 ID 를 face 에 붙이는 저장 좌표 ref_point (ADR-0024, ADR-0031) ② 기둥 단면을 놓는 자리 cardinal (EL-IfcColumn-column §4) ③ 대지 위경도 RefLatitude·RefLongitude (EL-IfcSite-site §1) ④ 판 기본 윤곽이 오프셋하는 '질서선·기준점'(ADR-0026 결정 1) ⑤ 점 질서의 점과 혼동 (EL-X-point-order §9) ⑥ 정당화 그래프의 뿌리 'carrier 또는 기준점' (#55, R-2026-12-15-lineage-translation-2 C26, 브랜치) | **실 기준점 / 단면 기준점 / 대지 기준점 / 점 질서의 점.** ④ 는 '질서선', ⑥ 은 '뿌리'. '기준점'을 홀로 쓰지 않는다 |
| K2 | 데이텀 · datum · 영점 | 둘 다 | 해발 데이텀 = 대지 칸 datum = 레벨 파생 site_datum = IFC RefElevation (ADR-0029, ADR-0035 결정 6) 은 같은 값. 그런데 회의에서는 'gl 데이텀'(GL 을 뜻함), '영점'(0점 선을 뜻함)으로도 썼다 (MTG-2026-12-12 2·3절) | **해발 데이텀(datum)** 만 데이텀. GL 은 'GL', 판의 0 은 '0점 선' |
| K3 | 깊이 | 다른 뜻 | ① 보의 춤 depth (EL-IfcBeam-beam §4) ② 뷰가 너머를 그리는 깊이 depth (EL-X-view §4) ③ 외부에서 건넌 문 수(피난 깊이 = 통행 깊이) (EL-IfcDoor-door, ADR-0028 결정 3) ④ 통행 그래프에서 뿌리까지 단계 수 (#55) ⑤ 가장 깊은 자리 (ADR-0031 결정 2) | **춤 / 보는 깊이 / 피난 깊이 / 그래프 깊이 / 가장 깊은 자리.** '통행 깊이'는 '피난 깊이'로 합친다. ③④ 는 가상 경계·빈 개구부에서 값이 갈린다(③ 은 건너뛰고 ④ 는 한 단계로 셈, 우리 해석) |
| K4 | 세 점 호 · bulge · 시위 · 처짐 | 다른 말 | 원호 변 표기가 bulge(#38) → arc{mid}(ADR-0025) 로 바뀌었다. 현 가운데에서 호까지 높이를 #40 은 '시위(현 높이)', #50·벽 정의서는 '처짐(sagitta)'이라 했다 (R-2026-12-11-curved-wall-room 표 3, ADR-0033 결정 2) | **세 점 호 arc{mid}, 처짐(sagitta).** bulge 와 '시위'는 쓰지 않는다(시위는 활시위, 곧 현을 떠올리게 한다, 추정) |
| K5 | 구멍 | 다른 뜻 | ① DCEL face 의 안쪽 순환 inner CCB (R-2026-12-11-dcel-topology C19) ② 판 윤곽의 내부 루프 holes, 파생 (ADR-0021 결정 6) ③ 뚫기 cuts, 원본 (ADR-0026 결정 3) ④ 관통 기둥 자리 joins, 파생 (ADR-0033 결정 4) ⑤ 보이드 (ADR-0026 결정 3) | 원본 연산은 **뚫기(cuts)**, 파생 빼기는 **관통 빼기(joins)**, 계산 결과만 **구멍(holes, 안쪽 순환)**, 바깥 윤곽에 닿으면 **홈** |
| K6 | 겹치기 · 겹침 · 겹쳐 얹기 · 겹쳐 읽기 | 다른 뜻 | ① 올리기를 계산하는 DCEL 연산 overlay (#49) ② 아이젠만의 superimposition '겹쳐 얹기'와 superposition '겹침' (#55) ③ 질서 변형 액션의 하나 '겹침' (ADR-0005 결정 5) ④ 사례를 겹쳐 불변식을 뽑는 읽어내기 '겹쳐 읽기' (R-2026-12-13-lineage-map-typology) ⑤ 구역의 '실과 겹침 허용'과 간섭 구역 (ADR-0030 결정 4) | **겹치기 = DCEL 연산만.** 아이젠만 두 말은 원어를 붙여 쓴다. ③ 이 어느 뜻인지는 결정 요청 (다). 상태로서의 겹침은 '겹친 자리' |
| K7 | 판 | 다른 뜻 | ① 슬래브(판 식, 판 끝, ADR-0021·0026) ② 창 유리판 pane flat·curved('flat 판이 벽 두께를 넘으면', ADR-0025 결정 2) | **판 = 슬래브.** 창은 **창 판(pane)** 이라고 쓴다. 판과 슬래브는 같은 말로 둘 다 쓴다 |
| K8 | 관통 | 다른 뜻 | ① 수직 부재가 수평 부재를 지나 위로 가는 일 (ADR-0027 결정 2, ADR-0032 결정 1) ② '관통 실' = 여러 층에 걸친 실 (R-2026-12-10-architectural-parts-v0 그림, 12-10 회의 후보) ③ '보이드(여러 층 관통)' (ADR-0013 결정 7) ④ 관통 빼기 joins | **관통 = ① 만.** ② 는 '걸친 레벨 범위의 실'(ADR-0030), ③ 은 '여러 층 보이드', ④ 는 '관통 빼기' |
| K9 | 경로 | 다른 뜻 | ① 축의 일반형인 질서 원자 (ADR-0030 결정 4) ② 옛 벽 칸 path 와 '숙주 벽 경로 위 거리 s' (ADR-0011 결정 1, 벽 v0.3 에서 ends 로 바뀜) ③ 난간 path, 파생 선 (ADR-0035 결정 3) ④ 외부까지의 통행·피난 경로 (ADR-0023 결정 3) | **경로 = 질서 원자 ① 만.** ② 는 '벽 축(변)', ③ 은 '난간 선', ④ 는 '피난 동선'. 난간 칸 이름 path 는 결정 요청 (나) |
| K10 | 실 ID · 공간 ID | 다른 말 | ADR-0024 는 '실 ID', ADR-0031 제목은 '공간 ID'. 둘 다 face 에 붙는 IfcSpace 의 ID 다 | **실 ID.** 구역·대지도 공간 요소라 '공간 ID'는 넓다 |
| K11 | 바깥 · 외부 | 다른 뜻 | ① 바깥 face = 외부, 무한한 face (ADR-0020 결정 4) ② 바깥 실 = 대지 위 이름 붙은 실 (ADR-0035 결정 5) ③ face 의 바깥 경계 outer CCB (ADR-0024) ④ IfcExternalSpatialElement 바깥 영역 (EL-IfcSite-site §1) | **외부 = 바깥 face 만.** '바깥 실', 'face 의 바깥 경계'는 그대로. ④ 는 원어로 |
| K12 | 층 | 다른 뜻 | ① 공간 묶음 storey (ADR-0010) ② 벽체 구성의 층 layer (ADR-0005 결정 1) ③ 일상어로 레벨과 섞어 씀 | **층 = storey.** 벽체 구성은 '켜'(추정, 업계 용어 확인 필요). 높이는 언제나 '레벨' |
| K13 | 면 · face | 다른 뜻 | ① DCEL 이 나눈 평면 영역 face (ADR-0020) ② 물체의 표면: 벽의 'S1 쪽 면', 받침 바깥 면, 외벽 구조체 면 (ADR-0020 결정 3, ADR-0021 결정 2, ADR-0032 결정 2) | 위상 영역은 **face**(번역하지 않음), 물체 표면만 **면** |
| K14 | 경계 | 다른 뜻 | 실 경계(half-edge), 가상 경계, 대지 경계(필지 합), 구역 경계, 뷰의 위 경계(top), face 의 바깥 경계 | 언제나 '무엇의 경계'로 쓴다. 관계 이름은 **둘러쌈(bounded_by)** |
| K15 | 0점 · 0점 선 · 받침 면 · 받침 바깥 면 · 영점 | 다른 말 | 같은 선을 ADR-0032 결정 2 는 '0점 = 받침 바깥 면', ADR-0033 결정 3 은 '0점 선', 회의는 '영점'이라 했다 | **0점 선** |
| K16 | 등급 | 다른 뜻 | ① 주장의 근거 수준 원문확인·2차자료·추정 (CLAUDE.md 규칙 7) ② 변경의 머지 방식 A·B·C (CLAUDE.md 등급) ③ 계단실 등급 stair_grade 직통·피난·특별피난 (ADR-0033 결정 1) | **근거 등급 / 변경 등급 / 계단실 종류**(칸 이름 stair_grade 는 그대로) |
| K17 | 라벨 · 표지 · 기술자 | 다른 뜻 | ① 라벨 = 액션이 붙이고 지우는 상태 프로퍼티 (ADR-0012 결정 5) ② 겹치기 라벨 = 계산 중 face 에 붙는 두 값 (#49) ③ 실 용도 표지 = 분류 칸 (ADR-0033 결정 1) ④ 기술자 = 결과에 남는 성질 (ADR-0003). '통행 가능'은 라벨(ADR-0012)에서 기술자(ADR-0014 결정 5)로 바뀌었다 | **라벨 = ① 만.** ② 는 '겹치기 표시', ③ 은 '표지', ④ 는 '기술자' |

## 9. 짧은 풀이 (회의·보고서가 처음 쓸 때)

책임자 피드백(12-10 회의): 용어는 처음 나올 때 한 줄로 풀어 쓴다. 아래는 그때 붙여 쓸 두세 문장이다. 저장소 밖 일반 지식은 `(추정)`.

- **DSL(형식 언어)**: 설계안을 글로 적는 우리 전용 언어다. 동사는 액션, 명사는 이름 붙은 요소, 형용사는 기술자다. 도면(기하)과 말(자연어)은 모두 이 글에서 나오고 다시 이 글로 돌아온다. (ADR-0003 결정 1·2)
- **IFC**: buildingSMART 가 정한 건물 정보 교환 표준이다(추정). 벽은 IfcWall, 실은 IfcSpace 처럼 요소마다 클래스가 있고, 우리는 정의를 이 표준에 최대한 맞춘다. 부분·매스·유형은 IFC 밖의 우리 스키마로 둔다. (ADR-0019, ADR-0003 결정 9)
- **DCEL(이중 연결 변 목록)**: 평면을 나눈 그림을 꼭짓점·변·영역(face)의 연결로 적는 자료 구조다. 벽을 그으면 방(face)이 저절로 나뉘고, 어느 방이 어느 방과 붙는지가 계산된다. 엔진은 층마다 평면 하나를 DCEL 로 둔다. (ADR-0020 결정 1·4, R-2026-12-11-dcel-topology C22)
- **half-edge 와 twin**: 벽 하나를 양쪽 방향 화살표 둘로 쪼갠 것이 half-edge 이고, 둘은 서로의 twin(짝)이다. 화살표마다 왼쪽에 방 하나가 있어서, 벽의 양쪽 면이 각각 어느 방의 경계인지 바로 안다. IFC 의 2차 공간 경계와 같은 단위다. (ADR-0020 결정 4, R-2026-12-11-dcel-topology C18)
- **face · 외부 · 바깥 경계 · 안쪽 순환**: face 는 DCEL 이 나눈 한 영역이고, 방 하나가 보통 face 하나다. 건물 밖 무한한 영역이 외부(바깥 face)이고, 방의 둘레가 바깥 경계, 방 안에 떠 있는 기둥 섬 같은 둘레가 안쪽 순환(구멍)이다. (R-2026-12-11-dcel-topology C19)
- **B-rep(경계 표현)**: 입체를 그 겉면들(면·모서리·꼭짓점)의 연결로 적는 방법이다(추정). 엔진은 평면 위상에는 DCEL 을, 요소의 입체에는 B-rep 이나 IFC 식 돌출 솔리드를 쓴다. (ADR-0020 결정 1)
- **돌출 솔리드(SweptSolid)**: 단면 윤곽을 한 방향으로 밀어 만든 입체다. 기둥은 단면을 아래 끝에서 위 끝까지, 보는 경로를 따라 민다. (EL-IfcColumn-column 형상·기하, EL-IfcBeam-beam 기하)
- **medial axis(중심축)**: 방 윤곽 안에서 두 벽 이상과 같은 거리에 있는 점들을 이은 뼈대 선이다(추정). 좁은 복도에서는 복도 가운데 선이 되고, 실 기준점은 이 선 위에서 벽과 0.5 m 이상 떨어진, 무게중심에 가장 가까운 점으로 잡는다. (ADR-0031 결정 2, MTG-2026-12-12 4절)
- **가장 깊은 자리(pole of inaccessibility)**: 다각형 안에서 윤곽에서 가장 먼 점이다. 격자를 반복해 나누는 방법으로 정한 정밀도 안의 답을 찾는다. 실 폭이 2 m 보다 좁아 medial axis 규칙이 안 될 때 기준점으로 쓴다. (R-2026-12-12-dcel-local-edits C17, ADR-0031 결정 2)
- **NURBS**: 조정점과 가중치로 자유 곡선을 적는 표준 곡선 표현이다(추정). 우리는 DCEL 변 기하를 직선·원호부터 지원하고, NURBS 는 허용 오차 규칙을 정한 뒤 붙인다. 덧붙이는 영역의 등분 내밂을 잇는 방법 하나로 먼저 쓰였다. (ADR-0020 결정 2, ADR-0032 결정 2)
- **세 점 호와 처짐**: 원호를 두 끝점과 호 위 한 점(mid)으로 적는 방법이고, IFC 의 IfcArcIndex 와 같은 꼴이다. 처짐(sagitta)은 현 가운데에서 호까지의 높이로, 호가 얼마나 불룩한지를 한 숫자로 말한다. (ADR-0025 결정 1, R-2026-12-11-curved-wall-room C14, ADR-0033 결정 2)
- **겹치기(overlay)**: 두 평면 분할을 포개 교점에서 변을 나누고, 생긴 조각마다 어느 쪽에 속하는지 적는 계산이다. 공간을 위에 올리는 '올리기'를 DCEL 에서 이렇게 계산한다. (#49, R-2026-12-12-dcel-local-edits C18 추정)
- **공간 구문론의 깊이와 RRA**: 실을 점으로, 드나드는 문·트임을 선으로 그린 그래프에서 한 실까지 몇 단계를 거치는지가 깊이다. RRA 는 평균 깊이를 실 수 효과를 지워 정규화한 값으로, 낮을수록 건물 안에서 잘 통하는 자리다(추정). (#55, R-2026-12-15-lineage-translation-2 브랜치)
- **형태 문법(shape grammar)**: 형태와 '이 모양을 찾으면 저 모양으로 바꾼다'는 규칙으로 설계를 생성하는 체계다. 형태는 최대선, 곧 더 긴 선의 일부가 아닌 선의 집합으로 적는다. 팔라디오·프레리 문법이 대표 예다. (R-2026-12-07-stiny-shape-grammar C2, C9, C19)

## 10. 후보 (12-20 계획 회의에서 커밋한 #96 #99, 시험 이름)

아직 정의 표에 올리지 않은 후보다. 뜻은 각 보고서의 주장표를 따른다. 다음 용어집 갱신 카드가 표로 옮긴다.
- #96(`research/reports/2026-12-20-building-types/`): 보는 관계, 물건의 흐름, 한때의 몰림, 들어가는 확인, 바닥의 주인. 안사람·손님: 가르는 것은 머문 시간이 아니라 공간을 다스리는 힘이다(학생·환자·투숙객도 손님).
- #99(`research/reports/2026-12-20-plan-forms/`): 이음, 앙필라드, 방들의 그물, 분배 홀, 전실, 포이어, 콩코스, 로지아, 포르티코, 클로이스터, 포켓(포셰), 서번트·서브드, 열린 한 칸, 범위가 붙은 형식 기록(ADR-0042).
- 빠진 품사 메모(#99): 동사 두르기·뒤집어 놓기, 관계 섬긴다·내려다봄, 통행 칸의 길이 비, 대칭짝.
- 12-25 회의(ADR-0066~0069): 직렬 액션·병렬 액션, 매크로 액션, 조합 판정 네 값(불가·조건부·가능·미정), 필요한 것 / 정하는 것, 조건 풀기, 메모(조합 카드), **기물**(놓는 것. 가구보다 넓은 이름), 맞춤 조건(위아래가 서로 맞추는 치수).
- #120(`research/reports/2026-12-25-action-relations/`): 열어 준다, 겨룬다, 흔든다, 상관없다, 다듬는다, 되돌린다, 순서 버릇, 요구 자리표, 교환 시험.
- #124(`research/reports/2026-12-25-form-overlap-merge/`): 동의어 묶음, 갈래 사이 짝, 표 밖 형식.
- #128(`research/reports/2026-12-25-viewer-switch-clipping/`): 자르는 면, 남기는 쪽, 자른 면 채움(포셰), 위치도, 그림판, 돌리 줌, 단면 투시, 평면 투시, 단면 축측, 계단식 절단.
- #130(`research/reports/2026-12-25-visual-representation/`): 그림체, 선 위계, 올려다본 액소노, 껍질 벗기기, 단계 매스 다이어그램.
- #121(`research/reports/2026-12-25-parking-depth/`): 회전 궤적, 설계기준자동차, 완화구간, 내변반경, 순환 차로와 막다른 차로, 전이층.
- #122(`research/reports/2026-12-25-furniture-types/`): 몸체, 쓰는 자리, 놓는 자리, 작업 통로.
- #123(`research/reports/2026-12-25-planting-landscape/`): 배식 형식, 심을 때 크기 / 자란 뒤 크기, 식재 개체 / 식재 면, 최소 토심, 비운 마당.
- 12-26 회의(ADR-0070·0071): 정의상 불가 / 사례상 불가, 보이는 뼈대 / 나르는 뼈대, 구법(벽의 기술자), 덮어쓰기 줄, 불가 후보.
- #134(`research/reports/2026-12-26-elevation-types/`): 나눔 단위, 구멍 벽, 띠창, 뼈대 격자, 유리 격자, 패널 판, 이음매 없는 면, 드러난 뼈대, 켜 입면, 흩은 창, 열주(입면 유형), 간판 앞면, 줄눈, 면의 굽음, 외피 두께, 구조 무늬 면, 걷는 켜.
- #135(`research/reports/2026-12-26-structural-systems/`): 구조 형식, 세로 받침, 바닥 방식, 옆힘 받침, 전이(전이보·전이판·전이층), 기둥머리 판, 물림과 내밈, 외피 튜브, 그 아래 높이.
- #138(`research/reports/2026-12-26-facade-constructions/`): 재료·구법 짝, 줄눈 격자, 창 깊이, 맞춤 검사 K1~K3.
- #136(`research/reports/2026-12-26-combination-test/`): 칸, 정함 / 필요, 옮길 칸, 칸 짝 / 시험 짝, 범위 떼기.
- #137(`research/reports/2026-12-26-interval-solving/`): 항, 묶는 끝, 빠듯함, 지렛대, 미정(끝값 확인).
- #133(`research/reports/2026-12-26-tree-generators/`): 공간 채우기, 재귀 가지, 꼴 비율, 지지 쓸기, 잎 덩어리, 구름 그리기, 만든 뒤 맞추기.
- 12-27 회의(ADR-0072~0074): 구조 선, 먼저 정한 쪽, 푸는 길, 꼭 필요한 것 / 기본값, 곁들인 숫자(KPI).
- #148(`research/reports/2026-12-27-one-building-merge/`): 치수 기준선, 덮어쓰기의 까닭, 옆힘을 받는 것.
- #139(`research/reports/2026-12-27-plan-elevation-fit/`): 방 구간, 면 자리 집합, 자리 꼴(구간·점·고정).
- #149(`research/reports/2026-12-27-combination-v1/`): 새 빈 짝, 어긋난 칸, 층 윤곽 칸.
- #125(`research/reports/2026-12-27-room-fit/`): 놓는 방법의 수, 남는 바닥, 문턱, 비움(몸체 없는 기물), 묶음.
- #142(`research/reports/2026-12-27-parking-ramp/`): 완화구간, 내변반경, 차로 높이, 회전 궤적 검사, 들어갈 차.
- #143(`research/reports/2026-12-27-basement-first/`): 진입 둘, 보차 교차, 나란히 걷는 길이, 구멍 자리.
- #126(`research/reports/2026-12-27-shading-devices/`): 차양(종속 원자), 차양판, 세로 핀, 브리즈솔레이유, 해 조건.
- 12-28 회의(ADR-0075·0076): 액션의 까닭, 쓸 수 있다 / 쓰면 좋다, 비킴 세 겹(잠금·차례·가중치), 건물다움.
- #152(`research/reports/2026-12-28-semi-real-color/`): 대표 색, 사실적인 정도.
- #153(`research/reports/2026-12-28-twisted-mass-variants/`): 거는 자리, 골격(치수를 뺀 액션의 줄), 꼬기.
- #154(`research/reports/2026-12-28-wall-window-structure-ranges/`): 모음(한 토막), 피함(여러 토막), 잠금.
- #155(`research/reports/2026-12-28-ramp-basement/`): 반원 호형, 코어 기준 차로 / 램프 기준 차로, 램프 머리, 끝 이음.
- #156(`research/reports/2026-12-28-essential-defaults/`): 거는 자리(전체 / 일부), 푸는 사다리.
- #141(`research/reports/2026-12-28-apartment-stairhall-case/`): 확장 전 넓이, 쓰는 넓이, 칠한 콘크리트(내단열).
- #140(`research/reports/2026-12-28-kunsthal-case/`): 특징 목록, 기억 판, 지나는 길(범위 구멍), 의도한 어긋남, 면 안 가로 구간.
- 12-29 회의(ADR-0077·0078): 받치는 것(아래·위·옆·기둥), 맞춘 선, 어긋냄의 까닭, 정돈, 조작 사전.
- #158(`research/reports/2026-12-29-neighborhood-dims-reasons/`): 흔한 구간, 관측 구간, 드문 쪽, 사선 자르기.
- #159(`research/reports/2026-12-29-outline-mass-v1/`): 층 조각, 주된 생각, 돕는 액션, 골격.
- #162(`research/reports/2026-12-29-buildingness-sources/`): 붙는 것, 덧붙이는 액션, 밖의 검사, 좌표로 적는 말 / 다듬은 말.
- #163(`research/reports/2026-12-29-unwritten-forms/`): 판 따라 높이(높이 기준), 받는 방식("의도한 어긋남"을 대신함), 가로 구간, 지나는 길.
- #127(`research/reports/2026-12-29-finish-map/`): 실 마감표, 가장자리 마감, 안 모서리 / 밖 모서리, 나눔선.
- 1/1 회의(ADR-0081): **붙을 자리**(액션이 붙는 곳), 받는 자리 / 내놓는 자리, 바라는 자리(기능이 원하는 곳), 앉는 자리(사람이 앉는 곳, #146), 변형, 여섯 칸(대상·자리·깊이·되풀이·변화·맞춤), 겹방 두르기, 조각 돌리기, 라움플란.
- #182(`research/reports/2027-01-01-mass-operation-combos/`): 엮음, 이어받음, 대비, 따로, 자리 다툼.
- #184(`research/reports/2027-01-01-mass-facade-theory/`): 면의 깊이, 맞춤, 켜, 장식된 헛간 / 오리.
- #175(`research/reports/2027-01-01-mass-generator-v2/`): 맞추는 것, 크기의 출처, 언제 쓰나, 직렬 주차.
- #146(`research/reports/2027-01-01-yard-sequence/`): 머무는 면, 등질 것, 볼 것 / 가릴 것, 지름길 선, 그늘나무 자리, 문 나무.
- #185(`research/reports/2027-01-01-viewer-neighborhood/`): 넓게 흐림, 앞 이웃.
