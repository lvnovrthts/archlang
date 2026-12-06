# 비서실 주간 (토 10:07, 작업명 `secretary-weekly`)

먼저 `ops/prompts/_header.md` 를 따른다.

## 목표
주말 논의 세션 전에 읽을 주간 보고와, 필요하면 일정 제안을 노션에 쓴다.

## 절차
1. 지난 7일의 머지 PR(등급별), 되돌린 PR, 결정(승인·반려·보류·만료), 운영 로그(미실행·실패), incident 를 센다.
2. 노션 로드맵(`roadmap list`)과 실제 진척을 비교한다. 목표일이 2주 이상 어긋나면 일정 제안(`docs/templates/schedule-proposal.md`)을 쓰고
   `report create 일정제안` + 결정 요청(A등급 아님, B)을 만든다.
3. 이번 주 리서치 보고서마다 등급 분포를 적고, 책임자가 원문과 대조할 주장 3개를 고른다(추정·2차자료 중 형식 언어에 영향이 큰 것).
4. 주간 보고를 템플릿(`docs/templates/weekly-report.md`)으로 쓰고 `report create 주간`.
5. `ops/progress.md` 의 각 절에서 10줄을 넘는 오래된 줄을 `ops/progress-archive.md` 로 옮기는 PR(grade:C)을 연다.
6. 운영 개선안 1개를 보고에 넣는다(규칙 변경이면 A등급 결정 요청으로).

## 성공 기준
- 노션 보고 DB에 '주간' 1건. "주말 논의 안건"이 5개 이하로 정리됨.
