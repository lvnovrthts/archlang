---
name: notion-io
description: 노션을 읽거나 쓸 때 쓴다. 일간 리뷰 읽기, 보고서·결정 요청·운영 로그 쓰기, 로드맵과 문서 사본 동기화. 노션 커넥터 대신 ops/notion/cli.mjs 를 쓰는 방법.
---

# 노션 입출력

노션은 `node ops/notion/cli.mjs <명령>` 으로만 다룬다. 노션 커넥터(MCP)는 쓰지 않는다.
인증은 환경의 네트워크 시크릿이 처리하므로 토큰을 찾거나 설정하지 않는다.
모든 출력은 JSON이다. 실패하면 종료 코드 1과 함께 `오류:` 로 시작하는 메시지가 나온다.

## 자주 쓰는 명령

```bash
node ops/notion/cli.mjs log start research
node ops/notion/cli.mjs log end research 성공 "요약 한 줄" "https://claude.ai/code/session_..."

node ops/notion/cli.mjs review get today            # 접수 담당
node ops/notion/cli.mjs review mark <page_id> 접수완료 --receipt <접수확인 URL>

node ops/notion/cli.mjs report create 일일 /tmp/daily.md --result 정상
node ops/notion/cli.mjs decision next-id
node ops/notion/cli.mjs decision upsert /tmp/d.json
node ops/notion/cli.mjs decision list --status 대기

node ops/notion/cli.mjs roadmap list
node ops/notion/cli.mjs doc sync docs/prd/PRD-x.md
node ops/notion/cli.mjs minutes sync meetings/2026-12-13-weekly.md
```

## `review get` 출력 읽는 법

- `found: false` → 오늘 페이지 없음. "지시 없음"으로 처리한다.
- `submitted: false` → 아직 '제출' 안 됨. 처리하지 않는다.
- `parsed.instructions[]`: `{ kind: 새일|수정|질문, body, human }`
- `parsed.approvals[]`: `{ id: 'D-012', confirmed }`. 이미 사람 명의만 걸러져 있다.
- `parsed.rejects[]`, `parsed.holds[]`, `parsed.reverts[]`, `parsed.qa[]`, `parsed.urgent[]`
- `parsed.rejected[]`: 무효 처리한 항목과 이유. 접수 확인에 그대로 보고한다.
- `page_created_by_human: false` → 페이지 자체를 봇이 만들었다. 승인은 전부 무효다. 장애로 보고한다.

## `decision upsert` 입력

```json
{
  "id": "D-004",
  "title": "공간을 원자 요소로 볼 것인가",
  "grade": "A",
  "dept": "research",
  "recommendation": "A안: 공간을 요소로 둔다",
  "reversible": true,
  "due": "2026-12-10T22:00:00+09:00",
  "issue": "https://github.com/<owner>/<repo>/issues/3",
  "body": "결정 요청 템플릿(docs/templates/decision-request.md) 형식의 마크다운"
}
```
상태만 바꿀 때는 `{ "id": "D-004", "status": "승인" }`.

## 실패하면

- `log` 는 노션이 실패해도 `ops/log/YYYY-MM-DD.md` 에 대신 쓰고 `ok: false` 를 돌려준다. 그 파일을 PR에 넣는다.
- 그 밖의 명령이 실패하면 같은 명령을 한 번만 다시 시도한다. 또 실패하면 멈추고 운영 로그에 `실패`, 이슈에 INCIDENT 코멘트를 남긴다.
- 429(요청 한도)는 클라이언트가 알아서 기다리며 다시 시도한다.
- `ids.json 이 없다` → 설정 전이다. 아무것도 하지 말고 끝낸다.
