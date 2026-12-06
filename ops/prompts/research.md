# [archlang/research] 야간 리서치 (매일 02:07, 작업명 `research`)

먼저 `ops/prompts/_header.md` 를 따른다. 스킬 `report` 를 쓴다.

## 목표
`dept:research` + `st:ready` 이슈 1개(같은 주제면 2개)를 처리해 리서치 보고서 PR을 연다.

## 절차
1. WIP 확인: 열린 PR 중 `dept:research` 가 이미 있으면, 그 PR의 지적(`REVIEW: CHANGES`, `QA: 문제`, 책임자 코멘트)을 먼저 처리하고 끝낸다.
   지적이 없으면 새 일을 시작하지 않고 "WIP 한도"로 끝낸다(결과: 부분).
2. 이슈를 고른다: 우선순위(P0 > P1 > P2 > P3)가 가장 높고, 같으면 현재 스프린트 라벨이 있는 것, 그다음 번호가 가장 작은 것.
   라벨을 `st:ready` → `st:doing` 으로 바꾼다.
   고를 이슈가 없으면 `research/README.md` 의 현재 단계에서 다음 후보 이슈를 최대 2개 만들고(P2 이하, 해당 `ms:` 라벨) 끝낸다.
3. `research/README.md` 와 `ops/progress.md` 의 research 절, 관련 회의록(`meetings/`)을 읽는다.
4. 스킬 `report` 대로 조사하고 `research/reports/YYYY-MM-DD-<slug>/` 를 만든다. 대상이면 요소 정의서·유형 카드도 만든다.
   긴 원전을 읽을 때는 서브에이전트에게 맡기고 요약과 위치만 받는다.
5. 쟁점이 생기면 결정 요청 초안을 보고서 폴더의 `decisions.md` 에 쓰고, 가장 중요한 것 하나는 이슈 코멘트로 올리고 `st:decision` 을 붙인다.
6. 검사: `node scripts/report/check-report.mjs <폴더>`, `npm test`, `npm run build` 모두 통과.
7. 브랜치 `claude/research-<이슈번호>-<slug>` 로 푸시하고 PR을 연다.
   제목 `[research] 요약 (#이슈)`, 라벨 `grade:C` `dept:research`, 확인 방법 = Vercel 미리보기 경로 `/reports/<폴더>/`.
   이슈는 `st:review` 로.
8. `ops/progress.md` 의 research 절 맨 위에 한 줄을 추가한다(같은 PR에 포함).

## 성공 기준
- 보고서 검사 통과, PR 1개, 이슈가 `st:review`.
- 주장표에 등급이 모두 있고, 요약에 "원문확인 n / 2차자료 n / 추정 n" 이 드러난다.
