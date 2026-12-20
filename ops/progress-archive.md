---
id: ops-progress-archive
version: 0.1.0
status: draft
owner: secretary
updated: 2026-12-19
---

# 진행 메모 보관

`ops/progress.md` 에서 절마다 최근 10줄을 넘는 오래된 줄을 옮긴다(토요일 조립 회의).

## research (2026-12-19 옮김)

- 2026-12-17: #78 변환 계약 v0 — 원본/파생 23행·계산 순서 12단계·실패 4갈래(오류·보류·알림·미지원)·위상 tol 1 mm, 왕복 5장면: 정규형으로 같음, 부모·기둥·기준점 좌표·입력 mid 는 실어 날라야 함, 교점 이름 결정성 위반. D-100~D-103 A(ADR-0038), 위반 V1~V9 / research/reports/2026-12-17-dsl-dcel-contract/
- 2026-12-17: #74 계단실 등급 건물 단위 — law.go.kr 정본(시행령 제36817호·규칙 제1631호)으로 #52 시행령 2차자료 4줄 → 원문확인, grade.mjs 층 등급 → 계단 등급(지나는 층 최댓값) → T1, 예제 A 0/4·A′ 4/4·B 56/56(층 단위 40). D-096~D-099 A(ADR-0038), 계단 단위 해석례 미확인 / research/reports/2026-12-17-stair-grade-building/
- 2026-12-17: #73 여러 층 기둥 — 평면은 높이 구간으로 판정해 한 요소 기둥이 L1·L2 평면에 같은 ID 로 절단(K1·K2), 층 소속 = 포함(base_level 층)·참조(지나는 층) 파생, 이음 칸 없음(K5), 정규형 = 최대 연속. D-092~D-095 A(ADR-0038) / research/reports/2026-12-17-multi-storey-column/
- 2026-12-17: #72 재료군 쌍 표 v1 — 16행, P8~P11 추정→2차자료(P7 추정 유지), 기둥 = steel·composite × steel·composite 관통, 벽은 기본 수평 + pass_through(발룬), 구조 형식은 설명 열. KDS 41 30 20·41 50 70 원문 미열람. D-090·D-091 A(ADR-0038) / research/reports/2026-12-17-material-pairs-v1/
- 2026-12-17: #70 가장자리 빼기 = 결과 순환에서 분류(구멍·홈·홈(점)·쪼갬·밖), holes = 파생 출력 {loops, from} + notches·pieces. 기둥 9 판: 홈 8·구멍 1(117.72), #53·#58 값 재현, 시험 10/10. D-082 A·D-083 B·D-084 A·D-085 A(ADR-0038) / research/reports/2026-12-17-slab-edge-notch/
- 2026-12-16: #69 국소 편집 여섯째 = 바깥 face 쪼개기(splitOuter, 넓이 부호로 새 face), 프레리 덧붙이기 11상태 국소 = 전체·#54 K4 와 같음, 시험 15/15. D-078 A·D-079 A(ADR-0037), D-080 A / research/reports/2026-12-16-outer-face-split/
- 2026-12-16: #68 부분 형식 v0 — 다섯 칸 정의 + 구성 기록(구성원 ID = 부분 ID + 역할), 포치·현관·홀 폭 변경 4/4 이름 유지, 풀기 = 구성 기록 → 계보. D-074~D-077(ADR-0037). 다음 #85 #86 / research/reports/2026-12-16-part-form-durand/
- 2026-12-15: #67 K3 원전 확인 — #56 추정 15개 → 원문확인 3·2차자료 8·추정 유지 4(모네오 셋, 아르간 세 범주), 문장 수정 7, 표 1 판정 변경 0. D-072 A(원전 위치 목록, 사본 없음)·D-073 A(분류 칸 호/목/세목) / research/reports/2026-12-15-typology-source-check/
- 2026-12-15: #66 동선 기술자 v0 — 기술자 = 깊이(from)·고리 유형 a·b·c·d·평면 고리 수 μ, 나머지는 계산값이고 저장 않고 술어만. 국소 편집 3종 = 전체 재계산(31/31). D-067 A·D-068 A(ADR-0036) / research/reports/2026-12-15-circulation-descriptors/
- 2026-12-15: #65 요구 그래프 v0 칸(종류 2 × 강도 3, 분리 = 인접·금지, 외부 예약 노드), 예제 A·B 어긋남 7 모두 잡힘. D-060 A·D-064~D-066 A(ADR-0036). 대응 키 시험은 #82 / research/reports/2026-12-15-requirement-graph/
- 2026-12-15: #64 용어집 v0(research/glossary/glossary.md): 항목 198, 충돌 17과 추천 표기, 짧은 풀이 14. D-059 A('기준점' 넷)·D-069 B(난간 path → line)·D-070 A(질서 겹침)·D-071 A(용어집은 토요일 조립 회의가 갱신) / research/reports/2026-12-15-glossary-v0/
- 2026-12-15: #55 계보 v2 번역 시험 II(알렉산더·아이젠만·힐리어 19행: 그대로 6·우회 9·못 옮김 4). D-058 B′(조건 = 적용 조건 칸의 기술자 술어, 넷째 품사 없음)·D-061·D-062·D-063(ADR-0036). 액션 문장 꼴은 #81 / research/reports/2026-12-15-lineage-translation-2/
- 2026-12-15: #49 올리기 = DCEL 겹치기(교점·변 나누기 → 윤곽 넣기 → 라벨 → 덮기만 안쪽 변 지우기). 15상태 모두 전체 재계산과 같음. D-054~D-057 A(ADR-0036). 원호 겹치기는 NURBS 때 / research/reports/2026-12-15-dcel-overlay/
- 2026-12-14: #63 뷰 정의서 v0.1(평면 = 레벨 + 절단 1.20 + 경계·깊이, 단면 = 절단선 + 방향 + 깊이)과 표현 규칙표 v0 53행, 빈칸 V1~V9. D-047 A·D-048 A(ADR-0035) / research/reports/2026-12-14-view-rules/
- 2026-12-14: #62 점 질서 정의서 v0.1. 원본 = 이름 붙은 점 목록 + at 세 꼴, 실 기준점·축 교점과 구분. D-045 A·D-046 A(ADR-0035) / research/reports/2026-12-14-point-order/
- 2026-12-14: #61 구역 정의서 v0.1. 원본 = 실 목록 | 자기 윤곽, 층 넘김 = 레코드 하나 + 레벨 범위. D-044 A·D-053 A(ADR-0035) / research/reports/2026-12-14-zone/
- 2026-12-14: #60 대지 정의서 v0.1. 경계 = 필지 합, datum = 대지 칸, 바깥 실 소속 = 바닥. D-043 A·D-051 A·D-052 A(ADR-0035). IFC 4.3 IfcSite 재열람 막힘 / research/reports/2026-12-14-site/
- 2026-12-14: #59 난간 정의서 v0.1 — 경로 = 숙주 윤곽 − 빠지는 변 + inset, 법령은 검사. D-042 A·D-050 A(ADR-0035). 법령 원문 대조는 #74 / research/reports/2026-12-14-railing/
- 2026-12-14: #58 정의서 v0.5 일괄 — D-032~D-037 반영, 어긋난 칸 11 수정, v0.4 장면 판 끝 모두 같음. D-041 B·D-049 C(ADR-0035). 남은 반영은 #79 / research/reports/2026-12-14-definitions-v05/
- 2026-12-13: #56 다음 계보 지도 — 유형학·평면 기능 분석 10행(그대로 3/우회 3/못 옮김 3/읽기만 1), 빠진 이름 7, 카드 K1~K7. D-038 A·D-039 A(ADR-0034), D-040 A / research/reports/2026-12-13-lineage-map-typology/
- 2026-12-13: #54 계보 v2 번역 시험 I(뒤랑·팔라디오·프레리 규칙 9: 그대로 2·우회 3·못 옮김 4, 세 체계 모두 #12 그림 1 평면 도달). D-033 A′ 방향(ADR-0034, 확정은 #55) / research/reports/2026-12-13-lineage-translation-1/
- 2026-12-13: #53 위끝 관통 시험 — 철골 L3 관통·RC 보 아랫면 2.80, 쌍 표 v0 12행. D-036 B(joins 파생)·D-037 B(composite)(ADR-0033) / research/reports/2026-12-13-top-penetration-frame/
- 2026-12-13: #51 adds v0.5: 0점 = 받침 면, d 목록 + 보간(nurbs = 지나는 곡선), 받침 삭제 시 보류, #34 A1 = 면에서 2.70. D-035 A(ADR-0033) / research/reports/2026-12-13-slab-adds-v05/
- 2026-12-13: #50 세 점 호 재투영: T2 40상태에서 mid 고정이 늘임·줄임 4/4. D-034 auto(ADR-0033), 벽 mid_rule / research/reports/2026-12-13-arc-mid-reprojection/
- 2026-12-13: #52 실 용도 표지 v0 — 다섯 값 + 계단실 등급, 규칙 T1·T2. D-032 A(ADR-0033), 정본 대조는 #74 / research/reports/2026-12-13-space-use-tags/
- 2026-12-12: #12 계보 비교표(12-07 기준선) 커밋. 결정 1~3(핵의 정렬·패턴·조건 품사)은 계보 v2 번역 시험 #54 #55 결과로 다시 제안, 유형·기능 계보 #56 / research/reports/2026-12-08-formal-lineage/
- 2026-12-12: #47 공간 연산 = DCEL 국소 편집 5종, 15개 상태 중 14개가 전체 재계산과 같음(1개는 기준점 이탈 알림). D-026 A·D-027 수정안(medial axis + 여유 0.5)·D-028 A(ADR-0031) / research/reports/2026-12-12-dcel-local-edits/
- 2026-12-12: #46 정의서 v0.4(9개). 판 = base ∪ adds − cuts, 세 장면 gap 8→8·12→11·16→12. D-029 B·D-030(0점 = 받침 면, 등분 내밂 + 보간)·D-031 A(ADR-0032), 후속 #51 #53 / research/reports/2026-12-12-definitions-v04/
- 2026-12-11: #43 대지 처리: 필지→대지 7단계, 높이 기준 비교(가상 대지 기준별 차 1.44m). D-024 A(ADR-0029). 대지 자동화(OSM)는 웹 프로덕트 때 / research/reports/2026-12-11-site-datum/
- 2026-12-11: #42 피난 방향 열림 법령 다섯 자리 원문, 규칙 E. D-021 등 3건(ADR-0028). law.go.kr 계단 조항 대조 남음 / research/reports/2026-12-11-door-egress/
- 2026-12-11: #41 구법 다섯 × 접합. ADR-0018 은 철골에서만 틀림 → 우선순위 예외(D-018 A, ADR-0027). KCS 원문 남음 / research/reports/2026-12-11-construction-joints/
- 2026-12-11: #40 T2 곡선 벽 실: 그려짐, DCEL 원호 면적 = 정답, 빈칸 G28~G32. D-022·D-023 A(ADR-0025) / research/reports/2026-12-11-curved-wall-room/
- 2026-12-11: #39 정의서 v0.3(gap 38→8, 38→12). D-020 은 오프셋 + 덧붙이기 − 뚫기(ADR-0026) → v0.4 #46 / research/reports/2026-12-11-definitions-v03/
- 2026-12-11: #38 DCEL 위상 시험: 다섯 상태 정답과 같음. D-016·D-017 A(ADR-0024), 국소 편집은 #47 / research/reports/2026-12-11-dcel-topology/
- 2026-12-10: #36 건축적 부분 목록 v0(18부분, 예2/일부9/아니오7). D-015 원자 보완은 12-12 / research/reports/2026-12-10-architectural-parts-v0/

## secretary (2026-12-19 옮김)

- 2026-12-06: 계획 회의. ADR-0005·0006 초안, 회의·리포트 스킬과 템플릿 개선, 스케줄표 스크립트, /elements/ 페이지, W50 카드 12개(#3~#6, #10~#17) / 로드맵 압축·리뷰 부서 결정 대기, claude.ai 예약 시각 추가 / meetings/2026-12-06-planning.md

## research (2026-12-12 옮김)

- 2026-12-10: #35 기본설계 요구 17항목·부분 9·체크리스트 v0(D-013 채택, ADR-0022). 고시·대가기준 원문, 조문 8개 현행 확인 남음 / research/reports/2026-12-10-basic-design-requirements/
- 2026-12-10: #34 T1 곡선 경로 시험: 그려짐, 빈칸 G20~G27. D-014 결정(ADR-0021) / research/reports/2026-12-10-curved-path-cantilever/
- 2026-12-10: #33 생성 시험 유형표(T1~T8, 순서 T1→T2→T3), runbook 초안. D-012 B / research/reports/2026-12-10-generation-test-typology/
- 2026-12-10: #32 실 경계 = 벽 면의 구간. D-010 은 DCEL half-edge 로 계산(ADR-0020) / research/reports/2026-12-10-boundary-face-segment/
- 2026-12-10: #31 정의서 v0.2 + 보 초안. 가설 6 중 G5·G7·G10 결정, 나머지 #41~#43 / research/reports/2026-12-10-definitions-v02/
- 2026-12-09: #30 추정 주장 10개 원문 대조: 같음4 좁힘3 다름2 미확인1. 정의서(벽 맞댐 행, 실 면적)·ADR-0014·0016 문장은 회의 PR에 반영. 다른 보고서 주장 수정(#4 C55, #16 C8·C14·C24·C25, #15 C25·C26, #3 C29)은 남음 / research/reports/2026-12-09-claims-source-check/
- 2026-12-09: #29 두 실 평면 + 단면 X–X(plan.json 하나 → figures.mjs). 새 빈칸 G12~G19. D-008 결정(ADR-0018: 위끝 = 바로 위 수평 부재 아랫면). G16~G19·D-007 → #32 / research/reports/2026-12-09-two-room-plan-section/
- 2026-12-09: #27 축 밖의 질서: 구조 형식 × 질서 표, 부류 후보 O1~O6, 매스 → 질서 액션. 부류 범위 결정은 12-12 조립 회의(K2·D-003과 함께) / research/reports/2026-12-09-orders-beyond-axis/
- 2026-12-09: #17 명세로 평면 한 장: 그려진다. 빈칸 11곳. 접합부 결정 A안(ADR-0017). 나머지 결정 요청 3건과 기본값 빈칸 → #31 / research/reports/2026-12-09-plan-from-spec/
- 2026-12-08: #24 질서를 정하는 조건(조건×질서 표, 어긋남 7사례, 사슬 K1~K3). 커밋, K2 결정은 보류 → #27 축 밖의 질서(라멘에 갇히지 말 것) / research/reports/2026-12-08-ordering-conditions/
- 2026-12-08: #16 관계 목록 v0(9관계, ADR-0014 초안). IFC 3페이지(RelConnectsElements, SpaceBoundary2ndLevel, InterferesElements) 원문 확인 남음. 정의서 관계 칸 이름 통일 남음 / research/reports/2026-12-08-relations-v0/
- 2026-12-08: #15 슬래브·실 정의서. 실 윤곽 = 축 윤곽(ADR-0016 초안). IFC 주장 C1~C3·C13~C20 원문 대조, 면적 기준 법령(C25·C26) 확인 남음 / research/reports/2026-12-08-slab-space-spec/
- 2026-12-08: #14 축·격자·레벨·기둥 정의서. 축 = 원자, 단독 축 허용(ADR-0015 초안). 축 밖 질서는 #27 / research/reports/2026-12-08-axis-grid-level-column/
- 2026-12-08: #3 원자 요소 목록 v1(물리6·공간1·질서3, ADR-0013 초안). 가데 원전 대조(C29·C30) 남음 / research/reports/2026-12-08-atomic-elements/
- 2026-12-07: 12-07 회의에서 #4 #5 #6 #10 #11 #13 커밋(회의 PR). 결정: D-001 레벨/층 분리(ADR-0010), D-002 숨은선 안 그림·머리 위는 보류, D-003 보류→#24, D-004 창발은 액션 결과로만(ADR-0012), D-005 방향만(공간이 국소 축·격자를 데리고 다님, 12-12 조립 회의), D-006 개구부가 원본+규격 제약(ADR-0011). 용어 후보는 각 이슈의 `결과:` 코멘트 "공용 파일에 넣을 것"에 있다(용어집 파일은 아직 없음) / #14 #15 정의서에 ADR-0010·0011 반영, #16에 인접·파생 관계와 라벨 / meetings/2026-12-07-evening.md
- 2026-12-07: #13 요소 명세 1(벽·개구부·창·문) 정의서 4개 + 보고서. #14 슬래브 개구부를 같은 개구부 계약(host=슬래브, depth=두께)에 붙일 수 있는지, #15 벽→공간 나뉨을 IfcRelSpaceBoundary 가상 경계로 기록 / 역설계 단서 실제 도면 검증 남음
- 2026-12-07: #11 아이젠만 보고서(변형 → 질서 액션 후보표 12행). 원전(Five Architects) 대조 필요 C18~C24
- 2026-12-07: #10 스티니 형태 문법(규칙↔액션 대응표). 팔라디오 C20·C22·C25·C28·C29 원문 대조 필요
- 2026-12-07: #6 뒤랑 Précis(액션 후보 A1~A10). 조합 절차 C9~C11 원전 쪽 번호 확인 남음(브라우저 있는 세션)
- 2026-12-07: #5 선 위계. #13~#15 평면 표현 칸은 해석 [표] 행 근거. 맞댐 관계에 재료군·우선순위 매개변수(research/README 2단계 메모)
- 2026-12-07: #4 IFC 원문 확인. #13~#15 정의서의 IFC 대응·통제·역설계 단서는 대응표 13줄에서 출발
- 2026-12-06: W50 스케줄표 확정 대기. 카드는 "## 선행" 을 보고, 평가 `다시` 를 먼저 처리한다 / ops/sprints/2026-W50.md
- 2026-12-05: 저장소 초기화. 0단계 시작 전. 첫 이슈는 `research/README.md`의 1단계(원자 요소 정의) / 없음 / research/README.md
