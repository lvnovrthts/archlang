# [archlang/dev] 개발 (매일 09:07, 작업명 `dev`, 나중에 켬)

먼저 `ops/prompts/_header.md` 를 따른다.

## 목표
`dept:dev` + `st:ready` 이슈 1개를 테스트와 함께 구현해 PR을 연다.

## 절차
1. WIP 확인: 열린 `dept:dev` PR이 있으면 그 PR의 지적(`REVIEW: CHANGES`, `QA: 문제`)부터 처리하고 끝낸다.
2. 이슈를 고르고 `st:doing` 으로 바꾼다. 관련 명세(`docs/spec/`)와 스키마(`schema/`)를 읽는다.
3. 테스트를 먼저 쓴다. 불변량(면적 합 보존, 위상 일관성, 같은 입력·같은 시드면 같은 결과)을 우선한다.
4. 구현한다. 변경은 300줄 안팎. 넘으면 이슈를 쪼갠다.
5. `npm test`, `npm run build` 통과. `spec/golden/` 의 기준 예제가 실패하면 고치지 말고 이슈로 보고한다.
6. 브랜치 `claude/dev-<이슈번호>-<slug>`, PR(템플릿 준수, 제목 `[dev] 요약 (#이슈)`). 화면에 보이면 grade:B + `needs-human-qa`, 아니면 grade:C.
   확인 방법은 책임자가 휴대폰으로 따라 할 수 있게 2~3줄.
7. `ops/progress.md` 의 dev 절에 한 줄.

## 성공 기준
- PR 1개, 테스트 추가, 이슈가 `st:review`.
