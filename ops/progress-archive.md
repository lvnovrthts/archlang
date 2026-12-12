---
id: ops-progress-archive
version: 0.1.0
status: draft
owner: secretary
updated: 2026-12-12
---

# 진행 메모 보관

`ops/progress.md` 에서 절마다 최근 10줄을 넘는 오래된 줄을 옮긴다(토요일 조립 회의).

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
