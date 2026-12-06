# 현황 보고 (일일·주간)

현황 보고는 손으로 쓰지 않는다. `node scripts/status/build.mjs daily|weekly` 가 GitHub와 `ops/roadmap.yaml`, `ops/schedule.yaml`
에서 스냅샷(data.json)을 모아 HTML을 생성한다. 같은 data.json이면 같은 HTML이 나오고, `npm run check:status` 가 이를 검사한다.

## 절 순서 (결정할 것이 읽을 것보다 먼저)
1. 한눈에: 스프린트 완료/계획, 이상선 대비, 버퍼 일수, 열린 PR, 실행 성공
2. 결정할 것: `st:decision` 이슈
3. QA할 것: `needs-human-qa` PR, Vercel 미리보기 링크, PR 설명의 확인 방법
4. 페이스: 신호(좋음/경고)
5. 밤사이 실행 (주간은 이번 주 실행): 운영 로그의 기록과 세션 링크, 미실행 작업
6. (주간만) 이번 주 머지된 PR, 닫힌 이슈
7. 스프린트 번다운 (남은 이슈 vs 이상선) + 표
8. 로드맵 간트 (단계, 마일스톤, 오늘)
9. 마일스톤 진척 (`ms:` 라벨 이슈의 닫힌 비율)
10. 다음 할 일 (`st:ready`, 우선순위 순)

## 숫자의 정의
- 스프린트: ISO 주차(월~일). 계획 = `sprint:YYYY-Www` 라벨 이슈. 완료 = 한국 시간으로 그날까지 닫힌 것.
- 이상선: 계획 수에서 하루 1/7씩 줄어드는 선.
- 버퍼: 부서별 열린 `st:ready` 이슈 수 ÷ 하루 실행 수(`ops/schedule.yaml`).
- 실행 성공: 운영 로그의 끝 기록 중 `성공` 비율. 시작만 있고 끝이 없는 작업은 미실행으로 본다.

## 저장 위치
- 일일: `status/daily/YYYY-MM-DD/{data.json,index.html}` → Vercel `/status/daily/YYYY-MM-DD/`
- 주간: `status/weekly/YYYY-Www/{data.json,index.html}` → Vercel `/status/weekly/YYYY-Www/`
