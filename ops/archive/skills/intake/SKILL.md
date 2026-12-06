---
name: intake
description: 접수 담당이 노션 일간 리뷰를 GitHub 작업(이슈, PR 코멘트, 라벨, 결정 상태)으로 바꿀 때 쓴다. 항목별 처리 규칙과 접수 확인 작성법.
---

# 일간 리뷰 접수

입력은 `node ops/notion/cli.mjs review get today` 의 JSON이다. 승인 문구는 이미 사람 명의만 걸러져 있다.

## 항목별 처리

| 항목 | 처리 |
|---|---|
| `urgent[]` | P0 이슈 생성 (`incident` 라벨 포함). 접수 확인 맨 위에 적는다 |
| `instructions[]` kind=새일 | 이슈 생성. 템플릿 `.github/ISSUE_TEMPLATE/task.md` 또는 `research.md`. 부서·등급·우선순위(기본 P2)·`st:ready` 라벨 |
| `instructions[]` kind=수정 | 관련 PR이 있으면 PR 코멘트 `OBJECTION:` 형식으로 옮긴다(작성자는 책임자). 없으면 이슈 |
| `instructions[]` kind=질문 | 이슈 코멘트나 새 이슈(`dept:secretary`)로. 다음 일일 보고에서 답하게 한다 |
| `approvals[]` | 결정 대기 DB 상태를 `승인`으로. 관련 이슈에 `결정: D-### 승인 (일간 리뷰 YYYY-MM-DD)` 코멘트, `st:decision` → `st:ready`. A등급 + 되돌리기 어려움인데 `confirmed: false` 면 승인하지 말고 "확정 승인 문구 필요"로 돌려준다 |
| `rejects[]` | 상태 `반려`, 이유를 이슈 코멘트로. 이슈는 `st:ready` 로 돌려 작성 부서가 다시 보게 한다 |
| `holds[]` | 상태 `보류`. 이슈는 `st:decision` 유지 |
| `reverts[]` | 되돌리기 PR을 만들지 않는다. `dept:dev` P1 이슈 "PR #N 되돌리기"를 만든다 |
| `qa[]` pass | PR에 `QA: 통과 (일간 리뷰 YYYY-MM-DD)` 코멘트, `needs-human-qa` 라벨 제거. 머지 대기 목록에 올린다 |
| `qa[]` 문제 | PR에 `QA: 문제` + 내용 코멘트. 개발팀이 다음 실행에서 고친다 |
| `rejected[]` | 아무것도 하지 않고 접수 확인 "무시한 항목"에 이유와 함께 적는다 |

## GitHub 호출 (REST)

```bash
gh api repos/{owner}/{repo}/issues -X POST --input /tmp/issue.json   # {"title","body","labels":[...]}
gh api repos/{owner}/{repo}/issues/<N>/comments -X POST -f body="..."
gh api repos/{owner}/{repo}/issues/<N>/labels -X POST -f "labels[]=st:ready"
gh api repos/{owner}/{repo}/issues/<N>/labels/st%3Adecision -X DELETE   # 라벨 이름의 ':' 는 %3A 로
```

## 해석 원칙

- 모호하면 가장 보수적인 해석을 고르고 "해석 불확실"로 표시한다. 큰 일을 새로 만들지 않는다.
- 한 지시를 여러 이슈로 쪼갤 수 있다. 각 이슈는 한 번의 실행에 끝나는 크기.
- 머지는 하지 않는다. 승인된 A·B PR은 접수 확인의 "머지 대기" 목록에 링크로만 올린다.

## 접수 확인

템플릿 `docs/templates/intake-receipt.md` 로 쓰고 `report create 접수확인` 으로 올린 뒤,
`review mark <page_id> 접수완료 --receipt <접수 확인 URL>`.
