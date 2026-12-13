---
id: ops-progress
version: 0.1.0
status: draft
owner: secretary
updated: 2026-12-13
---

# 진행 메모

세션 사이의 인계용 메모다. 각 작업은 끝날 때 자기 부서 절의 맨 위에 한 줄을 추가한다.
형식: `- YYYY-MM-DD: 한 일 / 남은 일 / 다음에 볼 것 (#이슈, PR 링크)`
오래된 줄은 비서실이 주간 보고 때 `ops/progress-archive.md`로 옮긴다. 절마다 최근 10줄만 남긴다.

## intake

## research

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

## lang

## dev

## review

## secretary

- 2026-12-13: 계획 회의. 카드 6장 커밋, 결정 9건(ADR-0033·0034 초안), W51 카드 22장(#58~#76 + #55 #49 #7)과 스케줄표. / meetings/2026-12-13-planning.md
- 2026-12-12: 조립 회의. #46 #47 #12 커밋, 결정 6건 + M1 원자 목록 v2(15개, ADR-0030 대체). ADR-0030~0032 초안. 표본 검증 3건(IfcSpatialZone·IfcArcIndex 원문 확인, IfcSpace 절반). 계보 v2 카드 #54~#56, 후속 #53. 일요일 칸 #52 #54 / #50 #51 / #53 #56. 조립본 https://claude.ai/artifact/5SMVBTTcjwD23oyzTYJHnW / meetings/2026-12-12-assembly.md
- 2026-12-11: 저녁 회의. #38~#43 모두 커밋. 결정 10건, ADR-0024~0029 초안. 카드 설명 형식을 "요약 정리"로(도판 + 한계 + 결정). 토요일 카드 #46 #47 / meetings/2026-12-11-evening.md
- 2026-12-10: 저녁 회의. #31~#36 커밋. ADR-0020(DCEL)·0021(판 가장자리)·0022(기본설계 체크리스트)·0023(문 피난 방향) 초안. 금요일 카드 #38~#43 / meetings/2026-12-10-evening.md
- 2026-12-09: 저녁 회의. #17 #27 #29 #30 커밋. ADR-0017(접합부·재료군)·0018(수직 부재 위끝)·0019(표준에 맞춤) 초안. 보가 원자 목록에 없음 → #31. 건축적 부분(외피·코어·주차·조경 등)을 기본설계 수준까지 유형화 → #35 #36. 생성 시험 유형화 → #33 #34 / meetings/2026-12-09-evening.md
- 2026-12-08: 저녁 회의. #3 #14 #15 #16 #24 커밋, #12 토요일로 보류. ADR-0013~0016 초안, 새 카드 #27(축 밖의 질서) / meetings/2026-12-08-evening.md
- 2026-12-07: 저녁 회의. 카드 6장 커밋, ADR-0009(결정 요청 한도 없앰)·0010·0011·0012 초안, #24 카드, 스케줄 스크립트 수정(st:review = 끝난 카드, --from 앞 날 유지) / 보고서 아티클 형식·도판 확충은 별도 PR / meetings/2026-12-07-evening.md
- 2026-12-06: 계획 회의. ADR-0005·0006 초안, 회의·리포트 스킬과 템플릿 개선, 스케줄표 스크립트, /elements/ 페이지, W50 카드 12개(#3~#6, #10~#17) / 로드맵 압축·리뷰 부서 결정 대기, claude.ai 예약 시각 추가 / meetings/2026-12-06-planning.md
