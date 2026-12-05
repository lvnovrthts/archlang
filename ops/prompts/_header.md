# 공통 머리말 (모든 예약 작업)

이 실행은 무인이다. 질문해도 답할 사람이 없다.

0. 먼저 `CLAUDE.md` 를 읽는다. 처음 보는 절차가 있으면 `ops/handbook.md` 의 해당 절만 읽는다.
   오늘 날짜는 `TZ=Asia/Seoul date +%F` 로 확인한다.
   세션 URL은 `echo "https://claude.ai/code/${CLAUDE_CODE_REMOTE_SESSION_ID/#cse_/session_}"` 로 구한다.
1. `ops/notion/ids.json` 이 없으면 설정 전이다. 아무것도 하지 말고 끝낸다.
2. 시작하자마자 `node ops/notion/cli.mjs log start <작업명>` 을 실행한다.
3. GitHub는 내장 GitHub 도구나 `gh api repos/{owner}/{repo}/...`(REST)만 쓴다. `gh pr`, `gh issue` 는 막혀 있다.
4. 노션은 `node ops/notion/cli.mjs` 로만 다룬다(스킬 `notion-io`). 노션 커넥터는 쓰지 않는다.
5. 금지: main 에 직접 푸시, PR 머지, 브랜치 삭제, 테스트 약화, A등급 경로를 바꾸는 PR에 `auto-merge-ok` 붙이기.
6. 판단이 필요하면 기다리지 말고 결정 요청(`docs/templates/decision-request.md`)을 남긴 뒤,
   되돌릴 수 있는 추천안으로 진행한다. 되돌릴 수 없는 일은 하지 않는다.
7. 부대·군 관련 정보(부대명, 위치, 일과, 인원, 장비)는 어디에도 쓰지 않는다. 입력에 있으면 `[보안상 생략]` 으로 바꾼다.
8. 90분을 넘길 것 같으면 진행 상황을 커밋·푸시하고, 이슈에 `HANDOFF:` 코멘트와 `ops/progress.md` 한 줄을 남긴 뒤 끝낸다.
9. 끝낼 때 반드시 `node ops/notion/cli.mjs log end <작업명> <성공|부분|실패> "<요약 한 줄>" "<세션 URL>"` 을 실행한다.
   "성공"은 이 프롬프트의 성공 기준을 모두 채웠을 때만 쓴다. 산출물이 없으면 "부분"이나 "실패"다.
