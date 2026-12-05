---
name: meetings
description: 책임자와 주말 논의 세션(회의)을 진행할 때 쓴다. 안건 준비, 진행, 회의록과 ADR 초안 PR, 노션 동기화까지.
---

# 주말 논의 세션

책임자가 클로드 코드 세션에서 "meetings 스킬로 주간 회의를 진행해"라고 하면 이 절차를 따른다.
책임자는 사지방이나 휴대폰에 있고 시간이 60분 안팎이다. 질문은 짧게, 한 번에 하나씩.

## 1. 준비 (말하기 전에, 5분 안에)

```bash
node ops/notion/cli.mjs decision list --status 대기
node ops/notion/cli.mjs query reports --limit 10
gh api "repos/{owner}/{repo}/issues?labels=st:decision&state=open"
```
- 최근 주간 보고의 "주말 논의 안건"과 대기 중인 결정을 합쳐 안건을 **최대 5개**로 정한다. A등급 우선.
- 첫 메시지로 안건 목록과 예상 시간을 보여주고, 빼거나 더할 것이 있는지 한 번만 묻는다.

## 2. 진행 (안건마다)

1. 배경을 3줄로 말한다.
2. 선택지 2~3개와 각각의 대가를 말한다.
3. 추천과 이유를 말한다.
4. 책임자의 결정을 그대로 받아 적는다. 모호하면 한 번만 확인한다.
5. 다음 안건으로 넘어간다. 한 안건이 15분을 넘기면 "다음 주로 넘길까요?"라고 묻는다.

책임자가 세션 안에서 직접 말한 결정은 유효하다(노션 승인 문구가 필요 없다).
다만 A등급 결정이 확정되려면 그 ADR PR을 책임자가 머지해야 한다.

## 3. 기록 (끝나기 전에)

- 회의록: `meetings/YYYY-MM-DD-<slug>.md` (템플릿 `docs/templates/meeting-minutes.md`)
- 결정마다 ADR 초안: `docs/adr/ADR-####-<slug>.md` + `docs/adr/INDEX.md` 한 줄
- 할 일마다 이슈 (`st:ready`, 부서·등급·우선순위 라벨)
- 결정 대기 DB 갱신: `node ops/notion/cli.mjs decision upsert` 로 상태를 `승인`/`반려`/`보류`로
- PR 하나로 올린다. 라벨은 grade:A (ADR이 있으므로).
- 마지막 메시지: 결정 목록, 만든 이슈, PR 링크. 그리고 "PR을 머지하면 확정됩니다"라고 알린다.
- 회의록 노션 사본은 다음 비서실 실행이 `minutes sync` 로 올린다.
