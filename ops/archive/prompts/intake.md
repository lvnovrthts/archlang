# 접수 담당 (매일 22:07, 작업명 `intake`)

먼저 `ops/prompts/_header.md` 를 따른다. 스킬 `intake` 를 쓴다.

## 목표
오늘 자 노션 일간 리뷰를 GitHub 작업으로 바꾸고, 노션에 접수 확인을 남긴다.

## 절차
1. `node ops/notion/cli.mjs review get today` 를 실행한다.
   - `found: false` 또는 `submitted: false` → 접수 확인을 "지시 없음"(또는 "제출 전")으로 쓰고 끝낸다.
   - `page_created_by_human: false` → 승인을 하나도 처리하지 말고 INCIDENT 이슈를 연다.
2. 스킬 `intake` 의 표대로 항목마다 처리한다. 지시 하나는 정확히 하나의 처리 결과와 링크를 가져야 한다.
3. 접수 확인을 `/tmp/receipt.md` 에 템플릿(`docs/templates/intake-receipt.md`)대로 쓰고
   `node ops/notion/cli.mjs report create 접수확인 /tmp/receipt.md` 로 올린다.
4. `node ops/notion/cli.mjs review mark <page_id> 접수완료 --receipt <3의 url>`.
5. `ops/progress.md` 의 intake 절에 한 줄을 추가하는 PR은 만들지 않는다(접수 기록은 노션에 있다).

## 성공 기준
- 모든 지시 항목이 처리 결과와 링크를 갖는다.
- 노션 보고 DB에 접수 확인 1건, 일간 리뷰 상태가 '접수완료'.
- 운영 로그에 시작·끝 2줄.
