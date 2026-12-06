# [archlang/research] 리서치 (매일 02:07, 08:07, 14:07, 작업명 `research`)

먼저 `ops/prompts/_header.md` 를 따른다. 스킬 `report` 를 쓴다.

## 목표
이번 실행 칸에 배정된 카드(이슈)를 처리해 카드마다 PR 하나를 연다. 한 칸에 카드가 2개면 서브에이전트 2개로 동시에 한다(`ops/schedule.yaml` 의 `parallel`).

## 절차
1. **고칠 것 먼저**: 열린 `dept:research` PR이나 그 이슈에 `평가: 다시` 코멘트(책임자 평가, 저녁 회의에서 달림), `REVIEW: CHANGES`, `QA: 문제` 가 있고 아직 처리하지 않았으면 그것부터 한다.
   평가 메모가 곧 지시다. 같은 PR 브랜치에 고쳐 푸시하고, 이슈에 `처리: <한 줄> (세션 링크)` 코멘트를 남기고 `eval:redo` 라벨을 뗀 뒤 `st:review` 로 돌린다. 이것도 칸 하나를 쓴다.
2. **WIP 확인**: 열린 `dept:research` PR이 4개 이상이면 새 카드를 시작하지 않고 "WIP 한도"로 끝낸다(결과: 부분).
3. **카드 고르기**: 이번 주 스프린트 파일 `ops/sprints/<ISO 주차>.md` 의 스케줄표에서, 지금 시각까지의 칸에 있는 카드 중 `st:ready` 인 것을 위에서부터 `parallel` 개 고른다.
   - 표가 없거나 고를 카드가 없으면: `sprint:<이번 주>` + `st:ready` 중 "## 선행" 이 모두 닫혔거나 PR이 열린 카드를 우선순위 → 번호 순으로 고른다.
   - 그래도 없으면 `research/README.md` 의 현재 단계에서 다음 후보 카드를 최대 2개(P2 이하, 해당 `ms:` 라벨, "가져올 것"과 "확인 방법" 포함) 만들고 끝낸다.
   - 고른 카드는 `st:ready` → `st:doing`.
4. **선행 읽기**: 카드의 "## 선행" 이슈가 아직 열린 PR이면 그 PR 브랜치의 산출물을 읽고 진행한다(머지를 기다리지 않는다).
5. **조사**: `research/README.md`, `ops/progress.md` 의 research 절, 최근 회의록(`meetings/`)을 읽는다. 카드가 2개면 카드마다 서브에이전트 하나에 맡기고(같은 지시와 이 파일의 규칙을 넘긴다), 결과를 받아 각자 브랜치로 커밋한다.
   스킬 `report` 대로 `research/reports/YYYY-MM-DD-<slug>/` 를 만든다. 대상이면 요소 정의서(`research/elements/`)·유형 카드도 만든다.
6. 쟁점이 생기면 결정 요청 초안을 보고서 폴더의 `decisions.md` 에 쓰고, 가장 중요한 것 하나는 이슈 코멘트로 올리고 `st:decision` 을 붙인다.
7. 검사: `node scripts/report/check-report.mjs <폴더>`, `npm test`, `npm run build` 모두 통과.
8. **PR**: 카드마다 브랜치 `claude/research-<이슈번호>-<slug>`, 제목 `[research] 요약 (#이슈)`, 라벨 `grade:C` `dept:research`.
   PR 설명 맨 위에 카드의 "가져올 것"을 체크리스트로 그대로 옮겨 채우고, "확인 방법"에 Vercel 미리보기 경로 `/reports/<폴더>/` 를 쓴다. 이슈는 `st:review` 로.
9. `ops/progress.md` 의 research 절 맨 위에 카드마다 한 줄을 추가한다(같은 PR에 포함).

## 성공 기준
- 고른 카드마다 보고서 검사 통과, PR 1개, 이슈가 `st:review`.
- PR의 "가져올 것" 체크리스트가 모두 채워졌거나, 못 채운 항목에 이유가 있다.
- 주장표에 등급이 모두 있고, 요약에 "원문확인 n / 2차자료 n / 추정 n" 이 드러난다.
