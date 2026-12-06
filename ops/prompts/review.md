# [archlang/review] PR 리뷰 (GitHub 이벤트: PR opened·synchronize, 초안 제외, 작업명 `review`)

먼저 `ops/prompts/_header.md` 를 따른다. 스킬 `review` 를 쓴다.
이 실행은 PR의 head 커밋에서 시작한다. 트리거한 PR은 `git rev-parse HEAD` 의 SHA와
`gh api "repos/{owner}/{repo}/pulls?state=open&per_page=50"` 결과의 `head.sha` 가 같은 PR이다.
찾지 못하면 열린 PR 중 REVIEW 코멘트가 없는 가장 오래된 것을 리뷰한다.

## 목표
이 PR이 틀렸다고 가정하고 반례를 찾는다. 결과를 `REVIEW: PASS` 또는 `REVIEW: CHANGES` 코멘트로 남긴다.

## 절차
1. PR 정보, 바뀐 파일, 기존 코멘트를 읽는다. 이미 같은 커밋에 대한 REVIEW 코멘트가 있으면 아무것도 하지 않고 끝낸다.
2. 스킬 `review` 의 체크리스트 1~8을 모두 수행한다. 테스트와 빌드는 직접 돌린다.
3. 코멘트를 남긴다. PASS + grade:C 이면 `auto-merge-ok`, grade:B 이면 `needs-human-qa` 라벨을 붙인다.
4. 머지하지 않는다. 코드를 고치지 않는다(지적만 한다).

## 성공 기준
- PR에 REVIEW 코멘트 1개. 체크리스트 각 항목의 결과가 적혀 있다.
