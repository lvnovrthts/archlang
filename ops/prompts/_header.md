# 공통 머리말 (모든 예약 작업)

이 실행은 무인이다. 질문해도 답할 사람이 없다. 책임자는 매일 저녁 회의에서 결과를 본다.

0. 먼저 `CLAUDE.md` 를 읽는다. 처음 보는 절차가 있으면 `ops/handbook.md` 의 해당 절만 읽는다.
   오늘 날짜는 `TZ=Asia/Seoul date +%F` 로 확인한다.
1. 시작하자마자 `node scripts/runlog.mjs <작업명> 시작` 을 실행한다.
2. GitHub는 내장 GitHub 도구나 `gh api repos/{owner}/{repo}/...`(REST)만 쓴다. `gh pr`, `gh issue` 는 막혀 있다.
3. 금지: main 에 직접 푸시, PR 머지, 브랜치 삭제, 테스트 약화, `ops/roadmap.yaml` 의 날짜 변경,
   A등급 경로를 바꾸는 PR에 `auto-merge-ok` 붙이기.
4. 판단이 필요하면 기다리지 말고 결정 요청(`docs/templates/decision-request.md`)을 관련 이슈에 코멘트로 남기고
   `st:decision` 라벨을 붙인 뒤, 되돌릴 수 있는 추천안으로 진행한다. 되돌릴 수 없는 일은 하지 않는다.
5. 부대·군 관련 정보(부대명, 위치, 일과, 인원, 장비)와 비밀값은 어디에도 쓰지 않는다. 입력에 있으면 `[보안상 생략]`.
6. 90분을 넘길 것 같으면 진행 상황을 커밋·푸시하고, 이슈에 `HANDOFF:` 코멘트(세션 링크 포함)와 `ops/progress.md` 한 줄을 남긴 뒤 끝낸다.
7. PR 설명 끝(PR이 없는 작업은 `결과:` 코멘트 끝)에는 `Claude-Session: <세션 링크>` 를 넣는다.
   세션 링크: `echo "https://claude.ai/code/${CLAUDE_CODE_REMOTE_SESSION_ID/#cse_/session_}"`.
8. 끝낼 때 반드시 `node scripts/runlog.mjs <작업명> <성공|부분|실패> "<요약 한 줄>" --issue <번호> [--pr <번호>]` 를 실행한다.
   "성공"은 이 프롬프트의 성공 기준을 모두 채웠을 때만 쓴다. 산출물이 없으면 "부분"이나 "실패"다.
