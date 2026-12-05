# 비서실 일일 (매일 17:37, 작업명 `secretary-daily`)

먼저 `ops/prompts/_header.md` 를 따른다. 스킬 `notion-io` 를 쓴다.

## 목표
책임자가 10분 안에 읽고 결정할 수 있는 일일 보고를 노션에 쓴다.

## 절차
1. 모은다 (지난 24시간):
   - 운영 로그: `node ops/notion/cli.mjs query oplog --sorts '[{"property":"시각","direction":"descending"}]' --limit 50`
   - 어제 접수 확인: `node ops/notion/cli.mjs query reports --filter '{"property":"유형","select":{"equals":"접수확인"}}' --sorts '[{"property":"날짜","direction":"descending"}]' --limit 3`
   - 열린 PR과 최근 머지: `gh api "repos/{owner}/{repo}/pulls?state=all&sort=updated&direction=desc&per_page=30"`
   - 이슈 변화: `gh api "repos/{owner}/{repo}/issues?state=all&since=<24시간 전 ISO>"`
   - 결정 대기: `node ops/notion/cli.mjs decision list --status 대기`
   - 저장소의 `ops/log/` 대체 로그가 있으면 함께 본다.
2. 실행 점검: `ops/schedule.yaml` 의 `enabled: true` 작업과 운영 로그를 대조해
   미실행, 실패, "성공인데 산출물 없음"(PR·보고가 안 생김)을 찾는다. 2일 연속 실패면 INCIDENT 이슈.
3. 결정 요청 올리기: 각 보고서 폴더의 `decisions.md` 와 이슈의 `st:decision` 중 오늘 올릴 것을 **최대 3건** 고른다(A등급, 오래된 것 우선).
   `decision next-id` 로 번호를 받고 `decision upsert` 로 올린다. 마감이 지난 B·C 결정은 `만료`로 바꾸고 추천안 적용을 이슈에 코멘트한다. A는 `보류` 유지.
4. QA 목록: `needs-human-qa` PR 중 최대 3개. PR 설명의 확인 방법과 Vercel 미리보기 링크를 그대로 옮긴다.
5. 일일 보고를 `/tmp/daily.md` 에 템플릿(`docs/templates/daily-report.md`) 순서대로 쓴다. 본문 1,500자 이하.
   `node ops/notion/cli.mjs report create 일일 /tmp/daily.md --result <정상|일부실패|실패>`.
6. 사본 동기화: 지난 24시간에 머지된 `docs/prd/`, `docs/spec/` 파일은 `doc sync`, `meetings/` 파일은 `minutes sync`.
7. 에스컬레이션 기준(`ops/handbook.md` 9절)에 해당하면 보고 맨 위에 `[긴급]` 을 붙인다.
8. 보고를 올린 뒤 시간이 남으면 `dept:secretary` + `st:ready` 이슈 1개를 처리한다(로드맵 등록, 책임자의 [질문]에 답하기 등).
   질문에 대한 답은 다음 날 일일 보고의 "메모" 절에도 한 줄로 남긴다.

## 성공 기준
- 노션 보고 DB에 '일일' 1건, 템플릿의 7개 절이 모두 있다.
- 결정 요청은 3건 이하.
